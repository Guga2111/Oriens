const PHOTO_MAX_PX = 800;

/** Mesma lista da API para fotos: sem SVG */
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";

/** Reduz a foto antes de guardar; rejeita o que o navegador não abre como imagem */
export async function preparePhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, PHOTO_MAX_PX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.8);
}
