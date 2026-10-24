import { NextResponse, type NextRequest } from 'next/server';
import { createClient as createSupabaseAdminClient } from '@supabase/supabase-js';
import type { Database } from '@pizzaria/database';
import { parseNfeXml } from '@/lib/nfe-parser';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function getServerSupabase() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321';
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.dummy';

  return createSupabaseAdminClient<Database>(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { xml, tenantId = '33333333-3333-3333-3333-333333333333' } = body as {
      xml?: string;
      tenantId?: string;
    };

    if (!xml || typeof xml !== 'string' || xml.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: 'Conteúdo do arquivo XML não informado.' },
        { status: 400 },
      );
    }

    // 1. Executa o parser do XML da NF-e
    const parsedData = parseNfeXml(xml);

    // 2. Verifica no banco se esta NF-e já foi importada anteriormente para o tenant
    const supabase = getServerSupabase();
    const { data: existingImport } = await supabase
      .from('nfe_imports')
      .select('id, nfe_key, invoice_number, supplier_name, created_at, imported_by')
      .eq('tenant_id', tenantId)
      .eq('nfe_key', parsedData.nfeKey)
      .maybeSingle();

    return NextResponse.json({
      success: true,
      tenantId,
      data: parsedData,
      alreadyImported: Boolean(existingImport),
      previousImport: existingImport
        ? {
            importedAt: existingImport.created_at,
            importedBy: existingImport.imported_by,
            invoiceNumber: existingImport.invoice_number,
            supplierName: existingImport.supplier_name,
          }
        : null,
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: (err as Error).message || 'Erro ao processar arquivo XML da NF-e.',
      },
      { status: 400 },
    );
  }
}
