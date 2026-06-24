import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import pino from "pino";
import { describe, expect, it } from "vitest";
import { UserMessageIndex } from "./user-message-index.js";

const logger = pino({ level: "silent" });

async function createIndex(): Promise<{ index: UserMessageIndex; baseDir: string }> {
  const baseDir = await mkdtemp(path.join(os.tmpdir(), "paseo-user-message-index-"));
  return {
    index: new UserMessageIndex(baseDir, logger),
    baseDir,
  };
}

describe("UserMessageIndex", () => {
  it("searches appended user messages case-insensitively", async () => {
    const { index } = await createIndex();

    await index.append({
      agentId: "agent-a",
      cwd: "/workspace/project",
      text: "Please update the Kubernetes deployment",
      messageId: "msg-1",
      timestamp: 1000,
    });
    await index.append({
      agentId: "agent-b",
      cwd: "/workspace/project",
      text: "Investigate terminal rendering",
      messageId: "msg-2",
      timestamp: 2000,
    });

    const results = await index.search({ query: "KUBERNETES" });

    expect(results).toEqual([
      {
        id: "msg-1",
        agentId: "agent-a",
        cwd: "/workspace/project",
        t: 1000,
        preview: "Please update the Kubernetes deployment",
      },
    ]);
  });

  it("filters results by agent id and returns newest matches first", async () => {
    const { index } = await createIndex();

    await index.append({
      agentId: "agent-a",
      cwd: "/workspace/project",
      text: "Search archived sessions",
      timestamp: 1000,
    });
    await index.append({
      agentId: "agent-b",
      cwd: "/workspace/project",
      text: "Search active sessions",
      timestamp: 3000,
    });
    await index.append({
      agentId: "agent-a",
      cwd: "/workspace/project",
      text: "Search session details",
      timestamp: 2000,
    });

    const results = await index.search({ query: "search", agentIds: ["agent-a"] });

    expect(results.map((entry) => ({ agentId: entry.agentId, t: entry.t }))).toEqual([
      { agentId: "agent-a", t: 2000 },
      { agentId: "agent-a", t: 1000 },
    ]);
  });

  it("skips corrupt jsonl rows", async () => {
    const { index, baseDir } = await createIndex();
    const projectDir = path.join(baseDir, "workspace-project");
    await mkdir(projectDir, { recursive: true });
    await writeFile(
      path.join(projectDir, "agent-a.messages.jsonl"),
      [
        "{bad json",
        JSON.stringify({
          seq: 1,
          id: "msg-1",
          agentId: "agent-a",
          cwd: "/workspace/project",
          t: 1000,
          text: "Recover archived session",
          preview: "Recover archived session",
        }),
      ].join("\n"),
      "utf8",
    );

    const results = await index.search({ query: "recover" });

    expect(results).toHaveLength(1);
    expect(results[0]?.id).toBe("msg-1");
  });

  it("tracks the backfilled marker independently of the index file", async () => {
    const { index } = await createIndex();

    await expect(index.isBackfilled("agent-a", "/workspace/project")).resolves.toBe(false);
    // A live append creates the index file but must NOT count as backfilled.
    await index.append({
      agentId: "agent-a",
      cwd: "/workspace/project",
      text: "First message",
      timestamp: 1000,
    });
    await expect(index.isBackfilled("agent-a", "/workspace/project")).resolves.toBe(false);

    await index.markBackfilled("agent-a", "/workspace/project");
    await expect(index.isBackfilled("agent-a", "/workspace/project")).resolves.toBe(true);
  });

  it("rejects unsafe agent ids in sidecar paths", async () => {
    const { index } = await createIndex();

    await expect(
      index.append({ agentId: "../escape", cwd: "/workspace/project", text: "x" }),
    ).rejects.toThrow(/Unsafe agentId/);
    await expect(index.isBackfilled("a/b", "/workspace/project")).rejects.toThrow(/Unsafe agentId/);
  });

  it("does not duplicate entries when two backfills race the same agent", async () => {
    const { index, baseDir } = await createIndex();

    const messages = [
      {
        agentId: "agent-a",
        cwd: "/workspace/project",
        text: "Concurrent historical prompt",
        messageId: "msg-1",
        timestamp: 1000,
      },
    ];

    await Promise.all([
      index.backfill({ agentId: "agent-a", cwd: "/workspace/project", messages }),
      index.backfill({ agentId: "agent-a", cwd: "/workspace/project", messages }),
    ]);

    // The lock must serialize the two backfills so only one line is written —
    // this proves the fix, not just the search-layer de-dupe.
    const raw = await readFile(
      path.join(baseDir, "workspace-project", "agent-a.messages.jsonl"),
      "utf8",
    );
    const lines = raw.split("\n").filter((line) => line.trim().length > 0);
    expect(lines).toHaveLength(1);

    const results = await index.search({ query: "concurrent", agentIds: ["agent-a"] });
    expect(results).toHaveLength(1);
  });

  it("removes an agent message index", async () => {
    const { index } = await createIndex();

    await index.append({
      agentId: "agent-a",
      cwd: "/workspace/project",
      text: "Remove this archived session entry",
      timestamp: 1000,
    });
    await index.remove("agent-a", "/workspace/project");

    await expect(index.search({ query: "remove" })).resolves.toEqual([]);
  });

  it("backfills missing timeline messages without duplicating existing entries", async () => {
    const { index } = await createIndex();

    await index.append({
      agentId: "agent-a",
      cwd: "/workspace/project",
      text: "Existing archived message",
      messageId: "msg-1",
      timestamp: 1000,
    });

    await index.backfill({
      agentId: "agent-a",
      cwd: "/workspace/project",
      messages: [
        {
          agentId: "agent-a",
          cwd: "/workspace/project",
          text: "Existing archived message",
          messageId: "msg-1",
          timestamp: 1000,
        },
        {
          agentId: "agent-a",
          cwd: "/workspace/project",
          text: "Backfilled historical prompt",
          messageId: "msg-2",
          timestamp: 2000,
        },
      ],
    });

    const results = await index.search({ query: "message", agentIds: ["agent-a"] });

    expect(results).toEqual([
      {
        id: "msg-1",
        agentId: "agent-a",
        cwd: "/workspace/project",
        t: 1000,
        preview: "Existing archived message",
      },
    ]);
    await expect(index.search({ query: "historical", agentIds: ["agent-a"] })).resolves.toEqual([
      {
        id: "msg-2",
        agentId: "agent-a",
        cwd: "/workspace/project",
        t: 2000,
        preview: "Backfilled historical prompt",
      },
    ]);
  });
});
