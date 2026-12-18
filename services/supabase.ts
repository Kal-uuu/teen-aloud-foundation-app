// services/supabase.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, Session, User } from '@supabase/supabase-js';
import { toLocalIsoDate } from '../utils/localDate';

const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://your-project.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  'your-anon-key';

export const ONBOARDED_STORAGE_KEY = 'teens_aloud_has_onboarded_v1';

export const isSupabaseConfigured =
  !SUPABASE_URL.includes('your-project') &&
  !SUPABASE_ANON_KEY.includes('your-anon-key');

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// ==========================================
// 0. AUTH & USER PROFILE SYNC
// ==========================================
export interface UserProfile {
  id: string;
  username: string; // stored without '@' in DB, displayed with '@'
  display_name: string;
  avatar_url?: string;
  current_streak: number;
  longest_streak?: number;
  last_quiet_time_date?: string; // 'YYYY-MM-DD'
}

// Shown while signed out. Must not look like a real member: store reviewers
// see this first, and a made-up person with a streak reads as fake data.
export const FALLBACK_PROFILE: UserProfile = {
  id: 'local-guest',
  username: 'guest',
  display_name: 'friend',
  current_streak: 0,
  longest_streak: 0,
};

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/^@+/, '');
}

/**
 * Uses the is_username_available() RPC (supabase/migrations/*_signup_hardening.sql)
 * because signed-out users can't read profiles under RLS — a direct select
 * always came back empty, so every username looked free.
 * Returns null when the check itself fails (offline, RPC missing), so the
 * caller can carry on and let the sign-up trigger handle clashes.
 */
export async function isUsernameAvailable(username: string): Promise<boolean | null> {
  const clean = normalizeUsername(username);
  if (!/^[a-z0-9_]{3,20}$/.test(clean) || !isSupabaseConfigured) {
    return false;
  }

  const { data, error } = await supabase.rpc('is_username_available', {
    candidate: clean,
  });

  if (error || typeof data !== 'boolean') return null;
  return data;
}

/** Turns auth/API errors into something a teen can act on. */
export function friendlyAuthError(error: { message?: string; status?: number } | null): string {
  const msg = error?.message ?? '';
  if (error?.status === 429 || /rate limit|too many/i.test(msg)) {
    return 'Lots of people are signing up right now. Please wait a minute and try again.';
  }
  if (/already registered|already exists/i.test(msg)) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (/invalid login credentials/i.test(msg)) {
    return 'Email or password is incorrect.';
  }
  if (error?.status === 0 || /network|fetch/i.test(msg)) {
    return 'No connection. Check your internet and try again.';
  }
  if ((error?.status ?? 0) >= 500 || /database error/i.test(msg)) {
    return 'Something went wrong on our side. Please try again in a moment.';
  }
  return msg || 'Something went wrong. Please try again.';
}

export async function getCurrentSession(): Promise<Session | null> {
  if (!isSupabaseConfigured) return null;
  const { data } = await supabase.auth.getSession();
  return data.session ?? null;
}

export async function fetchMyProfile(user: User | null): Promise<UserProfile> {
  if (!user || !isSupabaseConfigured) {
    return FALLBACK_PROFILE;
  }

  const { data, error } = await supabase
    .from('profiles')
    .select(
      'id, username, display_name, avatar_url, current_streak, longest_streak, last_quiet_time_date'
    )
    .eq('id', user.id)
    .single();

  if (error || !data) {
    const fallbackHandle =
      normalizeUsername(
        (user.user_metadata?.username as string) ||
          user.email?.split('@')[0] ||
          'teen_member'
      ) || 'teen_member';

    return {
      id: user.id,
      username: fallbackHandle,
      display_name:
        (user.user_metadata?.display_name as string) ||
        fallbackHandle.charAt(0).toUpperCase() + fallbackHandle.slice(1),
      avatar_url: `https://api.dicebear.com/9.x/avataaars/png?seed=${encodeURIComponent(
        fallbackHandle
      )}`,
      current_streak: 1,
      longest_streak: 1,
      last_quiet_time_date: toLocalIsoDate(),
    };
  }

  return data as UserProfile;
}

export async function signUpWithProfile(params: {
  email: string;
  password: string;
  displayName: string;
  username: string;
}): Promise<{ error?: string; needsEmailConfirm?: boolean }> {
  const cleanHandle = normalizeUsername(params.username);
  if (!/^[a-z0-9_]{3,20}$/.test(cleanHandle)) {
    return {
      error: 'Username must be 3–20 characters (letters, numbers, or underscores).',
    };
  }
  if (!params.email.trim() || params.password.length < 6) {
    return { error: 'Enter a valid email and a password of at least 6 characters.' };
  }

  if (!isSupabaseConfigured) {
    return {
      error: 'Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY first.',
    };
  }

  // Ensure unique @username before creating the auth user. If two people grab
  // the same name at the same instant, the handle_new_user trigger gives the
  // second one a numbered variant instead of failing the sign-up.
  const available = await isUsernameAvailable(cleanHandle);
  if (available === false) {
    return { error: `@${cleanHandle} is already taken. Choose another username.` };
  }

  const displayName = params.displayName.trim() || cleanHandle;
  const { data, error } = await supabase.auth.signUp({
    email: params.email.trim(),
    password: params.password,
    options: {
      data: {
        username: cleanHandle,
        display_name: displayName,
      },
    },
  });

  if (error) {
    return { error: friendlyAuthError(error) };
  }

  // The handle_new_user trigger already created the profile (and picked the
  // final username). Only fill in today's date — never re-send the username,
  // which would fail if the trigger had to give this user a numbered variant.
  if (data.user && data.session) {
    await supabase
      .from('profiles')
      .update({ last_quiet_time_date: toLocalIsoDate() })
      .eq('id', data.user.id);
  }

  return { needsEmailConfirm: !data.session };
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ error?: string }> {
  if (!isSupabaseConfigured) {
    return {
      error: 'Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY first.',
    };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    return { error: friendlyAuthError(error) };
  }

  return {};
}

export async function signOutUser(): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase.auth.signOut();
}

/**
 * Permanently deletes the signed-in user's account via the `delete-account`
 * Edge Function (deleting auth users needs the admin API, so it can't run here).
 * Profile and friend streak rows are removed by ON DELETE CASCADE.
 * Required by App Store guideline 5.1.1(v) and Google Play's deletion policy.
 */
export async function deleteMyAccount(): Promise<{ error?: string }> {
  if (!isSupabaseConfigured) {
    return { error: 'Account service is not configured.' };
  }

  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) {
    return { error: 'Please sign in again, then delete your account.' };
  }

  const { error } = await supabase.functions.invoke('delete-account', {
    method: 'POST',
  });

  if (error) {
    return {
      error: 'Could not delete your account. Check your connection and try again.',
    };
  }

  // The user no longer exists on the server; just clear the local session.
  await supabase.auth.signOut({ scope: 'local' });
  return {};
}

export async function syncUserStreak(
  userId: string | null,
  currentStreak: number
): Promise<void> {
  if (!userId || !isSupabaseConfigured || userId.startsWith('local-')) return;

  const todayIso = toLocalIsoDate();
  const { data: existing } = await supabase
    .from('profiles')
    .select('longest_streak')
    .eq('id', userId)
    .maybeSingle();

  const nextLongest = Math.max(existing?.longest_streak ?? 0, currentStreak);

  await supabase
    .from('profiles')
    .update({
      current_streak: currentStreak,
      longest_streak: nextLongest,
      last_quiet_time_date: todayIso,
    })
    .eq('id', userId);
}

// ==========================================
// 1. DAILY DEVOTIONALS (Table: devotionals)
// ==========================================
export interface DevotionalEntry {
  id: string;
  publish_date: string; // 'YYYY-MM-DD'
  title: string;
  author: string;
  scripture_reference: string;
  scripture_text: string;
  insight_body: string;
  prayer_text: string;
}

export const FALLBACK_DEVOTIONAL: DevotionalEntry = {
  id: 'dev-2026-11-28',
  publish_date: '2026-11-28',
  title: 'Rooted in His purpose',
  author: 'KK Baidoo',
  scripture_reference: 'PROVERBS 3:5 • NIV',
  scripture_text:
    '“Trust in the Lord with all your heart and lean not on your own understanding.”',
  insight_body:
    "You don't need the whole map to take the next step. Let God lead the ordinary moments today. His purpose grows in your daily yes.",
  prayer_text:
    'Father, quiet the noise around me. Help me trust Your direction and walk in Your purpose. Amen.',
};

export async function fetchDevotionalByDate(dateStr: string): Promise<DevotionalEntry> {
  try {
    if (!isSupabaseConfigured) {
      return { ...FALLBACK_DEVOTIONAL, publish_date: dateStr };
    }
    const { data, error } = await supabase
      .from('devotionals')
      .select('*')
      .eq('publish_date', dateStr)
      .single();

    if (error || !data) {
      return { ...FALLBACK_DEVOTIONAL, publish_date: dateStr };
    }
    return data as DevotionalEntry;
  } catch {
    return { ...FALLBACK_DEVOTIONAL, publish_date: dateStr };
  }
}

// ==========================================
// 2. PODCASTS & SERMONS (Tables: topics & media_items)
// ==========================================
export interface TopicItem {
  id: string;
  name: string;
  section_type: 'podcast' | 'sermon';
  description?: string;
}

export interface MediaItem {
  id: string;
  section_type: 'podcast' | 'sermon';
  topic_id: string;
  topic_name?: string;
  episode_label?: string;
  title: string;
  speaker: string;
  scripture_ref?: string;
  description: string;
  audio_url: string;
  duration_seconds: number;
  published_at: string;
}

export const FALLBACK_PODCAST_TOPICS: TopicItem[] = [
  { id: 'all', name: 'All', section_type: 'podcast' },
  { id: 'top-faith', name: 'Faith', section_type: 'podcast' },
  { id: 'top-purpose', name: 'Purpose', section_type: 'podcast' },
  { id: 'top-campus', name: 'Campus Life', section_type: 'podcast' },
  { id: 'top-purity', name: 'Purity', section_type: 'podcast' },
];

export const FALLBACK_SERMON_TOPICS: TopicItem[] = [
  { id: 'all', name: 'All', section_type: 'sermon' },
  { id: 'ser-rock', name: 'Built on the Rock', section_type: 'sermon', description: 'FAITH' },
  { id: 'ser-more', name: 'Made for More', section_type: 'sermon', description: 'PURPOSE' },
];

export const FALLBACK_PODCASTS: MediaItem[] = [
  {
    id: 'pod-33',
    section_type: 'podcast',
    topic_id: 'top-faith',
    topic_name: 'Faith',
    episode_label: 'EP. 33',
    title: 'Faith in the in-between',
    speaker: 'KK Baidoo',
    description: 'Trusting God in the waiting',
    audio_url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    duration_seconds: 1458,
    published_at: '2026-11-27',
  },
  {
    id: 'pod-27',
    section_type: 'podcast',
    topic_id: 'top-purpose',
    topic_name: 'Purpose',
    episode_label: 'EP. 27',
    title: "Your purpose isn't on pause",
    speaker: 'KK Baidoo',
    description: 'Stewarding your current season well',
    audio_url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    duration_seconds: 1260,
    published_at: '2026-11-20',
  },
  {
    id: 'pod-26',
    section_type: 'podcast',
    topic_id: 'top-campus',
    topic_name: 'Campus Life',
    episode_label: 'EP. 26',
    title: 'Standing out on campus',
    speaker: 'KK Baidoo',
    description: 'Living boldly for Christ in school',
    audio_url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
    duration_seconds: 1140,
    published_at: '2026-11-13',
  },
];

export const FALLBACK_SERMONS: MediaItem[] = [
  {
    id: 'ser-01',
    section_type: 'sermon',
    topic_id: 'ser-rock',
    topic_name: 'Built on the Rock',
    episode_label: 'PART 01',
    title: 'A faith that stands',
    speaker: 'KK Baidoo',
    scripture_ref: 'Matthew 7:24–27',
    description: 'Building your life on unshakable truth.',
    audio_url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    duration_seconds: 2145,
    published_at: '2026-11-26',
  },
  {
    id: 'ser-02',
    section_type: 'sermon',
    topic_id: 'ser-more',
    topic_name: 'Made for More',
    episode_label: 'PART 02',
    title: 'Made for more',
    speaker: 'KK Baidoo',
    scripture_ref: 'Ephesians 2:10',
    description: 'Your gifts are meant to serve, not impress.',
    audio_url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    duration_seconds: 1980,
    published_at: '2026-11-19',
  },
];

export async function fetchMediaBySection(section: 'podcast' | 'sermon') {
  const defaultTopics =
    section === 'podcast' ? FALLBACK_PODCAST_TOPICS : FALLBACK_SERMON_TOPICS;
  const defaultItems =
    section === 'podcast' ? FALLBACK_PODCASTS : FALLBACK_SERMONS;

  try {
    if (!isSupabaseConfigured) {
      return { topics: defaultTopics, items: defaultItems };
    }

    const [topicsRes, mediaRes] = await Promise.all([
      supabase
        .from('topics')
        .select('*')
        .eq('section_type', section)
        .order('sort_order', { ascending: true }),
      supabase
        .from('media_items')
        .select('*, topics(name)')
        .eq('section_type', section)
        .order('published_at', { ascending: false }),
    ]);

    const topics: TopicItem[] = [
      { id: 'all', name: 'All', section_type: section },
      ...((topicsRes.data as TopicItem[]) || []),
    ];

    const items: MediaItem[] = (mediaRes.data || []).map((row: any, idx: number) => ({
      ...row,
      topic_name: row.topics?.name || 'General',
      episode_label:
        section === 'podcast'
          ? `EP. ${mediaRes.data!.length - idx}`
          : `PART 0${idx + 1}`,
    }));

    return {
      topics: topics.length > 1 ? topics : defaultTopics,
      items: items.length > 0 ? items : defaultItems,
    };
  } catch {
    return { topics: defaultTopics, items: defaultItems };
  }
}

// ==========================================
// 3. FRIEND STREAKS (Table: friend_streaks & profiles)
// ==========================================
export interface FriendStreakEntry {
  id: string;
  username: string; // displayed with '@'
  display_name: string;
  avatar_url: string;
  shared_streak: number;
  status: 'accepted' | 'pending';
}

export async function fetchFriendStreaks(
  userId: string | null
): Promise<FriendStreakEntry[]> {
  if (!userId || !isSupabaseConfigured || userId.startsWith('local-')) {
    return [];
  }

  const { data, error } = await supabase
    .from('friend_streaks')
    .select(
      `
      id,
      user_a,
      user_b,
      shared_streak,
      status,
      friend_a:profiles!friend_streaks_user_a_fkey (
        id,
        username,
        display_name,
        avatar_url
      ),
      friend_b:profiles!friend_streaks_user_b_fkey (
        id,
        username,
        display_name,
        avatar_url
      )
    `
    )
    .or(`user_a.eq.${userId},user_b.eq.${userId}`);

  if (error || !data) {
    return [];
  }

  return data.map((row: any) => {
    const otherProfile = row.user_a === userId ? row.friend_b : row.friend_a;
    const handle = normalizeUsername(otherProfile?.username || 'friend');
    return {
      id: row.id,
      username: `@${handle}`,
      display_name: otherProfile?.display_name || handle,
      avatar_url:
        otherProfile?.avatar_url ||
        `https://api.dicebear.com/9.x/avataaars/png?seed=${encodeURIComponent(handle)}`,
      shared_streak: row.shared_streak ?? 1,
      status: row.status === 'pending' ? 'pending' : 'accepted',
    };
  });
}

export async function addFriendStreakByUsername(
  currentUserId: string | null,
  rawHandle: string
): Promise<{ friend?: FriendStreakEntry; error?: string }> {
  const cleaned = normalizeUsername(rawHandle);
  if (!/^[a-z0-9_]{3,20}$/.test(cleaned)) {
    return { error: 'Enter a valid username (3–20 letters, numbers, or _).' };
  }

  const formattedHandle = `@${cleaned}`;

  if (!isSupabaseConfigured || !currentUserId || currentUserId.startsWith('local-')) {
    return {
      error: 'Sign in to your Teens Aloud account before adding a friend streak.',
    };
  }

  // 1. Case-insensitive lookup on public.profiles
  const { data: targetProfile, error: profileErr } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url, current_streak')
    .ilike('username', cleaned)
    .maybeSingle();

  if (profileErr) {
    return { error: `Lookup failed: ${profileErr.message}` };
  }

  if (!targetProfile) {
    return { error: `No Teens Aloud member found with ${formattedHandle}.` };
  }

  if (targetProfile.id === currentUserId) {
    return { error: 'You cannot add your own @username as a friend streak.' };
  }

  // 2. Check if a friend streak already exists in either direction (user_a <-> user_b)
  const { data: existingPair } = await supabase
    .from('friend_streaks')
    .select('id')
    .or(
      `and(user_a.eq.${currentUserId},user_b.eq.${targetProfile.id}),and(user_a.eq.${targetProfile.id},user_b.eq.${currentUserId})`
    )
    .maybeSingle();

  if (existingPair) {
    return { error: `${formattedHandle} is already in your Friend Streaks.` };
  }

  // 3. Insert new friend streak row
  const { data: inserted, error: insertErr } = await supabase
    .from('friend_streaks')
    .insert({
      user_a: currentUserId,
      user_b: targetProfile.id,
      shared_streak: 1,
      status: 'accepted',
    })
    .select('id, shared_streak, status')
    .single();

  if (insertErr) {
    return {
      error: insertErr.message.includes('duplicate')
        ? `${formattedHandle} is already in your Friend Streaks.`
        : insertErr.message,
    };
  }

  return {
    friend: {
      id: inserted?.id || `fr-${Date.now()}`,
      username: `@${targetProfile.username}`,
      display_name: targetProfile.display_name,
      avatar_url:
        targetProfile.avatar_url ||
        `https://api.dicebear.com/9.x/avataaars/png?seed=${encodeURIComponent(
          targetProfile.username
        )}`,
      shared_streak: inserted?.shared_streak ?? 1,
      status: inserted?.status === 'pending' ? 'pending' : 'accepted',
    },
  };
}