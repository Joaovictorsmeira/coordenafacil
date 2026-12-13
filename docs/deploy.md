# Publicar a demonstração com Supabase e Render

## Atualizar a revisão visual da rotina escolar

Esta revisão não adiciona migration, chave, bucket ou variável de ambiente. Mantenha APP_ENV=demo e publique a main com Manual Deploy → Deploy latest commit no Render. Depois de salvar os formulários abertos, use Atualizar aplicativo se a PWA avisar de uma versão nova.

Para corrigir os nomes intactos dos alunos do seed antigo que receberam títulos como Dr., execute uma vez no computador, usando o arquivo de ambiente fictício que já aponta para essa demonstração:

```powershell
node --env-file=.env.demo --run db:demo:presentation
```

Esse comando é opcional para uma base nova. Ele confere id, matrícula e nome antigo, preserva cadastros editados/anonimizados, não reinicia a base nem muda documentos emitidos, e recusa production. Não faz parte do deploy automático. Na demonstração deste projeto, a execução explícita de 13/12/2026 já atualizou 120 nomes; não é necessário repeti-la nessa base. Entre novamente para atualizar a lista de referência do aparelho; conclua envios pendentes antes de sair.

Documentos novos usam Escola Coordena Fácil quando não há configuração escolar própria. Se a direção já salvou outros dados, ajuste o nome em Documentos → Dados da escola; o sistema preserva essa escolha e os retratos já emitidos. O rodapé identifica discretamente o ambiente fictício. A aparência de uso escolar não libera o portão de dados reais.

Este roteiro usa somente dados fictícios. O Bloco 5 será concluído depois de validar a URL publicada. A preparação local está na branch `block-05-demo-deploy`.

## Ordem dos passos

Prepare o banco no Supabase antes de finalizar a publicação no Render. Você pode preencher o formulário do Render antes, mas precisa de DATABASE_URL do Supabase, do segredo AUTH_SECRET e das migrations aplicadas para o sistema funcionar. Se o código já está no GitHub, continue na seção 2. A seção 5 mostra tanto a configuração automática por Blueprint quanto os campos da tela Web Service.

## 1. Preparar o repositório

Crie suas contas no GitHub, Supabase e Render, se ainda não tiver. Publique o repositório no GitHub, preservando `.gitignore`. Antes de enviar, confira `git status` e garanta que nenhum arquivo `.env` esteja incluído. A ferramenta não faz push automaticamente.

Se ainda não houver remoto configurado, depois de criar um repositório vazio no seu GitHub execute você mesmo, substituindo o endereço pelo seu:

```powershell
git remote add origin https://github.com/SEU_USUARIO/coordenafacil.git
git push -u origin block-05-demo-deploy
```

O Render deve receber o commit que contém `render.yaml`. Enquanto o Bloco 5 estiver na branch de preparação, publique e selecione `block-05-demo-deploy` no Blueprint. O serviço acompanha a branch escolhida para o Blueprint. Ao concluir e fazer merge, altere a branch do serviço para `main` no painel. [Branch do Blueprint](https://render.com/docs/blueprint-spec).

Na máquina local, mantenha Node.js 26 e pnpm 10.34.9. Execute `pnpm install --frozen-lockfile` e `pnpm build`. Os testes de integração continuam usando somente o PostgreSQL local do Docker.

## 2. Criar o projeto no Supabase

Crie um projeto dedicado à demonstração. Escolha São Paulo, se disponível, ou a região mais próxima do Brasil indicada no painel. Guarde a senha do banco em um gerenciador de senhas. [Regiões disponíveis](https://supabase.com/docs/guides/platform/regions).

Na seção **Data API**, desative **Enable Data API**. O aplicativo acessa o PostgreSQL pelo servidor. As migrations também habilitam RLS sem políticas e revogam acesso de `anon` e `authenticated`. O controle do painel complementa essas proteções. [Documentação da Data API](https://supabase.com/docs/guides/api/securing-your-api).

Em **Connect**, escolha **Session pooler**, normalmente na porta 5432, e copie a URI PostgreSQL completa. Preserve o usuário com o identificador do projeto. Substitua o marcador da senha pela senha do banco, codificando caracteres especiais na URI. Use a opção SSL indicada no painel, com `sslmode=require`. O pooler de sessão permite IPv4 e é compatível com as conexões persistentes e prepared statements usados aqui. [Conexão PostgreSQL](https://supabase.com/docs/guides/database/connecting-to-postgres).

O código atual ainda não envia arquivos. `STORAGE_DRIVER=supabase` reserva o armazenamento publicado para o serviço privado que será implementado com os anexos. Não é necessário criar bucket nem fornecer chave de serviço neste bloco. A autenticação dos usuários continua sendo a do CoordenaFácil.

## 3. Guardar a configuração local da demonstração

Crie `.env.demo` na raiz, usando os nomes abaixo. Esse arquivo é ignorado pelo Git. Preencha os valores somente no seu computador e no painel indicado. Não envie segredos pela conversa.

```dotenv
APP_ENV=demo
STORAGE_DRIVER=supabase
DATABASE_URL=URI_DO_SESSION_POOLER_COM_SSL
AUTH_SECRET=
SUPABASE_URL=https://IDENTIFICADOR.supabase.co
SUPABASE_ANON_KEY=CHAVE_PUBLICA_DO_PROJETO
ADMIN_NAME=Direção Fictícia
ADMIN_EMAIL=administracao@demo.example
```

Para gerar `AUTH_SECRET`, execute localmente `node -e "process.stdout.write(require('node:crypto').randomBytes(48).toString('base64url'))"` e guarde o resultado. A chave pública vem de **API Keys**, como chave `sb_publishable_…` ou a chave legada `anon`. O verificador recusa `service_role` e `sb_secret_…`. Esses dois campos SUPABASE são usados apenas pela verificação de exposição, fora do navegador. [Chaves da API](https://supabase.com/docs/guides/getting-started/api-keys).

## 4. Aplicar migrations e criar os exemplos

Na raiz do projeto, os comandos abaixo executam os scripts diretamente e carregam `.env.demo`. Não combine `--env-file` com `node --run`: essa combinação não carregou as variáveis do arquivo na versão de Node validada e permitiu que o script seguinte usasse o `.env` local. A execução direta evita esse desvio de banco.

```powershell
node --env-file=.env.demo scripts/database.ts migrate
node --env-file=.env.demo scripts/database.ts admin
node --env-file=.env.demo scripts/database.ts seed
node --env-file=.env.demo scripts/check-supabase-exposure.ts
```

No banco vazio, `admin:create` cria a primeira direção e mostra uma senha provisória uma vez. Guarde-a e troque-a no primeiro acesso. Se uma direção já existir, o comando devolve `ADMIN_EXISTS`; use a conta existente. O seed acrescenta as seis contas fictícias e os casos do roteiro, preservando registros existentes. As contas e a senha de demonstração estão no README.

O resultado esperado da exposição é **11 tabelas inacessíveis pela chave pública**. O script valida a chave pela configuração pública do serviço antes de testar as tabelas. Ele consulta somente uma coluna identificadora, limitada a uma linha, e não imprime o conteúdo. Falha se houver dados, tabela acessível mesmo vazia, chave inválida, timeout ou erro inconclusivo. O verificador não implementa login pelo Supabase.

Se a verificação falhar, confira o projeto, a chave pública, a Data API e as migrations. Não considere um erro de rede como aprovação. Os testes de integração nunca devem receber essa conexão do Supabase em `TEST_DATABASE_URL`.

## 5. Criar o serviço no Render

### Se você abriu New → Web Service

Conecte o repositório que acabou de publicar e preencha os campos abaixo. Este é o formulário em que aparecem Build Command e Start Command. [Formulário de Web Service](https://render.com/docs/web-services).

| Campo no painel | Preencher com |
|---|---|
| Name | coordenafacil-demo |
| Language / Runtime | Node |
| Branch | A branch que você enviou com o código atual; se seguiu os comandos acima, block-05-demo-deploy |
| Region | Virginia |
| Root Directory | Deixar vazio, pois o projeto usa a raiz do repositório |
| Instance Type / Plan | Free |
| Auto-Deploy | Off |
| Health Check Path, em Advanced | /health |

Em **Build Command**, cole a linha inteira:

```sh
npm install --global pnpm@10.34.9 && pnpm install --frozen-lockfile --prod=false && pnpm build
```

Em **Start Command**, cole:

```sh
node apps/api/dist/server.js
```

Em **Environment Variables**, adicione uma linha por variável:

| Key | Value |
|---|---|
| NODE_VERSION | 26 |
| NODE_ENV | production |
| APP_ENV | demo |
| HOST | 0.0.0.0 |
| STORAGE_DRIVER | supabase |
| DATABASE_URL | A URI do Session pooler obtida no Supabase e guardada em .env.demo |
| AUTH_SECRET | O segredo aleatório gerado na seção 3 |

Depois de completar a preparação do banco das seções 2 a 4, clique em **Deploy Web Service**. A porta é fornecida pelo Render; não precisa adicionar uma variável PORT. Os dois valores secretos são preenchidos no próprio painel.

### Se você abriu New → Blueprint

No Render, escolha **New → Blueprint**, conecte o repositório e selecione a branch que contém a configuração. O arquivo cria um único **Web Service**, com API e interface na mesma origem. O plano é Free e a região escolhida é Virginia. [Blueprints](https://render.com/docs/blueprint-spec), [regiões](https://render.com/docs/regions).

Preencha `DATABASE_URL` e `AUTH_SECRET` quando o painel solicitar. Esses campos têm `sync: false`; o arquivo não contém os valores. Em atualizações de um serviço já existente, preencha ou ajuste esses segredos manualmente no painel.

Confira os demais valores do Blueprint:

| Configuração | Valor |
|---|---|
| APP_ENV | demo |
| NODE_ENV | production |
| NODE_VERSION | 26 |
| HOST | 0.0.0.0 |
| STORAGE_DRIVER | supabase |
| Health check | /health |
| Build | npm install --global pnpm@10.34.9 && pnpm install --frozen-lockfile --prod=false && pnpm build |
| Início | node apps/api/dist/server.js |

O build instala também as dependências necessárias à compilação, mesmo com NODE_ENV=production. O início usa Node diretamente. A versão principal do Node está limitada a 26, e o pnpm está fixado. O serviço usa a porta fornecida pelo Render. [Node no Render](https://render.com/docs/node-version), [ferramentas de build](https://render.com/articles/pinning-nodejs-python-ruby-versions), [porta e host](https://render.com/docs/web-services).

A publicação automática está desligada. Aplique migrations explicitamente antes de publicar uma versão que dependa delas; depois use **Manual Deploy**. O build e a inicialização não executam migrations nem seed.

## 6. Validar o site publicado

Abra a URL HTTPS indicada pelo Render. Confira no rodapé a identificação **Ambiente de testes · Dados fictícios**. Faça os três passos de teste do README, incluindo registrar, abrir Cuidar do caso, assumir, anotar, combinar retorno e resolver. Teste também uma busca por nome sem acento e com um pequeno erro.

Para executar somente a fumaça HTTP contra essa URL:

```powershell
$env:E2E_BASE_URL='https://SEU-SERVICO.onrender.com'
pnpm exec playwright test
Remove-Item Env:E2E_BASE_URL
node --env-file=.env.demo scripts/check-supabase-exposure.ts
```

O modo remoto verifica APP_ENV=demo antes de modificar registros, usa apenas os dois cenários publicados e não cria banco local nem executa migrations. Ele reutiliza o mesmo caso completo e o teste de busca do Bloco 4. A ocorrência criada pelo caso é excluída logicamente ao final. Os demais registros são preservados. Traces remotos ficam desativados.

Por padrão, a fumaça usa `teacher1@demo.example`, `coordination@demo.example` e a senha fictícia do README. Se mudar essas credenciais de demonstração, configure `E2E_TEACHER_EMAIL`, `E2E_COORDINATION_EMAIL` e `E2E_PASSWORD` no seu ambiente local, sem colocá-las no repositório. Os e-mails devem continuar no domínio fictício `demo.example`.

Depois, remova essas variáveis para voltar à suíte local. Não use E2E_BASE_URL para apontar o restante dos testes de integração a um banco remoto.

Envie pela conversa apenas a URL pública e a confirmação de que os passos foram executados. A ferramenta validará a fumaça publicada e a exposição usando a configuração já guardada localmente, sem imprimir as chaves.

## 7. Antes de uma apresentação

Abra o Supabase e retome o projeto se estiver pausado. Aguarde o banco ficar disponível. Projetos gratuitos podem pausar após baixa atividade por sete dias. Confira novamente os limites no painel. [Pausa de projetos](https://supabase.com/docs/guides/platform/free-project-pausing).

O Render gratuito suspende o serviço após 15 minutos sem tráfego; a retomada pode levar cerca de um minuto. O disco é efêmero e há uma franquia de 750 horas gratuitas por workspace ao mês. Acompanhe os limites de tráfego e build no painel. Não configure pings para manter o serviço acordado. [Limites gratuitos](https://render.com/docs/free).

Teste uma abertura depois de ocioso. Se o casco PWA já estiver no aparelho, a aplicação pode mostrar **O sistema está acordando** enquanto aguarda a API. Em uma primeira visita, antes de o HTML chegar, o Render pode apresentar sua própria página de carregamento; o aplicativo não controla essa tela. Registre o comportamento real na validação publicada.

O plano gratuito é destinado aos exemplos fictícios deste projeto. Antes de dados reais, cumpra o portão do BLUEPRINT, incluindo planos adequados e restauração de backup testada. Confira a cobertura do seu plano na [documentação de backups](https://supabase.com/docs/guides/platform/backups).

## Registro da publicação

- URL pública — https://coordenafacil.onrender.com; /health respondeu 200, /api/public/config confirmou demo e os dois cenários publicados passaram.
- Região Supabase — us-west-2 conforme o endpoint do Session pooler fornecido pelo humano; painel não inspecionado pela ferramenta.
- Região Render — Virginia no Blueprint, conferir no painel.
- Migrations e exemplos — executados pelo humano; o fluxo publicado funcionou. Exposição verificada: onze tabelas inacessíveis pela chave pública.
- Fumaça e busca com erro de digitação na URL publicada — dois cenários aprovados.
- Abertura após ociosidade — depois de mais de quinze minutos sem acessos da ferramenta, a primeira visita mostrou O sistema está acordando e chegou ao login em cerca de 4,1 segundos. Não foram feitos pings para manter o serviço ativo.

Documentação oficial consultada em 08/12/2026. Os limites e nomes das opções podem mudar. A preparação local não comprova que o serviço já está publicado.

## Bloco 7 — publicar os documentos em PDF

Antes de publicar esta versão, aplique a migration nova **uma vez**, no terminal da pasta do projeto:

```powershell
node --env-file=.env.demo scripts/database.ts migrate
```

Espere `Comando de banco concluído.`. O comando cria `issued_documents`, seus índices, RLS e a proteção dos retratos emitidos. Não apaga os cadastros existentes. A aplicação anterior continua funcionando após a migration. Depois use **Manual Deploy → Deploy latest commit** no mesmo serviço do Render.

O QR usa automaticamente `RENDER_EXTERNAL_URL`, fornecida pelo Render. Não é necessário criar essa variável. Com domínio próprio, configure opcionalmente `PUBLIC_BASE_URL=https://SEU-DOMINIO` (sem caminho). Somente endereços HTTPS são aceitos na demonstração e em produção. O servidor não usa o cabeçalho Host enviado pelo visitante. [Variáveis automáticas do Render](https://render.com/docs/environment-variables).

Após o deploy:
1. Entre como direção, abra **Documentos → Informações da escola e modelos**, preencha as informações fictícias e salve. Logo opcional: PNG até 128 KB e 1.200 × 1.200 pixels. Os textos usam campos entre `{{ }}`; não aceitam código nem HTML executável.
2. Entre como secretaria e emita uma declaração em Documentos. Coordenação/direção também têm **Gerar Relatório/Ata** dentro da ocorrência. A Ata permanece identificada como **modelo provisório**, até a escola fornecer seu formato.
3. Baixe o PDF e abra o endereço do QR em janela anônima. Deve mostrar escola, tipo, data e situação, sem nome de aluno. Reimpressão usa o retrato original; correção exige revogar e emitir outro.

Confira as **doze** tabelas com `node --env-file=.env.demo scripts/check-supabase-exposure.ts`. PDFs são gerados em memória; a emissão sem logo não exige bucket nem novas chaves.

### Logo opcional

Somente se quiser usar logo: no Supabase, abra **Storage → New bucket**, crie `school-files` com **Public desligado**, tipo permitido `image/png` e limite de 128 KB. Não crie políticas de leitura para anon/authenticated. No Environment do Render, configure `SUPABASE_URL` com a URL do projeto, `SUPABASE_STORAGE_BUCKET=school-files` e `SUPABASE_SERVICE_ROLE_KEY` com a chave **service_role legada (JWT)** encontrada nas chaves de API legadas do projeto. Essa chave fica exclusivamente no servidor; não use a chave pública fornecida anteriormente nem a compartilhe pela conversa. Salve e publique novamente.

O servidor confere se o bucket é privado antes de enviar/ler, reencoda o PNG sem metadados e usa nomes UUID sem sobrescrever. O banco guarda somente referência e SHA-256. Trocar/remover o logo atual preserva as imagens usadas em documentos antigos; reimprimir confere o hash e usa a imagem original. Se o logo antigo faltar ou mudar, a reimpressão é recusada, evitando alteração silenciosa. Em desenvolvimento, imagens ficam em uploads/school-logos; em demo/production nunca há fallback para disco. O adaptador usa os [endpoints oficiais do Storage](https://supabase.com/docs/reference/self-hosting-storage/retrieve-an-object). Configuração do bucket e teste do logo no serviço publicado dependem desses passos humanos.

## Bloco 8 — atestados

Aplique a migration desta versão antes do Manual Deploy:

```powershell
node --env-file=.env.demo scripts/database.ts migrate
```

A migration 0004 cria medical_certificates e files, índices, validações e RLS com revogação de privilégios públicos. Se a migration do Bloco 7 ainda estiver pendente, o mesmo comando aplica ambas, na ordem. Não apaga os cadastros existentes. Depois use **Manual Deploy → Deploy latest commit** no Render.

O cadastro de aluno + período funciona sem Storage e sem novas chaves: anexos começam desligados. A observação é curta, com aviso para não escrever diagnóstico ou CID. Secretaria, coordenação e direção podem registrar, consultar e excluir logicamente; professor não acessa atestados.

### Somente para habilitar anexos

1. No Supabase, crie um bucket **privado** chamado `certificate-files`, separado do bucket de logo. Configure limite de **5 MB** e tipos permitidos **image/jpeg** e **application/pdf**. As fotos PNG/WebP/JPEG recebidas são reencodadas em JPEG antes do envio; não crie políticas de leitura/escrita para anon/authenticated.
2. No Environment do Render, preencha `SUPABASE_URL`, `SUPABASE_CERTIFICATE_BUCKET=certificate-files` e `SUPABASE_SECRET_KEY` com uma chave **secreta** de servidor (`sb_secret_...`). O driver também aceita a `SUPABASE_SERVICE_ROLE_KEY` legada, se já configurada. Não use a chave pública publishable nem prefixo NEXT_PUBLIC; não cole a chave secreta na conversa. Salve e publique novamente.
3. Entre como direção, abra **Atestados → Uso de anexos**, confirme a decisão da escola e salve. O cadastro passa a incluir a etapa opcional de foto/PDF, com aviso sobre informações de saúde. Use somente exemplos fictícios neste ambiente.

O servidor valida conteúdo e tamanho (JPEG/PNG/WebP/PDF; até 5 MB), limita imagens a 20 milhões de pixels de entrada, reduz o lado maior a 1.600 px e retira EXIF. PDF deve ser legível, sem senha e com até cinquenta páginas; ações automáticas e metadados de documento são retirados na normalização. Os nomes no Storage são UUIDs aleatórios, sem nome de aluno ou nome original do arquivo. Somente o servidor lê o bucket; o download exige sessão/permissão, audita a operação e usa attachment + nosniff. O banco guarda MIME, tamanho e SHA-256. Um arquivo ausente ou alterado é recusado.

Desligar anexos bloqueia novos arquivos e remove a etapa de foto. Arquivos já cadastrados continuam disponíveis aos papéis autorizados; a exclusão lógica do atestado bloqueia o download e preserva o registro para a política futura de retenção. O disco privado só é usado no ambiente development com STORAGE_DRIVER=local; os ambientes publicados nunca usam fallback local.

Confira as **catorze** tabelas com `node --env-file=.env.demo scripts/check-supabase-exposure.ts` após a migration. Para testar Storage remotamente, use um bucket de teste privado separado e somente SUPABASE_TEST_URL, SUPABASE_TEST_BUCKET e SUPABASE_TEST_SECRET_KEY (ou SUPABASE_TEST_SERVICE_ROLE_KEY), depois execute `pnpm --filter @coordenafacil/api test src/storage/file-storage.test.ts`. O contrato remoto é criado somente quando essas variáveis estão presentes; o contrato local roda sempre. A suíte de banco permanece exclusivamente no PostgreSQL local. O contrato cria e remove somente objetos fictícios com chaves aleatórias, sem limpar o bucket.

A validação do bucket publicado e o teste da câmera em celular físico dependem do humano. O E2E automatizado usa um simulador exclusivo do processo de teste para os endpoints Storage, exercitando o driver Supabase sem enviar arquivos para a nuvem. Referências: [upload privado do Storage](https://supabase.com/docs/reference/self-hosting-storage/retrieve-an-object), [chaves de servidor](https://supabase.com/docs/guides/api/api-keys), [normalização de imagens](https://sharp.pixelplumbing.com/api-output/).

## Bloco 9 — modo offline no próprio site

Esta versão usa a mesma configuração do Render e Supabase: não cria migration, bucket ou variável de ambiente. Use **Manual Deploy → Deploy latest commit** e, no navegador, salve o que estiver preenchendo antes de tocar em **Atualizar aplicativo**. Evite apagar os dados do navegador se houver pendências locais.

1. Em um aparelho próprio, abra o site com internet e entre na conta. Deixe **Este é um computador compartilhado** desmarcado e aguarde **Pronto para registrar sem internet neste aparelho**. Instalar a PWA é opcional; primeiro acesso e entrada na conta precisam de conexão.
2. Desligue a conexão, registre uma ocorrência fictícia e confira **Registro guardado neste aparelho** e **Pendentes de envio (1)**. É possível reabrir o site offline nesse mesmo navegador. Atestados também funcionam; foto/PDF dependem da opção de anexos já habilitada e do Storage privado já configurado.
3. Volte à internet com o aplicativo aberto e aguarde a confirmação de envio; **Enviar agora** permite tentar manualmente. Confira o registro na coordenação uma única vez. O envio exige sessão válida e revalida cadastro/permissões/configuração. Após confirmação, o conteúdo local da pendência é removido.

Consultas, listas de históricos, downloads e emissão de PDFs continuam online. O modo offline serve somente para criar os dois registros. Computador compartilhado não guarda fila, referências ou identidade offline no IndexedDB. Sair com pendências exige confirmação de descarte; sair sem internet limpa o aparelho e deixa apenas um marcador sem credencial para revogar a sessão no servidor quando a aplicação voltar à conexão. Até essa revogação, o cookie HttpOnly ainda pode existir; a aplicação não o usa para reabrir automaticamente a conta enquanto o marcador estiver presente.

O envio é tentado ao abrir o app, recuperar a conexão e por **Enviar agora**, com espera crescente para falhas temporárias. Não exige Background Sync nem mantém tráfego para impedir o Render de dormir. O app fechado não envia. A fila tem cinquenta pendências/25 MiB, incluindo base64, e referências têm limite separado de 5 MiB. O navegador pode negar ou remover o armazenamento; por isso só a confirmação do servidor encerra uma pendência. Teste em celular físico e no navegador que será usado na escola, sempre com dados fictícios.

## Bloco 10 — aviso de possível repetição

Não há migration, variável de ambiente ou bucket novo. Faça **Manual Deploy → Deploy latest commit** e use **Atualizar aplicativo** no site, após salvar o que estiver preenchendo. Não apague os dados do navegador se houver pendências offline. Os contratos anteriores continuam aceitos durante a atualização da PWA.

1. Entre como coordenação e registre um exemplo fictício para um aluno. Saia e entre como professor; registre para o mesmo aluno e dia, no fuso da escola.
2. Confira **Já existe um registro parecido sobre este aluno hoje** e as três escolhas. O registro já está salvo. **Decidir depois** mantém o aviso para uma visita posterior; **manter os dois** remove a sinalização do próprio registro; **retirar o meu** remove somente o registro do autor, preservando o histórico da ação.
3. Entre como coordenação para conferir os selos nos dois registros enquanto sinalizados. Repita com o professor sem conexão e reconecte com o app aberto: o aviso surge depois da confirmação de envio, inclusive por **Conferir meu registro** após reabrir. A repetição do envio não cria outra ocorrência.

O aviso não revela conteúdo, tipo ou identidade/papel do outro autor. Não há mescla automática. A retirada específica por esse aviso exige autoria e sinalização também para gestores; não se confunde com a exclusão administrativa. Testes automáticos usam somente PostgreSQL local e dados fictícios; a publicação e o teste em aparelho físico continuam tarefas humanas.

## Bloco 11 — voz e escrita com IA pela Groq

A gravação é feita diretamente no passo 2 da ocorrência. Não precisa preparar arquivos de áudio nem baixar modelo. A IA também pode sugerir melhoria de texto digitado. Requer internet e processa áudio/texto na Groq; esta integração está disponível somente em demo/development com exemplos fictícios, conforme ADR 0001. Não há migration, bucket, SDK ou mudança nos comandos de build/início.

1. Entre no [console da Groq](https://console.groq.com/keys), crie uma conta no plano **Free** e gere uma API key para a demonstração. Mantenha o plano gratuito; não habilite cobrança para contornar limites. Guarde a chave fora da conversa e do Git. Os [limites da faixa gratuita](https://console.groq.com/docs/rate-limits) são do provedor e podem mudar.
2. No Render, serviço CoordenaFácil → **Environment → Add Environment Variable**: nome `GROQ_API_KEY`, valor a chave criada. Salve. Faça **Manual Deploy → Deploy latest commit** da main e atualize a PWA após salvar os formulários abertos. Para desenvolvimento local, use a mesma variável no `.env`, sem commitá-la. Não use NEXT_PUBLIC_/VITE_ nem coloque a chave no código.
3. Entre como **direção**, abra **Acompanhar ocorrências** e, em **Voz e escrita com IA**, marque **Habilitar voz e escrita com IA**. Depois abra Registrar ocorrência → escolha o aluno → **O que aconteceu?**. Use **Falar relato**, autorize o microfone, fale e toque **Parar gravação**. Ou digite e use **Melhorar escrita**. Confira a sugestão e escolha **Usar este texto** ou **Manter meu texto**; termine pela revisão/salvamento normal.

No computador, é necessário um microfone físico disponível (por exemplo, headset); sem ele, digitação e melhoria da escrita continuam funcionando. Use HTTPS do Render ou localhost em desenvolvimento para liberar a captura. Gravações de 1–60 segundos são transitórias; a aplicação não salva o áudio no banco, Storage, fila ou logs. A chave fica no servidor e nenhum pedido sai do navegador diretamente para a Groq. A política de dados da Groq se aplica ao material encaminhado; não é uma promessa de retenção zero do provedor.

As duas operações têm dez chamadas por minuto por conta e um teto compartilhado de cem tentativas por dia UTC, persistente entre reinícios. A cota da Groq também pode bloquear antes disso. Não há retentativa automática ou troca para API paga. Se faltar chave/habilitação, permissão, suporte, conexão ou cota, o relato manual continua disponível. Erros externos não substituem nem apagam o texto. Sem chave real, os testes usam provedor falso e não validam a conta/quota real; depois de configurar, teste com relato fictício na própria tela.

## Bloco 12 — painel da coordenação

Na pasta do projeto, atualize o código e aplique a migration antes do deploy:

```powershell
git pull origin main
node --env-file=.env.demo scripts/database.ts migrate
```

Use o mesmo arquivo local de configuração da demonstração que já funcionou nas migrations anteriores. Se ele se chama `.env`, troque somente o nome no comando. Não copie senhas para a conversa. Espere **Comando de banco concluído.** A migration 0005 adiciona três índices parciais e os limites iniciais (três ocorrências e sete dias), preserva configurações/cadastros e pode ser reaplicada pelo executor sem duplicação. Nenhuma chave, bucket ou variável nova é necessária.

Depois, no serviço existente do Render, use **Manual Deploy → Deploy latest commit** da branch **main**. Salve formulários antes de tocar em **Atualizar aplicativo** no navegador.

1. Entre como coordenação/direção e abra **Painel da coordenação**. Toque em um número e confira a lista e as páginas. O painel e as consultas precisam de internet; não são guardados no modo offline.
2. Como direção, abra **Limites dos alertas**, ajuste a quantidade e o prazo e salve. SIGE aparece somente se já habilitado em **Acompanhar ocorrências → Registro de lançamento no SIGE**. Atestados recentes usam a data de registro, independentemente do período de afastamento.
3. Abra um aluno e **Ver histórico do aluno**. Confira ocorrências e atestados juntos e abra os detalhes. Professor e secretaria recebem acesso negado ao painel/histórico unificado.

## Bloco 13 — administração, privacidade, recuperação e ajuda

Para publicar a demonstração fictícia, na pasta do projeto:

```powershell
git pull origin main
node --env-file=.env.demo scripts/database.ts migrate
```

Use o arquivo local de configuração que já funcionou nas migrations anteriores (`.env` se esse for o nome). Espere **Comando de banco concluído.** A migration 0006 cria usage_metrics e storage_deletions, ativa RLS/revoga acesso público e adiciona bloqueios de reidentificação. Os limites de retenção começam desligados/sem prazo. A migration não anonimiza alunos nem remove anexos. Não aplicar runtime-role.sql na demonstração por impulso; esse é um procedimento administrativo separado para o piloto.

No mesmo serviço de demonstração, publique a main com **Manual Deploy → Deploy latest commit** e salve formulários antes de **Atualizar aplicativo**. As telas novas não exigem variável de ambiente, chave ou bucket adicional. APP_ENV continua demo no serviço atual.

1. Entre como direção e abra **Administração**: consulte acessos, medições e prazo de guarda. Em **Alunos → cadastro → Obter cópia dos dados**, baixe JSON/PDF de um aluno fictício. Anonimizar pede confirmação e remove a identificação/conteúdo vinculado; é irreversível pelo aplicativo. Consulte pendências de anexos na administração.
2. Em **Prazo de guarda dos dados**, confira a rotina desligada. Experimente um prazo fictício apenas se desejar testar; a prévia não apaga dados. A execução explícita exige habilitação e confirmação. Para operação aprovada por CLI: definir DIRECTION_USER_ID de conta ativa e usar `node --env-file=.env.operacao scripts/retention.ts` para prévia; `--execute` executa até cem alunos. Não existe agenda automática no Render.
3. Teste **Como faço?** nas telas principais dos quatro perfis e **Aviso de privacidade**. O aviso é rascunho jurídico. As métricas mostram apenas evento/papel/duração/offline/instante, com perdas possíveis de amostras conforme docs/tcc-metrics.md.

### Rotina de segurança e exposição

Após migrations, executar `node --env-file=.env.demo scripts/check-supabase-exposure.ts`: agora são **dezesseis tabelas**, incluindo métricas e fila de remoção. A checagem precisa passar no projeto publicado; rede/chave inválida/inconclusivo não aprovam. Rodar check/e2e/audit da versão antes de cada publicação. Backups, custódia de chave e papel de banco seguem [backup-restore.md](backup-restore.md); nunca guardar cópia real em Git ou serviço sem autorização/criptografia.

### Virada para piloto real — somente pelo humano após o portão

O serviço atual permanece fictício. [portao-dados-reais.md](portao-dados-reais.md) lista cada aprovação e responsável, com jurídico/planos/regiões pendentes. Antes da virada, validar: autorizações, bases legais e melhor interesse, aviso revisado com contatos reais da escola, contratos/regiões, planos pagos, backup e restauração no ambiente escolhido, grants mínimos/pooler, supressões, exposição, senhas e resposta a incidente.

`render.production.yaml` é um modelo **separado**, pago, com APP_ENV=production e sem deploy automático. Não aplicar ao serviço gratuito nem apontar para o banco fictício existente. O identificador starter corresponde ao plano pago documentado pelo [Render](https://render.com/docs/compute-plans); confirmar recursos/custo no painel antes de contratar. A região do exemplo só deve ser mantida após a decisão de tratamento/transferência. Não há compra ou alteração automática feita pela ferramenta.

Em projeto de piloto novo, com arquivo administrativo restrito e APP_ENV=production:

```powershell
node --env-file=.env.piloto-admin scripts/database.ts migrate
node --env-file=.env.piloto-admin scripts/database.ts reference
node --env-file=.env.piloto-admin scripts/database.ts admin
```

**Não rodar seed fictício.** O comando reference adiciona tipos/configurações ausentes; o comando admin cria a primeira direção e mostra a senha provisória uma vez, exigindo troca. O operador provisiona as demais contas pela API administrativa autenticada existente, com papéis conferidos e troca de senha. A gestão visual completa de contas permanece fora desta etapa; não usar as contas demo no piloto.

Como DBA, verificar a viabilidade e aplicar o papel mínimo, definir senha por entrada protegida e testar o login customizado no pooler em modo sessão. Não liberar com credencial administrativa da migration no processo da API. Se BYPASSRLS/grants mínimos não forem viáveis no serviço contratado, registrar o impedimento e manter o portão bloqueado; não abrir políticas da Data API como atalho.

No serviço pago separado, configurar apenas segredos de servidor: DATABASE_URL de runtime, AUTH_SECRET novo, Storage privado, domínio e escola/modelos. Logo usa as configurações legadas já documentadas se necessário; anexos continuam opcionais. A IA Groq fica indisponível em production. Validar conta/senha, os quatro perfis, documentos/QR público, anexos, offline e limpeza local. Fazer ensaio de recuperação isolado, registrar versão/evidências e então obter autorização humana de abertura. Depois monitorar disponibilidade, pendências, capacidade e agenda de backups. Nenhuma decisão jurídica é marcada cumprida pelo deploy.

## Quando uma função não aparece depois do deploy

Confirme no Render **Branch=main** e **Root Directory vazio**. Copie os comandos do render.yaml sem abreviar:

- Build Command: `npm install --global pnpm@10.34.9 && pnpm install --frozen-lockfile --prod=false && pnpm build`
- Start Command: `node apps/api/dist/server.js`

Após aplicar migrations pendentes no computador, use **Manual Deploy → Clear build cache & deploy** e confira se o commit publicado é o mais recente da main. O comando inicia um build novo com o código atual. [Opções de publicação do Render](https://render.com/docs/deploys).

Para distinguir versão do navegador de versão do servidor, abra a URL em janela anônima. Atestados fica em /atestados e Documentos em /documentos, disponíveis para secretaria, coordenação e direção. A versão antiga do PWA pode continuar em abas/janelas já abertas. Feche todas as abas e janelas instaladas do aplicativo antes de reabrir; uma recarga forçada também pode ajudar. Dados que ainda não foram salvos precisam ser salvos antes de fechar/recarregar.

A correção posterior ao Bloco 8 mostra **Nova versão disponível → Atualizar aplicativo** quando um service worker fica aguardando. A troca só ocorre ao clicar; formulários não são recarregados automaticamente. Para carregar essa correção pela primeira vez, use uma janela anônima ou feche todas as janelas antigas do aplicativo. Nenhuma migration adicional foi criada para essa correção.
