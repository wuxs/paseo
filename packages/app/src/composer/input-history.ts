export type ComposerHistoryDirection = "previous" | "next";

export interface ComposerInputHistoryState {
  entries: string[];
  cursor: number | null;
  draftBeforeNavigation: string;
}

export interface ComposerInputHistoryNavigationResult {
  state: ComposerInputHistoryState;
  text: string | null;
}

export function createComposerInputHistoryState(): ComposerInputHistoryState {
  return { entries: [], cursor: null, draftBeforeNavigation: "" };
}

export function recordComposerInputHistory(
  state: ComposerInputHistoryState,
  text: string,
  maxEntries: number,
): ComposerInputHistoryState {
  const entryLimit = Math.floor(maxEntries);
  const trimmed = text.trim();
  if (!trimmed || entryLimit <= 0) {
    if (entryLimit <= 0 && state.entries.length > 0) {
      return createComposerInputHistoryState();
    }
    return state;
  }

  const entries = state.entries.filter((entry) => entry !== trimmed);
  entries.push(trimmed);
  const boundedEntries = entries.slice(-entryLimit);
  return { entries: boundedEntries, cursor: null, draftBeforeNavigation: "" };
}

/**
 * Build a fresh history state from an ordered list of prompt texts (oldest
 * first, newest last). De-dupes and bounds via {@link recordComposerInputHistory},
 * so callers can pass the session's user_message texts directly.
 */
export function buildComposerInputHistory(
  texts: readonly string[],
  maxEntries: number,
): ComposerInputHistoryState {
  let state = createComposerInputHistoryState();
  for (const text of texts) {
    state = recordComposerInputHistory(state, text, maxEntries);
  }
  return state;
}

export function resetComposerInputHistoryNavigation(
  state: ComposerInputHistoryState,
): ComposerInputHistoryState {
  if (state.cursor === null) {
    return state;
  }
  return { ...state, cursor: null, draftBeforeNavigation: "" };
}

export function navigateComposerInputHistory(input: {
  state: ComposerInputHistoryState;
  direction: ComposerHistoryDirection;
  currentText: string;
}): ComposerInputHistoryNavigationResult {
  const { state, direction, currentText } = input;
  if (state.entries.length === 0) {
    return { state, text: null };
  }

  if (direction === "previous") {
    const nextCursor =
      state.cursor === null ? state.entries.length - 1 : Math.max(0, state.cursor - 1);
    return {
      state: {
        entries: state.entries,
        cursor: nextCursor,
        draftBeforeNavigation: state.cursor === null ? currentText : state.draftBeforeNavigation,
      },
      text: state.entries[nextCursor],
    };
  }

  if (state.cursor === null) {
    return { state, text: null };
  }

  const nextCursor = state.cursor + 1;
  if (nextCursor >= state.entries.length) {
    return {
      state: { entries: state.entries, cursor: null, draftBeforeNavigation: "" },
      text: state.draftBeforeNavigation,
    };
  }

  return {
    state: { ...state, cursor: nextCursor },
    text: state.entries[nextCursor],
  };
}

export function canNavigateComposerInputHistory(input: {
  key: string;
  text: string;
  cursorIndex: number;
}): ComposerHistoryDirection | null {
  if (input.key === "ArrowUp") {
    return isCursorOnFirstLine(input.text, input.cursorIndex) ? "previous" : null;
  }
  if (input.key === "ArrowDown") {
    return isCursorOnLastLine(input.text, input.cursorIndex) ? "next" : null;
  }
  return null;
}

function isCursorOnFirstLine(text: string, cursorIndex: number): boolean {
  return !text.slice(0, cursorIndex).includes("\n");
}

function isCursorOnLastLine(text: string, cursorIndex: number): boolean {
  return !text.slice(cursorIndex).includes("\n");
}
