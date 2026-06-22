import { describe, expect, it } from "vitest";
import type { AggregatedAgent } from "@/hooks/use-aggregated-agents";
import { selectArchivedAgentsForCwd } from "./archived-sessions";

function agent(input: {
  id: string;
  cwd: string;
  archivedAt?: Date | null;
  lastActivityAt: Date;
}): AggregatedAgent {
  return {
    id: input.id,
    serverId: "server-a",
    serverLabel: "Server A",
    title: input.id,
    status: "idle",
    lastActivityAt: input.lastActivityAt,
    cwd: input.cwd,
    workspaceId: input.cwd,
    provider: "codex",
    pendingPermissionCount: 0,
    requiresAttention: false,
    attentionReason: null,
    attentionTimestamp: null,
    archivedAt: input.archivedAt ?? null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    labels: {},
    projectPlacement: null,
  };
}

describe("selectArchivedAgentsForCwd", () => {
  it("returns archived agents for the requested cwd sorted by recent activity", () => {
    const results = selectArchivedAgentsForCwd(
      [
        agent({
          id: "older-archived",
          cwd: "/repo/app",
          archivedAt: new Date("2026-02-01T00:00:00.000Z"),
          lastActivityAt: new Date("2026-02-01T10:00:00.000Z"),
        }),
        agent({
          id: "active",
          cwd: "/repo/app",
          archivedAt: null,
          lastActivityAt: new Date("2026-02-03T10:00:00.000Z"),
        }),
        agent({
          id: "other-cwd",
          cwd: "/repo/other",
          archivedAt: new Date("2026-02-02T00:00:00.000Z"),
          lastActivityAt: new Date("2026-02-04T10:00:00.000Z"),
        }),
        agent({
          id: "newer-archived",
          cwd: "/repo/app/",
          archivedAt: new Date("2026-02-03T00:00:00.000Z"),
          lastActivityAt: new Date("2026-02-05T10:00:00.000Z"),
        }),
      ],
      "/repo/app",
    );

    expect(results.map((entry) => entry.id)).toEqual(["newer-archived", "older-archived"]);
  });

  it("matches Windows path separators after normalization", () => {
    const results = selectArchivedAgentsForCwd(
      [
        agent({
          id: "windows-archived",
          cwd: "C:\\repo\\app\\",
          archivedAt: new Date("2026-02-01T00:00:00.000Z"),
          lastActivityAt: new Date("2026-02-01T10:00:00.000Z"),
        }),
      ],
      "C:/repo/app",
    );

    expect(results.map((entry) => entry.id)).toEqual(["windows-archived"]);
  });

  it("returns no agents when cwd is missing", () => {
    const results = selectArchivedAgentsForCwd(
      [
        agent({
          id: "archived",
          cwd: "/repo/app",
          archivedAt: new Date("2026-02-01T00:00:00.000Z"),
          lastActivityAt: new Date("2026-02-01T10:00:00.000Z"),
        }),
      ],
      null,
    );

    expect(results).toEqual([]);
  });
});
