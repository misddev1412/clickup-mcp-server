import { z } from 'zod';

export const taskIdSchema = z.string().min(1).describe('Task ID');
export const listIdSchema = z.string().min(1).describe('List ID');
export const folderIdSchema = z.string().min(1).describe('Folder ID');
export const spaceIdSchema = z.string().min(1).describe('Space ID');
export const checklistIdSchema = z.string().min(1).describe('Checklist ID');
export const checklistItemIdSchema = z.string().min(1).describe('Checklist item ID');
export const fieldIdSchema = z.string().min(1).describe('Custom field ID');

export const prioritySchema = z.union([
  z.literal(1).describe('Urgent'),
  z.literal(2).describe('High'),
  z.literal(3).describe('Normal'),
  z.literal(4).describe('Low'),
  z.null(),
]).optional().describe('Priority: 1=Urgent, 2=High, 3=Normal, 4=Low, null=clear');

export const unixTimestampMsSchema = z
  .number()
  .int()
  .positive()
  .optional()
  .describe('Unix timestamp in milliseconds');
