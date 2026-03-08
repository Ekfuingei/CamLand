/**
 * Field Agent offline SQLite database
 * Stores parcels, surveys, and sync queue for offline-first operation
 */

import * as SQLite from 'expo-sqlite';

const db = SQLite.openDatabaseSync('camland_field_agent.db');

export function initDb() {
  db.execSync(`
    CREATE TABLE IF NOT EXISTS parcels (
      id TEXT PRIMARY KEY,
      parcelId TEXT UNIQUE,
      ownerId TEXT,
      region TEXT,
      division TEXT,
      areaSqm REAL,
      status TEXT,
      geometry TEXT,
      synced INTEGER DEFAULT 0,
      updated_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS surveys (
      id TEXT PRIMARY KEY,
      parcelId TEXT,
      geometry TEXT,
      photos TEXT,
      notes TEXT,
      synced INTEGER DEFAULT 0,
      created_at INTEGER,
      FOREIGN KEY (parcelId) REFERENCES parcels(parcelId)
    );
    CREATE TABLE IF NOT EXISTS sync_queue (
      id TEXT PRIMARY KEY,
      action TEXT,
      payload TEXT,
      created_at INTEGER,
      synced INTEGER DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_parcels_synced ON parcels(synced);
    CREATE INDEX IF NOT EXISTS idx_surveys_synced ON surveys(synced);
    CREATE INDEX IF NOT EXISTS idx_sync_queue_synced ON sync_queue(synced);
  `);
}

export function saveParcelOffline(parcel: {
  id: string;
  parcelId: string;
  ownerId: string;
  region: string;
  division: string;
  areaSqm: number;
  status: string;
  geometry: string;
}) {
  db.runSync(
    `INSERT OR REPLACE INTO parcels (id, parcelId, ownerId, region, division, areaSqm, status, geometry, synced, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    [
      parcel.id,
      parcel.parcelId,
      parcel.ownerId,
      parcel.region,
      parcel.division,
      parcel.areaSqm,
      parcel.status,
      parcel.geometry,
      Date.now(),
    ]
  );
}

export function saveSurveyOffline(survey: {
  id: string;
  parcelId: string | null;
  geometry: string;
  notes: string;
  photos: string;
}) {
  db.runSync(
    `INSERT OR REPLACE INTO surveys (id, parcelId, geometry, photos, notes, synced, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?)`,
    [survey.id, survey.parcelId, survey.geometry, survey.photos, survey.notes, Date.now()]
  );
}

export function getOfflineParcels() {
  return db.getAllSync<{
    id: string;
    parcelId: string;
    region: string;
    division: string;
    areaSqm: number;
    status: string;
    synced: number;
  }>('SELECT id, parcelId, region, division, areaSqm, status, synced FROM parcels ORDER BY updated_at DESC');
}

export function enqueueSync(action: string, payload: Record<string, unknown>) {
  const id = `sync_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  db.runSync(
    'INSERT INTO sync_queue (id, action, payload, created_at, synced) VALUES (?, ?, ?, ?, 0)',
    [id, action, JSON.stringify(payload), Date.now()]
  );
  return id;
}

export function getPendingSyncItems() {
  return db.getAllSync<{ id: string; action: string; payload: string }>(
    'SELECT id, action, payload FROM sync_queue WHERE synced = 0 ORDER BY created_at ASC'
  );
}

export function markSynced(table: 'parcels' | 'surveys' | 'sync_queue', id: string) {
  db.runSync(`UPDATE ${table} SET synced = 1 WHERE id = ?`, [id]);
}

export { db };
