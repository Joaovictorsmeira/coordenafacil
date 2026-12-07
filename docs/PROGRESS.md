# PROGRESS — memória compartilhada entre ferramentas

> Este arquivo é como Codex e agy "lembram" do que foi feito. **Leia antes de começar. Atualize antes de parar.**
> Se o PROGRESS e o código discordarem, confie no código, corrija aqui e anote no diário.
> Versão do plano: **BLUEPRINT v2** (ver histórico de revisões no fim do BLUEPRINT).

---

## 1. Estado atual (sobrescreva a cada sessão)

- **Último bloco concluído:** 0 — Base do projeto
- **Bloco atual:** 1 — Modelo de dados mínimo, em andamento na branch `block-01-data-model`.
- **Última tag:** `block-00-done`
- **Último commit de implementação:** `53042af`
- **Saúde:** `pnpm check` passou (19 testes Vitest e build); `pnpm e2e` passou (1 teste Chromium); `pnpm audit` registrou zero vulnerabilidades.
- **Próximo passo:** após autorização, ler o Bloco 1 em `docs/BLOCKS.md` e registrar o plano antes de implementar.
- **Ambiente local:** Docker Desktop 4.101.0 com Docker Engine 29.10.1. O PostgreSQL 17 aceita conexões independentes nos bancos de desenvolvimento e de teste.

### Em andamento (checkpoints da sessão atual)

> Atualize em cada checkpoint. Se a cota acabar, a outra ferramenta continua daqui.

Plano do Bloco 1
1. Definir as dez tabelas em Drizzle e gerar a primeira migration.
2. Adicionar as restrições, índices, auditoria imutável e endurecimento condicional do Supabase.
3. Implementar migrations e seeds transacionais, repetíveis e com guarda de ambiente.
4. Criar dados fictícios pt-BR, histórico de turma e os cinco casos da avaliação.
5. Testar integridade, busca, RLS e comandos no PostgreSQL local.
6. Validar `pnpm check`, auditar dependências, documentar e encerrar o bloco.

Checkpoint de implementação
- Schema, migrations, busca, dados de referência e fictícios implementados. `pnpm check` passou com 40 testes. `db:reset` seguido de duas execuções de `db:seed` confirmou 6 usuários, 6 turmas, 120 alunos, 5 casos e 5 históricos encerrados.
- Os testes de integração usam bancos descartáveis derivados do banco local de testes. Foram verificados os schemas de extensões `public` e `extensions`, RLS e revogação com papéis simulados em transação revertida.
- Falta concluir a documentação, repetir a verificação após o ajuste de dependência e encerrar o bloco.

Dependências previstas neste bloco
- Drizzle ORM e drizzle-kit implementam o schema e migrations previstos no blueprint. SQL manual isolado foi descartado como representação principal.
- postgres fornece o driver PostgreSQL usado pelo Drizzle. Alternativa considerada, node-postgres.
- Faker pt-BR gera exclusivamente dados fictícios. Dados pessoais manuais foram descartados.
- argon2 implementa hashes argon2id para as contas de demonstração previstas no blueprint. Hashes provisórios incompatíveis com o login foram descartados.

---

## 2. Mapa de blocos

| Bloco | Nome | Status | Ferramenta / modelo | Data | Tag |
|---|---|---|---|---|---|
| 0 | Base do projeto | ✅ concluído | Codex / GPT-6 | 2026-12-07 | `block-00-done` |
| 1 | Modelo de dados mínimo | ⬜ | | | |
| 2 | Login, permissões e auditoria | ⬜ | | | |
| 3 | Fundação da interface | ⬜ | | | |
| 4 | Ocorrências com acompanhamento (caso fictício completo) | ⬜ | | | |
| 5 | Publicação de demonstração (Supabase + Render) | ⬜ | | | |
| 6 | Alunos, turmas, transferência e importação CSV | ⬜ | | | |
| 7 | Documentos em PDF com verificação (inclui Relatório/Ata) | ⬜ | | | |
| 8 | Atestados | ⬜ | | | |
| 9 | Modo offline e sincronização (condicional) | ⬜ | | | |
| 10 | Aviso de possível duplicidade | ⬜ | | | |
| 11a | Spike da transcrição por voz | ⬜ | | | |
| 11b | Implementação da transcrição | ⬜ | | | |
| 12 | Painel da coordenação | ⬜ | | | |
| 13 | LGPD, backups, métricas, ajuda e portão para dados reais | ⬜ | | | |

Legenda: ⬜ não iniciado · 🟡 em andamento · ✅ concluído · ⏸️ aguardando o humano · ⏭️ pulado por decisão (anote o motivo)

---

## 3. Como o sistema está implementado (visão viva)

> Quem chega depois lê **isto** antes do código. Preencha e corrija conforme os blocos avançam; atualize só o que mudou.

### Como rodar
Node.js 26, pnpm 10.34.9 e Docker Compose v2. Copie `.env.example` para `.env`. Rode `pnpm install`, `pnpm db:up` e `pnpm dev`. Acesse `http://127.0.0.1:5173`. `pnpm build` seguido de `pnpm start` serve a compilação pelo Fastify. Passos detalhados no [README](../README.md).

### Estrutura de pastas
`apps/api` contém o Fastify e a configuração de ambiente, `apps/web` contém o React com Vite e `packages/shared` contém o contrato Zod. `scripts` reúne os comandos de banco, `e2e` contém o teste no navegador e `.github/workflows/check.yml` define a verificação do GitHub Actions.

### Banco de dados
O Compose define um serviço PostgreSQL 17, com volume persistente e porta 5432 restrita a `127.0.0.1`. O PostgreSQL cria `coordenafacil_dev`; o script de inicialização cria `coordenafacil_test`. Os dois começam sem tabelas da aplicação. `db:reset` opera somente no banco de desenvolvimento do serviço Docker local. Os comandos de migration e seed informam explicitamente o estado inicial. O seed fictício recusa produção.

### Autenticação, permissões e auditoria
Previstas com o módulo de acesso. Até lá, `admin:create` informa que a criação de contas está indisponível e termina com código de erro.

### API
`GET /health` é público e devolve `{ "status": "ok" }` para verificar o processo. O prefixo `/api` está reservado. Uma rota desconhecida da API devolve HTTP 404 e o código `NOT_FOUND`.

### Interface
A página `/` exibe o nome do projeto e um link de início acessível pelo teclado. O modo `demo` exibe o aviso de dados fictícios. Textos em `apps/web/src/strings/pt-BR.ts`. O Vite encaminha `/health` e `/api` para o Fastify durante o desenvolvimento. O Fastify serve a página e seus arquivos compilados na mesma origem. HTML usa `no-store` e arquivos versionados usam cache longo.

### Testes
`pnpm check` executa Biome, checagem de tipos, Vitest e build. O Vitest cobre o schema, a API com `inject`, a inicialização com ambiente inválido, os comandos de banco e a renderização da página. Para um arquivo, use por exemplo `pnpm --filter @coordenafacil/api test src/config.test.ts`. `pnpm e2e` inicia o serviço compilado em demonstração e verifica a página, teclado, axe, `/health` e o 404 de uma rota `/api`.

### Publicação (Supabase + Render)
_(preencher no Bloco 5: URL da demonstração, região escolhida, como migrar, como retomar o projeto pausado, variáveis no Render — **nomes, nunca valores**)_

### Offline, duplicidade e voz
_(preencher nos Blocos 9, 10 e 11; se o Bloco 9 for pulado, escreva por quê)_

### Variáveis de ambiente
`APP_ENV` seleciona `development`, `demo` ou `production`. `STORAGE_DRIVER` aceita `local` no desenvolvimento e exige `supabase` nos ambientes publicados. `PORT` (padrão 3000) e `HOST` controlam o servidor. `DATABASE_URL` e `TEST_DATABASE_URL` em `.env.example` documentam as conexões dos dois bancos locais para o próximo bloco. Somente o nome do ambiente é enviado à página.

---

## 4. Decisões tomadas durante a implementação

> As decisões iniciais estão no BLUEPRINT. Registre aqui **mudanças e novas decisões**. Propostas de mudar o BLUEPRINT ficam com status "proposta" até o humano aprovar.

| ID | Data | Decisão | Motivo | Alternativas | Status |
|---|---|---|---|---|---|
| D-001 | | | | | |

Decisões grandes ganham arquivo próprio em `docs/adr/NNNN-titulo.md`.

---

## 5. Dependências adicionadas

| Pacote | Bloco | Por quê | Alternativa descartada |
|---|---|---|---|
| pnpm | 0 | Workspaces e lockfile reproduzível | npm workspaces |
| TypeScript, `@types/node`, `@types/react`, `@types/react-dom` | 0 | Tipos estritos do servidor, navegador e testes | JavaScript sem verificação estática |
| `fastify`, `@fastify/static` | 0 | Rotas HTTP e arquivos compilados na mesma origem | Segundo servidor para o front |
| `zod` | 0 | Validar configurações e o contrato de saúde | Validação manual duplicada |
| `react`, `react-dom`, `vite` | 0 | Componentes, desenvolvimento e build da interface | Interface montada à mão no DOM |
| `@biomejs/biome` | 0 | Formatação e lint no mesmo comando | ESLint e Prettier separados |
| `vitest` | 0 | Testes TypeScript em cada pacote | Configurar transformação própria no executor do Node |
| `@playwright/test`, `@axe-core/playwright` | 0 | Navegador real, teclado e auditoria automatizada de acessibilidade | Verificação exclusivamente manual |

---

## 6. Ideias e dívidas técnicas (fora do escopo do bloco em que apareceram)

- —

---

## 7. Pendências do humano (fora do código)

**Agora (antes ou junto do Bloco 0):**
- [ ] **Descobrir se a escola-piloto é estadual (usa o SIGE)** e **o que a coordenação ainda faz fora do SIGE** (papel, Word, mensagens, boca a boca). Essa resposta decide o recorte do projeto.
- [ ] **Medir a linha de base**: como a escola faz hoje as 3 tarefas (registrar, encontrar, dar seguimento), com casos fictícios (ver `docs/AVALIACAO.md`).
- [ ] Combinar com o **orientador**: roteiro de avaliação, regra de uso de IA no TCC, necessidade de **comitê de ética** para testes com pessoas.
- [ ] Conversar com o **tio**: o que o sistema dele faz, qual stack, o que deu errado; combinar a questão de autoria se for reaproveitar algo.
- [ ] Decidir se os professores usarão mais celular ou computador.
- [ ] Conseguir o **modelo real do Relatório/Ata** (e das declarações) que a escola usa.
- [ ] Levantar a lista real de **tipos de ocorrência** da escola.
- [ ] Perguntar à escola/Secretaria se há relatório ou formato de exportação obrigatório.

**No Bloco 5 (publicação):**
- [ ] Criar conta e projeto no **Supabase** (região mais próxima do Brasil) e no **Render**; executar `docs/deploy.md`.
- [ ] Antes de cada demonstração: **retomar o projeto do Supabase** se estiver pausado (pausa após 1 semana sem atividade) e abrir o app uns minutos antes (o Render gratuito demora cerca de 1 min para acordar).

**Quando chegar o Bloco 9:**
- [ ] Confirmar se a internet instável é dor real na escola (decide se o offline entra).

**Quando chegar o Bloco 11a:**
- [ ] Gravar ~20 frases **fictícias** em português e testar em celular simples.

**Antes de qualquer dado real (portão):**
- [ ] Autorização formal da direção (e da Secretaria, se escola estadual) e parecer do orientador/jurídico.
- [ ] Decidir planos pagos (Supabase e Render) e **região/transferência internacional** com o jurídico (o Render não tem região no Brasil).
- [ ] Revisão jurídica do aviso de privacidade.

**Sempre:**
- [ ] Escolher o nome definitivo do projeto.

---

## 8. Diário (entrada mais recente no topo)

> **Modelo de entrada** (copie e preencha ao fim de cada sessão ou bloco):

```
### [AAAA-MM-DD] Bloco NN — título — <ferramenta / modelo>
**Resultado:** concluído | parcial | bloqueado

**O que foi feito**
- ...

**Como foi implementado** (decisões técnicas, padrões, arquivos principais)
- ...

**Testes**
- O que cobre: ...
- `pnpm check`: ✅/❌ | `pnpm e2e`: ✅/❌ (n testes)

**Desvios do BLUEPRINT** (e por quê)
- nenhum

**Dívidas / problemas conhecidos**
- ...

**Para quem pegar depois** (armadilhas, comandos úteis, coisas que parecem erradas mas são de propósito)
- ...

**Próximo passo**
- ...
```

### Entradas

### 2026-12-07 — Bloco 0 concluído — Codex / GPT-6

O primeiro `pnpm db:up` retornou erro enquanto o PostgreSQL inicializava um volume vazio no Windows. O processo terminou e os dois bancos aceitaram consultas. O Compose agora tolera até cinco minutos de inicialização antes de contar falhas. A primeira consulta de saúde bem-sucedida libera o serviço imediatamente.

Na repetição em clone limpo, com um novo volume, `pnpm install --frozen-lockfile` e `pnpm db:up` passaram. Duas conexões pelo `psql` confirmaram o nome de cada banco com `SELECT current_database()`. Com o PostgreSQL ativo, `pnpm check` passou na formatação, lint, tipos, 19 testes e build. `pnpm e2e` passou em um cenário Chromium que cobre a página inicial, teclado, acessibilidade e API na mesma origem. `pnpm audit` informou zero vulnerabilidades conhecidas.

A interface e a rota `/health` também responderam via `pnpm dev`. A arquitetura segue o blueprint. A primeira execução no GitHub Actions depende da publicação do repositório. O próximo bloco é o modelo de dados mínimo.

### 2026-12-05 — Bloco 0, base do projeto — Codex / GPT-6

**Resultado parcial.** A branch `block-00-base` contém o monorepo, os testes, o Compose, os scripts de desenvolvimento, a configuração de CI e o README. O `main` contém o projeto inicial. A validação do banco é o último critério pendente para o merge e a tag.

**Verificações executadas.** Em clone limpo, `pnpm install --frozen-lockfile`, `pnpm check` (19 testes), `pnpm e2e` (1 cenário Chromium com axe) e `pnpm audit` (zero vulnerabilidades conhecidas) passaram. Na pasta de trabalho, `pnpm dev` serviu a página e o `/health` na mesma origem em 320 e 1280 px. O teste de ambiente inválido verifica o encerramento real do processo antes de escutar conexões.

**Pendência para retomar.** `pnpm db:up` ainda não iniciou o PostgreSQL. O instalador por usuário informou que precisa do recurso “Plataforma de Máquina Virtual”. Depois da instalação pelo usuário, começar com `docker version`. O workflow do GitHub Actions está configurado para usar o mesmo SQL de inicialização. Sua primeira execução remota depende de publicar o repositório.

**Escopo.** Migrations, seeds com registros e criação de contas dependem do modelo de dados dos próximos blocos. O Supabase e o Render estão previstos para a demonstração no Bloco 5.
