import { createBrowserRouter, type RouteObject } from "react-router-dom";
import { lazy, Suspense, type ReactNode } from "react";
import Home from "./pages/Home";
import { RouteError } from "./components/RouteError";
import { Loading } from "./components/Loading";

/**
 * Heavy interactive pages are lazy-loaded so the homepage stays light and the
 * canvas-heavy experiences only download when their portal is opened.
 */
const CrossWindow = lazy(() => import("./pages/CrossWindow"));
const GameOfLife = lazy(() => import("./pages/GameOfLife"));
const Aquarium = lazy(() => import("./pages/Aquarium"));
const WorldGenerator = lazy(() => import("./pages/WorldGenerator"));
const FindReplace = lazy(() => import("./pages/FindReplace"));
const CasinoTracker = lazy(() => import("./pages/CasinoTracker"));
const Idiot = lazy(() => import("./pages/Idiot"));

function lazyRoute(node: ReactNode): ReactNode {
  return <Suspense fallback={<Loading />}>{node}</Suspense>;
}

const routes: RouteObject[] = [
  { path: "/", element: <Home />, errorElement: <RouteError /> },
  { path: "/cross-window", element: lazyRoute(<CrossWindow />), errorElement: <RouteError /> },
  { path: "/game-of-life", element: lazyRoute(<GameOfLife />), errorElement: <RouteError /> },
  { path: "/aquarium", element: lazyRoute(<Aquarium />), errorElement: <RouteError /> },
  { path: "/world-generator", element: lazyRoute(<WorldGenerator />), errorElement: <RouteError /> },
  { path: "/find-replace", element: lazyRoute(<FindReplace />), errorElement: <RouteError /> },
  { path: "/casino-tracker", element: lazyRoute(<CasinoTracker />), errorElement: <RouteError /> },
  { path: "/idiot", element: lazyRoute(<Idiot />), errorElement: <RouteError /> },
  { path: "*", element: <RouteError notFound />, errorElement: <RouteError /> },
];

export const router = createBrowserRouter(routes);
