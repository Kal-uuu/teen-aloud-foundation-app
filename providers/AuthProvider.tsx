// providers/AuthProvider.tsx
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session, User } from '@supabase/supabase-js';
import {
  UserProfile,
  FALLBACK_PROFILE,
  ONBOARDED_STORAGE_KEY,
  deleteMyAccount,
  fetchMyProfile,
  signInWithEmail,
  signOutUser,
  signUpWithProfile,
  supabase,
  syncUserStreak,
} from '../services/supabase';
import { toLocalIsoDate } from '../utils/localDate';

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
  updateStreak: (nextStreak: number) => Promise<void>;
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

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const markOnboarded = useCallback(async () => {
    await AsyncStorage.setItem(ONBOARDED_STORAGE_KEY, 'true');
    setIsFirstTimeUser(false);
  }, []);

  const hydrateProfile = useCallback(async (activeUser: User | null) => {
    const resolved = await fetchMyProfile(activeUser);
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
        setProfile(FALLBACK_PROFILE);
      }

      if (mounted) setLoading(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (_event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        if (nextSession?.user) {
          await AsyncStorage.setItem(ONBOARDED_STORAGE_KEY, 'true');
          setIsFirstTimeUser(false);
        }
        await hydrateProfile(nextSession?.user ?? null);
        if (mounted) setLoading(false);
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
    setProfile(FALLBACK_PROFILE);
  }, []);

  const deleteAccount = useCallback(async () => {
    setAuthError(null);
    const { error } = await deleteMyAccount();
    if (error) {
      return { ok: false, error };
    }
    setSession(null);
    setUser(null);
    setProfile(FALLBACK_PROFILE);
    return { ok: true };
  }, []);

  const updateStreak = useCallback(
    async (nextStreak: number) => {
      const safeStreak = Math.max(0, nextStreak);
      setProfile((prev) => ({
        ...prev,
        current_streak: safeStreak,
        longest_streak: Math.max(prev.longest_streak ?? 0, safeStreak),
        last_quiet_time_date: toLocalIsoDate(),
      }));

      await syncUserStreak(user?.id ?? null, safeStreak);
    },
    [user?.id]
  );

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
      updateStreak,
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
      updateStreak,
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