# Checklist de segurança

Referência de organização: [OWASP ASVS](https://asvs.owasp.org/), com foco inicial em controles de nível 1. Este inventário técnico não é uma certificação nem afirma cobertura integral do ASVS. Estados publicados dependem de evidência do operador, não de testes locais.

| Controle | Estado da implementação | Evidência / pendência |
|---|---|---|
| Sessão opaca, hash no banco, cookie HttpOnly/Secure/SameSite | Implementado; produção a verificar | auth.test.ts; verificar cookie no domínio HTTPS publicado |
| Expiração absoluta/inatividade, troca obrigatória e bloqueio de login | Implementado | Testes de autenticação e limites de taxa; senhas provisórias fora de logs |
| Autorização central e isolamento por autoria/papel | Implementado | Catálogo global e matrizes por módulo; quatro perfis nos e2e |
| CSRF e ausência de CORS aberto | Implementado | POST exige token; testes de origem/cabeçalhos/autenticação |
| Validação de entrada e SQL parametrizado | Implementado | Zod em rotas/CSV/arquivos/métricas; sem nomes em URLs |
| Leitura/mutação sensível auditada e log sem conteúdo | Implementado | Transações, testes de falha da auditoria e imutabilidade no banco |
| Cabeçalhos, CSP, nosniff e HTTPS | Implementado/testado localmente | Helmet; domínio/proxy/TLS do piloto a validar |
| Upload privado, tamanho/tipo/magic bytes/EXIF | Implementado | Contratos de Storage e normalização; buckets reais a conferir |
| RLS sem políticas e privilégios públicos revogados | Implementado em dezesseis tabelas | pnpm check:exposure publicado pendente; falha de rede/chave inválida não aprova |
| Privilégio mínimo de banco | Script e teste local | scripts/runtime-role.sql; confirmar viabilidade e login customizado no pooler do Supabase antes do piloto |
| Segredos só no servidor e sem conteúdo em logs | Implementado | .env ignorado, parâmetros PG por ambiente, mensagens sanitizadas; configurar custódia/rotação humana |
| Exportação e remoção restritas à direção | Implementado | Isolamento por aluno, arquivos incorporados, bloqueio de reidentificação e auditoria preservada |
| Remoção física de anexos | Fila durável e repetição implementadas | Não liberar piloto com fila pendente; testar Storage real e política dos backups |
| Cache offline mínimo e saída segura | Implementado | Shell sem cache de API; computador compartilhado; testes de troca de conta e fila |
| Backup criptografado e recuperação isolada | Implementado/teste local obrigatório | Validar execução operacional, chave, volume, falha parcial e agenda em ambiente pago |
| Métricas sem relato/aluno e CSV sem fórmulas | Implementado | Esquema fechado, papel da sessão, exportação pela direção |
| Dependências | Verificação por pnpm audit | Guardar resultado atual; bloquear virada se houver alta/crítica |
| Aviso, base legal, retenção e contratos | Pendente humano | docs/lgpd.md e docs/portao-dados-reais.md |
| Revisão externa de segurança e resposta a incidente | Pendente humano | Exercício, contatos, evidências e decisão de reabertura |

Rotina de publicação: check → e2e → audit → migration por administrador → revisão dos grants de runtime → checagem de exposição → ensaio com quatro perfis e dados fictícios. Fazer backup/restore de ensaio antes de dados reais. Não transformar esta lista em “tudo aprovado” por comando de CLI.
