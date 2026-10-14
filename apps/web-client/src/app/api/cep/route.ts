import { NextResponse, type NextRequest } from 'next/server';

export interface ViaCepResponse {
  cep: string;
  logradouro: string;
  complemento: string;
  bairro: string;
  localidade: string;
  uf: string;
  erro?: boolean;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawCep = searchParams.get('cep') || '';
  const cleanCep = rawCep.replace(/\D/g, '');

  if (cleanCep.length !== 8) {
    return NextResponse.json(
      { error: 'CEP inválido. O CEP deve conter exatamente 8 dígitos numéricos.' },
      { status: 400 },
    );
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'PizzariaApp/1.0',
      },
      signal: controller.signal,
      cache: 'force-cache',
      next: { revalidate: 86400 }, // Cache address data for 24h
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      return NextResponse.json(
        { error: 'Falha ao consultar serviço de CEP externo.' },
        { status: 502 },
      );
    }

    const data: ViaCepResponse = await res.json();

    if (data.erro) {
      return NextResponse.json({ error: 'CEP não encontrado.', erro: true }, { status: 404 });
    }

    return NextResponse.json(data, {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=43200',
      },
    });
  } catch (error: unknown) {
    const isAbort = error instanceof Error && error.name === 'AbortError';
    return NextResponse.json(
      {
        error: isAbort
          ? 'Tempo limite de consulta excedido para o serviço de CEP.'
          : 'Erro ao consultar o serviço de CEP.',
      },
      { status: isAbort ? 504 : 500 },
    );
  }
}
