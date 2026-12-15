// app/_layout.tsx
import '../global.css';
import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SQLiteProvider } from 'expo-sqlite';
import { setAudioModeAsync } from 'expo-audio';
import { AuthProvider } from '../providers/AuthProvider';
import { initNotesDb } from '../db/notesDb';

export default function RootLayout() {
  useEffect(() => {
    // Podcasts and sermons should keep playing with the silent switch on and
    // when the screen locks; other apps' audio pauses while ours plays.
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
    }).catch(() => {});
  }, []);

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