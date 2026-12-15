// db/notesDb.ts
import * as SQLite from 'expo-sqlite';

export type NoteSection = 'devotional' | 'podcast' | 'sermon';

export interface DatedNote {
  id: number;
  section_type: NoteSection;
  item_id: string;
  item_title: string;
  topic_or_ref: string;
  entry_date: string; // 'YYYY-MM-DD'
  note_body: string;
  updated_at: string;
}

/** Creates the notes table. Used as SQLiteProvider's onInit. */
export async function initNotesDb(db: SQLite.SQLiteDatabase) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS quiet_time_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      section_type TEXT NOT NULL,
      item_id TEXT NOT NULL,
      item_title TEXT,
      topic_or_ref TEXT,
      entry_date TEXT NOT NULL,
      note_body TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_quiet_time_notes_unique
      ON quiet_time_notes(section_type, item_id, entry_date);
    CREATE INDEX IF NOT EXISTS idx_entry_date ON quiet_time_notes(entry_date DESC);
  `);
}

export async function upsertDatedNote(
  db: SQLite.SQLiteDatabase,
  note: Omit<DatedNote, 'id' | 'updated_at'>
) {
  const now = new Date().toISOString();
  const existing = await db.getFirstAsync<{ id: number }>(
    `SELECT id FROM quiet_time_notes WHERE section_type = ? AND item_id = ? AND entry_date = ?`,
    [note.section_type, note.item_id, note.entry_date]
  );

  if (existing) {
    await db.runAsync(
      `UPDATE quiet_time_notes SET note_body = ?, updated_at = ? WHERE id = ?`,
      [note.note_body, now, existing.id]
    );
    return existing.id;
  } else {
    const res = await db.runAsync(
      `INSERT INTO quiet_time_notes (section_type, item_id, item_title, topic_or_ref, entry_date, note_body, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [note.section_type, note.item_id, note.item_title, note.topic_or_ref, note.entry_date, note.note_body, now]
    );
    return res.lastInsertRowId;
  }
}

export async function getNotesByFilter(
  db: SQLite.SQLiteDatabase,
  section?: NoteSection
): Promise<DatedNote[]> {
  if (section) {
    return db.getAllAsync<DatedNote>(
      `SELECT * FROM quiet_time_notes WHERE section_type = ? ORDER BY entry_date DESC, updated_at DESC`,
      [section]
    );
  }
  return db.getAllAsync<DatedNote>(
    `SELECT * FROM quiet_time_notes ORDER BY entry_date DESC, updated_at DESC`
  );
}

export interface TimelineNoteItem {
  id: string;
  section_type: NoteSection;
  badge_label: string;
  title: string;
  preview: string;
  entry_date: string; // 'YYYY-MM-DD'
  time_label: string; // '7:12 AM'
}


export async function getTimelineNotes(
  db: SQLite.SQLiteDatabase,
  section?: NoteSection
): Promise<TimelineNoteItem[]> {
  const rows = section
    ? await db.getAllAsync<DatedNote>(
        `SELECT * FROM quiet_time_notes WHERE section_type = ? ORDER BY entry_date DESC, updated_at DESC`,
        [section]
      )
    : await db.getAllAsync<DatedNote>(
        `SELECT * FROM quiet_time_notes ORDER BY entry_date DESC, updated_at DESC`
      );

  if (!rows || rows.length === 0) {
    return [];
  }

  return rows.map((r) => {
    const dt = new Date(r.updated_at);
    const timeLabel = isNaN(dt.getTime())
      ? '8:00 AM'
      : dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

    return {
      id: String(r.id),
      section_type: r.section_type,
      badge_label: r.section_type.toUpperCase(),
      title: r.item_title,
      preview: r.note_body,
      entry_date: r.entry_date,
      time_label: timeLabel,
    };
  });
}
/** Distinct dates (inclusive range) that have a note in the given section. */
export async function getNoteDatesInRange(
  db: SQLite.SQLiteDatabase,
  fromIso: string,
  toIso: string,
  section: NoteSection = 'devotional'
): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ entry_date: string }>(
    `SELECT DISTINCT entry_date FROM quiet_time_notes
     WHERE section_type = ? AND entry_date >= ? AND entry_date <= ? AND note_body != ''`,
    [section, fromIso, toIso]
  );
  return new Set(rows.map((r) => r.entry_date));
}
