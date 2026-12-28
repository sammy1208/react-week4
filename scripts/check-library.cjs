const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const root = path.resolve(__dirname, "..", process.argv[2] || "public");
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
const themes = read("data/themes.json");
const dataset = read("data/word.json");
const words = Array.isArray(dataset) ? dataset : dataset.words;

function checkPayload(entry, id) {
  const file = decodeURIComponent(entry.contentPath);
  assert(file.startsWith("novels/encrypted/") && !file.split("/").includes(".."), file);
  const payload = read(file);
  assert.equal(payload.id, id, file);
  assert(payload.contentEnc?.ciphertext && payload.contentEnc?.iv && payload.contentEnc?.authTag, file);
}

for (const book of [...themes.originals, ...themes.themes]) {
  assert(fs.existsSync(path.join(root, "img/shelf", book.cover + ".webp")), book.cover);
}
for (const name of themes.themes.flatMap(theme => theme.themeTitle)) {
  assert(words.some(word => word.id === name), name);
}

let novels = 0;
const keys = new Set(words.flatMap(word => word.wordTitle.map(item => item.cpKey)).filter(Boolean));
for (const key of keys) {
  const list = read("data/novels/" + key + ".json");
  assert.equal(new Set(list.map(item => item.id)).size, list.length, key);
  for (const item of list) checkPayload(item, item.id);
  novels += list.length;
}

let chapters = 0;
for (const dir of fs.readdirSync(path.join(root, "data/series"), { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  const base = "data/series/" + dir.name + "/";
  const catalog = read(base + "index.json");
  for (const summary of catalog.stories) {
    const story = read(base + summary.id + ".json");
    const published = story.chapters.filter(c => c.status === "published");
    assert.equal(summary.publishedCount, published.length, summary.id);
    assert.equal(story.publishedCount, published.length, summary.id);
    if (story.volumes) {
      for (const name of ["hero", ...story.volumes.map(v => v.cover)]) {
        assert(fs.existsSync(path.join(root, "img", story.id, name + ".jpg")), story.id + "/" + name);
      }
    }
    for (const c of published) {
      if (story.volumes) {
        assert.equal(story.volumes.filter(v => +c.id >= v.start && +c.id <= v.end).length, 1, c.id);
      }
      checkPayload(c, story.id + "-" + c.id);
    }
    chapters += published.length;
  }
}
console.log(`已檢查 ${keys.size} 份書單、${novels} 篇收藏與 ${chapters} 章系列作品。`);
