import { NextResponse, type NextRequest } from 'next/server';
import { validateOperationalStaffAuth } from '@/lib/customer-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export interface CepResponseData {
  cep: string;
  street: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  ibge?: string;
  ddd?: string;
  // Portuguese aliases for frontend convenience
  rua: string;
  bairro: string;
  cidade: string;
  uf: string;
}

interface CachedCepEntry {
  data: CepResponseData;
  expiresAt: number;
}

interface ViaCepRawPayload {
  cep?: string;
  logradouro?: string;
  complemento?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  ibge?: string;
  ddd?: string;
  erro?: boolean | string;
}

const CEP_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const cepCache = new Map<string, CachedCepEntry>();

/**
 * GET /api/v1/customers/cep?cep=01310100
 * Queries postal code information via ViaCEP with a 5000ms timeout and a 24-hour cache.
 * Validates operational staff permissions.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const rawCep = searchParams.get('cep')?.trim() || '';

    // Validate operational permissions
    const auth = await validateOperationalStaffAuth(request);
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const cleanCep = rawCep.replace(/\D/g, '');
    if (cleanCep.length !== 8) {
      return NextResponse.json(
        { error: 'CEP inválido. O CEP deve conter exatamente 8 dígitos numéricos.' },
        { status: 400 },
      );
    }

    // 1. Check in-memory 24h cache
    const cached = cepCache.get(cleanCep);
    if (cached && Date.now() < cached.expiresAt) {
      return NextResponse.json(
        {
          success: true,
          data: cached.data,
          source: 'cache',
        },
        {
          headers: {
            'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=43200',
            'X-Cache': 'HIT',
          },
        },
      );
    }

    // 2. Fetch from ViaCEP with a 5000ms timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    let response: Response;

    try {
      response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'PizzariaPlatform-Web/1.0',
        },
      });
    } catch (fetchError: unknown) {
      if (fetchError instanceof Error && fetchError.name === 'AbortError') {
        return NextResponse.json(
          { error: 'Tempo limite esgotado (5s) ao consultar o serviço de CEP (ViaCEP).' },
          { status: 504 },
        );
      }
      return NextResponse.json(
        {
          error:
            fetchError instanceof Error
              ? fetchError.message
              : 'Falha de comunicação com o serviço de CEP.',
        },
        { status: 502 },
      );
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) {
      return NextResponse.json(
        { error: `Serviço de CEP retornou erro HTTP ${response.status}.` },
        { status: 502 },
      );
    }

    const viaCepData = (await response.json()) as ViaCepRawPayload;

    if (viaCepData.erro === true || viaCepData.erro === 'true') {
      return NextResponse.json(
        { error: 'CEP não encontrado na base de dados dos Correios.' },
        { status: 404 },
      );
    }

    const formattedData: CepResponseData = {
      cep: viaCepData.cep || cleanCep,
      street: viaCepData.logradouro || '',
      complement: viaCepData.complemento || '',
      neighborhood: viaCepData.bairro || '',
      city: viaCepData.localidade || '',
      state: viaCepData.uf || '',
      ibge: viaCepData.ibge || '',
      ddd: viaCepData.ddd || '',
      rua: viaCepData.logradouro || '',
      bairro: viaCepData.bairro || '',
      cidade: viaCepData.localidade || '',
      uf: viaCepData.uf || '',
    };

    // Store in 24h cache
    cepCache.set(cleanCep, {
      data: formattedData,
      expiresAt: Date.now() + CEP_CACHE_TTL_MS,
    });

    return NextResponse.json(
      {
        success: true,
        data: formattedData,
        source: 'network',
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=43200',
          'X-Cache': 'MISS',
        },
      },
    );
  } catch (error) {
    console.error('[API /api/v1/customers/cep GET] Erro inesperado:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Erro interno ao consultar CEP.',
      },
      { status: 500 },
    );
  }
}
