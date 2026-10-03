import { NextResponse } from 'next/server';
import { getAuditLogs } from '../../../lib/data/store';

export async function GET() {
  try {
    const logs = await getAuditLogs();
    return NextResponse.json({ success: true, data: logs });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao obter logs de auditoria';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
