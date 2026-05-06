export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  bucket?: import('./rate-limit.js').TokenBucket;
}

export function withRetry(
  fetchImpl: typeof fetch,
  opts: RetryOptions = {},
): typeof fetch {
  const maxAttempts = opts.maxAttempts ?? 3;
  const baseDelayMs = opts.baseDelayMs ?? 250;

  return async function retryFetch(input, init) {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (opts.bucket) await opts.bucket.acquire();

      const response = await fetchImpl(input, init);

      if (response.status === 429 && attempt < maxAttempts) {
        const retryAfter = response.headers.get('Retry-After');
        const delayMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : baseDelayMs * attempt;
        await new Promise<void>((resolve) => setTimeout(resolve, delayMs));
        continue;
      }

      if (response.status >= 500 && attempt < maxAttempts) {
        const delayMs = baseDelayMs * Math.pow(2, attempt - 1);
        await new Promise<void>((resolve) => setTimeout(resolve, delayMs));
        continue;
      }

      return response;
    }
    // Final attempt — call without retry (let ClickUpClient handle error)
    if (opts.bucket) await opts.bucket.acquire();
    return fetchImpl(input, init);
  } as typeof fetch;
}
