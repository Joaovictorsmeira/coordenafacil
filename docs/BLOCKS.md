# BLOCKS — Plano de construção do CoordenaFácil (versão 2)

> Cada bloco é uma unidade de trabalho para **uma sessão da CLI**: código + testes + registro no PROGRESS.
> A CLI lê **só o bloco atual** (mais AGENTS, PROGRESS e BLUEPRINT). Ordem obrigatória: um bloco depende dos anteriores.
> Regras gerais de "pronto" estão na seção 13 do BLUEPRINT. Aqui só o que é específico de cada bloco.

| Bloco | Nome | Fase |
|---|---|---|
| 0 | Base do projeto | Fatia vertical |
| 1 | Modelo de dados mínimo | Fatia vertical |
| 2 | Login, permissões e auditoria | Fatia vertical |
| 3 | Fundação da interface | Fatia vertical |
| 4 | Ocorrências com acompanhamento (caso fictício completo) | Fatia vertical |
| 5 | Publicação de demonstração (Supabase + Render) | Fatia vertical |
| 6 | Alunos, turmas, transferência e importação CSV | MVP completo |
| 7 | Documentos em PDF com verificação (inclui Relatório/Ata) | MVP completo |
| 8 | Atestados | MVP completo |
| 9 | Modo offline e sincronização (**condicional**) | Fase 2 |
| 10 | Aviso de possível duplicidade | Fase 2 |
| 11 | Transcrição por voz (spike + implementação) | Fase 2 |
| 12 | Painel da coordenação | Fase 2 |
| 13 | LGPD completa, backups, métricas, ajuda e portão para dados reais | Fase 3 |

**Meta dos Blocos 0–5:** demonstrar, publicado na internet, **um caso fictício completo**: o professor registra → a coordenação assume, anota, define retorno → resolve.

---

## Bloco 0 — Base do projeto

**Objetivo:** repositório pronto para trabalhar com qualidade desde o primeiro commit.

**Entregas**
- Monorepo `pnpm` com `apps/api`, `apps/web`, `packages/shared`; TypeScript estrito com config base compartilhada.
- Biome (lint + format), Vitest em cada pacote, Playwright configurado com um teste de fumaça.
- `docker-compose.yml` com **apenas** o PostgreSQL (banco de desenvolvimento e banco de teste separados).
- Scripts do AGENTS.md seção 7. `pnpm check` = format check + lint + typecheck + testes + build.
- API Fastify com `GET /health` (raiz) e prefixo `/api` reservado; web com página inicial "CoordenaFácil"; `packages/shared` com um schema `zod` de exemplo.
- Variável `APP_ENV` (`development|demo|production`) lida e validada em um único módulo de configuração.
- `.env.example`, `.gitignore` (inclui `.env` e a pasta de uploads), `README.md` curto (como rodar).
- GitHub Actions rodando `pnpm check` com PostgreSQL como serviço.
- Repositório git iniciado, branch `main`, primeiro commit; tabela de comandos do AGENTS.md conferida.

**Critérios de aceite**
- Em clone limpo: `pnpm install && pnpm db:up && pnpm check` passa.
- `pnpm dev` serve a API (`/health`) e o front.
- `pnpm e2e` passa o teste de fumaça.

**Testes obrigatórios:** `/health` (integração), schema compartilhado (unitário), validação de `APP_ENV` (valor inválido derruba a inicialização), renderização da página inicial (componente).

**Fora do bloco:** qualquer tabela, login ou tela de verdade.

---

## Bloco 1 — Modelo de dados mínimo

**Objetivo:** só as tabelas que a fatia vertical precisa, com regras de integridade e dados fictícios. **As demais tabelas nascem nos blocos que as usam** (migrations incrementais).

**Entregas**
- Schema Drizzle e migrations para: `users`, `sessions`, `students`, `school_classes`, `enrollments` (**com período**: `start_date`, `end_date`), `occurrence_types`, `occurrences` (inclui `assigned_to`, `follow_up_due_date`, `sige_registered_at`, `deleted_reason`), `occurrence_notes`, `audit_log`, `settings`. Ver BLUEPRINT §7.
- Extensões `pg_trgm` e `unaccent`; índices do BLUEPRINT §7.
- Restrições: chaves estrangeiras; `end_date >= start_date` em matrículas; **índice único parcial: no máximo uma matrícula ativa por aluno**; matrícula do aluno única quando existe.
- `audit_log` imutável: *trigger* que lança exceção em `UPDATE` e `DELETE`.
- **Endurecimento para Supabase, de forma condicional:** em todas as tabelas, habilitar RLS **sem políticas** e revogar privilégios de `anon` e `authenticated` **somente se esses papéis existirem** (`pg_roles`), para a mesma migration rodar no Postgres local e no Supabase.
- **Seeds fictícios** (`@faker-js/faker` em `pt_BR`): 1 direção, 1 coordenação, 1 secretaria, 3 professores, 6 turmas, ~120 alunos com matrículas, tipos de ocorrência, alguns alunos com histórico de troca de turma, **5 casos fictícios prontos** para o roteiro de `docs/AVALIACAO.md`. Senhas de seed só para desenvolvimento/demonstração, documentadas no README.
- Comando separado de **dados de referência** (tipos de ocorrência, settings padrão) que pode rodar em qualquer ambiente; o comando de **seed fictício** funciona em `development` e `demo` e **recusa rodar em `production`** (use `APP_ENV`, não `NODE_ENV`).
- `db:reset` recria tudo do zero (só em `development`).

**Critérios de aceite:** migrations aplicam em banco vazio; `db:reset && db:seed` funciona; seed recusa `production`.

**Testes obrigatórios (integração, PostgreSQL real local):**
- Migração em banco vazio.
- Matrícula com `end_date < start_date` é rejeitada; **duas matrículas ativas para o mesmo aluno** são rejeitadas; transferir (fechar uma e abrir outra) é aceito e preserva o histórico.
- Matrícula do aluno duplicada é rejeitada.
- `UPDATE` e `DELETE` em `audit_log` falham.
- Todas as tabelas do schema têm RLS habilitado (consulta em `pg_class`).
- Busca por similaridade encontra "João" ao digitar "joao" e "Joaum" (limiar documentado).
- Seed recusa `production`.

**Fora do bloco:** API, telas.

---

## Bloco 2 — Login, permissões e auditoria

**Objetivo:** ninguém acessa nada sem estar autorizado, e tudo que é sensível deixa rastro.

**Entregas**
- Login por e-mail e senha, logout, cookie de sessão (`HttpOnly`, `Secure` fora de `development`, `SameSite=Lax`), expiração absoluta (12 h) e por inatividade (2 h), configuráveis em constantes. Rotas sob `/api/auth/*`.
- Senha com argon2id; mínimo de 10 caracteres; checagem contra lista de senhas comuns embutida; **troca obrigatória no primeiro acesso** (`must_change_password`).
- *Rate limit* e bloqueio progressivo (ex.: 5 falhas → espera de 15 min por conta + IP). Mensagem de erro genérica (não revela se o e-mail existe).
- CSRF: cookie `SameSite=Lax` + cabeçalho obrigatório nas requisições que alteram dados.
- `helmet`, CORS desnecessário (mesma origem; manter fechado), logger `pino` com redação de dados pessoais.
- Módulo `policies/` com `can(user, action, resource)`; matriz do BLUEPRINT §8 em `packages/shared` como dado; *pre-handlers* `requireAuth` e `requirePermission`.
- Gestão de usuários (só direção): criar (senha provisória exibida **uma vez**), desativar, redefinir senha.
- Comando `pnpm admin:create` para criar a primeira conta de direção em qualquer ambiente (senha provisória exibida uma vez; troca obrigatória).
- Serviço `audit.log({actor, action, entity, entityId, meta})` e a **lista oficial de ações** em `packages/shared` (ex.: `auth.login`, `auth.login_failed`, `user.create`, `occurrence.view`...). Login, logout, falha de login e gestão de usuários já auditados.

**Critérios de aceite:** regras funcionando por API; nenhuma rota (exceto `/health`, login e verificação pública futura) acessível sem sessão.

**Testes obrigatórios**
- **Teste de matriz:** para cada rota existente × cada papel → esperado 401/403/sucesso, gerado a partir da matriz de permissões (vale automaticamente para blocos futuros).
- Bloqueio por tentativas; mensagem genérica; sessão expira (absoluta e por inatividade); senha comum rejeitada; troca obrigatória no primeiro acesso.
- Requisição que altera dados sem o cabeçalho CSRF é rejeitada.
- Eventos de auditoria criados; log da aplicação não contém e-mail nem senha.
- Hash de senha não aparece em nenhuma resposta.

**Fora do bloco:** telas de login (Bloco 3).

---

## Bloco 3 — Fundação da interface

**Objetivo:** o "jeito" de toda a interface, pensado para quem tem pouca familiaridade com tecnologia. **Siga os Princípios de UX (BLUEPRINT §4) à risca.**

**Entregas**
- *Design tokens* (cores com contraste verificado, tipografia base 18 px em `rem`, espaçamentos) e controle **A− / A+** de tamanho de letra (preferência guardada no aparelho).
- Componentes: `Button` (≥ 48 px, sempre com texto), `TextField`, `TextArea`, `ChoiceButtons`, `Stepper` ("Passo X de Y"), `BigTile`, `Alert`, `ConfirmDialog` (botões com verbo), `UndoToast`, `PageShell` (botão **Início** fixo, nome da pessoa e **Sair**), `ErrorBoundary` amigável.
- **Tela "O sistema está acordando"** (princípio 15): ao abrir o app, o front chama `/health` com tempo limite; se demorar, mostra a mensagem em linguagem simples e tenta de novo, sem tela em branco.
- **Identificação do ambiente:** se `APP_ENV=demo`, identificar dados fictícios em todas as telas (a API informa o ambiente por endpoint público sem dados sensíveis). Na revisão visual pós-plano autorizada pelo humano, a faixa superior foi substituída por "Ambiente de testes · Dados fictícios" no rodapé, preservando APP_ENV e o portão real.
- Todos os textos em `apps/web/src/strings/pt-BR.ts`; mapeamento de **códigos de erro da API** para mensagens que dizem o que fazer.
- Páginas: Login, Troca de senha obrigatória, **Início** (2–5 botões grandes por papel), "Sem permissão", "Página não encontrada".
- Cliente HTTP com cabeçalho CSRF e tratamento de sessão expirada (aviso antes de expirar sem perder o preenchimento).
- **Casco PWA:** manifesto e service worker que faz *precache* só do casco do app. **Sem cache de respostas da API.**
- `docs/ux-checklist.md`: checklist dos 15 princípios, usada para revisar cada tela nova.

**Critérios de aceite:** login real funciona ponta a ponta; telas usáveis em 360 px de largura e em desktop; sem rolagem horizontal com letra em 200%.

**Testes obrigatórios**
- e2e: login, troca de senha obrigatória, logout, acesso negado.
- e2e: API lenta/indisponível mostra "sistema acordando" (simule atraso) e recupera.
- `@axe-core/playwright`: **zero violações sérias** em todas as páginas.
- Navegação completa por teclado no login e no Início.
- Teste que falha se houver texto fixo (fora de `pt-BR.ts`) nos componentes.
- Teste de tamanho do botão (≥ 48 px).
- Faixa de demonstração aparece só com `APP_ENV=demo`.

**Fora do bloco:** telas de ocorrências e demais.

---

## Bloco 4 — Ocorrências com acompanhamento (caso fictício completo)

**Objetivo:** o coração do sistema, **de ponta a ponta com alunos fictícios**: registrar → assumir → anotar → definir retorno → resolver. Ao final, dá para colocar o sistema na mão de uma pessoa.

**Entregas**
- Leitura de alunos para essa fatia: `GET /api/students/lookup` (lista mínima: id, nome, turma atual) e `POST /api/students/search` com `{ "q": "nome" }` no corpo (ignora acento e caixa, **tolera erro de digitação**, máx. 20). O transporte por POST mantém nomes fora de URLs, conforme decisão D-005 aprovada pelo humano. Dados do responsável nunca saem desses endpoints. (Cadastro e importação ficam no Bloco 6.)
- API de ocorrências: criar, listar (filtros: aluno, tipo, status, período, autor, responsável), ver, editar, mudar status, anotar acompanhamento, excluir (lógico). **`id` e `client_created_at` aceitos do cliente, criação idempotente pelo `id`** (prepara o offline sem refazer migration).
- **Assumir acompanhamento:** botão grande "Vou cuidar deste caso" grava `assigned_to`; **data de retorno** opcional (`follow_up_due_date`) com atalhos ("Amanhã", "Em 3 dias", "Em 1 semana", escolher data). Auditado.
- Visibilidade: professor vê **só as próprias**; coordenação/direção veem todas; secretaria não vê. Edição pelo autor até 24 h; coordenação/direção sempre.
- Estados: `open → in_progress → resolved` (reabrir permitido à coordenação/direção); cada mudança auditada.
- Campo opcional **"Lançado no SIGE em"** (`sige_registered_at`) + caixa "Já lancei no SIGE", **visível só se `sige_enabled`** (configuração da direção, desligada por padrão; validar com a escola se faz sentido).
- Telas (BLUEPRINT §4): **assistente de 3 passos** (Quem? → O que aconteceu? → Revisar e salvar), recentes, turma → aluno + busca; tipos em botões grandes; "Agora" com opção "Mudar"; tela final com "Registrar outra" / "Voltar ao início".
- "Minhas ocorrências" (professor); lista da coordenação com abas **Abertas / Em acompanhamento / Resolvidas**; detalhe com linha do tempo e botões grandes; **Histórico do aluno** (coordenação/direção).
- **"Meus retornos"** (tile na tela inicial da coordenação/direção): casos sob responsabilidade da pessoa, com retorno vencido ou para hoje primeiro; vazio mostra mensagem amigável.
- Auditoria: `occurrence.create/view/update/status/assign/note/delete`.
- `docs/AVALIACAO.md` já traz os cenários; confirme que os 5 casos fictícios do seed correspondem a eles e ajuste o seed se precisar.

**Critérios de aceite:** professor registra em ≤ 3 telas; coordenação assume, anota, define retorno e resolve; "Meus retornos" mostra o que está vencendo.

**Testes obrigatórios**
- Matriz de permissões (inclui: professor não acessa ocorrência de outro por `id`; secretaria recebe 403).
- Criação idempotente (mesmo `id` duas vezes → um registro).
- Transições de status válidas e inválidas; janela de 24 h de edição.
- "Assumir acompanhamento" e "Meus retornos" (vencido, hoje, futuro, sem retorno).
- Filtros e busca de aluno com erro de digitação e acentos.
- Auditoria gerada em cada ação.
- e2e do **caso completo**: professor registra → coordenação assume, anota, define retorno → resolve. Conte as interações do fluxo do professor e afirme ≤ 3 telas.
- `axe` sem violações sérias nas telas novas.

**Fora do bloco:** CSV, atestados, PDFs, voz, offline, duplicidade, painel de contadores.

---

## Bloco 5 — Publicação de demonstração (Supabase + Render)

**Objetivo:** o caso completo rodando na internet, com dados fictícios, para mostrar a pessoas reais. Leia BLUEPRINT §9 e §14.

**Entregas (CLI)**
- `render.yaml`: **um** Web Service gratuito (Node), comando de build (`pnpm install --frozen-lockfile && pnpm build`), comando de início, `healthCheckPath: /health`, variáveis de ambiente (segredos com `sync: false`: `DATABASE_URL`, segredo de sessão etc.), `APP_ENV=demo`.
- Fastify servindo `apps/web/dist` com *fallback* de SPA (rotas que não começam com `/api` nem `/health`), cache longo para arquivos com hash e **sem cache** para `index.html` e service worker.
- `docs/deploy.md` com o passo a passo **para o humano**: criar o projeto no Supabase (região mais próxima do Brasil; guardar a senha do banco), obter a **string do pooler em modo sessão**, criar o serviço no Render a partir do `render.yaml`, preencher variáveis, rodar `pnpm db:migrate` e o seed apontando para o Supabase, criar o primeiro usuário (`pnpm admin:create`), **como retomar o projeto pausado** do Supabase antes de uma demonstração, limites do plano gratuito.
- Script `scripts/check-supabase-exposure`: usa a chave pública (`anon`) para tentar ler as tabelas pela API do Supabase e **falha se vier qualquer dado**.
- Teste de fumaça `E2E_BASE_URL`: o mesmo caso completo do Bloco 4 contra a URL publicada.
- Garantia no código: com `APP_ENV` `demo` ou `production`, **driver de arquivos local é proibido** (a aplicação recusa subir) — prepara o Bloco 8.

**PARE aqui e peça ao humano** para executar `docs/deploy.md` (criar contas e projetos, preencher variáveis, rodar migrations). A CLI não cria contas nem acessa o painel. Quando o humano disser que está no ar e informar a URL, rode o teste de fumaça e o script de exposição contra ela e registre o resultado.

**Critérios de aceite:** URL pública abre, mostra a faixa de demonstração, o caso completo funciona; a primeira abertura depois de ocioso mostra "O sistema está acordando"; o script de exposição passa; **busca com erro de digitação funciona no Supabase** (valida extensões e `search_path`).

**Testes obrigatórios**
- Teste de configuração: `render.yaml` válido e sem segredos escritos nele.
- Servir o front: `/` e rota desconhecida do front devolvem `index.html`; `/api/rota-inexistente` devolve 404 JSON.
- Cabeçalhos de cache corretos (`index.html` e service worker sem cache).
- Aplicação recusa subir com `APP_ENV=demo|production` e driver de arquivos local.
- Fumaça e exposição contra a URL publicada (quando fornecida).

**Depois deste bloco:** aplique a **primeira rodada de avaliação** (`docs/AVALIACAO.md`) e a **decisão** sobre o Bloco 9 (offline) com base no que a escola disser.

---

## Bloco 6 — Alunos, turmas, transferência e importação CSV

**Objetivo:** a base real de alunos, sem ninguém cadastrar um por um, preservando o histórico de turma.

**Entregas**
- API e telas: turmas (CRUD), alunos (CRUD, inativar), **matrícula em turma com período**; ação **"Transferir de turma"** (fecha a matrícula atual e abre a nova; preserva o histórico) e visão do histórico de turmas do aluno.
- Dados do responsável só para secretaria, coordenação e direção.
- **Importação CSV** em 3 passos (escolher arquivo → revisar → confirmar):
  - colunas: `nome`, `matricula`, `turma`, opcionais `responsavel`, `telefone`;
  - separador `;` ou `,` e codificação UTF-8 **ou Windows-1252** (CSV do Excel brasileiro);
  - **simulação** antes de gravar, com erros por linha em linguagem simples;
  - idempotente pela matrícula do aluno (reimportar atualiza, não duplica); mudança de turma na planilha vira transferência; limite de linhas e de tamanho.
- Auditoria: importação, criação, edição, inativação e transferência.

**Critérios de aceite:** secretaria importa uma planilha salva pelo Excel e vê o resultado antes de confirmar; aluno que muda de turma mantém o histórico.

**Testes obrigatórios**
- Importação: CSV em Windows-1252 com `;`; simulação não grava nada; reimportação não duplica; linha inválida gera erro legível; arquivo grande demais é recusado; mudança de turma gera transferência (uma matrícula ativa).
- Transferência preserva o histórico e nunca deixa duas matrículas ativas.
- Matriz de permissões (professor não vê responsável/telefone, nem na resposta da API).
- e2e do fluxo de importação.

**Fora do bloco:** XLSX (só CSV).

---

## Bloco 7 — Documentos em PDF com verificação (inclui Relatório/Ata)

**Objetivo:** emitir documentos só quando realmente precisar imprimir ou anexar, com como conferir se são verdadeiros.

**Entregas**
- Tabela `issued_documents` (migration deste bloco).
- Configurações da escola (direção edita): nome, cidade, nome da direção, cabeçalho, logo opcional.
- Três modelos:
  1. **Declaração de matrícula**;
  2. **Declaração de comparecimento do responsável** (data e horário preenchidos na hora);
  3. **Relatório/Ata de ocorrência**, gerado a partir de uma ocorrência, com linhas de assinatura, **pronto para anexar no SIGE** quando a escola usar. **Use o modelo real da escola** (BLUEPRINT §15, item 2); até recebê-lo, implemente um modelo genérico claramente marcado "modelo provisório". Meta de tamanho: bem abaixo de 5 MB (limite do SIGE), em PDF.
- Modelos parametrizados para a escola ajustar o texto sem mexer na lógica.
- PDF A4 legível em impressora preto e branco, **fonte com acentos embutida**, data por extenso em pt-BR.
- **Código de verificação aleatório + QR Code** em cada documento; `payload` guarda o retrato dos dados; reimpressão regenera **o mesmo conteúdo**.
- Página pública do front em `/verify/:code`, que consulta `GET /api/verify/:code` (sem login, com *rate limit*): mostra **apenas** tipo, data de emissão, nome da escola e válido/revogado. **Nenhum dado do aluno.**
- Revogação (coordenação/direção). Auditoria de emissão, reimpressão e revogação.
- Telas: Documentos → escolher modelo → aluno (ou ocorrência, para a Ata) → completar o que falta → prévia → **Gerar PDF**; lista de documentos emitidos. Na tela da ocorrência, atalho "Gerar Relatório/Ata".

**Critérios de aceite:** secretaria emite declaração de matrícula em ≤ 3 telas; coordenação gera a Ata a partir de uma ocorrência em ≤ 3 telas; QR leva à verificação.

**Testes obrigatórios**
- PDF válido; texto extraído contém acentos corretos; tamanho do PDF da Ata < 1 MB com o modelo padrão.
- Código único; verificação de código inexistente/revogado.
- **A resposta da verificação pública não contém o nome do aluno** (teste explícito).
- Reimpressão produz texto idêntico.
- Matriz de permissões por modelo (secretaria não emite a Ata).
- e2e da emissão.

**Fora do bloco:** boletim (sem notas no sistema); integração com o SIGE.

---

## Bloco 8 — Atestados

**Objetivo:** registrar atestado com o mínimo de dados. **Núcleo = aluno + período.** O anexo existe, mas **vem desligado**.

**Entregas**
- Tabelas `medical_certificates` e `files` (migration deste bloco).
- API: registrar (aluno, período, observação ≤ 200 caracteres com aviso "não escreva diagnóstico nem CID"), listar/filtrar, ver, excluir (lógico, auditado). Permissão: secretaria, coordenação, direção.
- Telas em assistente: **Aluno → Datas** (atalhos "Hoje", "1 dia", "2 dias", "3 dias", calendário) **→ Salvar**.
- **Anexo opcional**, controlado por `certificate_attachment_enabled` (direção; **padrão desligado**). Desligado: a tela não mostra o passo de foto e a API recusa upload (`FEATURE_DISABLED`). Ligado:
  - tipos permitidos (JPEG, PNG, WebP, PDF), **checagem por *magic bytes***, limite de tamanho; `sharp` redimensiona (lado maior ≤ 1600 px, qualidade ~80) e **remove EXIF**;
  - passo extra **Foto** (câmera do celular, prévia, girar) com compressão no cliente;
  - aviso na tela: "A foto pode conter informações de saúde. Só anexe se a escola decidiu guardar."
- Interface `FileStorage` com dois drivers escolhidos por `STORAGE_DRIVER`: **`local`** (disco privado; só `development` e testes) e **`supabase`** (Supabase Storage, **bucket privado**, acesso só pelo servidor com a chave de serviço). Chaves aleatórias, **nunca** servido como estático. Download por endpoint autenticado que **audita** (`certificate.download`), com `X-Content-Type-Options: nosniff`.
- Suíte de **teste de contrato** do `FileStorage` que roda no driver local sempre e no driver Supabase **somente** quando as variáveis `SUPABASE_TEST_*` existirem.
- Instruções em `docs/deploy.md` para criar o bucket privado no Supabase.

**Critérios de aceite:** registrar atestado leva poucos toques; com anexo desligado nada de arquivo é aceito; com anexo ligado, o arquivo não é acessível sem login.

**Testes obrigatórios**
- Núcleo: período inválido rejeitado; permissões (professor recebe 403); **não existe campo de CID/diagnóstico** no schema nem na API.
- Com anexo desligado: upload recusado e passo de foto ausente.
- Com anexo ligado: `.exe` renomeado para `.jpg` rejeitado; arquivo grande demais rejeitado; EXIF removido (fixture com GPS gerada no teste); download audita e exige sessão; URL não adivinhável.
- Contrato do `FileStorage`.
- e2e do assistente (com e sem anexo).

**Fora do bloco:** offline (Bloco 9).

---

## Bloco 9 — Modo offline e sincronização (**condicional**)

**Antes de começar, PARE e confirme com o humano:** a internet instável é dor real na escola-piloto? **Se não for, pule para o Bloco 10** e registre a decisão no PROGRESS.

**Objetivo:** não perder registro por falta de internet. Siga BLUEPRINT §10.1.

**Entregas**
- Dexie (IndexedDB): lista mínima de alunos (id, nome, turma) e **fila de envio** (`pending/syncing/synced/failed/needs_review`), vinculada ao `userId`.
- Opção no login **"Este é um computador compartilhado"**: desliga todo armazenamento offline.
- Criação offline de **ocorrência** e, se o anexo estiver habilitado, **atestado** (foto já comprimida; limite total da fila).
- `POST /api/sync/push` em lote, **idempotente** pelo `id`, resposta item a item; rejeita itens de outro usuário.
- Disparos de envio: abrir o app, voltar a internet, botão "Enviar agora"; repetição com espera crescente; *Background Sync* como melhoria opcional.
- Avisos em linguagem simples: "Sem internet. Seus registros serão enviados quando a conexão voltar." / "Pendentes de envio (N)"; item com falha mostra **o que fazer**.
- *Logout* com pendências avisa; ao sair, limpa fila e lista de alunos.
- Service worker: casco do app em cache; **API nunca cacheada**.

**Critérios de aceite:** com internet desligada, professor registra ocorrência; ao voltar, ela aparece na coordenação **uma única vez**.

**Testes obrigatórios**
- Unitário: máquina de estados da fila e espera crescente.
- Integração: `/api/sync/push` idempotente; item de outro usuário rejeitado.
- e2e com `context.setOffline(true)`: criar offline → "pendente" → online → enviado uma vez.
- *Logout* limpa a fila; modo compartilhado não grava nada no IndexedDB.
- Fila respeita o limite de espaço.

---

## Bloco 10 — Aviso de possível duplicidade

**Objetivo:** avisar sem bloquear. Siga BLUEPRINT §10.2. Funciona **online**; a parte offline só se o Bloco 9 foi feito.

**Entregas**
- Detecção no servidor (criação online e, se existir, `/api/sync/push`): mesmo aluno + mesmo dia **no fuso da escola** + **outro autor** + outro registro não excluído.
- Registro **sempre salvo**, com `review_flag = possible_duplicate`. A resposta ao autor traz só `reason`. **Nada** do outro registro: nem conteúdo, nem tipo, nem identidade ou papel do outro autor.
- Interface: "Já existe um registro parecido sobre este aluno hoje." com três botões grandes: **"É outro caso — manter os dois"**, **"É o mesmo — retirar o meu"**, **"Decidir depois"**.
- **"Retirar o meu"**: permissão explícita do autor **somente** enquanto sinalizado; exclusão lógica com `deleted_reason = withdrawn_duplicate`, auditada. Atualize `policies/` e a matriz em `packages/shared`.
- Selo "possível repetido" para coordenação/direção nos dois registros.
- Decisões auditadas.

**Critérios de aceite:** o cenário real (professor registra o que a coordenação já registrou) gera o aviso; nenhuma escolha perde dado sem ação do autor.

**Testes obrigatórios**
- Regra de detecção: mesmo/diferente aluno, dia (incluindo virada de dia no fuso da escola), autor igual (não avisa), registro excluído (não avisa).
- A resposta ao autor **não vaza** descrição, tipo, nem identidade/papel do outro autor.
- "Manter os dois" limpa a flag; "retirar o meu" faz exclusão lógica auditada **só se** sinalizado (sem flag → 403); "decidir depois" mantém a flag.
- Teste de matriz atualizado com a nova permissão.
- e2e do cenário (e do offline, se o Bloco 9 existir).

**Fora do bloco:** mesclar registros.

---

## Bloco 11 — Transcrição por voz

Dividido em **11a (spike)** e **11b (implementação)**. Revisão D-007 autorizada pelo humano: dispensar o teste por arquivos e implementar gravação direta na ocorrência com API gratuita e sugestão de escrita. Siga BLUEPRINT §11 e ADR 0001. A bancada anterior permanece opcional; sua parada não bloqueia esta demonstração. Não apresentar medições não executadas como aprovação.

### 11a — Spike: qual motor usar?

**Entregas**
- Página de teste **somente para desenvolvimento** (excluída do build de produção) em `apps/web/spikes/dictation` que, para cada modelo candidato (Whisper `tiny`, `base`, `small` via `@huggingface/transformers`; verificar se há modelo mais leve com suporte a português), mede: tamanho do download, tempo de carga, tempo de transcrição por segundo de áudio, memória quando disponível e **taxa de erro de palavras (WER)** contra o texto de referência.
- `docs/spike-dictation.md`: instruções para o humano — gravar ~20 frases **fictícias** em português (fala natural de professor, com ruído de sala), onde colocar os arquivos, e rodar em **pelo menos um celular simples** e um computador comum.
- Referência opcional com o ditado do navegador (Web Speech API) apenas como comparação, **sem uso em produção** (pode enviar áudio a terceiros).
- Critérios de decisão escritos antes de medir: WER aceitável, tempo máximo de espera, não travar em celular com pouca memória, tamanho do download viável.

**Roteiro original, dispensado pelo humano em D-007:** parar para gravar arquivos e rodar nos aparelhos. A implementação da demonstração passa à gravação direta; testes naturais serão feitos no formulário.

Registre a decisão revisada e suas limitações em `docs/adr/0001-transcricao.md`. O 11a não teve sua validação empírica concluída; foi substituído por decisão explícita do humano, sem apagar a bancada/histórico.

### 11b — Implementação

**Entregas (conforme o ADR)**
- Captura MediaRecorder/áudio transitório no navegador e interface de provedor no servidor, com implementação falsa nos testes. Chave Groq somente no servidor; nenhum modelo local no build do aplicativo.
- Hook useDictation e botão Ditar relato no passo 2, com permissão, ouvindo, parar, transcrevendo, cancelar e limite de sessenta segundos; revisão normal antes de salvar.
- Aviso explícito de processamento externo do áudio/texto pela Groq. Gravação direta substitui seleção/importação de arquivos e não exige baixar modelo no aparelho.
- Texto transcrito acrescentado à descrição editável; áudio não persistido pela aplicação, encaminhado somente pelo servidor autenticado à Groq e descartado. Recursos liberados ao parar/cancelar/sair/ocultar/perder sessão.
- Chave dictation_enabled pela direção, padrão desligado, configuração de chave e bloqueio em production até avaliação específica para dados reais.
- Melhorar escrita com sugestão editável, aceitar/manter original e proteção contra aplicar resposta antiga sobre alterações novas. Preservar fatos é instrução ao modelo e conferência humana, não garantia automática.
- Falta de suporte/microfone, permissão negada, cota ou falha externa mantêm a digitação e o relato existentes. Orientação sobre microfone do teclado quando necessário.

**Testes obrigatórios**
- Unitário com captura/provedor falsos: descarte, WAV/duração, permissão, resposta externa, erros/cota e limites.
- Matriz nas rotas, CSRF, habilitação, bloqueio de production, auditoria sem conteúdo e falha de auditoria antes do encaminhamento; teto diário persistente.
- e2e: gravação direta com microfone simulado, áudio enviado só à API autenticada; texto aparece/editável e somente texto escolhido é salvo. Chave e conexão Groq não chegam ao navegador; nada de áudio na fila offline/logs/banco/Storage.
- Sugestão opcional e resultado atrasado não sobrescrevem edição nova; falta de suporte/negação/cota permitem seguir manualmente; cancelamento/navegação encerram tracks.
- Documentação de conta/chave gratuita, ativação pela direção e teste natural no formulário; serviço real depende da chave humana, sem exigir os vinte arquivos.

---

## Bloco 12 — Painel da coordenação

**Objetivo:** alertas e números para quem acompanha vários casos. ("Meus retornos" já existe desde o Bloco 4.)

**Concluído em 12/12/2026:** /painel e listas de vinte itens, limites 3/7 em settings configuráveis pela direção, SQL compartilhado entre contagem/lista, migration 0005 com índices e histórico unificado em /alunos/:id/historico. Regras de calendário, prazo estrito e escopo dos alertas documentados no BLUEPRINT/README. Check com 425 testes e 55 e2e aprovados; matriz completa, limites/fuso, contadores/listas, falha de auditoria, paginação e axe cobertos. Migration/deploy e verificação em aparelho físico seguem o roteiro humano de docs/deploy.md.

**Entregas**
- Painel (coordenação/direção) com **contadores e listas simples**, cada um levando à lista filtrada:
  - ocorrências por status;
  - alunos com **N ou mais ocorrências nos últimos 30 dias** (N configurável, padrão 3);
  - ocorrências **graves abertas há mais de 7 dias** (prazo configurável);
  - **casos sem responsável** (ninguém assumiu);
  - atestados registrados nos últimos 7 dias;
  - se `sige_enabled`: ocorrências graves **ainda não lançadas no SIGE**.
- Regras calculadas em SQL, limites em `settings`, índices adequados.
- **Histórico do aluno** unificado: ocorrências + atestados em linha do tempo.
- Sem gráficos complicados; números grandes e frases curtas.

**Testes obrigatórios**
- Regras de alerta com fixtures (limites, exatamente no limite, fuso).
- Contadores consistentes com as listas que abrem.
- Matriz de permissões (professor e secretaria: 403).
- `axe` sem violações sérias.

---

## Bloco 13 — LGPD completa, backups, métricas, ajuda e portão para dados reais

**Implementação técnica concluída em 12/12/2026:** direitos JSON/PDF/anonimização, retenção desligada, auditoria, métricas/CSV, ajuda/aviso, cópia criptografada banco+Storage e papel mínimo local. Migration 0006, dezesseis tabelas, sete migrations. Check com 459 testes e 62 e2e aprovados; restauração compara dados relacionados/arquivos e controles. Portão real NÃO LIBERADO: aprovações jurídicas, prazo/aviso, planos/regiões, pooler/grants e teste operacional no provedor permanecem humanos em docs/portao-dados-reais.md. render.yaml permanece demo/free; template production pago separado não foi aplicado.

**Objetivo:** deixar o sistema pronto para um piloto real e para a defesa do TCC. **Nenhum dado real entra antes do portão** (BLUEPRINT §9).

**Entregas**
- **Direitos do titular (só direção):** exportar dados de um aluno (JSON + PDF) e **anonimizar** aluno (irreversível; preserva o `audit_log`), ambos auditados.
- **Retenção:** período configurável e rotina de limpeza/anonimização, **desligada por padrão** (prazo é decisão do humano com a escola/jurídico).
- **Visualizador do log de auditoria** (direção) com filtros por pessoa, ação e período.
- `docs/lgpd.md`: inventário de dados, finalidades, quem acessa, retenção, resposta a incidente, **rascunho** de aviso de privacidade marcado "para revisão jurídica"; página "Aviso de privacidade" no app.
- **Portão de dados reais:** `docs/portao-dados-reais.md` com o checklist do BLUEPRINT §9, cada item com status e responsável; **a CLI não marca itens jurídicos como cumpridos**. Inclui: planos pagos do Supabase e do Render, **região/transferência internacional (Render sem região no Brasil)**, autorizações, backup testado.
- **Papel de banco com privilégios mínimos** para a API (sem alterar/apagar `audit_log`), se viável com o pooler do Supabase; documentar o procedimento.
- **Backups:** `scripts/backup.sh` (banco via `pg_dump` + arquivos do Storage), criptografia, `scripts/restore.sh`, procedimento documentado; teste de **ida e volta** (backup → restaurar em banco novo → conferir dados). **Nunca** guardar backup de dados reais em repositório ou serviço sem criptografia e autorização.
- **Segurança:** `pnpm audit` sem altas/críticas; teste de cabeçalhos; testes de *rate limit*; `scripts/check-supabase-exposure` incluído na rotina; `docs/security-checklist.md` (estilo OWASP ASVS nível 1, cada item com status).
- **Métricas para o TCC:** tabela `usage_metrics` (evento, papel, duração, offline) medindo o tempo do fluxo "registrar ocorrência" **sem** aluno nem texto; exportação CSV (direção); `docs/tcc-metrics.md` explicando como calcular tempo médio e papel economizado (premissas explícitas). Diferença entre estas métricas automáticas e as observações do `docs/AVALIACAO.md` descrita no documento.
- **Ajuda no app:** dicas na primeira vez em cada tela principal e botão **"Como faço?"** com passo a passo curto por tela.
- **Implantação de piloto:** atualizar `render.yaml` e `docs/deploy.md` para `APP_ENV=production` em plano pago, com checklist de virada (sem seed fictício; só dados de referência; primeiro usuário por `pnpm admin:create`).

**Testes obrigatórios**
- Exportação traz exatamente os dados do aluno e de mais ninguém.
- Anonimização é irreversível e mantém a auditoria.
- Backup → restauração reproduz dados e arquivos.
- Métricas não gravam identificadores de aluno nem texto livre.
- Cabeçalhos de segurança presentes; limites de taxa funcionam.
- Seed fictício continua recusando `production`.
- e2e dos fluxos críticos de ponta a ponta (professor, secretaria, coordenação, direção).

**Fora do bloco:** itens de "Depois" do BLUEPRINT §3.
