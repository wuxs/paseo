import { beforeEach, describe, expect, it } from "vitest";
import { useAgentStreamJumpStore } from "./jump-store";

describe("agent stream jump store", () => {
  beforeEach(() => {
    useAgentStreamJumpStore.setState({ nextId: 1, request: null });
  });

  it("stores a jump request with a monotonic id", () => {
    useAgentStreamJumpStore.getState().requestJump({
      serverId: "server-1",
      agentId: "agent-1",
      itemId: "item-1",
    });
    useAgentStreamJumpStore.getState().requestJump({
      serverId: "server-1",
      agentId: "agent-1",
      itemId: "item-2",
    });

    expect(useAgentStreamJumpStore.getState().request).toEqual({
      id: 2,
      serverId: "server-1",
      agentId: "agent-1",
      itemId: "item-2",
    });
  });

  it("only consumes the active request id", () => {
    useAgentStreamJumpStore.getState().requestJump({
      serverId: "server-1",
      agentId: "agent-1",
      itemId: "item-1",
    });

    useAgentStreamJumpStore.getState().consumeJump(2);
    expect(useAgentStreamJumpStore.getState().request?.id).toBe(1);

    useAgentStreamJumpStore.getState().consumeJump(1);
    expect(useAgentStreamJumpStore.getState().request).toBeNull();
  });
});
