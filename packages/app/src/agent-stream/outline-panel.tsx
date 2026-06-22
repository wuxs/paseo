import React, { useCallback } from "react";
import { Pressable, ScrollView, Text, View, type PressableStateCallbackType } from "react-native";
import { StyleSheet, withUnistyles } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  CheckSquare,
  FileStack,
  ListTree,
  MessageSquare,
  Wrench,
} from "lucide-react-native";
import type { Theme } from "@/styles/theme";
import type { AgentStreamOutlineEntry, AgentStreamOutlineKind } from "./outline";

interface AgentStreamOutlinePanelProps {
  entries: AgentStreamOutlineEntry[];
  onSelectEntry?: (entry: AgentStreamOutlineEntry) => void;
}

interface OutlineIconProps {
  kind: AgentStreamOutlineKind;
}

const ThemedAlertCircle = withUnistyles(AlertCircle);
const ThemedCheckSquare = withUnistyles(CheckSquare);
const ThemedFileStack = withUnistyles(FileStack);
const ThemedListTree = withUnistyles(ListTree);
const ThemedMessageSquare = withUnistyles(MessageSquare);
const ThemedWrench = withUnistyles(Wrench);

const iconColorMapping = (theme: Theme) => ({
  color: theme.colors.foregroundMuted,
});

function getIconForKind(kind: AgentStreamOutlineKind): typeof ThemedMessageSquare {
  const icons: Record<AgentStreamOutlineKind, typeof ThemedMessageSquare> = {
    user_prompt: ThemedMessageSquare,
    plan: ThemedListTree,
    todo: ThemedCheckSquare,
    tool: ThemedWrench,
    activity: ThemedAlertCircle,
    compaction: ThemedFileStack,
  };
  return icons[kind];
}

function OutlineIcon({ kind }: OutlineIconProps) {
  const Icon = getIconForKind(kind);
  return <Icon size={15} uniProps={iconColorMapping} />;
}

function formatSubtitle(
  t: ReturnType<typeof useTranslation>["t"],
  entry: AgentStreamOutlineEntry,
): string {
  if (!entry.subtitleKey) {
    return t(`agentStream.outline.kinds.${entry.kind}`);
  }
  if (entry.subtitleKey === "todo" && typeof entry.subtitleCount === "number") {
    return t("agentStream.outline.subtitles.todo", { count: entry.subtitleCount });
  }
  return t(`agentStream.outline.subtitles.${entry.subtitleKey}`);
}

function rowPressableStyle({
  pressed,
  hovered = false,
}: PressableStateCallbackType & { hovered?: boolean }) {
  return [
    outlineStyles.row,
    hovered ? outlineStyles.rowHovered : null,
    pressed ? outlineStyles.rowPressed : null,
  ];
}

interface OutlineRowProps {
  entry: AgentStreamOutlineEntry;
  onSelectEntry?: (entry: AgentStreamOutlineEntry) => void;
}

function OutlineRow({ entry, onSelectEntry }: OutlineRowProps) {
  const { t } = useTranslation();
  const subtitle = formatSubtitle(t, entry);
  const handlePress = useCallback(() => onSelectEntry?.(entry), [entry, onSelectEntry]);
  const content = (
    <>
      <View style={outlineStyles.rowIcon}>
        <OutlineIcon kind={entry.kind} />
      </View>
      <View style={outlineStyles.rowText}>
        <Text style={outlineStyles.rowTitle} numberOfLines={2}>
          {entry.title}
        </Text>
        <Text style={outlineStyles.rowSubtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
    </>
  );

  if (!onSelectEntry) {
    return (
      <View style={outlineStyles.row} testID={`agent-stream-outline-row-${entry.id}`}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      style={rowPressableStyle}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={t("agentStream.outline.jumpTo", { title: entry.title })}
      testID={`agent-stream-outline-row-${entry.id}`}
    >
      {content}
    </Pressable>
  );
}

export function AgentStreamOutlinePanel({ entries, onSelectEntry }: AgentStreamOutlinePanelProps) {
  const { t } = useTranslation();

  return (
    <View style={outlineStyles.container} testID="agent-stream-outline-panel">
      <View style={outlineStyles.header}>
        <Text style={outlineStyles.title}>{t("agentStream.outline.title")}</Text>
        <Text style={outlineStyles.count}>
          {t("agentStream.outline.count", { count: entries.length })}
        </Text>
      </View>
      {entries.length === 0 ? (
        <View style={outlineStyles.emptyState}>
          <Text style={outlineStyles.emptyText}>{t("agentStream.outline.empty")}</Text>
        </View>
      ) : (
        <ScrollView style={outlineStyles.list} contentContainerStyle={outlineStyles.listContent}>
          {entries.map((entry) => (
            <OutlineRow key={entry.id} entry={entry} onSelectEntry={onSelectEntry} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const outlineStyles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.surface0,
  },
  header: {
    minHeight: 52,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    borderBottomWidth: theme.borderWidth[1],
    borderBottomColor: theme.colors.border,
    justifyContent: "center",
    gap: 2,
  },
  title: {
    color: theme.colors.foreground,
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.medium,
  },
  count: {
    color: theme.colors.foregroundMuted,
    fontSize: theme.fontSize.xs,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingVertical: theme.spacing[1],
  },
  row: {
    minHeight: 58,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    flexDirection: "row",
    alignItems: "flex-start",
    gap: theme.spacing[2],
  },
  rowHovered: {
    backgroundColor: theme.colors.surface1,
  },
  rowPressed: {
    backgroundColor: theme.colors.surface2,
  },
  rowIcon: {
    width: 24,
    height: 24,
    borderRadius: theme.borderRadius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  rowText: {
    minWidth: 0,
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    color: theme.colors.foreground,
    fontSize: theme.fontSize.sm,
    lineHeight: 19,
  },
  rowSubtitle: {
    color: theme.colors.foregroundMuted,
    fontSize: theme.fontSize.xs,
    lineHeight: 16,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing[6],
  },
  emptyText: {
    color: theme.colors.foregroundMuted,
    fontSize: theme.fontSize.sm,
    textAlign: "center",
  },
}));
