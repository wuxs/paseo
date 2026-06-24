import type {
  AgentSearchUserMessagesResult,
  DaemonClient,
} from "@getpaseo/client/internal/daemon-client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useHostRuntimeClient, useHostRuntimeIsConnected } from "@/runtime/host-runtime";
import { useSessionStore } from "@/stores/session-store";

const USER_MESSAGE_SEARCH_STALE_TIME_MS = 30_000;
const USER_MESSAGE_SEARCH_DEBOUNCE_MS = 300;

export type AgentMessageSearchClient = Pick<DaemonClient, "searchUserMessages">;

export interface AgentMessageSearchResult {
  results: AgentSearchUserMessagesResult[];
  isLoading: boolean;
  isFetching: boolean;
  error: string | null;
  isSupported: boolean;
}

export function useAgentMessageSearch(options: {
  serverId?: string | null;
  query: string;
  limit?: number;
  agentIds?: readonly string[];
  enabled?: boolean;
}): AgentMessageSearchResult {
  const { t } = useTranslation();
  const serverId = useMemo(() => normalizeNonEmpty(options.serverId), [options.serverId]);
  const query = useDebouncedValue(options.query.trim(), USER_MESSAGE_SEARCH_DEBOUNCE_MS);
  const agentIds = useMemo(
    () => [...(options.agentIds ?? [])].filter((value) => value.trim().length > 0).sort(),
    [options.agentIds],
  );
  const client = useHostRuntimeClient(serverId ?? "");
  const isConnected = useHostRuntimeIsConnected(serverId ?? "");
  const isSupported = useSessionStore((state) =>
    serverId ? state.sessions[serverId]?.serverInfo?.features?.userMessageSearch === true : false,
  );
  const enabled = Boolean(
    (options.enabled ?? true) &&
    isSupported &&
    serverId &&
    client &&
    isConnected &&
    query.length >= 2,
  );

  const searchQuery = useQuery({
    queryKey: ["agent-message-search", serverId, query, options.limit ?? null, agentIds],
    enabled,
    staleTime: USER_MESSAGE_SEARCH_STALE_TIME_MS,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      if (!client) {
        throw new Error(t("workspace.terminal.hostDisconnected"));
      }
      const payload = await client.searchUserMessages({
        query,
        limit: options.limit,
        agentIds,
      });
      if (payload.error) {
        throw new Error(payload.error);
      }
      return payload.results;
    },
  });
  const error = useMemo(() => {
    if (!isSupported && query.length >= 2) {
      return t("agentPanel.archivedSessions.searchUpdateHost");
    }
    if (searchQuery.error instanceof Error) {
      return searchQuery.error.message;
    }
    return null;
  }, [isSupported, query.length, searchQuery.error, t]);

  return {
    results: searchQuery.data ?? [],
    isLoading: searchQuery.isLoading,
    isFetching: searchQuery.isFetching,
    error,
    isSupported,
  };
}

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [delayMs, value]);

  return debounced;
}

function normalizeNonEmpty(value: string | null | undefined): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}
