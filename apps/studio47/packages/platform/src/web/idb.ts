/**
 * IndexedDB schema for the web adapter (via `idb`). One database per app:
 *
 * | store       | key                 | value                                          |
 * |-------------|---------------------|------------------------------------------------|
 * | projects    | id                  | {@link ProjectRow} (JSON text + meta)          |
 * | snapshots   | `${id}/${name}`     | {@link SnapshotRow}, index `byProject`         |
 * | journal     | projectId           | {@link JournalEntry}                           |
 * | kv          | key (string)        | any structured-cloneable value                 |
 * | secrets     | name                | string (NOT encrypted: the UI warns on web)    |
 * | blobs       | key                 | Blob (media when OPFS is missing, exports)     |
 * | mediaIndex  | fingerprint         | {@link MediaIndexRow} (dedupe re-imports)      |
 *
 * Projects are stored as JSON text, not structured clones, so what is saved is exactly what
 * `serializeProject` produces on every platform (and `peaks` caches are never persisted).
 */
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { MediaRef } from '@s47/core';
import type { JournalEntry } from '../types.ts';

export interface ProjectRow { id: string; json: string; name: string; updatedAt: number; createdAt?: number; bytes: number }
export interface SnapshotRow { key: string; projectId: string; name: string; json: string; savedAt: number }
export interface MediaIndexRow { fingerprint: string; ref: MediaRef; size: number; name: string }

export interface S47DB extends DBSchema {
  projects: { key: string; value: ProjectRow };
  snapshots: { key: string; value: SnapshotRow; indexes: { byProject: string } };
  journal: { key: string; value: JournalEntry };
  kv: { key: string; value: unknown };
  secrets: { key: string; value: string };
  blobs: { key: string; value: Blob };
  mediaIndex: { key: string; value: MediaIndexRow };
}

export const DB_VERSION = 1;

export type S47Database = IDBPDatabase<S47DB>;

/**
 * Open (and create/upgrade) the database. If another tab holds an old version open, the upgrade
 * waits; we close our connection on `versionchange` so we never block future upgrades either.
 */
export async function openS47Db(name = 'studio47'): Promise<S47Database> {
  const db = await openDB<S47DB>(name, DB_VERSION, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        db.createObjectStore('projects', { keyPath: 'id' });
        const snaps = db.createObjectStore('snapshots', { keyPath: 'key' });
        snaps.createIndex('byProject', 'projectId');
        db.createObjectStore('journal', { keyPath: 'projectId' });
        db.createObjectStore('kv');
        db.createObjectStore('secrets');
        db.createObjectStore('blobs');
        db.createObjectStore('mediaIndex', { keyPath: 'fingerprint' });
      }
    },
    blocking() { db.close(); },
  });
  return db;
}
