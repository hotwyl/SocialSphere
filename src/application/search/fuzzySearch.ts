import Fuse, { type FuseOptionKey } from 'fuse.js';

/**
 * Busca difusa com Fuse.js reutilizável entre páginas (Busca Global, Empregos, Analytics).
 * Tolera erros leves de digitação mantendo precisão para termos curtos.
 */
export function searchWithFuse<T>(
  items: T[],
  query: string,
  keys: FuseOptionKey<T>[],
  threshold = 0.35
): T[] {
  const trimmed = query.trim();
  if (!trimmed) return items;
  const fuse = new Fuse(items, {
    keys,
    threshold,
    ignoreLocation: true,
    minMatchCharLength: 2,
  });
  return fuse.search(trimmed).map((res) => res.item);
}
