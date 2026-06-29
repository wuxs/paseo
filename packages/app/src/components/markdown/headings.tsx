import type { ReactNode } from "react";
import { View } from "react-native";
import type { RenderRules } from "react-native-markdown-display";
import type { MarkdownStyles } from "@/components/markdown/renderer";

export interface MarkdownHeading {
  level: number;
  text: string;
  slug: string;
}

const ATX_HEADING_RE = /^(#{1,6})\s+(.*?)(?:\s+#+\s*)?$/;
const FENCE_RE = /^(\s*)(`{3,}|~{3,})/;

type HeadingRuleKey = `heading${1 | 2 | 3 | 4 | 5 | 6}`;
type HeadingRules = Record<HeadingRuleKey, RenderRules[string]>;

/**
 * GitHub-style anchor: lowercase, drop most punctuation, join words with `-`.
 * Pure function of text so the parser and the renderer's heading rule produce
 * the same id for the same heading. Duplicate headings collapse to the same id
 * (scroll lands on the first match) — acceptable for a doc TOC.
 */
export function slugifyHeading(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
  return slug || "heading";
}

/**
 * Parse ATX (`# Heading`) and setext (`Heading\n===`) headings from markdown,
 * skipping inside fenced code blocks. Best-effort lightweight parser used only
 * to render a preview outline — it does not need to handle every edge case.
 */
export function parseMarkdownHeadings(markdown: string): MarkdownHeading[] {
  const lines = markdown.split(/\r?\n/);
  const headings: MarkdownHeading[] = [];
  let inFence = false;
  let fenceMarker = "";
  let fenceLength = 0;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];

    const fenceMatch = FENCE_RE.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[2][0];
      const length = fenceMatch[2].length;
      if (!inFence) {
        inFence = true;
        fenceMarker = marker;
        fenceLength = length;
      } else if (marker === fenceMarker && length >= fenceLength) {
        // CommonMark: a fence only closes a block opened by the same char with
        // a length at least equal to the opener's.
        inFence = false;
        fenceMarker = "";
        fenceLength = 0;
      }
      continue;
    }
    if (inFence) {
      continue;
    }

    const atx = ATX_HEADING_RE.exec(line);
    if (atx) {
      const text = stripInlineMarkdown(atx[2].trim());
      if (text) {
        headings.push({ level: atx[1].length, text, slug: slugifyHeading(text) });
      }
      continue;
    }

    const nextLine = lines[index + 1];
    if (nextLine && line.trim().length > 0) {
      const isSetext = /^=+\s*$/.test(nextLine) || /^-+\s*$/.test(nextLine);
      if (isSetext) {
        const text = stripInlineMarkdown(line.trim());
        if (text) {
          const level = nextLine.trim()[0] === "=" ? 1 : 2;
          headings.push({ level, text, slug: slugifyHeading(text) });
          index += 1;
        }
      }
    }
  }

  return headings;
}

function stripInlineMarkdown(text: string): string {
  return text.replace(/[`*_~]/g, "").trim();
}

interface MarkdownAstNode {
  key: string;
  content: string;
  children?: MarkdownAstNode[];
}

/**
 * The library leaves a heading node's `content` empty; the text lives in its
 * child inline tokens. Walk them so the slug matches what the parser produced.
 */
function nodeToText(node: MarkdownAstNode): string {
  if (node.content) {
    return node.content;
  }
  return (node.children ?? []).map((child) => nodeToText(child)).join("");
}

/**
 * Render-rule overrides that tag each heading with a `nativeID` matching
 * {@link slugifyHeading}, so the TOC can scroll to a heading by id (web).
 * Spread these over the shared markdown rules; styling is left to the runtime
 * styles object the renderer passes to each rule.
 */
export function createHeadingAnchorRules(): HeadingRules {
  const make = (level: 1 | 2 | 3 | 4 | 5 | 6) => {
    const styleKey = `heading${level}` as const;
    return (
      node: MarkdownAstNode,
      children: ReactNode[],
      _parent: unknown,
      styles: MarkdownStyles,
    ) => (
      <View key={node.key} nativeID={slugifyHeading(nodeToText(node))} style={styles[styleKey]}>
        {children}
      </View>
    );
  };
  return {
    heading1: make(1),
    heading2: make(2),
    heading3: make(3),
    heading4: make(4),
    heading5: make(5),
    heading6: make(6),
  };
}
