import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '../database/migrations';
import { Store } from '../database/store';
import type { Db } from '../database/types';
import { seedCategories } from '../domain/materials';

/** An empty in-memory shop, using the same schema and rules as the phone. */
export async function openTestStore() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON');
  const db: Db = {
    run: async (sql, params = []) => void sqlite.prepare(sql).run(...params),
    get: async (sql, params = []) => (sqlite.prepare(sql).get(...params) as any) ?? null,
    all: async (sql, params = []) => sqlite.prepare(sql).all(...params) as any[],
    exec: async (sql) => void sqlite.exec(sql),
    newId: randomUUID,
  };
  await migrate(db);
  const store = new Store(db);
  await store.write(seedCategories);
  return { store, db };
}
