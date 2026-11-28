// providers/AuthProvider.tsx
import { Session, User } from '@supabase/supabase-js';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
    FALLBACK_PROFILE,
    UserProfile,
    fetchMyProfile,
    getCurrentSession,
    signInWithEmail,
    signOutUser,
    signUpWithProfile,
    supabase,
    syncUserStreak,
} from '../services/supabase';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (params: {
    email: string;
    password: string;
    displayName: string;
    username: string;
  }) => Promise<{ error?: string; needsEmailConfirm?: boolean }>;
  signOut: () => Promise<void>;
  updateStreak: (nextStreak: number) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  session: null,
  user: null,
  profile: FALLBACK_PROFILE,
  loading: true,
  signIn: async () => ({}),
  signUp: async () => ({}),
  signOut: async () => {},
  updateStreak: async () => {},
  refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile>(FALLBACK_PROFILE);
  const [loading, setLoading] = useState(true);

  const loadUserAndProfile = useCallback(async (activeSession: Session | null) => {
    setSession(activeSession);
    const currentUser = activeSession?.user ?? null;
    setUser(currentUser);
    const prof = await fetchMyProfile(currentUser);
    setProfile(prof);
    setLoading(false);
  }, []);

  useEffect(() => {
    let mounted = true;

    getCurrentSession().then((initialSession) => {
      if (mounted) loadUserAndProfile(initialSession);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) loadUserAndProfile(nextSession);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadUserAndProfile]);

  const signIn = async (email: string, password: string) => {
    const res = await signInWithEmail(email, password);
    if (!res.error) {
      const s = await getCurrentSession();
      await loadUserAndProfile(s);
    }
    return res;
  };

  const signUp = async (params: {
    email: string;
    password: string;
    displayName: string;
    username: string;
  }) => {
    const res = await signUpWithProfile(params);
    if (!res.error) {
      const s = await getCurrentSession();
      await loadUserAndProfile(s);
    }
    return res;
  };

  const signOut = async () => {
    await signOutUser();
    setSession(null);
    setUser(null);
    setProfile(FALLBACK_PROFILE);
  };

  const updateStreak = async (nextStreak: number) => {
    const todayIso = new Date().toISOString().split('T')[0];
    setProfile((prev) => ({
      ...prev,
      current_streak: nextStreak,
      last_active_date: todayIso,
    }));
    await syncUserStreak(user?.id ?? null, nextStreak);
  };

  const refreshProfile = async () => {
    const prof = await fetchMyProfile(user);
    setProfile(prof);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        signIn,
        signUp,
        signOut,
        updateStreak,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}