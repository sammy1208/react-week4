import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

export function libraryIndex(root) {
  const read = file => JSON.parse(readFileSync(join(root, "data", file), "utf8"));
  const entries = [];
  const words = read("word.json");
  const { themes, originals } = read("themes.json");
  const seen = new Set();
  for (const word of words.words ?? words) {
    for (const { cpKey, name } of word.wordTitle) {
      if (!cpKey || seen.has(cpKey)) continue;
      seen.add(cpKey);
      const books = read("novels/" + cpKey + ".json");
      const cover = themes.find(t => t.id === word.themeId)?.cover ?? "letter";
      if (books.length) entries.push({
        path: "/CP/" + encodeURIComponent(cpKey), cover, collection: word.themeName,
        title: name, detail: word.wordName + " · " + books.length + " 篇", tags: ["分類"], category: true,
      });
      for (const book of books) {
        entries.push({
          cover,
          collection: word.themeName,
          path: "/CP/" + encodeURIComponent(cpKey) + "/" + encodeURIComponent(book.id),
          title: book.title,
          detail: [word.wordName, name, book.author].filter(Boolean).join(" · "),
          tags: book.tags ?? [],
        });
      }
    }
  }

  for (const dir of readdirSync(join(root, "data/series"), { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const folder = "series/" + dir.name + "/";
    const catalog = read(folder + "index.json");
    for (const summary of catalog.stories) {
      const story = read(folder + summary.id + ".json");
      const path = "/" + folder + story.id;
      const cover = originals.find(book => path === book.to || path.startsWith(book.to + "/"))?.cover ?? "academy";
      entries.push({ path, cover, collection: story.title, title: story.title, detail: catalog.title + " · 作品目錄", tags: [story.category] });
      for (const chapter of story.chapters) {
        if (chapter.status !== "published" || !chapter.contentPath) continue;
        const volume = story.volumes?.find(v => +chapter.id >= v.start && +chapter.id <= v.end);
        entries.push({
          path: path + "/" + chapter.id,
          cover, collection: story.title,
          title: chapter.title,
          detail: [story.title, volume?.label, volume?.title, "第 " + chapter.id + " 章"].filter(Boolean).join(" · "),
          tags: [story.category, catalog.title],
        });
      }
    }
  }
  return entries;
}
