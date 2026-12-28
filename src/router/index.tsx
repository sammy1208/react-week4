import { lazy } from "react";
import { createHashRouter } from "react-router-dom";
import FrontLayout from "../layouts/FrontLayout";
import HomePage from "../pages/HomePage";
const WordPage = lazy(() => import("../pages/WordPage"));
const LibraryPage = lazy(() => import("../pages/LibraryPage"));
const BookPage = lazy(() => import("../pages/BookPage"));
const CompanionPage = lazy(() => import("../pages/CompanionPage"));
const AurelisPage = lazy(() => import("../pages/AurelisPage"));
const SeriesStoryPage = lazy(() => import("../pages/SeriesStoryPage"));
const SeriesChapterPage = lazy(() => import("../pages/SeriesChapterPage"));

const router = createHashRouter([
  {
    path: "/",
    element: <FrontLayout />,
    errorElement: (
      <main className="book-status" role="alert">
        <p>頁面無法顯示，請重新整理或返回書庫。</p>
        <button className="book-tool-btn" onClick={() => window.location.reload()}>重新整理</button>
        <a className="book-tool-btn" href={import.meta.env.BASE_URL}>返回書庫</a>
      </main>
    ),
    children: [
      { path: "search", element: <LibraryPage mode="search" /> },
      { path: "shelf", element: <LibraryPage mode="recent" /> },
      {
        path: "",
        element: <HomePage />,
      },
      {
        path: "word/:id",
        element: <WordPage />,
      },
      {
        path: "series/aurelis",
        element: <AurelisPage />,
      },
      {
        path: "series/:seriesId/:storyId",
        element: <SeriesStoryPage />,
      },
      {
        path: "series/:seriesId/:storyId/:chapterId",
        element: <SeriesChapterPage />,
      },
      {
        path: "CP/:cpId",
        element: <CompanionPage />,
      },
      {
        path: "CP/:cpId/:bookId",
        element: <BookPage />,
      },
    ],
  },
]);

export default router;
