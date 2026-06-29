import type { StreamItem, ToolCallItem } from "@/types/stream";
import { i18n } from "@/i18n/i18next";

export type AgentStreamOutlineKind =
  | "user_prompt"
  | "plan"
  | "todo"
  | "tool"
  | "activity"
  | "compaction";

export interface AgentStreamOutlineEntry {
  id: string;
  itemId: string;
  kind: AgentStreamOutlineKind;
  title: string;
  /** Full untruncated text behind the entry, when available (e.g. the whole user prompt). */
  content?: string;
  subtitleKey?: AgentStreamOutlineSubtitleKey;
  subtitleCount?: number;
  timestamp: Date;
}

export type AgentStreamOutlineSubtitleKey =
  | "userPrompt"
  | "plan"
  | "todo"
  | "toolFailed"
  | "activityError"
  | "compaction";

const TITLE_MAX_LENGTH = 96;

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function stripMarkdownMarker(text: string): string {
  return text
    .replace(/^#{1,6}\s+/, "")
    .replace(/^[-*+]\s+/, "")
    .replace(/^\d+[.)]\s+/, "")
    .replace(/^\[[ xX-]\]\s+/, "")
    .trim();
}

function truncateTitle(text: string): string {
  if (text.length <= TITLE_MAX_LENGTH) {
    return text;
  }
  return `${text.slice(0, TITLE_MAX_LENGTH - 1).trimEnd()}...`;
}

function firstContentLine(text: string): string | null {
  const line = text
    .split(/\r?\n/)
    .map((candidate) => stripMarkdownMarker(normalizeWhitespace(candidate)))
    .find((candidate) => candidate.length > 0);
  return line ? truncateTitle(line) : null;
}

function createEntry(input: {
  item: StreamItem;
  kind: AgentStreamOutlineKind;
  title: string;
  content?: string;
  subtitleKey?: AgentStreamOutlineSubtitleKey;
  subtitleCount?: number;
}): AgentStreamOutlineEntry {
  return {
    id: `${input.kind}:${input.item.id}`,
    itemId: input.item.id,
    kind: input.kind,
    title: input.title,
    content: input.content,
    subtitleKey: input.subtitleKey,
    subtitleCount: input.subtitleCount,
    timestamp: input.item.timestamp,
  };
}

function getToolCallName(item: ToolCallItem): string {
  if (item.payload.source === "agent") {
    return item.payload.data.name;
  }
  return item.payload.data.toolName;
}

function getPlanTitle(item: ToolCallItem): string | null {
  if (item.payload.source !== "agent" || item.payload.data.detail.type !== "plan") {
    return null;
  }
  const detail = item.payload.data.detail;
  return firstContentLine(detail.text);
}

function getPlanContent(item: ToolCallItem): string | undefined {
  if (item.payload.source !== "agent" || item.payload.data.detail.type !== "plan") {
    return undefined;
  }
  return item.payload.data.detail.text;
}

function getFailedToolTitle(item: ToolCallItem): string | null {
  const status = item.payload.data.status;
  if (status !== "failed") {
    return null;
  }
  return getToolCallName(item);
}

function buildOutlineEntry(item: StreamItem): AgentStreamOutlineEntry | null {
  switch (item.kind) {
    case "user_message": {
      const title = firstContentLine(item.text);
      return createEntry({
        item,
        kind: "user_prompt",
        title: title ?? i18n.t("agentStream.outline.fallbacks.userPrompt"),
        content: item.text,
        subtitleKey: "userPrompt",
      });
    }

    case "tool_call": {
      const planTitle = getPlanTitle(item);
      if (planTitle !== null) {
        return createEntry({
          item,
          kind: "plan",
          title: planTitle,
          content: getPlanContent(item),
          subtitleKey: "plan",
        });
      }

      const failedToolTitle = getFailedToolTitle(item);
      if (failedToolTitle !== null) {
        return createEntry({
          item,
          kind: "tool",
          title: failedToolTitle,
          subtitleKey: "toolFailed",
        });
      }
      return null;
    }

    case "todo_list": {
      const firstTodo = item.items.find((todo) => normalizeWhitespace(todo.text));
      return createEntry({
        item,
        kind: "todo",
        title: firstTodo
          ? truncateTitle(normalizeWhitespace(firstTodo.text))
          : i18n.t("agentStream.outline.fallbacks.todo"),
        subtitleKey: "todo",
        subtitleCount: item.items.length,
      });
    }

    case "activity_log":
      if (item.activityType !== "error") {
        return null;
      }
      return createEntry({
        item,
        kind: "activity",
        title: firstContentLine(item.message) ?? i18n.t("agentStream.outline.fallbacks.error"),
        subtitleKey: "activityError",
      });

    case "compaction":
      if (item.status !== "completed") {
        return null;
      }
      return createEntry({
        item,
        kind: "compaction",
        title: i18n.t("agentStream.outline.fallbacks.compaction"),
        subtitleKey: "compaction",
      });

    default:
      return null;
  }
}

export function buildAgentStreamOutline(items: StreamItem[]): AgentStreamOutlineEntry[] {
  return items.flatMap((item) => {
    const entry = buildOutlineEntry(item);
    return entry ? [entry] : [];
  });
}
