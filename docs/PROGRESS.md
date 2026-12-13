# PROGRESS — memória compartilhada entre ferramentas

> Este arquivo é como Codex e agy "lembram" do que foi feito. **Leia antes de começar. Atualize antes de parar.**
> Se o PROGRESS e o código discordarem, confie no código, corrija aqui e anote no diário.
> Versão do plano: **BLUEPRINT v2** (ver histórico de revisões no fim do BLUEPRINT).

---

## 1. Estado atual (sobrescreva a cada sessão)

- **Último bloco concluído:** 13 — implementação técnica de direitos do titular, operação, métricas, ajuda e preparação do piloto.
- **Bloco atual:** nenhum em execução; revisão visual pós-plano concluída e Bloco 13 preservado. Publicação manual no Render pendente do humano.
- **Última tag:** `ux-school-workflows-done` (todas as tags dos blocos 0–13 preservadas).
- **Último checkpoint de implementação:** `f097341` (a9fd54e implementa revisão/avisos/estatísticas; aa43b43 organiza navegação/compatibilidade; f097341 finaliza rótulos, calendários e validação visual).
- **Saúde:** pnpm check aprovado com 467 testes (API 395, web 68, shared 4), tipos/lint/build. pnpm e2e completo 66/66 em 6,8 min, mantendo os 62 anteriores; audit sem vulnerabilidades. Ajustes finais de texto/espaço móvel tiveram tipos/build e dezenove cenários adicionais aprovados em 2,3 min. Capturas desktop/390 px/200%, calendário inteiro, teclado/axe e PDF A4 de uma página revisados. Testes exclusivamente em banco/provedores locais fictícios; atualização explícita de 120 nomes intactos do seed aplicada separadamente à demonstração Supabase.
- **Próximo passo:** Render → Manual Deploy → Deploy latest commit da main; salvar formulários e usar Atualizar aplicativo na PWA. Conferir início/rodapé, painel → abrir ocorrência → cuidar do caso, avisos/estatísticas e documento novo. Esta revisão não adiciona migration, variável, chave ou bucket; nomes antigos do seed já corrigidos. A confirmação de migrations anteriores, incluindo 0006 do Bloco 13 se ainda pendente, e o portão real em docs/portao-dados-reais.md continuam humanos. Nenhum piloto real liberado ou novo bloco inventado. Logs TEMP/coordenafacil-ux-check-final.log, ux-e2e-final.log, ux-last-browser.log, ux-audit.log e ux-demo-refresh.log.
- **Ambiente local:** Docker Desktop 4.101.0 com Docker Engine 29.10.1. O PostgreSQL 17 aceita conexões independentes nos bancos de desenvolvimento e de teste.

### Em andamento (checkpoints da sessão atual)

> Atualize em cada checkpoint. Se a cota acabar, a outra ferramenta continua daqui.

Fechamento da revisão visual — Codex / GPT-6
- Implementação e validação concluídas em a9fd54e, aa43b43 e f097341. Check 467, e2e 66/66, audit sem vulnerabilidades e dezenove cenários adicionais após o polimento móvel aprovados. Inspeção final confirmou calendário/ações inteiros, quebra de texto, rodapé separado e PDF de aparência escolar.
- Correção explícita da base de demonstração atualizou 120 nomes originais, sem recriar alunos ou mudar vínculos/documentos. APP_ENV, chaves, Storage e portão real preservados. Fechamento com merge sem fast-forward, tag ux-school-workflows-done e envio pela autorização persistente; publicação no painel Render permanece manual. Parar ao fim desta revisão.

Revisão visual e rotina escolar solicitada pelo humano — Codex / GPT-6
1. Separar cabeçalho, ajuda, estado da conexão, conteúdo e rodapé; preservar o cadastro de ocorrência aprovado.
2. Revisar todas as telas, espaçamento, navegação, botões explícitos e apresentação em celular/200% para usuários mais velhos.
3. Organizar detalhes/acompanhamento em áreas claras, explicar retorno e destacar Abrir ocorrência nas listas.
4. Disponibilizar Avisos por papel, usando pendências existentes sem expor dados de outros professores.
5. Acrescentar estatísticas agregadas por tipo e dia da semana, com período/fuso claros e acesso da gestão.
6. Substituir o grande banner de demonstração por identificação discreta de teste; preparar escola/documentos e nomes fictícios sem títulos e sem reescrever documentos emitidos.
7. Cobrir regras novas, autorização, acessibilidade e regressões; rodar check/e2e/audit sequencialmente.
8. Atualizar documentação, checkpoints e revisão; integrar/tag/enviar pela autorização persistente, mantendo APP_ENV e portão real atuais.

Checkpoint da revisão — Codex / GPT-6
- Casco reorganizado com rodapé, ajuda/conexão recolhíveis e navegação em botões; casos têm páginas distintas de resumo/acompanhamento/histórico e retorno explicado. Busca/assistente de registro/voz preservados. Estatísticas agregadas da gestão e Avisos por papel implementados sem nova tabela, migration, dependência ou variável.
- Tipos e lint de todo o projeto aprovados. Quatro suítes API aprovadas com 95 testes: autorização de todas as rotas, estatísticas por fuso/período/dia inicial de atestado, paginação/isolamento dos avisos, falha de auditoria, documentos e modelo de dados.
- Regressão dos títulos no seed reproduzida em vermelho nos dois schemas de extensões: dois testes falharam com o gerador antigo. Correção aprovada; comando explícito de nomes antigos preserva cadastros editados/anonimizados e não reescreve documentos. Somente bancos locais descartáveis usados, sem operação no Supabase.
- Próximo: build e navegador com fluxos existentes/novos, capturas desktop/390 px/200%, teclado/axe; depois check/e2e/audit completos em sequência. Logs TEMP/coordenafacil-ux-api.log, ux-seed-red.log e ux-types.log.

Checkpoint de navegador da revisão — Codex / GPT-6
- Dezessete cenários direcionados passaram: duplicidade, dez fluxos offline e quatro novos de revisão visual/estatísticas/avisos/acompanhamento. O fluxo completo professor→coordenação e os demais seis cenários de ocorrências também passaram na rodada anterior após adaptar a abertura do histórico.
- Regressão real a 390 px/200% detectou conteúdo horizontal no acompanhamento; quebra de texto herdada corrigiu sem esconder conteúdo. Capturas passam a aguardar dados e usar A+ até 36 px, persistindo ao navegar. PDF fictício A4 de uma página renderizado e inspecionado.
- Ajuste final mantém apenas Início/Avisos fixos, com identificação/controles em faixa separada e sem área de opções vazia para professor. Lint aprovado; verificação completa check → e2e → audit em sequência, incluindo o novo cabeçalho, pendente de fechamento. Nenhum envio de notificação externa ou mudança de ambiente.

Verificação definitiva da revisão — Codex / GPT-6
- pnpm check aprovado: 467 testes (API 395, web 68, shared 4), tipos/lint/build. pnpm e2e completo 66/66 em 6,8 min, preservando os 62 anteriores. pnpm audit sem vulnerabilidades. Todas as suítes usaram exclusivamente banco/provedores locais fictícios.
- Inspeção final a 390 px/200% levou a rótulos menores (Cuidar do caso, Anotação) e mais espaço no calendário, sem reduzir fonte nem esconder conteúdo. Tipos/build e dezenove cenários adicionais de início, ocorrências e revisão visual passaram em 2,3 min após esses ajustes. Capturas desktop/móvel finais e PDF A4 de uma página inspecionados.
- Após validação, correção solicitada aplicada explicitamente na demonstração Supabase já configurada como demo: 120 nomes exatos do seed antigo atualizados. Identificadores, matrículas, vínculos, conteúdos e retratos dos documentos foram preservados; operação transacional auditada, sem executar testes ou novas migrations remotamente. Nenhuma chave ou configuração de ambiente alterada.
- Logs TEMP/coordenafacil-ux-check-final.log, ux-e2e-final.log, ux-audit.log, ux-last-browser.log e ux-demo-refresh.log. Resta fechar a documentação, integrar/tag/enviar e informar o deploy manual no Render.

Fechamento do Bloco 13 — Codex / GPT-6
- Direitos da direção, retenção desligada por padrão, auditoria paginada, métricas mínimas/CSV, ajuda contextual, aviso jurídico em rascunho, backup/restore criptografado e roteiro de privilégio mínimo/piloto pagos concluídos. Dezesseis tabelas com RLS sem políticas, sete migrations; nenhuma dependência npm nova ou alteração do serviço demo/free para production.
- pnpm check aprovado com 459 testes (387 API, 68 web e quatro shared), tipos/lint/build; pnpm e2e completo 62/62 aprovado em 7,1 min. Sete novos cenários e os 55 anteriores passaram, incluindo os quatro papéis, offline, voz/escrita, painel e direitos. Audit sem vulnerabilidades e bash -n aprovado. Captura final revisada: 390 px/200%, botões inteiros, conteúdo rolável focável e axe/teclado aprovados.
- Backup/restore local reproduz dados relacionados das dezesseis tabelas e arquivo, RLS e auditoria. Pacote adulterado/chave errada/destino existente são recusados. Papel mínimo testado localmente, sem prova de viabilidade no Supabase; portão permanece pendente humano. A ferramenta não criou conta/plano/bucket nem leu segredos ou executou operação sobre dados reais.
- b67f612, b51c900 e bec590c preservam os checkpoints. Fechamento com merge sem fast-forward, tag block-13-done e envio pela autorização persistente. Sem desvio de arquitetura; limites operacionais/ausência de gestão visual completa de contas e aprovações humanas estão documentados. Parar após este bloco; próximo passo é revisão/publicação fictícia e avaliação com a escola/orientador, não um Bloco 14 inventado.

Checkpoint técnico do Bloco 13 — Codex / GPT-6
- Migration 0006 acrescenta usage_metrics e storage_deletions, RLS/revogação pública, retenção desligada e bloqueios irreversíveis no banco. Direitos da direção exportam JSON/PDF com anexos, limpam identidade/textos/snapshots/matrículas e mantêm auditoria; falha externa fica em fila durável. Operações, auditoria e métricas têm catálogo/matriz completa de dez rotas. Dezoito testes novos de operações e sete de exposição passaram.
- Backup/restore usam pg_dump/pg_restore 17, cópia dos objetos privados, envelope AES-256-GCM/scrypt, hashes, autenticação antes de tocar destinos, recusa de sobrescrita e janela de manutenção confirmada pelo operador. Ida/volta local passou com banco/arquivo, RLS e auditoria; chave errada/adulteração/overwrite recusados. Papel mínimo com BYPASSRLS testado localmente; viabilidade do Supabase marcada pendente, sem configurar serviço remoto.
- UI de administração, exportação/anonimização, auditoria, retenção, métricas, ajuda por tela e aviso jurídico em rascunho implementados. Web: 68 testes aprovados. Telemetria só evento/papel/duração/offline/instante, sem aluno/texto/conta; envio opcional em memória, sem segunda fila persistente. Sete cenários e2e novos preparados, ainda não executados.
- Documentos lgpd/portão/checklist/métricas/backup preparados com fontes oficiais verificadas; itens jurídicos/planos/região/pooler permanecem pendentes humanos. Template production pago separado preserva render.yaml demo. Próximo: tipos/lint, validar novos e2e, reforçar os testes de restauração/arquivo e fechar docs/deploy/README; depois suites completas sequenciais e audit.

Checkpoint de validação do Bloco 13 — Codex / GPT-6
- Implementação inicial salva em b67f612. Tipos e build passaram; cinco testes de manutenção (backup/restore/papel mínimo) e 68 web aprovados. APIs de operação e exposição aprovadas; teste de remoção externa repetida com 404 adicionado.
- Sete novos e2e passaram, incluindo downloads JSON/PDF, anonimização/auditoria, retenção sem apagar, medição do fluxo e ajuda/privacidade nos quatro papéis. Ajuste posterior da janela manteve botões visíveis a 390 px/200%; axe identificou região rolável sem foco, corrigida com conteúdo focável e testada novamente: sete e2e aprovados em 45,6 s. A primeira execução fria parou antes do login; a seguinte detectou seletor ambíguo entre opção de filtro e linha da auditoria, corrigido por escopo. Nenhum prazo aumentado ou asserção reduzida.
- Regressão vermelha reproduziu erro depois do commit ao consultar a fila externa; operação agora informa anonimização confirmada e conserva a pendência para nova tentativa. Limpeza trata até vinte objetos, com orçamento de trabalho e interrupção na primeira falha; cancelamento fica desabilitado durante operação irreversível. Vinte e sete testes direcionados de operações/storage/papel/runtime/render passaram após correções.
- Próximo: revisão final de capturas, docs vivas/segurança e pnpm check, seguido de pnpm e2e completo (62) em sequência e audit. Portão jurídico/serviços publicados continuam pendentes humanos. Sem chamada à Groq/Supabase real, alteração de planos ou uso de dados reais.
- Verificação completa: pnpm check aprovado com 459 testes (387 API, 68 web e quatro shared); vinte e cinco arquivos API aprovados, com restauração comparando os dados das dezesseis tabelas e o arquivo. Tipos/lint/build, audit sem vulnerabilidades e bash -n aprovados. E2E completo de 62 está em execução, sequencial após o check. Logs TEMP/coordenafacil-block13-check-final.log, TEMP/coordenafacil-block13-e2e-full.log e TEMP/coordenafacil-block13-audit.log. Formatação gerada das migrations e cadeias do teste de backup estabilizada sem desativar regras.

Plano do Bloco 13 — Codex / GPT-6
1. Implementar exportação JSON/PDF e anonimização auditada pela direção, removendo cópias em relatos, notas, documentos e anexos, com bloqueio de reidentificação.
2. Criar retenção configurável desligada por padrão, prévia e execução explícita, sem definir prazo jurídico nem executar limpeza em dados publicados.
3. Disponibilizar auditoria paginada com filtros e métricas mínimas de duração/offline do registro, exportáveis pela direção sem aluno/texto.
4. Preparar backup/restore criptografados de banco e Storage, validar ida e volta em banco/arquivos locais descartáveis e documentar privilégio mínimo.
5. Integrar ajuda contextual simples e aviso de privacidade marcado para revisão jurídica, mantendo poucos atalhos na tela inicial.
6. Documentar inventário, incidentes, retenção, checklist técnico, portão jurídico pendente e configuração de piloto pago sem mudar a demonstração existente.
7. Cobrir isolamento da exportação, irreversibilidade, auditoria, permissões, métricas, segurança, restauração e e2e dos quatro perfis com dados fictícios.
8. Executar check/e2e/audit, atualizar memória e diário, integrar/tag/enviar pela autorização persistente; deixar decisões jurídicas, contas e virada real para o humano.

Fechamento do Bloco 12 — Codex / GPT-6
- Painel, listas de vinte itens, configuração pela direção e histórico unificado concluídos. Política central restringe painel/histórico à coordenação/direção; atestados/cadastros da secretaria continuam nos acessos existentes. Leituras e configuração são auditadas na mesma transação, sem conteúdo no log. Nenhuma dependência nova ou desvio do blueprint.
- Check definitivo aprovado: 425 testes, tipos/lint/build. E2E completo aprovado: 55/55 em 5,6 min, com os cinquenta anteriores preservados e cinco novos. Audit sem vulnerabilidades; capturas finais desktop e 390 px/200% revisadas, sem rolagem horizontal, axe/teclado aprovados. Provedores/dados fictícios, banco exclusivamente local.
- Primeira rodada detectou conversão necessária dos timestamps SQL, corrigida com regressão verde; primeira suíte completa detectou contagem antiga de cinco migrations, atualizada para seis e ampliada com índices/limites. Timeout inicial de navegador/PWA fria não reapareceu nas rodadas direcionada e completa, sem elevar prazos ou reduzir asserções.
- Checkpoints 66fd540, 3ef7048 e b237429 preservam implementação, espaçamento/documentação e testes da migration. Fechamento com merge sem fast-forward/tag block-12-done e envio pela autorização persistente. Publicação humana: migration 0005, deploy da main e atualização da PWA, sem chave/env/bucket novo. Parar neste bloco; Bloco 13 não iniciado.

Plano do Bloco 12 — Codex / GPT-6
1. Criar painel exclusivo de coordenação/direção com contadores e listas paginadas, sem gráficos.
2. Compartilhar regras SQL entre os contadores e suas listas, excluindo registros removidos.
3. Usar janelas de 30/7 dias no fuso escolar, limites padrão 3 ocorrências/7 dias e configuração pela direção.
4. Incluir status, reincidência, graves pendentes, casos sem responsável, atestados recentes e SIGE condicional.
5. Unificar histórico do aluno em linha do tempo paginada de ocorrências e atestados, mantendo acesso restrito.
6. Cobrir limites, fuso, contadores/listas, auditoria e matriz 401/403/sucesso em banco local.
7. Verificar navegação simples, acessibilidade, celular ampliado, check/e2e/audit e índices adequados.
8. Atualizar documentação, integrar com tag block-12-done e enviar pela autorização persistente; parar no fim do bloco.

Checkpoint inicial do Bloco 12 — Codex / GPT-6
- API do painel e histórico com política central, auditoria transacional e consultas SQL compartilhadas entre contadores/listas. Paginação de 20, janelas no fuso escolar, SIGE condicional e limites editáveis apenas pela direção. Migration 0005 adiciona três índices parciais e limites iniciais sem substituir configurações.
- Quatorze testes novos da API aprovados: quatro rotas com matriz completa/CSRF, limites inclusivos/exclusivos, fuso, exclusões, configuração, paginação, histórico e auditoria sem conteúdo. Catálogo global de rotas aprovado na primeira rodada. SQL bruto retorna timestamps como strings; a primeira execução vermelha detectou a necessidade de conversão explícita e a segunda passou.
- Interface inicial mantém cinco atalhos principais, inclui painel e listas simples e troca histórico antigo por linha do tempo unificada. Próximo: tipos finais, testes de navegador e suites completas, sem executar suites pesadas simultaneamente.

Checkpoint de navegador do Bloco 12 — Codex / GPT-6
- Implementação salva em 66fd540. Tipos aprovados; API ampliada para dezesseis testes, incluindo paginação mista com colisão de id/data e falha de auditoria que bloqueia leituras e reverte configuração. Audit sem vulnerabilidades.
- Os cinco cenários novos de navegador passaram com permissões, contadores/listas, ajuste persistente de limites, SIGE condicional, histórico misto, teclado e axe. Capturas desktop e 390 px/200% revisadas; reduzido padding dos contadores ampliados para evitar quebra desnecessária de palavra e acrescentado espaço entre atalhos e título.
- Primeira geração da PWA demorou 147 s no closeBundle; primeira rodada teve timeout de abertura e de axe. Reexecução integral direcionada passou sem elevar prazos, remover testes ou reduzir asserções. Próximo: pnpm check e pnpm e2e completos em sequência, depois fechamento/tag/envio.

Checkpoint da verificação completa do Bloco 12 — Codex / GPT-6
- Check completo inicial encontrou somente duas falhas da expectativa histórica de cinco migrations, nos cenários de extensões public/extensions; agora há seis. Os outros 351 testes API, 68 web e quatro shared passaram. Teste atualizado para seis e ampliado para conferir índices/limites novos, preservando a verificação de execução concorrente em conexões independentes.
- Rodada definitiva em andamento: pnpm check, seguido de pnpm e2e somente se verde, em sequência. Logs TEMP/coordenafacil-block12-check-final.log e TEMP/coordenafacil-block12-e2e-full.log. Sem alterações funcionais após o checkpoint 3ef7048, além da atualização necessária do teste do modelo.
- Testes definitivos aprovados: API 353, web 68 e shared 4 (425 no total), incluindo migration concorrente/índices/limites com extensões em public e extensions. Tipos e lint aprovados; build da PWA em andamento e e2e completo enfileirado após sucesso.

Plano da revisão visual do Bloco 11 — Codex / GPT-6
1. Registrar confirmação humana de funcionamento e pedido de menos informação simultânea para usuários mais velhos.
2. Integrar Falar relato (ícone e texto) ao campo existente, com um único botão principal de voz e estados contextuais parar/aguardar/cancelar.
3. Mostrar Melhorar escrita discretamente só depois de haver texto, mantendo a possibilidade para relato digitado.
4. Mover a sugestão para janela acessível, editável, com usar/manter, Escape e retorno de foco; preservar bloqueio de resposta antiga e limites existentes.
5. Encurtar avisos visuais sem retirar informação sobre processamento externo; remover título/painel separado e mensagens repetidas.
6. Atualizar cenários existentes de voz/erro/cancelamento e acrescentar navegação da janela por teclado, capturas móvel/desktop e axe.
7. Rodar check/e2e/audit e revisar capturas, atualizar documentação e integrar/enviar com tag adicional block-11-ux-done, sem alterar a tag original.
8. Finalizar a revisão, sem mudar API/provedor, permissões, dados coletados ou iniciar outro bloco.

Checkpoint da interface compacta — Codex / GPT-6
- Campo de relato reúne Falar relato com ícone/texto e estados de voz; painel/título separado removidos. Melhorar escrita só aparece após texto digitado/ditado; aviso externo permanece curto e visível. Relato manual continua disponível sem configurar IA.
- Sugestão passa a ConfirmDialog acessível, editável, com Usar este texto/Manter meu texto, Escape e retorno ao campo. Resposta antiga segue bloqueada. Conteúdo rola no celular ampliado e ações ficam visíveis; label do texto continua acessível sem repetir o título visual.
- Cinco e2e direcionados passaram, incluindo os quatro anteriores e o novo de teclado/fechamento/foco. Capturas de campo desktop/celular e janela ampliada revisadas; axe aprovado. Adicionadas verificações explícitas de botões no viewport para a rodada completa.
- A primeira rodada paralela gerou timeout num teste de datas já existente e no início de login; reexecutar suites pesadas sequencialmente, sem elevar tempos ou remover verificações. A rodada de navegador também encontrou o rótulo genérico Cancelar na janela; corrigido para Manter meu texto. O teste de saída aguarda o desmontar da rota e confirma tracks encerrados, evitando leitura anterior ao cleanup assíncrono.
- Tipos web/build e audit aprovados. Próximos comandos: pnpm check, depois pnpm e2e completo (50 cenários), em sequência. Nenhuma alteração de API, provedor, chave/env, permissões ou migrations. O humano confirmou uso da versão funcional anterior; revisão atual só aguarda deploy após checks/envio.

Fechamento da revisão visual do Bloco 11 — Codex / GPT-6
- pnpm check definitivo aprovado com 409 testes, tipos e builds; pnpm e2e completo aprovado com 50/50. A suíte direcionada passou nos cinco cenários e a rodada completa acrescentou asserções de botões inteiros visíveis no viewport. Audit sem vulnerabilidades. Capturas finais revisadas, axe e layout ampliado aprovados.
- A versão inicial simultânea encontrou timeout de ambiente; a execução sequencial passou sem elevar limites, pular testes ou reduzir verificações. Rótulo secundário da janela corrigido para Manter meu texto; o teste de saída confirma desmontagem e tracks encerrados por verificação assíncrona. Original e rejeição de resposta antiga seguem preservados.
- Checkpoint 75d91b0 pronto; fechamento com merge sem fast-forward, tag adicional block-11-ux-done e push pela autorização persistente. Não alterar a tag original do bloco. Nenhuma mudança de API, chave/env, provedor, permissões, migration ou regras de salvamento; somente deploy/atualização humanos pendentes. Parar nesta revisão.

Histórico da revisão funcional do Bloco 11 — Codex / GPT-6
1. O humano rejeitou gravações/importação de arquivos e mandou implementar o uso direto; em seguida pediu API de IA gratuita. Essa instrução substitui a parada da bancada e autoriza revisar o plano sem nova confirmação.
2. Integrar Groq Free para demonstração: Whisper large v3 turbo para voz e gpt-oss-20b para texto; chave somente no servidor, sem SDK/serviço pago novo.
3. Gravar pelo microfone no passo 2 da ocorrência, com parar/cancelar, limite de sessenta segundos, descarte em memória e mensagens claras de permissão/falta de microfone.
4. Criar rotas autenticadas/CSRF e política explícita de assistência; validar WAV/limites e resposta externa, auditar sem conteúdo e limitar chamadas/cota diária sem retentativa paga.
5. Permitir à direção ativar a assistência somente se chave configurada em demo/development; produção fica indisponível até avaliação de tratamento/transferência para dados reais.
6. Adicionar Melhorar escrita ao relato digitado ou ditado, com sugestão editável, usar/manter original e proteção de alterações feitas enquanto a resposta demora.
7. Cobrir matriz, privacidade, limites/falhas, descarte de microfone e fluxos de navegador com provedor falso, sem acessar a API real nos testes.
8. Atualizar ADR/BLUEPRINT/BLOCKS/env/deploy, executar check/e2e/audit e integrar/enviar. Conta/chave gratuita será o passo humano final; não pedir segredo na conversa.

Checkpoint da implementação direta — Codex / GPT-6
- API Groq com fetch nativo, WAV limitado/validado, saída de texto validada e exceções sanitizadas. Nova permissão occurrence.assist; quatro rotas com sessão/CSRF e catálogo global atualizado. Habilitação pela direção na chave existente dictation_enabled, com configuração de chave e bloqueio em production. Sem migration ou SDK novo.
- Cem tentativas/dia UTC reservadas sob advisory lock no audit_log, sem conteúdo; dez chamadas/min por conta/endpoint, sem retry/fallback pago. Falha da auditoria não encaminha dados e buffers PCM são limpos também em erro. Conta/chave real não foi criada nem usada.
- Microfone direto no passo 2 com MediaRecorder, limite de sessenta segundos, cancelamento, liberação de tracks, geração de requisição e descarte ao sair/ocultar/perder sessão. Voz acrescenta ao texto existente; escrita propõe revisão editável/recusável, com bloqueio de resposta antiga sobre versão nova. Computador sem microfone continua usando texto digitado e revisão.
- Dezoito testes novos da API, onze de captura/áudio, 96 políticas e tipos do workspace aprovados; audit sem vulnerabilidades. Um teste de auditoria passou a serializar bigint corretamente e comparar meta com objeto vazio, mantendo verificação de ausência de conteúdo. O primeiro e2e completo de gravação/revisão/salvamento passou; demais cenários direcionados em execução.
- A preparação de navegador foi corrigida para aguardar a tela de logout e, no checkbox assíncrono, clicar e esperar o estado confirmado/GET do servidor, mantendo asserções de habilitação. O status de gravação é consultado dentro da região da assistência, distinguindo o status global offline. Nenhuma verificação de produto foi removida.
- ADR 0001, BLUEPRINT, BLOCKS, README, env.example e deploy.md refletem D-007. Próximo: terminar quatro e2e direcionados, rodar check/e2e completos e fechar com merge/tag/push; só a chave gratuita e ativação real ficam para o humano. Não exigir o benchmark por arquivos que ele dispensou.

Fechamento do Bloco 11 revisado — Codex / GPT-6
- Check aprovado com 409 testes e builds; todos os 49 e2e aprovados, incluindo preservação dos 45 anteriores e os quatro novos com voz/revisão/cancelamento/falhas. Audit sem vulnerabilidades. Captura final revisada a 390 px/200% após remover padding lateral repetido da assistência; botões maiores/legíveis, sem alterar permissões ou asserções. Scan do browser não encontrou configuração/chave, conexão direta Groq, modelos ou áudio.
- D-007 documenta a mudança autorizada do blueprint: gravação direta e API gratuita para demonstração fictícia; não houve escolha por benchmark de voz natural. ADR, instruções e limiares históricos preservados sem bloquear o usuário novamente. Nenhum SDK, serviço pago, migration ou bucket novo; GROQ_API_KEY é opcional e só servidor, com flag da direção.
- Integração sem fast-forward, tag block-11-done e push pela autorização persistente. Conta/chave/ativação e teste com a Groq real são a única passagem humana necessária. Não solicitar segredo no chat, não executar o painel do Render e não iniciar Bloco 12.

Histórico original do plano do Bloco 11a — Codex / GPT-6
1. Registrar validação humana do Bloco 10 no PC e pedido adicional de revisão opcional da escrita com IA, preservando fatos e texto original.
2. Conferir documentação atual de Transformers.js e modelos multilíngues leves, com versões/revisões reproduzíveis.
3. Criar bancada Vite separada, somente de desenvolvimento e fora do build/PWA, sem acesso ao banco ou API da escola.
4. Executar reconhecimento em Web Worker; comparar Whisper tiny/base/small quantizados, sem enviar áudio/texto para rede.
5. Medir carga, bytes do modelo, duração de áudio, tempo/segundo, memória disponível e WER; distinguir cache, ausência de medição e falha.
6. Definir critérios antes das medições e preparar vinte frases fictícias, importação de referências/áudios locais e exportação mínima dos resultados.
7. Testar métricas, validações, erros/cancelamento, isolamento da bancada e ausência de áudio na rede com motor falso; verificar build/check/e2e/audit.
8. Documentar como rodar no PC/celular, fazer checkpoint e pedir gravações/testes humanos conforme exigência do 11a, sem escolher motor ou iniciar 11b antes dos resultados.

Checkpoint da bancada de voz — Codex / GPT-6
- Página Vite isolada em apps/web/spikes/dictation, sem banco/login, com seleção explícita de arquivos locais, três modelos multilíngues/revisões fixadas, WASM/q8 em um thread e inferência no Worker. A dependência prevista @huggingface/transformers 4.3.2 é somente de desenvolvimento; nenhum modelo faz parte do repositório ou build normal. Scripts Node transitivos não foram liberados, pois o motor usado é o navegador.
- Métricas com WER ponderada do corpus, tempo/segundo, carga e arquivos reportados, cache parcial/indisponível e heap JS observado com limites explícitos. Exportação sem áudio, referência, transcrição ou nome de arquivo; conferência humana de fatos separada dos limites numéricos. Cancelamento/timeout terminam o Worker; resultados incompletos não aprovam modelo.
- Vinte frases fictícias, limiares definidos antes de medir e instruções PC/celular estão em docs/spike-dictation.md. Pesquisa encontrou modelo português com vocabulário menor, mas sem ONNX pronto no inventário, documentado sem conversão fora do escopo. Revisão opcional da escrita com IA foi registrada como solicitação adicional, sem ativar serviço externo.
- 29 testes da bancada e cinco e2e passaram, incluindo Worker real com motor falso, decodificação, relatório mínimo, tentativa de upload bloqueada antes da rede e cache ausente. As falhas de cache e CSS sob CSP foram reproduzidas e corrigidas sem reduzir asserções; captura a 390 px/200% revisada e axe aprovado. O teste inicialmente usava label exato que incluía as opções do select; foi corrigido para combobox pelo nome acessível, preservando todas as verificações.
- Smoke adicional com Whisper tiny real e um segundo de silêncio sintético concluiu sem erro ou upload. Não mede WER real e não escolhe motor. CSP específica da bancada permite módulos blob necessários ao runtime WASM; política de rede do Worker permanece GET/hosts permitidos sem corpo/query. A biblioteca é pré-otimizada para evitar recarga no primeiro carregamento do motor.
- Tipos de todo o workspace aprovados, audit sem vulnerabilidades. pnpm check completo em execução (376 testes previstos); depois verificar dist sem página/Worker/modelos e fechar preparação aguardando resultados humanos. Os 45 e2e do aplicativo passaram no Bloco 10; a bancada tem suíte própria sem PostgreSQL/modelos remotos. Logs em TEMP/coordenafacil-block11a-*.

Preparação do 11a verificada — Codex / GPT-6
- pnpm check terminou com sucesso: 376 testes, tipos, lint/formatação e builds; cinco e2e próprios aprovados; audit sem vulnerabilidades. Arquivos finais de dist não contêm referência à inferência/Worker da bancada, pesos ONNX, WASM ou página de teste. Nenhuma nova rota, migration/env ou dependência de produção. Servidores temporários de smoke foram encerrados.
- Parada exigida por docs/BLOCKS.md, 11a: “PARE aqui e peça ao humano para gravar os áudios e rodar nos aparelhos.” Roteiro e critérios já preparados, mas gravações naturais e aparelho simples não podem ser substituídos por silêncio sintético/PC da ferramenta. Sem ADR decisório ou tag block-11a-done; 11b não iniciado. Manter checkpoint/branch enviados para retomar com os resultados, sem publicar bancada no Render.

Plano do Bloco 10 — Codex / GPT-6
1. Detectar na criação online e sincronização: mesmo aluno, dia no fuso da escola, outro autor e registro ativo; salvar sempre.
2. Serializar criações por aluno/dia para cobrir concorrência e reutilizar review_flag/deleted_reason existentes, sem nova coleta de dados.
3. Expor somente um motivo neutro ao autor, sem dados do outro registro, incluindo proteção do histórico de auditoria.
4. Implementar manter/decidir depois e retirada lógica do próprio registro sinalizado, com autorização central por papel, autoria e flag e auditoria transacional.
5. Mostrar aviso com três ações na confirmação/detalhe e após sincronizar; selo para coordenação/direção nos dois registros.
6. Preservar entrega já confirmada na fila offline: motivo neutro nos recibos, sem reenviar o registro ou manter seu conteúdo após o envio.
7. Cobrir regra/fuso, exclusão, autoria, concorrência, privacidade, decisões, matriz e cenários de navegador online/offline.
8. Executar check/e2e/audit, atualizar documentação e integrar com merge/tag/push pela autorização persistente; parar ao concluir o bloco.

Checkpoint de detecção, privacidade e interface — Codex / GPT-6
- Detecção transacional serializada por aluno/dia local, com flags nos registros ativos de outros autores e no novo registro. Retentativas do mesmo id não reabrem uma decisão já concluída. Campos existentes atendem ao bloco, sem migration ou dependência nova.
- Manter/adiar e retirada própria implementados em rotas autenticadas e auditadas. A permissão antiga de withdrawal foi corrigida para exigir autor e flag também de coordenação/direção: duas regressões falharam antes e passaram depois. Políticas passaram com 92 testes.
- Suítes de ocorrências e duplicidade passaram com 47 testes, incluindo matriz das duas rotas, fuso, autoria, exclusão, concorrência, compatibilidade de clientes antigos, privacidade da resposta e histórico, resposta mínima de sync e rollback quando auditoria falha. Eventos automáticos de flag não são projetados no histórico de professores, pois ator/horário poderiam revelar informação do outro caso.
- Novo cliente usa x-occurrence-review=1; respostas sem esse cabeçalho preservam o contrato antigo para PWAs instaladas com schemas estritos. O novo motivo de sync é opcional e contém só possible_duplicate, sem dados do outro registro.
- Aviso de três ações na confirmação/detalhe, selo em cards/detalhes e recibo offline mínimo implementados. Entrega com aviso continua synced, com conteúdo retirado, sem reenvio da ocorrência. Há link global para conferir após reabrir, evitando duplicar o aviso do registro atual.
- Tipos passaram e os 28 testes web passaram, incluindo recibo com motivo neutro e limpeza após decisão. Falta criar/validar e2e online/offline, verificar acessibilidade/layout e rodar check/e2e/audit completos antes do fechamento.

Checkpoint dos fluxos no navegador — Codex / GPT-6
- Três novos e2e passaram: professor adia e depois mantém; coordenação vê selo nos dois; retirada afeta somente o próprio registro; fila offline reabre, perde a primeira resposta e entrega uma única vez com aviso privado. O recibo confirmado não guarda conteúdo nem causa reenvio, e o motivo local é retirado após a decisão.
- Aviso com as três escolhas revisado visualmente a 390 px/200%, sem rolagem horizontal; axe aprovado. Retentativa e reabertura não expuseram o relato do outro caso. E2E usa alunos fictícios novos para não depender dos registros de outros cenários.
- README e deploy.md documentam uso, limites e publicação. Tipos, build e audit aprovados; pnpm check completo está em execução. Próximo comando após ele passar: pnpm e2e completo (45 cenários previstos). Não houve migration, env novo ou nova dependência.

Checkpoint de concorrência real — Codex / GPT-6
- A verificação geral inicial passou com 346 testes. A revisão do teste concorrente identificou que o helper usual tem uma só conexão e, portanto, serializava as chamadas de teste antes do serviço. A suíte de duplicidade agora usa quatro conexões independentes no mesmo banco fictício local e uma barreira transacional de teste antes do INSERT, sem alterar o pool da aplicação.
- A barreira demonstrou que variar maiúsculas no UUID do mesmo aluno podia usar locks diferentes e deixar ambos os registros sem sinalização. O caso falhou antes; a chave foi normalizada para minúsculas, como a igualdade UUID do PostgreSQL. Os dezessete testes da suíte passaram depois, incluindo as duas variantes simultâneas, privacidade, decisões e rollback. Barreiras/triggers são exclusivos do teste e removidos no finally.
- Tipos aprovados. pnpm check definitivo está em execução (347 testes previstos); após passar, rodar os 45 e2e completos e fechar sem iniciar outro bloco. Logs em TEMP/coordenafacil-block10-check-final.log e TEMP/coordenafacil-block10-api-final.log.

Checkpoint de isolamento dos clientes e2e — Codex / GPT-6
- pnpm check definitivo passou com 347 testes (API 315, web 28, shared 4), tipos e build. A primeira suíte e2e completa passou 44/45: os novos fluxos passaram, mas um cenário antigo recebeu RATE_LIMITED no login porque os clientes locais compartilhavam o mesmo IP e ultrapassaram vinte acessos por minuto.
- A fixture comum agora identifica cada caso local como cliente fictício separado pelo cabeçalho do proxy confiável. Verificações publicadas não recebem o cabeçalho artificial. O limite de produção e os testes específicos de rate limit permanecem intactos, sem remover asserções. Reexecutar check e os 45 e2e antes do fechamento.
- A repetição do check passou com os mesmos 347 testes, tipos, lint/formatação e build; audit sem vulnerabilidades. Na suíte completa em execução, os três fluxos novos já passaram novamente. Aguardar os demais cenários antes de integrar e marcar o bloco concluído.

Fechamento do Bloco 10 — Codex / GPT-6
- pnpm check definitivo aprovado com 347 testes e pnpm e2e com todos os 45 cenários em 4,4 minutos; audit sem vulnerabilidades. Os três cenários novos e o antigo afetado pelo limite de login passaram. Captura a 390 px/200% novamente revisada; nenhuma asserção ou proteção de produção foi reduzida.
- Todos os critérios do bloco atendidos localmente: salvar com aviso neutro, mesmo aluno/dia/outro autor/registro ativo, fuso, concorrência, privacidade, decisões próprias auditadas, retirada lógica condicionada à flag, selo para gestores e sincronização sem reenvio. Compatibilidade com PWAs antigas preservada.
- Sem desvios do BLUEPRINT, migration, env, dependência nova ou alteração remota do banco. Merge sem fast-forward, tag block-10-done e envio pela autorização persistente; publicação e teste físico permanecem humanos. Parar neste bloco.

Plano do Bloco 9 — Codex / GPT-6
1. O humano autorizou o próximo bloco e confirmou internet instável; explicar a PWA e manter primeiro acesso/consultas/PDFs online.
2. Criar contratos e POST /api/sync/push em lote com resposta por item, reutilizando validações, permissões, auditoria e idempotência dos serviços existentes.
3. Preparar dados mínimos de alunos/turmas e opções de registro para uso offline, sem guardar respostas da API no service worker.
4. Implementar Dexie com fila por usuário, transações, limite de espaço, estados, leases e espera crescente; não guardar senha nem token de sessão.
5. Integrar os assistentes de ocorrência/atestado, fotos comprimidas e indicação de pendências/erros/Enviar agora, inclusive após reabrir a PWA.
6. Adicionar computador compartilhado no login, limpeza ao sair/trocar de conta e aviso antes de descartar pendências.
7. Cobrir regras da fila, isolamento/idempotência/autorização na API e e2e offline/online, foto, logout, modo compartilhado e limites.
8. Rodar check/e2e/audit, atualizar documentos e fechar com merge/tag/push pela autorização persistente, sem iniciar outro bloco.
Dependências: Dexie, já previsto no BLUEPRINT, simplifica transações no IndexedDB; fake-indexeddb somente nos testes verifica persistência/concorrência sem mockar a fila. Alternativa descartada: wrapper próprio de IndexedDB e simulação apenas em memória, mais propensos a erros. Rede e compressão ficam fora das transações conforme a documentação do Dexie.

Checkpoint da fila e fronteira de envio — Codex / GPT-6
- GET /api/sync/bootstrap projeta alunos/turmas mínimos e opções por papel, sem contatos/e-mails/lista de autores. POST /api/sync/push responde item a item e reutiliza os serviços existentes, com autoria validada contra a sessão e origin=offline_sync nas ocorrências novas; não há migration.
- Nove testes da API passaram com matriz dos quatro papéis, ausência de sessão/CSRF, autoria, lote parcial, concorrência/idempotência, flag de anexo revalidada, arquivo inválido e falha temporária de Storage. A primeira tentativa ocorreu durante a inicialização do Docker e falhou por ambiente; com banco saudável passou, sem skips ou redução de asserções. Ajustado apenas o teste de instante para normalizar milissegundos ISO.
- Oito testes da fila passaram com transações reais em fake-indexeddb: estados/backoff, bytes UTF-8/contagem de itens, concorrência, leases, repetição imutável, separação por conta, limpeza e cota incluindo base64. Limites: 50 pendências/25 MiB e referências até 5 MiB; recibos de envio sem conteúdo, limitados a vinte.
- Tipos do workspace e Biome aprovados. Assistentes integram fallback/guardar no aparelho e login oferece computador compartilhado. Logout avisa antes de descartar, apaga IndexedDB e, se estiver offline, agenda a revogação da sessão para a volta da conexão por marcador sem credencial. Senha, cookie e CSRF não são persistidos no IndexedDB.
- Testes antigos de retentativa manual e falha de busca exercitam explicitamente computador compartilhado, preservando suas asserções; a nova suíte cobre envio automático e fallback local. Etapa inicial validada e integrada ao fechamento abaixo.

Checkpoint da recuperação e sessão — Codex / GPT-6
- Dez e2e offline aprovados: queda/reabertura, envio repetido com resposta perdida, foto JPEG comprimida/sem EXIF, saída e revogação online posterior, computador compartilhado, troca de cookie, cota local negada, outra conta provisória, retomada sem pendências e navegador dizendo online com servidor inacessível.
- Regressões falharam antes e passaram depois: confirmação local desatualizada após entrega, dados da outra conta provisória não apagados, retomada sem CSRF atualizado e abertura presa na espera do servidor apesar do perfil offline preparado. Fallback de abertura usa apenas identidade mínima já existente; primeiro acesso permanece online. Referências e identidade têm timeouts de 15 segundos; envio tem 60 segundos, menor que o lease de três minutos.
- Correção da limpeza preserva pendências da mesma conta em troca obrigatória de senha, bloqueia novos registros até a troca e mantém pendingCount para avisar antes do logout. Novo teste unitário falhou com perda da pendência antes e passou após a distinção; outra conta provisória continua limpando os dados, coberta no navegador.
- A confirmação enviada atualiza o formulário e o link do registro; atestado abre o detalhe depois da entrega. O rótulo compartilhado agora quebra sem exceder 360 px/200%. Captura da fila a 390 px/200% revisada sem rolagem horizontal. Primeiro ciclo completo 38/39; dez cenários offline e sete de login aprovados na rodada posterior. A fixture de expiração passou a usar o mesmo prazo falso no login e em /me, pois a preparação também verifica a sessão; nenhuma asserção foi removida.
- Fechamento aprovado: pnpm check com 320 testes, tipos e build; pnpm e2e com 42 cenários; audit sem vulnerabilidades. README e deploy.md documentam publicação e testes sem migration/env novos. Documentação do Dexie e MDN consultada para transações e limites/remoção do armazenamento local. Integração sem fast-forward, tag block-09-done e push pela autorização persistente; nenhum trabalho do Bloco 10 iniciado.

Plano da correção dos atalhos de dias — Codex / GPT-6
1. O humano relatou que 1 dia equivale a Hoje e os demais atalhos ficam um dia aquém do esperado.
2. Reproduzir com regressão o resultado esperado: Hoje mantém a data e 1/2/3 dias somam dias à data inicial.
3. Corrigir somente o cálculo do atalho, preservando datas armazenadas, períodos manuais e contratos da API.
4. Conferir os quatro atalhos no navegador, inclusive após alterar a data inicial e nas viradas de calendário.
5. Manter a habilitação de anexos pela direção; o humano informou ter configurado as variáveis no Render, sem expor chaves.
6. Atualizar documentação, executar check/e2e/audit, integrar e enviar pela autorização persistente; publicação no painel permanece humana.

Checkpoint dos atalhos — Codex / GPT-6
- Oito casos falharam antes, todos com um dia a menos, e passaram após remover o desconto do primeiro dia. Incluem Hoje (zero), 1/2/3 dias, ano novo e fevereiro bissexto.
- Botões mostram +1 dia/+2 dias/+3 dias e explicam que somam dias à data inicial. Hoje ganhou estado selecionado; períodos manuais e API não mudaram.
- Regressão de navegador passou a usar datas esperadas fixas, independentes da função de produção, e cobre os quatro atalhos, retorno a Hoje e período manual de dez dias.
- Consulta autenticada somente de leitura confirmou HTTP 200 e attachmentEnabled=false na demonstração, seguida de logout 204. O humano informou as variáveis no Render; ainda precisa habilitar pela direção no aplicativo. Nenhum segredo ou conteúdo foi impresso, nem configuração remota alterada.
- Fechamento: pnpm check passou com 301 testes, tipos e build; três e2e de atestados passaram com atalhos, datas manuais, repetição, filtros, foto/giro/download e permissões. Audit sem vulnerabilidades; captura a 390 px/200% revisada sem rolagem horizontal. Integração sem fast-forward, tag adicional block-08-days-done e push pela autorização persistente. Não há migration, nova dependência ou alteração de permissões.

Fechamento do Bloco 8: base bdf0a11 e correção 2747dbb, com check (296 testes/build), e2e (31 cenários) e audit sem vulnerabilidades. Migration 0004 aplicada somente no desenvolvimento local, sem reset; schema comparado sem diferenças. Merge sem fast-forward, tag block-08-done e envio autorizado ao GitHub. Pendentes humanos: migration/deploy publicados, configuração opcional de bucket e teste em celular físico. Não avançar ao offline sem autorização e confirmação da necessidade.

Fechamento do Bloco 7: implementação d903c74, check com 271 testes/build, 28 e2e e audit sem vulnerabilidades. Todos os critérios locais passaram, incluindo PDF real, acentos, tamanho, snapshots, modelos por papel, ausência de identidade na consulta pública e reenvio idempotente. Encerramento com merge sem fast-forward, tag block-07-done e envio autorizado ao GitHub. Restam somente a migration e publicação humanas, configuração opcional de logo e validação da versão publicada; Bloco 8 não iniciado.

Plano de correção antes do Bloco 7
1. O humano relatou mensagem genérica de falha e autorizou avançar ao bloco de PDFs.
2. Consulta publicada em demo confirmou HTTP 200 e contrato válido nos filtros atualizados; a ação exata do erro ainda aguarda a resposta à pergunta enviada.
3. Reproduzir e corrigir a incompatibilidade identificada entre a interface antiga em cache e o GET /api/students, preservando o POST paginado novo e as permissões.
4. Registrar a correção e prosseguir com o Bloco 7, mantendo o erro específico sob investigação se o relato não corresponder ao caso reproduzido.

Plano da revisão de usabilidade de alunos — autorizada pelo humano
1. Tornar Editar aluno visível diretamente em cada item e abrir o formulário sem depender de descobrir o botão no detalhe.
2. Reduzir a lista para dez alunos por página, com total, páginas e navegação acima e abaixo dos resultados.
3. Aplicar busca global por nome e filtros de turma atual/situação no servidor, antes da paginação; nomes continuam no corpo de POST.
4. Manter filtros somente em memória durante a navegação de edição e limpar o estado ao trocar de conta/sair.
5. Cobrir autorização, paginação sem repetição, acentos, turma atual após transferência, filtros combinados e edição em e2e.
6. Executar verificações, atualizar a documentação, integrar a revisão sem mover a tag original do bloco e enviar ao GitHub pela autorização de push já concedida nesta sessão. O painel do Render permanece humano.

Checkpoint da revisão da lista
- Implementados POST /api/students/list, limite fixo de dez, total/páginas, filtros combinados por nome sem acentos, turma atual e situação. A lista retorna identificação/turma; contatos e nascimento ficam no detalhe. Os testes novos falharam com 404 antes da rota e passaram após a implementação.
- Editar aluno está explícito em cada item, abre o formulário e preserva filtros/página ao voltar por contexto React por conta/papel. Os filtros não vão para URL, histórico do navegador ou armazenamento local. A navegação de página restaura foco nos resultados.
- pnpm check passou com 241 testes e build; audit sem vulnerabilidades. Dois e2e novos passaram com paginação, busca global, edição, retorno aos filtros, vazios/retentativa e layout a 390 px/200%. A suíte completa passou com 25 cenários, incluindo troca de conta sem recarregar a página. A captura da lista móvel foi revisada visualmente.
- O Docker estava fechado; a ferramenta iniciou o Docker Desktop instalado por usuário e o PostgreSQL local existente, sem resetar volumes. Nenhuma alteração remota de banco ou migration foi feita.

Plano da entrada manual aprovada — D-006
1. O humano aprovou cadastrar automaticamente nome e turma para preservar o histórico; não pedir a escolha novamente.
2. Manter a criação do aluno e da ocorrência na mesma transação, somente ao salvar o terceiro passo.
3. Reutilizar cadastro mínimo e matrículas existentes, com identificador estável para repetir o envio sem duplicar.
4. Mostrar a opção somente a coordenação e direção; manter busca/sugestões e oferecer cadastros iguais para escolha explícita.
5. Testar autorização, rollback, concorrência e três passos no navegador, atualizar a documentação e fechar o Bloco 6 com merge/tag local.

Checkpoint D-006
- Contrato newStudent implementado na criação da ocorrência. Aluno mínimo e matrícula são inseridos junto com o registro e auditoria; professor/secretaria não conseguem usar essa operação.
- Os 29 testes da suíte de ocorrências passaram, incluindo quatro novos cenários de autorização, concorrência/repetição, rollback e homônimos. pnpm check passou com 237 testes e build; pnpm audit sem vulnerabilidades. pnpm e2e passou com 23 cenários, incluindo os dois novos fluxos de entrada manual. Revisão visual a 390 px e letra de 200% confirmou ausência de rolagem horizontal e uma ação principal no formulário.

Plano do Bloco 6
1. Validar publicação e exposição do Bloco 5, registrando separadamente qualquer critério ainda pendente.
2. Criar contratos e API para turmas, alunos, inativação e matrícula/transferência com histórico.
3. Implementar CSV limitado, UTF-8/Windows-1252, com revisão antes de confirmar e repetição por matrícula.
4. Cobrir autorização de cada rota, isolamento dos dados do responsável e integridade concorrente.
5. Criar telas simples de alunos, turmas e importação em três passos; preservar dados apenas em memória.
6. Implementar D-006 aprovada pelo humano, com cadastro mínimo atômico e escolha explícita de identidade.
7. Executar check, e2e, acessibilidade e auditoria, registrar documentação e fechar o bloco quando os critérios estiverem verificados.

Dependência adicionada: csv-parse 7.0.3 na API para interpretar CSV com aspas, separadores e linhas do Excel; alternativa descartada: escrever um parser próprio, mais sujeito a erros e manutenção. A decodificação usa TextDecoder nativo.

Checkpoint do Bloco 6
- API e contratos implementados para turmas, cadastro/edição/inativação de alunos, períodos e transferência. Mutações usam lock transacional e auditoria; professor não acessa dados completos. A estrutura do Bloco 1 atende ao bloco sem migration adicional.
- CSV suporta UTF-8 e Windows-1252, vírgula/ponto e vírgula, aspas, limite de 1 MB/1.000 linhas, erros por linha, revisão assinada de 15 minutos vinculada ao ator e ao estado dos cadastros. Confirmação revalida o estado; matrícula permite reimportar sem duplicação; turmas novas são criadas com o ano/turno escolhidos. Arquivo e revisão ficam em memória.
- Primeira rodada: 25 testes novos de parser/API e 3 e2e passaram. A verificação final ampliou para 26 testes novos e 4 e2e do Bloco 6, todos aprovados, com importação, repetição, histórico, proteção dos dados, gestão de turmas e cadastro/edição/inativação pela secretaria.
- O humano aprovou o cadastro mínimo automático da decisão D-006. A entrada manual foi implementada para coordenação/direção no primeiro passo, com gravação do aluno, matrícula, ocorrência e auditoria em uma única transação ao salvar. A interface oferece identidades existentes e exige escolha explícita para criar um homônimo.
- Validação real do Bloco 5: 2 e2e publicados passaram (caso completo e busca tolerante), e o verificador confirmou 11 tabelas inacessíveis pela chave pública. A chave pública fornecida anteriormente foi guardada somente no arquivo ignorado .env.demo.
- Verificação geral do Bloco 6 passou com 233 testes e build. A primeira rodada completa de navegador passou em 20 cenários e expôs uma navegação antecipada no teste novo após clicar Sair. O teste passou a aguardar a tela de login, mantendo todas as asserções; a repetição isolada e a suíte completa passaram, agora com 21 cenários. Auditoria sem vulnerabilidades.
- Após 15 minutos sem acessos da ferramenta ao Render, uma nova visita mostrou O sistema está acordando e o login ficou disponível em cerca de 4,1 segundos, com faixa demo. O Bloco 5 foi integrado na main em 0f2d8d8 e recebeu a tag block-05-done, sem push. A branch do Bloco 6 integra esse fechamento, preservando seu trabalho.

Plano do Bloco 5
1. Conferir documentação oficial de Render e Supabase e as proteções existentes.
2. Criar render.yaml para um serviço Node, com ambiente demo e segredos externos.
3. Verificar fallback SPA, cache e recusa de armazenamento local em ambientes publicados.
4. Implementar verificador de exposição pela chave pública, com falha segura.
5. Preparar teste remoto com E2E_BASE_URL reutilizando o caso completo e busca.
6. Escrever docs/deploy.md com configuração, migrations, dados fictícios e retomada.
7. Executar verificações locais e registrar os passos que o humano deve fazer.
8. Após receber a URL, validar fumaça e exposição no serviço publicado antes de concluir o bloco.

O humano autorizou iniciar o Bloco 5. Os passos de criação de contas e uso dos painéis são dele, conforme AGENTS.md e o próprio bloco. A implementação local será preparada antes dessa passagem. A entrada manual continua adiada para a etapa de alunos e turmas.

Checkpoint de preparação
- render.yaml preparado para serviço único, Node 26, pnpm fixo, ambiente demo, segredos externos e publicação manual. Início usa Node diretamente; migrations continuam explícitas.
- Verificador de exposição preparado com chave pública validada, onze tabelas, falha segura e ausência de conteúdo/segredos no resultado. Cache e fallback SPA cobertos, incluindo correção de /health/* que antes podia receber HTML.
- Fumaça reutiliza os fluxos originais e E2E_BASE_URL seleciona somente os dois cenários publicados, com guarda de ambiente demo e sem abrir banco remoto. Os dois cenários passaram na execução local.
- docs/deploy.md contém o roteiro para o humano. Ele publicou o código no GitHub; origin e origin/block-05-demo-deploy estão configurados. A URL pública fornecida é https://coordenafacil.onrender.com.
- A primeira execução e2e passou em 16 cenários e atingiu o orçamento total de 30 segundos no teste antigo de primeira abertura, durante axe/foco antes do login. Esse orçamento foi ampliado para 60 segundos para inicialização fria; asserções e tempos de espera individuais foram preservados. A repetição passou nos 17 cenários, incluindo a fumaça sobre servidor local. pnpm check passou com 203 testes e build; auditoria sem vulnerabilidades.
- A seleção remota foi conferida com E2E_BASE_URL e Playwright --list: somente os dois cenários publicados aparecem. Testes unitários verificaram que o setup remoto não chama o banco de testes nem migrations, e recusa ambiente production e contas fora de demo.example.

Fechamento do Bloco 5
- O humano preparou os serviços. URL HTTPS, faixa demo, caso completo, busca tolerante e proteção das onze tabelas foram verificados. O endpoint do pooler indica us-west-2; Virginia é a região definida no Blueprint do Render, sem inspeção do painel pela ferramenta.
- A abertura após intervalo de quinze minutos mostrou a mensagem de recuperação e chegou ao login em cerca de 4,1 segundos. Não foram criados pings de manutenção.
- Merge e tag concluídos localmente. Avaliação com a escola e decisão sobre offline permanecem tarefas humanas; o humano autorizou seguir no código do Bloco 6 enquanto isso.

Suporte à configuração publicada — Codex / GPT-6
- Plano da correção: confirmar o destino sem expor segredos, reproduzir a carga de ambiente em um diretório temporário, cobrir os comandos documentados com teste sem rede, substituir --run por execução direta e entregar ao humano os comandos corretos antes da validação remota.
- O humano informou que o Render iniciou após corrigir o comando de build e o AUTH_SECRET. A URL fornecida respondeu /health 200 e /api/public/config com environment=demo em consulta independente.
- A primeira tentativa humana de migration parou antes de conectar porque .env.demo não existia. Foi criado um modelo local ignorado pelo Git, com DATABASE_URL, AUTH_SECRET e chave pública vazios para preenchimento pelo humano com os valores dos painéis. Nenhuma migration remota foi executada pela ferramenta e nenhum segredo foi registrado neste documento.
- Diagnóstico posterior confirmou que .env.demo aponta ao projeto Supabase informado, mas nenhuma tabela existe em public ou drizzle. Uma reprodução isolada confirmou que node --env-file=.env.demo --run ignora o arquivo no Node 26.13.1; a chamada direta carrega o ambiente correto. Assim, os sucessos anteriores e ADMIN_EXISTS não comprovaram a preparação remota. O roteiro foi corrigido para invocar os scripts diretamente; testes executam esses comandos com configuração temporária inválida, sem acessar banco ou rede.

Checkpoint da seleção
- Sugestões automáticas após duas letras e pausa de 300 ms, com cancelamento da busca anterior e nova tentativa em falha.
- Seleção mostra uma identificação única, com troca pelo teclado e foco preservado. A escolha por turma fica como alternativa e os recentes somem enquanto se digita.
- Os 14 e2e existentes passaram após adaptar o fluxo; um novo cenário passou cobrindo debounce, limite mínimo, seleção sem repetição e troca pelo teclado. pnpm check passou com 186 testes e build, e pnpm audit sem vulnerabilidades. A revisão visual confirmou a identificação única. Entrada manual adiada e revisão fechada em novo merge, preservando a tag original.

Verificação do Bloco 4 original

- Registro em três telas, listas e filtros, detalhe, histórico, correção, responsável, anotações, retorno, estados, exclusão lógica e configuração SIGE concluídos.
- Matriz das rotas, isolamento entre professores, edição em 24 horas, idempotência concorrente, filtros por fuso, ordenação de retornos e auditoria cobertos pela API.
- Busca por POST autorizada e integrada, com até 20 resultados mínimos, acentos, caixa e erro de digitação. Mudar o termo cancela a requisição anterior e limpa os resultados.
- Seed conferido com AVALIACAO: terceiro atraso, conflito, mal-estar, registro positivo e caso grave com anotação e retorno.
- Verificação final: 186 testes Vitest, build, 14 e2e com axe e auditoria sem vulnerabilidades. O fluxo de referência do professor usa três telas e oito interações.
- Checkpoints: 5696a63, 64e222a, e85f02c e 2bd90c9. Sem novas dependências. O diário abaixo registra as correções e a decisão D-005.

---

## 2. Mapa de blocos

| Bloco | Nome | Status | Ferramenta / modelo | Data | Tag |
|---|---|---|---|---|---|
| 0 | Base do projeto | ✅ concluído | Codex / GPT-6 | 2026-12-07 | `block-00-done` |
| 1 | Modelo de dados mínimo | ✅ concluído | Codex / GPT-6.1-sol | 2026-12-07 | `block-01-done` |
| 2 | Login, permissões e auditoria | ✅ concluído | Codex / GPT-6.1-sol | 2026-12-07 | `block-02-done` |
| 3 | Fundação da interface | ✅ concluído | Codex / GPT-6.1-sol | 2026-12-07 | `block-03-done` |
| 4 | Ocorrências com acompanhamento (caso fictício completo) | ✅ concluído | Codex / GPT-6 | 2026-12-07 | `block-04-done` |
| 5 | Publicação de demonstração (Supabase + Render) | ✅ concluído e validado na URL pública | Codex / GPT-6 | 2026-12-08 | `block-05-done` |
| 6 | Alunos, turmas, transferência e importação CSV | ✅ concluído, incluindo entrada manual aprovada | Codex / GPT-6 | 2026-12-08 | `block-06-done` |
| 7 | Documentos em PDF com verificação (inclui Relatório/Ata) | ✅ código concluído; publicação pendente | Codex / GPT-6 | 2026-12-08 | `block-07-done` |
| 8 | Atestados | ✅ código concluído; publicação pendente | Codex / GPT-6 | 2026-12-08 | `block-08-done` |
| 9 | Modo offline e sincronização (condição confirmada) | ✅ código concluído; publicação e aparelho físico pendentes | Codex / GPT-6 | 2026-12-11 | `block-09-done` |
| 10 | Aviso de possível duplicidade | ✅ código concluído; publicação e aparelho físico pendentes | Codex / GPT-6 | 2026-12-11 | `block-10-done` |
| 11a | Spike da transcrição por voz | ⏭️ bancada preservada; avaliação por arquivos dispensada pelo humano em D-007 | Codex / GPT-6 | 2026-12-11 | |
| 11b | Transcrição direta e sugestão de escrita (D-007) | ✅ funcionamento confirmado pelo humano; revisão visual testada, deploy pendente | Codex / GPT-6 | 2026-12-11 | `block-11-done` + `block-11-ux-done` |
| 12 | Painel da coordenação | ✅ código concluído; migration/deploy humanos pendentes | Codex / GPT-6 | 2026-12-12 | `block-12-done` |
| 13 | LGPD, backups, métricas, ajuda e portão para dados reais | ✅ implementação técnica concluída; publicação e portão real pendentes humanos | Codex / GPT-6 | 2026-12-12 | `block-13-done` |

Legenda: ⬜ não iniciado · 🟡 em andamento · ✅ concluído · ⏸️ aguardando o humano · ⏭️ pulado por decisão (anote o motivo)

---

## 3. Como o sistema está implementado (visão viva)

### Revisão visual e rotina escolar

Revisão pós-plano autorizada pelo humano: rodapé separado com privacidade e identificação discreta de teste; ajuda/conexão em faixa própria; navegação em botões e ações explícitas nas listas. Casos têm Resumo, Acompanhamento e Histórico em rotas distintas, com retorno explicado. Avisos internos em /avisos isolam os registros do próprio professor e acrescentam pendências existentes para gestão; estatísticas agregadas em /painel/estatisticas exigem dashboard.view, têm período de até 366 dias e fuso escolar. Atestados contam pelo primeiro dia do afastamento. Novas consultas usam transação/auditoria e no-store, sem cache offline nem mudança na matriz de permissões. Escola/documentos de exemplo e seed de alunos sem títulos mantêm dados fictícios. db:demo:presentation corrige somente nomes exatos do seed antigo e preserva cadastros alterados, anonimizados, vínculos e retratos emitidos. Veja docs/visual-review.md.

> Quem chega depois lê **isto** antes do código. Preencha e corrija conforme os blocos avançam; atualize só o que mudou.

### Como rodar
Node.js 26, pnpm 10.34.9 e Docker Compose v2. Copie `.env.example` para `.env`. Rode `pnpm install`, `pnpm db:up` e `pnpm dev`. Acesse `http://127.0.0.1:5173`. `pnpm build` seguido de `pnpm start` serve a compilação pelo Fastify. Passos detalhados no [README](../README.md).

### Estrutura de pastas
`apps/api` contém o Fastify e a configuração de ambiente, `apps/web` contém o React com Vite e `packages/shared` contém o contrato Zod. `scripts` reúne os comandos de banco, `e2e` contém o teste no navegador e `.github/workflows/check.yml` define a verificação do GitHub Actions.

### Banco de dados

O Bloco 13 acrescenta usage_metrics e storage_deletions: dezesseis tabelas em sete migrations. A fila contém somente chave opaca/instante, é criada junto da remoção lógica do conteúdo pessoal e tratada fora da transação após commit; até vinte objetos por tentativa, interrompendo após falha/orçamento, sem somar timeouts de todo o lote. Retenção é settings.retention, padrão enabled:false/days:null. Triggers impedem reativar/reidentificar aluno anonimizado e conteúdo ligado aos registros antigos; documentos têm exceção estrita só para remover nome/corpo/digest e revogar após anonimização, preservando a imutabilidade nos demais casos. Dados de escola/verificação continuam mínimos; não há restauração por UI.
O Compose define PostgreSQL 17 com volume persistente e porta 5432 em `127.0.0.1`. Os bancos locais são `coordenafacil_dev` e `coordenafacil_test`. O schema Drizzle fica em `apps/api/src/db/schema.ts` e as migrations em `apps/api/src/db/migrations`. As tabelas da fatia vertical são users, sessions, students, school_classes, enrollments, occurrence_types, occurrences, occurrence_notes, audit_log e settings. O Bloco 2 acrescentou login_throttles.

As migrations criam as extensões pg_trgm e unaccent, resolvem o schema real de cada extensão e criam o índice GIN sobre `normalize_name(full_name)`. A função normaliza acentos e caixa. A busca usa word_similarity com limiar 0,3, comparando o termo com trechos do nome completo, limitada a 20 e ordenada por relevância, nome e id. Mudanças futuras no dicionário unaccent exigem revisar o índice. Matrículas validam o período e permitem apenas uma linha ativa por aluno. A matrícula administrativa do aluno é única quando preenchida.

Os Blocos 7 e 8 acrescentam issued_documents, medical_certificates e files, totalizando catorze tabelas. RLS está habilitado em todas, sem políticas. As migrations revogam privilégios dos papéis anon/authenticated quando existem. O registro de auditoria bloqueia UPDATE, DELETE e TRUNCATE por trigger. issued_documents preserva os campos e o payload por trigger, permitindo apenas revogação definitiva. O executor serializa migrations com advisory lock na conexão única do pool e usa transações do Drizzle.

`db:reset` recria apenas o banco de desenvolvimento no Docker local, aplica migrations e referências. `db:seed:reference` adiciona apenas tipos e configurações ausentes, preservando ajustes da escola. `db:seed` cria dados pt-BR fictícios com Faker, IDs estáveis e senha argon2id. A transação e o advisory lock permitem repetir o seed e preservam dados existentes. SIGE, anexos e voz começam desativados. O prazo de retenção permanece pendente de definição com a escola.

### Autenticação, permissões e auditoria
O módulo `apps/api/src/auth` implementa login, consulta da sessão, logout e troca de senha. O cookie session é HttpOnly, SameSite=Lax e Secure fora de development. O token aleatório de 32 bytes fica somente no cookie e seu SHA-256 é guardado em sessions. A expiração absoluta é de 12 horas, com 2 horas de inatividade. As constantes e o relógio injetável ficam em auth/service.ts.

O token CSRF é derivado do token de sessão e retornado no login e em auth/me. O login exige `x-csrf-token: login` e os demais POSTs exigem o token CSRF da sessão, comparado em tempo constante. O servidor mantém CORS fechado. Contas com must_change_password podem apenas consultar a sessão, trocar a senha e sair. A troca rotaciona a sessão e invalida todas as anteriores.

As senhas usam argon2id, mínimo de 10 caracteres úteis e uma lista embutida de senhas comuns em auth/password.ts. Login inválido e conta desativada retornam o mesmo código INVALID_CREDENTIALS. Cinco falhas por conta/IP geram espera inicial de 15 minutos, crescente até 24 horas. A migration 0002 cria login_throttles com RLS e revogação condicional, persistindo somente HMAC do par conta/IP, contagem e prazo de bloqueio. Um login bem-sucedido limpa o bloqueio desse par. O limite adicional por IP é de 20 tentativas por minuto.

A matriz de permissões, os contratos públicos e as ações oficiais de auditoria estão em packages/shared/src/auth.ts. O servidor usa policies/can, requireAuth e requirePermission. O preHandler confere o papel e os serviços de ocorrências conferem autoria e prazo no recurso carregado, sob lock e dentro da transação. As rotas de gestão em modules/users permitem listar, criar, desativar e redefinir senha somente pela direção. A senha provisória aparece na resposta de criação ou redefinição. Desativação e redefinição invalidam as sessões existentes.

`pnpm admin:create` lê ADMIN_NAME e ADMIN_EMAIL do ambiente, cria a primeira direção e exibe a senha provisória uma vez. Uma transação com advisory lock impede duas criações iniciais concorrentes. As contas fictícias de demonstração já têm uma direção.

O serviço audit/logAudit valida a estrutura e os metadados com Zod. Login, logout, falhas de login, troca de senha, criação, listagem, desativação e redefinição são auditados. As mudanças de banco e seus eventos compartilham transações. Falhas de login são confirmadas na transação antes do retorno 401. A API retorna erros estáveis e genéricos. Pino usa redação de segredos e dados pessoais, serializers mínimos e logging automático de requisições desativado. Helmet está habilitado.

### API

Bloco 13: modules/privacy e modules/operations implementam exportação de um aluno JSON/PDF (com arquivos incorporados), anonimização, prévia/configuração/execução da retenção, repetição da remoção externa, auditoria paginada e métricas. Catálogo tem dez novas rotas cobertas por sessão/matriz/CSRF. Direitos/auditoria/exportação de métricas exigem direção; só quem registra ocorrência inclui medição. Leituras sensíveis e mudanças são auditadas na mesma transação; falha antes de commit reverte, e falha posterior da consulta da fila não transforma remoção confirmada em falso erro de domínio. Exportação usa visão consistente, lock compartilhado do aluno e limites explícitos de volume sem truncar; não inclui credenciais de funcionários/outro aluno por associação.

O Bloco 12 acrescenta modules/dashboard e contratos shared/dashboard.ts: GET /api/dashboard, GET /api/dashboard/list?kind=...&page=..., GET /api/students/:id/timeline?page=... exigem dashboard.view (coordenação/direção). POST /api/dashboard/settings exige direção/CSRF e aceita repeatThreshold (1–100) e overdueDays (1–365). Os limites ficam na chave dashboard_limits, padrão 3/7. Agregados geram dashboard.view sem conteúdo/contagens em meta; listas/histórico auditam cada entidade devolvida e a leitura do aluno. Falha de auditoria bloqueia a resposta/reverte a configuração. Todas as consultas privadas continuam no-store, sem cache offline.

Contadores e listas compartilham uma relação SQL; resposta usa repeatable read para consistência entre contagem/página. Ocorrências por situação não têm recorte temporal. Reincidência inclui qualquer situação pela data do fato em trinta dias do calendário escolar (hoje + 29 anteriores até agora), com N inclusivo; atestados usam created_at em sete dias (hoje + seis até agora). Graves não resolvidos alertam só após prazo estritamente maior em períodos de 24 horas desde created_at; sem responsável também exclui resolvidos. SIGE condicional inclui graves sem lançamento, inclusive resolvidos. Todos excluem removidos/retirados. Histórico usa UNION ALL de ocorrências por occurred_at e atestados por created_at, ordenado por data/id/tipo, vinte por página; não leva relato, observações ou anexos. Migration 0005 acrescenta três índices parciais (data de ocorrência ativa, tipo/data de grave pendente, data de cadastro de atestado ativo) e limites ausentes, preservando dados/configurações. Não há dependência nova.

O Bloco 4 registra os módulos occurrences e students. GET /api/students/lookup expõe somente id, nome e turma atual, com turmas e recentes. POST /api/students/search recebe q no corpo, com 2 a 200 caracteres, e devolve até 20 alunos mínimos com auditoria de leitura. Todos os papéis podem ler esses dados mínimos. Ocorrências têm opções, criação idempotente, lista paginada de 50 itens, detalhe, correção, assumir para a conta atual, data de retorno, anotação, estados e exclusão lógica. SIGE começa desligado e somente a direção muda a configuração. O README descreve as rotas e entradas. Listas auditam cada ocorrência devolvida; leituras e alterações compartilham a transação com a auditoria. A repetição concorrente de criação serializa pelo id; alterações e checagens por recurso usam FOR UPDATE.
`GET /health` é público. GET /api/public/config é público e informa somente o ambiente. O login POST /api/auth/login é público com cabeçalho CSRF. GET /api/auth/me, POST /api/auth/logout e POST /api/auth/password exigem sessão. GET e POST /api/users, POST /api/users/:id/deactivate e POST /api/users/:id/password-reset exigem direção. Todos os POSTs exigem CSRF. Rota API desconhecida exige sessão e então devolve NOT_FOUND. O README contém os corpos de entrada e um exemplo completo em PowerShell.

### Interface

Bloco 13: /administracao oferece dados de aluno, auditoria, métricas e retenção; a direção acessa a exportação/anonimização no cadastro do aluno. Janela irreversível tem conteúdo rolável focável, botões inteiros a 390 px/200% e cancelamento desabilitado durante execução. Ajuda por tela principal usa disclosure e dica da primeira visita da aba, sem preferências pessoais novas persistidas. /privacidade é público e identificado como rascunho. A medição do cadastro usa relógio monotônico, sem aluno/conta/texto; fica em memória, tenta ao reconectar com a tela aberta e pode perder/repetir amostras sob falha de rede, conforme docs/tcc-metrics.md. Nenhum resultado sensível novo entra no cache offline.

O painel /painel tem números grandes, dois grupos de contadores e links para /painel/:kind. O início de gestores mantém cinco cartões (registro, painel, alunos, atestados, documentos) e oferece acompanhamento/retornos como links secundários. /alunos/:id/historico agora mostra ocorrências e atestados juntos, sem repetir identificação/link para o próprio histórico em cada linha. Listas têm vinte itens/página e abrem o detalhe protegido. Limites dos alertas ficam recolhidos e disponíveis só à direção. Mudar grupo/aluno remonta a página e reinicia a paginação; outra conta descarta os dados em memória. O painel exige internet.

O Bloco 4 acrescenta /ocorrencias/nova, /ocorrencias, /ocorrencias/:id, /ocorrencias/:id/corrigir, /meus-retornos e /alunos/:id/historico. O assistente mantém o id UUIDv7 e os dados do envio em memória para repetir a criação com segurança após resposta incerta. Horários e atalhos de retorno usam o fuso informado pelo servidor, com validação de datas locais inexistentes. A leitura sensível fica no estado da página montada, sem persistência ou cache compartilhado entre contas. O início habilita registrar e consultar para professores e adiciona registro, acompanhamento e retornos para gestores, mantendo o limite de cinco cartões.
React Router também controla /entrar, /trocar-senha, /, /sem-permissao e a página não encontrada. Os cartões futuros permanecem desabilitados e identificados. A rota /usuarios verifica a permissão e mostra a página de acesso negado para os demais papéis. A gestão visual de usuários será construída na etapa correspondente.

O cliente lib/http.ts usa fetch na mesma origem, valida respostas com Zod, envia CSRF em POSTs e notifica expiração. lib/session.tsx mantém sessão e formulários somente em memória, mostra aviso um minuto antes do prazo e abre nova entrada em diálogo ao expirar. O formulário permanece montado para a mesma conta. Outra conta remonta a página. Sair e recarregar descartam os campos.

O Bloco 6 habilita Alunos e turmas para secretaria, coordenação e direção. A revisão de /alunos limita a dez por página e procura por nome, turma atual e situação no servidor, antes de paginar, usando POST /api/students/list sem nomes na URL. Cada item mostra turma e acesso explícito a Editar aluno, que abre /alunos/:id/editar com o formulário ativo. Os filtros ficam em contexto React por conta/papel e sobrevivem à volta da edição, sem persistência no navegador. /alunos/novo, /alunos/:id e /turmas mantêm cadastro, edição, inativação/reativação e transferência com histórico. /alunos/importar apresenta escolher arquivo, revisar e confirmar; aceita CSV do Excel com limites e preserva o arquivo somente em memória. A lista devolve somente identificação e turma; contatos/nascimento ficam no detalhe protegido. O modelo público contém apenas o cabeçalho. As rotas novas e seus corpos estão no README; GET /api/students/:id/details evita colisão com a antiga busca exclusivamente por POST.

Na ocorrência, coordenação e direção também podem digitar nome e escolher a turma no primeiro passo. O cadastro mínimo é criado junto com a ocorrência somente no terceiro passo, com aluno, matrícula e auditoria na mesma transação. Identificadores estáveis protegem a repetição de um envio com resposta perdida. Cadastros com nome/turma iguais são oferecidos para escolha explícita; criar um homônimo exige marcar que é outra pessoa. O professor continua usando somente a busca de alunos cadastrados.

TanStack Query controla a abertura. A aplicação consulta /health e GET /api/public/config com limite de cinco segundos. A falha mantém a tela de recuperação e novas tentativas. O endpoint público devolve apenas o ambiente e participa da matriz automática de rotas. Login e auth/me também devolvem idleExpiresAt para o aviso de inatividade. A faixa de demonstração acompanha todas as telas.

Os componentes estão em apps/web/src/components. Os tokens de cor e espaçamento usam CSS e Tailwind. A fonte Atkinson Hyperlegible Next é local, com base 18 px. A preferência de 100% a 200% é o único dado persistido em localStorage. Foco de página é aplicado no layout para preservar a navegação imediata pelo teclado. A checklist e as razões de contraste ficam em docs/ux-checklist.md.

Todos os textos estão em strings/pt-BR.ts. O teste AST de JSX acusa texto visível ou rótulo fixo fora desse dicionário. O Vite encaminha health e API ao Fastify em desenvolvimento. O serviço compilado serve HTML, manifesto e service worker com no-store, e os assets versionados com cache longo.

### Documentos em PDF

Contratos estão em shared/documents.ts, API em modules/documents e telas em pages/documents.tsx e document-settings.tsx. Matrícula, comparecimento e Relatório/Ata usam textos parametrizados sem eval/HTML. A direção edita nome, cidade, direção, cabeçalho, logo opcional e modelos. A Ata padrão permanece marcada como modelo provisório. Documentos e o atalho na ocorrência estão habilitados; usuários futuros continuam identificados como indisponíveis, mantendo cinco cartões principais no início.

O assistente tem modelo, dados e prévia. O servidor assina a revisão por 15 minutos, vinculada ao ator, conteúdo e retrato dos dados. Emissão é idempotente por UUIDv7 do navegador e digest técnico, com lock por id e auditoria transacional. O payload imutável guarda texto, escola, referência/hash do logo, data e código de 128 bits; reimpressão usa apenas esse retrato. PDFKit gera A4 em memória com fonte Atkinson embutida, data pt-BR, assinaturas e QR. Não há armazenamento de PDFs no disco. Reimpressão, consulta, emissão e revogação geram auditoria sem conteúdo.

GET /api/verify/:code é uma exceção pública explícita à sessão, com limite de trinta acessos por minuto/IP e no-store. Retorna somente kind, issuedAt, schoolName e status; /verify/:code mostra os mesmos quatro dados. Secretaria não emite, lista ou baixa Ata. Coordenação/direção revogam; revogação impede novas reimpressões e não pode ser revertida. A lista privada usa vinte documentos por página.

Logo PNG é validado por magic bytes, CRC, tamanho e pixels e reencodado sem metadados. Em demo/production vai somente para bucket privado do Supabase via fetch no servidor, com chave service_role legada; em development pode usar uploads/school-logos. O banco guarda somente UUID e SHA-256. A emissão sem logo dispensa configurar Storage. Objetos antigos permanecem para reimpressão; imagem ausente ou alterada é recusada. A configuração e validação do bucket publicado são tarefas humanas em docs/deploy.md; os testes do adaptador simulam HTTP e os da regra usam memória, sem serviços remotos.

GET /api/students preserva o contrato original de até cem registros para a interface antiga em cache. A lista nova continua em POST /api/students/list, com dez por página e filtros globais. O teste da compatibilidade falhou antes da correção e passou depois. A ação exata da falha relatada pelo humano ainda não foi informada, portanto essa correção não confirma a causa daquele relato.

### Atestados

O Bloco 8 acrescenta medical_certificates e files, totalizando catorze tabelas com RLS sem políticas e revogação condicional de privilégios. Não existem campos de CID/diagnóstico. O registro tem aluno, período inclusivo e observação até duzentos caracteres; ids UUIDv7 e digest técnico tornam o envio idempotente. Dados e eventos de auditoria são transacionais. A lista retorna identificação, período e indicação de arquivo, sem notas, com dez por página e filtros por aluno, turma atual e sobreposição do período. Exclusão é lógica, auditada e bloqueia detalhe/download.

shared/certificates.ts define contratos; modules/certificates reúne regras, validação e rotas; storage/file-storage.ts define FileStorage e drivers. Secretaria, coordenação e direção podem registrar/ver/excluir; professor é recusado no servidor. Direção controla certificate_attachment_enabled, falso por padrão. Sem anexos, /atestados/novo tem Aluno, Datas e Salvar. Com anexo, inclui uma etapa extra opcional com aviso de saúde, câmera/seletor, compressão em canvas, prévia, giro e remoção. Anexos desativados são recusados antes do armazenamento. Meus retornos permanece em link secundário no início, mantendo cinco cartões principais para gestores.

Os atalhos Hoje/+1 dia/+2 dias/+3 dias são distintos: Hoje define início/fim na data atual da escola; os demais somam dias à data inicial, sem descontar o primeiro dia. Por exemplo, início em 08/12 e +1 dia termina em 09/12. O texto explica essa soma; as datas inicial e final continuam incluídas no período registrado. Outro período foca o primeiro calendário e aceita datas livres; voltar da revisão preserva o preenchimento. O aviso sobre anexos desligados orienta a habilitação pela direção, além da preparação de Storage no Render/Supabase.

JPEG/PNG/WebP são identificados pelo conteúdo, decodificados por sharp com limite de vinte milhões de pixels, orientados, reduzidos até 1600 px e reencodados em JPEG qualidade 80 sem EXIF. PDF é validado por pdf-lib, limitado a cinquenta páginas e sem senha, com retirada de ações automáticas/metadados básicos do documento. Entrada e saída são limitadas a 5 MB. Nenhum nome original é guardado. O Storage usa chave UUID aleatória, MIME normalizado, tamanho e SHA-256. Download é autenticado/auditado, attachment + nosniff + no-store; objetos não são servidos como estáticos. Desligar novos anexos mantém consulta dos arquivos anteriores pelos papéis autorizados.

Driver local usa disco privado apenas em development/testes. O Supabase usa bucket privado separado, chave secreta moderna via apikey ou service_role legada somente no servidor, sem fallback local em demo/production. Contrato local sempre roda; contrato remoto só é criado com SUPABASE_TEST_* explícitas e não está configurado nesta sessão. E2E usa o servidor compilado e o driver Supabase com preload exclusivo de teste, simulando HTTP de Storage para host fictício. Produção não carrega esse módulo. Novos arquivos são limpos após rollback confirmado; se a confirmação do commit se perder ou o banco ficar indisponível, o objeto privado é preservado até confirmar o estado, evitando remover arquivo já cadastrado. Reconciliação de resíduos não referenciados integra a futura rotina de retenção do Bloco 13.

### Testes
`pnpm check` executa Biome, tipos, Vitest e build. Os testes de integração de `src/db/model.test.ts` usam PostgreSQL real. Criam bancos descartáveis com prefixo `coordenafacil_test_` e removem somente esses bancos ao final. A conexão-base de teste exige host local e nome `coordenafacil_test`, com usuário capaz de criar bancos. As mesmas verificações rodam com extensões em public e extensions. Os testes cobrem integridade, RLS, revogação condicional de privilégios, auditoria imutável, busca, rollback e repetição dos seeds, senha e migrations concorrentes. As simulações de papéis anon/authenticated são revertidas em transação.

Para um arquivo, use `pnpm --filter @coordenafacil/api test src/db/model.test.ts`. O helper apps/api/test/database.ts disponibiliza bancos temporários para novas suítes. A matriz de papéis e ausência de sessão é gerada nas suítes auth/auth.test.ts e modules/occurrences/occurrences.test.ts, esta última cobrindo também students. Um teste compara o catálogo completo com as rotas registradas para detectar rotas sem cobertura. Todos os papéis podem consultar alunos mínimos; a busca POST também exige CSRF. policies/policies.test.ts cobre todas as ações e papéis, inclusive autoria, janela de edição e retirada por possível duplicidade. A API executa arquivos de teste em sequência para evitar disputa entre hashes Argon2 reais, preservando os parâmetros, asserções e prazos dos testes. `pnpm e2e` verifica o serviço compilado no navegador.

### Publicação (Supabase + Render)

Bloco 13: backup/restore por Node com wrappers .sh e alternativa PowerShell, sem SDK novo. pg_dump/pg_restore 17 copiam schemas da aplicação e os objetos privados; AES-256-GCM/scrypt autentica o pacote inteiro antes de restaurar. Requer manutenção confirmada pelo operador, sem escrita concorrente, destinos vazios, tmp privado/volume criptografado em uso real e chave fora do Git/serviço web. Teste local compara linhas das dezesseis tabelas, conteúdo do arquivo, RLS e auditoria imutável. scripts/runtime-role.sql concede somente DML necessário, audit_log/usage_metrics SELECT/INSERT e nenhuma propriedade/DDL; BYPASSRLS é necessário à arquitetura sem políticas e sua viabilidade Supabase continua pendente. CI usa as ferramentas 17 do contêiner PostgreSQL e verifica sintaxe dos wrappers. render.yaml permanece demo/free; render.production.yaml é somente template pago separado, dependente das aprovações do portão.

Preparação local do Bloco 5 concluída e testada. render.yaml define um único Web Service gratuito em Virginia, Node 26, pnpm 10.34.9 instalado no build, APP_ENV=demo, NODE_ENV=production, HOST=0.0.0.0 e STORAGE_DRIVER=supabase. DATABASE_URL e AUTH_SECRET são preenchidos no painel com sync:false. O serviço acompanha a branch do Blueprint, com auto deploy desligado. O build inclui dependências de desenvolvimento para compilar; o início usa node apps/api/dist/server.js. Migrations e seed são comandos explícitos. O serviço não cria contas nem executa migrations ao subir.

O roteiro docs/deploy.md orienta GitHub, Supabase, pooler de sessão com SSL, conta inicial, seed, Data API desativada, configuração Render, retomada e verificação. O humano publicou origin/block-05-demo-deploy no GitHub. URL do Render e região efetiva do Supabase ainda estão pendentes. Nenhuma credencial foi solicitada pela conversa ou salva no repositório. Não há upload neste bloco; não foi adicionada chave de serviço ou bucket.

pnpm check:exposure usa SUPABASE_URL e SUPABASE_ANON_KEY do ambiente, aceitando somente chave pública anon ou publishable e host HTTPS do Supabase. Valida a chave pela configuração pública antes de testar as onze tabelas. Faz leituras limitadas de id/key, recusa redirecionamentos e falha em exposição, acesso mesmo vazio, chave inválida, falha de rede ou resultado inconclusivo. O teste compara o inventário com o schema. Conteúdo, URL e chaves não são impressos. Essa verificação não adiciona Supabase Auth ao aplicativo.

E2E_BASE_URL seleciona somente e2e/published.spec.ts. O setup exige ambiente demo antes das ações e não abre banco nem executa migrations. Os dois cenários reutilizam e2e/flows/occurrence-case.ts, com o caso completo e a busca com acentos/erro. Traces ficam desligados no modo remoto. Sem E2E_BASE_URL, os mesmos cenários rodam no PostgreSQL local junto da suíte normal. E2E_TEACHER_EMAIL, E2E_COORDINATION_EMAIL e E2E_PASSWORD podem fornecer credenciais fictícias específicas; e-mails são limitados ao domínio demo.example.

A aplicação mostra a recuperação de conexão quando o casco já carregou. Na primeira visita observada após quinze minutos sem acesso da ferramenta, O sistema está acordando apareceu e o login ficou pronto em cerca de 4,1 segundos. Em outras visitas, o Render ainda pode exibir sua própria página antes de entregar o HTML. Não há pings para manter serviços acordados.

### Offline, duplicidade e voz
VitePWA gera o manifesto e o service worker com runtime Workbox embutido. O precache contém HTML, JavaScript, CSS, fontes WOFF2 e ícone. Navegações para API e health são excluídas do fallback, e não há cache de respostas da API. O humano confirmou internet instável em 11/12 e autorizou o Bloco 9. offline/database.ts usa Dexie 4.4.7, duas tabelas (context e queue), contexto mínimo por usuário e uma geração mantida entre abas da mesma conta. A fila tem 50 itens/25 MiB de JSON UTF-8 incluindo base64, referências até 5 MiB, estados obrigatórios, leases de três minutos e backoff de um segundo até cinco minutos. Recibos de sucesso removem o conteúdo e ficam limitados a vinte. SHA-256 para repetição é calculado fora da transação; rede/compressão também ficam fora, conforme [Dexie — transações](https://dexie.org/docs/Dexie/Dexie.transaction()).

GET /api/sync/bootstrap oferece somente alunos/turmas mínimos e opções de criação por papel; não guarda autores, contatos ou e-mail. POST /api/sync/push aceita até dez envelopes/8 MB e responde por item, rejeitando autoria diferente da sessão e payload inválido sem impedir os demais. Os serviços existentes preservam política, validação, auditoria e idempotência; ocorrências novas recebem origin=offline_sync. Não há migration ou variável nova. auth.test mantém o catálogo de todas as rotas e a suíte sync.test cobre os quatro papéis.

offline/runtime.ts prepara as referências ao abrir com internet, tenta enviar ao abrir/retomar a rede/Enviar agora e só acessa a rede por timer quando existem itens elegíveis. Sessão e CSRF são verificados novamente na volta da rede mesmo sem pendências e antes de enviar, sem persistir token, senha ou cookie no IndexedDB. Reabrir offline usa identidade mínima da última conta dentro das datas de expiração, mantendo o bloqueio de sessão existente. O perfil já preparado também permite abrir quando navigator.onLine é verdadeiro mas o servidor está inacessível; sem perfil prévio permanece a tela de despertar/login online. Só três recursos de opções/lookup e a busca mínima têm fallback local; listas, detalhes, PDFs e downloads continuam online. O envio exige o app aberto, sem Background Sync nem pings para manter o Render ativo. Na troca obrigatória de senha, pendências da mesma conta ficam preservadas e continuam sendo contadas para o aviso de logout; outra conta e computador compartilhado apagam os dados anteriores, com exclusão serializada antes de preparar um contexto novo.

Login oferece computador compartilhado, que desliga o armazenamento offline; saída e troca de conta limpam fila/referências, e pendências exigem confirmação antes de sair. Logout offline limpa o aparelho e deixa somente um marcador sem credencial para revogar a sessão no servidor ao reconectar. O cookie HttpOnly só pode ser revogado online, e o marcador impede reabertura automática da conta antes disso. O navegador pode remover armazenamento local, uma limitação documentada pela [MDN — cotas e remoção](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria); a aplicação só confirma chegada à escola depois da resposta do servidor.

O Bloco 10 detecta possível duplicidade na criação online e no mesmo serviço usado pela sincronização: aluno, dia no fuso da escola, outro autor e registro ativo. Advisory lock transacional por UUID normalizado/dia serializa conexões independentes; ambos os registros recebem possible_duplicate. Não compara nem expõe relato ou tipo. O autor recebe só motivo neutro e suas próprias informações; eventos automáticos de sinalização são omitidos da linha do tempo de professores para não revelar outro ator. Coordenação/direção veem selo nos dois registros. Retentativa do mesmo id retorna o registro existente sem reabrir a decisão.

POST /api/occurrences/:id/duplicate-review aceita keep/later e POST /api/occurrences/:id/withdraw retira logicamente com withdrawn_duplicate. Ambas exigem sessão, CSRF, papel permitido, autoria e flag, inclusive para gestores, com auditoria na transação. Manter limpa somente a própria flag; adiar mantém; retirar altera somente o próprio registro. A interface oferece as três escolhas na confirmação/detalhe. Após sincronizar, o recibo segue synced e sem conteúdo, guardando somente motivo neutro até a decisão, com link para conferir após reabrir. O cabeçalho x-occurrence-review=1 habilita os campos novos; clientes antigos preservam o contrato anterior. Nenhuma migration, variável ou dependência nova. Voz permanece em bloco futuro.

Os e2e locais usam uma fixture que atribui endereço fictício reservado por caso no cabeçalho do proxy, separando clientes sintéticos para o limite de login sem alterar a proteção de produção. Verificações publicadas mantêm os cabeçalhos reais.

O Bloco 11a acrescenta uma bancada Vite separada em apps/web/spikes/dictation, iniciada por pnpm --filter @coordenafacil/web spike:dictation na porta 5175. Não há rota do aplicativo, API/banco/login ou importação no build/PWA. Transformers.js 4.3.2 fica em devDependencies; modelos tiny/base/small com revisões fixadas só são baixados após ação explícita. Arquivos locais são decodificados em memória para mono/16 kHz e transferidos ao Worker. O Worker só permite downloads GET sem corpo/query nos hosts de modelos/runtime, sem upload de áudio ou relato. Cancelar e timeouts encerram o Worker.

A bancada mede WER ponderada, carga, tamanho reportado dos arquivos, fator de tempo real e heap JS observado quando disponível. Há distinção explícita entre tamanho dos arquivos e tráfego, cache parcial e completo, heap e memória total; ausência é null. Exportação contém IDs numéricos e métricas, sem nome de arquivo/referência/transcrição/áudio. Roteiro e limiares prévios estão em docs/spike-dictation.md. Smoke com tiny real/silêncio sintético verificou integração sem upload, mas não precisão. O humano dispensou a avaliação por arquivos em D-007 e pediu uso direto com API gratuita; a bancada passou a ser opcional, sem simular avaliação empírica ausente. A decisão revisada está no ADR 0001.

O Bloco 11 revisado integra Groq Free somente por servidor em demo/development, com Whisper large v3 turbo para voz e gpt-oss-20b para escrita. Chave GROQ_API_KEY e flag dictation_enabled (direção, padrão desligado) são necessárias; production permanece indisponível até avaliação específica de tratamento/transferência. Não há SDK, migration, bucket ou modelo local novo no aplicativo. GET /api/occurrence-assistant/options e POST /settings, /transcribe e /improve usam sessão/CSRF e políticas centrais; professor/coordenação/direção usam a assistência, somente direção configura. As respostas nunca devolvem a chave ou erros brutos do provedor.

A revisão visual integra Falar relato (ícone e texto) ao label do campo, sem painel/título separado. A descrição continua controlada no formulário, inclusive sem IA; TextArea recebe uma ação opcional junto ao rótulo, sem aninhar botão dentro do label. Melhorar escrita aparece como ação discreta só com texto e abre janela nativa editável com Usar este texto/Manter meu texto. Escape mantém o original e fecha; aplicar/fechar devolve o foco ao relato. Ações da janela permanecem visíveis no aparelho com letra ampliada, enquanto o conteúdo pode rolar. O aviso externo é curto e visível; estados e erros são contextuais. Rotas, hooks de captura e regras existentes foram preservados.

No passo 2, Falar relato usa MediaRecorder com permissão, limite de sessenta segundos, parar/cancelar e descarte de recursos ao terminar, ocultar a página, navegar ou perder sessão. O áudio é convertido em memória para WAV PCM mono/16 kHz de 1–60 s, validado na API, encaminhado à Groq e descartado; não vai a disco, banco, Storage, cache ou fila offline. O aviso informa processamento externo. O texto acrescenta ao relato atual, sem sobrescrevê-lo, e segue editável até a revisão/salvamento normal. Sem microfone/suporte/permissão/rede, a digitação permanece. A gravação precisa de HTTPS ou localhost e hardware de microfone; a melhoria da escrita funciona também em texto digitado.

Melhorar escrita envia só o relato fornecido, sem dados adicionais do aluno/turma ou outro caso. Exibe sugestão editável e escolhas Usar este texto/Manter meu texto; se o original mudar durante a chamada, aplicar a resposta antiga fica bloqueado. O prompt exige preservar fatos, números, negações e incertezas, mas a pessoa sempre confere: não há garantia automática de fidelidade. Nada é salvo como ocorrência por uma ação da IA. Limites de dez chamadas/min por conta/endpoint e cem tentativas/dia UTC compartilhadas, com reserva transacional por advisory lock no audit_log antes do encaminhamento; falha de auditoria impede a chamada. Auditoria guarda só ator/ação/entidade, sem conteúdo. Cota/erro não causam fallback pago nem retry automático; timeouts/cancelamento preservam o texto.

### Variáveis de ambiente
GROQ_API_KEY é opcional, só no servidor, para a assistência fictícia da demonstração. Configurar a chave não habilita sozinho: direção ativa dictation_enabled em Acompanhar ocorrências. Não usar prefixo VITE_/NEXT_PUBLIC_ nem chave no navegador. Conta/cota real permanecem responsabilidade da configuração humana; os testes usam chave e provedor falsos.

`APP_ENV` seleciona development, demo ou production. STORAGE_DRIVER aceita local em desenvolvimento e exige supabase nos ambientes publicados. PORT e HOST controlam o servidor. DATABASE_URL aponta para o banco da aplicação. TEST_DATABASE_URL exige o banco local coordenafacil_test. AUTH_SECRET exige pelo menos 32 caracteres aleatórios nos ambientes publicados. Em desenvolvimento, a ausência desse segredo usa uma chave pública exclusiva dos dados fictícios. ADMIN_NAME e ADMIN_EMAIL são entradas apenas para admin:create. Somente o nome do ambiente é enviado à página.

---

## 4. Decisões tomadas durante a implementação

D-008 — Revisão visual pós-plano solicitada pelo humano: retirar banner amarelo, separar ajuda/conexão/rodapé e ações dos casos, acrescentar avisos internos e estatísticas da escola. Identificação discreta de teste substitui o banner; APP_ENV=demo e portão real permanecem. Dados fictícios recebem apresentação escolar formal; configuração própria e documentos emitidos não são reescritos. Nenhuma nova dependência ou serviço externo.

> As decisões iniciais estão no BLUEPRINT. Registre aqui **mudanças e novas decisões**. Propostas de mudar o BLUEPRINT ficam com status "proposta" até o humano aprovar.

| ID | Data | Decisão | Motivo | Alternativas | Status |
|---|---|---|---|---|---|
| D-001 | 2026-12-07 | Seed usa IDs derivados de chaves estáveis, transação e advisory lock | Repetição e concorrência preservam registros e senhas | Apagar e reinserir dados | Implementada |
| D-002 | 2026-12-07 | Testes de banco criam bancos descartáveis exclusivamente no PostgreSQL local | Validar migration em banco vazio e isolar efeitos | Limpar tabelas compartilhadas entre testes | Implementada |
| D-003 | 2026-12-07 | Bloqueios persistentes por HMAC de conta/IP, protegidos por AUTH_SECRET | Preservar o bloqueio entre reinícios e evitar identificadores brutos nessa tabela | Bloqueio apenas em memória | Implementada |
| D-004 | 2026-12-07 | Token CSRF derivado do token de sessão e recebido no login ou auth/me | Vincular o cabeçalho à sessão e permitir recuperar o token após recarregar a página | Token compartilhado entre sessões | Implementada |
| D-005 | 2026-12-07 | Busca de aluno por POST /api/students/search com q no corpo | Manter nomes fora de URLs e preparar o uso futuro pela escola | Manter GET como estava no plano | Aprovada pelo humano e implementada |
| D-006 | 2026-12-08 | Cadastrar automaticamente nome e turma ao salvar a ocorrência, com escolha explícita de identidade | Preservar histórico sem exigir cadastro em outra tela; evitar cadastros abandonados e fusão de homônimos | Guardar texto solto somente na ocorrência ou exigir cadastro separado | Aprovada pelo humano, implementada e testada |
| D-007 | 2026-12-11 | Dispensar benchmark por arquivos e implementar voz direta + sugestão de escrita via Groq Free somente na demonstração fictícia | Humano rejeitou importar/gravar arquivos e pediu explicitamente uma API gratuita; chave só no servidor, aviso externo, revisão manual e bloqueio em production | Benchmark local obrigatório, Web Speech ou API paga | Autorizada pelo humano e implementada/testada; chave e validação real pendentes. Sem afirmar avaliação empírica ausente. Ver ADR 0001 |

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
| `drizzle-orm`, `drizzle-kit` | 1 | Schema e migrations tipadas previstos no blueprint | Representação principal apenas em SQL |
| `postgres` | 1 | Driver PostgreSQL integrado ao Drizzle | node-postgres |
| `@faker-js/faker` | 1 | Dados fictícios reprodutíveis em pt-BR | Dados pessoais escritos manualmente |
| `argon2` | 1 | Senhas de demonstração com argon2id | Hash provisório incompatível com o login |
| esbuild 0.25.12 no carregador legado do drizzle-kit | 1 | Override elimina GHSA-67mh-4wv8-2f99 na dependência transitiva. A geração de migrations foi verificada após o ajuste | Manter a versão vulnerável solicitada pelo carregador |
| `@fastify/cookie` | 2 | Processar e emitir cookies com os atributos previstos | Implementação manual do protocolo |
| `@fastify/helmet` | 2 | Cabeçalhos de segurança padronizados | Manutenção manual dos cabeçalhos |
| `@fastify/rate-limit` | 2 | Limitar tentativas por IP | Contador HTTP próprio |
| `react-router-dom` | 3 | Rotas da interface previstas no blueprint | Roteamento manual |
| `@tanstack/react-query` | 3 | Estado e repetição da abertura da aplicação | Ciclo próprio de tentativas |
| `tailwindcss`, `@tailwindcss/vite` | 3 | Tokens e integração de estilos prevista no blueprint | Gerador próprio de utilitários |
| `vite-plugin-pwa`, `workbox-window` | 3 | Manifesto, precache e registro do casco PWA | Service worker manual |
| `@fontsource/atkinson-hyperlegible-next` | 3 | Fonte legível hospedada na mesma origem | Consulta a fonte de terceiros |
| glob 14.0.6 na dependência do workbox-build | 3 | Corrigir quatro alertas moderados de glob/minimatch. Build e precache foram verificados após o override | Manter as versões vulneráveis pedidas pelo Workbox |
| yaml 2.9.1 | 5 | Validar o render.yaml com parser YAML real nos testes | Comparação textual que não validaria a estrutura |
| csv-parse 7.0.3 | 6 | Ler CSV do Excel com separadores, aspas e metadados de linha, após decodificação nativa | Parser próprio mais sujeito a erros e manutenção |
| @huggingface/transformers 4.3.2 (desenvolvimento) | 11a | Motor Whisper no navegador previsto no BLUEPRINT; versões/revisões fixadas para medir precisão/desempenho sem upload de áudio | Serviço remoto, que mudaria tratamento/transferência e exigiria outra decisão; conversão própria de pesos fora do escopo |

---

## 6. Ideias e dívidas técnicas (fora do escopo do bloco em que apareceram)

- Pedido humano em 11/12: além de ditar ocorrências, oferecer melhoria opcional da escrita com IA (ortografia, pontuação e clareza), preservando fatos e permitindo revisão/edição/recusa antes de aplicar. O Bloco 11a mede reconhecimento de voz; Whisper não é revisor de redação. Avaliar modelo local, desempenho e qualidade separadamente antes de implementar; qualquer alternativa externa exige decisão explícita de tratamento/transferência conforme BLUEPRINT §11. Não enviar relatos a serviço externo por padrão.

- D-006 aprovada no Bloco 6: cadastro mínimo automático na mesma transação da ocorrência, sem cadastro separado. A interface apresenta cadastros de mesmo nome/turma para escolha explícita e preserva homônimos distintos.

- Adicionar limpeza periódica de sessões expiradas e chaves antigas de bloqueio, alinhada ao trabalho de retenção.
- O build da SPA emite avisos de diretivas “use client” de dependências. O build e os testes de navegador passam. Rever esses avisos ao atualizar Vite e Rolldown.
- O drizzle-kit ainda traz dois pacotes transitivos descontinuados, `@esbuild-kit/core-utils` e `@esbuild-kit/esm-loader`. O esbuild vulnerável solicitado por eles foi substituído por override. A auditoria atual passou. Rever a necessidade do override ao atualizar o drizzle-kit.

---

## 7. Pendências do humano (fora do código)

**Bloco 13:**
- [ ] Publicar a demonstração: migration 0006 pelo arquivo local que já funciona, depois deploy da main no Render e atualizar a PWA. Não habilitar retenção para dados reais sem prazo aprovado.
- [ ] Conferir Administração, exportação/anonimização com aluno fictício, auditoria, métricas, Como faço? e aviso em rascunho. Testar a janela e os fluxos em aparelho físico.
- [ ] Validar o portão de docs/portao-dados-reais.md: jurídico/autorização/encarregado/aviso/planos/regiões/backup operacional/grants/pooler/exposição/contas. A ferramenta não aprova os itens humanos nem libera piloto.
- [ ] Ensaiar backup/restore em projeto separado pago, definir chave/destino/agenda/RPO/RTO e controle de supressões posteriores às cópias. Não restaurar sobre serviço ativo.
- [ ] Gestão visual completa de contas não faz parte deste bloco: API administrativa já existe; o operador deve provisionar/conferir os quatro papéis para o piloto. Planejar UI se isso for necessário à escola.

**Bloco 12:**
- [ ] Aplicar migration 0005 com `node --env-file=.env.demo scripts/database.ts migrate`, usando o mesmo arquivo local de configuração da demonstração (ou `.env` se esse for o nome existente). Não enviar/alterar segredos. Índices e limites iniciais preservam dados e ajustes existentes.
- [ ] Publicar a main no Render com Manual Deploy → Deploy latest commit e atualizar a PWA após salvar formulários. Sem env/chave/bucket novos.
- [ ] Conferir painel → número/lista, limites pela direção e aluno → histórico com ocorrências/atestados; repetir em aparelho físico com dados fictícios. O painel precisa de internet. Roteiro em docs/deploy.md.

**Revisão do Bloco 4:** nenhuma pendência humana. A entrada manual foi adiada. A busca automática e a remoção de repetições estão implementadas e testadas.

**Bloco 5:** publicação e validação concluídas. Aplicar a primeira avaliação com participantes pelo roteiro de docs/AVALIACAO.md. O humano confirmou internet instável em 11/12 e autorizou o Bloco 9. Não enviar segredos pela conversa.

**Bloco 6:** concluído, incluindo revisão da lista com tag block-06-ux-done. No Render, manter Branch em main e executar Manual Deploy → Deploy latest commit para carregar a nova lista. Não são necessárias migrations novas. O deploy dessa revisão ainda não foi confirmado.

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

**Bloco 9:**
- [x] Internet instável confirmada pelo humano em 11/12; execução autorizada.
- [ ] Publicar a main no Render e atualizar o aplicativo sem descartar pendências.
- [ ] Testar no celular/navegador físico: entrada online, registro/reabertura offline e entrega única ao reconectar. Usar somente dados fictícios.

**Bloco 11:**
- O humano dispensou a avaliação do 11a por arquivos; não pedir as vinte gravações novamente como condição. Bancada opcional preservada. Decisão D-007/ADR 0001 autoriza a implementação direta.
- [x] O humano confirmou que a versão publicada ficou funcionando perfeitamente e pediu somente simplificação visual. Confirmação humana de configuração/ativação e uso, sem leitura de segredo ou chamada remota pela ferramenta nesta revisão.
- [x] Configuração, ativação e uso da versão funcional anterior confirmados pelo humano; manter conta/cotas Free e segredos fora da conversa/Git. A ferramenta não leu a chave nem validou a conta remotamente.
- [ ] Publicar a revisão visual pela main e atualizar a PWA. Sem nova chave, env, habilitação, migration ou bucket.
- [ ] Conferir o novo visual no relato: Falar relato → Parar gravação; Melhorar escrita após falar/digitar → janela → usar/manter. A lógica funcional anterior foi confirmada; esta revisão não refaz chamadas reais da Groq nos testes.

**Bloco 10:**
- [x] O humano informou em 11/12 que o teste pelo PC funcionou e autorizou avançar à voz. O relato não substitui o teste em celular físico.
- [ ] Publicar a main no Render com Manual Deploy → Deploy latest commit; atualizar a PWA depois de salvar formulários. Nenhuma migration/env nova.
- [ ] Validar o roteiro de três passos de docs/deploy.md: coordenação registra, professor registra para o mesmo aluno/dia e confere as escolhas/selos. Repetir offline em aparelho físico com dados fictícios, reconectando com o app aberto, sem apagar pendências.

**Antes de qualquer dado real (portão):**
- [ ] Autorização formal da direção (e da Secretaria, se escola estadual) e parecer do orientador/jurídico.
- [ ] Decidir planos pagos (Supabase e Render) e **região/transferência internacional** com o jurídico (o Render não tem região no Brasil).
- [ ] Revisão jurídica do aviso de privacidade.

**Sempre:**
- [ ] Escolher o nome definitivo do projeto.

---

## 8. Diário (entrada mais recente no topo)

### 2026-12-13 — Revisão visual e rotina escolar concluídas — Codex / GPT-6

- Implementação salva em a9fd54e: rodapé de privacidade, ajuda/conexão organizadas, botões claros, páginas de resumo/acompanhamento/histórico, Avisos por papel e Estatísticas da escola com período/fuso e sem ranking de alunos. Novos nomes fictícios não usam títulos; PDF de exemplo usa Escola Coordena Fácil, assinatura e código/QR, com indicação discreta de teste.
- Verificação completa aprovada: check com 467 testes, tipos/lint/build, e2e com 66/66 em 6,8 min e audit sem vulnerabilidades. Os ajustes finais de palavras/espaço móvel passaram em tipos/build e dezenove cenários adicionais em 2,3 min. Regressão vermelha do gerador antigo e da rolagem horizontal foi reproduzida e corrigida sem reduzir asserções ou aumentar prazos. PDF A4 de uma página e capturas finais desktop/móvel inspecionados; calendário inteiro, teclado e axe aprovados.
- Testes antigos de histórico/offline agora abrem as áreas correspondentes, mantendo verificação de registro único, envio, privacidade e recuperação. Só Início/Avisos ficam fixos; cabeçalho da conta, ajuda, conteúdo e rodapé são separados. Rótulos mais curtos e espaço útil móvel evitam cortes desnecessários. Busca, três passos e voz/escrita preservados.
- Após testes locais, atualização explícita e auditada na demonstração configurada como demo corrigiu 120 nomes exatos do seed antigo. Não houve recriação de dados, alteração de identificadores/vínculos/conteúdos/retratos emitidos, mudança de ambiente ou uso de dados reais. Nenhum teste foi executado em Supabase/Groq real. Nova documentação descreve regras/limites e o comando idempotente.
- Entrega em main com tag ux-school-workflows-done, preservando as tags anteriores. Render requer Manual Deploy → Deploy latest commit e atualização da PWA depois de salvar. Sem migration/env/bucket novo nesta revisão. Decisões jurídicas e piloto real permanecem pendentes humanos; avaliação com pessoas mais velhas/aparelho físico não foi inventada. Encerrar esta revisão, sem iniciar outro bloco.

### 2026-12-12 — Bloco 13 técnico concluído — Codex / GPT-6

- **Feito:** exportação JSON/PDF com anexos somente do aluno escolhido; anonimização confirmada pela direção limpa identificação/textos/notas/atestados/matrículas/snapshots, revoga documentos, preserva auditoria e registra remoções externas pendentes. Bloqueios impedem reintrodução pelo app/registros antigos. Retenção configurável começa desligada/sem prazo, com prévia e lotes de até cem inativos sem casos pendentes e sem atividade recente. Nenhum prazo jurídico definido pela ferramenta.
- **Administração:** auditoria filtrada/paginada, métricas mínimas de duração/offline e CSV pela direção. Tempo usa relógio monotônico sem aluno/relato/conta; envio opcional em memória tem perdas/repetições possíveis documentadas. Ajuda por tela/primeira visita da aba e aviso público explicitamente em rascunho jurídico. A gestão visual completa de contas permanece fora deste bloco; a API administrativa já permite provisionamento pelo operador.
- **Operação:** scripts Node/.sh/PowerShell para cópia criptografada AES-256-GCM/scrypt de PostgreSQL + Storage, autenticada antes de restaurar em destinos novos/vazios. Manutenção e tmp privado/criptografado são procedimentos do operador. Teste de ida/volta compara as dezesseis tabelas, arquivo, RLS e auditoria; recusa de adulteração/chave errada/overwrite. Script de runtime sem DDL/propriedade e sem UPDATE/DELETE/TRUNCATE de auditoria testado localmente; BYPASSRLS no pooler real ainda depende de verificação humana. Template pago production separado; demo/free preservado.
- **Correções verificadas:** testes detectaram tipos SQL/guards de conteúdo apagado, schema já preparado na restauração e comparação de timestamps entre parsers; corrigidos sem truncar dados ou relaxar regras. Regressão vermelha/verde cobre consulta de limpeza falhando após commit da anonimização. Limpeza externa para no primeiro erro/orçamento, conserva fila e é idempotente com 404. Axe identificou área rolável sem foco; conteúdo passou a ser focável e os botões ficaram inteiros no viewport. Seletor ambíguo do e2e foi limitado à lista; timeout frio inicial não motivou aumento de prazos nem testes pulados.
- **Testes finais:** pnpm check passou com 459 testes (387 API, 68 web e quatro shared), tipos/lint/build; pnpm e2e passou com 62/62 em 7,1 min, preservando os 55 anteriores; audit sem vulnerabilidades e bash -n aprovado. Matriz completa das dez rotas, isolamento da exportação, irreversibilidade/auditoria, fila, retenção/fuso, privacidade de métricas, limites e cabeçalhos cobertos. Captura 390 px/200% revisada; axe e teclado aprovados. Banco/provedores/arquivos fictícios locais, sem validação de serviços publicados.
- **Publicação e limites:** aplicar migration 0006, deploy da main e atualizar PWA; nenhuma variável/chave/bucket novo necessário às telas. Direitos não apagam cópias entregues, backups ou menções livres em registros sem vínculo: exigem revisão e controle de supressões humano. Documentos lgpd/portão/backup/checklist/métricas registram status/responsáveis e fontes oficiais. Nenhum item jurídico aprovado, plano contratado ou piloto real liberado. Sem desvio de arquitetura ou dependência npm nova. Revisão humana e ensaio operacional permanecem como próximos passos.

### 2026-12-12 — Bloco 12 concluído — Codex / GPT-6

- **Feito:** painel simples de coordenação/direção com situações, alunos com N ocorrências em trinta dias, graves pendentes além do prazo, casos sem responsável, atestados registrados em sete dias e SIGE condicional. Contadores e listas compartilham SQL, com paginação de vinte e visão consistente por transação. Configuração 3/7 padrão, editável pela direção. Histórico do aluno mistura ocorrências pela data do fato e atestados pela data de registro, sem relato/notas/anexo na lista.
- **Segurança:** quatro novas rotas com matriz completa de sessão/papéis/CSRF; professor/secretaria recebem 403 no painel/histórico. Auditoria de agregados, itens e alterações na mesma transação, sem PII em meta/logs/URLs. Falha de auditoria bloqueia dados/reverte limites. Sem cache offline dos resultados.
- **Banco:** migration 0005 cria três índices parciais e adiciona limites somente quando ausentes. Seeds preservam ajustes. Seis migrations verificadas em execução concorrente e com extensões em public/extensions; catorze tabelas/RLS existentes preservadas. Nenhuma dependência nova.
- **Testes:** pnpm check passou com 425 testes (353 API, 68 web, quatro shared), tipos/lint/build; pnpm e2e passou com 55/55 em 5,6 min. Cinco e2e novos cobrem painel/listas, limites/SIGE, histórico, teclado, axe e bloqueio de papéis. Capturas finais desktop e 390 px/200% revisadas, sem rolagem horizontal. Audit sem vulnerabilidades. Testes locais, sem Supabase/Groq real ou validação do site publicado.
- **Correções durante o bloco:** timestamps de SQL bruto convertidos explicitamente; expectativa de migrations ampliada de cinco para seis com índices/limites verificados. PWA fria demorou na primeira compilação e a rodada inicial de browser teve timeout; reexecuções passaram sem elevar tempos, pular testes ou enfraquecer asserções.
- **Como testar:** coordenação → painel → número/lista; direção → Limites dos alertas → salvar; aluno → Ver histórico do aluno → abrir ocorrência e atestado. Roteiro e comando da migration em docs/deploy.md. Sem desvios do blueprint; migration/deploy e aparelho físico permanecem passos humanos. Bloco 13 não iniciado.

### 2026-12-11 — Revisão visual de voz e escrita concluída — Codex / GPT-6

O humano confirmou funcionamento perfeito da voz/IA e pediu reduzir a poluição visual para pessoas mais velhas: um botão junto ao relato e correção em balão/janela de aprovação. A revisão mantém a descrição controlada pelo formulário e reúne o botão Falar relato com ícone/texto ao label, sem título/painel separado. Melhorar escrita aparece como ação discreta somente após texto digitado ou ditado. O aviso externo continua curto e visível; estados, erros e cancelamento aparecem apenas no contexto necessário. Não houve alteração de provedor, configuração/chave, API, permissões, migrações ou regras de captura/salvamento.

75d91b0 implementou a composição opcional de ação no label de TextArea e a janela nativa de revisão, com sugestão editável, usar/manter, Escape e foco de volta ao campo ao aplicar/fechar. ConfirmDialog recebeu propriedades opcionais para classe, bloqueio de confirmação e rótulo secundário; os usos existentes mantêm o padrão. O bloqueio de resposta antiga e do texto excedente foi preservado. A janela mantém ações visíveis e permite rolar o conteúdo em tela ampliada; o label do texto continua acessível sem repetir visualmente o título. Capturas de campo desktop/celular e popup móvel foram revisadas.

Validação: pnpm check aprovado com 409 testes (337 API, 68 web, 4 shared), tipos, lint/formatação e builds. pnpm e2e completo passou com 50 cenários em 5,3 min, incluindo os 49 anteriores adaptados à nova apresentação e o novo fluxo de teclado/Escape/foco. A suíte direcionada de cinco passou antes; a completa confirmou os dois botões inteiros no viewport a 390 px/200% e ausência de rolagem horizontal, com axe aprovado. Os cenários continuam cobrindo voz real do navegador com microfone simulado, API falsa, edição/aceitação, preservação do original/edição nova, cancelamento/saída e falta de suporte/permissão. Audit sem vulnerabilidades; não se usou segredo/cota real e somente bancos locais foram utilizados.

A execução inicial simultânea do check/navegador causou timeouts, inclusive num teste de datas sem alteração. A rodada sequencial definitiva passou com os limites originais; nenhuma asserção foi removida. A janela inicialmente herdava Cancelar, corrigido para Manter meu texto após falha do teste. A verificação de tracks após navegação passou a aguardar a desmontagem efetiva da rota e o cleanup assíncrono, mantendo o requisito de todos encerrados. README/BLUEPRINT/deploy refletem o visual compacto e a confirmação humana de funcionamento anterior foi registrada, sem pedir configuração novamente.

Fechamento com merge sem fast-forward, tag adicional block-11-ux-done e push autorizado, preservando block-11-done e histórico. O único passo humano é publicar a main e atualizar a PWA sem perder formulários; não há env/migration nova. A qualidade da IA/captura já foi confirmada pelo humano, e a ferramenta não repetiu validação externa nesta revisão visual. Próximo bloco: 12, não iniciado.

### 2026-12-11 — Bloco 11 revisado concluído — Codex / GPT-6

O humano rejeitou o fluxo de importar gravações e mandou implementar diretamente, depois pediu uma API gratuita. A autorização substituiu o bloqueio manual do 11a. D-007 e ADR 0001 registram a escolha Groq Free para demonstração fictícia, com Whisper large v3 turbo em português e gpt-oss-20b para escrita. BLUEPRINT/BLOCKS foram atualizados antes da implementação; não se declarou medição natural ou compatibilidade real não testada. A bancada anterior permanece opcional, fora do build, e não é requisito para ativar a demonstração.

d87777b implementou provedor fetch nativo no servidor, captura MediaRecorder no passo 2 e quatro rotas protegidas. O ditado pede microfone, mostra estado/tempo, para/cancela, limita a sessenta segundos, converte WAV mono/16 kHz em memória e envia somente pelo servidor à Groq. O áudio não vai a banco/Storage/fila/cache/disco/logs; tracks são liberados e gerações/cancelamento impedem retorno obsoleto. Voz acrescenta ao relato atual. Melhorar escrita funciona também digitando, com sugestão editável e aceitar/manter; resposta antiga não substitui um original que mudou durante a chamada. Nenhuma ação da IA salva ocorrência automaticamente. Aviso informa processamento externo, e preservação de fatos depende da conferência humana.

Chave GROQ_API_KEY só servidor, flag existente dictation_enabled pela direção, padrão desligado, e disponibilidade somente demo/development. Production bloqueia o provedor até avaliação específica de tratamento/transferência; portão de dados reais preservado. Política occurrence.assist permite professor/coordenação/direção e recusa secretaria. Validações de áudio/texto/saída, respostas sanitizadas, CSRF e timeouts; dez chamadas/min por conta/endpoint e cem tentativas/dia UTC compartilhadas. Reserva transacional por advisory lock no audit_log precede o encaminhamento; falha da auditoria não envia dados. Log contém só ator/ação/entidade. Não há retry automático, fallback pago, SDK, migration ou bucket novo.

Verificação: pnpm check passou com 409 testes (337 API, 68 web, 4 shared), tipos, lint/formatação e builds; pnpm e2e passou com 49/49 em 5,7 min. Novos testes: dezoito API, onze captura/áudio e quatro políticas, além dos quatro e2e. A suíte de voz usa microfone simulado do Chromium, captura/decodificação reais e adapter HTTP com resposta falsa da Groq; não acessa provedor real, chave ou cota. Casos cobrem matriz/CSRF, JSON/WAV, produção/configuração/flag, saída inválida/cota/falha, auditoria sem conteúdo/falha antes de enviar, orçamento persistente, captura/cancelamento e preservação de edição nova. Primeiras falhas foram da preparação de teste: logout precisava completar antes de trocar conta, checkbox assíncrono precisava esperar confirmação e status precisava escopo da região; asserções foram mantidas. O teste de auditoria tratou bigint e comparou meta vazio sem enfraquecer privacidade.

Audit sem vulnerabilidades. Captura a 390 px/200% revisada e axe aprovado; padding lateral repetido removido para legibilidade, e a suíte completa passou depois. Scan do dist sem configuração/chave, endpoint direto Groq, chaves fictícias de e2e, pesos/WASM/áudio. Todos os bancos foram locais e a versão publicada não foi acessada nesta etapa. README, env.example, deploy e ADR têm ativação em três passos: conta/chave Free, GROQ_API_KEY no Render/deploy, habilitação pela direção e teste fictício no próprio formulário. Microfone físico é necessário só para ditado; digitação e melhoria de escrita não dependem dele.

Fechamento com merge sem fast-forward, tag block-11-done e envio autorizado; preservar tags/branches anteriores. Não criar conta nem solicitar chave na conversa. A conta/cota Groq real, deploy e qualidade com voz do humano ficam pendentes dessa configuração; nenhuma solicitação de vinte arquivos deve bloquear novamente. Próximo bloco: 12, não iniciado.

### 2026-12-11 — Bloco 11a preparado; aguardando medições humanas — Codex / GPT-6

O humano confirmou funcionamento do Bloco 10 no PC, autorizou avançar e perguntou sobre ditar ocorrências e melhorar escrita com IA. A transcrição atua na futura descrição da ocorrência; revisão de ortografia/pontuação/clareza foi registrada como pedido adicional, preservando fatos, original e opção de recusar. O BLUEPRINT prevê reconhecimento local, sem serviço externo por padrão; não houve escolha de provedor de reescrita nem ativação de recurso no formulário.

f9b3c69 implementou bancada Vite independente, sem banco/login/PWA e excluída do build normal, com Transformers.js 4.3.2 em desenvolvimento. Compara tiny/base/small multilíngues em WASM/q8, um thread, português e revisões do Hub fixadas. Entrada é JSON validado de até vinte referências e arquivos locais numerados, decodificados em memória em mono/16 kHz e transferidos ao Worker. Áudio/transcrições/referências não são enviados nem persistidos pela bancada; exporta somente IDs e métricas. O gravador externo do humano conserva os arquivos originais até sua exclusão. Cancelar/timeouts encerram o Worker e sinalizam resultado parcial.

Métricas: WER do corpus ponderada por palavras, tempos de carga/inferência, fator de tempo real, bytes de arquivos reportados e heap JS observado quando disponível. Limitações de tráfego, cache e memória são explícitas, com ausência null. O protocolo 1 foi definido antes de medir e inclui vinte frases naturais, WER ≤20%, fator ≤1, espera ≤20 s, carga fria ≤120 s, arquivos ≤100 MiB, ausência de travamento e conferência de fatos nos dois aparelhos. Os critérios são de engenharia iniciais, não validação com a escola. Pesquisa de candidato português menor sem ONNX pronto foi documentada, sem incluir conversão própria.

Vinte frases fictícias e instruções para gravar fora do repositório, rodar PC/celular por Wi-Fi ou localhost/USB e comparar frio/cache constam em docs/spike-dictation.md. Web Speech opcional não foi incluído. Uma falha em cache ausente foi reproduzida antes e passou após tratamento explícito; CSS importado via JS era bloqueado pela CSP e passou com stylesheet direto no HTML, mantendo o teste a 390 px/200%. O runtime real precisava módulos blob, permitidos apenas na CSP da bancada; a política de rede segue bloqueando upload. Pré-otimização evita recarga no primeiro import do motor. Um locator foi corrigido para o nome acessível do combobox, sem remover asserções.

Verificação: pnpm check aprovado com 376 testes (315 API, 57 web, 4 shared), tipos, lint/formatação e builds. Os 29 testes novos validam WER/corpus/rede, cancelamento/timeout e isolamento; cinco e2e usam Worker real com inferência falsa e áudio sintético, cobrindo decodificação, exportação mínima, cancelamento, upload bloqueado e cache ausente. Axe e layout aprovados; smoke extra com Whisper tiny real e um segundo de silêncio concluiu sem erro/upload. Esse smoke não mede precisão real nem escolhe modelo. Audit sem vulnerabilidades e dist sem bancada/pesos/runtime. Os 45 cenários do aplicativo permaneceram na validação anterior do Bloco 10; esta rodada usou suíte separada da bancada. Nenhum teste no Supabase, banco remoto alterado ou serviço pago adicionado.

Parada humana conforme o 11a: gravar e medir nos dois aparelhos antes de decidir em docs/adr/0001-transcricao.md. A preparação fica commitada/enviada na branch block-11a-dictation-spike, sem integrar à main ou criar tag de bloco concluído. O 11b e a revisão de escrita aguardam suas avaliações; não há motor escolhido ou dado fictício apresentado como medição real. Primeiro passo ao retomar: ler os JSONs mínimos e observações do humano, conferir limites e registrar decisão; se não houver resultados, executar o roteiro de gravação/medição, sem pedir nova autorização para a bancada pronta.

### 2026-12-11 — Bloco 10 concluído — Codex / GPT-6

O humano autorizou o próximo bloco. A criação online e a sincronização agora detectam outro registro ativo do mesmo aluno/dia no fuso da escola e de outro autor, salvando normalmente e sinalizando ambos. O autor recebe somente motivo neutro, sem conteúdo, tipo, identidade ou papel do outro autor. Eventos automáticos de flag também ficam fora do histórico de professores. Coordenação/direção veem selo nos dois registros; não há mescla automática.

As três escolhas aparecem na confirmação/detalhe: manter limpa a própria flag, adiar a preserva e retirar faz exclusão lógica própria com withdrawn_duplicate. As rotas exigem sessão, CSRF, papel, autoria e flag, inclusive para gestores, e auditam na transação. Duas regressões da política anterior falharam antes e passaram após a correção. A sincronização mantém o recibo synced e sem conteúdo, com motivo neutro e link para conferir após reabrir; a sinalização não causa reenvio. O cabeçalho x-occurrence-review=1 preserva os contratos estritos das PWAs antigas durante deploy.

Checkpoints 138ff3d e bb1307d implementaram API, interface e fluxos de navegador; 83ad5df normalizou a chave de lock após regressão com conexões independentes e UUID em maiúsculas. O helper usual tinha uma só conexão e não provava concorrência real. A suíte dedicada agora usa quatro conexões no mesmo banco fictício local, com barreira de teste antes do INSERT e cleanup no finally. O cenário de UUID variável falhou antes e passou depois, sem alterar o pool da aplicação.

A primeira rodada completa de navegador passou 44/45; um teste antigo atingiu o limite legítimo de vinte logins por minuto no IP compartilhado. d988a32 isolou clientes locais por caso usando endereços fictícios reservados no cabeçalho do proxy; verificações publicadas não recebem cabeçalho artificial. Não houve alteração do limite de produção, skip ou enfraquecimento das asserções. A rodada definitiva passou com 45/45, incluindo o teste afetado e os três novos: adiar/manter e selo, retirada própria e sync após reabertura/resposta perdida sem duplicar envio.

Verificação final: pnpm check com 347 testes (315 API, 28 web, 4 shared), tipos, lint/formatação e build; pnpm e2e com 45 cenários; audit sem vulnerabilidades. Aviso revisado a 390 px/200%, sem rolagem horizontal, e axe aprovado. Somente PostgreSQL local e dados fictícios, Storage e2e simulado; publicação remota não validada nesta sessão. Sem desvios do plano, migration/env ou dependência nova. README e deploy.md explicam o uso e os testes manuais. Fechamento com merge sem fast-forward, tag block-10-done e push autorizado; preservar tags anteriores. Próximo: Bloco 11a, não iniciado. Pendentes humanos: deploy, atualização da PWA e validação em aparelho físico.

### 2026-12-11 — Bloco 9 concluído — Codex / GPT-6

O humano pediu o próximo bloco, confirmou internet instável e perguntou como um site poderia funcionar offline. Foi explicado o casco e o armazenamento local da PWA, sem exigir aplicativo de loja. A condição do BLUEPRINT §10.1 foi atendida. O primeiro acesso, entrada/renovação de sessão e consultas continuam online; a criação de ocorrências e atestados usa as mesmas telas, com confirmação local e fila até a resposta do servidor. O app preparado reabre inclusive quando o navegador diz online mas o servidor não responde. Background Sync é opcional e não foi necessário.

Implementados GET /api/sync/bootstrap mínimo por papel e POST /api/sync/push com até dez itens/8 MB e resposta individual. Autoria é validada contra a sessão, políticas/validações/auditoria vêm dos serviços existentes e IDs são reaproveitados em retentativas. Ocorrências novas da fila recebem origin=offline_sync. Dexie 4.4.7 gerencia contexto mínimo e fila por usuário: cinquenta pendências/25 MiB incluindo base64, referências até 5 MiB, estados, backoff até cinco minutos e leases de três minutos. Compressão, digest e rede ficam fora de transações. Recibos retiram o conteúdo e são limitados a vinte. Não há senha, cookie ou CSRF no IndexedDB nem respostas de API no cache do worker.

Login oferece computador compartilhado, com armazenamento offline desativado. Sair avisa sobre pendências e limpa o aparelho; offline, um marcador sem credencial permite tentar a revogação remota quando a conexão voltar. Outra conta apaga o contexto anterior; uma troca obrigatória de senha da mesma conta preserva suas pendências e mantém o aviso antes de sair. Sessão e CSRF são renovados ao reconectar mesmo sem fila. Após entrega, a ocorrência muda sua confirmação e o atestado abre o detalhe. Falhas temporárias têm retentativa, falhas permanentes orientam a conferência e espaço insuficiente preserva o formulário sem declarar salvamento.

Checkpoint 60ee032 implementou a base; 0701ac3 concluiu a recuperação e os casos de sessão. Regressões falharam antes e passaram depois para aviso desatualizado, outra conta provisória, CSRF ao retomar, abertura com conexão aparente e retenção da mesma conta em troca de senha. O teste antigo de letra a 200% detectou rolagem pelo novo rótulo e passou após permitir quebra. A fixture de expiração foi ajustada também em /me, mantendo prazo, aviso, modal e preservação dos campos. Cenários antigos de falha manual usam computador compartilhado, e os novos cobrem a fila automática. Não houve skips, remoção de asserções ou testes remotos de banco.

Verificação definitiva: pnpm check com 320 testes (289 API, 27 web, 4 shared), tipos e build; pnpm e2e com todos os 42 cenários; audit sem vulnerabilidades. Os dez cenários offline cobrem reabertura e entrega única, resposta perdida, foto comprimida/sem EXIF, logout e limpeza, modo compartilhado sem IndexedDB, conta diferente, cota negada, conta provisória, retomada sem pendências e servidor inacessível com navigator.onLine=true. Captura da fila a 390 px/200% revisada; login a 360 px/200% e verificações axe aprovados. Avisos conhecidos de use client e FORCE_COLOR não afetaram resultados. Storage remoto não executado porque SUPABASE_TEST_* não estão configuradas, conforme condição do Bloco 8; e2e usa host fictício.

Escopo conforme o plano, sem migration ou variável nova; fake-indexeddb é dependência apenas de testes. README e docs/deploy.md incluem limites do navegador e os três passos de uso. Fechamento com merge sem fast-forward, tag block-09-done e push autorizado, preservando o histórico. Pendentes humanos: Manual Deploy e teste em aparelho físico com dados fictícios. Próximo bloco: 10, aviso de possível duplicidade; não iniciado.

### 2026-12-08 — Correção dos atalhos de dias — Codex / GPT-6

O humano relatou que 1 dia funcionava como Hoje, 2 dias como 1 e assim por diante. O cálculo anterior usava days - 1. Oito testes reproduziram o deslocamento errado antes da correção e passaram depois: zero, um, dois e três dias, virada do ano e fevereiro bissexto. Os botões agora mostram +1 dia/+2 dias/+3 dias, com explicação da soma ao primeiro dia; Hoje mantém as duas datas em hoje e tem estado selecionado acessível. A alteração é somente nos atalhos: períodos manuais, contratos e registros existentes não mudaram.

O e2e usa resultados fixos, independentes da função de produção: 31/12 mais um, dois ou três dias resulta em 01/01, 02/01 e 03/01. Cobre retorno a Hoje, dez dias manuais, preservação ao voltar, salvamento idempotente e filtros. Os três e2e de atestados passaram, incluindo foto habilitada/giro/download/exclusão e professor bloqueado. pnpm check passou com 301 testes, tipos e build; audit sem vulnerabilidades. Captura a 390 px/200% revisada. Avisos conhecidos de use client no build e FORCE_COLOR no navegador não afetaram os resultados.

O humano informou as variáveis no Render, mas a configuração interna permanece desligada: consulta somente de leitura com conta fictícia da direção confirmou HTTP 200 e attachmentEnabled=false, seguida de logout 204. Nenhum conteúdo, cookie ou segredo foi impresso. A orientação é habilitar em Atestados → Uso de anexos e salvar pela direção; a ferramenta não alterou a configuração remota. O aviso de CID é a orientação esperada da observação. Esta correção não pede env, migration, nova dependência ou mudança de permissão. Fechamento com merge sem fast-forward, tag adicional block-08-days-done e envio autorizado ao GitHub; deploy no painel continua humano e nenhum novo bloco foi iniciado.

### 2026-12-08 — Outro período e orientação sobre anexos — Codex / GPT-6

O humano pediu uma opção Outro além de um, dois e três dias e perguntou se havia anexo. A opção Outro período foi acrescentada, com foco no primeiro dia, texto de ajuda e seleção manual explícita, sem alterar os calendários existentes. Digitar datas também seleciona o modo manual; atalhos retiram essa seleção. Voltar da revisão preserva datas e modo. Continua em três telas sem anexo e aceita intervalos maiores que três dias. Quando anexos estão desligados, a etapa de datas explica o estado e indica o caminho de habilitação pela direção, sem exibir foto ou aceitar upload.

A consulta somente de leitura da demonstração confirmou HTTP 200 e attachmentEnabled=false com a conta fictícia da coordenação, seguida de logout. Não foram impressos conteúdo, tokens ou chaves, nem alterada a configuração publicada. Foi perguntado ao humano se bucket privado e variáveis de servidor já estavam configurados; ainda sem confirmação durante este fechamento. Essa incerteza não foi tratada como autorização para habilitar anexos. O código de foto/PDF e suas permissões já existiam e foram preservados.

O cenário ampliado falhou antes por ausência de Outro período e passou depois cobrindo dez dias, foco, retorno da revisão, salvamento e filtros. Os três e2e de atestados passaram, incluindo foto/giro/download com anexos habilitados e professor bloqueado. pnpm check passou com 296 testes e build; tipos/testes web e audit sem vulnerabilidades também passaram. Não há migration, nova dependência, contrato de API ou mudança de permissões. Fechamento com merge sem fast-forward, tag adicional block-08-ux-done e push pela autorização persistente, preservando as tags anteriores. Publicação no Render e configuração opcional de Storage continuam tarefas humanas; não foi iniciado outro bloco.

### 2026-12-08 — Correção de atualização do PWA após deploy — Codex / GPT-6

O humano relatou que Documentos só apareceu no deploy seguinte e Atestados ainda não aparecia, pedindo comandos exatos. Consulta pública confirmou o bundle com /documentos e /atestados, e a main remota em d8a4ba8. Uma sessão fictícia de coordenação confirmou HTTP 200 e listas válidas em GET /api/documents e POST /api/certificates/list; foi encerrada com logout. Nenhum dado, token ou credencial foi impresso e nenhuma migration remota foi executada. O problema reproduzido era o worker novo aguardando sem aviso: registerType=prompt estava combinado com registerSW sem onNeedRefresh.

Foi criado um aviso acessível com Atualizar aplicativo e orientação para salvar o formulário antes de atualizar. O e2e instala um worker novo alterando temporariamente o sw.js compilado local, confirma registration.waiting e mantém um nome fictício não salvo no formulário. Antes da correção o teste falhou por ausência do botão; após onNeedRefresh e aviso, passou, incluindo ativação/recarregamento somente após clique e axe. O sw.js do teste é restaurado em finally. Não há atualização automática de formulários, cache de dados sensíveis ou pings periódicos.

pnpm check passou com 296 testes/build; nove e2e focados (oito de login/casco e a regressão nova) passaram. Os 31 e2e completos do Bloco 8 continuam registrados na etapa anterior; nesta correção foi executada a suíte relevante ao casco/atualização. Auditoria sem vulnerabilidades; nenhuma dependência, migration, permissão ou contrato de API mudou. Comandos exatos de pasta, migration, branch/root, build/start e publicação foram documentados em deploy.md. Merge sem fast-forward na main, tag adicional block-08-pwa-done e envio autorizado ao GitHub, preservando a tag original. O usuário ainda precisa publicar a correção no Render e carregar a nova versão uma vez em janela limpa.

### 2026-12-08 — Bloco 8 concluído — Codex / GPT-6

O humano autorizou avançar ao bloco de atestados. Foram criadas medical_certificates e files pela migration 0004, com RLS, revogação condicional, validações de período/observação/tamanho/MIME e índices. O registro usa aluno, período inclusivo e observação de até duzentos caracteres, sem campos de diagnóstico ou CID. Secretaria, coordenação e direção registram, filtram, consultam e excluem logicamente; professor é recusado. Listas têm dez itens por página e filtros por aluno, turma atual e sobreposição de período. Toda leitura/alteração e download é auditada, sem conteúdo.

Anexo permanece desligado por padrão e a API recusa novos arquivos com FEATURE_DISABLED. Direção pode habilitar o passo extra com aviso de saúde. O navegador comprime/gira fotos; o servidor confere magic bytes e tamanho, orienta/reduz imagens a 1600 px e reencoda em JPEG sem EXIF. PDFs são validados, limitados a cinquenta páginas, sem senha, e normalizados sem ações automáticas/metadados básicos. FileStorage oferece disco privado somente em development/testes e Supabase privado em demo/production, com chave secreta de servidor e nomes UUID sem sobrescrita. Download confere SHA-256, exige permissão e usa attachment, nosniff e no-store. Desativar anexos preserva acesso aos anteriores; excluir o atestado bloqueia seu download.

Dependências: sharp 0.35.6, expressamente requerido pelo bloco para imagens e EXIF; pdf-lib 1.17.1 para validar/normalizar PDF, evitando aceitar somente seu cabeçalho. Não houve serviço pago nem conta nova. A migration foi aplicada somente no desenvolvimento local, sem reset. Docker estava fechado e foi iniciado pela ferramenta; o PostgreSQL existente voltou saudável. Os erros iniciais de conexão recusada foram resolvidos pelo ambiente. Schema e migrations foram comparados sem diferenças.

Duas correções foram reproduzidas antes do ajuste e cobertas por regressão: CSP bloqueava os blobs da prévia, deixando naturalWidth/naturalHeight zero; a liberação foi limitada a img-src, preservando as demais diretivas. Uma confirmação perdida após o commit podia provocar limpeza de arquivo já cadastrado; agora os metadados são conferidos antes da remoção, e uma incerteza do banco preserva o objeto privado. O teste falhou com FILE_STORAGE_UNAVAILABLE antes e passou após a correção; reenvio recupera o mesmo cadastro e arquivo. Rollback confirmado continua limpando bytes e metadados. Reconciliação de resíduos não referenciados permanece na futura retenção do Bloco 13.

Rodada final: pnpm check passou com 296 testes e build; pnpm e2e com 31 cenários, sem falhas; pnpm audit sem vulnerabilidades. Os dois cenários com axe ampliado para lista/configurações passaram novamente. A cobertura inclui professor 403, sessão/CSRF, período inválido, ausência de campos proibidos, upload desligado, executável renomeado/corrupção/tamanho, fixture com GPS gerado e EXIF retirado, PDF inválido/criptografado, contrato do FileStorage, hash/tamper, download auditado, exclusão, rollback, repetição e perda da confirmação do commit. A tela foi inspecionada a 390 px/200%, sem rolagem horizontal. Permanecem os avisos conhecidos de use client no build.

Não houve desvio do blueprint. O contrato local roda sempre; o contrato Supabase remoto não foi executado porque SUPABASE_TEST_* não estão configuradas, como previsto expressamente no bloco. Bancos de integração são locais descartáveis. O E2E inicia o servidor compilado com um preload exclusivo do teste que simula HTTP Storage para host fictício, exercitando o driver sem enviar documentos à nuvem; produção não carrega esse módulo. Bucket publicado e câmera em celular físico ainda dependem dos passos humanos. A decisão de internet instável para o offline continua pendente.

Fechamento com merge sem fast-forward para main, tag block-08-done e push pela autorização persistente da conversa. Para publicar: executar node --env-file=.env.demo scripts/database.ts migrate e depois Manual Deploy no Render. Para testar: secretaria registra aluno e período em três telas; direção habilita anexo somente após preparar o bucket privado; coordenação registra foto fictícia, baixa e exclui o atestado. A configuração opcional está em docs/deploy.md. O modo sem anexo dispensa novas chaves. Próximo bloco: 9, offline, somente com autorização e confirmação da necessidade.

### 2026-12-08 — Bloco 7 concluído e compatibilidade da lista corrigida — Codex / GPT-6

O humano autorizou avançar após relatar uma falha genérica. A consulta publicada com a conta fictícia da coordenação respondeu corretamente nos filtros novos, sem reproduzir a ação exata do relato. Foi identificada e reproduzida uma regressão no contrato GET /api/students: a interface antiga em cache rejeitava a resposta nova. O teste falhou antes e passou após restaurar o contrato original, preservando POST /api/students/list com dez por página. Correção em e10d3f4 e integração em 22c927e. A causa específica do relato continua não confirmada por falta da ação em que ocorreu.

O Bloco 7 implementa as três emissões, prévia em até três passos, lista paginada, download/reimpressão, revogação e configurações/modelos pela direção. A Ata usa o formato genérico provisório previsto no plano, com assinaturas e aviso explícito. A migration 0003 cria issued_documents, RLS, revogação condicional de privilégios e trigger de imutabilidade. Emissão usa revisão assinada de quinze minutos, digest técnico e idempotência por id. GET /api/verify/:code é público e limitado por IP, projeta somente os quatro campos públicos, sem aluno.

PDFKit gera PDFs A4 em memória com fonte Atkinson embutida, data por extenso, código aleatório de 128 bits e QR. O exemplo fictício inspecionado ficou em cerca de 10 KB e uma página; a suíte exige Ata padrão abaixo de 1 MB e confere acentos e texto idêntico após alteração de aluno, escola e ocorrência. Logos PNG são reencodados sem metadados e armazenados somente no Storage privado em demo/production; o payload guarda referência/hash, preservando a imagem original. Os testes recusam bucket público, chave pública, imagem alterada/ausente, downloads acima do limite e fallback para disco publicado. Não foi criado bucket nem usada chave privada remota pela ferramenta.

A rodada definitiva de pnpm check passou com 271 testes e build; pnpm e2e passou com 28 cenários. Os três novos cenários cobrem matrícula em três telas, perda da resposta de emissão sem duplicação, download, consulta anônima sem aluno, Ata pelo atalho, reimpressão, revogação, configuração de modelos e comparecimento. Axe passou nas telas novas; prévia a 390 px/200% e PDF A4 foram inspecionados visualmente. pnpm audit sem vulnerabilidades; drizzle-kit não encontrou diferença entre schema e migrations. Todos os bancos são locais descartáveis; o Storage é simulado nos testes. A migration foi aplicada ao desenvolvimento local, sem reset.

Sem desvio de escopo: o modelo provisório é uma alternativa expressa no bloco; o adaptador de Storage atende apenas ao logo, sem antecipar anexos de atestados. Dependências e razões estão nos checkpoints. Os avisos conhecidos de use client no build permanecem. Encerramento na main com merge sem fast-forward, tag block-07-done e push pela autorização já concedida nesta conversa.

Publicação ainda depende do humano: executar node --env-file=.env.demo scripts/database.ts migrate, aguardar Comando de banco concluído e usar Manual Deploy no Render. Para testar: entrar como direção e ajustar dados fictícios em Documentos; secretaria emitir matrícula e abrir o QR em janela anônima; coordenação emitir Ata de uma ocorrência e conferir a revogação. Logo é opcional e seus passos de bucket privado/chave no servidor estão em docs/deploy.md. Depois validar a exposição das doze tabelas e a versão publicada. Próximo bloco: 8, atestados, somente após autorização.

### 2026-12-08 — Revisão da lista de alunos concluída — Codex / GPT-6

O humano pediu acesso claro à edição, menos rolagem e filtros por turma. A lista passou a mostrar dez alunos por página, com contagem, total de páginas e navegação acima/abaixo dos resultados. Editar aluno abre o formulário diretamente. A busca por nome é global e ignora acentos/caixa, combinada com turma atual e ativos/inativos antes de paginar. POST /api/students/list mantém nomes no corpo; a listagem usa resposta mínima de identificação/turma e conserva contatos no detalhe protegido. Filtros/página ficam somente em memória por conta/papel e são preservados ao voltar da edição; sair/trocar de conta limpa o estado. Paginar restaura foco nos resultados.

Três testes novos falharam antes da rota e passaram após a correção; a matriz também cobre o novo endpoint. A suíte passou com 241 testes e build, e pnpm e2e passou com 25 cenários. Dois fluxos novos cobrem nome sem acento fora da página inicial, filtros combinados, paginação, edição, retorno com filtros mantidos, troca de conta sem reload, vazios, retentativa, axe e layout a 390 px/200%. Auditoria sem vulnerabilidades e tipos/lint conferidos. Não houve alteração de permissões, dependências ou migrations. O Docker estava fechado e foi iniciado para usar somente o banco de testes local, sem resetar volumes.

Checkpoint 3832a04, fechamento em merge sem fast-forward na main com nova tag block-06-ux-done, preservando block-06-done. O envio ao GitHub segue a autorização de push já concedida na sessão; o painel/deploy manual do Render continuam humanos. Nenhum trabalho do Bloco 7 foi iniciado.

Envio concluído: a main foi publicada em b1e010b com a tag block-06-ux-done, e a consulta remota confirmou esse commit. Falta somente o deploy manual no Render para disponibilizar esta revisão; não há migration a aplicar.

### 2026-12-08 — Código do Bloco 6 enviado ao GitHub — Codex / GPT-6

O humano pediu explicitamente para executar o envio. git push -u origin main --follow-tags concluiu com sucesso e publicou a main com o fechamento aa44af1 e as tags locais até block-06-done. A consulta remota confirmou o commit da main. Esta entrada atualiza o estado após o envio; os registros anteriores de ausência de push descrevem o estado histórico daqueles checkpoints. O código da aplicação não mudou, e os testes aprovados continuam sendo 237 e 23 e2e. O painel do Render não foi alterado pela ferramenta; falta selecionar main e executar o deploy manual para disponibilizar a nova opção.

### 2026-12-08 — Bloco 6 concluído, incluindo D-006 — Codex / GPT-6

O humano aprovou o cadastro mínimo automático pela entrada manual. Coordenação e direção podem digitar nome e escolher a turma no primeiro passo da ocorrência; o terceiro passo grava aluno, matrícula, ocorrência e auditoria em uma única transação. Abandonar o formulário não cria cadastros. Repetir o mesmo envio após perder a resposta mantém somente um aluno, uma matrícula e uma ocorrência. A interface oferece identidades de mesmo nome/turma antes de criar um homônimo, e as permissões anteriores são mantidas. Não houve migration ou dependência adicional para essa entrada.

O bloco inteiro passou em pnpm check com 237 testes e build, pnpm e2e com 23 cenários e pnpm audit sem vulnerabilidades. Quatro testes novos da API cobrem autorização, concorrência/repetição, rollback e homônimos; dois e2e cobrem três passos, perda de resposta, escolha do cadastro existente e ausência da opção para professor. A captura de tela a 390 px e letra de 200% foi revisada, sem rolagem horizontal. As demais verificações de CSV, transferência, histórico e proteção de contatos continuaram passando.

Checkpoint de implementação d84db1a. Fechamento local com merge sem fast-forward na main e tag block-06-done, sem push/deploy. Critérios do Bloco 6 conferidos: turmas e alunos, inativação, períodos, transferência com uma matrícula ativa, CSV em três passos e Windows-1252/UTF-8, simulação, repetição por matrícula, erros/limites e auditoria. A inclusão da entrada manual é a ampliação aprovada D-006. Avaliação com a escola, decisão sobre offline e publicação da nova versão continuam tarefas externas; nenhum trabalho do Bloco 7 foi iniciado.

### 2026-12-08 — Bloco 6 implementado; decisão de entrada manual pendente — Codex / GPT-6

A branch block-06-students-classes implementa doze rotas de gestão, telas de alunos/turmas, cadastro e edição, inativação/reativação, histórico e transferência. O CSV do Excel é decodificado em UTF-8/Windows-1252 e revisado antes de gravar. A revisão assinada é vinculada ao ator, conteúdo e estado dos cadastros, dura quinze minutos e é refeita se houver alteração ou reinício do servidor. Reimportar pela matrícula atualiza sem duplicar e pode transferir preservando períodos. Dados de responsável e telefone permanecem exclusivos dos papéis de gestão. Não foi necessária migration adicional.

pnpm check passou com 233 testes e build. pnpm e2e passou com 21 cenários, incluindo quatro novos fluxos com axe e verificação de layout móvel a 200%. pnpm audit não encontrou vulnerabilidades. Foram corrigidos o conflito entre a rota de detalhes e a busca exclusivamente por POST, as expectativas do início agora com Alunos e turmas habilitado e a espera da tela de login no teste de troca de usuário. Nenhuma asserção foi removida ou enfraquecida.

O Bloco 5 foi validado na URL pública com dois cenários e onze tabelas protegidas. Uma primeira visita após quinze minutos sem acesso da ferramenta mostrou O sistema está acordando e chegou ao login em cerca de 4,1 segundos. O fechamento foi integrado na main em 0f2d8d8 com a tag block-05-done. A branch atual incorpora esse fechamento. Não houve push. A entrada manual D-006 não foi implementada porque a pergunta da escolha ainda aguarda resposta; as demais entregas do Bloco 6 estão prontas para revisão. Nenhum trabalho do Bloco 7 foi iniciado.

### 2026-12-08 — Correção dos comandos da demonstração — Codex / GPT-6

O humano forneceu https://coordenafacil.onrender.com/entrar e informou que o Supabase continuava sem tabelas após os comandos anteriores. A consulta HTTP confirmou /health 200 e APP_ENV demo; uma consulta somente aos metadados PostgreSQL confirmou o projeto configurado em .env.demo e ausência de tabelas em public/drizzle, sem imprimir credenciais ou registros.

Uma reprodução isolada no Node 26.13.1 demonstrou que --env-file combinado com --run não carrega o arquivo para o script chamado, permitindo o uso posterior do .env local. O roteiro passou a chamar diretamente scripts/database.ts e scripts/check-supabase-exposure.ts. Quatro novos testes executam os comandos do roteiro com ambientes temporários e validam as recusas antes de qualquer conexão. Falharam antes da correção e passaram depois. pnpm check passou com 207 testes e build. Sem alteração de dependências ou interface; e2e não foi repetido.

Nenhuma escrita remota foi feita pela ferramenta. O humano deve executar os comandos corrigidos de migration, conta inicial e seed antes da fumaça publicada, da checagem de exposição e da conclusão do bloco.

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

### 2026-12-08 — Orientação de configuração no Render — Codex / GPT-6

O humano informou que publicou o código no GitHub e pediu instruções mais claras para os campos do Render. O roteiro recebeu a ordem explícita Supabase antes da publicação e uma seção para New → Web Service, com Name, Node, branch, região, raiz vazia, Free, comandos completos, health check e cada variável. A alternativa Blueprint foi separada para não misturar os formulários. Ainda não foram informados o endereço do repositório, a configuração do banco ou a URL do serviço. Esta alteração é só de documentação; a validação publicada continua pendente.

### 2026-12-08 — Bloco 5, preparação local concluída — Codex / GPT-6

O humano autorizou iniciar o próximo bloco. Foi criado render.yaml para um único Web Service Node, com plano Free, Virginia, Node 26, pnpm fixado no build, APP_ENV=demo, armazenamento supabase, health check e segredos preenchidos no painel. Publicação automática fica desligada. O comando de início usa Node diretamente e migrations/seed continuam explícitos. A documentação oficial dos provedores foi consultada e vinculada em docs/deploy.md.

O verificador check:exposure valida a chave pública antes de verificar as onze tabelas e recusa dados, tabela acessível mesmo vazia, rede indisponível e resultado inconclusivo. Também recusa chaves de serviço e URLs que poderiam encaminhar credenciais a outro destino. O comando não imprime URL, chave ou conteúdo. Seus testes incluem cobertura do inventário do schema e saída de erro do processo real. Não há SDK ou autenticação Supabase na aplicação.

Os testes de publicação verificam YAML real, SPA, cache, /health/* fora do fallback e encerramento do processo com armazenamento local em demo/production. O fallback de /health/* foi corrigido. Os fluxos e2e do caso completo e da busca foram extraídos para helper compartilhado, preservando as asserções e contagem. E2E_BASE_URL seleciona apenas os dois testes publicados, com guarda de ambiente demo e sem inicializar banco ou migrations. Isso foi testado e a seleção de dois cenários foi confirmada por --list.

pnpm check passou com 203 testes Vitest e build, pnpm e2e passou com 17 cenários locais e pnpm audit não encontrou vulnerabilidades. Uma primeira execução e2e atingiu o tempo total do teste antigo de abertura fria durante axe/foco, antes do login. O orçamento total desse cenário passou de 30 para 60 segundos, mantendo asserções e tempos individuais; a repetição completa passou. A única dependência nova é yaml 2.9.1 para validar o Blueprint. Permanecem os avisos conhecidos de use client no build.

Código salvo em 6fd6ad8, na branch block-05-demo-deploy. A parte humana está pronta para execução em docs/deploy.md. O repositório ainda não tem remoto e nenhum serviço foi criado, configurado ou acessado pela ferramenta. Sem URL pública, não foram feitas fumaça remota, exposição real, validação das extensões no Supabase ou observação de retomada após ociosidade. A primeira visita fria pode mostrar a página do Render antes do HTML da aplicação, limitação registrada no roteiro.

Continuar nesta branch depois que o humano executar o roteiro e fornecer a URL. Usar as variáveis guardadas localmente para a exposição, sem pedir segredos no chat. Registrar resultados, região efetiva e URL; concluir o bloco somente após os critérios publicados passarem. Sem merge, tag block-05-done ou push nesta etapa, conforme a passagem humana exigida pelo bloco.

### 2026-12-07 — Revisão da seleção de aluno concluída — Codex / GPT-6

O humano preferiu adiar a entrada manual para a etapa de alunos e turmas. A proposta D-006 foi registrada para avaliar nessa etapa; não houve mudança do modelo de dados ou das permissões. Foram concluídas as sugestões automáticas durante a digitação e a seleção que exibe nome e turma uma vez, com Trocar aluno e foco pelo teclado. A escolha pela turma continua como alternativa no mesmo passo.

As verificações da revisão passaram: pnpm check com 186 testes e build, 14 e2e completos e um cenário adicional executado isoladamente para debounce, limite mínimo, seleção única e troca por teclado; auditoria sem vulnerabilidades. Como esta conclusão muda somente documentação e escopo futuro, as verificações anteriores foram preservadas. Merge local da branch block-04-student-selection para main, com tag block-04-ux-done, sem mover block-04-done e sem push. Próximo passo: Bloco 5, quando o humano autorizar.

### 2026-12-07 — Revisão da seleção de aluno, checkpoint — Codex / GPT-6

O humano pediu sugestões enquanto digita, eliminação da repetição de nome e turma depois da escolha, opção manual para a coordenação e uma tela simples. A busca agora dispara após duas letras e pausa de 300 ms. Uma alteração cancela a requisição anterior. A seleção troca os campos e listas por uma única identificação, com Trocar aluno. Os recentes aparecem somente com o campo vazio. Procurar pela turma abre a alternativa no mesmo passo.

O fluxo de referência usa a busca automática e mantém três telas e oito interações. Os 14 e2e existentes passaram. Um cenário novo, executado isoladamente, passou verificando o limite mínimo, debounce, uma única identificação, seleção pelo teclado e foco ao trocar. pnpm check passou com 186 testes e build; pnpm audit sem vulnerabilidades. A inspeção visual no navegador confirmou a simplificação. Código salvo em 1377baf na branch block-04-student-selection.

A entrada manual depende da escolha D-006, apresentada ao humano enquanto os demais ajustes eram implementados. Hoje a ocorrência exige student_id. A recomendação é guardar automaticamente nome e turma ao salvar, sem exigir cadastro em outra tela, para preservar o histórico. A alternativa é guardar os dados somente naquela ocorrência, mudando o vínculo do modelo. Não implementar essa parte antes da resposta. Não houve alteração de banco ou permissões. A revisão permanece na branch, sem merge e sem mover a tag original.

### 2026-12-07 — Bloco 4 concluído — Codex / GPT-6

O caso fictício completo está implementado, do registro pelo professor até assumir, anotar, combinar retorno e resolver pela coordenação. Inclui listas com filtros, correção, histórico do aluno, linha do tempo, reabertura, exclusão lógica e o campo SIGE controlado pela direção. O professor vê só seus registros; a secretaria não acessa ocorrências. O servidor confere o recurso e a janela de 24 horas, com auditoria transacional e criação idempotente por id.

O humano autorizou a melhor implementação com dados fictícios. A decisão D-005 mudou a busca planejada para POST com q no corpo, mantendo nomes fora de URLs. BLUEPRINT, BLOCKS e README foram atualizados. A busca devolve somente id, nome e turma atual de até 20 alunos, aceita acentos, caixa e erro de digitação e exige sessão e CSRF. Todos os quatro papéis podem consultar esses dados mínimos. A interface cancela a busca anterior ao editar o termo, descarta seus resultados e permite tentar novamente após uma falha. Não houve novas dependências.

pnpm check passou com 186 testes Vitest e build, pnpm e2e com 14 testes Chromium e pnpm audit sem vulnerabilidades. Os e2e cobrem o caso completo, três telas e oito interações no fluxo de referência do professor, axe nas telas novas, 360 px e letra a 200%, reenvio idempotente, SIGE, permissões, reabertura, exclusão e comportamento da busca. As suítes usam exclusivamente PostgreSQL local descartável e dados fictícios. Os cinco casos do seed já correspondiam a AVALIACAO e foram mantidos.

As rodadas anteriores revelaram estouro de linha no texto do fuso a 200%, espera prematura da linha do tempo e navegação antes do fim do logout nos testes. Foram corrigidos. A suíte da API foi serializada após disputa entre hashes Argon2 causar timeout em testes de login, preservando algoritmo, parâmetros, asserções e prazos. A rodada final passou. O build mantém os avisos conhecidos de use client das dependências.

Fechamento local na main com merge sem fast-forward e tag block-04-done, sem push. Para testar manualmente: entrar como teacher1@demo.example e registrar um caso com busca; sair e entrar como coordination@demo.example; assumir, anotar, salvar retorno e resolver. A senha inicial das contas fictícias é a do README. Próximo passo: Bloco 5, publicação de demonstração com Supabase e Render, quando o humano mandar seguir.

### 2026-12-07 — Bloco 4, checkpoint de ocorrências — Codex / GPT-6

Resultado parcial, aguardando a decisão D-005. Registro em três passos, listas, correção, histórico, linha do tempo, responsável, anotações, retorno, estados, exclusão lógica e configuração SIGE estão implementados. O professor registra em três telas e oito interações no e2e. A busca no PostgreSQL já tolera acentos, caixa e erro no primeiro nome dentro do nome completo, com até 20 resultados. Sua rota HTTP e o campo na interface aguardam a escolha do humano entre o GET do plano e o POST proposto para manter nomes fora de URLs.

Contratos ficam em shared/occurrences.ts, regras em policies e modules/occurrences, e as páginas em apps/web/src/pages. Criação usa idempotência com lock por id e UUIDv7 no navegador. Mudanças por recurso usam FOR UPDATE e transação com auditoria. Registros antigos continuam corrigíveis após desativar o aluno ou tipo. Os cinco exemplos do seed foram conferidos com AVALIACAO e já correspondem ao roteiro.

pnpm check passou com 183 testes Vitest e build. pnpm e2e passou com 12 cenários Chromium, incluindo axe nas telas novas, 360 px com letra a 200%, reenvio após resposta incerta, SIGE, permissão, reabertura e exclusão confirmada. pnpm audit não encontrou vulnerabilidades. A suíte da API executa arquivos em sequência para evitar disputa de recursos entre hashes Argon2 reais. Não foram reduzidas asserções, parâmetros de segurança ou prazos dos testes. O build mantém os avisos conhecidos de use client.

Código salvo na branch block-04-occurrences, sem merge, tag nova ou push. Para retomar, ler AGENTS e este estado, receber a decisão D-005 e integrar a busca ao assistente. Depois testar autorização da rota e busca pelo navegador, rodar os comandos de verificação e finalizar o bloco. Não reiniciar os blocos concluídos.

### 2026-12-07 — Bloco 3 concluído — Codex / GPT-6.1-sol

Foram implementados o login no navegador, troca de senha obrigatória, início por papel, acesso negado, página não encontrada e recuperação de conexão. Os componentes solicitados estão em components, com fonte local, tokens de contraste e tamanho ajustável. A checklist dos quinze princípios está em docs/ux-checklist.md. Os cartões das funções futuras aparecem desabilitados e identificados como “Em breve”.

O cliente HTTP valida respostas e envia CSRF. A sessão fica em memória. O aviso de expiração permite continuar, e a nova entrada acontece em diálogo sem desmontar o formulário da mesma conta. A preferência de letra é o único dado persistido pela interface. O novo endpoint público informa apenas o ambiente. idleExpiresAt foi acrescentado às respostas de sessão para o aviso.

O casco PWA usa manifesto, fonte e ícone locais e precache de arquivos estáticos. As respostas da API e health usam a rede. O Fastify agora serve index.html, manifesto, ícone e service worker explicitamente, com os cabeçalhos de cache adequados.

A verificação pnpm check passou com 154 testes e build. Oito e2e passaram com banco local descartável e servidor compilado. Cobrem login real, troca obrigatória, saída, permissão, teclado, axe nas páginas, indisponibilidade, atraso na resposta, 360 px, letra a 200%, tamanho dos botões, faixa de demonstração, preservação de formulário e ausência da API no Cache Storage. O teste AST exige textos e rótulos centralizados.

As primeiras rodadas encontraram rótulos acessíveis que omitiam o texto A−/A+, campos duplicados no diálogo fechado e ausência de index.html para o precache. Foram corrigidos. Outro teste revelou que o foco agendado podia chegar depois da navegação e interferir com a saída por teclado. O foco passou ao efeito de layout e o fluxo completo passou.

A aparência foi inspecionada em desktop e em 360 px com 200% de letra. O login e a saída também passaram pelo servidor de desenvolvimento em 127.0.0.1:5173. A auditoria atual registrou zero vulnerabilidades após atualizar a dependência transitiva glob do Workbox. O build ainda emite avisos de diretivas “use client” das dependências, registrados como dívida.

A implementação segue o blueprint. A validação com usuários e celular físico permanece no roteiro de avaliação. O próximo passo é o Bloco 4, ocorrências com acompanhamento.

### 2026-12-07 — Bloco 2 concluído — Codex / GPT-6.1-sol

Foram implementados login, consulta da sessão, logout, troca obrigatória de senha e gestão de usuários pela direção. O comando admin:create cria a primeira direção com senha provisória exibida uma vez. As senhas usam argon2id e a política rejeita senhas curtas, apenas espaços e itens da lista comum. Cookies, CSRF, expiração, políticas centrais e auditoria estão conectados ao Fastify. As respostas não contêm hashes de senha.

A migration 0002 cria login_throttles para bloquear o par conta/IP de forma persistente e sem armazenar esses identificadores brutos. AUTH_SECRET é obrigatório ao publicar. Os papéis de acesso e eventos oficiais são compartilhados pelo pacote shared. O README documenta o contrato da API e o fluxo de cookies e CSRF para o Bloco 3.

`pnpm check` passou com 149 testes e build. A suíte cobre cada rota e papel, ausência de sessão, autoria e prazo de edição nas políticas, cookies seguros, bloqueio progressivo e por IP, expiração, troca de senha, CSRF, CORS fechado, revogação de sessões, auditoria e redação dos logs. A criação inicial foi testada em banco vazio pelo comando real, inclusive com APP_ENV=production sobre dados exclusivamente fictícios e locais.

`pnpm e2e` passou com 1 cenário. Houve um timeout inicial durante a avaliação do axe. A repetição com os mesmos testes e verificações passou em 7,7 segundos. `pnpm audit` registrou zero vulnerabilidades. A comparação do drizzle-kit confirmou que o schema e as migrations correspondem.

A migration foi aplicada ao banco local de desenvolvimento. Pela origem do Vite, um login de direção fictícia permitiu listar os seis usuários e sair com HTTP 204. O exemplo PowerShell foi ajustado para enviar JSON também no logout.

A implementação segue o blueprint. Sessões expiradas e chaves antigas de bloqueio ainda precisam de rotina periódica de limpeza. Os testes de contas e permissões do usuário final pela interface entram com o Bloco 3. O próximo passo é a fundação da interface.

### 2026-12-07 — Bloco 1 concluído — Codex / GPT-6.1-sol

Foram criadas as dez tabelas da fatia vertical em Drizzle, em duas migrations incrementais. As restrições, índices, função de normalização, trigger de auditoria, RLS e revogação condicional estão no SQL versionado. O schema e as migrations foram comparados pelo drizzle-kit, sem diferenças pendentes.

Os comandos de migration, referência e seed agora operam sobre o banco. O reset recria o banco local de desenvolvimento e aplica migrations e referências. A execução real do reset foi feita após confirmar que o banco local ainda estava vazio. Duas execuções do seed mantiveram 6 usuários, 6 turmas, 120 alunos, 5 ocorrências e 5 matrículas históricas encerradas. Os acessos de demonstração estão documentados no README.

Os testes PostgreSQL passaram com extensões em public e extensions. Cobriram migrations em banco vazio e concorrentes, restrições de matrícula e chaves estrangeiras, histórico de transferência, auditoria imutável, RLS sem políticas, revogação condicional com papéis presentes, busca com acentos e erro de digitação, rollback de seed interrompido e repetição preservando senhas. O seed de produção foi recusado antes de conectar ao banco.

`pnpm check` passou com 42 testes e build, `pnpm e2e` passou com 1 cenário e `pnpm audit` registrou zero vulnerabilidades. Foi necessário fixar a dependência transitiva esbuild do carregador legado do drizzle-kit em uma versão corrigida. A geração de migrations foi testada após o ajuste.

A implementação segue o blueprint. A compatibilidade com o schema de extensões do Supabase foi exercitada no PostgreSQL local. A conexão com o serviço hospedado entra no Bloco 5. A dívida restante são dois pacotes transitivos descontinuados do drizzle-kit, registrados acima. O próximo passo é o Bloco 2.

### 2026-12-07 — Bloco 0 concluído — Codex / GPT-6

O primeiro `pnpm db:up` retornou erro enquanto o PostgreSQL inicializava um volume vazio no Windows. O processo terminou e os dois bancos aceitaram consultas. O Compose agora tolera até cinco minutos de inicialização antes de contar falhas. A primeira consulta de saúde bem-sucedida libera o serviço imediatamente.

Na repetição em clone limpo, com um novo volume, `pnpm install --frozen-lockfile` e `pnpm db:up` passaram. Duas conexões pelo `psql` confirmaram o nome de cada banco com `SELECT current_database()`. Com o PostgreSQL ativo, `pnpm check` passou na formatação, lint, tipos, 19 testes e build. `pnpm e2e` passou em um cenário Chromium que cobre a página inicial, teclado, acessibilidade e API na mesma origem. `pnpm audit` informou zero vulnerabilidades conhecidas.

A interface e a rota `/health` também responderam via `pnpm dev`. A arquitetura segue o blueprint. A primeira execução no GitHub Actions depende da publicação do repositório. O próximo bloco é o modelo de dados mínimo.

### 2026-12-05 — Bloco 0, base do projeto — Codex / GPT-6

**Resultado parcial.** A branch `block-00-base` contém o monorepo, os testes, o Compose, os scripts de desenvolvimento, a configuração de CI e o README. O `main` contém o projeto inicial. A validação do banco é o último critério pendente para o merge e a tag.

**Verificações executadas.** Em clone limpo, `pnpm install --frozen-lockfile`, `pnpm check` (19 testes), `pnpm e2e` (1 cenário Chromium com axe) e `pnpm audit` (zero vulnerabilidades conhecidas) passaram. Na pasta de trabalho, `pnpm dev` serviu a página e o `/health` na mesma origem em 320 e 1280 px. O teste de ambiente inválido verifica o encerramento real do processo antes de escutar conexões.

**Pendência para retomar.** `pnpm db:up` ainda não iniciou o PostgreSQL. O instalador por usuário informou que precisa do recurso “Plataforma de Máquina Virtual”. Depois da instalação pelo usuário, começar com `docker version`. O workflow do GitHub Actions está configurado para usar o mesmo SQL de inicialização. Sua primeira execução remota depende de publicar o repositório.

**Escopo.** Migrations, seeds com registros e criação de contas dependem do modelo de dados dos próximos blocos. O Supabase e o Render estão previstos para a demonstração no Bloco 5.

Plano do Bloco 7 — autorizado em 08/12/2026
1. Criar issued_documents com RLS, código aleatório e retrato imutável dos dados usados no PDF.
2. Implementar configurações da escola e textos parametrizados, editáveis somente pela direção.
3. Gerar os três PDFs A4 com fonte local embutida, QR, prévia, emissão idempotente e reimpressão auditada.
4. Restringir modelos por papel; secretaria não consulta nem emite Ata; verificação pública retorna somente quatro campos.
5. Criar fluxo simples em até três telas, lista paginada, revogação e atalho na ocorrência.
6. Testar PDF extraído, acentos, tamanho, snapshots, códigos, permissões, RLS e emissão no navegador; executar check/e2e/audit.
7. Documentar migration explícita antes de publicar e encerrar com merge/tag, sem avançar ao Bloco 8.
Dependências: pdfkit para PDF A4 com fontes embutidas (evita navegador headless no Render); qrcode para PNG do QR (evita implementação própria); mesma fonte Atkinson já usada no web; pdf-parse somente em testes para conferir o PDF real. Tipos correspondentes só em desenvolvimento.
Checkpoint: correção de compatibilidade e10d3f4 integrada à main. O teste novo falhou antes e passou depois; suíte de alunos com 24 testes e typecheck aprovados. O erro relatado pelo humano ainda não foi identificado com certeza.
Dependência adicional: pngjs valida e reencoda o logo PNG no servidor, verificando CRC e removendo metadados. Limites de bytes e pixels vêm antes da descompressão. Alternativa descartada: aceitar os bytes originais ou manter um parser de imagem próprio.
Checkpoint do Bloco 7: migration 0003, retratos imutáveis, emissão idempotente, revisão assinada por 15 minutos, restrições por modelo, QR e verificação pública implementados. Primeira suíte de documentos passou com 21 testes. As telas e configurações estão em validação; falta e2e e fechamento geral. A migration ainda NÃO foi aplicada ao Supabase.
Checkpoint de validação — Codex / GPT-6
- Primeira rodada completa passou com 263 testes e build; os 28 e2e passaram. A ampliação posterior conferiu rollback da auditoria, paginação, CSRF, metadados PNG e integridade do logo.
- Ajuste antes do fechamento: logos persistidos vão para Storage privado no ambiente publicado; o banco guarda apenas referência e SHA-256. PDF sem logo dispensa essa configuração. Preservar objetos antigos garante reimpressão; imagem ausente/alterada causa erro explícito. O adaptador local existe somente em development, e os testes usam memória/fetch simulado.
- A suíte de documentos passou novamente, com 25 testes. Falta finalizar testes do adaptador e repetir check/e2e sobre o estado definitivo. Migration 0003 aplicada somente no desenvolvimento local. Supabase e Render ainda precisam dos passos humanos documentados; nenhuma migration remota foi executada.

Plano do Bloco 8 — autorizado pelo humano
1. Criar medical_certificates e files, com RLS, índices, restrições e revogação condicional de privilégios.
2. Implementar registro idempotente, lista paginada/filtros, detalhe e exclusão lógica auditados, somente para secretaria/coordenação/direção.
3. Manter anexo desligado por padrão e recusar arquivo quando desabilitado; configuração somente pela direção.
4. Criar FileStorage local privado e Supabase privado, com contrato local obrigatório e contrato remoto condicional apenas com SUPABASE_TEST_* explícitas.
5. Validar magic bytes/tamanho e normalizar imagens com sharp (1600 px, JPEG ~80, sem EXIF); validar PDFs e manter download autenticado/auditado.
6. Criar assistente Aluno → Datas → Salvar, incluindo foto opcional, compressão/prévia/giro quando habilitado; lista com filtros e paginação.
7. Cobrir permissões, datas, campos proibidos, uploads, GPS/EXIF, download, rollback/repetição e e2e com/sem anexo; executar check/e2e/audit.
8. Documentar migration/bucket no deploy e fechar o bloco com merge/tag, enviando ao GitHub pela autorização persistente; não iniciar offline.
Dependências planejadas: sharp, explicitamente requerido no bloco, para decodificação limitada e remoção de EXIF; pdf-lib para validar e normalizar PDFs sem executar seu conteúdo (alternativa: aceitar apenas o cabeçalho, insuficiente para validar o arquivo). Não será usado navegador headless nem serviço pago.
A publicação do Bloco 7 ainda não foi confirmada pelo humano; isso não impede desenvolver e testar localmente o Bloco 8. Migrations remotas continuam explícitas e humanas.
Checkpoint do Bloco 8 — Codex / GPT-6
- Núcleo/API, migration 0004, armazenamento privado, normalização de arquivos e telas implementados. A primeira rodada aprovada teve 45 testes (atestados, contrato e modelo de dados), incluindo GPS gerado na fixture, limite de pixels, exclusão e rollback. Tipos da API, web e e2e passaram.
- Docker estava fechado; a ferramenta iniciou o Desktop por usuário e subiu o banco existente sem resetar volumes. As falhas iniciais por conexão recusada foram de ambiente; os testes foram repetidos com o PostgreSQL saudável, sem skips ou alterações de asserções.
- O contrato local sempre roda; contrato Supabase é gerado somente com SUPABASE_TEST_* explícitas, conforme o bloco. Elas não estão configuradas aqui. E2E usa o servidor compilado e o driver Supabase real com um preload exclusivo do processo de teste que simula HTTP para um host fictício; o código de produção não contém escape para disco em demo.
- Falta validar os novos e2e, inspeção visual, check/audit completos e documentação de publicação. Migration remota não executada; flag de anexos permanece desligada por padrão.
Checkpoint de navegador — Codex / GPT-6
- Os 17 testes de atestados passaram novamente, incluindo GPS/EXIF e PDF criptografado/inválido. Os três e2e novos passaram, com cadastro sem arquivo em três telas, atalhos inclusivos, resposta perdida sem duplicação, filtros, foto comprimida/girada, download protegido, exclusão lógica e professor bloqueado.
- Corrigida a prévia bloqueada pela CSP: o teste falhou antes (naturalWidth/naturalHeight zero e erro img-src no trace) e passou depois de permitir blob apenas em img-src. Preservadas as demais diretivas do Helmet. Um timeout inicial de abertura do navegador não se repetiu com as mesmas asserções e prazos; nenhum teste foi desativado.
- Auditoria sem vulnerabilidades. Falta check/e2e completos, comparação final de migrations e fechamento. Contrato Supabase remoto não executado porque SUPABASE_TEST_* não estão configuradas; cenário de Storage em e2e usa somente host fictício/interceptador de teste.
Checkpoint de integridade — Codex / GPT-6
- Reproduzido um caso em que o commit já ocorreu e somente sua confirmação se perdeu: a limpeza anterior removia o arquivo de um atestado válido. O novo teste falhou antes, com FILE_STORAGE_UNAVAILABLE no reenvio/download, e passou após consultar a existência dos metadados antes de remover o objeto.
- Em incerteza de conexão com o banco, o objeto privado é preservado; em rollback confirmado, a limpeza continua funcionando. O reenvio recupera o mesmo atestado sem duplicar ou perder o arquivo. Suíte de atestados passou com dezoito testes; nova verificação completa em fechamento. Reconciliação de resíduos privados não referenciados fica vinculada à futura retenção do Bloco 13.

Plano de correção da atualização PWA — Codex / GPT-6
1. O humano relatou que a interface fica uma versão atrás após deploy e pediu comandos claros.
2. Consulta HTTP pública confirmou que o bundle publicado já contém /atestados e /documentos; o Git remoto está em d8a4ba8.
3. Identificado registerType=prompt com registerSW sem onNeedRefresh: o worker novo fica aguardando sem botão na tela.
4. Exibir aviso persistente com Atualizar aplicativo, orientando salvar antes de atualizar, sem recarregar automaticamente formulários.
5. Cobrir aviso/ação com regressão e conferir build, testes e fluxo no navegador; documentar comandos exatos e publicação da correção.
Checkpoint PWA — Codex / GPT-6
- Regressão real reproduzida: foi instalado um service worker novo a partir de uma mudança no sw.js do build local; registration.waiting ficou verdadeiro, mas não havia botão. O e2e falhou antes em Atualizar aplicativo invisível.
- Implementados onNeedRefresh, aviso acessível com orientação para salvar e atualização somente por ação explícita. O mesmo e2e passou, preservando um nome fictício ainda não salvo até a confirmação e verificando a troca do worker/recarregamento depois do clique.
- Os oito e2e de login/casco PWA e o novo cenário passaram (nove no total), incluindo axe no aviso. Testes web (12), tipos de todo o workspace e build aprovados. Verificação completa em execução; sem mudança de banco, API ou permissões.

Plano da revisão de atestados — Codex / GPT-6
1. O humano pediu opção Outro além dos atalhos de um, dois e três dias e perguntou sobre anexo.
2. Tornar Outro período explícito, focar o primeiro dia e orientar o preenchimento livre, preservando os calendários e o cadastro em três passos.
3. Diferenciar seleção manual dos atalhos e preservar datas ao voltar da revisão.
4. Explicar na tela quando anexos estão desligados, sem habilitar upload ou alterar permissões por inferência.
5. Consultar somente a configuração pública/autenticada da demonstração para orientar a habilitação pela direção e pelo bucket privado; nunca imprimir chaves.
6. Validar com e2e de período maior que três dias, anexos desligados/ligados, tipos, check/audit e registrar publicação da revisão.
Checkpoint da revisão de atestados — Codex / GPT-6
- Outro período implementado com foco no primeiro dia, orientação explícita, seleção manual independente dos atalhos e preservação ao voltar. Calendários continuam sempre disponíveis e não há limite de três dias.
- Tela informa quando anexos estão desativados e aponta o caminho de habilitação pela direção. Consulta autenticada somente de leitura confirmou attachmentEnabled=false na demonstração; logout concluído e nenhum conteúdo/chave foi impresso. A configuração não foi alterada pela ferramenta.
- Regressão de navegador falhou antes por ausência de Outro período; o cenário ampliado cobre dez dias, foco, retorno, revisão e filtro. Testes web (12), tipos e audit sem vulnerabilidades aprovados. Falta fechamento da verificação completa e publicação do ajuste.
