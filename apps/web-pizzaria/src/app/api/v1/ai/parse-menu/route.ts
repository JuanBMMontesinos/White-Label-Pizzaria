import { NextResponse } from 'next/server';
import {
  parseMenuFromMedia,
  validateMenuMedia,
  MenuMediaFile,
  MenuOcrValidationError,
} from '@pizzaria/ai-engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get('content-type') || '';
    const mediaFiles: MenuMediaFile[] = [];

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();

      // Procura por campos 'files', 'images', 'file' ou 'image'
      const candidates = [
        ...formData.getAll('files'),
        ...formData.getAll('images'),
        formData.get('file'),
        formData.get('image'),
      ].filter((f): f is File => f instanceof File && f.size > 0);

      for (const file of candidates) {
        const arrayBuffer = await file.arrayBuffer();
        mediaFiles.push({
          buffer: Buffer.from(arrayBuffer),
          mimeType: file.type || 'image/jpeg',
          filename: file.name,
        });
      }
    } else {
      interface JsonPayload {
        images?: Array<{ data?: string; file?: string; mimeType: string; filename?: string }>;
        files?: Array<{ data?: string; file?: string; mimeType: string; filename?: string }>;
        file?: string;
        image?: string;
        mimeType?: string;
        filename?: string;
        forceMock?: boolean;
      }

      const body = (await req.json()) as JsonPayload;

      if (body) {
        const list = body.images ?? body.files;
        if (Array.isArray(list)) {
          for (const item of list) {
            const raw = item.data ?? item.file;
            if (raw) {
              mediaFiles.push({
                data: raw,
                mimeType: item.mimeType || 'image/jpeg',
                filename: item.filename,
              });
            }
          }
        } else if (body.file || body.image) {
          const raw = body.file ?? body.image;
          if (raw) {
            mediaFiles.push({
              data: raw,
              mimeType: body.mimeType || 'image/jpeg',
              filename: body.filename,
            });
          }
        }
      }
    }

    if (mediaFiles.length === 0) {
      return NextResponse.json(
        {
          error:
            'Nenhum arquivo de cardápio detectado. Envie de 1 a 5 fotos ou PDF via upload ou base64.',
        },
        { status: 400 },
      );
    }

    try {
      validateMenuMedia(mediaFiles);
    } catch (valErr) {
      if (valErr instanceof MenuOcrValidationError) {
        return NextResponse.json({ error: valErr.message }, { status: 400 });
      }
      throw valErr;
    }

    const payload = await parseMenuFromMedia(mediaFiles);

    return NextResponse.json(payload, { status: 200 });
  } catch (err: unknown) {
    const message = (err as Error)?.message || 'Erro interno ao processar cardápio com IA';
    console.error('[API /api/v1/ai/parse-menu] Erro no processamento:', err);

    return NextResponse.json(
      {
        error: message,
      },
      { status: 500 },
    );
  }
}
