import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

let db: Database.Database | undefined;
let dbPath = '';

export function getDb() {
  if (!db) throw new Error('База организации не открыта');
  return db;
}

export function getDatabasePath() {
  return dbPath;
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
  db = new Database(dbPath);
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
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
}

export function resolveUserDatabasePath(customPath?: string) {
  if (customPath) return customPath;
  const { app } = require('electron') as typeof import('electron');
  return path.join(app.getPath('userData'), 'metrika.db');
}

export function bindOpenDatabase(instance: Database.Database, filePath: string) {
  db = instance;
  dbPath = filePath;
  return db;
}

export function unbindDatabase() {
  db = undefined;
  dbPath = '';
}
