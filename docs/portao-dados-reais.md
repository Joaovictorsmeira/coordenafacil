# Portão para dados reais

**NÃO LIBERADO.** Atualizado em 12/12/2026. A demonstração continua em APP_ENV=demo com dados fictícios. Testes locais não comprovam a configuração do serviço publicado. A ferramenta não aprova itens jurídicos nem contrata planos.

| Item | Estado | Responsável / evidência necessária |
|---|---|---|
| Autorização formal da direção e, se estadual, Secretaria | Pendente humano | Direção/Secretaria; documento aprovado, escopo e piloto |
| Parecer do orientador/jurídico e avaliação de melhor interesse | Pendente humano | Orientador/jurídico; bases legais, sensíveis, direitos e obrigações de guarda |
| Controlador, encarregado e canal de atendimento | Pendente humano | Escola/Secretaria; contato publicado e procedimento de pedidos |
| Render pago e Supabase pago | Pendente humano | Administrador; contratos/planos ativos, sem dados reais no gratuito |
| Região e transferência internacional | Pendente humano | Jurídico/administrador; regiões efetivas dos dois serviços e contratos. [Regiões documentadas do Render](https://render.com/docs/regions) não incluem Brasil; não mudar a região ou contratar por decisão da CLI |
| Groq / IA em produção | Bloqueada no código | Integração indisponível em production; habilitação real exigiria revisão específica de tratamento/transferência e alteração futura autorizada |
| Backup e restauração de banco + arquivos | Teste local automatizado; validação operacional pendente | Operador; comprovar ida e volta em projeto isolado, custódia da chave, destino criptografado, agenda, RPO/RTO e teste periódico |
| Papel mínimo de banco e pooler | Script/teste local; viabilidade Supabase pendente | DBA; validar BYPASSRLS sem privilégios administrativos no pooler em sessão. Se indisponível, portão continua bloqueado até solução aprovada |
| Tabelas inacessíveis pela chave pública | Cobertura local; checagem publicada pendente | Administrador; executar pnpm check:exposure nas dezesseis tabelas sem erro ou resultado inconclusivo |
| Atualização e vulnerabilidades | Teste automatizado obrigatório | Responsável técnico; check/e2e/audit atuais, sem altas/críticas na versão implantada |
| Aviso de privacidade | Rascunho, não aprovado | Jurídico/encarregado; revisar docs/lgpd.md e `/privacidade`, preencher informações da escola |
| Retenção e supressões em backups | Desligada por padrão; prazo pendente | Direção/jurídico/operador; definir categorias/prazos, aprovar agenda, controle de supressões e expurgo de cópias |
| Contas e permissões do piloto | Pendente humano | Direção; criar primeira conta sem seed fictício e testar os quatro papéis, trocar senhas provisórias |
| Incidente, disponibilidade e suporte | Pendente humano | Escola/operador; responsáveis, canal, exercício de resposta e janela de manutenção |
| Teste em aparelhos reais e avaliação ética | Pendente humano | Orientador/direção; dispositivos, acessibilidade, consentimento/ética da avaliação, só casos fictícios no ensaio |

Cada aprovação deve apontar para uma evidência restrita e seu responsável/data, sem guardar dados de alunos neste repositório. Registrar decisão de virada e versão implantada. Se algum item faltar, manter demonstração fictícia. O modelo pago em `render.production.yaml` é um roteiro separado; não muda o serviço atual e não é autorização para o piloto.
