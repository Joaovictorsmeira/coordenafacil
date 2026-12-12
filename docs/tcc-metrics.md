# Métricas do TCC

O evento `occurrence.completed` mede milissegundos entre montar a tela de cadastro e confirmar o salvamento online ou guardar na fila. Inclui leitura, escrita/voz, revisão, espera de rede e pausas na aba; não é tempo de CPU nem somente de digitação. Reiniciar o cadastro começa outra medição. A duração é monotônica, inteira e limitada a 24 horas. O papel vem da sessão, não do cliente.

`usage_metrics`: UUID técnico independente, evento fixo, papel, duração, offline e instante de recebimento. Não guarda id de aluno/ocorrência/conta, IP, texto, turma ou áudio. O endpoint rejeita campos adicionais. A direção pode ver contagens/médias por papel e modo, e baixar CSV com evento, papel, duração, offline e data — sem UUID técnico. As células não aceitam texto livre nem fórmulas.

A medição é opcional para o fluxo: falhar ao enviar não muda a confirmação do registro. Uma medição offline fica somente na memória da tela e tenta enviar quando a rede volta; fechar/recarregar/sair antes disso a perde. Não há segunda fila persistente. Resposta perdida pode causar perda ou repetição de amostra ao tentar novamente após reconexão; não usar este total como contagem oficial de ocorrências ou prova de sincronização. Registros recusados/abandonados não entram. Usar os resultados como amostra observada, declarar cobertura e viés de ausência, especialmente offline. Não identificar participantes cruzando instantes com a auditoria.

## Cálculos

- Tempo em segundos = duration_ms / 1000.
- Média = soma(duration_ms) / quantidade / 1000; informar também mediana, mínimo–máximo e número de amostras na análise do CSV. Não calcular média de médias sem ponderar pelos tamanhos dos grupos.
- Separar papéis e registros guardados offline. A data é de recebimento no servidor; não reconstrói a data da tarefa offline.
- Comparação com processo atual: usar os mesmos casos e regras de início/fim, declarar pausas, rede, dispositivo e ajuda recebida. Nunca apresentar diferença como causal ou estatisticamente comprovada com a pequena amostra exploratória.
- Papel potencialmente evitado = registros digitais elegíveis × folhas usadas no processo anterior − folhas efetivamente impressas no sistema. Cada fator depende de observação/contagem da escola. Ata obrigatória impressa, reimpressões e duplicidade de preenchimento no SIGE entram nos ajustes. Não presumir uma folha por ocorrência nem converter medições em economia comprovada.

## Relação com a avaliação observacional

[AVALIACAO.md](AVALIACAO.md) mede T1 registrar, T2 encontrar e T3 dar seguimento, com cronômetro, ajuda, erros, dúvidas e SUS em casos fictícios. A telemetria cobre somente conclusão de T1 e não vê ajuda/entendimento/erro no aluno escolhido. Não há vínculo com P1/P2 ou texto livre. O observador mantém a planilha de pesquisa autorizada separada, usando a linha de base do processo atual. Nenhuma medição sintética dos testes automatizados é resultado de participantes; o banco de teste é descartado e nunca deve ser misturado à coleta.
