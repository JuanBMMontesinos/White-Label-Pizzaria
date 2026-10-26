# Diretrizes de Desenvolvimento e Qualidade do Código

## 1. Segurança ESLint e Pré-Commit (lint-staged)

- **Evitar Object Injection Sink (`security/detect-object-injection`)**:
  - O repositório impõe `--max-warnings=0` no hook de pré-commit (`husky`).
  - Nunca acesse propriedades dinâmicas em objetos literais (`RECORD[variable]` ou `MAP[key]`).
  - **Solução recomendada**: Utilize funções com `switch (key)` exaustivo ou `Map` tipado do JavaScript.
  - Caso um acesso dinâmico a objeto seja estritamente indispensável e validado, utilize `// eslint-disable-next-line security/detect-object-injection` com justificativa clara.

- **Formatação e Validação Prévia**:
  - Antes de concluir edições ou sugerir commits, valide com `pnpm exec eslint --no-warn-ignored --max-warnings=0 <arquivos>` e execute `pnpm exec prettier --write <arquivos>`.

## 2. Layouts e Componentes de Checkout

- **Inputs com Indicadores de Bandeira/Ícones**:
  - Utilize ícones vetoriais SVG compactos e com dimensões padronizadas (ex: 36×24px via `CardBrandIcon`).
  - Mantenha espaçamento interno fixo (`pl-[56px]`) para evitar que números e códigos fiquem sobrepostos ou sofram layout shift ao alternar bandeiras.

## 3. Sincronização Obrigatória da Documentação

- **Atualização Contínua de Documentação**:
  - Sempre que houver atualizações, novas features, alterações de regras de negócio, mudanças em esquemas de banco de dados, rotas de API ou componentes em qualquer módulo do monorepo, a documentação correspondente **deve obrigatoriamente ser atualizada no mesmo ciclo de trabalho** contendo todas as mudanças realizadas.
  - Verifique e mantenha sincronizados os artefatos em `README.md`, `docs/openapi.yaml`, `docs/database-dictionary.md`, `docs/database/erd-diagram.md`, `docs/security-architecture.md` e os manuais específicos em `docs/web/`, `docs/mobile/`, `docs/backend/` e `docs/ai/`.

## 4. Paridade Obrigatória entre Portal do Cliente (`apps/web-client`) e Apps Mobile (`apps/android` e `apps/ios`)

- **Propagação Multiplataforma para o Consumidor Final**:
  - Sempre que houver mudanças, novas funcionalidades, ajustes de regras de negócio, modelos de dados, fluxos de autenticação, precificação, carrinho ou checkout no módulo do portal do cliente (`apps/web-client`), **estas modificações devem obrigatoriamente ser incluídas e sincronizadas nos seus respectivos módulos mobile nativos em `apps/android` (Kotlin / Jetpack Compose) e `apps/ios` (Swift / SwiftUI)**.
  - Nenhuma evolução funcional voltada ao cliente em `apps/web-client` deve ser considerada concluída sem que os aplicativos móveis em `apps/android` e `apps/ios` (e suas respectivas suítes de testes e documentações em `docs/mobile/`) recebam as mesmas atualizações.
