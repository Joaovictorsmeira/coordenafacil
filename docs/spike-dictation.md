# Avaliação da transcrição de ocorrências — Bloco 11a

Estado histórico: bancada preparada e preservada como ferramenta **opcional**. O humano dispensou o teste por arquivos e pediu gravação direta com API gratuita; a decisão revisada está em [ADR 0001](adr/0001-transcricao.md). O aplicativo segue esse fluxo no formulário, e não depende das vinte gravações abaixo. Nenhuma medição natural ausente foi declarada cumprida. A bancada não registra ocorrências nem se conecta ao banco.

O humano confirmou o Bloco 10 no PC e pediu também melhoria da escrita com IA. O teste abaixo mede reconhecimento de voz. Reescrever com ortografia, pontuação e clareza, preservando os fatos e permitindo recusar a sugestão, precisa de avaliação separada; não é uma capacidade de revisão de redação do Whisper. Nenhum serviço externo para revisão foi habilitado.

## Protocolo 1 — critérios definidos antes de medir

Usar as mesmas vinte frases, o mesmo navegador/backend e os mesmos arquivos para todos os modelos/aparelhos. Não mudar os limites depois de ver resultados para favorecer um modelo; qualquer revisão dos critérios recebe outra versão de protocolo e repete as medições. Estes são limites iniciais de engenharia, ainda sujeitos à validação com a escola.

| Medida | Condição inicial para considerar um candidato |
|---|---|
| Precisão | WER do corpus inteiro ≤ 20%, ponderada pelo número de palavras de referência |
| Fatos essenciais | Nenhum erro de negação, ação ou horário após conferência humana das vinte transcrições |
| Velocidade | Tempo total de transcrição / duração total dos áudios ≤ 1; nenhuma frase espera mais de 20 s |
| Carga fria | ≤ 120 s com Wi-Fi; repetir a carga com arquivos em cache e registrar ambos os resultados |
| Tamanho | Arquivos do modelo informados pelo carregador ≤ 100 MiB; medir também runtime quando possível no painel Rede |
| Aparelho simples | Vinte frases concluídas, página responsiva/cancelável, sem recarga automática da aba, travamento ou falta de memória |
| Memória | Registrar heap JS observado quando disponível e limite da medição; ausência é `null`, nunca zero |
| Conclusão | Os limites precisam ser atendidos nos dois aparelhos; um teste parcial ou automático isolado não aprova um motor |

O relatório mostra bytes dos arquivos reportados pelo carregador, inclusive quando vieram do cache. **Não são bytes efetivamente transferidos na rede**, nem o tamanho completo do aplicativo. A carga inclui importação do motor e preparação do modelo/runtime. WER ignora caixa/pontuação, normaliza Unicode NFC e mantém acentos; números por extenso e algarismos diferentes contam como erro. O denominador é o total de palavras, não a média das taxas individuais. Inserções podem produzir WER maior que 100%.

O heap JavaScript observado não mede toda a memória do Worker, WASM, processo ou GPU e não é um pico global garantido. Anotar RAM do aparelho, navegador/versão, se a aba recarregou e se houve travamento. Se o navegador não expõe memória/cache, deixar indisponível. O aplicativo não dependerá dessa API para funcionar.

## Preparar os áudios fictícios

1. Copie `apps/web/spikes/dictation/references.example.json`. Há vinte frases inventadas, sem nomes ou dados de alunos. Leia as frases com voz natural de professor; dez em ambiente tranquilo e dez com ruído ambiente moderado **sem gravar conversas de outras pessoas**. Não use casos reais nem áudio de alunos. Inclua pausas normais; cada arquivo deve ter entre 1 e 30 segundos e até 10 MiB.
2. Grave com um gravador do aparelho. Prefira WAV, PCM, mono, 16 kHz; MP3/M4A/OGG/WebM também podem ser usados **se o navegador conseguir decodificar**. Se usar outro formato, ajuste `file` no JSON. Nomeie somente `01.wav` até `20.wav` (ou a extensão real). Use o mesmo arquivo nas comparações, sem converter entre modelos. A referência deve corresponder ao que foi realmente falado, incluindo palavras acrescentadas; edite-a antes de medir.
3. Guarde os arquivos em uma pasta privada **fora do repositório**, por exemplo `C:\Users\Jv\Documents\dictation-fixtures`. Não envie áudios ao GitHub. Selecione o JSON e os vinte áudios pelo botão da bancada; não existe upload. A página decodifica e converte em memória para mono/16 kHz. Fechar a aba descarta referências, transcrições e métricas ainda não exportadas. Os arquivos originais do gravador continuam na pasta até você apagá-los.

## Rodar no computador

Na raiz do projeto, com Node/pnpm instalados:

```powershell
pnpm install --frozen-lockfile
pnpm --filter @coordenafacil/web spike:dictation
```

Abra `http://127.0.0.1:5175`. Não precisa Docker, Supabase, login ou variáveis secretas. Selecione Computador, o JSON e os vinte arquivos. Comece por `tiny`; clique **Carregar modelo e comparar**. O modelo só é baixado após esse clique. Use Wi-Fi. Não carregue os três simultaneamente. `small` é uma comparação de qualidade e pode exceder o limite de tamanho; não precisa arriscar o celular se o computador já mostrar que ele é inviável.

Confira referências e transcrições na seção ao final da página; responda sobre erros de negação/ação/horário. Faça isso **antes de iniciar outro modelo**, pois só as últimas transcrições ficam visíveis. Baixe os resultados antes de fechar a aba. O JSON contém IDs numéricos, configuração, tempos e contagens, não os relatos, referências, nomes de arquivos ou áudios. Identifique externamente se o arquivo veio do PC ou celular. Arquivos/modelos ficam somente no cache próprio da bancada, quando suportado.

Use **Apagar modelos de teste deste navegador** antes de uma carga fria. O botão apaga apenas `coordenafacil-dictation-spike-models`, sem tocar nos rascunhos offline do aplicativo. Em seguida repita o teste sem apagar para comparar carga com cache. O número de arquivos antes da carga detecta arquivos presentes, mas não garante que o cache esteja completo. Não compare uma carga fria de um modelo com uma carga em cache de outro. Botão Cancelar encerra o Worker e conserva medições parciais identificadas como incompletas. Carga expira em 180 s; cada transcrição em 60 s. Timeout não é aprovação.

## Rodar no celular simples

Opção para a mesma rede Wi-Fi: encerre o comando anterior e rode:

```powershell
pnpm --filter @coordenafacil/web spike:dictation --host 0.0.0.0
ipconfig
```

No celular, abra `http://IP-LOCAL-DO-PC:5175`, substituindo pelo IPv4 do computador na rede Wi-Fi, e selecione **Celular simples**. Se o Windows pedir acesso, libere somente na rede privada em que está testando. Mantenha os áudios/JSON disponíveis no celular. **Não abra porta no roteador nem publique a bancada no Render.** Encerre o processo ao terminar. A bancada é para uma rede local confiável.

Em HTTP por IP de rede, o navegador pode não oferecer Cache API; a página informa isso e registra indisponível. A transcrição por arquivos continua testável, mas não comprova cache/offline em produção. Para testar cache num Android com depuração USB já configurada, use `adb reverse tcp:5175 tcp:5175` e abra `http://localhost:5175` no aparelho; ou use um ambiente HTTPS de desenvolvimento controlado. Não foi incluído gravador/microfone: os arquivos foram gravados antes, portanto não é necessário liberar microfone nesta página.

Registre RAM aproximada, modelo/idade do aparelho, navegador/versão e rede usada. Mantenha a aba visível; execute uma frase curta antes de esperar pelo corpus completo. Se travar, cancelar ou recarregar, registre como falha e não tente modelos maiores. Anote tempo de decodificação percebido, que não entra no tempo puro de inferência. Não é preciso concluir `small` num aparelho que não consegue carregá-lo: documente a falha/limitação.

## Candidatos e pesquisa

Transformers.js **4.3.2**, `wasm`, um thread, pesos `q8`, idioma `portuguese`, tarefa `transcribe`, amostragem 16 kHz. Revisões do Hub fixadas em `contracts.ts`, verificadas em 11/12/2026:

| Modelo | Revisão | Pesos quantizados encoder + decoder merged (metadados do Hub; não é resultado medido) |
|---|---|---|
| [Whisper tiny](https://huggingface.co/onnx-community/whisper-tiny) | `ff4177021cc41f7db950912b73ea4fdf7d01d8e7` | 40.844.231 bytes |
| [Whisper base](https://huggingface.co/onnx-community/whisper-base) | `27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c` | 76.894.629 bytes |
| [Whisper small](https://huggingface.co/onnx-community/whisper-small) | `36050c46d777d46dc4b5f43f6d90574fc38f8732` | 249.077.005 bytes |

Os tamanhos acima excluem tokenizer, configurações, runtime e possíveis arquivos adicionais. O carregador e o painel Rede determinam os arquivos realmente usados pela versão instalada. Não escolher modelo usando somente essa tabela.

Foi encontrado [whisper-tiny-por-16384](https://huggingface.co/alphaedge-ai/whisper-tiny-por-16384), cuja documentação declara vocabulário reduzido para português, mas o inventário verificado não oferece ONNX pronto. Conversão/validação adicionaria outra variável; por isso não foi incluído como candidato executável nesta rodada. A presença de português no nome não prova precisão para a escola. [Moonshine tiny](https://huggingface.co/moonshine-ai/moonshine-tiny) não foi escolhido como substituto sem comprovação de suporte português na mesma configuração. Não foram baixados modelos `.en`, específicos de inglês.

Referências técnicas: [pipelines](https://huggingface.co/docs/transformers.js/api/pipelines), [configuração/cache](https://huggingface.co/docs/transformers.js/api/env), [releases](https://github.com/huggingface/transformers.js/releases). O Worker bloqueia fetch com corpo, método diferente de GET, query ou host fora dos downloads permitidos. Dados de áudio são transferidos em memória para o Worker, não para rede. Downloads acessam Hugging Face/CDN e expõem metadados normais de conexão, sem relato ou gravação. O ditado Web Speech não foi incluído, para manter a comparação inteiramente local após os downloads e evitar envio de voz por outro motor.

## Verificação e entrega dos resultados

```powershell
pnpm check
pnpm e2e:dictation
```

Os testes automatizados usam áudio sintético e motor falso para validar decodificação, métricas, cancelamento, exportação mínima e bloqueio de upload. **Não medem precisão real nem escolhem o modelo.** O build normal continua sendo o aplicativo, sem esta página, Worker ou modelos.

Checklist humano:

- [ ] Mesmo corpus com vinte gravações naturais fictícias e referências conferidas.
- [ ] PC comum: cargas frias/cache e relatório por candidato viável; transcrições conferidas.
- [ ] Celular simples: repetir, registrar falhas/limitações e conferir responsividade/cancelamento.
- [ ] Anotar erros críticos, inclusive quando WER total for baixo, e possíveis alucinações em silêncio/ruído.
- [ ] Enviar os JSONs mínimos de resultados e observações sobre os aparelhos; não precisa enviar os áudios.

**Ponto de parada obrigatório do Bloco 11a:** aguardar estes resultados antes de criar `docs/adr/0001-transcricao.md` com uma decisão. Não registrar resultados inventados, não substituir teste de celular por benchmark de PC e não habilitar `dictation_enabled` nesta etapa. A decisão pode ser manter somente teclado se nenhum candidato cumprir os limites.
