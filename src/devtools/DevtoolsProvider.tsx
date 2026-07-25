import { TanStackDevtools } from "@tanstack/react-devtools";
import { CachePanel } from "./panels/CachePanel";
import { RoutePanel } from "./panels/RoutePanel";
import { PRTreePanel } from "./panels/PRTreePanel";

export function DevtoolsProvider() {
  return (
    <TanStackDevtools
      config={{ position: "bottom-right", hideUntilHover: false }}
      plugins={[
        {
          name: "Cache",
          render: <CachePanel />,
          defaultOpen: true,
        },
        {
          name: "Route",
          render: <RoutePanel />,
        },
        {
          name: "PR Tree",
          render: <PRTreePanel />,
        },
      ]}
    />
  );
}
