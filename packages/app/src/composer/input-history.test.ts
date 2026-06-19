import { describe, expect, it } from "vitest";
import {
  canNavigateComposerInputHistory,
  createComposerInputHistoryState,
  navigateComposerInputHistory,
  recordComposerInputHistory,
} from "./input-history";

describe("composer input history", () => {
  it("records trimmed submitted inputs newest last and deduplicates", () => {
    let state = createComposerInputHistoryState();
    state = recordComposerInputHistory(state, " first ");
    state = recordComposerInputHistory(state, "second");
    state = recordComposerInputHistory(state, "first");

    expect(state.entries).toEqual(["second", "first"]);
  });

  it("keeps the most recent 50 entries", () => {
    let state = createComposerInputHistoryState();
    for (let index = 0; index < 55; index += 1) {
      state = recordComposerInputHistory(state, `message-${index}`);
    }

    expect(state.entries).toHaveLength(50);
    expect(state.entries[0]).toBe("message-5");
    expect(state.entries[49]).toBe("message-54");
  });

  it("navigates previous and next while restoring the draft from before navigation", () => {
    let state = createComposerInputHistoryState();
    state = recordComposerInputHistory(state, "first");
    state = recordComposerInputHistory(state, "second");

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
});
