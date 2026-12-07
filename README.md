# CoordenaFácil

Sistema de apoio à coordenação escolar. O Bloco 0 traz a página inicial e a rota pública de saúde.

## Rodar no computador

Use Node.js 26, pnpm 10.34.9 (`npm install --global pnpm@10.34.9`) e Docker com Compose v2. Na raiz do projeto:

1. Copie `.env.example` para `.env` e execute `pnpm install`. No PowerShell, use `Copy-Item .env.example .env`.
2. Execute `pnpm db:up`. O PostgreSQL 17 atende em `127.0.0.1:5432`. Os bancos são `coordenafacil_dev` e `coordenafacil_test`.
3. Execute `pnpm dev` e abra <http://127.0.0.1:5173>. A rota <http://127.0.0.1:5173/health> responde pela mesma origem.

## Verificar

- `pnpm check` verifica formatação, lint e tipos, executa os testes e compila os três pacotes.
- `pnpm exec playwright install chromium --only-shell` instala o navegador de teste. Depois execute `pnpm e2e` para testar a interface e a API compiladas no mesmo serviço.
- `pnpm build` e `pnpm start` servem a compilação em <http://127.0.0.1:3000>. O servidor exige `APP_ENV` explícito. Em `demo` e `production`, exige também `STORAGE_DRIVER=supabase`.
- `docker compose stop` para o banco e preserva os dados locais.

O desenvolvimento e os testes usam dados fictícios. Os comandos de banco e contas e o estágio de cada um estão na seção 7 de [AGENTS.md](AGENTS.md). A publicação de demonstração no Render e no Supabase está prevista para o Bloco 5.
