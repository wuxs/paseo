import { describe, expect, it } from "vitest";
import type { StreamItem } from "@/types/stream";
import { buildAgentStreamOutline } from "./outline";

const timestamp = new Date("2026-06-22T10:00:00.000Z");

function userMessage(id: string, text: string): StreamItem {
  return {
    kind: "user_message",
    id,
    text,
    timestamp,
  };
}

describe("buildAgentStreamOutline", () => {
  it("uses the first meaningful user prompt line as the title", () => {
    const outline = buildAgentStreamOutline([
      userMessage("user-1", "\n\n  Build a session outline\nwith the rest below"),
    ]);

    expect(outline).toEqual([
      {
        id: "user_prompt:user-1",
        itemId: "user-1",
        kind: "user_prompt",
        title: "Build a session outline",
        content: "\n\n  Build a session outline\nwith the rest below",
        subtitleKey: "userPrompt",
        timestamp,
      },
    ]);
  });

  it("carries the full multi-line user prompt as content for expand/copy", () => {
    const outline = buildAgentStreamOutline([
      userMessage("user-1", "First line\nsecond line\nthird line"),
    ]);

    expect(outline[0]?.title).toBe("First line");
    expect(outline[0]?.content).toBe("First line\nsecond line\nthird line");
  });

  it("extracts plan titles from agent plan tool calls", () => {
    const outline = buildAgentStreamOutline([
      {
        kind: "tool_call",
        id: "plan-1",
        timestamp,
        payload: {
          source: "agent",
          data: {
            provider: "codex",
            callId: "call-1",
            name: "update_plan",
            status: "completed",
            error: null,
            detail: {
              type: "plan",
              text: "## Implementation plan\n\n- Add model",
            },
          },
        },
      },
    ]);

    expect(outline).toEqual([
      {
        id: "plan:plan-1",
        itemId: "plan-1",
        kind: "plan",
        title: "Implementation plan",
        content: "## Implementation plan\n\n- Add model",
        subtitleKey: "plan",
        timestamp,
      },
    ]);
  });

  it("includes todo lists, failed tools, error activity, and completed compaction", () => {
    const outline = buildAgentStreamOutline([
      {
        kind: "todo_list",
        id: "todo-1",
        timestamp,
        provider: "claude",
        items: [
          { text: "Write targeted tests", completed: false },
          { text: "Run typecheck", completed: false },
        ],
      },
      {
        kind: "tool_call",
        id: "tool-1",
        timestamp,
        payload: {
          source: "orchestrator",
          data: {
            toolCallId: "tool-call-1",
            toolName: "read_file",
            arguments: { path: "missing.md" },
            status: "failed",
            error: "missing",
          },
        },
      },
      {
        kind: "activity_log",
        id: "activity-1",
        timestamp,
        activityType: "error",
        message: "Connection failed",
      },
      {
        kind: "compaction",
        id: "compaction-1",
        timestamp,
        status: "completed",
        trigger: "auto",
      },
    ]);

    expect(outline.map((entry) => [entry.kind, entry.title, entry.subtitleKey])).toEqual([
      ["todo", "Write targeted tests", "todo"],
      ["tool", "read_file", "toolFailed"],
      ["activity", "Connection failed", "activityError"],
      ["compaction", "Compacted context", "compaction"],
    ]);
    expect(outline[0]?.subtitleCount).toBe(2);
  });

  it("skips low-signal stream items", () => {
    const outline = buildAgentStreamOutline([
      {
        kind: "assistant_message",
        id: "assistant-1",
        text: "Done",
        timestamp,
      },
      {
        kind: "tool_call",
        id: "tool-1",
        timestamp,
        payload: {
          source: "agent",
          data: {
            provider: "claude",
            callId: "call-1",
            name: "Read",
            status: "completed",
            error: null,
            detail: { type: "read", filePath: "README.md" },
          },
        },
      },
      {
        kind: "activity_log",
        id: "activity-1",
        timestamp,
        activityType: "info",
        message: "Started",
      },
    ]);

    expect(outline).toEqual([]);
  });
});
