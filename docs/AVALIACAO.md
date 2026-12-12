# AVALIAÇÃO — linha de base e roteiro de usabilidade

> Documento **para o humano** (e para o orientador). A CLI só o consulta para alinhar os dados fictícios do seed (Bloco 4) e as métricas (Bloco 13).
> Objetivo: poder afirmar, com honestidade e dentro dos limites da amostra, se o CoordenaFácil melhora o registro e o acompanhamento de ocorrências em relação ao **processo atual da escola**.

## 1. Antes de qualquer teste

- [ ] Conversar com o **orientador** sobre este roteiro.
- [ ] Verificar se a faculdade exige **comitê de ética** para testes com pessoas.
- [ ] Autorização da direção da escola para conduzir as observações.
- [ ] **Termo de consentimento** simples (participação voluntária, pode parar a qualquer momento, sem identificação pessoal nos resultados).
- [ ] Participantes identificados só como P1, P2, P3... Nunca usar **dados reais de alunos** nas tarefas: só os casos fictícios abaixo.

## 2. Linha de base (processo atual) — fazer agora

Sem ela não existe "melhorou". Antes de o sistema ficar pronto:

1. **Mapear o processo atual**, passo a passo, conversando com a coordenação: onde nasce o registro (caderno, folha, mensagem, Word), onde é guardado, quem mais precisa saber, o que é lançado no SIGE (se a escola for estadual), e o que é preciso **digitar duas vezes**.
2. Anotar **dores concretas**: registros perdidos, letra ilegível, dificuldade de achar o histórico de um aluno, esquecimento de retorno.
3. **Cronometrar as três tarefas** abaixo no processo atual, usando os casos fictícios descritos em papel.

## 3. As três tarefas

| Tarefa | Quem | O que a pessoa faz |
|---|---|---|
| **T1 — Registrar** | Professor | Registrar uma ocorrência de um caso fictício |
| **T2 — Encontrar** | Coordenação | Encontrar o histórico de ocorrências de um aluno fictício e dizer o que já aconteceu com ele |
| **T3 — Dar seguimento** | Coordenação | Assumir um caso, anotar o que foi feito, definir quando voltar a olhar e, depois, marcar como resolvido |

## 4. Casos fictícios (modelo)

Cinco cenários, escritos em papel e **iguais** no processo atual e no sistema (os nomes dos alunos são os do seed fictício):

1. **Atraso repetido** — aluno chega atrasado pela terceira vez na semana.
2. **Conflito entre alunos** — discussão no intervalo, dois alunos envolvidos.
3. **Mal-estar** — aluno passa mal na aula e é encaminhado à coordenação.
4. **Registro positivo** — aluno ajudou um colega e merece registro.
5. **Caso grave** — situação que exige Relatório/Ata formal e retorno em alguns dias.

(Ajuste os cenários ao que a escola considera comum. O seed do Bloco 4 deve conter alunos correspondentes.)

## 5. O que medir em cada tarefa

| Medida | Como |
|---|---|
| Tempo para concluir | cronômetro, do "pode começar" até a pessoa dizer que terminou |
| Concluiu **sem ajuda**? | sim/não; anotar cada vez que o observador interveio |
| Erros | toques errados, voltar atrás, mensagem de erro, registro no aluno errado |
| Pontos de dúvida | onde hesitou ou perguntou "e agora?" |
| Observações livres | frases ditas em voz alta |

Depois do uso do sistema, aplicar o **SUS** (10 afirmações, escala 1–5) e 3 perguntas abertas: *o que foi mais fácil? o que foi mais difícil? o que mudaria?*

**Planilha de registro** (uma linha por participante × tarefa × método):

```
participante | perfil | método (atual/sistema) | tarefa | caso | tempo_s | sem_ajuda | erros | dúvidas | observações
```

## 6. Amostra e análise

- Cerca de **5 participantes** (de preferência 5 professores para T1 e as pessoas da coordenação para T2/T3). É uma avaliação **exploratória**.
- **Alternar a ordem** (parte começa pelo processo atual, parte pelo sistema) para reduzir efeito de aprendizado.
- Análise **descritiva**: mediana e mínimo–máximo de tempo, proporção que concluiu sem ajuda, lista de problemas por frequência. **Sem** afirmar significância estatística.
- **SUS:** calcular a pontuação de cada pessoa e a média; tratar **68 como referência histórica**, não como prova. Apresentar junto com as limitações.
- **Limitações a declarar no TCC:** amostra pequena, uma única escola, casos fictícios, ambiente de demonstração, participantes voluntários.

## 7. Quando aplicar

| Momento | O que fazer |
|---|---|
| **Agora** | Linha de base do processo atual (seção 2) |
| **Depois do Bloco 5** | 1ª rodada com o sistema publicado (T1, T2, T3 + SUS) |
| **Depois da Fase 2 (opcional)** | 2ª rodada, para ver o efeito de offline, duplicidade, voz e painel |

## 8. Métricas automáticas × observação

O Bloco 13 mede **tempo de tarefa no sistema** com dados mínimos (sem id de aluno, ocorrência, conta ou texto). Papel/instante ainda exigem avaliação de privacidade, especialmente em grupos pequenos; não são prova de anonimização jurídica. Isso **complementa**, mas não substitui, a observação presencial: o cronômetro automático não vê hesitação, ajuda do observador nem erro de compreensão. Recarga/saída offline pode perder amostras; resposta perdida/reconexão pode repetir medição. Os limites e cálculos estão em [tcc-metrics.md](tcc-metrics.md). Os dados sintéticos dos testes automatizados não são resultados de participantes.
