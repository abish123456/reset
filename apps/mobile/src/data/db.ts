import { createSqlRepo, type Repo, type SqlDriver } from '@reset/core';
import * as SQLite from 'expo-sqlite';

/** Phones: a real SQLite file on the device. */
export async function openRepo(): Promise<Repo> {
  const db = await SQLite.openDatabaseAsync('reset.db');
  const driver: SqlDriver = {
    exec: (sql) => db.execAsync(sql),
    run: async (sql, params = []) => {
      await db.runAsync(sql, [...params]);
    },
    all: <T,>(sql: string, params: ReadonlyArray<string | number | null> = []) => db.getAllAsync<T>(sql, [...params]),
  };
  const repo = createSqlRepo(driver);
  await repo.init();
  return repo;
}
