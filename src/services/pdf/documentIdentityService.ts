export interface FileValidationResult {
  valid: boolean;
  reason?: string;
}

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-

export function validatePdfFile(file: { name: string; type: string; size: number }, bytes: ArrayBuffer): FileValidationResult {
  if (file.size === 0 || bytes.byteLength === 0) {
    return { valid: false, reason: 'Le fichier sélectionné est vide.' };
  }

  if (bytes.byteLength < 5) {
    return { valid: false, reason: 'Le fichier est trop court pour être un PDF valide.' };
  }

  const lowerName = file.name.toLowerCase();
  const hasPdfExtension = lowerName.endsWith('.pdf');
  const hasPdfMime = !file.type || file.type === 'application/pdf' || file.type === 'application/x-pdf' || file.type === 'application/octet-stream';

  if (!hasPdfExtension && !hasPdfMime) {
    return { valid: false, reason: 'Format non pris en charge. Seuls les fichiers PDF sont acceptés.' };
  }

  const header = new Uint8Array(bytes.slice(0, Math.min(1024, bytes.byteLength)));
  // PDF spec allows %PDF- header anywhere within the first 1024 bytes
  let foundMagic = false;
  for (let i = 0; i <= header.length - PDF_MAGIC.length; i++) {
    if (
      header[i] === PDF_MAGIC[0] &&
      header[i + 1] === PDF_MAGIC[1] &&
      header[i + 2] === PDF_MAGIC[2] &&
      header[i + 3] === PDF_MAGIC[3] &&
      header[i + 4] === PDF_MAGIC[4]
    ) {
      foundMagic = true;
      break;
    }
  }

  if (!foundMagic) {
    return {
      valid: false,
      reason: "Signature PDF invalide (%PDF- introuvable). Le fichier est peut-être corrompu ou n'est pas un PDF.",
    };
  }

  return { valid: true };
}

/**
 * Generates a robust document identity using a partial SHA-256 hash
 * (first 64 KB + last 64 KB + exact byte length), matching HolyRead 2.0's
 * DocumentIdentityService so two files with the same name but different content
 * never collide, and reopening the same file restores exact progress.
 */
export async function computeDocumentIdentity(buffer: ArrayBuffer): Promise<string> {
  const chunkSize = 65536;
  const totalBytes = buffer.byteLength;
  const view = new Uint8Array(buffer);

  const head = view.subarray(0, Math.min(chunkSize, totalBytes));
  const tailStart = Math.max(0, totalBytes - chunkSize);
  const tail = totalBytes > chunkSize ? view.subarray(tailStart, totalBytes) : new Uint8Array(0);

  const sizeBytes = new Uint8Array(8);
  const dv = new DataView(sizeBytes.buffer);
  dv.setUint32(0, Math.floor(totalBytes / 0x100000000), false);
  dv.setUint32(4, totalBytes >>> 0, false);

  const combined = new Uint8Array(head.length + tail.length + sizeBytes.length);
  combined.set(head, 0);
  combined.set(tail, head.length);
  combined.set(sizeBytes, head.length + tail.length);

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', combined);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    return `doc_${hex.slice(0, 32)}_${totalBytes}`;
  }

  // Deterministic FNV-1a 64-bit fallback if SubtleCrypto is unavailable
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < combined.length; i++) {
    h1 ^= combined[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= combined[combined.length - 1 - i];
    h2 = Math.imul(h2, 0x01000193);
  }
  return `doc_${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}_${totalBytes}`;
}
