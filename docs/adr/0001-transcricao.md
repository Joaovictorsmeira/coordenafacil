# ADR 0001 — Voz e escrita por API na demonstração

Data: 2026-12-11. Estado: decisão de implementação autorizada pelo humano para dados fictícios; não aprova uso com dados reais.

O humano rejeitou o fluxo de gravar arquivos e importá-los na bancada do 11a: pediu gravação direta no sistema e, em seguida, uma API gratuita. Essa instrução substitui a parada para vinte arquivos. Não houve avaliação de precisão natural nem medição em celular simples; não declarar esses critérios antigos cumpridos. A bancada local continua disponível como ferramenta opcional.

## Decisão

Usar a faixa gratuita da Groq para a demonstração: `whisper-large-v3-turbo` em português para ditado e `openai/gpt-oss-20b` para sugestão de escrita. A consulta à documentação de modelos/limites foi feita nesta data. O provedor é interface de servidor, usa fetch nativo e chave `GROQ_API_KEY`, sem SDK novo nem chave no navegador. A conta deve permanecer no plano Free. Não há fallback pago ou retentativa automática; cota/indisponibilidade preservam o relato e permitem digitar/salvar.

A gravação começa por ação explícita no passo 2. MediaRecorder captura somente áudio do microfone em memória; ao parar, os tracks são encerrados, o áudio é convertido localmente para WAV PCM mono/16 kHz (1–60 s) e enviado por POST autenticado/CSRF ao servidor, que o encaminha à Groq. A aplicação não guarda áudio no banco, Storage, fila, cache da PWA, disco ou logs. Os buffers transitórios são descartados após uso. A Groq recebe o áudio/texto e metadados normais da conexão do servidor; sua política se aplica. A interface informa o processamento externo antes da ação.

Ditado acrescenta texto à descrição sem substituir o que já foi digitado; a descrição continua editável e a ocorrência só é salva pela ação normal final. Melhorar escrita envia exclusivamente o relato fornecido, sem consultar aluno, turma ou outros casos. O prompt pede correção de ortografia/pontuação/clareza, preservando ações, números, negações e incertezas. Isso não garante preservação factual: a pessoa revisa uma sugestão editável e pode aceitar ou manter o original. Uma alteração do original enquanto a IA responde impede aplicar a sugestão antiga.

`dictation_enabled` habilita o conjunto voz/escrita pela direção, padrão desligado. São necessários chave e ambiente demo/development. Em production, o serviço externo fica indisponível até decisão própria de tratamento/transferência para dados reais. A chave por si só não libera esse ambiente. O portão do BLUEPRINT §9 permanece obrigatório.

## Limites e auditoria

Cada endpoint admite dez chamadas por minuto por conta. Há teto de cem tentativas por dia UTC para toda a instância, reservado em transação por advisory lock e contagem no audit_log; persiste entre reinícios/instâncias. Auditoria registra ator, ação e entidade sem conteúdo/arquivo. Falha da auditoria impede encaminhar dados. Limites não são promessa de disponibilidade/cota do provedor, que também pode retornar 429. Não ativar cobrança para contornar a cota.

Áudio: JSON até cerca de 2,56 MB base64, validado como WAV fixo, sem nome pessoal/metadados; PCM até sessenta segundos e ~1,92 MB. Texto: até 5.000 caracteres; saída validada, sem retorno de erro bruto do provedor. Timeout de 45 s para transcrição e 25 s para escrita, com cancelamento; nenhum envio automático da fila offline. Cancelar, trocar de passo, perder sessão ou ocultar a página interrompe captura/solicitação; não restaura nem reenfileira uma gravação.

## Alternativas

- Whisper local tiny/base/small: reduz envio externo, mas exige download/processamento no aparelho e a avaliação por arquivos foi rejeitada pelo humano. Permanece na bancada, não no build do aplicativo.
- Web Speech API: integração simples, mas disponibilidade e processamento externo dependem do navegador; não foi adotada como motor principal.
- Gemini Free: também tem faixa gratuita, mas sua tabela informa uso dos dados da faixa gratuita para melhorar produtos. Não foi escolhido nesta rodada.
- APIs pagas: não adotadas. A decisão pode ser revista após testes de uso e análise para dados reais.

## Evidência e pendências

Testes automatizados usam apenas dados fictícios, microfone simulado e resposta HTTP falsa do provedor; não consomem chave ou cota real. Não equivalem à validação da Groq real nem à qualidade com a voz do usuário. Teste publicado depende de conta/chave gratuita configurada pelo humano; nenhuma conta foi criada e nenhum segredo foi solicitado no chat. Validar naturalmente o ditado e a sugestão na própria tela, sem importar arquivos ou preencher benchmark.

Referências: [modelos](https://console.groq.com/docs/models), [limites](https://console.groq.com/docs/rate-limits), [voz](https://console.groq.com/docs/speech-to-text), [dados](https://console.groq.com/docs/your-data), [preços Gemini](https://ai.google.dev/gemini-api/docs/pricing). A documentação da Groq informa que inferência não é retida por padrão, com exceções de confiabilidade/abuso e controles de dados; isso não foi tratado como garantia absoluta de retenção zero nem como substituto de contrato/análise para dados reais.
