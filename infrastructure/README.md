# 🏗️ Infraestrutura & Provisionamento

Este diretório gerencia a infraestrutura como código (IaC) e orquestração local/cloud para o monorepo da Pizzaria.

## Componentes

1. **Docker Compose (`docker-compose.yml`):**
   - **Redis 7:** Rate limiting distribuído, blacklist de tokens e filas de processamento de pedidos.
   - **Mailpit:** Mock SMTP com interface web (`http://localhost:8025`) para validação de e-mails transacionais em desenvolvimento.

2. **Supabase Local (CLI):**
   - Configurado em `packages/database/supabase/config.toml`.
   - Executa PostgreSQL 15, GoTrue Auth, Storage e Studio localmente em portas isoladas.

3. **Terraform (`/terraform`):**
   - Provisionamento automatizado para ambientes de Homologação (Staging) e Produção.
