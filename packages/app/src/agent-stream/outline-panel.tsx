import React, { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View, type PressableStateCallbackType } from "react-native";
import { StyleSheet, withUnistyles } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  CheckSquare,
  ChevronsUpDown,
  FileStack,
  ListTree,
  MessageSquare,
  Wrench,
  X,
} from "lucide-react-native";
import { useIsCompactFormFactor } from "@/constants/layout";
import type { Theme } from "@/styles/theme";
import type { AgentStreamOutlineEntry, AgentStreamOutlineKind } from "./outline";

interface AgentStreamOutlinePanelProps {
  entries: AgentStreamOutlineEntry[];
  onSelectEntry: (entry: AgentStreamOutlineEntry) => void;
}

interface OutlineIconProps {
  kind: AgentStreamOutlineKind;
}

const ThemedAlertCircle = withUnistyles(AlertCircle);
const ThemedCheckSquare = withUnistyles(CheckSquare);
const ThemedChevronsUpDown = withUnistyles(ChevronsUpDown);
const ThemedFileStack = withUnistyles(FileStack);
const ThemedListTree = withUnistyles(ListTree);
const ThemedMessageSquare = withUnistyles(MessageSquare);
const ThemedWrench = withUnistyles(Wrench);
const ThemedX = withUnistyles(X);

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

function togglePressableStyle({
  pressed,
  hovered = false,
}: PressableStateCallbackType & { hovered?: boolean }) {
  return [
    outlineStyles.toggleButton,
    hovered ? outlineStyles.toggleButtonHovered : null,
    pressed ? outlineStyles.toggleButtonPressed : null,
  ];
}

function closePressableStyle({
  pressed,
  hovered = false,
}: PressableStateCallbackType & { hovered?: boolean }) {
  return [
    outlineStyles.closeButton,
    hovered ? outlineStyles.closeButtonHovered : null,
    pressed ? outlineStyles.closeButtonPressed : null,
  ];
}

interface OutlineRowProps {
  entry: AgentStreamOutlineEntry;
  onSelectEntry: (entry: AgentStreamOutlineEntry) => void;
}

function OutlineRow({ entry, onSelectEntry }: OutlineRowProps) {
  const { t } = useTranslation();
  const handlePress = useCallback(() => onSelectEntry(entry), [entry, onSelectEntry]);
  const subtitle = formatSubtitle(t, entry);
  return (
    <Pressable
      style={rowPressableStyle}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={t("agentStream.outline.jumpTo", { title: entry.title })}
      testID={`agent-stream-outline-row-${entry.id}`}
    >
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
    </Pressable>
  );
}

export function AgentStreamOutlinePanel({ entries, onSelectEntry }: AgentStreamOutlinePanelProps) {
  const { t } = useTranslation();
  const isCompact = useIsCompactFormFactor();
  const [isOpen, setIsOpen] = useState(false);

  const panelStyle = useMemo(
    () => [outlineStyles.panel, isCompact ? outlineStyles.panelCompact : outlineStyles.panelWide],
    [isCompact],
  );
  const toggleLabel = t("agentStream.outline.toggle");
  const handleTogglePress = useCallback(() => setIsOpen((value) => !value), []);
  const handleClosePress = useCallback(() => setIsOpen(false), []);
  const handleSelectEntry = useCallback(
    (entry: AgentStreamOutlineEntry) => {
      onSelectEntry(entry);
      setIsOpen(false);
    },
    [onSelectEntry],
  );

  if (entries.length === 0) {
    return null;
  }

  return (
    <View style={outlineStyles.host} pointerEvents="box-none">
      <Pressable
        style={togglePressableStyle}
        onPress={handleTogglePress}
        accessibilityRole="button"
        accessibilityLabel={toggleLabel}
        testID="agent-stream-outline-toggle"
      >
        <ThemedChevronsUpDown size={16} uniProps={iconColorMapping} />
        <Text style={outlineStyles.toggleText}>{toggleLabel}</Text>
        <Text style={outlineStyles.toggleCount}>{entries.length}</Text>
      </Pressable>

      {isOpen ? (
        <View style={panelStyle} testID="agent-stream-outline-panel">
          <View style={outlineStyles.header}>
            <View style={outlineStyles.headerTitleGroup}>
              <Text style={outlineStyles.title}>{t("agentStream.outline.title")}</Text>
              <Text style={outlineStyles.count}>
                {t("agentStream.outline.count", { count: entries.length })}
              </Text>
            </View>
            <Pressable
              style={closePressableStyle}
              onPress={handleClosePress}
              accessibilityRole="button"
              accessibilityLabel={t("common.actions.close")}
              testID="agent-stream-outline-close"
            >
              <ThemedX size={16} uniProps={iconColorMapping} />
            </Pressable>
          </View>
          <ScrollView style={outlineStyles.list} contentContainerStyle={outlineStyles.listContent}>
            {entries.map((entry) => (
              <OutlineRow key={entry.id} entry={entry} onSelectEntry={handleSelectEntry} />
            ))}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const outlineStyles = StyleSheet.create((theme) => ({
  host: {
    position: "absolute",
    top: theme.spacing[3],
    right: theme.spacing[3],
    alignItems: "flex-end",
    gap: theme.spacing[2],
    pointerEvents: "box-none",
  },
  toggleButton: {
    minHeight: 36,
    borderRadius: theme.borderRadius.md,
    borderWidth: theme.borderWidth[1],
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface1,
    paddingHorizontal: theme.spacing[2],
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing[2],
    ...theme.shadow.sm,
  },
  toggleButtonHovered: {
    backgroundColor: theme.colors.surface2,
  },
  toggleButtonPressed: {
    opacity: 0.88,
  },
  toggleText: {
    color: theme.colors.foreground,
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.medium,
  },
  toggleCount: {
    minWidth: 20,
    textAlign: "center",
    color: theme.colors.foregroundMuted,
    fontSize: theme.fontSize.xs,
  },
  panel: {
    borderRadius: theme.borderRadius.lg,
    borderWidth: theme.borderWidth[1],
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface0,
    overflow: "hidden",
    ...theme.shadow.md,
  },
  panelWide: {
    width: 340,
    maxHeight: 440,
  },
  panelCompact: {
    width: 320,
    maxWidth: "92%",
    maxHeight: 360,
  },
  header: {
    minHeight: 48,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderBottomWidth: theme.borderWidth[1],
    borderBottomColor: theme.colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing[3],
  },
  headerTitleGroup: {
    minWidth: 0,
    flex: 1,
    gap: 2,
  },
  title: {
    color: theme.colors.foreground,
    fontSize: theme.fontSize.sm,
    fontWeight: theme.fontWeight.semibold,
  },
  count: {
    color: theme.colors.foregroundMuted,
    fontSize: theme.fontSize.xs,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: theme.borderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  closeButtonHovered: {
    backgroundColor: theme.colors.surface1,
  },
  closeButtonPressed: {
    opacity: 0.82,
  },
  list: {
    maxHeight: 360,
  },
  listContent: {
    paddingVertical: theme.spacing[1],
  },
  row: {
    minHeight: 58,
    paddingHorizontal: theme.spacing[3],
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
}));
