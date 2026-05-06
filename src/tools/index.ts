import type { ToolDefinition } from './definition.js';
import { taskTools } from './tasks/index.js';
import { bulkTaskTools } from './tasks/bulk/index.js';

export function getAllTools(disabledDomains: string[] = []): ToolDefinition[] {
  const allTools: Array<[string, ToolDefinition[]]> = [
    ['tasks', taskTools],
    ['tasks-bulk', bulkTaskTools],
  ];
  return allTools
    .filter(([domain]) => !disabledDomains.includes(domain))
    .flatMap(([, tools]) => tools);
}
