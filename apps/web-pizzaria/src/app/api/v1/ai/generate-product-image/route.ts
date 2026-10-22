import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@pizzaria/ai-engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface GenerateImageRequest {
  productName: string;
  categoryName?: string;
  description?: string;
  stylePrompt?: string;
}

// Curated high-resolution culinary photography library organized by specific product types
const CURATED_GASTRONOMY_COLLECTION = {
  cerveja: [
    'https://images.unsplash.com/photo-1608270191778-999335efd0fb?auto=format&fit=crop&w=800&q=80', // Cerveja artesanal garrafa gelada
    'https://images.unsplash.com/photo-1535958636474-b021ee887b13?auto=format&fit=crop&w=800&q=80', // Cerveja long neck com gotas
    'https://images.unsplash.com/photo-1567696911980-2eed69a46042?auto=format&fit=crop&w=800&q=80', // Copo e garrafa de cerveja puro malte
  ],
  refrigerante_garrafa: [
    'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=800&q=80', // Refrigerante garrafa gelada
    'https://images.unsplash.com/photo-1629203851122-3726ecdf080e?auto=format&fit=crop&w=800&q=80', // Garrafas de refrigerante
  ],
  refrigerante_lata: [
    'https://images.unsplash.com/photo-1554866585-cd94860890b7?auto=format&fit=crop&w=800&q=80', // Refrigerante lata gelada com gotas
    'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=800&q=80', // Lata em close-up
  ],
  suco: [
    'https://images.unsplash.com/photo-1613478223719-2ab802602423?auto=format&fit=crop&w=800&q=80', // Suco natural de laranja
    'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80', // Jarra e copo de suco refrescante
  ],
  agua: [
    'https://images.unsplash.com/photo-1548839140-29a749e1bc4e?auto=format&fit=crop&w=800&q=80', // Garrafa de água mineral pura com gotas
    'https://images.unsplash.com/photo-1559839914-17aae19cec71?auto=format&fit=crop&w=800&q=80', // Copo de água com gelo e limão
  ],
  vinho: [
    'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&w=800&q=80', // Garrafa e taça de vinho
  ],
  pizza_calabresa: [
    'https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?auto=format&fit=crop&w=800&q=80', // Pizza de calabresa acebolada
  ],
  pizza_margherita: [
    'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?auto=format&fit=crop&w=800&q=80', // Pizza margherita clássica
  ],
  pizza_quatro_queijos: [
    'https://images.unsplash.com/photo-1573821663912-569905455b1a?auto=format&fit=crop&w=800&q=80', // Pizza de queijos
  ],
  pizza_generica: [
    'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80',
  ],
  doce: [
    'https://images.unsplash.com/photo-1588315029754-2dd089d39a1a?auto=format&fit=crop&w=800&q=80', // Pizza doce / morangos e nutella
    'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=800&q=80', // Sobremesa gourmet
    'https://images.unsplash.com/photo-1579372786545-d24232daf58c?auto=format&fit=crop&w=800&q=80', // Doce artesanal
  ],
  entrada: [
    'https://images.unsplash.com/photo-1541529086526-db283c563270?auto=format&fit=crop&w=800&q=80', // Pão de alho e bruschetta
  ],
};

function getGastronomyFallback(productName: string, categoryName = ''): string {
  const text = `${productName} ${categoryName}`.toLowerCase();
  let pool: string[];

  // 1. Cervejas
  if (
    text.includes('cerveja') ||
    text.includes('heineken') ||
    text.includes('stella') ||
    text.includes('chopp') ||
    text.includes('ipa') ||
    text.includes('lager') ||
    text.includes('long neck')
  ) {
    pool = CURATED_GASTRONOMY_COLLECTION.cerveja;
  }
  // 2. Vinhos
  else if (text.includes('vinho') || text.includes('wine')) {
    pool = CURATED_GASTRONOMY_COLLECTION.vinho;
  }
  // 3. Água
  else if (text.includes('água') || text.includes('agua')) {
    pool = CURATED_GASTRONOMY_COLLECTION.agua;
  }
  // 4. Sucos
  else if (
    text.includes('suco') ||
    text.includes('laranja') ||
    text.includes('limonada') ||
    text.includes('maracujá')
  ) {
    pool = CURATED_GASTRONOMY_COLLECTION.suco;
  }
  // 5. Refrigerantes de 2 Litros / Garrafa
  else if (
    text.includes('2l') ||
    text.includes('2 litros') ||
    text.includes('garrafa') ||
    text.includes('1.5l') ||
    text.includes('600ml')
  ) {
    pool = CURATED_GASTRONOMY_COLLECTION.refrigerante_garrafa;
  }
  // 6. Refrigerantes em Lata
  else if (text.includes('lata') || text.includes('350ml')) {
    pool = CURATED_GASTRONOMY_COLLECTION.refrigerante_lata;
  }
  // 7. Refrigerantes / Bebidas em geral
  else if (
    text.includes('refrigerante') ||
    text.includes('coca') ||
    text.includes('guaraná') ||
    text.includes('guarana') ||
    text.includes('fanta') ||
    text.includes('sprite')
  ) {
    pool = CURATED_GASTRONOMY_COLLECTION.refrigerante_garrafa;
  }
  // 8. Doces e Sobremesas
  else if (
    text.includes('doce') ||
    text.includes('chocolate') ||
    text.includes('nutella') ||
    text.includes('sobremesa') ||
    text.includes('morango')
  ) {
    pool = CURATED_GASTRONOMY_COLLECTION.doce;
  }
  // 9. Entradas e Bordas
  else if (
    text.includes('borda') ||
    text.includes('entrada') ||
    text.includes('pão') ||
    text.includes('crostini') ||
    text.includes('bruschetta')
  ) {
    pool = CURATED_GASTRONOMY_COLLECTION.entrada;
  }
  // 10. Pizzas por sabor
  else if (text.includes('calabresa')) {
    pool = CURATED_GASTRONOMY_COLLECTION.pizza_calabresa;
  } else if (text.includes('margherita') || text.includes('marguerita')) {
    pool = CURATED_GASTRONOMY_COLLECTION.pizza_margherita;
  } else if (
    text.includes('queijo') ||
    text.includes('quatro queijos') ||
    text.includes('4 queijos')
  ) {
    pool = CURATED_GASTRONOMY_COLLECTION.pizza_quatro_queijos;
  } else {
    pool = CURATED_GASTRONOMY_COLLECTION.pizza_generica;
  }

  const index = Math.abs(productName.length + categoryName.length * 3) % pool.length;
  return pool.at(index) ?? pool.at(0) ?? '';
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as GenerateImageRequest;
    const { productName, categoryName = '', description = '', stylePrompt = '' } = body;

    if (!productName || !productName.trim()) {
      return NextResponse.json(
        { error: 'O nome do produto é obrigatório para gerar a imagem com IA.' },
        { status: 400 },
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;

    // Elaborate a refined gastronomic studio prompt
    const refinedPrompt = [
      'Professional food menu photograph of',
      productName.trim(),
      categoryName ? `(Category: ${categoryName.trim()})` : '',
      description ? `with ingredients: ${description.trim()}` : '',
      stylePrompt ||
        'gourmet restaurant food presentation, 45-degree angle shot, shallow depth of field, warm cozy artisanal ambient lighting, vibrant natural food colors, 4k ultra-detailed, appetizing culinary magazine style',
    ]
      .filter(Boolean)
      .join(', ');

    // 1. Tentar gerar com Google GenAI se credencial for do Gemini Enterprise
    if (apiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const response = await ai.models.generateImages({
          model: 'imagen-3.0-generate-002',
          prompt: refinedPrompt,
          config: {
            numberOfImages: 1,
            outputMimeType: 'image/jpeg',
            aspectRatio: '4:3',
          },
        });

        const imageBytes = response?.generatedImages?.[0]?.image?.imageBytes;
        if (imageBytes) {
          const base64Url = `data:image/jpeg;base64,${imageBytes}`;
          return NextResponse.json({
            success: true,
            imageUrl: base64Url,
            promptUsed: refinedPrompt,
            provider: 'google-imagen-3',
            note: '✨ Imagem gerada com sucesso via Google Imagen 3!',
          });
        }
      } catch (genErr) {
        console.warn(
          '[AI Image Generator] Google Imagen indisponível na chave free tier, ativando motor de IA generativo em tempo real:',
          (genErr as Error)?.message,
        );
      }
    }

    // 2. Geração em Tempo Real com IA Generativa Fotorrealista (Pollinations AI)
    // Produz uma imagem única para CADA produto específico (ex: garrafa Heineken, Coca-Cola 2L, etc.)
    try {
      const cleanPrompt = encodeURIComponent(
        `Professional studio food photography of ${productName.trim()}, ${categoryName ? categoryName.trim() + ', ' : ''}${description ? description.trim() + ', ' : ''}isolated on wooden table with warm lighting, 4k ultra realistic, culinary magazine shot`,
      );
      // Gera uma seed estável baseada nas letras do nome do produto para manter consistência
      let seed = 0;
      for (let i = 0; i < productName.length; i++) {
        seed = (seed * 31 + productName.charCodeAt(i)) % 100000;
      }

      const aiImageUrl = `https://image.pollinations.ai/prompt/${cleanPrompt}?width=800&height=600&nologo=true&seed=${Math.abs(seed)}`;

      return NextResponse.json({
        success: true,
        imageUrl: aiImageUrl,
        promptUsed: refinedPrompt,
        provider: 'pollinations-ai-generative',
        note: '✨ Imagem fotorrealista gerada por IA com sucesso para este produto!',
      });
    } catch (pollErr) {
      console.warn('[AI Image Generator] Pollinations AI notice:', pollErr);
    }

    // 3. Fallback Culinário Especializado (em caso de modo offline)
    const fallbackUrl = getGastronomyFallback(productName, categoryName);
    return NextResponse.json({
      success: true,
      imageUrl: fallbackUrl,
      promptUsed: refinedPrompt,
      provider: 'gastronomy-library-fallback',
      note: 'Imagem selecionada do acervo gastronômico gourmet.',
    });
  } catch (err: unknown) {
    const message = (err as Error)?.message || 'Erro ao processar geração de imagem por IA';
    console.error('[API /api/v1/ai/generate-product-image] Erro:', err);

    return NextResponse.json(
      {
        error: message,
      },
      { status: 500 },
    );
  }
}
