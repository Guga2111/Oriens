const PHOTO_MAX_PX = 800;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
/** The types that the API takes: no SVG. */
export const PHOTO_ACCEPT = PHOTO_TYPES.join(',');

/** Shrinks a photo before it goes, far below the limit of the API. Fails with what the browser cannot open as an image. */
export async function preparePhoto(file: File): Promise<File> {
  if (!PHOTO_TYPES.includes(file.type)) throw new Error('unsupported photo');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, PHOTO_MAX_PX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.8));
  if (!blob) throw new Error('unreadable photo');
  return new File([blob], 'foto.jpg', { type: 'image/jpeg' });
}
