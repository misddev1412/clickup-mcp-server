import { describe, it, expect, vi } from 'vitest';
import { withRetry } from '../../src/client/retry.js';

function makeResponse(status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ err: 'error' }), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

describe('withRetry', () => {
  it('returns response on first success', async () => {
    const mockFetch = vi.fn().mockResolvedValue(makeResponse(200));
    const retryFetch = withRetry(mockFetch as unknown as typeof fetch, { baseDelayMs: 1 });

    const result = await retryFetch('https://api.clickup.com/api/v2/task/1', {});
    expect(result.status).toBe(200);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('retries on 429 up to maxAttempts', async () => {
    vi.useFakeTimers();
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(makeResponse(429, { 'Retry-After': '0' }))
      .mockResolvedValueOnce(makeResponse(429, { 'Retry-After': '0' }))
      .mockResolvedValue(makeResponse(200));

    const retryFetch = withRetry(mockFetch as unknown as typeof fetch, {
      maxAttempts: 3,
      baseDelayMs: 1,
    });

    const resultPromise = retryFetch('https://example.com', {});
    await vi.runAllTimersAsync();
    const result = await resultPromise;
    expect(result.status).toBe(200);
    expect(mockFetch).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });

  it('retries on 5xx with exponential backoff', async () => {
    vi.useFakeTimers();
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(makeResponse(503))
      .mockResolvedValue(makeResponse(200));

    const retryFetch = withRetry(mockFetch as unknown as typeof fetch, {
      maxAttempts: 3,
      baseDelayMs: 100,
    });

    const resultPromise = retryFetch('https://example.com', {});
    await vi.runAllTimersAsync();
    const result = await resultPromise;
    expect(result.status).toBe(200);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it('returns final 429 response after exhausting retries', async () => {
    vi.useFakeTimers();
    const mockFetch = vi.fn().mockResolvedValue(makeResponse(429, { 'Retry-After': '0' }));
    const retryFetch = withRetry(mockFetch as unknown as typeof fetch, {
      maxAttempts: 2,
      baseDelayMs: 1,
    });

    const resultPromise = retryFetch('https://example.com', {});
    await vi.runAllTimersAsync();
    const result = await resultPromise;
    expect(result.status).toBe(429);
    vi.useRealTimers();
  });

  it('does not retry 4xx non-429 errors', async () => {
    const mockFetch = vi.fn().mockResolvedValue(makeResponse(404));
    const retryFetch = withRetry(mockFetch as unknown as typeof fetch, { baseDelayMs: 1 });

    const result = await retryFetch('https://example.com', {});
    expect(result.status).toBe(404);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});
