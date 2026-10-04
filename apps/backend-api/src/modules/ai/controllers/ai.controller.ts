import type { FastifyRequest, FastifyReply } from 'fastify';
import {
  parseMenuFromMedia,
  validateMenuMedia,
  MenuMediaFile,
  MenuOcrValidationError,
} from '@pizzaria/ai-engine';
import { BadRequestError } from '../../../lib/errors.js';

export class AiController {
  /**
   * POST /api/v1/ai/parse-menu
   * Endpoint de extração multimodal de cardápios físicos (fotos ou PDF)
   * Suporta multipart/form-data (1 a 5 arquivos) ou JSON base64.
   */
  public parseMenu = async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const mediaFiles: MenuMediaFile[] = [];

    if (req.isMultipart()) {
      try {
        const parts = req.files();
        for await (const part of parts) {
          const buffer = await part.toBuffer();
          if (buffer && buffer.length > 0) {
            mediaFiles.push({
              buffer,
              mimeType: part.mimetype,
              filename: part.filename,
            });
          }
        }
      } catch (err) {
        throw new BadRequestError(
          `Falha ao processar arquivos multipart: ${(err as Error).message}`,
          'MULTIPART_PARSE_FAILED',
        );
      }
    } else {
      // Suporte a payload JSON com base64
      interface JsonPayload {
        images?: Array<{ data?: string; file?: string; mimeType: string; filename?: string }>;
        files?: Array<{ data?: string; file?: string; mimeType: string; filename?: string }>;
        file?: string;
        image?: string;
        mimeType?: string;
        filename?: string;
      }

      const body = req.body as JsonPayload | undefined;

      if (body) {
        const fileList = body.images ?? body.files;

        if (Array.isArray(fileList)) {
          for (const item of fileList) {
            const rawData = item.data ?? item.file;
            if (rawData) {
              mediaFiles.push({
                data: rawData,
                mimeType: item.mimeType || 'image/jpeg',
                filename: item.filename,
              });
            }
          }
        } else if (body.file || body.image) {
          const rawData = body.file ?? body.image;
          if (rawData) {
            mediaFiles.push({
              data: rawData,
              mimeType: body.mimeType || 'image/jpeg',
              filename: body.filename,
            });
          }
        }
      }
    }

    if (mediaFiles.length === 0) {
      throw new BadRequestError(
        'Nenhum arquivo de cardápio detectado. Envie de 1 a 5 fotos ou PDF via multipart/form-data ou JSON com base64.',
        'MISSING_MENU_FILES',
      );
    }

    try {
      validateMenuMedia(mediaFiles);
    } catch (validationErr) {
      if (validationErr instanceof MenuOcrValidationError) {
        throw new BadRequestError(validationErr.message, 'INVALID_MENU_MEDIA');
      }
      throw validationErr;
    }

    const payload = await parseMenuFromMedia(mediaFiles);

    reply.status(200).send(payload);
  };
}

export const aiController = new AiController();
