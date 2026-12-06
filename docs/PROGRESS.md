# PROGRESS — memória compartilhada entre ferramentas

> Este arquivo é como Codex e agy "lembram" do que foi feito. **Leia antes de começar. Atualize antes de parar.**
> Se o PROGRESS e o código discordarem, confie no código, corrija aqui e anote no diário.
> Versão do plano: **BLUEPRINT v2** (ver histórico de revisões no fim do BLUEPRINT).

---

## 1. Estado atual (sobrescreva a cada sessão)

- **Bloco atual:** 0 — Base do projeto
- **Status:** em andamento na branch `block-00-base`
- **Última tag:** —
- **Último commit:** —
- **Saúde:** `pnpm check`: não rodado | `pnpm e2e`: não rodado
- **Próximo passo:** iniciar o Bloco 0 conforme `docs/BLOCKS.md`
- **Bloqueios / perguntas para o humano:** —

### Em andamento (checkpoints da sessão atual)

> Atualize em cada checkpoint. Se a cota acabar, a outra ferramenta continua daqui.

Plano do bloco:
1. Montar o workspace pnpm, o TypeScript estrito e a verificação com Biome.
2. Implementar o contrato compartilhado, a configuração de ambiente e a rota pública de saúde com testes.
3. Criar a página inicial acessível e testar sua renderização e o acesso à API pelo navegador.
4. Preparar PostgreSQL local isolado para desenvolvimento e testes, comandos e CI.
5. Validar a instalação em um clone limpo, documentar os resultados e encerrar o bloco quando os critérios passarem.

- Pronto: workspace com três pacotes, `/health`, configuração validada e página inicial. Primeira rodada dos testes passou (11 testes).
- Falta: validar os comandos em clone limpo, o PostgreSQL no Docker e o fluxo no navegador.
- Teste falhando (se houver): —
- Primeiro comando para quem continuar: —

---

## 2. Mapa de blocos

| Bloco | Nome | Status | Ferramenta / modelo | Data | Tag |
|---|---|---|---|---|---|
| 0 | Base do projeto | ⬜ | | | |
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
_(preencher no Bloco 0: pré-requisitos, comandos, variáveis de ambiente)_

### Estrutura de pastas
_(preencher no Bloco 0 e atualizar quando mudar)_

### Banco de dados
_(tabelas criadas por bloco, migrations, seeds, restrições importantes, gatilhos, RLS)_

### Autenticação, permissões e auditoria
_(como a sessão funciona, onde fica a matriz, lista de ações auditadas)_

### API
_(lista de endpoints sob `/api`: método, caminho, papéis permitidos, observações)_

### Interface
_(rotas/telas, componentes base, como adicionar texto novo em `pt-BR.ts`)_

### Testes
_(o que cada tipo cobre, como rodar um teste só, fixtures e helpers úteis)_

### Publicação (Supabase + Render)
_(preencher no Bloco 5: URL da demonstração, região escolhida, como migrar, como retomar o projeto pausado, variáveis no Render — **nomes, nunca valores**)_

### Offline, duplicidade e voz
_(preencher nos Blocos 9, 10 e 11; se o Bloco 9 for pulado, escreva por quê)_

### Variáveis de ambiente
_(nome, para quê, valor de exemplo; nunca valores reais)_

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
| | | | |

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

_(nenhuma ainda)_
