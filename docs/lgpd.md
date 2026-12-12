# Tratamento de dados — rascunho para revisão jurídica

Estado em 12/12/2026: implementação técnica para demonstração fictícia. Este documento não autoriza dados reais nem substitui análise jurídica. O controlador, o contato do encarregado, as bases legais e os prazos permanecem a definir pela escola/Secretaria. A análise deve considerar as categorias de dados e os direitos previstos na [LGPD, especialmente arts. 6, 11, 14, 16, 18 e 46](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm). O melhor interesse de crianças e adolescentes deve orientar a avaliação concreta das hipóteses legais, conforme o [Enunciado CD/ANPD nº 1/2023](https://bibliotecadigital.mj.gov.br/bitstream/1/10215/2/Enunciado_ANPD_2023_1.html).

## Inventário e acesso

| Conjunto | Campos/finalidade | Acesso no aplicativo | Guarda |
|---|---|---|---|
| Contas | Nome, e-mail, papel, hash de senha, sessão e bloqueios; acesso ao sistema | Própria conta; gestão pela direção; hash nunca exportado para aluno | Prazo administrativo a definir |
| Alunos e matrículas | Nome, matrícula, nascimento e contatos opcionais; identificação e turma | Professor vê nome/turma; secretaria/coordenação/direção veem cadastro completo | Prazo a definir |
| Ocorrências e notas | Tipo, fato, relato, autoria, acompanhamento; rotina escolar | Professor vê próprias; coordenação/direção veem todas | Prazo a definir; remoção lógica não elimina conteúdo |
| Atestados | Aluno, período, observação curta; justificativa de afastamento | Secretaria/coordenação/direção | Prazo a definir; sem campo de CID/diagnóstico |
| Anexos | Foto/PDF opcional; documento recebido | Mesmo acesso do atestado; download autenticado/auditado | Bucket privado; desligado por padrão; fila durável para remoção |
| Documentos | Retrato da emissão, verificação e revogação | Declarações: secretaria/gestores; Ata: gestores | Prazo a definir; página pública sem identificação do aluno |
| Auditoria | Quem, ação, instante, tipo e id; responsabilização | Direção; inclusão imutável | Prazo próprio a definir; não guarda relato/nota/anexo |
| Métricas | Evento fixo, papel, duração, offline, instante | Inclusão por quem registra; consulta/CSV pela direção | Sem aluno, texto, conta, IP ou vínculo ao registro; prazo científico a definir |
| Cópia offline | Identificação mínima e pendências da conta | Aparelho autorizado; modo compartilhado desliga armazenamento | Removida ao sair; pendência removida após confirmação do servidor |
| Backups e exportações | Cópias de dados/arquivos | Operador designado/direção | Política própria e armazenamento autorizado criptografado; fora do Git |

Render hospeda a API e o front; Supabase fornece PostgreSQL/Storage. A Data API não recebe políticas de acesso às tabelas. A IA opcional da demonstração envia áudio ou relato à Groq por servidor autenticado; não incorpora identificação do aluno por conta própria e não guarda áudio. A integração permanece bloqueada em production. Contratos, regiões e transferências de todos os fornecedores precisam de avaliação humana.

## Pedidos sobre dados

Direção confere solicitante, escopo e obrigação de guarda em canal próprio, sem anexar documentos de identidade ao aplicativo. Corrige cadastro quando cabível. Em **Aluno → Obter cópia dos dados**, baixa JSON/PDF somente desse aluno, incluindo registros removidos logicamente e anexos; o PDF incorpora os arquivos. Entrega por canal seguro e documenta o recebimento fora do log técnico. Exportação não inclui credenciais de funcionários nem dados de outros alunos por associação de tabelas. Relatos livres podem mencionar terceiros: a direção precisa revisar a entrega.

**Anonimizar aluno** exige confirmação explícita e conta da direção. A transação substitui identificação por nome genérico, limpa contatos/matrícula/nascimento, textos de ocorrências/notas/atestados, remove matrículas e desassocia arquivos; documentos são revogados e seus textos/nomes apagados. IDs e eventos de auditoria permanecem para rastreabilidade. Bloqueios no banco impedem reativar a identidade ou reintroduzir conteúdo pelos registros antigos. Isso é remoção técnica de identificação/conteúdo no sistema, não uma conclusão jurídica de anonimização absoluta: datas/IDs e conhecimento externo podem permitir correlação.

A fila `storage_deletions` é gravada antes da chamada externa. Falha/reinício mantém a pendência; a direção pode repetir a remoção. Cada tentativa trata até vinte objetos e para na primeira falha ou após o orçamento de trabalho, evitando somar timeouts de um serviço fora do ar. A remoção já confirmada no banco continua sendo informada como concluída mesmo se a conferência posterior da fila falhar. Não declarar eliminação física concluída enquanto houver pendências. A operação não alcança menções livres em registros de outros alunos sem vínculo por id, PDFs entregues, cópias no aparelho de outra pessoa, logs dos fornecedores nem backups antigos. A direção precisa revisar esses casos, registrar supressões em um controle restrito externo, aplicar novamente após restauração antiga e cumprir o prazo de expurgo dos backups. Nunca usar restauração como função de desfazer uma anonimização.

## Retenção

Sem prazo inventado: configuração inicial `{enabled:false,days:null}`. A direção informa prazo aprovado. A prévia inclui apenas aluno inativo sem ocorrência pendente e sem atividade no prazo: cadastro, matrícula, fato/atualização de ocorrência, notas, período/atualização de atestado e emissão de documento. Corte por dia escolar, estritamente anterior ao limite. Executar agora e a CLI conferem novamente os candidatos; cada lote processa até cem. Não há agendamento oculto. A escola decide a periodicidade e agenda a CLI após aprovação. Auditoria, métricas, contas e backups precisam de políticas próprias; não são apagados pela rotina de alunos.

## Resposta a incidente

1. Acionar imediatamente direção, responsável técnico e encarregado designado; registrar horário de conhecimento em canal restrito.
2. Conter o acesso afetado, revogar sessões/credenciais comprometidas e preservar evidências sem copiar relatos para chats ou logs públicos. Não apagar a auditoria nem restaurar o banco por impulso.
3. Delimitar titulares, dados, sistemas e período; avaliar riscos com o controlador e jurídico, incluindo crianças/adolescentes.
4. O controlador decide e realiza as comunicações cabíveis. Conferir o enquadramento e o prazo na [orientação oficial da ANPD sobre comunicação de incidentes](https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis), que apresenta a regra de três dias úteis e suas ressalvas; não presumir dispensa ou prazo ampliado.
5. Corrigir causa, testar recuperação isolada, aplicar supressões posteriores ao backup e somente reabrir com autorização. Documentar acompanhamento e prevenção.

## Rascunho do aviso público

O texto está em `/privacidade` e em `strings/pt-BR.ts`, identificado como **Rascunho para revisão jurídica**. Antes do piloto, preencher controlador, encarregado/canal, finalidades, bases legais por categoria, compartilhamentos/regiões, prazos, exercício de direitos e data de revisão. Publicar a versão aprovada somente depois da revisão. Não usar o aviso genérico da demonstração como comprovação do portão.
