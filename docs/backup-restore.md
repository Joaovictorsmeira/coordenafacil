# Backup e recuperação

Implementação de aplicação: PostgreSQL 17 (`public`, `drizzle` e `extensions`) e conteúdo dos buckets privados dedicados a certificados/logos. Não é cópia da infraestrutura interna de Auth/Storage do Supabase nem de contratos/credenciais. Backups do banco do provedor não incluem os objetos do Storage; os arquivos precisam de cópia própria, conforme a [documentação do Supabase](https://supabase.com/docs/guides/platform/backups).

## Preparação pelo operador

Definir frequência, retenção de cópias, responsáveis, RPO/RTO, destino fora da máquina e custódia/recuperação da chave com a escola. Antes de dados reais, testar no ambiente pago e guardar evidência no portão. Esta CLI não cria agenda, conta, bucket ou plano pago.

O comando exige uma janela de manutenção: parar a aplicação e esperar requisições/envios terminarem. Não gerar backup com alterações concorrentes. Resolver a fila de remoção de anexos antes de copiar. Manter computadores offline pendentes fora da virada até conferir as supressões. A opção `BACKUP_APPLICATION_STOPPED=yes` confirma o procedimento operacional; não desliga o Render automaticamente nem prova que outro processo foi parado.

Instalar clientes PostgreSQL 17 ou usar `BACKUP_PG_CONTAINER` para o contêiner local. A alternativa Docker só aceita conexão local; nunca substitui silenciosamente um banco remoto por local. A senha do PostgreSQL vai em ambiente de subprocesso, não em argumento de linha de comando ou log. Erros de ferramentas externas são sanitizados.

Usar diretório temporário privado em disco criptografado/autorizado: o processamento usa arquivos temporários em `TEMP`/`TMPDIR`, com permissões restritas quando suportadas. A limpeza normal remove esses arquivos, mas queda do sistema exige conferência pelo operador. No Windows, confirmar ACL do perfil e criptografia do volume; chmod não substitui essa conferência. A senha do backup deve ter ao menos dezesseis caracteres, mantida em cofre separado; não copiar para chat, Git, terminal compartilhado ou Environment do serviço web.

## Criar

Em arquivo local restrito fora do Git, preparar `DATABASE_URL`, `BACKUP_PASSPHRASE`, `BACKUP_APPLICATION_STOPPED=yes`, `SUPABASE_URL`, chave secreta de Storage e os nomes dos buckets dedicados. Usar a conexão administrativa autorizada para backup, distinta da conexão de runtime. Buckets de certificados usam o prefixo `certificates/`; logos, `school-logos/`. Não misturar aplicações no bucket. A cópia recusa bucket público, objeto inesperado, referência ausente/hash diferente e remoção ainda pendente.

```powershell
node --env-file=.env.backup scripts/backup.ts backup C:\BackupAutorizado\copia.cfbackup
```

Linux/Git Bash também podem usar `scripts/backup.sh caminho.cfbackup` (carrega `.env` local). Nunca executar com `set -x`. Para desenvolvimento local, `BACKUP_STORAGE_DIRECTORY` aponta para a pasta `uploads` da aplicação e `BACKUP_PG_CONTAINER=coordenafacil-db-1`. Não usar essa configuração de disco para o ambiente publicado.

O pacote usa AES-256-GCM autenticado, chave derivada por scrypt com sal aleatório e nonce independente. Manifesto, dump e arquivos ficam dentro da criptografia. Hashes e tamanhos de cada entrada são conferidos. Arquivo existente não é substituído. Só considerar válido após mensagem de conclusão e ensaio de restauração. Se falhar, identificar/remover a cópia parcial conforme o procedimento do operador; não sobrescrevê-la automaticamente. Diretório `backups`, `.cfbackup` e `.dump` estão ignorados pelo Git, mas isso não autoriza guardar dados reais ali.

## Restaurar em destino separado

1. Criar **banco novo vazio** e buckets de ensaio privados vazios. Não apontar para o banco ativo nem reutilizar destino parcial. Conferir `RESTORE_DATABASE_URL`, `RESTORE_CERTIFICATE_BUCKET` e `RESTORE_LOGO_BUCKET`; o endereço do projeto de ensaio vai em `SUPABASE_URL`. Em teste local, `RESTORE_STORAGE_DIRECTORY` aponta para outra pasta vazia. As credenciais são do destino, não do serviço ativo.
2. Manter o aplicativo parado e executar:

```powershell
node --env-file=.env.restore scripts/backup.ts restore C:\BackupAutorizado\copia.cfbackup
```

3. Conferir conteúdo, contagens, hashes, download de anexos/logos, autenticação e as dezesseis tabelas com RLS sem políticas. A restauração prepara extensões nos schemas originais; usa lista de objetos do pg_restore para preservar schemas já preparados, sem editar valores do dump. O dump é aplicado em uma transação. A gravação externa dos arquivos vem depois; se falhar, o destino continua isolado e a operação termina com erro. Preparar outro destino vazio para repetir, sem abrir a cópia parcial aos usuários.
4. Aplicar o controle externo de supressões posteriores à data da cópia e o expurgo devido. Restaurar uma cópia anterior pode reintroduzir dados já anonimizados; a aplicação não consegue adivinhar eventos posteriores ao backup. Não reabrir antes da reconciliação.
5. Recriar/revisar grants do papel de runtime e sua senha, configurar segredos do destino, executar checagem de exposição e os quatro fluxos com dados fictícios. Só o operador autorizado decide a troca de conexão/virada. Conservar o ambiente original conforme o plano, sem excluir dados por comando automático.

O formato restaura somente entradas de nomes controlados, recusa duplicação/travessia e autentica todo o pacote antes de alterar o destino. Não há opção de restaurar por cima. Cópias antigas, chaves, logs operacionais e descarte seguem política humana. O teste automatizado `maintenance/backup.test.ts` usa apenas bancos/arquivos locais descartáveis e simula o contrato privado do Storage; não comprova o ambiente publicado.

## Papel de banco

`scripts/runtime-role.sql` cria papel sem login, sem propriedade das tabelas e sem privilégios de superusuário/criação de banco/papéis/replicação. Tem somente operações de aplicação; em audit_log/usage_metrics, SELECT e INSERT, sem UPDATE/DELETE/TRUNCATE/DDL. O teste local verifica a restrição e o funcionamento através de RLS.

A arquitetura mantém RLS sem políticas para bloquear a Data API. Por isso o papel do servidor precisa de BYPASSRLS. O script exige privilégio administrativo para concedê-lo; a disponibilidade no projeto Supabase **não foi comprovada**. Não substituir por superusuário no aplicativo nem adicionar políticas públicas para contornar falha. Se a concessão não for possível, registrar o impedimento e manter o portão real bloqueado até uma solução aprovada.

Após aplicar migrations como administrador, executar o SQL de grants, definir senha com `\password coordenafacil_api` no psql (entrada protegida) e habilitar LOGIN explicitamente. Usar o papel customizado no pooler em **modo sessão**, cujo usuário é `coordenafacil_api.PROJECT_REF`, conforme a [documentação de conexão do Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres). Validar a conexão e as permissões antes de trocar DATABASE_URL. Manter a credencial administrativa fora do processo da API. Reaplicar/revisar grants após novas migrations; não conceder privilégios automaticamente a tabelas futuras.
