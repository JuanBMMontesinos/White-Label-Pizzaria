# 📋 Gestão de Cardápio & Produtos: CRUD Completo, Fotos com IA e Regras de Negócio

> **Status:** Concluído e Validado em Produção  
> **Aplicação:** `apps/web-pizzaria` (Painel Administrativo da Pizzaria)  
> **Rota:** `/cardapio`  
> **Perfis de Acesso:** `tenant_admin` (Gestor da Unidade) e `superadmin`

---

## 🏛️ 1. Visão Geral

A central de **Gestão de Cardápio & Produtos** do portal operacional (`apps/web-pizzaria`) foi reformulada para oferecer um controle integral, profissional e em tempo real sobre todo o catálogo gastronômico do restaurante (pizzas tradicionais, especiais, doces, bebidas, sobremesas e entradas).

A interface combina:

- **CRUD completo** (Criação, Leitura, Atualização e Exclusão).
- **Geração de fotos gastronômicas por Inteligência Artificial** (Google GenAI / Imagen 3).
- **Regra de exclusão condicional** para proteção da integridade fiscal e contábil do histórico de pedidos.
- **Filtros avançados**, busca textual em tempo real, ordenação multidimensional e paginação configurável.
- **Visualização flexível**: Grade de Cards Visuais Gourmet e Tabela Operacional Compacta.

---

## 🔒 2. Regra de Negócio: Exclusão Permitida Apenas para Itens Nunca Vendidos

Para preservar a integridade contábil, fiscal e os relatórios de pedidos passados, o sistema impõe uma verificação rigorosa antes de qualquer exclusão de produto:

```mermaid
flowchart TD
    UserClick[Usuário clica em 'Excluir Produto'] --> CheckSales{O produto já possui vendas em 'order_items'?}
    CheckSales -->|Sim: salesCount > 0| Block[🚫 Bloqueia Exclusão na UI]
    Block --> Tooltip[Exibe Tooltip e Alerta: 'Item possui pedidos no histórico. Use a opção Pausar no Estoque.']
    CheckSales -->|Não: salesCount == 0| Allow[✅ Habilita Exclusão]
    Allow --> ConfirmModal[Abre Modal de Confirmação com Alerta Destrutivo]
    ConfirmModal -->|Confirmado| CallBackend[Executa deleteProduct no menu-service]
    CallBackend --> BackendCheck{Validação no Backend: salesCount == 0?}
    BackendCheck -->|Sim| DBDelete[Deleta de products e pizza_flavors]
    BackendCheck -->|Não| DBReject[Rejeita com HTTP 400 amigável]
    DBDelete --> Broadcast[Dispara Broadcast Realtime ITEM_DELETED]
```

### Comportamento na Interface:

1. **Produto com Vendas (`salesCount > 0`)**:
   - O botão de exclusão é desabilitado com ícone de cadeado (`lock`).
   - Ao passar o mouse, exibe tooltip orientativo informando que o produto possui pedidos no histórico e orienta a utilizar a **Pausa de Estoque** para que os clientes não o vejam.
   - No modal de detalhes do produto, é exibido um badge de destaque: `🔥 X pedido(s) realizados` e um alerta explicativo.
2. **Produto Nunca Vendido (`salesCount === 0`)**:
   - O botão de exclusão é habilitado com ícone de lixeira (`delete`).
   - Um modal de confirmação com design destrutivo (`DeleteProductModal.tsx`) é exibido para evitar exclusões acidentais.
   - O backend valida novamente a contagem em `order_items` antes de efetuar o `DELETE` no PostgreSQL, garantindo integridade mesmo contra bypasses de API.

---

## 🎨 3. Gestão de Imagens: Upload Próprio, Drag & Drop e Geração com IA

Ao cadastrar ou editar um produto no [ProductFormModal](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/cardapio/ProductFormModal.tsx), o gestor pode escolher livremente como deseja incluir a foto do prato:

1. **📁 Upload do Dispositivo (Computador ou Celular)**:
   - Clique em **"Fazer Upload"** para selecionar qualquer imagem salva em seu computador, tablet ou smartphone (galeria/câmera).
   - Suporta **arrastar e soltar (Drag & Drop)** diretamente sobre a área pontilhada do formulário.
   - Formatos suportados: PNG, JPG, JPEG, WEBP e AVIF (com limite seguro de até 5MB).
   - A imagem é processada instantaneamente pelo navegador e exibida em preview de alta resolução com botões para "Trocar arquivo" ou "Remover foto".

2. **✨ Geração de Foto com Inteligência Artificial**:
   - Botão **"✨ Gerar com IA"** que aciona o modelo `imagen-3.0-generate-002` da Google GenAI SDK.

- **Engenharia de Prompt Gastronômico**:
  - O prompt combina automaticamente o **nome do produto**, **categoria**, **ingredientes/descrição** e diretrizes de fotografia culinária:
    > _"Professional food menu photograph of [Nome], Category: [Categoria], with ingredients: [Descrição], gourmet restaurant food presentation, 45-degree angle shot, shallow depth of field, warm cozy artisanal ambient lighting, vibrant natural food colors, 4k ultra-detailed, appetizing culinary magazine style."_
- **Resiliência e Fallback Gastronômico**:
  - Caso a chave de API esteja em cota restrita ou em ambiente de desenvolvimento offline, o endpoint seleciona deterministicamente uma foto culinária em alta resolução da biblioteca gastronômica integrada, garantindo que o usuário nunca receba um erro 500 ou tela travada.
  - A imagem gerada é pré-visualizada instantaneamente no formulário e pode ser substituída ou confirmada com 1 clique.

---

## 🔍 4. Filtros Avançados, Pesquisa e Paginação

### Barra de Busca em Tempo Real

- Filtra instantaneamente por qualquer termo presente no **nome do produto**, **descrição/ingredientes** ou **categoria**, com botão de limpeza rápida (`close`).

### Filtros Multidimensionais

1. **Categoria**: Dropdown dinâmico alimentado pela tabela `categories` do Supabase.
2. **Disponibilidade**:
   - _Todos os Status_
   - _Apenas Ativos_
   - _Apenas Esgotados_
3. **Histórico de Vendas (Elegibilidade de Exclusão)**:
   - _Todos os Itens_
   - _✨ Nunca Vendidos (Excluíveis com contador dinâmico)_
   - _🔥 Já Vendidos (Protegidos por histórico)_
4. **Ordenação**:
   - _Nome (A - Z)_
   - _Menor Preço_
   - _Maior Preço_
   - _Adicionados Recentemente_

### Alternador de Visualização

- **Modo Cards Gourmet**: Exibe fotos em alta resolução, tags de categoria, preço âmbar destacado, badges de vendas e menu de ações rápidas.
- **Modo Tabela Operacional**: Exibe listagem tabular densa, ideal para conferência rápida de preços em lote, auditoria de estoque e conferência rápida no caixa.

### Paginação Configurável

- Seletor de itens por página: **6, 12, 24 ou 48 itens**.
- Navegação completa: Primeira página (`<<`), Anterior (`<`), Contador de páginas e Totalizador (`Página X de Y`), Próxima (`>`), Última página (`>>`).
- Resumo quantitativo: _"Exibindo X de Y produtos (filtrados de Z no total)"_.

---

## 🍕 5. Arquitetura de Precificação Unificada & Simulação em Tempo Real

Para eliminar divergências históricas onde o Portal do Cliente exibia valores diferentes do Cardápio Administrativo (ex: "A partir de R$ 42,00" na vitrine e "R$ 0,01" no Admin), a plataforma adota uma arquitetura de precificação sincronizada e determinística:

```mermaid
flowchart LR
    subgraph Admin ["Painel Admin (/cardapio)"]
        FormModal["ProductFormModal.tsx<br/>Edição de 'Preço Inicial A partir de'"]
        SimGrid["Grade de Simulação<br/>Broto | Média | Grande | Gigante | Família"]
    end

    subgraph ServiceDB ["Banco de Dados & Triggers (Supabase)"]
        T_Prod["public.products<br/>base_price = minSize + additionalPrice"]
        T_Flavors["public.pizza_flavors<br/>additional_price = base_price - minSize"]
        T_Sizes["public.pizza_sizes<br/>base_price por tamanho"]
        Triggers["Triggers DB (Migration 00011):<br/>sync_pizza_flavor_from_product<br/>sync_product_price_from_flavor"]
    end

    subgraph Canals ["Canais de Consumo"]
        Storefront["Web Client (Vitrine Online)<br/>Preço real sincronizado"]
        PDV["PDV Balcão (/caixa/pdv)<br/>Cálculo por tamanho + borda"]
        API["Backend API (/catalog/calculate-pizza)<br/>Pricing Calculator"]
    end

    FormModal -->|Salva Preço| T_Prod
    T_Prod <-->|Trigger Bidirecional| T_Flavors
    T_Sizes --> SimGrid
    T_Prod --> Storefront
    T_Prod --> PDV
    T_Flavors --> API
```

### Regras de Negócio de Precificação:

1. **Preço Base da Pizza**:
   - Para itens do tipo Pizza (`is_pizza = true`), o preço de venda configurado no Admin representa o valor **"A partir de"** (o preço no menor tamanho ativo, tipicamente o tamanho Broto).
   - O adicional do sabor é calculado como: `additional_price = max(0, precoDigitado - menorTamanhoAtivo)`.
   - Se o preço digitado for igual ou inferior ao menor tamanho, o adicional de sabor é `R$ 0,00` e a pizza custará exatamente o preço base do tamanho.
2. **Grade de Simulação em Tempo Real**:
   - Dentro do [`ProductFormModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/cardapio/ProductFormModal.tsx), ao digitar o preço inicial da pizza, o sistema simula instantaneamente o valor final daquela pizza em **todos os tamanhos ativos da pizzaria** (`Broto`, `Média`, `Grande`, `Gigante`, `Família`).
   - Evita erros de digitação e garante visibilidade clara de quanto o cliente pagará em cada fração.

---

## 📏 6. Gestão Administrativa de Tamanhos de Pizza (`pizza_sizes`)

A plataforma disponibiliza controle total sobre os tamanhos de pizza comercializados pelo restaurante através do componente [`PizzaSizesModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/cardapio/PizzaSizesModal.tsx):

- **Acesso Rápido**: Botão dedicado **"Tamanhos (X)"** na barra superior da página `/cardapio`.
- **Campos Configuráveis**:
  - **Nome do Tamanho**: Ex: _Broto (Individual)_, _Média_, _Grande_, _Gigante_, _Família_.
  - **Quantidade de Fatias (`slices`)**: Define a base para divisão visual no fatiador fracionado (ex: 4, 6, 8, 12 fatias).
  - **Limite Máximo de Sabores Fracionados (`max_flavors`)**: Define em quantos sabores o cliente pode dividir a pizza (ex: até 2, 3 ou 4 sabores).
  - **Preço Base do Tamanho (`base_price`)**: Valor cobrado pelo tamanho antes dos adicionais de sabores especiais.
  - **Status Ativo/Pausado**: Alternância em 1 clique sem recarregar a tela.
- **Proteção de Exclusão**: Impede a exclusão de qualquer tamanho que já possua pedidos registrados na tabela `public.order_items`, preservando o histórico operacional e contábil.
- **Redirecionamento Inteligente**: Se o operador clicar em "Editar" em um card de tamanho na listagem mista, o sistema direciona automaticamente para o modal de tamanhos focado naquele registro.

---

## 🧀 7. Gestão Administrativa de Bordas Recheadas (`pizza_crusts`)

Bordas recheadas e tipos de massas são gerenciados diretamente pelo backoffice no componente [`PizzaCrustsModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/cardapio/PizzaCrustsModal.tsx):

- **Acesso Rápido**: Botão **"Bordas (X)"** no cabeçalho de `/cardapio`.
- **Campos Configuráveis**:
  - **Nome da Opção**: Ex: _Massa Tradicional_, _Borda Recheada Catupiry Original_, _Borda Cheddar Cremoso_, _Borda Chocolate ao Leite_.
  - **Identificador (Slug)**: Identificador amigável gerado automaticamente (ex: `traditional`, `stuffed_catupiry`).
  - **Valor Adicional (`additional_price`)**: Preço extra somado ao pedido quando o cliente seleciona a opção (com suporte a R$ 0,00 para opções gratuitas).
  - **Borda Padrão da Casa (`is_default`)**: Marca a opção que virá pré-selecionada no montador de pizzas da vitrine e do PDV.
  - **Ativação / Pausa Imediata**: Permite pausar bordas temporariamente (ex: se o queijo Catupiry esgotou na cozinha) com efeito imediato na vitrine e no PDV.
- **Integração End-to-End**:
  - **Portal do Cliente (`apps/web-client`)**: Consome as bordas de `public.pizza_crusts` no `PizzaBuilderModal`.
  - **PDV Balcão (`apps/web-pizzaria/src/app/caixa/pdv`)**: Lista as bordas dinâmicas cadastradas no seletor de bordas do caixa.
  - **API Backend (`apps/backend-api`)**: Valida e calcula os adicionais na engine central de pedidos.

---

## 📁 8. Gestão Administrativa de Categorias (`categories`) & Regra de Integridade

O gerenciamento de seções e categorias do cardápio é operado pelo modal dedicado [`CategoriesModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/cardapio/CategoriesModal.tsx):

- **Acesso Rápido**: Botão **"Categorias (X)"** na barra de ações superiores de `/cardapio`.
- **Criação e Edição**: Cadastro de novas categorias, definição da ordem ordinal na vitrine (`sort_order`) e ativação/pausa com 1 clique.
- **Filtro Inteligente no Cardápio**: O dropdown de categorias em `/cardapio` agrupa as seções de produtos e inclui as opções operacionais (`🧀 Bordas Recheadas` e `📏 Tamanhos de Massa`) para filtragem precisa.
- **Regra de Bloqueio de Exclusão (Integridade de Cardápio)**:
  - Categorias que possuem produtos vinculados (`productCount > 0`) **não podem ser excluídas**, exibindo ícone de cadeado e tooltip explicativo para orientar o operador a reatribuir os produtos antes da exclusão.
  - Apenas categorias com zero produtos vinculados (`productCount === 0`) habilitam o botão de exclusão com confirmação.
- **Identidade Visual e Fallbacks Gourmets**:
  - Bordas recheadas e tamanhos de massa carregam fotografias gastronômicas gourmet em alta resolução por padrão.
  - Caso qualquer item não possua foto cadastrada, o sistema renderiza automaticamente um placeholder temático e estilizado por categoria (Bebidas, Sobremesas, Bordas, Tamanhos, Pizzas) em vez de caixas cinzas vazias.

---

## 🛠️ 9. Componentes e Estrutura de Arquivos

| Arquivo                                                                                                                                                   | Descrição                                                                                                                                                         |
| :-------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`src/app/cardapio/page.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/cardapio/page.tsx)                                                 | Página principal com toolbar de pesquisa, filtros avançados com bordas/tamanhos, paginação e modais integrados.                                                   |
| [`src/lib/menu-service.ts`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/lib/menu-service.ts)                                                     | Camada de serviços: CRUD de produtos, tamanhos (`pizza_sizes`), bordas (`pizza_crusts`), categorias (`categories`), sincronização de preços e checagem de vendas. |
| [`src/components/cardapio/CategoriesModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/cardapio/CategoriesModal.tsx)             | Modal administrativo de CRUD de categorias com contagem de produtos vinculados e proteção contra exclusão.                                                        |
| [`src/components/cardapio/ProductFormModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/cardapio/ProductFormModal.tsx)           | Modal de cadastro e edição de produtos com IA gastronômica e grade de simulação de preços por tamanho.                                                            |
| [`src/components/cardapio/PizzaSizesModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/cardapio/PizzaSizesModal.tsx)             | Modal administrativo de CRUD e controle de fatias, frações e preços base dos tamanhos de pizza.                                                                   |
| [`src/components/cardapio/PizzaCrustsModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/cardapio/PizzaCrustsModal.tsx)           | Modal administrativo para criação, edição de adicionais e ativação/pausa de bordas recheadas.                                                                     |
| [`src/components/cardapio/ProductDetailsModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/cardapio/ProductDetailsModal.tsx)     | Modal/Drawer de inspeção com foto em destaque, especificações, métricas de vendas e auditoria.                                                                    |
| [`src/components/cardapio/DeleteProductModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/cardapio/DeleteProductModal.tsx)       | Modal de confirmação com visual destrutivo para exclusão segura de produtos não vendidos.                                                                         |
| [`src/app/api/v1/ai/generate-product-image/route.ts`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/api/v1/ai/generate-product-image/route.ts) | Endpoint de IA com integração Google GenAI (`imagen-3.0-generate-002`) e acervo culinário de fallback.                                                            |

---

## 🛡️ 10. Qualidade de Código e Segurança (Diretrizes GEMINI.md)

- **Zero Alertas ESLint (`--max-warnings=0`)**:
  - Em estrita conformidade com o guia de segurança do repositório, não foram utilizados acessos dinâmicos computados em literais de objeto (`security/detect-object-injection`). Foram utilizados `Map`, `switch` exaustivos e `.at(index)`.
- **Validação de Tipos Estrita (`tsc --noEmit`)**:
  - 100% dos parâmetros e retornos do Supabase e React Hooks foram devidamente tipados contra as interfaces do banco de dados (`Database['public']['Tables']['products']`, `pizza_sizes`, `pizza_crusts`).
