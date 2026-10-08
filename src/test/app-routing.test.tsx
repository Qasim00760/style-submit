import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  function lastMatch(path: "/" | "/privacy" | "/data-deletion") {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    return router.matchRoutes(path).at(-1)?.routeId;
  }

  it("matches a page for / instead of falling back to not found", () => {
    expect(lastMatch("/")).not.toBe(rootRouteId);
  });

  it("matches the public privacy page", () => {
    expect(lastMatch("/privacy")).toBe("/privacy");
  });

  it("matches the public data deletion page", () => {
    expect(lastMatch("/data-deletion")).toBe("/data-deletion");
  });
});
