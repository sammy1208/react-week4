import { useLayoutEffect, useRef } from "react";

type Position = { block: number; fraction: number };

export function useReadingPosition(key: string | null, fromStart: boolean) {
  const article = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const node = article.current;
    if (!key || !node) return;
    const blocks = Array.from(node.children);
    const storageKey = key;
    const tools = node.parentElement?.querySelector(".book-reader__tools");
    const readingLine = () => (tools?.getBoundingClientRect().height ?? 0) + 8;
    if (!blocks.length) return;
    let active = true;
    let timer = 0;
    let dirty = false;

    // Anchor to a paragraph, so a different line width need not shift the bookmark.
    function save() {
      if (!dirty) return;
      dirty = false;
      const line = readingLine();
      const next = blocks.findIndex(el => el.getBoundingClientRect().top > line);
      const index = next < 0 ? blocks.length - 1 : Math.max(0, next - 1);
      const rect = blocks[index].getBoundingClientRect();
      const end = blocks[index + 1]?.getBoundingClientRect().top ?? rect.bottom;
      const fraction = Math.min(1, Math.max(0, (line - rect.top) / (end - rect.top || 1)));
      try {
        localStorage.setItem(storageKey, JSON.stringify({ block: index, fraction }));
      } catch { /* Storage is optional. */ }
    }

    function onScroll() {
      dirty = true;
      clearTimeout(timer);
      timer = window.setTimeout(save, 200);
    }

    let position: Position | null = null;
    try {
      if (fromStart) localStorage.removeItem(key);
      else position = JSON.parse(localStorage.getItem(key) || "null");
    } catch { /* Ignore missing or invalid bookmarks. */ }

    const restore = () => {
      if (!active || dirty || !position || window.scrollY > 0) return;
      const { block, fraction } = position;
      if (!Number.isInteger(block) || !blocks[block] || !Number.isFinite(fraction)) return;
      if (block === 0 && fraction === 0) return;
      const rect = blocks[block].getBoundingClientRect();
      const end = blocks[block + 1]?.getBoundingClientRect().top ?? rect.bottom;
      window.scrollTo(0, rect.top + (end - rect.top) * Math.max(0, Math.min(fraction, 1)) - readingLine());
    };
    // Force layout before checking font readiness, including on a cold page load.
    if (position) {
      node.getBoundingClientRect();
      document.fonts.ready.then(restore);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", save);
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [key, fromStart]);

  return article;
}
