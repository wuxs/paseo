import { describe, expect, it } from "vitest";
import {
  buildComposerInputHistory,
  canNavigateComposerInputHistory,
  createComposerInputHistoryState,
  navigateComposerInputHistory,
  recordComposerInputHistory,
} from "./input-history";

describe("composer input history", () => {
  it("records trimmed submitted inputs newest last and deduplicates", () => {
    let state = createComposerInputHistoryState();
    state = recordComposerInputHistory(state, " first ", 50);
    state = recordComposerInputHistory(state, "second", 50);
    state = recordComposerInputHistory(state, "first", 50);

    expect(state.entries).toEqual(["second", "first"]);
  });

  it("keeps the configured number of recent entries", () => {
    let state = createComposerInputHistoryState();
    for (let index = 0; index < 6; index += 1) {
      state = recordComposerInputHistory(state, `message-${index}`, 3);
    }

    expect(state.entries).toEqual(["message-3", "message-4", "message-5"]);
  });

  it("clears existing entries when the configured limit is zero", () => {
    let state = createComposerInputHistoryState();
    state = recordComposerInputHistory(state, "first", 50);
    state = recordComposerInputHistory(state, "second", 0);

    expect(state).toEqual(createComposerInputHistoryState());
  });

  it("navigates previous and next while restoring the draft from before navigation", () => {
    let state = createComposerInputHistoryState();
    state = recordComposerInputHistory(state, "first", 50);
    state = recordComposerInputHistory(state, "second", 50);

    const firstPrevious = navigateComposerInputHistory({
      state,
      direction: "previous",
      currentText: "draft",
    });
    expect(firstPrevious.text).toBe("second");

    const secondPrevious = navigateComposerInputHistory({
      state: firstPrevious.state,
      direction: "previous",
      currentText: "second",
    });
    expect(secondPrevious.text).toBe("first");

    const firstNext = navigateComposerInputHistory({
      state: secondPrevious.state,
      direction: "next",
      currentText: "first",
    });
    expect(firstNext.text).toBe("second");

    const secondNext = navigateComposerInputHistory({
      state: firstNext.state,
      direction: "next",
      currentText: "second",
    });
    expect(secondNext.text).toBe("draft");
    expect(secondNext.state.cursor).toBeNull();
  });

  it("only captures arrow keys at multiline boundaries", () => {
    const text = "first line\nsecond line\nthird line";

    expect(canNavigateComposerInputHistory({ key: "ArrowUp", text, cursorIndex: 0 })).toBe(
      "previous",
    );
    expect(canNavigateComposerInputHistory({ key: "ArrowUp", text, cursorIndex: 15 })).toBeNull();
    expect(
      canNavigateComposerInputHistory({ key: "ArrowDown", text, cursorIndex: text.length }),
    ).toBe("next");
    expect(canNavigateComposerInputHistory({ key: "ArrowDown", text, cursorIndex: 4 })).toBeNull();
  });

  it("builds history from session prompts oldest-first, de-duped and bounded", () => {
    const state = buildComposerInputHistory(["older", "dup", "dup", "  newest  ", ""], 50);
    expect(state.entries).toEqual(["older", "dup", "newest"]);
    expect(state.cursor).toBeNull();

    // ArrowUp from such a state recalls the newest prompt first.
    const previous = navigateComposerInputHistory({
      state,
      direction: "previous",
      currentText: "draft",
    });
    expect(previous.text).toBe("newest");
  });

  it("bounds session-derived history to the configured limit", () => {
    const state = buildComposerInputHistory(["a", "b", "c", "d"], 2);
    expect(state.entries).toEqual(["c", "d"]);
  });
});
