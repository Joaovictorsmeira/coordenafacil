# BLUEPRINT — CoordenaFácil (versão 2)

> Nome de trabalho (pode mudar). Este documento é a **fonte da verdade das decisões**. Os passos de construção estão em `docs/BLOCKS.md`; o andamento, em `docs/PROGRESS.md`; o roteiro de avaliação, em `docs/AVALIACAO.md`.

## 0. Como usar (para o humano)

**Estrutura do repositório (copie estes 5 arquivos para a raiz do projeto):**

```
AGENTS.md
docs/BLUEPRINT.md
docs/BLOCKS.md
docs/PROGRESS.md
docs/AVALIACAO.md
```

**Prompt para iniciar um bloco** (cole na CLI, troque N):

```
Leia AGENTS.md, docs/PROGRESS.md e docs/BLUEPRINT.md. Depois leia somente o Bloco N
de docs/BLOCKS.md e execute esse bloco seguindo o fluxo do AGENTS.md.
```

**Prompt para retomar** (depois de acabar a cota ou ao trocar de ferramenta):

```
Leia AGENTS.md e docs/PROGRESS.md e continue de onde parou, seguindo "Próximo passo".
```

**Antes de trocar de ferramenta**, peça à atual: "Atualize o docs/PROGRESS.md e faça commit do estado atual." Assim nada se perde quando a cota acabar.

**Regra prática:** nunca cole dados reais de alunos em nenhuma CLI.

## 1. Visão, problema e posicionamento

Escolas públicas (principalmente com poucos recursos) controlam ocorrências, atestados e documentos em papel, cadernos, mensagens e conversas. Isso gasta papel, perde informação e dá trabalho à coordenação.

### 1.1 Posicionamento em relação ao SIGE

Escolas da rede **estadual** de Goiás já usam o **SIGE**. Segundo o Portal Educa da Seduc-GO (página "Procedimentos Disciplinares", conferida em dez/2026): o SIGE tem função para cadastrar ocorrências disciplinares (tipo, data, descrição), editar, excluir e consultar o histórico completo do aluno; **todo registro exige anexar um Relatório/Ata em PDF (máx. 5 MB)**; os tipos são "ato indisciplinar" e "ato infracional".

Portanto o CoordenaFácil **não substitui o SIGE**. Ele é:
- o **registro do dia a dia e o acompanhamento interno** da coordenação (quem está cuidando do caso, quando olhar de novo);
- o lugar onde nascem também os registros **leves** que talvez nunca virem ato formal (atraso, mal-estar, registro positivo) — *a confirmar com a escola*;
- gerador do **Relatório/Ata em PDF** pronto para anexar no SIGE, quando a escola usar o SIGE.

**Risco principal:** criar um **segundo preenchimento obrigatório** para a mesma pessoa. Se isso acontecer, o ganho de tempo desaparece. Por isso, antes de investir nos blocos além da fatia vertical, o humano confirma com a escola **o que ainda acontece fora do SIGE** (papel, Word, mensagens, "de boca") e se a escola-piloto é estadual. Itens que **não** foram confirmados e dependem da escola: declarações e outros fluxos do SIGE, registro de segurança escolar, e quais tipos de ocorrência leve ficam fora do SIGE.

### 1.2 Proposta

Um sistema **leve, barato e simples**, pensado para escolas com pouca estrutura:
- interface que um professor com pouca prática em tecnologia use sem treinamento;
- registro e acompanhamento de ocorrências em poucos toques;
- funciona com internet instável (offline com sincronização, **se essa dor for confirmada**);
- documentos em PDF só quando realmente preciso imprimir ou anexar;
- privacidade dos dados de menores tratada desde o desenho.

### 1.3 Metas mensuráveis (validar no TCC; ver `docs/AVALIACAO.md`)

- Professor registra uma ocorrência em **≤ 3 telas** e **≤ 60 s**, sem ajuda.
- **Linha de base:** medir as mesmas tarefas no **processo atual** da escola (papel/SIGE/Word) para poder dizer se melhorou.
- Três tarefas comparadas: **registrar, encontrar e dar seguimento** a uma ocorrência; medidas: tempo, conclusão sem ajuda, erros.
- Avaliação **exploratória com cerca de 5 participantes**; questionário **SUS** como complemento, com **68 como referência histórica** (não como prova estatística), apresentando as limitações da amostra.

### 1.4 Primeira meta do projeto

**Demonstrar um caso fictício completo, do registro pelo professor ao retorno da coordenação**, publicado na internet (Blocos 0–5). Tudo o que vem depois evolui sobre isso.

## 2. Papéis de usuário

| Papel (código) | Quem é | Necessidade principal |
|---|---|---|
| `teacher` — Professor | Pouca familiaridade com tecnologia | Registrar ocorrência rápido, ver as próprias |
| `secretary` — Secretaria | Rotina administrativa | Cadastrar alunos, registrar atestados, emitir declarações |
| `coordination` — Coordenação | Usuário central | Ver tudo, assumir e acompanhar casos, atestados, documentos, painel |
| `direction` — Direção | Gestão | Tudo da coordenação + usuários, configurações, auditoria, dados do aluno (LGPD) |

## 3. Escopo

**Fatia vertical (Blocos 0–5):** base técnica, modelo de dados mínimo, login/permissões/auditoria, interface simples, **ocorrências com acompanhamento completo** (registrar → assumir → anotar → retorno → resolver) usando alunos fictícios, e **publicação de demonstração** (Supabase + Render).

**MVP completo (Blocos 6–8):** alunos/turmas com histórico de turma e importação CSV, documentos em PDF (declarações + Relatório/Ata) com código de verificação, atestados (aluno + período; anexo opcional, desligado por padrão).

**Fase 2 (Blocos 9–12):** modo offline (**só se confirmado como dor principal**), aviso de possível duplicidade, transcrição por voz, painel da coordenação com alertas.

Bloco 12 implementa painel e histórico unificado exclusivos de coordenação/direção. Contadores abrem listas paginadas de vinte itens, com regras SQL compartilhadas. Janelas de 30/7 dias incluem hoje no fuso escolar, sem fatos/registros futuros; reincidência usa data do fato e inclui qualquer situação. Graves pendentes e casos sem responsável excluem resolvidos; o atraso é estritamente maior que o prazo em períodos de 24 horas desde o cadastro. SIGE, quando habilitado, considera graves sem lançamento em qualquer situação. Limites padrão 3/7 em settings.dashboard_limits são ajustáveis pela direção (quantidade 1–100, prazo 1–365). Histórico ordena ocorrências pela data do fato e atestados pela data de registro, sem expor notas/anexos na lista. Registros removidos não entram. Consulta e auditoria compartilham transação; painel/histórico exigem internet e não entram no cache offline.

**Fase 3 (Bloco 13):** LGPD completa, backups, métricas do TCC, ajuda no app, **portão para dados reais** (plano pago, região, autorizações).

Implementação do Bloco 13: direitos da direção exportam JSON/PDF com registros/anexos do aluno e removem identificação/conteúdo vinculado mediante confirmação, preservando auditoria. Fila interna storage_deletions mantém remoções externas pendentes; bloqueios de banco impedem reintrodução pelos registros antigos. Menções livres sem vínculo, cópias entregues e backups exigem revisão/supressão humana. Retenção começa desligada/sem prazo; somente inativos sem casos pendentes e com toda atividade anterior ao corte entram na prévia/lote. Auditoria tem filtros e paginação. usage_metrics guarda apenas evento fixo, papel, duração, offline e instante, com envio opcional em memória e limitações documentadas. Ajuda é contextual, sem modal obrigatório; aviso jurídico permanece rascunho. Backup/restore AES-256-GCM/scrypt copia banco e Storage em manutenção e exige destino novo. Privilégio mínimo com BYPASSRLS é testado localmente e depende de viabilidade no pooler Supabase, ainda não comprovada. O modelo pago production é separado da demonstração; o portão real permanece pendente humano em docs/portao-dados-reais.md. Não há dependência npm nova.

**Depois / ideias futuras:** ciência do responsável, exportação nos formatos exigidos pela Secretaria, importação de notas para boletim em PDF, faltas e alertas de frequência, vídeos de ajuda, notificações externas, várias escolas, integração com o SIGE (se houver forma oficial).

**Fora do escopo (decidido):** sistema de notas/frequência/diário de classe; **biblioteca**; chat com responsáveis; várias escolas na mesma instalação (uma instância por escola isola os dados).

## 4. Princípios de UX (valem para toda tela)

Público: professores e coordenadores mais velhos, com pouca prática em tecnologia, em celular simples ou computador antigo.

1. **Uma ação principal por tela.** Botão principal grande, o resto discreto.
2. **No máximo 3 passos** por tarefa, com indicação "Passo 1 de 3".
3. **Letra grande**: base 18 px, ajustável (botões A− / A+), tudo em `rem`. Funciona com zoom de 200%.
4. **Alvos de toque ≥ 48 px**. Nada que dependa de passar o mouse (*hover*).
5. **Botões sempre com texto**, nunca só ícone. Verbos claros: "Registrar ocorrência", "Salvar", "Voltar".
6. **Contraste forte** (mínimo WCAG AA; buscar AAA em texto). Não usar só cor para informar.
7. **Linguagem do dia a dia.** Sem jargão ("sincronizar" → "enviar", "autenticação" → "entrar").
8. **Erros explicam o que fazer**: "Não deu para salvar porque falta escolher o aluno. Toque em 'Escolher aluno'."
9. **Desfazer em vez de "Tem certeza?"** sempre que possível. Quando confirmar for necessário, botões com verbo: "Sim, apagar" / "Não, voltar".
10. **Botão "Início" sempre visível**, e o nome da pessoa logada com "Sair".
11. **Telas iniciais com 2 a 5 botões grandes**, conforme o papel.
12. **Sem menus escondidos**, sem gestos obscuros, sem rolagem horizontal.
13. **Aviso de sessão** antes de expirar, sem perder o que a pessoa estava preenchendo.
14. **Acessível**: navegação por teclado, rótulos para leitor de tela, `axe-core` sem violações sérias.
15. **Nunca tela em branco quando o sistema demora.** No plano gratuito do Render o servidor "dorme" e leva cerca de 1 minuto para acordar: mostrar "O sistema está acordando. Pode levar até 1 minuto. Não feche esta tela." com indicação de progresso.

**Fluxo de referência (registrar ocorrência):** Passo 1 "Quem?" (digitar o nome e escolher uma sugestão, com tolerância a erros e recentes; escolher turma → aluno fica como alternativa). Após selecionar, mostrar uma única identificação com nome e turma e a opção "Trocar aluno" → Passo 2 "O que aconteceu?" (tipo em botões grandes + texto opcional, com microfone na Fase 2) → Passo 3 "Revisar e salvar". Tela final: "Ocorrência registrada" com "Registrar outra" e "Voltar ao início".

Revisão visual do Bloco 11 autorizada após teste funcional humano: Falar relato é um botão com ícone e texto junto ao campo da descrição, sem painel/título separado. Melhorar escrita só aparece quando houver texto e abre uma janela acessível de revisão, editável, com usar/manter e Escape; fechar devolve o foco ao relato e não altera o original. O aviso de processamento externo continua visível em uma linha curta; detalhes/estados só aparecem quando necessários. A lógica, o provedor e as permissões existentes permanecem os mesmos.

Por decisão D-006 aprovada no Bloco 6, coordenação e direção também podem escolher Digitar nome e turma no primeiro passo. A turma vem dos cadastros existentes. O aluno mínimo e a matrícula são criados automaticamente na mesma transação da ocorrência, somente ao salvar o terceiro passo. A tela apresenta cadastros com o mesmo nome e turma e exige escolha explícita para criar outra pessoa com o mesmo nome; nomes iguais não fundem históricos automaticamente. A busca com sugestões continua sendo o caminho inicial. Professor usa somente alunos cadastrados; as permissões existentes são preservadas.

Na gestão de alunos, a lista tem dez itens por página, com acesso explícito a Editar aluno e filtros globais por nome, turma atual e situação. Os filtros são aplicados no servidor antes da paginação e os nomes vão no corpo de POST /api/students/list. Filtros e página ficam somente em memória, são mantidos ao voltar da edição e são descartados ao sair ou trocar de conta. Não há mudança de permissões.

## 5. Stack (decisões fechadas)

Revisão pós-plano autorizada pelo humano em dezembro/2026: organização visual comum com rodapé próprio, ajuda/conexão separadas, botões de navegação e abertura explícita de registros; caso dividido em Resumo, Acompanhamento e Histórico. Acrescentados Avisos internos por papel e Estatísticas da escola para gestão (contagens por tipo/dia e período de até 366 dias). Essas estatísticas são distintas das medições do TCC. Notificações externas continuam futuras. O banner de demonstração passa a identificação discreta de teste, sem mudar APP_ENV, dados fictícios ou portão real. Escola/documentos de exemplo recebem aparência formal; configuração própria e documentos emitidos permanecem preservados. Regras e limites em docs/visual-review.md.

| Tema | Decisão | Observação |
|---|---|---|
| Gerenciador | **pnpm** workspaces (monorepo) | `apps/api`, `apps/web`, `packages/shared` |
| Linguagem | **TypeScript** estrito | em tudo |
| API | **Node.js + Fastify** + `zod` | `@fastify/helmet`, `@fastify/rate-limit`, `@fastify/cookie`, `@fastify/multipart`, `@fastify/static` |
| Banco | **PostgreSQL** (local no Docker; **Supabase** nos ambientes publicados) | extensões `pg_trgm` e `unaccent` |
| ORM/migrations | **Drizzle ORM + drizzle-kit** | SQL bruto permitido para busca e triggers |
| Autenticação | **Própria**: sessão no servidor (tabela `sessions`), cookie `HttpOnly`, `Secure`, `SameSite=Lax`; senha com **argon2id** | **não** usa Supabase Auth; sem JWT |
| Front | **React + Vite + React Router + TanStack Query** | **não** usa `supabase-js` no navegador |
| Estilo | **Tailwind CSS** com *design tokens* próprios | componentes acessíveis simples, próprios |
| PWA/offline | **vite-plugin-pwa (Workbox)** + **Dexie** (IndexedDB) | Bloco 9 |
| Imagens | **sharp** no servidor; compressão por canvas no cliente | |
| PDF | **pdfkit** + **qrcode** | fonte com acentos embutida (licença livre, ex.: Noto Sans, SIL OFL) |
| Arquivos | Interface `FileStorage`: **disco local** (dev/teste) e **Supabase Storage, bucket privado** (demo/produção) | disco do Render é efêmero |
| Voz e escrita assistida na demonstração | **Groq Free**, Whisper large v3 turbo + gpt-oss-20b, acessados somente pelo servidor | D-007: uso direto autorizado, sem benchmark por arquivos; somente dados fictícios. Transformers.js permanece na bancada de desenvolvimento |
| Qualidade | **Biome**, **Vitest**, **Playwright** + `@axe-core/playwright` | |
| CI | **GitHub Actions** rodando `pnpm check` (Postgres como serviço) | |
| Desenvolvimento | **Docker Compose** só para o PostgreSQL local | testes **nunca** usam o Supabase |
| Publicação | **Render** (Web Service) + **Supabase** (Postgres e Storage) | seção 14 |

Se a CLI tiver problema sério com uma escolha, **não troque sozinha**: registre proposta no PROGRESS e pergunte ao humano.

## 6. Arquitetura

```
coordenafacil/
├─ apps/
│  ├─ api/            Fastify (serve a API em /api e o front compilado)
│  │   └─ src/
│  │       ├─ modules/<modulo>/   routes, service, repository, schemas, *.test.ts
│  │       ├─ auth/               sessão, senha, CSRF
│  │       ├─ policies/           permissões centrais (can(user, action, resource))
│  │       ├─ audit/              serviço de auditoria
│  │       ├─ storage/            FileStorage (+ drivers local e supabase)
│  │       ├─ db/                 schema Drizzle, migrations, seeds
│  │       └─ server.ts
│  └─ web/            React (PWA)
│      └─ src/{pages,components,features,strings,offline,lib}
├─ packages/shared/   schemas zod, tipos, matriz de permissões, códigos de erro
├─ docs/              BLUEPRINT, BLOCKS, PROGRESS, AVALIACAO, ADRs, deploy, lgpd, segurança, usabilidade
├─ scripts/           backup, restore, admin:create, checagem de exposição do Supabase
└─ render.yaml        definição do serviço no Render (Bloco 5)
```

- **Uma origem só:** o mesmo serviço serve o front (`apps/web/dist`) e a API em **`/api/*`**. `/health` fica na raiz. Isso mantém o cookie `SameSite=Lax` funcionando e evita CORS. Rotas do front (ex.: `/verify/:code`) caem no `index.html` (fallback de SPA), que chama `/api/...`.
- Camadas na API: **rota** (valida com zod, chama política) → **service** (regras) → **repository** (SQL/ORM). Regras de negócio **não** ficam nas rotas. Permissões **só** em `policies/`.
- A matriz de permissões fica em `packages/shared` como dado, usada pela API (autoridade) e pelo front (só para mostrar ou esconder botões).
- Cache HTTP: arquivos com hash no nome com cache longo; `index.html` e o service worker **sem cache**.

## 7. Modelo de dados

Convenções: `id uuid` PK; `created_at`/`updated_at timestamptz`; remoção lógica com `deleted_at` onde indicado. **Migrations incrementais:** cada bloco cria só as tabelas de que precisa (indicado entre parênteses).

**users** (B1) — `name`, `email` (único), `password_hash`, `role` (`teacher|secretary|coordination|direction`), `active`, `must_change_password`, `last_login_at`.

**sessions** (B1) — `id` (hash do token), `user_id`, `expires_at`, `last_seen_at`.

**students** (B1) — `full_name`, `registration_number` (matrícula; único quando existe), `birth_date` (opcional), `guardian_name` (opcional), `guardian_phone` (opcional), `active`, `anonymized_at`. *Dados do responsável só aparecem para secretaria, coordenação e direção.*

**school_classes** (B1) — `name` (ex.: "7º A"), `year`, `shift` (`morning|afternoon|evening`).

**enrollments** (B1) — **histórico de turma:** `student_id`, `class_id`, `start_date`, `end_date` (nulo = turma atual). Restrições: `end_date >= start_date`; **no máximo uma matrícula ativa por aluno** (índice único parcial em `student_id` onde `end_date IS NULL`). Transferência de turma = fechar a atual e abrir outra, preservando o histórico.

**occurrence_types** (B1) — `name`, `severity` (`info|attention|serious`), `active`. Dados de referência (lista inicial fictícia: Atraso, Indisciplina, Conflito entre alunos, Esquecimento de material, Registro positivo, Mal-estar/saúde, Outro). A escola ajusta depois com os tipos reais.

**occurrences** (B1) — `student_id`, `type_id`, `occurred_at`, `description`, `status` (`open|in_progress|resolved`), `created_by`, `client_created_at`, `origin` (`online|offline_sync`), `review_flag` (`none|possible_duplicate`), **`assigned_to`** (quem está cuidando), **`follow_up_due_date`** (retorno, opcional), `sige_registered_at` (data opcional de lançamento no SIGE; **só aparece se `sige_enabled`**), `deleted_at`, `deleted_reason` (`deleted|withdrawn_duplicate`).

**occurrence_notes** (B1) — `occurrence_id`, `author_id`, `text`, `created_at`.

**audit_log** (B1) — `id` bigserial, `at`, `actor_id` (nulo se anônimo), `action`, `entity_type`, `entity_id`, `meta jsonb` (sem conteúdo sensível). **Imutável**: *trigger* impede `UPDATE` e `DELETE`.

**settings** (B1) — chave/valor: nome da escola, cidade, nome da direção, fuso, limites de alerta, `sige_enabled` (padrão desligado), `certificate_attachment_enabled` (padrão **desligado**), `dictation_enabled`, período de retenção etc.

**medical_certificates** (B8) — `student_id`, `start_date`, `end_date` (≥ início), `notes` (até 200 caracteres, **sem diagnóstico/CID**), `file_id` (opcional; só se o anexo estiver habilitado), `registered_by`, `deleted_at`.

**files** (B8) — `storage_key` (aleatório), `mime`, `size_bytes`, `sha256`, `purpose`, `created_by`.

**issued_documents** (B7) — `kind` (`enrollment_declaration|guardian_attendance_declaration|occurrence_report`), `student_id`, `occurrence_id` (para a Ata), `issued_by`, `issued_at`, `verification_code` (aleatório, ≥ 12 caracteres), `payload jsonb`, `revoked_at`.

**usage_metrics** (B13) — `event`, `role`, `duration_ms`, `offline`, `at`. **Sem** id de aluno nem texto livre.

**storage_deletions** (B13, infraestrutura) — chave opaca do objeto e instante de entrada na fila, sem conteúdo ou nome. Registrada na transação da anonimização; exclusão externa idempotente, repetível e com trabalho limitado por chamada. Não é uma nova categoria de dado pessoal coletado. A migration 0006 mantém RLS sem políticas e revogação pública também nestas duas tabelas.

Índices mínimos: trigram + `unaccent` em `students.full_name`; `occurrences(student_id, occurred_at)`; `occurrences(status)`; `occurrences(assigned_to, follow_up_due_date)`; `audit_log(entity_type, entity_id)`.

**Compatibilidade local × Supabase:** as migrations precisam funcionar nos dois. Comandos específicos do Supabase (ex.: revogar privilégios dos papéis `anon` e `authenticated`) ficam dentro de blocos condicionais que checam se o papel existe (`pg_roles`), porque o Postgres local do Docker não tem esses papéis.

## 8. Permissões

| Ação | Professor | Secretaria | Coordenação | Direção |
|---|:-:|:-:|:-:|:-:|
| Ver lista mínima de alunos (nome + turma) | ✅ | ✅ | ✅ | ✅ |
| Ver dados completos do aluno (responsável, telefone) | — | ✅ | ✅ | ✅ |
| Cadastrar/editar/importar alunos e turmas, transferir de turma | — | ✅ | ✅ | ✅ |
| Registrar ocorrência | ✅ | — | ✅ | ✅ |
| Usar voz e sugestão de escrita com IA (demo, se habilitado) | ✅ | — | ✅ | ✅ |
| Ver **as próprias** ocorrências | ✅ | — | ✅ | ✅ |
| Ver ocorrências **de todos** | — | — | ✅ | ✅ |
| Editar a própria ocorrência (até 24 h) | ✅ | — | ✅ (sempre) | ✅ (sempre) |
| **Retirar a própria ocorrência quando sinalizada como possível duplicada** (exclusão lógica auditada) | ✅ | — | ✅ | ✅ |
| **Assumir acompanhamento**, definir retorno, mudar status, anotar | — | — | ✅ | ✅ |
| Excluir ocorrência (lógica, auditada) | — | — | ✅ | ✅ |
| Registrar e ver atestados | — | ✅ | ✅ | ✅ |
| Emitir declaração de matrícula / comparecimento | — | ✅ | ✅ | ✅ |
| Emitir Relatório/Ata de ocorrência / revogar documento | — | — | ✅ | ✅ |
| Painel com alertas | — | — | ✅ | ✅ |
| Estatísticas agregadas da escola | — | — | ✅ | ✅ |
| Avisos sobre os próprios registros com possível repetição | ✅ | — | ✅ | ✅ |
| Gerir usuários e configurações da escola | — | — | — | ✅ |
| Ver log de auditoria | — | — | — | ✅ |
| Exportar / anonimizar dados de um aluno | — | — | — | ✅ |
| Verificar autenticidade de documento (página pública) | todos | todos | todos | todos |

**Busca de alunos pelo professor (decisão):** o professor busca **qualquer aluno da escola**, vendo só **nome e turma** (substituições são comuns e não há ainda vínculo professor↔turma). Se a escola preferir restringir às turmas do professor, vira uma melhoria futura com tabela de atribuição. Registre qualquer mudança aqui no PROGRESS.

A busca usa `POST /api/students/search` com o nome no corpo, sessão e cabeçalho CSRF. Nomes ficam fora de URLs e a resposta contém no máximo 20 alunos. Decisão D-005 aprovada durante o Bloco 4.

Toda tela e rota precisa de teste que cubra esta matriz.

## 9. LGPD e segurança por desenho

> A parte **jurídica** (autorizações, contratos, bases legais, transferência internacional) é validada pelo humano com orientador/jurídico antes do piloto. A parte **técnica** abaixo é obrigatória desde o Bloco 1.

- **Minimização:** só os campos do modelo. Sem CID, sem diagnóstico, sem documentos de identidade.
- **Acesso por papel** (seção 8) e **auditoria** de toda leitura/alteração de dado sensível.
- **Atestado:** começa só com **aluno e período**. A foto/PDF pode conter diagnóstico mesmo sem campo de CID, então o **anexo fica desligado por padrão** (`certificate_attachment_enabled`) até a escola confirmar que faz parte da rotina. Quando ligado: armazenamento privado, sem EXIF, download só por endpoint autenticado e auditado.
- **Página pública de verificação** de documento mostra apenas: tipo, data de emissão, nome da escola e se está válido/revogado. **Nenhum dado do aluno.**
- **Logs da aplicação** sem dados pessoais (redação no logger).
- **Ambientes (`APP_ENV`):** `development`, `demo`, `production`.
  - `development` e `demo`: **somente dados fictícios**. Na revisão visual autorizada pelo humano, o `demo` passa a exibir identificação discreta no rodapé: "Ambiente de testes · Dados fictícios". O aviso no PDF também permanece como exemplar de teste.
  - `production`: dados reais, **só depois do portão** abaixo. O comando de seed fictício **recusa rodar** em `production`.
- **Supabase (segurança):**
  - A **Data API do Supabase não pode expor nossas tabelas**. Em todas as tabelas: RLS habilitado **sem políticas** e privilégios revogados de `anon` e `authenticated` (migration condicional). Conferir também a configuração de exposição da Data API no painel.
  - A string de conexão e a chave de serviço existem **só no servidor** (variáveis de ambiente do Render). **Nunca** no front, no repositório ou em logs.
  - Script `scripts/check-supabase-exposure` tenta ler as tabelas com a chave pública (`anon`) e **falha** se vier qualquer dado.
- **Direitos do titular (Bloco 13):** exportar dados de um aluno e anonimizar quando cabível, só pela direção, com auditoria.
- **Retenção (Bloco 13):** período configurável e rotina de limpeza/anonimização; **o prazo é definido com a escola/jurídico**, não pela CLI.
- **Segurança web:** HTTPS (o Render fornece), `helmet`, CSRF (cookie `SameSite=Lax` + cabeçalho obrigatório em requisições que alteram dados), *rate limit* no login, bloqueio progressivo, senha mínima de 10 caracteres com checagem contra lista de senhas comuns (sem regras absurdas de símbolos), sessão com expiração absoluta e por inatividade, exportação CSV protegida contra injeção de fórmula.
- **Aparelho do usuário (offline):** guardar o mínimo (nome + turma), limpar ao sair, opção "computador compartilhado" que desliga o armazenamento offline.

### Portão para dados reais (checklist obrigatório antes de qualquer dado real de aluno)

1. Autorização formal da direção (e da Secretaria, se escola estadual) e parecer do orientador/jurídico.
2. **Plano pago nos dois serviços** (ver seção 14): o plano gratuito do Supabase não tem backups automáticos e o do Render "dorme".
3. **Região e transferência internacional:** o Render **não tem região no Brasil**; decidir com o jurídico se o tratamento fora do país é aceitável, ou escolher outra hospedagem.
4. Backup e restauração **testados** (Bloco 13).
5. Papel de banco com privilégios mínimos para a API, com o `audit_log` só de inclusão e leitura.
6. Checagem de exposição do Supabase passando; `pnpm audit` sem altas/críticas.
7. Aviso de privacidade revisado por quem entende de LGPD.

## 10. Offline, sincronização e aviso de duplicidade

### 10.1 Offline (Bloco 9 — **condicional**)

Só entra se o humano confirmar que internet instável é dor real na escola-piloto. Se não for, pule o Bloco 9; o resto do sistema funciona online. (Obs.: o "casco" do app em cache já ajuda a abrir o sistema mesmo com o servidor dormindo.)

**Escopo offline (só isto):** registrar **ocorrência** e **atestado**. Consultas e relatórios exigem internet.

**Cliente**
- Lista mínima de alunos (id, nome, turma) guardada no aparelho (IndexedDB), atualizada quando há internet.
- Cada registro criado offline ganha **UUIDv7 gerado no aparelho** e vai para uma **fila de envio** com estados: `pending → syncing → synced | failed | needs_review`.
- Fotos de atestado (se o anexo estiver habilitado) entram na fila já comprimidas, com limite total de espaço.
- A fila pertence ao usuário que a criou (`userId`); o servidor rejeita envio de outro usuário.
- Ao sair (*logout*): se houver itens pendentes, avisar em linguagem simples; ao concluir a saída, limpar fila e lista de alunos. No modo "computador compartilhado", nada disso é guardado.
- Indicador claro: "Sem internet. Seus registros serão enviados quando a conexão voltar." e "Pendentes de envio (2)".
- Envio tenta: ao abrir o app, quando a internet volta, e no botão "Enviar agora". Repetição com espera crescente. *Background Sync* só como melhoria onde existir.

**Servidor**
- `POST /api/sync/push` aceita lote; **idempotente** pelo `id` do registro. Responde item a item.
- Service worker faz *cache* só do "casco" do app. **Respostas da API não são cacheadas** (dados sensíveis).

### 10.2 Aviso de possível duplicidade (Bloco 10; vale online e offline)

- Critério: mesmo aluno + mesmo **dia no fuso da escola** + **outro autor** + outro registro não excluído.
- O registro é **salvo** com `review_flag = possible_duplicate` (nunca bloqueia; dois relatos do mesmo dia podem ser casos diferentes).
- **Mensagem neutra ao autor:** "Já existe um registro parecido sobre este aluno hoje." — **sem** conteúdo, tipo, nem identidade ou papel do outro autor. Botões: **"É outro caso — manter os dois"** / **"É o mesmo — retirar o meu"** / **"Decidir depois"**.
- **"Retirar o meu"** é permitido ao autor **somente** enquanto o registro estiver sinalizado (permissão explícita na matriz da seção 8): exclusão lógica com `deleted_reason = withdrawn_duplicate`, auditada.
- Coordenação e direção veem um selo "possível repetido" nos dois registros.
- Toda decisão é auditada.

## 11. Transcrição por voz (Bloco 11)

Objetivo: o professor fala e o texto aparece no campo de descrição.

- **Revisão D-007, autorizada pelo humano:** implementar gravação diretamente no formulário e usar uma API com faixa gratuita, dispensando o benchmark manual por arquivos. Groq Free foi escolhida para demonstração com dados fictícios; não há medição de precisão inventada nem aprovação para dados reais. A bancada local do 11a permanece como ferramenta opcional.
- O professor toca em Ditar relato, autoriza o microfone, fala e para. O áudio fica em memória, é enviado por rota autenticada do servidor à Groq e descartado; a aplicação não grava arquivo de áudio no banco, Storage, fila offline ou logs. Requer internet. A tela informa o processamento externo antes da ação.
- O texto entra na descrição, editável, e passa pela revisão normal antes de salvar. Gravar/sugerir nunca salva uma ocorrência automaticamente.
- Melhorar escrita usa apenas o relato fornecido, sem acrescentar identificação do aluno/turma ou outros registros. A sugestão deve corrigir ortografia, pontuação e clareza sem criar fatos; a pessoa pode editar, aceitar ou manter o original. Não há garantia automática de preservação factual: revisão humana é obrigatória.
- Chave só no servidor e habilitação pela direção; chamadas/cota limitadas e sem fallback para serviço pago. Enquanto não houver avaliação específica de tratamento/transferência, o provedor externo fica bloqueado em APP_ENV=production. O portão de dados reais continua válido, incluindo contrato e transferência internacional.
- Sem microfone/suporte/permissão, orientar a digitar e manter o texto existente. Sem conexão ou sem chave/habilitação, o registro manual continua funcionando. Serviço gratuito pode limitar/suspender requisições; não é garantia de gratuidade ilimitada.

## 12. Glossário (pt-BR ↔ código)

| Português | Código |
|---|---|
| Ocorrência | `occurrence` |
| Atestado | `medical_certificate` |
| Turma | `school_class` |
| Matrícula (do aluno) | `registration_number` |
| Coordenação / Direção / Secretaria / Professor | `coordination` / `direction` / `secretary` / `teacher` |
| Acompanhamento / retorno | `follow-up` / `follow_up_due_date` |
| Relatório/Ata de ocorrência | `occurrence_report` |
| Declaração | `issued_document` |
| Responsável | `guardian` |
| SIGE | sistema da Seduc-GO (externo; não integramos no MVP) |

## 13. Qualidade e "pronto" (vale para todo bloco)

- `pnpm check` verde; `pnpm e2e` verde quando o bloco pedir.
- Critérios de aceite e testes obrigatórios do bloco cumpridos, um por um.
- Sem violações sérias do `axe` nas telas novas.
- Nenhum dado pessoal em logs; nenhum segredo no repositório.
- Testes de integração rodam em **PostgreSQL local** (Docker/CI), nunca no Supabase.
- `docs/PROGRESS.md` atualizado (feito, como foi feito, decisões, dívidas, próximo passo).
- Cobertura é meio, não fim: priorize testes de **regras de negócio e permissões**.

Pirâmide de testes: muitos unitários, integração com **PostgreSQL real** (API + banco), poucos e2e dos fluxos críticos.

## 14. Hospedagem: Supabase + Render

**Decisão:** Render hospeda a aplicação (API + front) e o Supabase fornece o PostgreSQL e o armazenamento de arquivos. Gratuitos para desenvolver e demonstrar. Limites conferidos nas páginas oficiais em dez/2026 (**confirme de novo antes de decidir**, pois mudam):

| | Gratuito | O que isso causa no projeto |
|---|---|---|
| **Render** (Web Service) | "Dorme" após 15 min sem tráfego e leva cerca de 1 min para acordar | Tela "O sistema está acordando" (princípio 15); primeiro acesso do dia é lento |
| Render | 750 h gratuitas por mês por workspace | Um serviço só cabe; **não** usar "pings" para mantê-lo acordado (consomem quase todas as horas) |
| Render | **Disco efêmero** (arquivos somem a cada reinício/deploy) | Uploads **só** no Supabase Storage nos ambientes publicados |
| Render | Regiões: Oregon, Ohio, Virginia, Frankfurt, Singapore (**sem Brasil**) | Para dados reais, ver portão (seção 9). Para latência, preferir Virginia/Ohio (a confirmar) |
| **Supabase** | Projeto **pausa após 1 semana sem atividade** (retoma manualmente, ~10–30 s) | Antes de demonstrações, retomar o projeto; documentar em `docs/deploy.md` |
| Supabase | **Sem backups automáticos** | **Somente dados fictícios** no plano gratuito |
| Supabase | 500 MB de banco, 1 GB de arquivos, upload até 50 MB, 2 projetos ativos | Sobra para dados fictícios; atenção a fotos (compressão) |
| Plano pago (referência) | Supabase Pro (cerca de US$ 25/mês: backups diários por 7 dias, sem pausa) e Render pago (cerca de US$ 7/mês: sem "dormir") | Necessários antes de dados reais (portão) |

**Regras de arquitetura para esse ambiente**
1. **Um serviço só** no Render servindo front e API na mesma origem (seção 6). Dois serviços separados virariam origens diferentes e complicariam o cookie de sessão.
2. **Autenticação própria**; o Supabase é só banco e storage. Nada de `supabase-js` no navegador.
3. **Conexão com o banco:** usar a string do **pooler em modo sessão** indicada no painel do Supabase (a conexão direta pode exigir IPv6). Evitar o modo *transaction* com o driver, por causa de *prepared statements*. Confirmar no painel ao criar o projeto.
4. **Região do Supabase:** escolher a mais próxima do Brasil disponível (São Paulo, se houver no momento da criação).
5. **Extensões** `pg_trgm` e `unaccent`: criar e garantir que o `search_path` enxerga o schema onde ficam; **testar a busca com erro de digitação no Supabase** no Bloco 5, não só no Docker.
6. **Migrations** aplicadas por comando explícito (`pnpm db:migrate`) com `DATABASE_URL` apontando para o Supabase, a partir da máquina do humano ou do CI. Documentar em `docs/deploy.md`.
7. **Segredos** em variáveis de ambiente do Render (no `render.yaml` com `sync: false`); `.env.example` sem valores reais.
8. **`APP_ENV=demo`** no Render gratuito, identificado no rodapé como ambiente de testes com dados fictícios.

## 15. Pontos em aberto (o humano resolve fora do código)

1. A escola-piloto é **estadual** (usa SIGE) ou municipal/particular? O que a coordenação ainda faz **fora do SIGE** (papel, Word, mensagens, boca a boca)? **Essa resposta decide o recorte.**
2. Qual é o **modelo real do Relatório/Ata** que a escola anexa no SIGE?
3. A internet instável é dor confirmada? (Decide se o Bloco 9 entra.)
4. O que o sistema do seu tio já faz, qual stack usa e se há partes reaproveitáveis como referência.
5. Os professores usarão mais **celular** ou **computador**?
6. A Secretaria de Educação exige algum relatório ou formato de exportação?
7. Lista real de **tipos de ocorrência** e modelos reais dos **documentos**.
8. Regra da faculdade sobre uso de IA no TCC; comitê de ética para os testes com pessoas.
9. Autorização formal para o piloto com dados reais (portão da seção 9).
10. Nome definitivo do projeto.

## 16. Histórico de revisões

- **v1:** versão inicial.
- **v2 (dez/2026):** posicionamento em relação ao SIGE; fatia vertical antecipada (ocorrências + publicação de demonstração nos Blocos 0–5); histórico de turma (matrícula por período); "assumir acompanhamento" e retorno; atestado só com aluno e período (anexo desligado por padrão); duplicidade com mensagem neutra e permissão explícita de retirar o próprio registro; linha de base e roteiro de avaliação (`docs/AVALIACAO.md`); hospedagem Supabase + Render e portão para dados reais; blocos renumerados (0–13).
