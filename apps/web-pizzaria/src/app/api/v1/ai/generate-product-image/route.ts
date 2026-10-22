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

interface GastronomyCollection {
  pizza: string[];
  bebida: string[];
  doce: string[];
  entrada: string[];
}

// Curated high-resolution culinary photography library for instant fallback
const CURATED_GASTRONOMY_COLLECTION: GastronomyCollection = {
  pizza: [
    'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1571407970349-bc81e7e96d47?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1593560708920-61dd98c46a4e?auto=format&fit=crop&w=800&q=80',
  ],
  bebida: [
    'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1554866585-cd94860890b7?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1608270191778-999335efd0fb?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80',
  ],
  doce: [
    'https://images.unsplash.com/photo-1588315029754-2dd089d39a1a?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1579372786545-d24232daf58c?auto=format&fit=crop&w=800&q=80',
  ],
  entrada: [
    'https://images.unsplash.com/photo-1573821663912-569905455b1a?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1541529086526-db283c563270?auto=format&fit=crop&w=800&q=80',
  ],
};

function getGastronomyFallback(productName: string, categoryName = ''): string {
  const text = `${productName} ${categoryName}`.toLowerCase();
  let pool: string[];

  if (
    text.includes('bebida') ||
    text.includes('suco') ||
    text.includes('refrigerante') ||
    text.includes('coca') ||
    text.includes('cerveja')
  ) {
    pool = CURATED_GASTRONOMY_COLLECTION.bebida;
  } else if (
    text.includes('doce') ||
    text.includes('chocolate') ||
    text.includes('nutella') ||
    text.includes('sobremesa')
  ) {
    pool = CURATED_GASTRONOMY_COLLECTION.doce;
  } else if (
    text.includes('borda') ||
    text.includes('entrada') ||
    text.includes('pão') ||
    text.includes('crostini')
  ) {
    pool = CURATED_GASTRONOMY_COLLECTION.entrada;
  } else {
    pool = CURATED_GASTRONOMY_COLLECTION.pizza;
  }

  // Deterministic pick based on string length to give consistent yet varied results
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
          });
        }
      } catch (genErr) {
        console.warn(
          '[AI Image Generator] Google Imagen API notice (fallback activated):',
          (genErr as Error)?.message,
        );
      }
    }

    // Fallback: Return curated gastronomic photograph matching the product type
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
