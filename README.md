# CoordenaFácil

Sistema de apoio à coordenação escolar, com registro de ocorrências em três passos e acompanhamento até a resolução, usando dados fictícios no desenvolvimento.

## Rodar no computador

Use Node.js 26, pnpm 10.34.9 (`npm install --global pnpm@10.34.9`) e Docker com Compose v2. Na raiz do projeto:

1. Copie `.env.example` para `.env` e execute `pnpm install`. No PowerShell, use `Copy-Item .env.example .env`.
2. Execute `pnpm db:up`, `pnpm db:migrate` e `pnpm db:seed`. O PostgreSQL 17 atende em `127.0.0.1:5432`. Os bancos são `coordenafacil_dev` e `coordenafacil_test`.
3. Execute `pnpm dev` e abra <http://127.0.0.1:5173>. A rota <http://127.0.0.1:5173/health> responde pela mesma origem.

## Verificar

- `pnpm check` verifica formatação, lint e tipos, executa os testes e compila os três pacotes. Os testes de banco exigem o PostgreSQL local ativo e criam bancos descartáveis, removidos ao final. O usuário local de testes precisa da permissão `CREATEDB`. `TEST_DATABASE_URL` aceita somente uma conexão local ao banco `coordenafacil_test`.
- `pnpm exec playwright install chromium --only-shell` instala o navegador de teste. Depois execute `pnpm e2e` para testar a interface e a API compiladas no mesmo serviço.
- `pnpm build` e `pnpm start` servem a compilação em <http://127.0.0.1:3000>. O servidor exige `APP_ENV` explícito. Em `demo` e `production`, exige também `STORAGE_DRIVER=supabase`, `DATABASE_URL` e `AUTH_SECRET` aleatório com pelo menos 32 caracteres. Guarde o segredo em variáveis do ambiente.
- `docker compose stop` para o banco e preserva os dados locais.

O desenvolvimento e os testes usam dados fictícios. Os comandos de banco e contas e o estágio de cada um estão na seção 7 de [AGENTS.md](AGENTS.md). A preparação do Bloco 5 está em [docs/deploy.md](docs/deploy.md), com o Blueprint do Render e os passos de configuração do Supabase. A publicação depende da execução desses passos e da validação da URL pública.

## Dados fictícios e migrations

`pnpm db:seed` cria 1 direção, 1 coordenação, 1 secretaria, 3 professores, 6 turmas, 120 alunos, 5 históricos de transferência e 5 casos do roteiro de avaliação. As contas usam os e-mails `direction@demo.example`, `coordination@demo.example`, `secretary@demo.example` e `teacher1@demo.example` até `teacher3@demo.example`. Todas usam inicialmente a senha de demonstração `Demo-escola-2026!`, armazenada como hash argon2id. Use essas contas no login do navegador ou pela API.

Repetir o seed preserva registros e senhas existentes. `APP_ENV=production` recusa o seed fictício antes da conexão. `pnpm db:seed:reference` pode rodar em qualquer ambiente e adiciona apenas tipos de ocorrência e configurações ausentes. O SIGE, os anexos de atestado e a transcrição por voz começam desativados.

Os alunos novos do seed usam nomes sem títulos profissionais. Para atualizar somente os nomes intactos de uma base de exemplo antiga, use `pnpm db:demo:presentation` com o ambiente fictício configurado. Não apaga/recria a base, não altera contas nem documentos emitidos e recusa production. Detalhes da interface, Avisos e Estatísticas da escola em [revisão visual](docs/visual-review.md).

`pnpm db:reset` apaga o banco local de desenvolvimento, aplica migrations e carrega as referências. Depois dele, `pnpm db:seed` carrega os exemplos novamente.

O schema fica em `apps/api/src/db/schema.ts`. Depois de uma alteração, gere a migration com `pnpm --filter @coordenafacil/api exec drizzle-kit generate --name nome-da-mudanca` e revise o SQL. As migrations existentes preservam a extensão `unaccent` no schema em que estiver instalada, criam o índice trigram, habilitam RLS e protegem o registro de auditoria. A busca usa o limiar 0,3 e encontra “João” digitando “joao” ou “Joaum”.

## Login pela API

Depois de `pnpm db:migrate`, `pnpm db:seed` e `pnpm dev`, é possível conferir o login pelo PowerShell.

```powershell
$login = Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:5173/api/auth/login' -ContentType 'application/json' -Headers @{'x-csrf-token'='login'} -Body '{"email":"direction@demo.example","password":"Demo-escola-2026!"}' -SessionVariable coordenaSession
Invoke-RestMethod -Uri 'http://127.0.0.1:5173/api/auth/me' -WebSession $coordenaSession
Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:5173/api/auth/logout' -ContentType 'application/json' -Body '{}' -WebSession $coordenaSession -Headers @{'x-csrf-token'=$login.csrfToken}
```

O login exige o cabeçalho `x-csrf-token: login`. A resposta contém o usuário, o token CSRF da sessão e a expiração absoluta. As demais operações POST exigem o cookie recebido e `x-csrf-token` com o valor devolvido pelo login ou por `GET /api/auth/me`. Toda mudança de senha rotaciona o cookie e o token CSRF e invalida as sessões anteriores. O cookie usa HttpOnly, SameSite=Lax e Secure nos ambientes publicados.

As sessões expiram após 12 horas ou 2 horas de inatividade. As constantes ficam em `apps/api/src/auth/service.ts`. Cinco falhas por conta e IP geram bloqueio inicial de 15 minutos. Novas falhas após esse prazo aumentam a espera até 24 horas. O login bem-sucedido limpa esse bloqueio. O limite adicional por IP é 20 tentativas por minuto. Em desenvolvimento, AUTH_SECRET vazio usa uma chave pública exclusiva de dados fictícios.

| Método | Rota | Acesso |
|---|---|---|
| POST | /api/auth/login | Público com cabeçalho CSRF |
| GET | /api/auth/me | Sessão válida |
| POST | /api/auth/logout | Sessão válida e CSRF |
| POST | /api/auth/password | Sessão válida e CSRF, com currentPassword e newPassword |
| GET | /api/users | Direção |
| POST | /api/users | Direção e CSRF, com name, email e role |
| POST | /api/users/:id/deactivate | Direção e CSRF |
| POST | /api/users/:id/password-reset | Direção e CSRF |
| GET | /api/public/config | Público, informa somente o ambiente |

Contas criadas ou redefinidas pela direção recebem uma senha provisória somente na resposta da operação. Até a troca, podem consultar a sessão, trocar a senha e sair. As respostas da API usam códigos de erro estáveis. A matriz e a lista oficial de eventos de auditoria ficam em `packages/shared/src/auth.ts`.

## Primeira conta de direção

Em um banco já migrado que ainda não tenha conta de direção, configure `ADMIN_NAME` e `ADMIN_EMAIL` no ambiente e execute `pnpm admin:create`. O comando exibe uma senha provisória uma vez. A primeira entrada exige trocá-la. Repetir o comando com uma direção existente retorna `ADMIN_EXISTS`. As contas fictícias do seed já incluem uma direção.

## Interface e casco PWA

O login fica em `/entrar`, a troca de senha em `/trocar-senha` e o início em `/`. O início mostra as funções previstas para cada papel. Os cartões identificados como “Em breve” serão habilitados nos respectivos blocos.

Os controles A− e A+ guardam apenas a preferência do tamanho de letra no aparelho. A fonte acompanha a aplicação. As sessões e os campos preenchidos ficam em memória. Quando a sessão expira, a nova entrada pela mesma conta mantém o formulário aberto. Recarregar a página ou sair descarta os campos.

Ao abrir, a aplicação consulta `/health` e o ambiente público, com tempo limite de cinco segundos por pedido. Se a conexão falhar, mostra “O sistema está acordando” e tenta novamente. Em demonstração, a faixa de dados fictícios aparece em todas as telas.

O manifesto e o service worker são gerados no build. O precache contém somente HTML, JavaScript, CSS, fonte e ícone. As rotas `/api` e `/health` usam a rede. O modo de registrar ocorrências offline entra no Bloco 9.

Use [docs/ux-checklist.md](docs/ux-checklist.md) ao revisar uma tela. Os textos ficam em `apps/web/src/strings/pt-BR.ts`, os tokens em `apps/web/src/style.css` e os componentes reutilizáveis em `apps/web/src/components`.

## Registrar e acompanhar ocorrências

1. Entre como professor fictício e escolha **Registrar ocorrência**. Digite o nome e escolha uma sugestão, informe o tipo e um relato opcional, confira a revisão e salve. **Minhas ocorrências** reúne apenas os registros da própria conta. O autor pode corrigir nas primeiras 24 horas.
2. Entre como coordenação ou direção, abra **Acompanhar ocorrências** e escolha um caso. **Vou cuidar deste caso** assume o acompanhamento e muda a situação para **Em acompanhamento**. Salve uma anotação e uma data de retorno, usando o calendário ou os atalhos.
3. Abra **Meus retornos**. Casos vencidos e para hoje aparecem antes dos futuros e dos casos sem data. No detalhe, marque como resolvida. A coordenação e a direção também podem consultar o histórico do aluno, corrigir, reabrir e excluir logicamente um registro.

A secretaria não tem acesso a ocorrências. Os filtros da lista combinam aluno, tipo, situação, período, autor e responsável. As datas de período e retorno seguem o fuso da escola, inicialmente America/Sao_Paulo. Cada página contém até 50 registros.

A direção pode habilitar **Mostrar campo de lançamento no SIGE** no final da lista, após confirmar o uso com a escola. O padrão é desativado. A opção apenas registra quando a escola fez o lançamento no SIGE.

| Método | Rota | Entrada / comportamento |
|---|---|---|
| GET | /api/students/lookup | Alunos ativos com id, nome e turma atual, turmas e até cinco alunos recentes da própria conta |
| POST | /api/students/search | q com 2 a 200 caracteres no corpo, ignora acentos e caixa e tolera erro de digitação, até 20 alunos mínimos |
| GET | /api/occurrences/options | Tipos ativos, fuso, opção SIGE e pessoas disponíveis nos filtros de gestão |
| GET | /api/occurrences | studentId, typeId, status, from, to, authorId, assignedTo, mineReturns=true, page |
| POST | /api/occurrences | studentId, typeId, occurredAt, description opcional, id e client_created_at opcionais, sigeRegisteredAt opcional |
| GET | /api/occurrences/:id | Resumo, anotações e eventos de acompanhamento |
| POST | /api/occurrences/:id/edit | studentId, typeId, occurredAt, description, sigeRegisteredAt opcional |
| POST | /api/occurrences/:id/assign | followUpDueDate opcional, assume para a conta atual e inicia acompanhamento |
| POST | /api/occurrences/:id/follow-up | followUpDueDate em AAAA-MM-DD ou null |
| POST | /api/occurrences/:id/notes | text com até 3.000 caracteres |
| POST | /api/occurrences/:id/status | status em open, in_progress ou resolved |
| POST | /api/occurrences/:id/delete | Exclusão lógica, permitida para coordenação e direção |
| POST | /api/occurrences/settings | sigeEnabled booleano, permitido somente para direção |

Todas essas rotas exigem sessão. POST também exige CSRF. Datas de horário usam ISO 8601 em UTC. O servidor determina autoria, prazos e permissões pelo recurso carregado. A criação com o mesmo id e os mesmos dados devolve o registro existente. Reutilizar o id com dados diferentes ou outra conta retorna OCCURRENCE_ID_CONFLICT. A interface mantém o id UUIDv7 e o horário do envio em memória para tentar novamente após uma falha de conexão.

As mudanças e seus eventos de auditoria compartilham a mesma transação. Listas auditam cada ocorrência devolvida, e detalhes auditam a leitura. A auditoria guarda ação, conta, horário e identificador. Os cinco cenários do seed correspondem ao roteiro de [avaliação](docs/AVALIACAO.md).

A busca por nome mostra sugestões automaticamente após duas letras, com uma espera de 300 ms durante a digitação. O envio usa POST para manter nomes fora de URLs. Alterar o texto cancela a busca anterior e limpa seus resultados. Os recentes aparecem quando o campo está vazio; **Procurar pela turma** abre uma alternativa dentro do mesmo passo. Após escolher, somente nome e turma aparecem, com **Trocar aluno** para refazer a escolha. Uma falha mostra a opção de tentar novamente.

## Verificar a publicação de demonstração

`render.yaml` prepara um único Web Service gratuito, com Node.js 26, APP_ENV=demo, armazenamento supabase, health check e segredos externos. Migrations e seed são executados por comando explícito. O [roteiro de publicação](docs/deploy.md) descreve a sequência completa.

`pnpm check:exposure` usa SUPABASE_URL e SUPABASE_ANON_KEY do ambiente para conferir as onze tabelas pela chave pública, sem imprimir dados ou credenciais. Chave inválida, serviço indisponível ou resposta inconclusiva fazem o comando falhar. Uma tabela acessível mesmo vazia também reprova.

Com E2E_BASE_URL configurada para a URL HTTPS da demonstração, `pnpm exec playwright test` executa somente a fumaça publicada, reutilizando o caso completo e a busca do Bloco 4. Antes de criar registros, exige APP_ENV=demo. Sem essa variável, a suíte usa banco descartável local e inclui os mesmos dois cenários de fumaça. Não aponte testes de integração diretamente para o Supabase.
## Alunos, turmas e planilhas

Secretaria, coordenação e direção acessam **Alunos e turmas** no início. Podem cadastrar e editar alunos, inativar/reativar, criar e editar turmas e transferir um aluno para outra turma com data. A transferência fecha o período anterior e abre o novo, mantendo o histórico. Inativar um aluno preserva seus registros; uma turma que já teve alunos não pode ser excluída.

A lista mostra até dez alunos por página, com total e navegação acima e abaixo dos resultados. A busca por nome encontra alunos de todas as páginas, ignorando acentos e caixa; é combinada com turma atual e situação (ativos/inativos). Cada item mostra a turma e tem Editar aluno, que abre o formulário diretamente. Ao voltar da edição, os filtros e a página são mantidos em memória; sair ou trocar de conta limpa esse estado. A lista retorna somente identificação, matrícula administrativa, situação e turma; os contatos ficam no detalhe protegido.

Coordenação e direção podem escolher **Digitar nome e turma** no primeiro passo da ocorrência. O cadastro mínimo só é criado junto com a ocorrência no último passo; sair antes não cria um aluno. A interface oferece cadastros com mesmo nome/turma e permite indicar explicitamente que é outra pessoa com o mesmo nome. A API conserva as permissões de cadastro e o identificador estável do envio, para repetir uma resposta perdida sem duplicar aluno, matrícula ou ocorrência. No POST /api/occurrences, o campo opcional newStudent contém fullName e classId; studentId deve ser o identificador novo e estável do aluno. Os demais campos do registro permanecem iguais. Nomes ficam no corpo, e o cadastro mantém os contatos vazios até eventual edição pela gestão.

Em **Importar planilha**, escolha um CSV, o ano, o turno e a data de entrada. O fluxo tem três passos: escolher, revisar e confirmar. O modelo para baixar contém apenas o cabeçalho. Colunas obrigatórias: `nome`, `matricula`, `turma`; opcionais: `responsavel`, `telefone`. Aceita separadores `;` ou `,`, campos entre aspas e UTF-8/Windows-1252, com até 1 MB e 1.000 alunos. A matrícula é texto e preserva zeros à esquerda.

A revisão mostra novos cadastros, atualizações, transferências e erros por linha. Nada da planilha é aplicado antes de confirmar. A confirmação revalida os dados e recusa uma revisão vencida ou alterada; nesse caso, revise novamente. Uma revisão dura quinze minutos e também precisa ser refeita se o servidor reiniciar. Turmas inexistentes são criadas com o ano e turno escolhidos. Reimportar pela mesma matrícula atualiza o cadastro; trocar a turma preserva os períodos. Colunas opcionais ausentes preservam os contatos existentes; células vazias nessas colunas limpam o campo. Alunos inativos devem ser conferidos e reativados antes da importação.

O professor continua vendo somente nome e turma nas buscas. Dados de responsável, telefone, nascimento e matrícula administrativa ficam nas rotas de gestão protegidas. Nomes pesquisados não são enviados na URL. O arquivo e a revisão ficam somente na memória da página; sair ou recarregar descarta a seleção.

| Método | Rota | Uso |
|---|---|---|
| GET / POST | /api/school-classes | Listar / criar turmas |
| POST | /api/school-classes/:id/edit | Editar turma |
| POST | /api/school-classes/:id/delete | Excluir turma sem histórico |
| GET / POST | /api/students | GET preserva o contrato antigo para clientes em cache (até cem itens por page); POST cadastra aluno. A interface atual usa /api/students/list |
| POST | /api/students/list | Busca e filtros no corpo: q, classId (UUID, none ou vazio), status (all, active ou inactive) e page; retorna items, total, page, pageSize e totalPages |
| GET | /api/students/:id/details | Dados completos e períodos de turma |
| POST | /api/students/:id/edit | Editar cadastro |
| POST | /api/students/:id/active | Inativar ou reativar com active |
| POST | /api/students/:id/transfer | Trocar turma com classId e startDate |
| POST | /api/students/import/preview | Simular CSV com contentBase64, year, shift e startDate |
| POST | /api/students/import/confirm | Confirmar o mesmo conteúdo com reviewToken |

Todos os POSTs exigem CSRF. A API usa transações e auditoria para os cadastros e importações. O Bloco 6 usa as tabelas existentes, sem migration adicional. A avaliação presencial com a escola continua em [docs/AVALIACAO.md](docs/AVALIACAO.md).

### Documentos em PDF (Bloco 7)

Documentos oferece declaração de matrícula, comparecimento do responsável e Relatório/Ata de ocorrência. Secretaria emite as declarações; coordenação e direção também emitem Ata e revogam documentos. Direção ajusta escola, logo PNG opcional e textos parametrizados. A Ata genérica está identificada como modelo provisório. Demonstrações usam somente dados fictícios e os PDFs também trazem esse aviso.

O assistente tem três passos: modelo, dados e prévia. A emissão usa id estável e revisão assinada válida por 15 minutos; alterações nos dados exigem revisar novamente. Os PDFs A4 incluem fonte Atkinson embutida, data por extenso, código aleatório de 128 bits e QR. O banco guarda o retrato imutável; reimpressões usam esse retrato, sem recuperar os dados atuais. A revogação é definitiva, preserva o histórico e bloqueia novas reimpressões.

API: GET/POST `/api/documents/settings` (direção), GET `/api/documents?page=1` (20 por página), POST `/api/documents/preview`, POST `/api/documents/issue` com `{input,reviewToken}`, GET `/api/documents/:id/pdf` e POST `/api/documents/:id/revoke`. Todos exigem sessão e as permissões correspondentes; POST também exige CSRF. Verificação pública: GET `/api/verify/:code`, limitada por IP, retorna somente `{kind,issuedAt,schoolName,status}`. A tela pública fica em `/verify/:code`.

Antes de publicar, execute a migration explícita descrita em docs/deploy.md. O QR usa PUBLIC_BASE_URL, ou a RENDER_EXTERNAL_URL automática do Render; em desenvolvimento, o padrão é http://127.0.0.1:3000. Não existe integração automática com o SIGE.

### Atestados (Bloco 8)

Abra Atestados para registrar aluno e período em três passos, com atalhos Hoje/+1 dia/+2 dias/+3 dias e Outro período para datas livres. Hoje preenche início e fim com a data de hoje. Os outros atalhos somam um, dois ou três dias à data inicial: começando em 08/12, +1 dia termina em 09/12. As duas datas fazem parte do período registrado. A lista tem dez por página e filtros por aluno, turma atual e período sobreposto. O detalhe mostra a observação e oferece exclusão lógica com confirmação. Não existem campos de CID/diagnóstico; a observação é limitada a 200 caracteres e orienta a não incluir esses dados.

Anexos são opcionais e começam desligados. Direção controla Uso de anexos; upload desabilitado devolve FEATURE_DISABLED. Quando habilitados, há uma etapa extra de foto/PDF, prévia e giro. Fotos são comprimidas no navegador e novamente validadas/normalizadas no servidor, sem EXIF. Os arquivos ficam em disco privado somente no desenvolvimento, ou em bucket privado do Supabase no ambiente publicado. Acesso somente pelo servidor, com SHA-256, download autenticado/auditado e nome UUID. Nenhuma resposta da API ou anexo é guardado no cache PWA.

API privada: GET `/api/certificates/options`; POST `/api/certificates/settings` (direção); POST `/api/certificates/list` com `{page,studentId?,classId?,from?,to?}`; POST `/api/certificates` com `{id,studentId,startDate,endDate,notes?,attachment?:{contentBase64}}`; GET `/api/certificates/:id`; POST `/api/certificates/:id/delete`; GET `/api/certificates/:id/file`. Secretaria, coordenação e direção têm acesso; professor recebe 403. POST exige CSRF e não aceita campos desconhecidos. Criação é idempotente por id, autoria e digest técnico; o arquivo e a auditoria acompanham a transação; novos objetos são removidos após rollback confirmado, preservando arquivos quando o resultado do commit é incerto. Exclusão bloqueia consulta/download, sem apagar o histórico físico.

Storage e migration estão em docs/deploy.md. Sem anexos, não é necessário configurar chaves/bucket. O contrato local de FileStorage sempre roda; o contrato remoto só usa SUPABASE_TEST_* quando explicitamente configuradas. Os e2e usam o servidor compilado com um preload de teste exclusivo para simular os endpoints Storage; a inicialização de produção não carrega esse módulo.

### Registrar sem internet (Bloco 9)

O site também funciona como PWA; instalar é opcional. Primeiro abra com internet, entre na conta e espere **Pronto para registrar sem internet neste aparelho**. A interface, os alunos/turmas mínimos e as opções de registro ficam disponíveis nesse navegador. Depois você pode criar ocorrências e atestados com a conexão desligada, inclusive reabrindo o site no mesmo aparelho. A foto opcional do atestado é comprimida antes de entrar na fila. A configuração e as permissões serão conferidas novamente pelo servidor no envio.

**Registro guardado neste aparelho** significa que ainda está na fila. Ao manter ou reabrir o aplicativo com internet, ele tenta enviar; **Pendentes de envio (N)** também oferece **Enviar agora**. Repetir um envio usa o mesmo UUID e não cria outro registro. Após a confirmação, o conteúdo da pendência é retirado do aparelho. Consultas, downloads, PDFs, primeiro login e renovação de sessão exigem internet. O envio não roda com o aplicativo fechado; Background Sync não é necessário.

No login, marque **Este é um computador compartilhado** quando outras pessoas usam o aparelho: o armazenamento offline fica desligado. Sair apaga referências e fila e avisa antes de descartar pendências. Uma troca obrigatória de senha preserva as pendências da mesma conta; elas voltam a poder ser enviadas depois da troca. Não saia nem limpe os dados do navegador antes de enviar. Se sair sem internet, a cópia local é removida e a revogação da sessão no servidor é tentada quando o aplicativo voltar à rede. O navegador pode apagar armazenamento local; a fila não substitui o registro confirmado no servidor.

A fila aceita até cinquenta pendências e 25 MiB de conteúdo serializado, incluindo anexos em base64; referências têm limite adicional de 5 MiB. Espaço insuficiente mantém o formulário e mostra uma mensagem, sem declarar o registro salvo. Erros temporários usam espera crescente até cinco minutos; itens que exigem conferência só tentam de novo por ação explícita. Para mudar seu conteúdo, remova a pendência e registre novamente após conferir se uma tentativa anterior já chegou à escola. Não são guardados senha, cookie ou CSRF no IndexedDB; não há cache de respostas da API no service worker.

### Aviso de possível duplicidade (Bloco 10)

Ao registrar uma ocorrência, o servidor procura outro registro ativo do mesmo aluno, no mesmo dia no fuso da escola e de outro autor. O novo registro é salvo normalmente. O autor recebe **Já existe um registro parecido sobre este aluno hoje**, sem ver conteúdo, tipo, identidade ou papel de quem fez o outro registro. Dois relatos diferentes podem acontecer no mesmo dia; não há bloqueio nem mescla automática.

O aviso oferece **É outro caso — manter os dois** (limpa a sinalização do próprio registro), **É o mesmo — retirar o meu** (retirada lógica do próprio registro ainda sinalizado) e **Decidir depois** (mantém a sinalização). As decisões são auditadas. A coordenação e a direção veem **Possível repetido** nos dois registros. A retirada por esse aviso exige autoria e flag inclusive para gestores; a exclusão administrativa existente continua sendo uma operação separada.

O mesmo critério vale para a fila offline. Um envio com aviso já está confirmado: o conteúdo local é removido e só id/motivo ficam no recibo. O aplicativo mostra o aviso na confirmação atual ou um link **Conferir meu registro** ao reabrir. A ocorrência não é reenviada por estar sinalizada. O autor pode voltar ao detalhe para decidir depois.

API: POST `/api/occurrences/:id/duplicate-review` com `{decision:"keep"|"later"}` e POST `/api/occurrences/:id/withdraw` com `{}`; ambas exigem sessão, CSRF, papel permitido, autoria e sinalização. Respostas novas trazem `reviewFlag` e motivo neutro `reason=possible_duplicate`; sync retorna apenas id, tipo do item, estado de entrega e motivo. O front envia automaticamente `x-occurrence-review: 1`. Sem esse cabeçalho, os endpoints existentes mantêm o contrato anterior para as PWAs instaladas continuarem operando durante o deploy. Os campos de banco já existiam; não há migration ou env novo.

### Administração e operação (Bloco 13)

Direção tem **Administração** no início para auditoria paginada, métricas de duração e prazo de guarda. No cadastro do aluno, **Obter cópia dos dados** baixa JSON/PDF com os registros e anexos daquele aluno. **Anonimizar aluno** pede confirmação, remove identificação/textos/snapshots vinculados e matrículas, revoga documentos, mantém auditoria e enfileira a remoção externa dos anexos. A operação não pode ser desfeita pelo app; cópias entregues, backups e menções livres em registros sem vínculo exigem revisão humana. A fila pode ser repetida após falha do Storage. Retenção começa desligada/sem prazo; a direção aprova o prazo, confere a prévia e só então executa em lotes de até cem alunos inativos sem casos pendentes e sem atividade recente.

Cada tela principal tem **Como faço?** e uma dica na primeira visita da aba, sem modal obrigatório. **Aviso de privacidade** é público e está marcado como rascunho para revisão jurídica. Não comprova liberação de dados reais. O [portão](docs/portao-dados-reais.md) mantém autorizações, planos, regiões, aviso, prazo, grants e validação publicada sob responsabilidade humana.

API nova: GET `/api/privacy/students/:id/export?format=json|pdf`; POST `/api/privacy/students/:id/anonymize` com `{confirm:true}`; GET `/api/privacy/retention`; POST `/api/privacy/retention/settings` com `{enabled,days}`; POST `/api/privacy/retention/run` e `/api/privacy/storage-cleanup` com `{confirm:true}`; GET `/api/audit?actorId=&action=&from=&to=&page=1`; POST `/api/metrics` com `{event:"occurrence.completed",durationMs,offline}`; GET `/api/metrics` e `/api/metrics/export`. Direitos/auditoria/consulta de métricas exigem direção; inclusão de medição exige papel que registra ocorrências. Escritas exigem CSRF; leituras/alterações privadas são auditadas. Métricas não guardam aluno/texto/conta e não substituem [observação de usabilidade](docs/tcc-metrics.md).

Comandos: `pnpm backup caminho.cfbackup`, `pnpm restore caminho.cfbackup`, `pnpm retention:preview` e `pnpm retention:run`. Scripts `.sh` equivalentes e alternativa PowerShell estão em [backup-restore.md](docs/backup-restore.md), incluindo chave, janela de manutenção, Storage e teste em destino novo. Não executar restauração sobre banco ativo. O papel de runtime tem script separado, testado localmente, com viabilidade no Supabase ainda pendente. O [checklist técnico](docs/security-checklist.md) e o [inventário/rascunho jurídico](docs/lgpd.md) registram os limites.

Antes de publicar a demonstração, aplicar migration **0006**, depois deploy da main e atualizar a PWA conforme [deploy.md](docs/deploy.md#bloco-13--administração-privacidade-recuperação-e-ajuda). Nenhum env de servidor novo é necessário para as telas. `render.yaml` continua demo/free; `render.production.yaml` é somente um roteiro separado para piloto pago depois de aprovações. A ferramenta não migra dados reais nem troca o ambiente por conta própria.

### Painel da coordenação (Bloco 12)

Coordenação e direção têm **Painel da coordenação** no início, com números por situação e alertas. Cada número abre sua lista de vinte itens por página. **Ver todas as ocorrências** e **Meus retornos** continuam disponíveis. O histórico do aluno reúne ocorrências pela data do fato e atestados pela data de registro, com links para os detalhes. Professor e secretaria não acessam painel ou histórico unificado; os acessos anteriores a cadastros e atestados permanecem.

As janelas de trinta e sete dias incluem hoje no fuso escolar e terminam no instante da consulta. A reincidência conta ocorrências de qualquer situação pela data do fato, com padrão de três por aluno. O atraso considera casos graves não resolvidos registrados há **mais** de sete períodos completos de 24 horas; exatamente no limite ainda não alerta. Casos sem responsável também excluem resolvidos. SIGE, quando habilitado, inclui graves sem lançamento em qualquer situação. Registros excluídos/retirados não entram. A direção ajusta quantidade (1–100) e prazo (1–365 dias) em **Limites dos alertas**; não há classificação automática do aluno.

API: GET `/api/dashboard`; GET `/api/dashboard/list?kind=open|in_progress|resolved|repeated|overdue|unassigned|certificates|sige&page=1`; POST `/api/dashboard/settings` com `{repeatThreshold,overdueDays}` (direção, CSRF); GET `/api/students/:id/timeline?page=1`. Leituras são auditadas e não armazenadas no navegador. Contagem e lista usam a mesma relação SQL; cada resposta mantém uma visão consistente da transação. Alterações feitas por outras pessoas entre consultas podem mudar os números.

Antes de publicar, aplique a migration **0005** seguindo [o roteiro do painel](docs/deploy.md#bloco-12--painel-da-coordenação). Ela acrescenta índices e os limites padrão, preservando ajustes existentes. Não exige chave, bucket ou variável nova.

### Bancada de transcrição de voz (Bloco 11a)

Execute `pnpm --filter @coordenafacil/web spike:dictation` e abra `http://127.0.0.1:5175`. É uma página separada, somente para desenvolvimento, excluída do build/PWA e sem banco ou login. Não publique no Render. Ela compara Whisper tiny/base/small locais em português, com carga, tamanho informado, tempo, memória disponível e WER. Áudios/referências ficam em memória; o relatório exportado contém somente IDs e medições. `pnpm e2e:dictation` verifica a bancada com motor falso e áudio sintético, sem baixar modelos.

O [roteiro histórico de avaliação](docs/spike-dictation.md) contém vinte frases fictícias e critérios prévios. O humano dispensou o teste por arquivos e autorizou uso direto com API gratuita (D-007). A bancada é opcional; não bloqueia a implementação abaixo e não contém medição natural inventada.

### Voz e escrita na ocorrência (Bloco 11, D-007)

No passo **O que aconteceu?**, o botão **Falar relato**, com ícone de microfone junto ao campo, inicia a gravação; **Parar gravação** acrescenta o texto à descrição editável. Não há um painel separado da assistência. **Melhorar escrita** aparece discretamente quando há texto, digitado ou ditado, e abre uma janela com a sugestão editável e **Usar este texto** / **Manter meu texto**. Escape fecha a janela e devolve o foco ao relato, sem alterá-lo. Não salva a ocorrência automaticamente. Alterações feitas enquanto a IA responde são preservadas; uma sugestão antiga não pode substituir a versão nova.

Provedor: Groq Free, Whisper large v3 turbo em português e gpt-oss-20b. Requer internet, `GROQ_API_KEY` só no servidor e habilitação pela direção em **Acompanhar ocorrências → Voz e escrita com IA**. Use a conta Free sem habilitar cobrança; a faixa gratuita tem cotas, e a aplicação não usa fallback pago. Não há migration/bucket/modelo para baixar. [Ativação em três passos](docs/deploy.md#bloco-11--voz-e-escrita-com-ia-pela-groq).

O aviso informa que áudio/texto serão processados pela Groq. Esta integração é restrita a dados fictícios em demo/development; em production, fica indisponível até avaliação de tratamento/transferência específica, conforme [ADR 0001](docs/adr/0001-transcricao.md). A aplicação não guarda áudio no banco, Storage, fila ou logs; requisições vão pela API autenticada, sem chave ou conexão direta à Groq no navegador. Limite de 1–60 s por gravação, dez chamadas/min por conta/endpoint e cem tentativas/dia UTC por instância, com reserva auditada persistente. Sem microfone, permissão, serviço ou cota, o relato manual continua disponível.

API: GET `/api/occurrence-assistant/options`; POST `/api/occurrence-assistant/settings` com `{enabled:boolean}` (direção); POST `/api/occurrence-assistant/transcribe` com `{audioBase64,externalProcessing:true}` (WAV PCM mono/16 kHz validado); POST `/api/occurrence-assistant/improve` com `{text,externalProcessing:true}`. Operações de assistência exigem permissão `occurrence.assist`, sessão e CSRF. Resposta de texto: `{text}`. Testes usam provedor e microfone fictícios, sem consumir chave/cota real.
