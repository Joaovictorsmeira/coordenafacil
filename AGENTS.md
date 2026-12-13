# AGENTS.md — CoordenaFácil

> Lido automaticamente pelo Codex e pelo Antigravity CLI (agy), que aceitam `AGENTS.md` na raiz do projeto.
> Se alguma ferramenta não carregar este arquivo sozinha, o humano pede no primeiro prompt: "Leia AGENTS.md".

## 1. O projeto em poucas linhas

Sistema web/PWA para a **coordenação de escolas públicas** (foco: Goiás) registrar **ocorrências** e **atestados**, emitir **documentos em PDF** e reduzir o uso de papel. Usuários: coordenadores, secretaria, direção e professores **com pouca familiaridade com tecnologia**. Deve funcionar com internet ruim (modo offline na Fase 2).

O sistema trata **dados de menores de idade**. Privacidade (LGPD) é requisito de design, não detalhe.

É um **TCC de engenharia de software**: o humano precisa entender e defender cada decisão. Prefira soluções simples e explicáveis a soluções "espertas".

## 2. Ordem de leitura (sempre, no início de toda sessão)

1. Este arquivo.
2. `docs/PROGRESS.md` — estado atual, o que já foi feito e **como**. É a memória compartilhada entre ferramentas (o humano alterna entre Codex e agy; nenhuma de vocês lembra da conversa da outra).
3. `docs/BLUEPRINT.md` — visão, stack, dados, permissões, LGPD, UX. Fonte da verdade das decisões.
4. **Somente o bloco atual** em `docs/BLOCKS.md`. Não leia os outros blocos (economiza contexto e cota de uso).

Se `docs/PROGRESS.md` e o código discordarem, **confie no código**, corrija o PROGRESS e registre a discrepância no diário.

## 3. Modo de execução

```
MODO_DE_EXECUCAO: parar_ao_fim_do_bloco
```

- `parar_ao_fim_do_bloco` (padrão): ao terminar um bloco, **pare** e faça o relatório final. O humano revisa e manda seguir.
- `continuar_se_verde`: o humano pode trocar o valor acima. Então, ao terminar um bloco com tudo verde, siga para o próximo, **exceto** se o bloco pedir ação humana (ex.: gravar áudios, decidir algo).

## 4. Fluxo de cada bloco

1. Descubra o bloco atual em `docs/PROGRESS.md` ("Estado atual → Próximo passo"). Se o humano indicou um bloco, use esse.
2. Rode `git status`. Se houver mudanças não commitadas que você não entende, **pare e pergunte**.
3. Crie a branch `block-NN-slug` (ex.: `block-05-ocorrencias`). Se ela já existir (sessão anterior interrompida), continue nela.
4. Escreva um **plano curto** (5–10 linhas) no PROGRESS, em "Em andamento", antes de codar.
5. Implemente em passos pequenos, **escrevendo os testes junto com o código** (não depois).
6. A cada subetapa que passe nos testes, faça um **commit de checkpoint** e atualize "Em andamento" no PROGRESS (uma ou duas linhas). Motivo: a cota da ferramenta pode acabar a qualquer momento e a outra precisa conseguir continuar de onde você parou.
7. Ao concluir, confira **todos os critérios de aceite e testes obrigatórios** do bloco, um por um.
8. Rode `pnpm check` (e `pnpm e2e` quando o bloco pedir). Precisa estar **tudo verde**.
9. Atualize `docs/PROGRESS.md` (modelo na seção 7 deste arquivo e no próprio PROGRESS).
10. Faça merge da branch na `main` com `--no-ff`, crie a tag `block-NN-done`. **Não faça push** a menos que o humano peça.
11. Pare (ou siga, conforme o modo) e entregue o **relatório final**: o que foi feito, como testar manualmente em 3 passos, desvios do blueprint, dívidas, próximo passo.

### Se a cota estiver acabando ou o humano pedir pausa

Faça commit de tudo com mensagem `wip: <o que está feito>` na branch do bloco e atualize "Em andamento" no PROGRESS com: o que está pronto, o que falta, qual teste está falhando (se houver) e o primeiro comando que a próxima ferramenta deve rodar.

## 5. Regras de ouro (inegociáveis)

**Testes**
- Nunca desative, pule (`skip`/`only`), enfraqueça asserções ou use `--no-verify` para "ficar verde". Se não conseguir resolver, pare e registre o bloqueio no PROGRESS.
- Todo endpoint novo precisa de teste de autorização: sem login (401), papel sem permissão (403), papel com permissão (sucesso).
- Bug corrigido = teste que falha antes e passa depois.

**Privacidade e segurança (LGPD)**
- **Nunca** use, peça ou gere dados reais de alunos. Em desenvolvimento, testes e demonstrações: só dados fictícios (seeds com `@faker-js/faker` em `pt_BR`).
- **Colete o mínimo.** Não adicione campo de dado pessoal ou de saúde que o blueprint não prevê. Atestado **nunca** guarda CID nem diagnóstico.
- Dados pessoais **nunca** em: logs, mensagens de erro, URLs/query strings, nomes de arquivo, mensagens de commit, testes com snapshot de dados reais.
- Toda checagem de permissão acontece **no servidor**, num módulo central de políticas. Esconder botão na tela não é segurança.
- Toda leitura ou alteração de dado sensível (ocorrência, atestado, documento emitido, exportações) gera linha em `audit_log`. O log não guarda o conteúdo, só quem, o quê, quando e o id.
- Entrada validada com `zod` em todas as fronteiras (API, formulários, CSV, arquivos). SQL sempre parametrizado (ORM ou placeholders).
- Upload: lista de tipos permitidos, checagem de *magic bytes*, limite de tamanho, remoção de EXIF, armazenamento privado (nunca servido como arquivo estático).
- Segredos só em variáveis de ambiente. `.env` nunca é commitado; mantenha `.env.example` atualizado.
- Mensagens de login e recuperação não revelam se um e-mail existe.

**Escopo**
- Faça **só** o que o bloco atual pede. Ideia boa fora do bloco vai para "Ideias/dívidas" no PROGRESS, não para o código.
- Dependência nova: justifique em uma linha no PROGRESS (por que, alternativa descartada). Prefira pacotes mantidos e populares. Rode `pnpm audit` ao fim do bloco e reporte vulnerabilidades altas ou críticas.

## 5b. Ambientes e hospedagem (Supabase + Render)

Detalhes e limites em `docs/BLUEPRINT.md` §9 e §14. O resumo que você **não pode violar**:

- **`APP_ENV`** (`development` | `demo` | `production`) decide o comportamento. Nunca use `NODE_ENV` para isso (plataformas de hospedagem costumam fixar `NODE_ENV=production`, o que confundiria a demonstração com produção real). `demo` e `development` = **só dados fictícios**; `production` = dados reais, **só após o portão** do BLUEPRINT §9. O seed fictício **recusa** `production`.
- **Testes e desenvolvimento usam PostgreSQL local (Docker).** Nunca aponte testes para o Supabase.
- **Supabase é só banco (PostgreSQL) e arquivos (Storage privado).** Não use Supabase Auth, não use `supabase-js` no navegador, não exponha as tabelas pela Data API. Em todas as tabelas: RLS ligado **sem políticas** e privilégios de `anon`/`authenticated` revogados (de forma condicional, porque o Postgres local não tem esses papéis).
- **Chave de serviço e string de conexão só no servidor**, em variáveis de ambiente. Nunca no front, no repositório, em logs ou em mensagens de commit.
- **Render: um serviço só**, servindo o front compilado e a API (`/api/*`) na **mesma origem**. `/health` na raiz. Sem CORS.
- **Disco do Render é efêmero:** em `demo` e `production`, arquivos vão **somente** para o Supabase Storage (`STORAGE_DRIVER=supabase`). A aplicação recusa subir com driver local nesses ambientes.
- **Conexão com o banco:** string do **pooler em modo sessão**. Migrations por comando explícito (`pnpm db:migrate`), não por mágica no deploy.
- **O plano gratuito "dorme" (Render) e pausa (Supabase):** o front precisa mostrar "O sistema está acordando" em vez de tela em branco. Não crie "pings" para manter o servidor acordado.
- **Plano gratuito não tem backup:** nada de dado real nele.
- Passos que dependem de **criar conta, projeto ou clicar no painel** são do humano: escreva-os em `docs/deploy.md`, **pare** e peça.

## 6. Convenções

- **TypeScript estrito** em tudo. Sem `any` (use `unknown` + validação). Sem `// @ts-ignore` sem comentário explicando.
- **Código e identificadores em inglês** (glossário no BLUEPRINT). **Textos da interface em pt-BR**, todos em `apps/web/src/strings/pt-BR.ts` (nada de texto fixo nos componentes). A API devolve **códigos de erro**, e o front traduz para pt-BR claro.
- Datas guardadas em UTC (`timestamptz`). Regras de "mesmo dia" usam o fuso da escola (padrão `America/Sao_Paulo`).
- IDs são UUID. IDs gerados no cliente (offline) usam UUIDv7.
- Formato de erro da API: `{ "code": "STRING_ESTAVEL", "message": "texto técnico curto" }`.
- Arquivos em `kebab-case`. Funções pequenas. Comentários explicam o **porquê**, não o quê.
- Commits: Conventional Commits em inglês (`feat:`, `fix:`, `test:`, `docs:`, `chore:`, `wip:`).
- Interface para pessoas mais velhas: siga a seção "Princípios de UX" do BLUEPRINT em **toda** tela.

## 7. Comandos

> Disponíveis desde o Bloco 0. Atualize a tabela quando um bloco adicionar migrations, seeds ou contas.

| Comando | O que faz |
|---|---|
| `pnpm install` | instala dependências |
| `pnpm db:up` | sobe o PostgreSQL (Docker Compose) |
| `pnpm db:migrate` | aplica migrations Drizzle na conexão `DATABASE_URL` |
| `pnpm db:seed:reference` | adiciona tipos de ocorrência e configurações iniciais ausentes, em qualquer ambiente |
| `pnpm db:seed` | adiciona dados fictícios em `development`/`demo`; recusa `production` e preserva os registros existentes |
| `pnpm db:demo:presentation` | corrige somente nomes intactos dos alunos do seed antigo; preserva identificadores, vínculos, cadastros editados/anonimizados e documentos; recusa `production` |
| `pnpm db:reset` | recria `coordenafacil_dev` no Docker local, aplica migrations e dados de referência; exige `development` |
| `pnpm admin:create` | cria a primeira direção usando ADMIN_NAME e ADMIN_EMAIL, exibe senha provisória uma vez e exige troca no primeiro acesso |
| `pnpm dev` | sobe API e web em modo desenvolvimento |
| `pnpm check` | formatação + lint + tipos + testes unitários e de integração + build |
| `pnpm e2e` | testes ponta a ponta (Playwright) |
| `pnpm check:exposure` | verifica as tabelas pela chave pública do Supabase; exige SUPABASE_URL e SUPABASE_ANON_KEY e falha se houver exposição ou resultado inconclusivo |

## 8. Passagem de bastão entre ferramentas

- Você **não** lembra da conversa da outra ferramenta. O que não está no código ou no PROGRESS **não existe**.
- Identifique-se em cada entrada do diário: ferramenta e modelo (ex.: "Codex / modelo X", "agy / modelo Y").
- Não refaça blocos marcados como concluídos. Se achar um erro em trabalho anterior, corrija com um teste e registre no diário.
- Se discordar de uma decisão do BLUEPRINT, **não mude em silêncio**: registre uma proposta em "Decisões" no PROGRESS e pergunte ao humano.
- Mantenha "Como o sistema está implementado" no PROGRESS sempre verdadeiro: quem chega depois lê aquilo antes de ler o código.

## 9. Pare e pergunte ao humano quando

- O requisito for ambíguo e a resposta mudar **modelo de dados, permissões ou privacidade**.
- O bloco exigir algo que só uma pessoa faz (gravar áudios, testar em celular real, conversar com a escola).
- Precisar de dependência pesada, serviço pago ou conta externa.
- Houver ação destrutiva (apagar dados, reescrever histórico do git, `reset --hard`).
- Qualquer coisa envolver dados reais.

## 10. Modelo de relatório final de bloco

```
Bloco NN concluído — <título>
Feito: ...
Como testar manualmente (3 passos): ...
Testes: pnpm check ✅ | pnpm e2e ✅ (n testes)
Desvios do blueprint: ... (ou "nenhum")
Dívidas / riscos: ...
Próximo passo: Bloco NN+1 — <título>
```
