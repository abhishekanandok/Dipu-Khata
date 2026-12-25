export type SqlValue = string | number | null;

/**
 * The only database surface the business rules see. The phone implements it with
 * expo-sqlite and the tests with Node's built-in SQLite, so both run the same SQL.
 */
export interface Db {
  run(sql: string, params?: SqlValue[]): Promise<void>;
  get<T = any>(sql: string, params?: SqlValue[]): Promise<T | null>;
  all<T = any>(sql: string, params?: SqlValue[]): Promise<T[]>;
  exec(sql: string): Promise<void>;
  newId(): string;
}
