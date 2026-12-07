# CoordenaFácil

Sistema de apoio à coordenação escolar, com a página inicial, a rota de saúde e o modelo de dados da primeira etapa.

## Rodar no computador

Use Node.js 26, pnpm 10.34.9 (`npm install --global pnpm@10.34.9`) e Docker com Compose v2. Na raiz do projeto:

1. Copie `.env.example` para `.env` e execute `pnpm install`. No PowerShell, use `Copy-Item .env.example .env`.
2. Execute `pnpm db:up`, `pnpm db:migrate` e `pnpm db:seed`. O PostgreSQL 17 atende em `127.0.0.1:5432`. Os bancos são `coordenafacil_dev` e `coordenafacil_test`.
3. Execute `pnpm dev` e abra <http://127.0.0.1:5173>. A rota <http://127.0.0.1:5173/health> responde pela mesma origem.

## Verificar

- `pnpm check` verifica formatação, lint e tipos, executa os testes e compila os três pacotes. Os testes de banco exigem o PostgreSQL local ativo e criam bancos descartáveis, removidos ao final. O usuário local de testes precisa da permissão `CREATEDB`. `TEST_DATABASE_URL` aceita somente uma conexão local ao banco `coordenafacil_test`.
- `pnpm exec playwright install chromium --only-shell` instala o navegador de teste. Depois execute `pnpm e2e` para testar a interface e a API compiladas no mesmo serviço.
- `pnpm build` e `pnpm start` servem a compilação em <http://127.0.0.1:3000>. O servidor exige `APP_ENV` explícito. Em `demo` e `production`, exige também `STORAGE_DRIVER=supabase`.
- `docker compose stop` para o banco e preserva os dados locais.

O desenvolvimento e os testes usam dados fictícios. Os comandos de banco e contas e o estágio de cada um estão na seção 7 de [AGENTS.md](AGENTS.md). A publicação de demonstração no Render e no Supabase está prevista para o Bloco 5.

## Dados fictícios e migrations

`pnpm db:seed` cria 1 direção, 1 coordenação, 1 secretaria, 3 professores, 6 turmas, 120 alunos, 5 históricos de transferência e 5 casos do roteiro de avaliação. As contas usam os e-mails `direction@demo.example`, `coordination@demo.example`, `secretary@demo.example` e `teacher1@demo.example` até `teacher3@demo.example`. Todas usam a senha de demonstração `Demo-escola-2026!`, armazenada como hash argon2id. O login entra no próximo bloco.

Repetir o seed preserva registros e senhas existentes. `APP_ENV=production` recusa o seed fictício antes da conexão. `pnpm db:seed:reference` pode rodar em qualquer ambiente e adiciona apenas tipos de ocorrência e configurações ausentes. O SIGE, os anexos de atestado e a transcrição por voz começam desativados.

`pnpm db:reset` apaga o banco local de desenvolvimento, aplica migrations e carrega as referências. Depois dele, `pnpm db:seed` carrega os exemplos novamente.

O schema fica em `apps/api/src/db/schema.ts`. Depois de uma alteração, gere a migration com `pnpm --filter @coordenafacil/api exec drizzle-kit generate --name nome-da-mudanca` e revise o SQL. As migrations existentes preservam a extensão `unaccent` no schema em que estiver instalada, criam o índice trigram, habilitam RLS e protegem o registro de auditoria. A busca usa o limiar 0,3 e encontra “João” digitando “joao” ou “Joaum”.
