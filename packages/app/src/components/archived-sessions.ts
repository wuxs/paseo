import type { AggregatedAgent } from "@/hooks/use-aggregated-agents";
import { normalizeWorkspacePath } from "@/utils/workspace-identity";

export function selectArchivedAgentsForCwd(
  agents: ReadonlyArray<AggregatedAgent>,
  cwd: string | null | undefined,
): AggregatedAgent[] {
  const normalizedCwd = normalizeWorkspacePath(cwd);
  if (!normalizedCwd) {
    return [];
  }
  return agents
    .filter((agent) => agent.archivedAt != null)
    .filter((agent) => normalizeWorkspacePath(agent.cwd) === normalizedCwd)
    .sort((a, b) => b.lastActivityAt.getTime() - a.lastActivityAt.getTime());
}
