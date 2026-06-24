import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, type PressableStateCallbackType, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { Inbox } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import { AdaptiveModalSheet, type SheetHeader } from "@/components/adaptive-modal-sheet";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { SearchInput } from "@/components/ui/combobox";
import { getProviderIcon } from "@/components/provider-icons";
import { useHostRuntimeClient, useHostRuntimeIsConnected } from "@/runtime/host-runtime";
import { agentHistoryQueryKey } from "@/hooks/agent-history-query-key";
import type { AggregatedAgent } from "@/hooks/use-aggregated-agents";
import { useAgentHistory } from "@/hooks/use-agent-history";
import { useAgentMessageSearch } from "@/hooks/use-agent-message-search";
import { formatTimeAgo } from "@/utils/time";
import { selectArchivedAgentsForCwd } from "./archived-sessions";

const ARCHIVED_SHEET_SNAP_POINTS = ["70%", "92%"];
const DISABLED_ACCESSIBILITY_STATE = { disabled: true };

interface ArchivedSessionsSheetProps {
  visible: boolean;
  serverId: string;
  cwd: string | null;
  onClose: () => void;
  onUnarchivedAgent?: (agentId: string) => void;
}

function getRowTitle(agent: AggregatedAgent, fallbackTitle: string): string {
  const title = agent.title?.trim();
  if (title) {
    return title;
  }
  return fallbackTitle;
}

interface ArchivedSessionRowProps {
  agent: AggregatedAgent;
  matchPreview?: string | null;
  disabled: boolean;
  pending: boolean;
  onPress: (agent: AggregatedAgent) => void;
}

function ArchivedSessionRow({
  agent,
  matchPreview,
  disabled,
  pending,
  onPress,
}: ArchivedSessionRowProps) {
  const { theme } = useUnistyles();
  const { t } = useTranslation();
  const ProviderIcon = getProviderIcon(agent.provider);
  const title = getRowTitle(agent, t("agentPanel.archivedSessions.untitled"));
  const lastActivity = formatTimeAgo(agent.lastActivityAt);
  const accessibilityState = useMemo(
    () => (disabled ? DISABLED_ACCESSIBILITY_STATE : undefined),
    [disabled],
  );
  const handlePress = useCallback(() => {
    onPress(agent);
  }, [agent, onPress]);
  const pressableStyle = useCallback(
    ({ pressed, hovered = false }: PressableStateCallbackType & { hovered?: boolean }) => [
      styles.row,
      Boolean(hovered) && styles.rowHovered,
      pressed && styles.rowPressed,
    ],
    [],
  );

  return (
    <Pressable
      disabled={disabled}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityState={accessibilityState}
      style={pressableStyle}
      testID={`archived-session-${agent.id}`}
    >
      <View style={styles.rowIconWrap}>
        <ProviderIcon size={theme.iconSize.md} color={theme.colors.foregroundMuted} />
      </View>
      <View style={styles.rowContent}>
        <View style={styles.rowHeader}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.rowMeta}>
            {pending ? t("agentPanel.archivedSessions.restoring") : lastActivity}
          </Text>
        </View>
        {agent.cwd ? (
          <Text style={styles.rowCwd} numberOfLines={1}>
            {agent.cwd}
          </Text>
        ) : null}
        {matchPreview ? (
          <Text style={styles.rowPreview} numberOfLines={2}>
            {matchPreview}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

function ArchivedSessionsEmptyState({ label, testID }: { label: string; testID: string }) {
  const { theme } = useUnistyles();
  return (
    <View style={styles.emptyState} testID={testID}>
      <View style={styles.emptyStateIcon}>
        <Inbox size={theme.iconSize.lg} color={theme.colors.foregroundMuted} strokeWidth={1.5} />
      </View>
      <Text style={styles.emptyStateTitle}>{label}</Text>
    </View>
  );
}

function ArchivedSessionsStatusRows({
  isClientReady,
  showLoadingRow,
  showRevalidatingHint,
  hasRestoreError,
  searchError,
  showSearchLoading,
}: {
  isClientReady: boolean;
  showLoadingRow: boolean;
  showRevalidatingHint: boolean;
  hasRestoreError: boolean;
  searchError: string | null;
  showSearchLoading: boolean;
}) {
  const { theme } = useUnistyles();
  const { t } = useTranslation();
  return (
    <>
      {!isClientReady ? (
        <Text style={styles.statusText}>{t("agentPanel.archivedSessions.connectHost")}</Text>
      ) : null}
      {showLoadingRow ? (
        <View style={styles.statusRow}>
          <LoadingSpinner color={theme.colors.foregroundMuted} />
          <Text style={styles.statusText}>{t("agentPanel.archivedSessions.loading")}</Text>
        </View>
      ) : null}
      {showRevalidatingHint ? (
        <Text style={styles.statusText}>{t("agentPanel.archivedSessions.refreshing")}</Text>
      ) : null}
      {hasRestoreError ? (
        <Text style={styles.statusText}>{t("agentPanel.archivedSessions.restoreFailed")}</Text>
      ) : null}
      {searchError ? <Text style={styles.statusText}>{searchError}</Text> : null}
      {showSearchLoading ? (
        <View style={styles.statusRow}>
          <LoadingSpinner color={theme.colors.foregroundMuted} />
          <Text style={styles.statusText}>{t("agentPanel.archivedSessions.searching")}</Text>
        </View>
      ) : null}
    </>
  );
}

function ArchivedSessionRows({
  agents,
  pendingAgentId,
  onRestore,
}: {
  agents: AggregatedAgent[];
  pendingAgentId: string | null;
  onRestore: (agent: AggregatedAgent) => void;
}) {
  return (
    <View style={styles.list}>
      {agents.map((agent) => (
        <ArchivedSessionRow
          key={agent.id}
          agent={agent}
          disabled={pendingAgentId != null}
          pending={pendingAgentId === agent.id}
          onPress={onRestore}
        />
      ))}
    </View>
  );
}

function ArchivedSearchRows({
  rows,
  pendingAgentId,
  onRestore,
}: {
  rows: Array<{ agent: AggregatedAgent; preview: string }>;
  pendingAgentId: string | null;
  onRestore: (agent: AggregatedAgent) => void;
}) {
  return (
    <View style={styles.list}>
      {rows.map(({ agent, preview }) => (
        <ArchivedSessionRow
          key={agent.id}
          agent={agent}
          matchPreview={preview}
          disabled={pendingAgentId != null}
          pending={pendingAgentId === agent.id}
          onPress={onRestore}
        />
      ))}
    </View>
  );
}

export function ArchivedSessionsSheet({
  visible,
  serverId,
  cwd,
  onClose,
  onUnarchivedAgent,
}: ArchivedSessionsSheetProps) {
  const { t } = useTranslation();
  const client = useHostRuntimeClient(serverId);
  const isConnected = useHostRuntimeIsConnected(serverId);
  const queryClient = useQueryClient();
  const { agents, isInitialLoad, isRevalidating } = useAgentHistory({
    serverId,
    enabled: visible,
  });

  const archivedAgents = useMemo(() => selectArchivedAgentsForCwd(agents, cwd), [agents, cwd]);
  const archivedAgentIds = useMemo(() => archivedAgents.map((agent) => agent.id), [archivedAgents]);
  const archivedAgentById = useMemo(
    () => new Map(archivedAgents.map((agent) => [agent.id, agent] as const)),
    [archivedAgents],
  );

  const [pendingAgentId, setPendingAgentId] = useState<string | null>(null);
  const [errorAgentId, setErrorAgentId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const trimmedSearchQuery = searchQuery.trim();
  const isSearching = trimmedSearchQuery.length >= 2;
  const search = useAgentMessageSearch({
    serverId,
    query: trimmedSearchQuery,
    agentIds: archivedAgentIds,
    limit: 50,
    enabled: visible && archivedAgentIds.length > 0,
  });
  const searchedAgents = useMemo(() => {
    const result: Array<{ agent: AggregatedAgent; preview: string }> = [];
    const seen = new Set<string>();
    for (const match of search.results) {
      if (seen.has(match.agentId)) {
        continue;
      }
      const agent = archivedAgentById.get(match.agentId);
      if (!agent) {
        continue;
      }
      seen.add(match.agentId);
      result.push({ agent, preview: match.preview });
    }
    return result;
  }, [archivedAgentById, search.results]);

  // Clear transient row state when the sheet hides so a stale "Could not restore"
  // banner doesn't greet the user on the next open.
  useEffect(() => {
    if (!visible) {
      setPendingAgentId(null);
      setErrorAgentId(null);
      setSearchQuery("");
    }
  }, [visible]);

  const handleRestore = useCallback(
    async (agent: AggregatedAgent) => {
      if (!client || !isConnected || pendingAgentId) {
        return;
      }
      setPendingAgentId(agent.id);
      setErrorAgentId(null);
      try {
        await client.refreshAgent(agent.id);
      } catch (error) {
        console.error("[ArchivedSessionsSheet] Failed to restore agent:", error);
        setErrorAgentId(agent.id);
        setPendingAgentId(null);
        return;
      }
      // Restore succeeded server-side. The follow-up tab-open is best-effort —
      // if it throws (e.g. workspace gone), log it but don't surface a restore
      // error since the agent itself is already unarchived.
      void queryClient.invalidateQueries({ queryKey: agentHistoryQueryKey(serverId) });
      try {
        onUnarchivedAgent?.(agent.id);
      } catch (error) {
        console.error("[ArchivedSessionsSheet] Failed to open restored agent:", error);
      }
      onClose();
      setPendingAgentId(null);
    },
    [client, isConnected, onClose, onUnarchivedAgent, pendingAgentId, queryClient, serverId],
  );

  const header = useMemo<SheetHeader>(
    () => ({ title: t("agentPanel.archivedSessions.title") }),
    [t],
  );

  const isEmpty = !isInitialLoad && archivedAgents.length === 0;
  const isSearchEmpty = isSearching && !search.isLoading && searchedAgents.length === 0;
  const isClientReady = Boolean(client && isConnected);
  const showLoadingRow = visible && isInitialLoad && isClientReady;
  const showRevalidatingHint = visible && isRevalidating && !isInitialLoad;
  const showSearchLoading = search.isFetching && isSearching;

  return (
    <AdaptiveModalSheet
      visible={visible}
      onClose={onClose}
      header={header}
      testID="archived-sessions-sheet"
      desktopMaxWidth={560}
      snapPoints={ARCHIVED_SHEET_SNAP_POINTS}
    >
      <ArchivedSessionsStatusRows
        isClientReady={isClientReady}
        showLoadingRow={showLoadingRow}
        showRevalidatingHint={showRevalidatingHint}
        hasRestoreError={errorAgentId !== null}
        searchError={search.error}
        showSearchLoading={showSearchLoading}
      />
      {archivedAgents.length > 0 ? (
        <View style={styles.searchContainer}>
          <SearchInput
            placeholder={t("agentPanel.archivedSessions.searchPlaceholder")}
            onChangeText={setSearchQuery}
            resetKey={visible ? "visible" : "hidden"}
          />
        </View>
      ) : null}
      {!isSearching && archivedAgents.length > 0 ? (
        <ArchivedSessionRows
          agents={archivedAgents}
          pendingAgentId={pendingAgentId}
          onRestore={handleRestore}
        />
      ) : null}
      {isSearching && searchedAgents.length > 0 ? (
        <ArchivedSearchRows
          rows={searchedAgents}
          pendingAgentId={pendingAgentId}
          onRestore={handleRestore}
        />
      ) : null}
      {isSearchEmpty ? (
        <ArchivedSessionsEmptyState
          testID="archived-sessions-search-empty-state"
          label={t("agentPanel.archivedSessions.searchEmpty")}
        />
      ) : null}
      {isEmpty && isClientReady ? (
        <ArchivedSessionsEmptyState
          testID="archived-sessions-empty-state"
          label={t("agentPanel.archivedSessions.empty")}
        />
      ) : null}
    </AdaptiveModalSheet>
  );
}

const styles = StyleSheet.create((theme) => ({
  list: {
    gap: theme.spacing[1],
  },
  searchContainer: {
    marginBottom: theme.spacing[2],
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[2],
    paddingHorizontal: theme.spacing[2],
    marginHorizontal: -theme.spacing[2],
    borderRadius: theme.borderRadius.lg,
  },
  rowHovered: {
    backgroundColor: theme.colors.surface1,
  },
  rowPressed: {
    backgroundColor: theme.colors.surface2,
  },
  rowIconWrap: {
    width: theme.iconSize.md,
    paddingTop: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  rowContent: {
    flex: 1,
    minWidth: 0,
    gap: theme.spacing[1],
  },
  rowHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: theme.spacing[2],
  },
  rowTitle: {
    flex: 1,
    minWidth: 0,
    color: theme.colors.foreground,
    fontSize: theme.fontSize.base,
  },
  rowMeta: {
    color: theme.colors.foregroundMuted,
    fontSize: theme.fontSize.xs,
  },
  rowCwd: {
    color: theme.colors.foregroundMuted,
    fontSize: theme.fontSize.xs,
  },
  rowPreview: {
    color: theme.colors.foreground,
    fontSize: theme.fontSize.sm,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[2],
  },
  statusText: {
    color: theme.colors.foregroundMuted,
    fontSize: theme.fontSize.sm,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[8],
    paddingHorizontal: theme.spacing[4],
  },
  emptyStateIcon: {
    opacity: 0.6,
    marginBottom: theme.spacing[1],
  },
  emptyStateTitle: {
    color: theme.colors.foreground,
    fontSize: theme.fontSize.base,
    textAlign: "center",
  },
}));
