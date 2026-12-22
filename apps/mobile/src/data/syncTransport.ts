import { createMemorySyncServer, type RemoteItem, type SyncKind, type SyncTransport } from '@reset/core';
import { supabase } from '../lib/supabase';

interface Row {
  kind: SyncKind;
  id: string;
  data: unknown;
  changed_at: string;
  deleted: boolean;
  seq: number;
}

/**
 * The server side of sync for one signed-in person (see supabase/migrations/0006_sync.sql).
 * Every request carries that person's own token, so a sign-in change half way through cannot
 * send one person's data into another's account.
 */
function supabaseTransport(userId: string): SyncTransport {
  const client = supabase;
  const token = async () => {
    const { data } = await client!.auth.getSession();
    if (!data.session || data.session.user.id !== userId) throw new Error('Not signed in');
    return `Bearer ${data.session.access_token}`;
  };
  return {
    async push(items) {
      const payload = items.map((i) => ({ kind: i.kind, id: i.id, data: i.data, changed_at: i.changedAt, deleted: i.deleted }));
      const { error } = await client!.rpc('sync_push', { items: payload }).setHeader('Authorization', await token());
      if (error) throw new Error(error.message);
    },
    async pull(afterSeq, limit) {
      const { data, error } = await client!
        .from('sync_items')
        .select('kind,id,data,changed_at,deleted,seq')
        .gt('seq', afterSeq)
        .order('seq')
        .limit(limit)
        .setHeader('Authorization', await token());
      if (error) throw new Error(error.message);
      return (data as Row[]).map((r): RemoteItem => ({ kind: r.kind, id: r.id, data: r.data, changedAt: r.changed_at, deleted: r.deleted, seq: r.seq }));
    },
  };
}

/**
 * The stand-in used with the pretend accounts (EXPO_PUBLIC_FAKE_AUTH=1): a "server" in localStorage.
 * Set localStorage 'reset.fakeOffline' to '1' to see what a lost connection looks like.
 */
function fakeTransport(userId: string): SyncTransport {
  const key = `reset.fakeSync.${userId}`;
  const server = createMemorySyncServer(
    () => globalThis.localStorage?.getItem(key) ?? null,
    (s) => globalThis.localStorage?.setItem(key, s),
  );
  const online = () => {
    if (globalThis.localStorage?.getItem('reset.fakeOffline') === '1') throw new Error('Failed to fetch');
  };
  return {
    push: async (items) => { online(); await server.push(items); },
    pull: async (after, limit) => { online(); return server.pull(after, limit); },
  };
}

export const transportFor = (userId: string): SyncTransport =>
  process.env.EXPO_PUBLIC_FAKE_AUTH === '1' ? fakeTransport(userId) : supabaseTransport(userId);
