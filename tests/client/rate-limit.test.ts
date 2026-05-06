import { describe, it, expect, vi } from 'vitest';
import { TokenBucket } from '../../src/client/rate-limit.js';

describe('TokenBucket', () => {
  it('resolves immediately when tokens are available', async () => {
    const bucket = new TokenBucket(100);
    const start = Date.now();
    await bucket.acquire();
    expect(Date.now() - start).toBeLessThan(50);
  });

  it('waits when bucket is empty', async () => {
    vi.useFakeTimers();
    const bucket = new TokenBucket(60); // 1 token/sec
    // Drain all tokens
    for (let i = 0; i < 60; i++) {
      await bucket.acquire();
    }
    const acquirePromise = bucket.acquire();
    // Advance time by 1 second (1 token interval)
    await vi.advanceTimersByTimeAsync(1100);
    await acquirePromise;
    vi.useRealTimers();
  });

  it('refills tokens over time', async () => {
    vi.useFakeTimers();
    const bucket = new TokenBucket(60);
    // Drain all
    for (let i = 0; i < 60; i++) {
      await bucket.acquire();
    }
    // Advance 30 seconds — should refill ~30 tokens
    await vi.advanceTimersByTimeAsync(30_000);
    // These should resolve immediately (refill happened)
    const start = Date.now();
    for (let i = 0; i < 5; i++) {
      await bucket.acquire();
    }
    vi.useRealTimers();
  });
});
