import * as Crypto from 'expo-crypto';
import * as SQLite from 'expo-sqlite';
import { seedCategories } from '../domain/materials';
import { migrate } from './migrations';
import { Store } from './store';
import type { Db } from './types';

const DATABASE_NAME = 'gittibalu.db';

function wrap(sqlite: SQLite.SQLiteDatabase): Db {
  return {
    run: async (sql, params = []) => {
      await sqlite.runAsync(sql, params);
    },
    get: <T>(sql: string, params: any[] = []) => sqlite.getFirstAsync<T>(sql, params),
    all: <T>(sql: string, params: any[] = []) => sqlite.getAllAsync<T>(sql, params),
    exec: (sql) => sqlite.execAsync(sql),
    newId: () => Crypto.randomUUID(),
  };
}

let opening: Promise<Store> | null = null;

export function getStore(): Promise<Store> {
  if (!opening) {
    opening = (async () => {
      const db = wrap(await SQLite.openDatabaseAsync(DATABASE_NAME));
      // FULL: a saved bill must survive the battery dying right after it.
      await db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON;');
      await migrate(db);
      const store = new Store(db);
      await store.write(seedCategories);
      return store;
    })();
    // A failed open must be retryable, not remembered.
    opening.catch(() => {
      opening = null;
    });
  }
  return opening;
}
