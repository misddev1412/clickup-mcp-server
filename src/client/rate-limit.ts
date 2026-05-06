export class TokenBucket {
  private tokens: number;
  private readonly rpm: number;
  private lastRefill: number;

  constructor(rpm: number) {
    this.rpm = rpm;
    this.tokens = rpm;
    this.lastRefill = Date.now();
  }

  async acquire(): Promise<void> {
    this.refill();
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return;
    }
    // Wait for next token
    const msPerToken = 60_000 / this.rpm;
    await new Promise<void>((resolve) => setTimeout(resolve, msPerToken));
    this.tokens -= 1;
  }

  private refill(): void {
    const now = Date.now();
    const elapsed = now - this.lastRefill;
    const tokensToAdd = (elapsed / 60_000) * this.rpm;
    this.tokens = Math.min(this.rpm, this.tokens + tokensToAdd);
    this.lastRefill = now;
  }
}
