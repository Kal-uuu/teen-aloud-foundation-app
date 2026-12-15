// app/(tabs)/notes.tsx
import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  Modal,
  TextInput,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { toLocalIsoDate } from '../../utils/localDate';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Flame,
  Check,
  Plus,
  ChevronRight,
  X,
  CheckCircle2,
} from 'lucide-react-native';
import { useAuth } from '../../providers/AuthProvider';
import { ThemeToggleButton } from '../../components/ThemeToggleButton';
import { Tactile3DButton } from '../../components/Tactile3DButton';
import { NoteSection, getTimelineNotes, TimelineNoteItem } from '../../db/notesDb';
import {
  FriendStreakEntry,
  fetchFriendStreaks,
  addFriendStreakByUsername,
} from '../../services/supabase';

// The last 7 days ending today, ticked when they fall inside the current
// streak (which ends on last_quiet_time_date).
function getStreakDays(currentStreak: number, lastQuietTimeDate?: string) {
  const labels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const streakEnd = lastQuietTimeDate ? new Date(lastQuietTimeDate + 'T12:00:00') : null;
  const streakStart = streakEnd ? new Date(streakEnd) : null;
  if (streakStart) streakStart.setDate(streakStart.getDate() - (currentStreak - 1));

  return Array.from({ length: 7 }).map((_, idx) => {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - (6 - idx));
    const done =
      currentStreak > 0 && !!streakStart && !!streakEnd && d >= streakStart && d <= streakEnd;
    return { key: toLocalIsoDate(d), label: labels[d.getDay()], done };
  });
}

type FilterTab = 'all' | NoteSection;

function formatGroupDate(isoDate: string) {
  const d = new Date(isoDate + 'T12:00:00');
  if (isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function NotesScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const db = useSQLiteContext();
  const { user, profile } = useAuth();
  const todayIso = toLocalIsoDate();

  const [friends, setFriends] = useState<FriendStreakEntry[]>([]);
  const streakDays = getStreakDays(profile.current_streak, profile.last_quiet_time_date);
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [notes, setNotes] = useState<TimelineNoteItem[]>([]);

  // Add Friend Modal state
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [usernameInput, setUsernameInput] = useState('');
  const [friendError, setFriendError] = useState('');
  const [friendSuccess, setFriendSuccess] = useState('');
  const [isAddingFriend, setIsAddingFriend] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    fetchFriendStreaks(user?.id ?? null).then((list) => {
      if (active) setFriends(list);
    });
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const loadNotes = useCallback(async () => {
    const sectionArg = activeFilter === 'all' ? undefined : activeFilter;
    const rows = await getTimelineNotes(db, sectionArg);
    setNotes(rows);
  }, [db, activeFilter]);

  useFocusEffect(
    useCallback(() => {
      loadNotes();
    }, [loadNotes])
  );

  // Group timeline entries by entry_date ('2026-11-27' -> 'Nov 27, 2026')
  const groupedNotes = React.useMemo(() => {
    const map = new Map<string, TimelineNoteItem[]>();
    for (const item of notes) {
      const existing = map.get(item.entry_date) || [];
      existing.push(item);
      map.set(item.entry_date, existing);
    }
    return Array.from(map.entries());
  }, [notes]);

  const closeAddModal = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    setAddModalVisible(false);
    setFriendError('');
    setFriendSuccess('');
  };

  const handleAddFriend = async () => {
    if (isAddingFriend) return;
    setFriendError('');
    setFriendSuccess('');
    setIsAddingFriend(true);

    const result = await addFriendStreakByUsername(user?.id ?? null, usernameInput);
    setIsAddingFriend(false);

    if (result.error || !result.friend) {
      setFriendError(result.error || 'Could not add friend.');
      return;
    }

    const exists = friends.some(
      (f) => f.username.toLowerCase() === result.friend!.username.toLowerCase()
    );
    if (exists) {
      setFriendError(`${result.friend.username} is already in your Friend Streaks.`);
      return;
    }

    const addedFriend = result.friend;
    setFriends((prev) => [...prev, addedFriend]);
    setUsernameInput('');
    setFriendSuccess(
      `Added ${addedFriend.display_name} (${addedFriend.username})! Friend streak started.`
    );

    closeTimerRef.current = setTimeout(() => {
      setAddModalVisible(false);
      setFriendSuccess('');
    }, 1500);
  };

  const renderSectionBadge = (section: NoteSection, label: string) => {
    if (section === 'devotional') {
      return (
        <View className="self-start px-2.5 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30">
          <Text className="text-[9px] font-extrabold tracking-widest text-sky-400">
            {label}
          </Text>
        </View>
      );
    }
    if (section === 'podcast') {
      return (
        <View className="self-start px-2.5 py-0.5 rounded-md bg-teal-500/15 border border-teal-500/30">
          <Text className="text-[9px] font-extrabold tracking-widest text-teal-300">
            {label}
          </Text>
        </View>
      );
    }
    return (
      <View className="self-start px-2.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30">
        <Text className="text-[9px] font-extrabold tracking-widest text-amber-400">
          {label}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F7FAFC] dark:bg-[#05080F]">
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 44 }}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <View className="flex-row items-center justify-between w-full">
          <Text
            numberOfLines={1}
            className="flex-1 pr-3 text-[10px] font-extrabold tracking-widest text-slate-500 dark:text-slate-400"
          >
            TEENS ALOUD / YOUR FAITH JOURNEY
          </Text>
          <View className="shrink-0">
            <ThemeToggleButton />
          </View>
        </View>

        <Text className="text-[28px] font-extrabold text-slate-900 dark:text-white mt-1 tracking-tight">
          My Dated Notes
        </Text>
        <Text className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
          Small moments. A growing faith.
        </Text>

        {/* 3D GRADIENT QUIET TIME STREAK CARD */}
        <View className="mt-4 bg-[#692F05] rounded-[24px] pb-[4px]">
          <LinearGradient
            colors={['#0C85C7', '#1B6CA8', '#EF8324']}
            start={{ x: 0, y: 0.2 }}
            end={{ x: 1, y: 0.85 }}
            style={{
              borderRadius: 22,
              padding: 18,
              borderTopWidth: 1,
              borderTopColor: 'rgba(255,255,255,0.3)',
            }}
          >
            <View className="flex-row justify-between items-start">
              <View>
                <Text className="text-[10px] font-extrabold tracking-widest text-white/85">
                  QUIET TIME STREAK
                </Text>
                <View className="flex-row items-baseline gap-2 mt-1">
                  <Text className="text-4xl font-black text-white">
                    {profile.current_streak}
                  </Text>
                  <Text className="text-lg font-bold text-white/95">day streak</Text>
                </View>
                <Text className="text-xs font-medium text-white/85 mt-1">
                  Keep making room for what matters.
                </Text>
              </View>

              <View className="w-11 h-11 rounded-full bg-white/15 border border-white/25 items-center justify-center">
                <Flame size={22} color="#FFFFFF" />
              </View>
            </View>

            {/* 7 Checkmark Day Circles */}
            <View className="flex-row items-center justify-between mt-4">
              {streakDays.map((d) => (
                <View key={d.key} className="flex-row items-center gap-1.5">
                  <View
                    className={`w-6 h-6 rounded-full items-center justify-center ${
                      d.done
                        ? 'bg-[#081F36] border border-sky-400/50'
                        : 'bg-[#081F36]/60 border border-white/25'
                    }`}
                  >
                    {d.done && <Check size={12} color="#38BDF8" strokeWidth={3} />}
                  </View>
                  <Text className="text-[11px] font-bold text-white/90">{d.label}</Text>
                </View>
              ))}
            </View>
          </LinearGradient>
        </View>

        {/* FRIEND STREAKS HEADER + "+ ADD FRIEND" 3D BUTTON */}
        <View className="flex-row justify-between items-center mt-5 mb-3">
          <Text className="text-[16px] font-extrabold text-slate-900 dark:text-white">
            Friend Streaks
          </Text>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              setFriendError('');
              setFriendSuccess('');
              setAddModalVisible(true);
            }}
            className="bg-[#7A3806] rounded-full pb-[2.5px]"
          >
            <LinearGradient
              colors={['#0C85C7', '#EF8324']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                paddingHorizontal: 14,
                paddingVertical: 7,
                borderRadius: 999,
                borderTopWidth: 1,
                borderTopColor: 'rgba(255,255,255,0.35)',
              }}
            >
              <Plus size={13} color="#FFFFFF" strokeWidth={2.8} />
              <Text className="text-xs font-extrabold text-white">Add Friend</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* FRIEND STREAK CARDS ROW */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 10 }}
        >
          {friends.length === 0 && (
            <View className="rounded-2xl px-4 py-3.5 bg-white dark:bg-[#0B121F] border border-dashed border-slate-300 dark:border-slate-700">
              <Text className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {user
                  ? 'No friend streaks yet. Tap “Add Friend” to start one.'
                  : 'Sign in to start friend streaks.'}
              </Text>
            </View>
          )}
          {friends.map((friend) => (
            <View
              key={friend.id}
              className="w-[114px] rounded-2xl p-3 items-center bg-white dark:bg-[#0B121F] border border-slate-200 dark:border-slate-800/90 border-b-4 border-b-slate-300 dark:border-b-black"
            >
              <Image
                source={{ uri: friend.avatar_url }}
                className="w-12 h-12 rounded-full bg-slate-800"
              />
              <Text
                numberOfLines={1}
                className="text-xs font-bold text-slate-700 dark:text-slate-300 mt-2"
              >
                {friend.username}
              </Text>

              <View className="bg-[#7A3806] rounded-full pb-[2px] mt-2">
                <LinearGradient
                  colors={['#0C85C7', '#EF8324']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: 10,
                    paddingVertical: 3,
                    borderRadius: 999,
                  }}
                >
                  <Flame size={11} color="#FFFFFF" fill="#FFFFFF" />
                  <Text className="text-xs font-extrabold text-white">
                    {friend.shared_streak}
                  </Text>
                </LinearGradient>
              </View>
            </View>
          ))}
        </ScrollView>

        {/* FILTER TABS: All | Devotional | Podcast | Sermon */}
        <View className="flex-row items-center justify-between mt-5 p-1 rounded-2xl bg-slate-200/70 dark:bg-[#0B121F] border border-slate-300/60 dark:border-slate-800/80">
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'devotional', label: 'Devotional' },
              { key: 'podcast', label: 'Podcast' },
              { key: 'sermon', label: 'Sermon' },
            ] as { key: FilterTab; label: string }[]
          ).map((tab) => {
            const isSelected = activeFilter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setActiveFilter(tab.key)}
                className={`flex-1 py-2 rounded-xl items-center ${
                  isSelected
                    ? 'bg-white dark:bg-[#131E33] border border-slate-200 dark:border-slate-700/70'
                    : ''
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    isSelected
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* CHRONOLOGICAL DATED NOTES TIMELINE */}
        <View className="mt-5 gap-5">
          {groupedNotes.length === 0 && (
            <Text className="text-xs font-medium text-center text-slate-500 dark:text-slate-400 py-6">
              No notes yet. Notes you write during your quiet time will show up here.
            </Text>
          )}
          {groupedNotes.map(([dateStr, items]) => {
            const isToday = dateStr === todayIso;
            return (
              <View key={dateStr}>
                <View className="flex-row justify-between items-center mb-2.5">
                  <Text className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {formatGroupDate(dateStr)}
                  </Text>
                  {isToday && (
                    <Text className="text-[10px] font-extrabold tracking-widest text-sky-500 dark:text-sky-400">
                      TODAY
                    </Text>
                  )}
                </View>

                <View className="gap-3">
                  {items.map((note, idx) => {
                    const dotColor =
                      note.section_type === 'sermon'
                        ? 'bg-amber-500'
                        : 'bg-sky-400';

                    return (
                      <View key={note.id} className="flex-row items-stretch gap-3">
                        {/* Left Timeline Dot + Connector Line */}
                        <View className="items-center pt-4 w-3">
                          <View className={`w-2.5 h-2.5 rounded-full ${dotColor}`} />
                          {idx < items.length - 1 && (
                            <View className="w-[1px] flex-1 bg-slate-700/60 mt-1.5" />
                          )}
                        </View>

                        {/* 3D Note Card */}
                        <View className="flex-1 rounded-2xl p-3.5 bg-white dark:bg-[#0B121F] border border-slate-200 dark:border-slate-800/90 border-b-4 border-b-slate-300 dark:border-b-black">
                          <View className="flex-row justify-between items-center mb-1.5">
                            {renderSectionBadge(note.section_type, note.badge_label)}
                            <Text className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                              {note.time_label}
                            </Text>
                          </View>

                          <Text className="text-[15px] font-extrabold text-slate-900 dark:text-white">
                            {note.title}
                          </Text>
                          <Text
                            numberOfLines={1}
                            className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1"
                          >
                            {note.preview}
                          </Text>
                        </View>

                        <View className="justify-center">
                          <ChevronRight size={16} color="#475569" />
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* ADD FRIEND BY UNIQUE @USERNAME MODAL */}
      <Modal
        visible={addModalVisible}
        transparent
        animationType="fade"
        onRequestClose={closeAddModal}
      >
        <View className="flex-1 bg-black/75 justify-center px-5">
          <View className="rounded-3xl p-5 bg-white dark:bg-[#0D1624] border border-slate-200 dark:border-slate-800 border-b-4 border-b-slate-300 dark:border-b-black">
            <View className="flex-row justify-between items-center">
              <Text className="text-lg font-extrabold text-slate-900 dark:text-white">
                Add Friend Streak
              </Text>
              <TouchableOpacity onPress={closeAddModal}>
                <X size={20} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            <Text className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Enter a friend&apos;s unique @username to start a shared Quiet Time streak.
            </Text>

            <View className="mt-4 flex-row items-center px-3.5 rounded-xl bg-slate-100 dark:bg-[#111B2E] border-2 border-sky-500/70 dark:border-sky-400/70">
              <Text className="text-base font-extrabold text-[#0C85C7] dark:text-sky-400 mr-1.5">
                @
              </Text>
              <TextInput
                value={usernameInput}
                onChangeText={(val) => {
                  setUsernameInput(val.replace(/^@+/, ''));
                  setFriendError('');
                  setFriendSuccess('');
                }}
                placeholder="kwame_taf"
                placeholderTextColor={isDark ? '#94A3B8' : '#64748B'}
                selectionColor={isDark ? '#38BDF8' : '#0C85C7'}
                autoCapitalize="none"
                autoCorrect={false}
                autoFocus
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  fontSize: 15,
                  fontWeight: '700',
                  color: isDark ? '#FFFFFF' : '#0F172A',
                }}
              />
            </View>

            {friendError ? (
              <Text className="text-xs font-semibold text-amber-500 mt-2">
                {friendError}
              </Text>
            ) : null}

            {friendSuccess ? (
              <View className="flex-row items-center gap-2 mt-2.5 px-3 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40">
                <CheckCircle2 size={16} color="#10B981" />
                <Text className="flex-1 text-xs font-bold text-emerald-400">
                  {friendSuccess}
                </Text>
              </View>
            ) : null}

            <View className="mt-4">
              <Tactile3DButton
                title={
                  friendSuccess
                    ? 'Added!'
                    : isAddingFriend
                    ? 'Adding...'
                    : 'Start Friend Streak'
                }
                disabled={isAddingFriend || Boolean(friendSuccess)}
                onPress={handleAddFriend}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}