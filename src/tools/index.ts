import type { ToolDefinition } from './definition.js';
import { taskTools } from './tasks/index.js';
import { bulkTaskTools } from './tasks/bulk/index.js';
import { listTools } from './lists/index.js';
import { folderTools } from './folders/index.js';
import { spaceTools } from './spaces/index.js';
import { tagTools } from './tags/index.js';
import { timeTrackingTools } from './time-tracking/index.js';
import { checklistTools } from './checklists/index.js';
import { docTools } from './docs/index.js';
import { chatTools } from './chat/index.js';

export function getAllTools(disabledDomains: string[] = []): ToolDefinition[] {
  const allTools: Array<[string, ToolDefinition[]]> = [
    ['tasks', taskTools],
    ['tasks-bulk', bulkTaskTools],
    ['lists', listTools],
    ['folders', folderTools],
    ['spaces', spaceTools],
    ['tags', tagTools],
    ['time-tracking', timeTrackingTools],
    ['checklists', checklistTools],
    ['docs', docTools],
    ['chat', chatTools],
  ];
  return allTools
    .filter(([domain]) => !disabledDomains.includes(domain))
    .flatMap(([, tools]) => tools);
}
