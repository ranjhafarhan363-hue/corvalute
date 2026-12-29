import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from './firebase';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_BYTES = 6 * 1024 * 1024; // 6 MB

export interface UploadedImageResult {
  url: string;
  storagePath: string;
  provider: 'firebase' | 'server_local';
  mimeType: string;
  size: number;
  originalName: string;
}

function extFromMime(mime: string): 'jpg' | 'png' | 'webp' {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

/**
 * Validates file type and size strictly before any network upload.
 */
export function validateImageFile(file: File): void {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error(`"${file.name}" must be a JPG, PNG, or WebP photograph.`);
  }
  if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
    throw new Error(`"${file.name}" exceeds the 6 MB maximum size limit.`);
  }
}

/**
 * Durable upload pipeline:
 * 1. Uploads directly to Firebase Storage under a secure UUID path.
 * 2. If Firebase Storage is not enabled/provisioned yet on the project (bucket/permission error),
 *    falls back cleanly to the authenticated server endpoint (/api/uploads) and reports provider.
 */
export async function uploadProductImages(params: {
  files: File[];
  folder: 'products' | 'ai-uploads';
  idToken: string;
}): Promise<{ uploaded: UploadedImageResult[]; usedFallback: boolean; fallbackReason?: string }> {
  const limited = params.files.slice(0, 6);
  for (const f of limited) validateImageFile(f);

  // Attempt durable Firebase Storage first
  try {
    const year = new Date().getUTCFullYear();
    const uploaded: UploadedImageResult[] = [];
    for (const file of limited) {
      const ext = extFromMime(file.type);
      const storagePath = `${params.folder}/${year}/${generateId()}.${ext}`;
      const storageRef = ref(storage, storagePath);
      const snap = await uploadBytes(storageRef, file, {
        contentType: file.type,
        cacheControl: 'public, max-age=31536000, immutable',
        customMetadata: {
          originalName: file.name.slice(0, 120),
          uploadedAt: new Date().toISOString(),
        },
      });
      const url = await getDownloadURL(snap.ref);
      uploaded.push({
        url,
        storagePath,
        provider: 'firebase',
        mimeType: file.type,
        size: file.size,
        originalName: file.name.slice(0, 120),
      });
    }
    return { uploaded, usedFallback: false };
  } catch (fbError) {
    const msg = fbError instanceof Error ? fbError.message : String(fbError);
    console.warn('Firebase Storage unavailable, falling back to authenticated /api/uploads:', msg);

    // Fallback to authenticated Express endpoint (does not break existing local storage workflows)
    const fd = new FormData();
    limited.forEach((f) => fd.append('photos', f));
    const resp = await fetch('/api/uploads', {
      method: 'POST',
      headers: { Authorization: `Bearer ${params.idToken}` },
      body: fd,
    });
    const json = (await resp.json()) as {
      files?: Array<{ url: string; mimeType: string; size: number; originalName: string }>;
      error?: string;
    };
    if (!resp.ok || !json.files) {
      throw new Error(json.error || 'Image upload failed across both Firebase Storage and server storage.');
    }
    return {
      uploaded: json.files.map((f) => ({
        url: f.url,
        storagePath: f.url,
        provider: 'server_local',
        mimeType: f.mimeType,
        size: f.size,
        originalName: f.originalName,
      })),
      usedFallback: true,
      fallbackReason:
        'Firebase Storage is not yet enabled in the Firebase console (storage.rules ready to deploy). Photo saved via server storage as temporary fallback.',
    };
  }
}

/**
 * Deletes an uploaded product image safely without breaking static /src/assets/images assets.
 */
export async function deleteProductImage(params: {
  url: string;
  idToken: string;
}): Promise<void> {
  const { url, idToken } = params;
  if (!url) return;

  // Never delete bundled static assets
  if (url.startsWith('/src/assets/') || url.startsWith('/assets/')) return;

  // Firebase Storage download URL deletion
  if (url.startsWith('https://firebasestorage.googleapis.com/')) {
    try {
      const storageRef = ref(storage, url);
      await deleteObject(storageRef);
    } catch (err) {
      console.warn('Firebase Storage delete skipped:', err);
    }
    return;
  }

  // Local server upload deletion (/api/uploads/<uuid>.<ext>)
  if (url.startsWith('/api/uploads/')) {
    const filename = url.slice('/api/uploads/'.length);
    try {
      await fetch(`/api/uploads/${encodeURIComponent(filename)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
      });
    } catch (err) {
      console.warn('Server upload delete skipped:', err);
    }
  }
}
