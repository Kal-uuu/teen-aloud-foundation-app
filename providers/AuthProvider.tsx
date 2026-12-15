// providers/AuthProvider.tsx
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session, User } from '@supabase/supabase-js';
import {
  UserProfile,
  FALLBACK_PROFILE,
  GUEST_STREAK_STORAGE_KEY,
  ONBOARDED_STORAGE_KEY,
  deleteMyAccount,
  fetchMyProfile,
  signInWithEmail,
  signOutUser,
  signUpWithProfile,
  supabase,
  syncUserStreak,
} from '../services/supabase';
import { displayedStreak, nextStreakValue, todayLocalIso } from '../lib/dates';

/** Applies the "missed a day resets to 0" rule for display. */
function withDisplayedStreak(p: UserProfile): UserProfile {
  return { ...p, current_streak: displayedStreak(p.current_streak, p.last_quiet_time_date) };
}

async function loadGuestProfile(): Promise<UserProfile> {
  try {
    const raw = await AsyncStorage.getItem(GUEST_STREAK_STORAGE_KEY);
    if (!raw) return FALLBACK_PROFILE;
    const saved = JSON.parse(raw) as Partial<UserProfile>;
    return withDisplayedStreak({
      ...FALLBACK_PROFILE,
      current_streak: Number(saved.current_streak) || 0,
      longest_streak: Number(saved.longest_streak) || 0,
      last_quiet_time_date: saved.last_quiet_time_date ?? null,
    });
  } catch {
    return FALLBACK_PROFILE;
  }
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile;
  loading: boolean;
  isFirstTimeUser: boolean;
  authError: string | null;
  clearAuthError: () => void;
  markOnboarded: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUp: (params: {
    email: string;
    password: string;
    username: string;
    displayName: string;
  }) => Promise<{ ok: boolean; error?: string; needsEmailConfirm?: boolean }>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<{ ok: boolean; error?: string }>;
  /** Call when a quiet time is completed today. Safe to call many times a day. */
  completeQuietTime: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile>(FALLBACK_PROFILE);
  const [loading, setLoading] = useState(true);
  const [isFirstTimeUser, setIsFirstTimeUser] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const profileRef = useRef<UserProfile>(FALLBACK_PROFILE);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const markOnboarded = useCallback(async () => {
    await AsyncStorage.setItem(ONBOARDED_STORAGE_KEY, 'true');
    setIsFirstTimeUser(false);
  }, []);

  const hydrateProfile = useCallback(async (activeUser: User | null) => {
    const resolved = activeUser
      ? withDisplayedStreak(await fetchMyProfile(activeUser))
      : await loadGuestProfile();
    setProfile(resolved);
  }, []);

  useEffect(() => {
    let mounted = true;

    Promise.all([
      supabase.auth.getSession(),
      AsyncStorage.getItem(ONBOARDED_STORAGE_KEY),
    ]).then(async ([{ data }, onboardedFlag]) => {
      if (!mounted) return;
      const currentSession = data.session ?? null;
      setSession(currentSession);
      setUser(currentSession?.user ?? null);

      if (currentSession?.user) {
        await AsyncStorage.setItem(ONBOARDED_STORAGE_KEY, 'true');
        setIsFirstTimeUser(false);
        await hydrateProfile(currentSession.user);
      } else {
        setIsFirstTimeUser(onboardedFlag !== 'true');
        await hydrateProfile(null);
      }

      if (mounted) setLoading(false);
    });

    // Supabase warns against awaiting other supabase calls inside this
    // callback (it can deadlock), so profile loading is deferred.
    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        setTimeout(async () => {
          if (!mounted) return;
          if (nextSession?.user) {
            await AsyncStorage.setItem(ONBOARDED_STORAGE_KEY, 'true');
            setIsFirstTimeUser(false);
          }
          await hydrateProfile(nextSession?.user ?? null);
          if (mounted) setLoading(false);
        }, 0);
      }
    );

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [hydrateProfile]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      setAuthError(null);
      const { error } = await signInWithEmail(email, password);
      if (error) {
        setAuthError(error);
        return { ok: false, error };
      }

      await markOnboarded();
      return { ok: true };
    },
    [markOnboarded]
  );

  const signUp = useCallback(
    async ({
      email,
      password,
      username,
      displayName,
    }: {
      email: string;
      password: string;
      username: string;
      displayName: string;
    }) => {
      setAuthError(null);
      const { error, needsEmailConfirm } = await signUpWithProfile({
        email,
        password,
        username,
        displayName,
      });

      if (error) {
        setAuthError(error);
        return { ok: false, error };
      }

      await markOnboarded();
      return { ok: true, needsEmailConfirm };
    },
    [markOnboarded]
  );

  const signOut = useCallback(async () => {
    setAuthError(null);
    await signOutUser();
    setSession(null);
    setUser(null);
    setProfile(await loadGuestProfile());
  }, []);

  const deleteAccount = useCallback(async () => {
    setAuthError(null);
    const { error } = await deleteMyAccount();
    if (error) return { ok: false, error };
    setSession(null);
    setUser(null);
    setProfile(await loadGuestProfile());
    return { ok: true };
  }, []);

  const completeQuietTime = useCallback(async () => {
    const today = todayLocalIso();
    const prev = profileRef.current;
    if (prev.last_quiet_time_date === today) return;

    const nextStreak = nextStreakValue(prev.current_streak, prev.last_quiet_time_date, today);
    const nextProfile: UserProfile = {
      ...prev,
      current_streak: nextStreak,
      longest_streak: Math.max(prev.longest_streak ?? 0, nextStreak),
      last_quiet_time_date: today,
    };
    profileRef.current = nextProfile;
    setProfile(nextProfile);

    if (user?.id) {
      await syncUserStreak(user.id, nextStreak, today);
    } else {
      await AsyncStorage.setItem(
        GUEST_STREAK_STORAGE_KEY,
        JSON.stringify({
          current_streak: nextProfile.current_streak,
          longest_streak: nextProfile.longest_streak,
          last_quiet_time_date: nextProfile.last_quiet_time_date,
        })
      );
    }
  }, [user?.id]);

  const refreshProfile = useCallback(async () => {
    await hydrateProfile(user);
  }, [hydrateProfile, user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      profile,
      loading,
      isFirstTimeUser,
      authError,
      clearAuthError,
      markOnboarded,
      signIn,
      signUp,
      signOut,
      deleteAccount,
      completeQuietTime,
      refreshProfile,
    }),
    [
      session,
      user,
      profile,
      loading,
      isFirstTimeUser,
      authError,
      clearAuthError,
      markOnboarded,
      signIn,
      signUp,
      signOut,
      deleteAccount,
      completeQuietTime,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}