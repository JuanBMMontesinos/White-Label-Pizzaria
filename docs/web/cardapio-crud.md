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

## 🛠️ 5. Componentes e Estrutura de Arquivos

| Arquivo                                                                                                                                                   | Descrição                                                                                                                                  |
| :-------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------- |
| [`src/app/cardapio/page.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/cardapio/page.tsx)                                                 | Página principal com toolbar de pesquisa, filtros, paginação, alternador de visão e orquestração dos modais.                               |
| [`src/lib/menu-service.ts`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/lib/menu-service.ts)                                                     | Camada de serviços: `checkProductSales`, `createProduct`, `updateProduct`, `deleteProduct`, `fetchStockMenuItems` e `fetchMenuCategories`. |
| [`src/components/cardapio/ProductFormModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/cardapio/ProductFormModal.tsx)           | Modal de cadastro e edição de produtos com botão interativo de geração de fotos por IA.                                                    |
| [`src/components/cardapio/ProductDetailsModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/cardapio/ProductDetailsModal.tsx)     | Modal/Drawer de inspeção com foto em destaque, especificações, métricas de vendas e auditoria.                                             |
| [`src/components/cardapio/DeleteProductModal.tsx`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/components/cardapio/DeleteProductModal.tsx)       | Modal de confirmação com visual destrutivo para exclusão segura de produtos não vendidos.                                                  |
| [`src/app/api/v1/ai/generate-product-image/route.ts`](file:///d:/IAProjects/Pizzaria/apps/web-pizzaria/src/app/api/v1/ai/generate-product-image/route.ts) | Endpoint de IA com integração Google GenAI (`imagen-3.0-generate-002`) e acervo culinário de fallback.                                     |

---

## 🛡️ 6. Qualidade de Código e Segurança (Diretrizes GEMINI.md)

- **Zero Alertas ESLint (`--max-warnings=0`)**:
  - Em estrita conformidade com o guia de segurança do repositório, não foram utilizados acessos dinâmicos computados em literais de objeto (`security/detect-object-injection`). Foram utilizados `Map`, `switch` exaustivos e `.at(index)`.
- **Validação de Tipos Estrita (`tsc --noEmit`)**:
  - 100% dos parâmetros e retornos do Supabase e React Hooks foram devidamente tipados contra as interfaces do banco de dados (`Database['public']['Tables']['products']`).
