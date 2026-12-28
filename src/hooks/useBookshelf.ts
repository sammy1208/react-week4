import { useSyncExternalStore } from "react";

type Visit = { path: string; time: number };
type Shelf = {
  recent: Visit[];
  bookmarks: string[];
  later: string[];
  finished: string[];
  progress: Record<string, number>;
  preferences: Record<string, number>;
};
const key = "nyarchive:shelf:v1";
const listeners = new Set<() => void>();

function parse(data: Partial<Shelf>): Shelf {
  const paths = (items: unknown) => Array.isArray(items)
    ? [...new Set(items.filter((p): p is string => typeof p === "string" && p.startsWith("/")))] : [];
  const numbers = (obj: unknown) => Object.fromEntries(Object.entries(obj ?? {})
    .filter(([, n]) => Number.isInteger(n) && n >= 0 && n <= 100));
  return {
    bookmarks: paths(data.bookmarks), later: paths(data.later), finished: paths(data.finished),
    progress: numbers(data.progress), preferences: numbers(data.preferences),
    recent: Array.isArray(data.recent) ? data.recent.filter(v =>
      typeof v?.path === "string" && Number.isFinite(v.time)).slice(0, 100) : [],
  };
}

function read(): Shelf {
  try { return parse(JSON.parse(localStorage.getItem(key) || "{}")); }
  catch { return parse({}); }
}

let shelf = read();
function update(next: Shelf) {
  shelf = next;
  try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* Keep in memory. */ }
  listeners.forEach(notify => notify());
}

window.addEventListener("storage", event => {
  if (event.key === key || event.key === null) {
    shelf = read();
    listeners.forEach(notify => notify());
  }
});

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}

export function useBookshelf() {
  return useSyncExternalStore(subscribe, () => shelf);
}

export function toggleBookmark(path: string) {
  const bookmarks = shelf.bookmarks.includes(path)
    ? shelf.bookmarks.filter(p => p !== path)
    : [path, ...shelf.bookmarks];
  update({ ...shelf, bookmarks });
}

export function recordVisit(path: string) {
  const recent = shelf.recent.filter(item => item.path !== path);
  update({ ...shelf, recent: [{ path, time: Date.now() }, ...recent].slice(0, 100) });
}

export function clearHistory() {
  update({ ...shelf, recent: [] });
}

export function toggleList(list: "later" | "finished", path: string) {
  const items = shelf[list];
  const adding = !items.includes(path);
  update({ ...shelf,
    ...(adding && list === "finished" ? { later: shelf.later.filter(p => p !== path) } : {}),
    [list]: adding ? [path, ...items] : items.filter(p => p !== path),
  });
}

export function saveProgress(path: string, percent: number) {
  if (shelf.progress[path] !== percent) update({ ...shelf, progress: { ...shelf.progress, [path]: percent } });
}

export function setPreferences(preferences: Record<string, number>) {
  update({ ...shelf, preferences });
}

export function removeVisit(path: string) {
  update({ ...shelf, recent: shelf.recent.filter(v => v.path !== path) });
}

const positionKey = /^(readingPosition:(\/CP\/|[a-z0-9-]+\/)|lastChapter:[a-z0-9-]+\/)/;

export function exportShelf() {
  const positions = Object.fromEntries(Object.keys(localStorage)
    .filter(k => positionKey.test(k)).map(k => [k, localStorage.getItem(k)]));
  const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, shelf, positions })],
    { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "Nyarchive-" + new Date().toISOString().slice(0,10) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function importShelf(file: File) {
  if (file.size > 5_000_000) throw new Error();
  const data = JSON.parse(await file.text());
  if (data.version !== 1 || !Array.isArray(data.shelf?.recent) || !Array.isArray(data.shelf.bookmarks)) throw new Error();
  const imported = parse(data.shelf);
  const positions = Object.entries(data.positions ?? {});
  for (const [k, value] of positions) {
    if (!positionKey.test(k) || typeof value !== "string") throw new Error();
    if (k.startsWith("readingPosition:")) {
      const p = JSON.parse(value);
      if (!Number.isInteger(p.block) || p.block < 0 || !Number.isFinite(p.fraction) || p.fraction < 0 || p.fraction > 1) throw new Error();
    } else if (!/^[a-z0-9-]+$/.test(value)) throw new Error();
  }
  if (!confirm("合併書架資料？相同作品的續讀位置及閱讀設定將採用備份值。")) return false;
  const paths = (list: "bookmarks" | "later" | "finished") => [...new Set([...imported[list], ...shelf[list]])];
  const visits = [...shelf.recent, ...imported.recent].sort((a,b) => b.time - a.time);
  const next = {
    bookmarks: paths("bookmarks"), later: paths("later"), finished: paths("finished"),
    recent: visits.filter((v,i) => visits.findIndex(other => other.path === v.path) === i).slice(0,100),
    progress: { ...shelf.progress, ...imported.progress },
    preferences: { ...shelf.preferences, ...imported.preferences },
  };
  const previous = new Map(positions.map(([k]) => [k, localStorage.getItem(k)]));
  try {
    for (const [k, value] of positions) localStorage.setItem(k, String(value));
    localStorage.setItem(key, JSON.stringify(next));
  } catch (error) {
    for (const [k, old] of previous) {
      if (old === null) localStorage.removeItem(k);
      else localStorage.setItem(k, old);
    }
    throw error;
  }
  update(next);
  return true;
}
