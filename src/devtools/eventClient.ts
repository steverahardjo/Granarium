import { EventClient } from "@tanstack/devtools-event-client";

type GranariumEvents = {
  "cache-state": {
    entries: number;
    expired: number;
    storageEstimate: { usage: number; quota: number } | null;
  };
  "route-state": {
    route: { owner: string; repo: string; pullNumber: number | null; commitSha: string | null } | null;
    pathname: string;
    input: string;
  };
  "pr-files": {
    owner: string;
    repo: string;
    count: number;
    additions: number;
    deletions: number;
    filenames: string[];
  };
};

class GranariumEventClient extends EventClient<GranariumEvents> {
  constructor() {
    super({ pluginId: "granarium" });
  }
}

export const devtoolsClient = new GranariumEventClient();
