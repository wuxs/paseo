import { create } from "zustand";

export interface AgentStreamJumpRequest {
  id: number;
  serverId: string;
  agentId: string;
  itemId: string;
}

interface AgentStreamJumpStore {
  nextId: number;
  request: AgentStreamJumpRequest | null;
  requestJump: (input: { serverId: string; agentId: string; itemId: string }) => void;
  consumeJump: (requestId: number) => void;
}

export const useAgentStreamJumpStore = create<AgentStreamJumpStore>((set) => ({
  nextId: 1,
  request: null,
  requestJump: (input) =>
    set((state) => ({
      nextId: state.nextId + 1,
      request: {
        id: state.nextId,
        serverId: input.serverId,
        agentId: input.agentId,
        itemId: input.itemId,
      },
    })),
  consumeJump: (requestId) =>
    set((state) => {
      if (state.request?.id !== requestId) {
        return state;
      }
      return { request: null };
    }),
}));
