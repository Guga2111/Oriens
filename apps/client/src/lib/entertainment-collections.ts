/** The mosaic of a collection card: up to four covers, with empty slots after them. */
export const MOSAIC_SLOTS = 4;
export const COLLECTION_NAME_MAX = 80;
export const COLLECTION_DESCRIPTION_MAX = 500;

export const collectionPath = (collection: { id: number }) => `/entertainment/collections/${collection.id}`;

/** “1 item”, “7 itens”. */
export const itemCount = (count: number) => `${count} ${count === 1 ? 'item' : 'itens'}`;

/** The order with the entry at `from` moved to `to`. */
export function moved(ids: readonly number[], from: number, to: number) {
  if (from === to || to < 0 || to >= ids.length) return [...ids];
  const next = [...ids];
  const [id] = next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

/** The name and description as the API keeps them: trimmed, and a blank description is none. */
export function collectionInput(name: string, description: string) {
  return { name: name.trim(), description: description.trim() || null };
}

export function collectionNameError(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return 'Informe o nome da coleção.';
  if (trimmed.length > COLLECTION_NAME_MAX) return `Use até ${COLLECTION_NAME_MAX} caracteres no nome.`;
  return null;
}
