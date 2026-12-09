/**
 * Photos are stored inside the record document itself (there is no file
 * storage yet), and a Firestore document holds at most 1 MiB. Each photo is
 * shrunk to a small JPEG so a full record stays well under that.
 */
export {
  MAX_PHOTO_BYTES_PER_RECORD,
  MAX_RECORD_PHOTOS as MAX_PHOTOS,
} from "@repo/common";
const MAX_EDGE_PX = 800;
const JPEG_QUALITY = 0.6;

/** Shrinks an image file to a JPEG data URL no wider or taller than 800px. */
export async function compressPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(
      1,
      MAX_EDGE_PX / Math.max(bitmap.width, bitmap.height),
    );
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser can't process photos.");
    context.drawImage(bitmap, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
  } finally {
    bitmap.close();
  }
}

/** A React key for a photo: caption and date can repeat, the image can't. */
export function photoKey(photo: {
  src: string;
  caption: string;
  takenAt?: string | null;
}): string {
  return `${photo.caption}-${photo.takenAt ?? ""}-${photo.src.length}-${photo.src.slice(-32)}`;
}
