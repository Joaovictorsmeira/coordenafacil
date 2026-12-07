# CoordenaFácil

Sistema de apoio à coordenação escolar, com login pelo navegador, troca de senha, início por papel e API de acesso e gestão de usuários.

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

O desenvolvimento e os testes usam dados fictícios. Os comandos de banco e contas e o estágio de cada um estão na seção 7 de [AGENTS.md](AGENTS.md). A publicação de demonstração no Render e no Supabase está prevista para o Bloco 5.

## Dados fictícios e migrations

`pnpm db:seed` cria 1 direção, 1 coordenação, 1 secretaria, 3 professores, 6 turmas, 120 alunos, 5 históricos de transferência e 5 casos do roteiro de avaliação. As contas usam os e-mails `direction@demo.example`, `coordination@demo.example`, `secretary@demo.example` e `teacher1@demo.example` até `teacher3@demo.example`. Todas usam inicialmente a senha de demonstração `Demo-escola-2026!`, armazenada como hash argon2id. Use essas contas no login do navegador ou pela API.

Repetir o seed preserva registros e senhas existentes. `APP_ENV=production` recusa o seed fictício antes da conexão. `pnpm db:seed:reference` pode rodar em qualquer ambiente e adiciona apenas tipos de ocorrência e configurações ausentes. O SIGE, os anexos de atestado e a transcrição por voz começam desativados.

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
