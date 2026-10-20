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
