import mime from 'mime';
import { fileTypeFromBuffer } from 'file-type';
import { FileUploadPolicySchema } from '../../domain/schemas/socialSchemas.ts';
import { sanitizeUrl } from './security.ts';

export interface ValidatedUploadResult {
  valid: boolean;
  safeFilename: string;
  detectedMime: string | null;
  reason?: string;
}

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

/**
 * Sanitiza nome do arquivo contra path traversal e caracteres inseguros.
 */
export function sanitizeUploadFilename(rawName: string): string {
  const leaf = rawName.split(/[/\\]/).pop() || 'arquivo.bin';
  return leaf.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'arquivo.bin';
}

/**
 * Valida arquivos de imagem combinando política Zod, extensão via `mime`
 * e assinatura real de bytes mágicos via `file-type` (bloqueando spoofing e SVG XSS).
 */
export async function validateImageUpload(
  fileName: string,
  bytes: Uint8Array,
  sizeBytes = bytes.byteLength
): Promise<ValidatedUploadResult> {
  const safeFilename = sanitizeUploadFilename(fileName);
  const extMime = mime.getType(safeFilename);

  if (extMime === 'image/svg+xml' || safeFilename.toLowerCase().endsWith('.svg')) {
    return {
      valid: false,
      safeFilename,
      detectedMime: 'image/svg+xml',
      reason: 'Arquivos SVG não são permitidos em uploads por política contra XSS.',
    };
  }

  const magic = await fileTypeFromBuffer(bytes);
  const detectedMime = magic?.mime ?? null;

  if (!detectedMime || !ALLOWED_IMAGE_MIMES.has(detectedMime)) {
    return {
      valid: false,
      safeFilename,
      detectedMime,
      reason: 'Assinatura binária inválida: apenas imagens JPEG, PNG, WebP ou GIF reais são aceitas.',
    };
  }

  if (extMime && ALLOWED_IMAGE_MIMES.has(extMime) && extMime !== detectedMime) {
    return {
      valid: false,
      safeFilename,
      detectedMime,
      reason: `Extensão (${extMime}) não corresponde ao conteúdo real (${detectedMime}).`,
    };
  }

  const policy = FileUploadPolicySchema.safeParse({
    fileName: safeFilename,
    mimeType: detectedMime,
    sizeBytes,
  });

  if (!policy.success) {
    return {
      valid: false,
      safeFilename,
      detectedMime,
      reason: policy.error.issues[0]?.message || 'Arquivo reprovado pela política de upload.',
    };
  }

  return {
    valid: true,
    safeFilename,
    detectedMime,
  };
}

/**
 * Lê arquivo de imagem do browser validando assinatura binária real via `file-type`
 * e retorna Data URL segura (bloqueia SVG XSS e extensões mascaradas).
 */
export async function readValidatedImageDataUrl(
  file: File
): Promise<{ dataUrl?: string; reason?: string }> {
  const headerSlice = new Uint8Array(await file.slice(0, 4100).arrayBuffer());
  const validation = await validateImageUpload(file.name, headerSlice, file.size);
  if (!validation.valid) {
    return { reason: validation.reason || 'Arquivo de imagem inválido.' };
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const safe = sanitizeUrl(reader.result);
        if (safe) {
          resolve({ dataUrl: safe });
          return;
        }
      }
      resolve({ reason: 'Não foi possível processar a imagem com segurança.' });
    };
    reader.onerror = () => resolve({ reason: 'Falha ao ler o arquivo selecionado.' });
    reader.readAsDataURL(file);
  });
}
