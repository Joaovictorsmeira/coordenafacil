# Revisão de interface do CoordenaFácil

Revisão pós-plano solicitada pelo humano: veja [rotina escolar e revisão visual](visual-review.md). Cabeçalho, faixa de ajuda/conexão, conteúdo e rodapé passam a regiões separadas. Apenas Início/Avisos ficam fixos durante a rolagem. O banner é substituído por identificação discreta de teste. Cadastros ganham navegação com botões e página atual; listas do painel ganham ações explícitas. Resumo/acompanhamento/histórico do caso são páginas distintas, com explicação do retorno. Avisos internos e estatísticas agregadas recebem telas próprias. A dica repetida de primeira visita foi retirada. Verificação completa: 467 testes no check, 66 e2e; após ajuste final de palavras/espaço móvel, dezenove cenários adicionais passaram. Capturas finais inspecionadas a 390 px/200%, calendário sem corte, sem rolagem horizontal, teclado/axe aprovados. Nenhuma afirmação de desempenho com usuários foi inferida dos testes automatizados.

Bloco 13: Administração exclusiva da direção reúne auditoria paginada, métricas e retenção. Exportação/anonimização ficam recolhidas no cadastro do aluno. A ação irreversível exige janela com texto claro, conteúdo rolável acessível por teclado, botões sempre visíveis a 390 px/200% e bloqueio de cancelamento durante execução. Axe detectou a região rolável sem foco; o conteúdo passou a aceitar foco, sem remover verificações. Confirmação final fotografada no viewport e revisada; botões verificados por geometria. Ajuda é disclosure com passos curtos e dica da primeira visita da aba, sem modal obrigatório. Aviso de privacidade é link público e rascunho explícito. Sete e2e direcionados passaram com downloads, direitos do aluno, auditoria, prazo de guarda, telemetria e ajuda/privacidade nos quatro papéis. Publicação e teste em aparelho físico permanecem humanos.

Revisão do Bloco 12: painel exclusivo de coordenação/direção com números grandes em dois grupos, sem gráficos. Cada cartão abre uma lista de vinte itens por página; os limites ficam recolhidos para a direção. O início preserva cinco cartões principais e os atalhos secundários de acompanhamento/retornos. Histórico mistura ocorrências e atestados, sem repetir o nome do aluno/link para o próprio histórico em cada linha. Cinco novos cenários verificam teclado, contadores/listas, persistência de limites, SIGE condicional, abertura dos detalhes e acesso negado. Axe sem violações sérias/críticas nas telas verificadas. Capturas desktop e 390 px com texto a 200% revisadas: sem rolagem horizontal e sem quebra desnecessária da palavra acompanhamento nos cartões. Teste em aparelho físico/publicação permanece humano.

Use esta lista ao criar ou alterar uma tela. Os princípios vêm do BLUEPRINT, seção 4. A revisão do Bloco 3 cobre login, troca de senha, início, acesso negado, página não encontrada e recuperação da conexão.

A revisão concluída do Bloco 4 inclui o assistente de três passos, busca com resultados mínimos, confirmação de registro, listas, detalhe e linha do tempo, correção, histórico e meus retornos. Os 14 testes de navegador verificam essas telas com axe, o fluxo completo e a contagem de telas e interações do professor. A busca foi verificada com acentos, erro de digitação, falha de conexão e cancelamento ao editar o nome. A exclusão lógica pede confirmação com o verbo “Sim, excluir”.

A revisão de seleção solicitada pelo humano adiciona sugestões durante a digitação, com 300 ms de espera, e oculta a busca, os recentes e a lista da turma depois da escolha. Um cenário adicional verifica que a identidade aparece uma vez, o foco acompanha a seleção e “Trocar aluno” devolve o foco ao campo de nome. O fluxo principal mantém três telas e oito interações.

1. [x] Cada formulário tem uma ação principal. Entrar e salvar a nova senha usam o botão verde.
2. [x] O registro de ocorrência usa três passos identificados pelo Stepper, com revisão antes de salvar. A confirmação oferece registrar outra ou voltar ao início.
3. [x] A fonte base é 18 px. A− e A+ variam entre 100% e 200%, com preferência local. O início e os formulários foram verificados em 360 px com 200% de letra.
4. [x] Botões e links de ação têm altura mínima de 3 rem, equivalente a 54 px na configuração inicial. Os rótulos de campos e da opção de mostrar a senha também são acionáveis.
5. [x] Botões têm texto. Os nomes acessíveis dos controles A− e A+ incluem o texto visível e a explicação da ação.
6. [x] As combinações de texto têm contraste superior a 4,5 para 1. Erros e disponibilidade incluem mensagens escritas.
7. [x] A interface usa português cotidiano. Os textos ficam em apps/web/src/strings/pt-BR.ts.
8. [x] Erros de validação, conexão e acesso informam uma ação possível. Códigos técnicos da API passam pelo dicionário de mensagens.
9. [x] UndoToast e ConfirmDialog estão disponíveis para operações futuras. O diálogo recebe um verbo específico de confirmação e permite voltar pelo teclado.
10. [x] O cabeçalho mantém Início visível. Dentro da sessão, mostra o nome e Sair. A recuperação de conexão e o tratamento de erro também têm acesso ao início.
11. [x] O início exibe de dois a cinco cartões conforme o papel. As funções dos próximos blocos aparecem desabilitadas e identificadas como “Em breve”.
12. [x] A navegação permanece visível. O layout foi verificado sem rolagem horizontal em 360 px, inclusive com a letra em 200%.
13. [x] Há aviso antes da expiração e opção de continuar. A entrada após expiração acontece em um diálogo, mantendo o formulário montado para a mesma conta.
14. [x] As telas usam rótulos, foco visível, elementos nativos e navegação por teclado. Os testes axe exigem zero violações sérias ou críticas.
15. [x] A abertura consulta health com limite de cinco segundos e tenta novamente em caso de falha. A tela de recuperação apresenta a mensagem “O sistema está acordando” e um botão para tentar de novo.

## Tokens e contraste

A fonte Atkinson Hyperlegible Next acompanha o build. Os tokens de cor, espaçamento e raio estão em apps/web/src/style.css. As razões abaixo foram calculadas pela luminância relativa WCAG.

| Uso | Texto | Fundo | Contraste |
|---|---|---|---|
| Botão principal e cabeçalho | #ffffff | #16493b | 10,24 para 1 |
| Texto principal | #173c31 | #f7f8f3 | 11,39 para 1 |
| Texto auxiliar | #435b51 | #ffffff | 7,36 para 1 |
| Faixa de demonstração | #362a09 | #ffe8a8 | 11,64 para 1 |
| Mensagem de erro | #79191d | #fff0ee | 9,62 para 1 |

## Verificação automatizada

- pnpm check executa os testes de componentes e a análise de JSX que detecta textos e rótulos fixos.
- pnpm e2e usa banco local descartável, o servidor compilado e Chromium. Verifica entrada, troca obrigatória de senha, saída, acesso negado, teclado, axe, servidor lento ou indisponível, tamanho dos botões, preferência de letra e preservação do formulário na nova entrada.
- O teste de PWA verifica que o manifesto e o service worker são servidos e que Cache Storage contém o casco, com as respostas da API e health atendidas pela rede.

## Estado guardado no aparelho

Somente a preferência do tamanho de letra é persistida pela interface atual. Dados da sessão, token CSRF e campos preenchidos ficam em memória. Sair ou recarregar a página descarta esses campos. A preservação após expiração vale durante a nova entrada na mesma conta, sem recarregar a página. Uma entrada com outra conta remonta as páginas.

A avaliação exploratória com usuários e o teste em celular físico seguem o roteiro de docs/AVALIACAO.md.

## Alunos e turmas

O início habilita Alunos e turmas para secretaria, coordenação e direção. A navegação deixa visíveis Alunos, Turmas e Importar planilha. Cadastro básico pede nome e turma; matrícula e contatos podem ser acrescentados, e os campos menos usados ficam em Outras informações. Os dados completos são protegidos no servidor e o professor recebe somente a busca mínima já existente.

A revisão da lista limita a dez alunos por página e mostra total e navegação acima/abaixo dos resultados. Nome, turma atual e situação podem ser combinados para procurar no cadastro inteiro. Editar aluno está visível em cada item e abre o formulário. Voltar à lista preserva os filtros na memória; sair/trocar de conta limpa o estado. Ao mudar de página, o foco vai para Alunos encontrados; ao digitar nos filtros, continua no campo. A lista não devolve contatos ou nascimento, que permanecem no detalhe protegido.

A importação usa três passos com revisão e erros por linha antes de confirmar. As linhas são apresentadas como cartões, sem tabela larga, para funcionar em celular e com letra a 200%. Os formulários mantêm rótulos explícitos e botões com texto. A confirmação de inativação explica que o histórico será preservado; a exclusão de uma turma usada é recusada. Os testes de navegador cobrem o fluxo e executam axe; o comportamento em celular físico continua pendente da avaliação humana.

A entrada manual da ocorrência fica como alternativa para coordenação e direção dentro do primeiro passo. Nome e turma são os únicos campos. A revisão informa que o cadastro será criado ao salvar; o fluxo continua em três passos. Uma correspondência exata de nome/turma apresenta o cadastro existente e só libera uma nova identidade após marcar que é outra pessoa com o mesmo nome. O foco entra no campo de nome ao abrir a alternativa e volta para o aluno selecionado ao confirmar. Os testes verificam cadastro atômico, repetição após perda da resposta, uso de identidade existente e ausência da opção para o professor.

## Documentos

Matrícula e comparecimento usam três passos: modelo, dados e prévia. A Ata pode começar no atalho da ocorrência, já no segundo passo. Sugestões de alunos reutilizam a busca existente. Após emitir, Baixar PDF é a ação principal; um download que falha pode ser repetido pela lista. O teste perde a resposta de uma emissão efetiva e confirma o reenvio sem duplicação.

A lista usa vinte documentos por página e só mostra os modelos permitidos. Revogação pede confirmação e explica que não pode ser desfeita. Modelos ajustáveis ficam recolhidos nas configurações da direção. A verificação pública dispensa login e tem somente escola, tipo, data e situação. Axe aprovado nas telas de escolha, prévia, lista, configurações e verificação; prévia a 390 px/200% sem rolagem horizontal. PDF A4 com fonte embutida e QR inspecionado visualmente; teste em celular físico permanece humano.

## Atestados

O núcleo tem Aluno, Datas e Salvar, com nome/turma selecionados uma vez. Hoje e os atalhos de um, dois ou três dias usam datas inclusivas; calendário continua disponível. A observação fica limitada a duzentos caracteres e orienta a não escrever diagnóstico ou CID. O início mantém cinco cartões principais para gestores; Meus retornos continua acessível como link secundário.

Anexo é desligado por padrão: a etapa de foto não é exibida. Com a opção da direção ligada, aparece uma etapa opcional com aviso de saúde, câmera/seletor de arquivo, prévia, girar e remover. O JPEG da prévia é criado em memória com canvas, sem persistir dados no aparelho. A falha inicial de CSP foi reproduzida no e2e por imagem com dimensões naturais iguais a zero; o servidor passou a permitir blob somente em img-src, preservando as demais diretivas. O e2e exige imagem carregada e giro correto.

Listas usam dez registros por página, filtros por aluno/turma atual/período e pedidos cancelados quando o filtro muda. Download tem nome genérico, exige sessão e não é guardado no Cache Storage. A exclusão pede confirmação. O fluxo com câmera física e a decisão de guardar documentos de saúde continuam na avaliação humana, usando apenas dados fictícios durante a demonstração.

Revisão de usabilidade dos atestados: Outro período fica junto aos atalhos de um, dois e três dias, seleciona o modo manual e leva o foco ao primeiro dia. Os calendários permanecem visíveis, aceitam períodos maiores que três dias e preservam os valores ao voltar da revisão. Quando anexos estão desligados, a tela explica isso e aponta Atestados → Uso de anexos para a direção; o passo de foto continua ausente.
