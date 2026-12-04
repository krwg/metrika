import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

let db: Database.Database | undefined;
let dbPath = '';
let writeTxnDepth = 0;
const patchedDbs = new WeakSet<object>();

export function getDb() {
  if (!db) throw new Error('База организации не открыта');
  return db;
}

export function getDatabasePath() {
  return dbPath;
}

/** True while inside a better-sqlite3 write transaction (patched). */
export function isInWriteTransaction() {
  return writeTxnDepth > 0;
}

function configureSqlite(database: Database.Database) {
  database.pragma('foreign_keys = ON');
  database.pragma('journal_mode = WAL');
  database.pragma('busy_timeout = 5000');
  patchTransactionTracking(database);
  return database;
}

/** Increment writeTxnDepth for every db.transaction() body so rust stock skips dual-write. */
function patchTransactionTracking(database: Database.Database) {
  if (patchedDbs.has(database as object)) return;
  patchedDbs.add(database as object);
  const original = database.transaction.bind(database);
  (database as any).transaction = (fn: Function) => {
    const wrapped = (...args: unknown[]) => {
      writeTxnDepth += 1;
      try {
        return fn(...args);
      } finally {
        writeTxnDepth -= 1;
      }
    };
    return original(wrapped as any);
  };
}

export function openDatabaseAt(filePath: string) {
  if (db) {
    try { db.close(); } catch {}
  }
  try {
    const { closeNativeOrgDb, openNativeOrgDb } = require('./nativeCore') as typeof import('./nativeCore');
    closeNativeOrgDb();
    openNativeOrgDb(filePath);
  } catch { /* native optional */ }
  dbPath = filePath;
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  db = configureSqlite(new Database(dbPath));
  return db;
}

export function closeDatabase() {
  try {
    const { closeNativeOrgDb } = require('./nativeCore') as typeof import('./nativeCore');
    closeNativeOrgDb();
  } catch { /* native optional */ }
  if (!db) return;
  try { db.pragma('wal_checkpoint(TRUNCATE)'); } catch {}
  try { db.close(); } catch {}
  db = undefined;
  dbPath = '';
  writeTxnDepth = 0;
}

export function resolveUserDatabasePath(customPath?: string) {
  if (customPath) return customPath;
  const { app } = require('electron') as typeof import('electron');
  return path.join(app.getPath('userData'), 'metrika.db');
}

export function bindOpenDatabase(instance: Database.Database, filePath: string) {
  db = instance;
  dbPath = filePath;
  try {
    configureSqlite(instance);
  } catch {
    try { instance.pragma('busy_timeout = 5000'); } catch { /* ignore */ }
  }
  return db;
}

export function unbindDatabase() {
  db = undefined;
  dbPath = '';
  writeTxnDepth = 0;
}
