import { describe, it, expect } from 'vitest';
import { ClickUpError } from '../../src/client/errors.js';

describe('ClickUpError', () => {
  it('formats 401 with hardcoded message', () => {
    const err = new ClickUpError(401, {}, '/task/abc');
    expect(err.message).toBe('Invalid CLICKUP_API_KEY — check your personal token in ClickUp settings');
    expect(err.status).toBe(401);
    expect(err.name).toBe('ClickUpError');
  });

  it('formats 403 with path', () => {
    const err = new ClickUpError(403, {}, '/task/abc');
    expect(err.message).toBe('Token lacks permission for /task/abc');
  });

  it('formats 404 with path', () => {
    const err = new ClickUpError(404, {}, '/list/xyz');
    expect(err.message).toBe('Resource not found: /list/xyz');
  });

  it('formats 429', () => {
    const err = new ClickUpError(429, {}, '/task');
    expect(err.message).toBe('Rate limit exceeded — retry budget exhausted');
  });

  it('uses ClickUp err + ECODE for generic errors', () => {
    const err = new ClickUpError(422, { err: 'Invalid status', ECODE: 'ITEM_022' }, '/task/abc');
    expect(err.message).toBe('ClickUp error: Invalid status (ITEM_022)');
    expect(err.clickupCode).toBe('ITEM_022');
  });

  it('falls back to HTTP status when no err in body', () => {
    const err = new ClickUpError(500, {}, '/task');
    expect(err.message).toBe('ClickUp error: HTTP 500');
    expect(err.clickupCode).toBeUndefined();
  });
});
