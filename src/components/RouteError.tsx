import { Link, useRouteError, isRouteErrorResponse } from "react-router-dom";

/**
 * Shown for unknown routes and any render error thrown inside a route. Prevents
 * the "blank screen" failure mode and always offers a way back to the hub.
 */
export function RouteError({ notFound = false }: { notFound?: boolean }) {
  const error = useRouteError();
  const is404 = notFound || (isRouteErrorResponse(error) && error.status === 404);

  const message = is404
    ? "This portal doesn't exist."
    : "Something went wrong loading this page.";

  const detail =
    !is404 && error instanceof Error
      ? error.message
      : is404
        ? "The address you entered doesn't match any of the Nine Portals."
        : "An unexpected error occurred.";

  return (
    <main
      style={{
        flex: 1,
        display: "grid",
        placeItems: "center",
        padding: "24px",
        textAlign: "center",
      }}
    >
      <div className="glass" style={{ padding: "40px 32px", maxWidth: 460 }}>
        <div style={{ fontSize: "3rem", fontWeight: 700, opacity: 0.8 }}>{is404 ? "404" : "⚠"}</div>
        <h1 style={{ fontSize: "1.4rem", marginTop: 8 }}>{message}</h1>
        <p style={{ color: "var(--text-dim)", marginTop: 12 }}>{detail}</p>
        <Link to="/" className="btn primary" style={{ marginTop: 24 }}>
          ← Return to the hub
        </Link>
      </div>
    </main>
  );
}
