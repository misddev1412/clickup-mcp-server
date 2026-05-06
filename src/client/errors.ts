export class ClickUpError extends Error {
  readonly status: number;
  readonly clickupCode?: string;
  readonly requestPath: string;

  constructor(status: number, body: Record<string, unknown>, requestPath: string) {
    const message = ClickUpError.toMessage(status, body, requestPath);
    super(message);
    this.name = 'ClickUpError';
    this.status = status;
    this.clickupCode = typeof body['ECODE'] === 'string' ? body['ECODE'] : undefined;
    this.requestPath = requestPath;
  }

  private static toMessage(status: number, body: Record<string, unknown>, path: string): string {
    switch (status) {
      case 401: return 'Invalid CLICKUP_API_KEY — check your personal token in ClickUp settings';
      case 403: return `Token lacks permission for ${path}`;
      case 404: return `Resource not found: ${path}`;
      case 429: return 'Rate limit exceeded — retry budget exhausted';
      default: {
        const err = typeof body['err'] === 'string' ? body['err'] : `HTTP ${status}`;
        const code = typeof body['ECODE'] === 'string' ? ` (${body['ECODE']})` : '';
        return `ClickUp error: ${err}${code}`;
      }
    }
  }
}
