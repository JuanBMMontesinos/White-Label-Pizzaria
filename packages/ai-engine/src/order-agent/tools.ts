import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import type { OrderAgentDataProvider } from './data-provider.js';
import type { PizzariaAgentState } from './state.js';
import type { CartGenericItem, CartPizzaItem, DeliveryState } from './types.js';

export interface CreateToolsContext {
  dataProvider: OrderAgentDataProvider;
  tenantId: string;
  getState: () => PizzariaAgentState;
  updateState: (update: Partial<PizzariaAgentState>) => void;
}

/**
 * Creates the deterministic LangChain tools bound to the authoritative data provider and agent state.
 */
export function createOrderAgentTools(context: CreateToolsContext) {
  const { dataProvider, tenantId, getState, updateState } = context;

  const identificarClienteTool = tool(
    async ({ phone, name }) => {
      const existingCustomer = await dataProvider.findCustomerByPhone(tenantId, phone);

      if (existingCustomer) {
        let historySummary;
        try {
          historySummary = await dataProvider.getCustomerOrderHistory(
            tenantId,
            existingCustomer.phone,
          );
          existingCustomer.orderHistory = historySummary;
        } catch {
          // non-blocking
        }

        updateState({
          customer: existingCustomer,
          currentStage: 'browsing_menu',
        });

        const addressPreview =
          existingCustomer.savedAddresses && existingCustomer.savedAddresses.length > 0
            ? `Endereço salvo disponível: ${existingCustomer.savedAddresses[0]?.street}, ${existingCustomer.savedAddresses[0]?.number} - ${existingCustomer.savedAddresses[0]?.neighborhood}.`
            : 'Sem endereço salvo anteriormente.';

        const historyPreview = historySummary?.lastOrder
          ? `Último pedido (#${historySummary.lastOrder.orderNumber}): ${historySummary.lastOrder.itemsDescription}. Sabores favoritos: ${historySummary.favoriteFlavors.join(', ')}.`
          : 'Primeiro pedido registrado nos canais digitais.';

        return JSON.stringify({
          status: 'existing_customer',
          customerId: existingCustomer.id,
          name: existingCustomer.name,
          phone: existingCustomer.phone,
          addressPreview,
          historyPreview,
          message: `Cliente ${existingCustomer.name} identificado com sucesso!`,
        });
      }

      if (name && name.trim().length >= 2) {
        const newCustomer = await dataProvider.provisionCustomer(tenantId, {
          phone,
          name: name.trim(),
        });

        updateState({
          customer: newCustomer,
          currentStage: 'browsing_menu',
        });

        return JSON.stringify({
          status: 'new_customer_registered',
          customerId: newCustomer.id,
          name: newCustomer.name,
          phone: newCustomer.phone,
          message: `Novo cliente ${newCustomer.name} cadastrado com sucesso!`,
        });
      }

      return JSON.stringify({
        status: 'awaiting_name',
        phone,
        message: 'Cliente ainda não cadastrado. Por favor, pergunte o nome do cliente.',
      });
    },
    {
      name: 'identificar_ou_cadastrar_cliente',
      description:
        'Busca o cliente pelo telefone. Se já cadastrado, retorna seus dados e endereços salvos. Se for novo cliente e o nome foi informado, realiza o cadastro oficial imediato no banco.',
      schema: z.object({
        phone: z.string().describe('Telefone do cliente com DDD (apenas números ou formatado)'),
        name: z
          .string()
          .optional()
          .describe('Nome completo do cliente, caso ele já tenha informado'),
      }),
    },
  );

  const consultarCardapioTool = tool(
    async ({ category, query }) => {
      const catalog = await dataProvider.getCatalog(tenantId, category, query);
      return JSON.stringify(catalog);
    },
    {
      name: 'consultar_cardapio',
      description:
        'Consulta o cardápio oficial da pizzaria. Permite filtrar por categoria (pizzas_salgadas, pizzas_doces, bebidas, sobremesas) ou termo de busca.',
      schema: z.object({
        category: z
          .string()
          .optional()
          .describe('Categoria desejada (ex: pizzas_salgadas, bebidas)'),
        query: z.string().optional().describe('Termo de busca como calabresa, coca, chocolate'),
      }),
    },
  );

  const consultarTamanhosEBordasTool = tool(
    async () => {
      const options = await dataProvider.getSizesAndCrusts(tenantId);
      return JSON.stringify(options);
    },
    {
      name: 'consultar_tamanhos_e_bordas',
      description:
        'Retorna todos os tamanhos de pizzas disponíveis (Broto, Média, Grande, Gigante), quantidade de fatias, limite de sabores permitidos por tamanho e bordas recheadas disponíveis.',
      schema: z.object({}),
    },
  );

  const validarECotarPizzaTool = tool(
    async ({ sizeId, flavorIds, crustId, quantity = 1 }) => {
      const quote = await dataProvider.calculatePizzaPrice(tenantId, {
        sizeId,
        flavorIds,
        crustId,
        quantity,
      });
      return JSON.stringify(quote);
    },
    {
      name: 'validar_e_cotar_pizza',
      description:
        'Valida e cota deterministamente o preço exato de uma pizza com 1, 2 ou mais sabores e borda recheada opcional. Garante zero alucinação de preços.',
      schema: z.object({
        sizeId: z.string().describe('ID do tamanho da pizza'),
        flavorIds: z.array(z.string()).describe('Lista de IDs dos sabores escolhidos'),
        crustId: z.string().optional().describe('ID da borda recheada opcional'),
        quantity: z.number().int().min(1).default(1).describe('Quantidade de pizzas iguais'),
      }),
    },
  );

  const consultarStatusLojaTool = tool(
    async () => {
      const status = await dataProvider.getOperatingHours(tenantId);
      return JSON.stringify(status);
    },
    {
      name: 'consultar_status_loja',
      description:
        'Verifica se a pizzaria está aberta no momento para delivery e retirada com base nos horários operacionais oficiais.',
      schema: z.object({}),
    },
  );

  const calcularTaxaEntregaTool = tool(
    async ({ cep, street, number, neighborhood, city }) => {
      const freight = await dataProvider.calculateFreight(tenantId, {
        cep,
        street,
        number,
        neighborhood,
        city,
      });

      const currentState = getState();
      const updatedDelivery: DeliveryState = {
        type: 'delivery',
        cep,
        street,
        number,
        neighborhood,
        city,
        estimatedMinutes: freight.estimatedMinutes,
        isValidCoverage: freight.available,
      };

      const updatedCart = {
        ...currentState.cart,
        deliveryFee: freight.available ? freight.deliveryFee : 0,
        totalAmount:
          currentState.cart.subtotal +
          (freight.available ? freight.deliveryFee : 0) -
          currentState.cart.discountAmount,
      };

      updateState({
        delivery: updatedDelivery,
        cart: updatedCart,
        currentStage: freight.available ? 'selecting_payment' : 'collecting_address',
      });

      return JSON.stringify(freight);
    },
    {
      name: 'calcular_taxa_entrega',
      description:
        'Calcula deterministamente a taxa de entrega e o tempo estimado para o endereço/CEP informado e valida se o cliente está na área de entrega da pizzaria.',
      schema: z.object({
        cep: z.string().optional().describe('CEP com 8 dígitos'),
        street: z.string().describe('Nome da rua ou logradouro'),
        number: z.string().describe('Número do imóvel'),
        neighborhood: z.string().describe('Bairro'),
        city: z.string().optional().describe('Cidade'),
      }),
    },
  );

  const adicionarPizzaCarrinhoTool = tool(
    async ({
      sizeId,
      sizeName,
      flavorIds,
      flavorNames,
      crustId,
      crustName,
      notes,
      quantity = 1,
      unitPrice,
    }) => {
      const currentState = getState();
      const pizzaItem: CartPizzaItem = {
        id: `pizza_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        sizeId,
        sizeName,
        flavorIds,
        flavorNames,
        crustId,
        crustName,
        notes,
        quantity,
        unitPrice,
        subtotal: unitPrice * quantity,
      };

      const newPizzas = [...currentState.cart.pizzas, pizzaItem];
      const itemsSubtotal = currentState.cart.items.reduce((acc, it) => acc + it.subtotal, 0);
      const pizzasSubtotal = newPizzas.reduce((acc, p) => acc + p.subtotal, 0);
      const subtotal = itemsSubtotal + pizzasSubtotal;
      const totalAmount =
        subtotal + currentState.cart.deliveryFee - currentState.cart.discountAmount;

      const updatedCart = {
        ...currentState.cart,
        pizzas: newPizzas,
        subtotal,
        totalAmount,
      };

      updateState({
        cart: updatedCart,
        currentStage: 'reviewing_cart',
      });

      return JSON.stringify({
        status: 'item_added',
        addedItem: pizzaItem,
        cartSummary: {
          itemsCount: newPizzas.length + currentState.cart.items.length,
          subtotal,
          deliveryFee: currentState.cart.deliveryFee,
          totalAmount,
        },
        message: `Pizza ${quantity}x ${sizeName} (${flavorNames.join(' / ')}) adicionada ao carrinho com sucesso!`,
      });
    },
    {
      name: 'adicionar_pizza_carrinho',
      description:
        'Adiciona uma pizza configurada com preço cotado ao carrinho de compras do cliente e recalcula o total.',
      schema: z.object({
        sizeId: z.string().describe('ID do tamanho da pizza'),
        sizeName: z.string().describe('Nome do tamanho (ex: Grande, Broto)'),
        flavorIds: z.array(z.string()).describe('IDs dos sabores'),
        flavorNames: z.array(z.string()).describe('Nomes dos sabores'),
        crustId: z.string().optional().describe('ID da borda recheada'),
        crustName: z.string().optional().describe('Nome da borda recheada'),
        notes: z.string().optional().describe('Observações: sem cebola, etc.'),
        quantity: z.number().int().min(1).default(1),
        unitPrice: z.number().min(0).describe('Preço unitário calculado'),
      }),
    },
  );

  const adicionarProdutoCarrinhoTool = tool(
    async ({ productId, productName, quantity = 1, unitPrice, notes }) => {
      const currentState = getState();
      const productItem: CartGenericItem = {
        id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        productId,
        productName,
        quantity,
        unitPrice,
        subtotal: unitPrice * quantity,
        notes,
      };

      const newItems = [...currentState.cart.items, productItem];
      const pizzasSubtotal = currentState.cart.pizzas.reduce((acc, p) => acc + p.subtotal, 0);
      const itemsSubtotal = newItems.reduce((acc, it) => acc + it.subtotal, 0);
      const subtotal = itemsSubtotal + pizzasSubtotal;
      const totalAmount =
        subtotal + currentState.cart.deliveryFee - currentState.cart.discountAmount;

      const updatedCart = {
        ...currentState.cart,
        items: newItems,
        subtotal,
        totalAmount,
      };

      updateState({
        cart: updatedCart,
        currentStage: 'reviewing_cart',
      });

      return JSON.stringify({
        status: 'item_added',
        addedItem: productItem,
        cartSummary: {
          itemsCount: currentState.cart.pizzas.length + newItems.length,
          subtotal,
          deliveryFee: currentState.cart.deliveryFee,
          totalAmount,
        },
        message: `${quantity}x ${productName} adicionado ao carrinho com sucesso!`,
      });
    },
    {
      name: 'adicionar_produto_carrinho',
      description:
        'Adiciona um item avulso (bebida, sobremesa, borda extra) ao carrinho de compras e recalcula o total.',
      schema: z.object({
        productId: z.string().describe('ID do produto'),
        productName: z.string().describe('Nome do produto'),
        quantity: z.number().int().min(1).default(1),
        unitPrice: z.number().min(0).describe('Preço unitário'),
        notes: z.string().optional().describe('Observações adicionais'),
      }),
    },
  );

  const consultarCarrinhoTool = tool(
    async () => {
      const currentState = getState();
      return JSON.stringify(currentState.cart);
    },
    {
      name: 'consultar_carrinho',
      description:
        'Retorna a lista completa de itens no carrinho, subtotal, taxa de entrega e total.',
      schema: z.object({}),
    },
  );

  const limparCarrinhoTool = tool(
    async () => {
      const currentState = getState();
      updateState({
        cart: {
          pizzas: [],
          items: [],
          subtotal: 0,
          deliveryFee: currentState.cart.deliveryFee,
          discountAmount: 0,
          totalAmount: currentState.cart.deliveryFee,
        },
      });
      return JSON.stringify({ message: 'Carrinho esvaziado com sucesso.' });
    },
    {
      name: 'limpar_carrinho',
      description: 'Limpa todos os itens do carrinho atual.',
      schema: z.object({}),
    },
  );

  const fecharPedidoOficialTool = tool(
    async ({ paymentMethod, cashChangeFor, customerNotes }) => {
      const currentState = getState();

      if (!currentState.customer) {
        return JSON.stringify({
          error: true,
          message:
            'Não foi possível finalizar: o cliente ainda não foi identificado. Por favor, solicite o nome para cadastro.',
        });
      }

      if (currentState.cart.pizzas.length === 0 && currentState.cart.items.length === 0) {
        return JSON.stringify({
          error: true,
          message:
            'Não foi possível finalizar: o carrinho está vazio. Adicione pelo menos uma pizza ou item.',
        });
      }

      if (!currentState.delivery.street || !currentState.delivery.number) {
        return JSON.stringify({
          error: true,
          message:
            'Não foi possível finalizar: endereço de entrega incompleto. Por favor, informe rua, número e bairro.',
        });
      }

      const orderResult = await dataProvider.createOfficialOrder(tenantId, {
        customer: currentState.customer,
        cart: currentState.cart,
        delivery: currentState.delivery,
        paymentMethod,
        cashChangeFor,
        origin: currentState.channel,
        customerNotes,
      });

      updateState({
        orderId: orderResult.orderId,
        orderNumber: orderResult.orderNumber,
        paymentMethod,
        cashChangeFor,
        pixQrCodeText: orderResult.pixDetails?.qrCodeText,
        currentStage: orderResult.status === 'received' ? 'tracking_order' : 'awaiting_payment',
      });

      return JSON.stringify(orderResult);
    },
    {
      name: 'fechar_pedido_oficial',
      description:
        'Finaliza oficialmente o pedido no banco de dados e notifica o KDS da cozinha imediatamente (quando em maquininha/dinheiro) ou gera o PIX dinâmico.',
      schema: z.object({
        paymentMethod: z
          .enum(['pix', 'credit_card', 'debit_card', 'cash'])
          .describe('Forma de pagamento escolhida'),
        cashChangeFor: z
          .number()
          .optional()
          .describe('Troco para quanto, caso o pagamento seja em dinheiro'),
        customerNotes: z.string().optional().describe('Observações do cliente para o pedido'),
      }),
    },
  );

  const consultarStatusPedidoTool = tool(
    async ({ orderIdOrNumber }) => {
      const status = await dataProvider.getOrderStatus(tenantId, orderIdOrNumber);
      if (!status) {
        return JSON.stringify({
          found: false,
          message: `Pedido ${orderIdOrNumber} não foi encontrado.`,
        });
      }
      return JSON.stringify({
        found: true,
        ...status,
      });
    },
    {
      name: 'consultar_status_pedido',
      description:
        'Consulta o andamento em tempo real de um pedido (Recebido, Em Preparo, Saiu para Entrega, etc.).',
      schema: z.object({
        orderIdOrNumber: z.string().describe('Número do pedido (#XXXXXX) ou ID'),
      }),
    },
  );

  const consultarFaqTool = tool(
    async ({ query }) => {
      const result = await dataProvider.searchKnowledgeBase(tenantId, query);
      return JSON.stringify(result);
    },
    {
      name: 'consultar_faq_rag',
      description:
        'Consulta a base de conhecimento da pizzaria (RAG) sobre ingredientes, massas, receitas, políticas de cancelamento e dúvidas sobre alérgicos.',
      schema: z.object({
        query: z.string().describe('Dúvida sobre ingredientes, massas, alergias ou políticas'),
      }),
    },
  );

  const solicitarTransbordoTool = tool(
    async ({ reason, summary }) => {
      updateState({
        isHumanHandoff: true,
        handoffReason: reason,
        handoffSummary: summary,
        currentStage: 'human_handoff',
      });

      return JSON.stringify({
        handoffActive: true,
        reason,
        summary,
        message: 'Atendimento transferido para a equipe humana da pizzaria.',
      });
    },
    {
      name: 'solicitar_transbordo_humano',
      description:
        'Transfere o atendimento para um atendente humano na pizzaria quando o cliente faz reclamações, solicita atendente real ou faz perguntas fora do escopo.',
      schema: z.object({
        reason: z.string().describe('Motivo do transbordo'),
        summary: z.string().describe('Resumo da conversa até aqui para o operador humano'),
      }),
    },
  );

  const consultarHistoricoTool = tool(
    async () => {
      const currentState = getState();
      if (!currentState.customer) {
        return JSON.stringify({
          hasPreviousOrders: false,
          message: 'Cliente ainda não identificado. Pergunte o nome/telefone primeiro.',
        });
      }

      const history = await dataProvider.getCustomerOrderHistory(
        tenantId,
        currentState.customer.phone,
      );
      return JSON.stringify(history);
    },
    {
      name: 'consultar_historico_pedidos',
      description:
        'Consulta os últimos pedidos realizados pelo cliente, sabores favoritos e detalhes do último pedido para sugestão personalizada ou repetição.',
      schema: z.object({}),
    },
  );

  const repetirUltimoPedidoTool = tool(
    async () => {
      const currentState = getState();
      if (!currentState.customer) {
        return JSON.stringify({
          success: false,
          message: 'Cliente não identificado.',
        });
      }

      const history = await dataProvider.getCustomerOrderHistory(
        tenantId,
        currentState.customer.phone,
      );
      if (!history.lastOrder) {
        return JSON.stringify({
          success: false,
          message: 'Nenhum pedido anterior encontrado para repetir.',
        });
      }

      const lastPizzas = history.lastOrder.pizzas || [];
      const lastItems = history.lastOrder.items || [];

      const pizzasSubtotal = lastPizzas.reduce((acc, p) => acc + p.subtotal, 0);
      const itemsSubtotal = lastItems.reduce((acc, i) => acc + i.subtotal, 0);
      const subtotal = pizzasSubtotal + itemsSubtotal;
      const totalAmount =
        subtotal + currentState.cart.deliveryFee - currentState.cart.discountAmount;

      const updatedCart = {
        ...currentState.cart,
        pizzas: lastPizzas,
        items: lastItems,
        subtotal,
        totalAmount,
      };

      updateState({
        cart: updatedCart,
        currentStage: 'reviewing_cart',
      });

      return JSON.stringify({
        success: true,
        repeatedOrderNumber: history.lastOrder.orderNumber,
        itemsDescription: history.lastOrder.itemsDescription,
        cartSummary: {
          itemsCount: lastPizzas.length + lastItems.length,
          subtotal,
          deliveryFee: currentState.cart.deliveryFee,
          totalAmount,
        },
        message: `Itens do pedido anterior (${history.lastOrder.itemsDescription}) adicionados com sucesso ao carrinho!`,
      });
    },
    {
      name: 'repetir_ultimo_pedido',
      description:
        'Adiciona automaticamente todos os itens do pedido anterior do cliente ao carrinho atual e recalcula os totais.',
      schema: z.object({}),
    },
  );

  return [
    identificarClienteTool,
    consultarHistoricoTool,
    repetirUltimoPedidoTool,
    consultarCardapioTool,
    consultarTamanhosEBordasTool,
    validarECotarPizzaTool,
    consultarStatusLojaTool,
    calcularTaxaEntregaTool,
    adicionarPizzaCarrinhoTool,
    adicionarProdutoCarrinhoTool,
    consultarCarrinhoTool,
    limparCarrinhoTool,
    fecharPedidoOficialTool,
    consultarStatusPedidoTool,
    consultarFaqTool,
    solicitarTransbordoTool,
  ];
}
