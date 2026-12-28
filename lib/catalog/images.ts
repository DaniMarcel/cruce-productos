import type { CatalogPhoto, PhotoRef } from "@/types";

const imagePath = (name: string) => "/catalog/images/" + name;

export function photoPreviewSrc(photo: PhotoRef | undefined) {
  if (!photo) return undefined;
  if (typeof photo === "string") return imagePath(photo);
  const encoded = btoa(Array.from(photo.bytes, (byte) => String.fromCharCode(byte)).join(""));
  return `data:image/${photo.extension};base64,${encoded}`;
}

async function fetchPhoto(name: string, signal: AbortSignal): Promise<CatalogPhoto> {
  const response = await fetch(imagePath(name), { cache: "force-cache", signal });
  if (!response.ok) throw new Error("No se pudo descargar una foto del catálogo.");
  const bytes = new Uint8Array(await response.arrayBuffer());
  const extension = name.endsWith(".png") ? "png" : "jpeg";
  const signature = extension === "png" ? [137, 80, 78, 71, 13, 10, 26, 10] : [255, 216, 255];
  if (!signature.every((value, i) => bytes[i] === value)) throw new Error("Foto de catálogo inválida.");
  return { bytes, extension };
}

// Una instancia por imagen para que el Excel también pueda reutilizarla.
export async function resolvePhotos(
  rows: (PhotoRef | undefined)[],
  signal: AbortSignal,
  onProgress?: (done: number, total: number) => void,
) {
  const names = [...new Set(rows.filter((ref): ref is string => typeof ref === "string"))];
  if (names.length) onProgress?.(0, names.length);
  const photos = new Map<string, CatalogPhoto>();
  let next = 0;
  async function worker() {
    while (next < names.length) {
      signal.throwIfAborted();
      const name = names[next++];
      photos.set(name, await fetchPhoto(name, signal));
      onProgress?.(photos.size, names.length);
    }
  }
  await Promise.all(Array.from({ length: Math.min(8, names.length) }, worker));
  return rows.map((ref) => (typeof ref === "string" ? photos.get(ref) : ref));
}
