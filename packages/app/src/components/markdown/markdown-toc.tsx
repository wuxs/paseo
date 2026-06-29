import { useCallback, useMemo, useState } from "react";
import { Pressable, Text, View, type PressableStateCallbackType } from "react-native";
import { StyleSheet, withUnistyles } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import { ChevronRight } from "lucide-react-native";
import type { Theme } from "@/styles/theme";
import type { MarkdownHeading } from "./headings";

const ThemedChevronRight = withUnistyles(ChevronRight);
const INDENT_STEP = 12;

const chevronColorMapping = (theme: Theme) => ({
  color: theme.colors.foregroundMuted,
});

interface MarkdownTocProps {
  headings: MarkdownHeading[];
  onSelectHeading?: (heading: MarkdownHeading) => void;
}

interface TocRowProps {
  heading: MarkdownHeading;
  depth: number;
  onSelectHeading?: (heading: MarkdownHeading) => void;
}

function TocRow({ heading, depth, onSelectHeading }: TocRowProps) {
  const itemStyle = useMemo(
    () => [styles.item, { paddingLeft: Math.max(0, depth) * INDENT_STEP }],
    [depth],
  );
  const handlePress = useCallback(() => onSelectHeading?.(heading), [heading, onSelectHeading]);

  return (
    <Pressable
      key={`${heading.slug}-${heading.text}`}
      style={rowStyle}
      disabled={!onSelectHeading}
      onPress={handlePress}
    >
      <Text style={itemStyle} numberOfLines={1}>
        {heading.text}
      </Text>
    </Pressable>
  );
}

function rowStyle({ pressed }: PressableStateCallbackType) {
  return [styles.row, pressed ? styles.rowPressed : null];
}

export function MarkdownToc({ headings, onSelectHeading }: MarkdownTocProps) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const toggle = useCallback(() => setCollapsed((value) => !value), []);

  // Indent relative to the shallowest heading so nested lists line up regardless
  // of whether the doc starts at h1 or h2.
  const minLevel = useMemo(
    () => headings.reduce((min, heading) => Math.min(min, heading.level), 6),
    [headings],
  );

  return (
    <View style={styles.container} testID="markdown-toc">
      <Pressable
        style={styles.header}
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={t("panels.file.outlineToggle")}
      >
        <ThemedChevronRight
          size={14}
          style={collapsed ? undefined : styles.chevronExpanded}
          uniProps={chevronColorMapping}
        />
        <Text style={styles.title}>{t("panels.file.outline")}</Text>
      </Pressable>
      {collapsed ? null : (
        <View style={styles.list}>
          {headings.map((heading) => (
            <TocRow
              key={`${heading.slug}-${heading.text}`}
              heading={heading}
              depth={heading.level - minLevel}
              onSelectHeading={onSelectHeading}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: {
    borderBottomWidth: theme.borderWidth[1],
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.surface0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing[1],
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
  },
  title: {
    color: theme.colors.foregroundMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: theme.fontWeight.medium,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  chevronExpanded: {
    transform: [{ rotate: "90deg" }],
  },
  list: {
    paddingBottom: theme.spacing[1],
  },
  row: {
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[1],
  },
  rowPressed: {
    backgroundColor: theme.colors.surface1,
  },
  item: {
    color: theme.colors.foreground,
    fontSize: theme.fontSize.sm,
  },
}));
