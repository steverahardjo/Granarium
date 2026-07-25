/**
 * This file is the entry point for the React app, it sets up the root
 * element and renders the App component to the DOM.
 *
 * It is included in `src/index.html`.
 */

import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";

const DevtoolsProvider = lazy(() =>
  import("./devtools/DevtoolsProvider").then((m) => ({ default: m.DevtoolsProvider })),
);

const elem = document.getElementById("root")!;
const app = (
  <StrictMode>
    <App />
    {process.env.NODE_ENV !== "production" && (
      <Suspense>
        <DevtoolsProvider />
      </Suspense>
    )}
  </StrictMode>
);

if (import.meta.hot) {
  // With hot module reloading, `import.meta.hot.data` is persisted.
  const root = (import.meta.hot.data.root ??= createRoot(elem));
  root.render(app);
} else {
  // The hot module reloading API is not available in production.
  createRoot(elem).render(app);
}
