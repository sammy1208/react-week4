import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { ThemeDataset } from "../types/theme";
import { fetchJson } from "../api/fetchJson";

function BookCard({ title, cover, to, selected, toggle }: {
  title: string;
  cover: string;
  to?: string;
  selected?: boolean;
  toggle?: () => void;
}) {
  const face = <>
    <img src={`${import.meta.env.BASE_URL}img/shelf/${cover}.png`} alt="" />
    <span className={/^[a-z]+$/i.test(title) ? "latin-title" : title.length > 4 ? "long-title" : ""}>{title}</span>
  </>;
  if (to) return <Link className="shelf-book" to={to}>{face}</Link>;
  if (!toggle) return <div className="shelf-book"><small>尚未上架</small>{face}</div>;
  return (
    <button className="shelf-book" type="button" onClick={toggle}
      aria-expanded={selected} aria-controls={selected ? "collection-panel" : undefined}>{face}</button>
  );
}

export default function HomePage() {
  const [library, setLibrary] = useState<ThemeDataset>();
  const [openId, setOpenId] = useState("");
  const [failed, setFailed] = useState(false);
  const open = library?.themes.find(theme => theme.id === openId);

  useEffect(() => {
    const controller = new AbortController();
    fetchJson<ThemeDataset>(`${import.meta.env.BASE_URL}data/themes.json`, controller.signal)
      .then(setLibrary)
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);

  return (
    <main className="home-page">
      <section className="home-hero" aria-label="Nyarchive 貓貓書庫">
        <div className="home-hero__image" aria-hidden="true" />
        <div className="home-hero__content">
          <h1 className="home-hero__title">Nyarchive 貓貓書庫</h1>
          <p className="home-hero__subtitle">
            收藏小說、雜文與靈感碎片的秘密書架
          </p>
          <div className="home-hero__divider" aria-hidden="true">
            <span className="home-hero__line" />
            <span className="material-symbols-outlined home-hero__paw">
              pets
            </span>
            <span className="home-hero__line" />
          </div>
          <p className="home-hero__slogan">
            You are very much ON TIME,
            <br />
            and in your TIME ZONE destiny set up for you.
          </p>
        </div>
      </section>

      <div className="bookcase">
        {!library && <p role="status">{failed ? "書架載入失敗，請重新整理。" : "書架載入中…"}</p>}
        {library && <>
          <section className="shelf originals">
            <h2>原創書庫<small>ORIGINAL WORKS</small></h2>
            <div className="shelf-row">
              {library.originals.map(book => <BookCard key={book.cover} {...book} />)}
            </div>
          </section>
          <section className="shelf">
            <h2>私人收藏<small>PRIVATE COLLECTIONS</small></h2>
            <div className="shelf-row">
              {library.themes.map(theme => (
                <BookCard key={theme.id} title={theme.themeName} cover={theme.cover}
                  selected={openId === theme.id}
                  toggle={() => setOpenId(openId === theme.id ? "" : theme.id)} />
              ))}
            </div>
          </section>
          {open && (
            <section id="collection-panel" aria-label={open.themeName}>
              <button type="button" onClick={() => setOpenId("")} aria-label="收合分類">
                {open.themeName}<span aria-hidden="true">⌃</span>
              </button>
              <div>
                {open.themeTitle.map(item => (
                  <Link key={item} to={`/word/${item}`}>{item}</Link>
                ))}
              </div>
            </section>
          )}
        </>}
      </div>
    </main>
  );
}
