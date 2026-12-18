// app/(tabs)/devotional.tsx
import React, { useState, useEffect } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Share,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { toLocalIsoDate } from '../../utils/localDate';
import { LinearGradient } from 'expo-linear-gradient';
import { Flame, Calendar, ArrowRight, Share2 } from 'lucide-react-native';
import { useAuth } from '../../providers/AuthProvider';
import { AuthAccountModal } from '../../components/AuthAccountModal';
import { ThemeToggleButton } from '../../components/ThemeToggleButton';
import { Tactile3DCard } from '../../components/Tactile3DCard';
import { DatedNotePad } from '../../components/DatedNotePad';
import {
  DevotionalEntry,
  FALLBACK_DEVOTIONAL,
  fetchDevotionalByDate,
} from '../../services/supabase';

function getWeekStrip(baseDateStr: string) {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const base = new Date(baseDateStr + 'T12:00:00');
  const dayOfWeek = base.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  return Array.from({ length: 7 }).map((_, idx) => {
    const d = new Date(base);
    d.setDate(base.getDate() + mondayOffset + idx);
    return {
      iso: toLocalIsoDate(d),
      dayName: days[d.getDay()],
      dayNum: d.getDate(),
    };
  });
}

function formatHeroDate(isoDate: string) {
  return new Date(isoDate + 'T12:00:00')
    .toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
    .toUpperCase();
}

export default function DevotionalScreen() {
  const { user, profile, updateStreak } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);

  const todayIso = toLocalIsoDate();
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [devotional, setDevotional] = useState<DevotionalEntry>(FALLBACK_DEVOTIONAL);
  const [insightFontSize, setInsightFontSize] = useState(15);
  const [streakAdvancedToday, setStreakAdvancedToday] = useState(false);

  const weekDays = getWeekStrip(todayIso);

  // Until the selected day's entry arrives, `devotional` still holds another
  // day's text. Never show it (or save notes against it) under this date.
  const isLoaded = devotional.publish_date === selectedDate;

  useEffect(() => {
    let active = true;
    fetchDevotionalByDate(selectedDate).then((res) => {
      if (active && res) setDevotional(res);
    });
    return () => {
      active = false;
    };
  }, [selectedDate]);

  const handleSelectDate = (date: string) => {
    setSelectedDate(date);
    setStreakAdvancedToday(false);
  };

  const handleShareVerse = async () => {
    await Share.share({
      message: `${devotional.scripture_text} — ${devotional.scripture_reference}\n\nShared from Teens Aloud Quiet Time`,
    });
  };

  const handleNoteSaved = async () => {
    if (selectedDate === todayIso && !streakAdvancedToday) {
      setStreakAdvancedToday(true);
      await updateStreak((profile.current_streak || 0) + 1);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F7FAFC] dark:bg-[#05080F]">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          {/* TOP EYEBROW + @USERNAME + 3D STREAK + THEME TOGGLE */}
          <View className="flex-row justify-between items-center">
            <Text
              numberOfLines={1}
              className="flex-1 pr-2 text-[10px] font-bold tracking-widest text-slate-400 dark:text-slate-400"
            >
              TEENS ALOUD / QUIET TIME
            </Text>

            <View className="flex-row items-center gap-1.5 shrink-0">
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setAuthOpen(true)}
                className="px-2.5 py-1 rounded-full bg-white dark:bg-[#0D1624] border border-slate-200/90 dark:border-sky-900/70 border-b-2"
              >
                <Text className="text-[11px] font-bold text-[#0C85C7]">
                  {user ? `@${profile.username}` : 'Sign in'}
                </Text>
              </TouchableOpacity>

              <View className="bg-[#073B5C] rounded-full pb-[2px]">
                <LinearGradient
                  colors={['#0C85C7', '#EF8324']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 999,
                    borderTopWidth: 1,
                    borderTopColor: 'rgba(255,255,255,0.35)',
                  }}
                >
                  <Flame size={12} color="#FFFFFF" fill="#FFFFFF" />
                  <Text className="text-white text-xs font-extrabold">
                    {profile.current_streak}
                  </Text>
                </LinearGradient>
              </View>

              <ThemeToggleButton />
            </View>
          </View>

          {/* GREETING */}
          <Text className="text-[28px] font-extrabold text-slate-900 dark:text-white mt-1.5 tracking-tight">
            Good morning, {profile.display_name}
          </Text>

          {/* 7-DAY DATE STRIP */}
          <View className="flex-row items-center justify-between mt-4">
            {weekDays.map((item) => {
              const isSelected = item.iso === selectedDate;
              if (isSelected) {
                return (
                  <View key={item.iso} className="bg-[#7A3806] rounded-2xl pb-[3px]">
                    <LinearGradient
                      colors={['#0C85C7', '#EF8324']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{
                        alignItems: 'center',
                        paddingVertical: 8,
                        paddingHorizontal: 12,
                        borderRadius: 14,
                        borderTopWidth: 1,
                        borderTopColor: 'rgba(255,255,255,0.35)',
                      }}
                    >
                      <Text className="text-[11px] font-bold text-white mb-0.5">
                        {item.dayName}
                      </Text>
                      <Text className="text-[15px] font-extrabold text-white">
                        {item.dayNum}
                      </Text>
                    </LinearGradient>
                  </View>
                );
              }

              return (
                <TouchableOpacity
                  key={item.iso}
                  onPress={() => handleSelectDate(item.iso)}
                  className="items-center py-2 px-1.5"
                >
                  <Text className="text-[11px] font-semibold text-slate-400 mb-1">
                    {item.dayName}
                  </Text>
                  <Text className="text-[15px] font-bold text-slate-800 dark:text-slate-100">
                    {item.dayNum}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              onPress={() => handleSelectDate(todayIso)}
              className="w-9 h-9 rounded-xl bg-white dark:bg-[#0D1624] border border-slate-200 dark:border-sky-900/70 border-b-[3px] border-b-slate-300 dark:border-b-black items-center justify-center"
            >
              <Calendar size={17} color="#64748B" />
            </TouchableOpacity>
          </View>

          {!isLoaded ? (
            <ActivityIndicator
              size="large"
              color="#0C85C7"
              accessibilityLabel="Loading devotional"
              style={{ marginTop: 64 }}
            />
          ) : (
            <>
              {/* 3D GRADIENT HERO CARD */}
              <View className="mt-4 bg-[#062F4A] rounded-[24px] pb-[4px]">
                <LinearGradient
                  colors={['#0C85C7', '#1E73BE', '#EF8324']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0.9 }}
                  style={{
                    borderRadius: 22,
                    padding: 20,
                    borderTopWidth: 1,
                    borderTopColor: 'rgba(255,255,255,0.35)',
                  }}
                >
                  <Text className="text-[10px] font-extrabold text-white/85 tracking-widest">
                    {formatHeroDate(selectedDate)}
                  </Text>
                  <Text className="text-[26px] font-extrabold text-white mt-1.5 mb-4 tracking-tight">
                    {devotional.title}
                  </Text>

                  <View className="flex-row justify-between items-center">
                    <View className="bg-white px-3.5 py-1.5 rounded-full">
                      <Text className="text-xs font-extrabold text-slate-900">
                        By {devotional.author}
                      </Text>
                    </View>

                    <View className="w-9 h-9 rounded-full bg-white/20 items-center justify-center">
                      <ArrowRight size={17} color="#FFFFFF" />
                    </View>
                  </View>
                </LinearGradient>
              </View>

              {/* 01 SCRIPTURE READING */}
              <Tactile3DCard className="mt-4 !bg-[#EBF6FF] dark:!bg-[#0B192C] !border-[#C8E4FA] dark:!border-sky-800/80 !border-b-4 !border-b-[#B5D9F7] dark:!border-b-[#040B14]">
                <View className="flex-row justify-between items-center mb-2">
                  <Text className="text-[10px] font-extrabold text-[#0C85C7] dark:text-sky-400 tracking-widest">
                    01  SCRIPTURE READING
                  </Text>
                  <TouchableOpacity onPress={handleShareVerse}>
                    <Share2 size={16} color="#0C85C7" />
                  </TouchableOpacity>
                </View>

                <Text className="text-[16px] font-semibold leading-6 text-slate-900 dark:text-slate-50">
                  {devotional.scripture_text}
                </Text>

                <Text className="text-[11px] font-extrabold text-[#0C85C7] dark:text-sky-400 mt-2.5 tracking-wider">
                  {devotional.scripture_reference}
                </Text>
              </Tactile3DCard>

              {/* 02 INSIGHT WITH A- / A+ */}
              <Tactile3DCard className="mt-3.5 !bg-white dark:!bg-[#0D1624] !border-slate-200/90 dark:!border-slate-800 !border-b-4 !border-b-slate-300/90 dark:!border-b-black">
                <View className="flex-row justify-between items-center mb-2">
                  <Text className="text-[10px] font-extrabold text-slate-400 tracking-widest">
                    02  INSIGHT
                  </Text>

                  <View className="flex-row items-center rounded-lg bg-slate-100 dark:bg-[#070C14] border border-slate-200/80 dark:border-slate-800 overflow-hidden">
                    <TouchableOpacity
                      onPress={() => setInsightFontSize((s) => Math.max(13, s - 1))}
                      className="px-2.5 py-1"
                    >
                      <Text className="text-xs font-semibold text-slate-500">A-</Text>
                    </TouchableOpacity>
                    <View className="w-[1px] h-3.5 bg-slate-200 dark:bg-slate-800" />
                    <TouchableOpacity
                      onPress={() => setInsightFontSize((s) => Math.min(20, s + 1))}
                      className="px-2.5 py-1"
                    >
                      <Text className="text-xs font-extrabold text-slate-800 dark:text-white">
                        A+
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <Text
                  style={{ fontSize: insightFontSize, lineHeight: insightFontSize * 1.55 }}
                  className="text-slate-700 dark:text-slate-200"
                >
                  {devotional.insight_body}
                </Text>
              </Tactile3DCard>

              {/* 03 PRAYER */}
              <Tactile3DCard className="mt-3.5 !bg-[#FFF8F1] dark:!bg-[#1C130B] !border-[#F7DEC4] dark:!border-amber-900/70 !border-l-4 !border-l-[#EF8324] !border-b-4 !border-b-[#EAD0B3] dark:!border-b-[#0A0603]">
                <Text className="text-[10px] font-extrabold text-[#EF8324] tracking-widest mb-2">
                  03  PRAYER
                </Text>
                <Text className="text-[15px] leading-[22px] font-medium text-[#8A4614] dark:text-orange-100">
                  {devotional.prayer_text}
                </Text>
              </Tactile3DCard>

              {/* 04 DATED QUIET TIME NOTES */}
              <DatedNotePad
                sectionType="devotional"
                itemId={devotional.id}
                itemTitle={devotional.title}
                topicOrRef={devotional.scripture_reference}
                entryDate={selectedDate}
                titleLabel="Quiet Time Notes"
                onSaved={handleNoteSaved}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <AuthAccountModal visible={authOpen} onClose={() => setAuthOpen(false)} />
    </SafeAreaView>
  );
}