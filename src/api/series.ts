import { SeriesCatalog, SeriesStory } from "../types/series";
import { fetchCatalog } from "./catalog";

function safeId(id: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    throw new Error("無效的系列或作品代號");
  }
  return id;
}

export async function fetchSeriesCatalog(seriesId: string) {
  return fetchCatalog<SeriesCatalog>(`data/series/${safeId(seriesId)}/index.json`);
}

export async function fetchSeriesStory(seriesId: string, storyId: string) {
  return fetchCatalog<SeriesStory>(`data/series/${safeId(seriesId)}/${safeId(storyId)}.json`);
}
