import type { ToolDefinition } from './definition.js';
import { taskTools } from './tasks/index.js';

export function getAllTools(disabledDomains: string[] = []): ToolDefinition[] {
  const allTools: Array<[string, ToolDefinition[]]> = [
    ['tasks', taskTools],
  ];
  return allTools
    .filter(([domain]) => !disabledDomains.includes(domain))
    .flatMap(([, tools]) => tools);
}
