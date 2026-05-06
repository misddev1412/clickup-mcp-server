import type { ClickUpClient } from '../client/http.js';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

interface SpaceRef { id: string; name: string }
interface FolderRef { id: string; name: string; spaceId: string }
interface ListRef { id: string; name: string; folderId: string | null; spaceId: string }

export class IdResolver {
  private readonly client: ClickUpClient;
  private cache: CacheEntry<{ spaces: SpaceRef[]; folders: FolderRef[]; lists: ListRef[] }> | null = null;
  private readonly ttlMs = 60_000;

  constructor(client: ClickUpClient) {
    this.client = client;
  }

  async resolveSpaceId(name: string): Promise<string> {
    const { spaces } = await this.getHierarchy();
    const match = spaces.filter((s) => s.name.toLowerCase() === name.toLowerCase());
    if (match.length === 0) throw new Error(`Space not found: "${name}"`);
    if (match.length > 1) throw new Error(`Ambiguous space name "${name}" — found ${match.length} matches`);
    return match[0]!.id;
  }

  async resolveListId(name: string, spaceId?: string): Promise<string> {
    const { lists } = await this.getHierarchy();
    const candidates = lists.filter((l) => {
      const nameMatch = l.name.toLowerCase() === name.toLowerCase();
      return spaceId ? nameMatch && l.spaceId === spaceId : nameMatch;
    });
    if (candidates.length === 0) throw new Error(`List not found: "${name}"`);
    if (candidates.length > 1) throw new Error(`Ambiguous list name "${name}" — found ${candidates.length} matches. Provide a spaceId to disambiguate.`);
    return candidates[0]!.id;
  }

  private async getHierarchy(): Promise<{ spaces: SpaceRef[]; folders: FolderRef[]; lists: ListRef[] }> {
    if (this.cache && Date.now() < this.cache.expiresAt) {
      return this.cache.value;
    }

    const spacesResp = await this.client.request<{ spaces: Array<{ id: string; name: string }> }>({
      method: 'GET',
      path: `/team/{teamId}/space`,
      pathParams: { teamId: this.client.teamId },
      query: { archived: false },
    });

    const spaces: SpaceRef[] = spacesResp.spaces.map((s) => ({ id: s.id, name: s.name }));
    const folders: FolderRef[] = [];
    const lists: ListRef[] = [];

    await Promise.all(
      spaces.map(async (space) => {
        const [foldersResp, listsResp] = await Promise.all([
          this.client.request<{ folders: Array<{ id: string; name: string; lists: Array<{ id: string; name: string }> }> }>({
            method: 'GET',
            path: `/space/{spaceId}/folder`,
            pathParams: { spaceId: space.id },
            query: { archived: false },
          }),
          this.client.request<{ lists: Array<{ id: string; name: string }> }>({
            method: 'GET',
            path: `/space/{spaceId}/list`,
            pathParams: { spaceId: space.id },
            query: { archived: false },
          }),
        ]);

        for (const folder of foldersResp.folders) {
          folders.push({ id: folder.id, name: folder.name, spaceId: space.id });
          for (const list of folder.lists) {
            lists.push({ id: list.id, name: list.name, folderId: folder.id, spaceId: space.id });
          }
        }

        for (const list of listsResp.lists) {
          lists.push({ id: list.id, name: list.name, folderId: null, spaceId: space.id });
        }
      }),
    );

    const value = { spaces, folders, lists };
    this.cache = { value, expiresAt: Date.now() + this.ttlMs };
    return value;
  }
}
