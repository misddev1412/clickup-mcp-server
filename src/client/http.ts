import { ClickUpError } from './errors.js';

const API_BASE = {
  v2: 'https://api.clickup.com/api/v2',
  v3: 'https://api.clickup.com/api/v3',
} as const;

export interface RequestSpec {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  pathParams?: Record<string, string>;
  query?: Record<string, unknown>;
  body?: unknown;
  apiVersion?: 'v2' | 'v3';
}

export class ClickUpClient {
  readonly teamId: string;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;

  constructor(opts: {
    apiKey: string;
    teamId: string;
    fetchImpl?: typeof fetch;
  }) {
    this.apiKey = opts.apiKey;
    this.teamId = opts.teamId;
    this.fetchImpl = opts.fetchImpl ?? globalThis.fetch;
  }

  /** Returns the raw API key value used for the Authorization header. */
  get authHeader(): string {
    return this.apiKey;
  }

  async request<T>(spec: RequestSpec): Promise<T> {
    const version = spec.apiVersion ?? 'v2';
    let path = spec.path;

    if (spec.pathParams) {
      for (const [key, val] of Object.entries(spec.pathParams)) {
        path = path.replace(`{${key}}`, encodeURIComponent(val));
      }
    }

    const url = new URL(`${API_BASE[version]}${path}`);

    if (spec.query) {
      for (const [key, val] of Object.entries(spec.query)) {
        if (val === undefined || val === null) continue;
        if (Array.isArray(val)) {
          val.forEach((v) => url.searchParams.append(key, String(v)));
        } else {
          url.searchParams.set(key, String(val));
        }
      }
    }

    const headers: Record<string, string> = {
      Authorization: this.apiKey,
      'Content-Type': 'application/json',
    };

    const response = await this.fetchImpl(url.toString(), {
      method: spec.method,
      headers,
      body: spec.body !== undefined ? JSON.stringify(spec.body) : undefined,
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({})) as Record<string, unknown>;
      throw new ClickUpError(response.status, body, path);
    }

    if (response.status === 204) return {} as T;
    return response.json() as Promise<T>;
  }
}
