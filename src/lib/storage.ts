import { supabase } from "@/lib/supabase";
import { compressImageDataUrl, compressImageToBlob } from "@/lib/image";

const MEDIA_BUCKET = "class-fund-media";

export type MediaFolder = "slips" | "receipts" | "qr";

function makeObjectPath(folder: MediaFolder): string {
  const ym = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
  })
    .format(new Date())
    .slice(0, 7);

  const uuid =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  return `${folder}/${ym}/${uuid}.jpg`;
}

/**
 * Compresses an image data URL and uploads it to Supabase Storage (`class-fund-media`).
 * Returns both a fast local `previewUrl` and `storedUrl` (public CDN URL, or compressed
 * data URL fallback if upload fails) so submissions never get blocked.
 */
export async function uploadMediaImage(
  rawDataUrl: string,
  folder: MediaFolder,
  maxWidth = 840,
  quality = 0.72
): Promise<{ previewUrl: string; storedUrl: string; uploadedToStorage: boolean }> {
  const compressed = await compressImageToBlob(rawDataUrl, maxWidth, quality);
  if (!compressed) {
    const fallbackUrl = await compressImageDataUrl(rawDataUrl, maxWidth, quality);
    return { previewUrl: fallbackUrl, storedUrl: fallbackUrl, uploadedToStorage: false };
  }

  try {
    const objectPath = makeObjectPath(folder);
    const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(objectPath, compressed.blob, {
      contentType: "image/jpeg",
      cacheControl: "31536000",
      upsert: false,
    });

    if (error) {
      return {
        previewUrl: compressed.dataUrl,
        storedUrl: compressed.dataUrl,
        uploadedToStorage: false,
      };
    }

    const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(objectPath);
    if (!data?.publicUrl) {
      return {
        previewUrl: compressed.dataUrl,
        storedUrl: compressed.dataUrl,
        uploadedToStorage: false,
      };
    }

    return {
      previewUrl: compressed.dataUrl,
      storedUrl: data.publicUrl,
      uploadedToStorage: true,
    };
  } catch {
    return {
      previewUrl: compressed.dataUrl,
      storedUrl: compressed.dataUrl,
      uploadedToStorage: false,
    };
  }
}
