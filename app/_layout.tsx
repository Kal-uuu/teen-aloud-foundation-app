// app/_layout.tsx
import '../global.css';
import React from 'react';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { setAudioModeAsync } from 'expo-audio';
import { AuthProvider } from '../providers/AuthProvider';

// Podcasts/sermons are long-form audio: keep playing with the silent switch on
// (iOS), when the screen locks or the app is backgrounded. 'doNotMix' is
// required for lock screen controls. Background mode itself comes from the
// expo-audio config plugin (enableBackgroundPlayback) in app.json.
setAudioModeAsync({
  playsInSilentMode: true,
  shouldPlayInBackground: true,
  interruptionMode: 'doNotMix',
}).catch(() => {});

async function initNotesDb(db: SQLiteDatabase) {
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
  `);
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SQLiteProvider databaseName="teens_aloud.db" onInit={initNotesDb}>
        <AuthProvider>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="signup" />
            <Stack.Screen name="(tabs)" />
          </Stack>
        </AuthProvider>
      </SQLiteProvider>
    </SafeAreaProvider>
  );
}