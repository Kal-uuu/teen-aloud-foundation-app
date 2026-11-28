// app/_layout.tsx
import React from 'react';
import { Stack } from 'expo-router';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { AuthProvider } from '../providers/AuthProvider';
import '../global.css';

async function initNotesDatabase(db: SQLiteDatabase) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS quiet_time_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      section_type TEXT NOT NULL,
      item_id TEXT NOT NULL,
      item_title TEXT NOT NULL,
      topic_or_ref TEXT,
      entry_date TEXT NOT NULL,
      note_body TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(section_type, item_id, entry_date)
    );
  `);
}

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="teens_aloud.db" onInit={initNotesDatabase}>
      <AuthProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
        </Stack>
      </AuthProvider>
    </SQLiteProvider>
  );
}