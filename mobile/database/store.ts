import type { Db } from './types';

/**
 * Runs every unit of work one at a time on a single connection.
 *
 * `write` wraps the work in a transaction: all of it is saved, or none of it is.
 * Work functions must only use the `db` they are given. Calling the store again from
 * inside one would wait on itself forever.
 */
export class Store {
  private tail: Promise<unknown> = Promise.resolve();

  constructor(private readonly db: Db) {}

  read<T>(work: (db: Db) => Promise<T>): Promise<T> {
    return this.enqueue(() => work(this.db));
  }

  write<T>(work: (db: Db) => Promise<T>): Promise<T> {
    return this.enqueue(async () => {
      await this.db.exec('BEGIN IMMEDIATE');
      try {
        const result = await work(this.db);
        await this.db.exec('COMMIT');
        return result;
      } catch (error) {
        // Never let a failed rollback hide the error that caused it.
        await this.db.exec('ROLLBACK').catch(() => undefined);
        throw error;
      }
    });
  }

  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    const result = this.tail.then(job);
    this.tail = result.catch(() => undefined);
    return result;
  }
}
