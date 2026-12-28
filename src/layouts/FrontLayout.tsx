import { Suspense } from "react";
import { Outlet, useMatch } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import AutoScrollToTop from "../components/AutoScrollToTop";

export default function FrontLayout() {
  const chapter = useMatch("/series/:seriesId/:storyId/:chapterId");
  const book = useMatch("/CP/:cpId/:bookId");
  return (
    <>
      <AutoScrollToTop />
      {!chapter && !book && <Header />}
      <Suspense fallback={<p className="book-status" role="status">頁面載入中…</p>}>
        <Outlet />
      </Suspense>
      {!chapter && !book && <Footer />}
    </>
  );
}
