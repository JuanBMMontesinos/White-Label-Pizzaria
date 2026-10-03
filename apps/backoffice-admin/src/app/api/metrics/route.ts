import { NextResponse } from 'next/server';
import { getExecutiveMetrics } from '../../../lib/data/store';

export async function GET() {
  try {
    const metrics = await getExecutiveMetrics();
    return NextResponse.json({ success: true, data: metrics });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao calcular métricas executivas';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
