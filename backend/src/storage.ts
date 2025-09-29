import { existsSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { SessionRecord } from './types';

const DB_PATH = join(process.cwd(), 'data.json');

interface DbShape { sessions: SessionRecord[] }

function loadDb(): DbShape {
  if (!existsSync(DB_PATH)) return { sessions: [] };
  try {
    const raw = readFileSync(DB_PATH, 'utf8');
    return JSON.parse(raw);
  } catch {
    return { sessions: [] };
  }
}

function saveDb(db: DbShape) {
  writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

export const Storage = {
  upsertSession(s: SessionRecord) {
    const db = loadDb();
    const idx = db.sessions.findIndex(x => x.id === s.id);
    if (idx >= 0) db.sessions[idx] = s;
    else db.sessions.push(s);
    saveDb(db);
  },
  getSession(id: string) {
    const db = loadDb();
    return db.sessions.find(x => x.id === id);
  },
  listSessions() {
    const db = loadDb();
    return db.sessions.slice().sort((a,b)=>b.createdAt - a.createdAt);
  },
  deleteSession(id: string) {
    const db = loadDb();
    const before = db.sessions.length;
    db.sessions = db.sessions.filter(s => s.id !== id);
    if (db.sessions.length !== before) saveDb(db);
    return before !== db.sessions.length; // true if deleted
  },
  clearAll() {
    saveDb({ sessions: [] });
  }
};
