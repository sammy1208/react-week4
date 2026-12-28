import { fetchJson } from "./fetchJson";

// Only public catalog data is shared. Never cache passwords or decrypted text.
const cache = new Map<string, { expires: number; request: Promise<unknown> }>();

export function fetchCatalog<T>(path: string): Promise<T> {
  const now = Date.now();
  const entry = cache.get(path);
  if (entry && entry.expires > now) return entry.request as Promise<T>;

  for (const [key, value] of cache) {
    if (value.expires <= now) cache.delete(key);
  }
  const request = fetchJson<T>(import.meta.env.BASE_URL + path).catch(error => {
    cache.delete(path);
    throw error;
  });
  cache.set(path, { request, expires: now + 60_000 });
  return request;
}
