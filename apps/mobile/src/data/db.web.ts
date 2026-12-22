import { createMemoryRepo, type Repo } from '@reset/core';

const KEY = 'reset.snapshot.v1';

/** Web and the desktop app: browser storage. (SQLite on web is still experimental, so we avoid it for now.) */
export async function openRepo(): Promise<Repo> {
  const repo = createMemoryRepo({
    load: () => globalThis.localStorage?.getItem(KEY) ?? null,
    save: (s) => globalThis.localStorage?.setItem(KEY, s),
  });
  await repo.init();
  return repo;
}
