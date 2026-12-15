// app/(tabs)/sermons.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { toLocalIsoDate } from '../../utils/localDate';
import { Search, ArrowRight, Lock } from 'lucide-react-native';
import { ThemeToggleButton } from '../../components/ThemeToggleButton';
import { GradientAudioPlayer } from '../../components/GradientAudioPlayer';
import { DatedNotePad } from '../../components/DatedNotePad';
import {
  FALLBACK_SERMONS,
  FALLBACK_SERMON_TOPICS,
  MediaItem,
  TopicItem,
  fetchMediaBySection,
} from '../../services/supabase';

interface TopicCardMeta {
  id: string;
  eyebrow: string;
  title: string;
  countLabel: string;
  accent: 'blue' | 'orange';
}

const DEFAULT_TOPIC_CARDS: TopicCardMeta[] = [
  {
    id: 'ser-rock',
    eyebrow: 'FAITH',
    title: 'Built on\nthe Rock',
    countLabel: '6 sermons',
    accent: 'blue',
  },
  {
    id: 'ser-more',
    eyebrow: 'PURPOSE',
    title: 'Made for\nMore',
    countLabel: '4 sermons',
    accent: 'orange',
  },
];

export default function SermonsScreen() {
  const todayIso = toLocalIsoDate();

  const [topics, setTopics] = useState<TopicItem[]>(FALLBACK_SERMON_TOPICS || []);
  const [sermons, setSermons] = useState<MediaItem[]>(FALLBACK_SERMONS || []);
  const [selectedTopicId, setSelectedTopicId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeSermon, setActiveSermon] = useState<MediaItem | null>(
    FALLBACK_SERMONS?.[0] ?? null
  );

  useEffect(() => {
    let active = true;
    fetchMediaBySection('sermon').then((res) => {
      if (!active || !res) return;
      if (res.topics?.length) setTopics(res.topics);
      if (res.items?.length) {
        setSermons(res.items);
        setActiveSermon(res.items[0]);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const topicCards = useMemo<TopicCardMeta[]>(() => {
    const dbTopics = topics.filter((t) => t.id !== 'all');
    if (dbTopics.length >= 2) {
      return dbTopics.slice(0, 2).map((t, idx) => {
        const count = sermons.filter((s) => s.topic_id === t.id).length;
        const fallbackCount = idx === 0 ? 6 : 4;
        return {
          id: t.id,
          eyebrow: (t.description || t.name).split(' ')[0].toUpperCase(),
          title: t.name.replace(' on ', ' on\n').replace(' for ', ' for\n'),
          countLabel: `${count > 0 ? count : fallbackCount} sermons`,
          accent: idx === 0 ? 'blue' : 'orange',
        };
      });
    }
    return DEFAULT_TOPIC_CARDS;
  }, [topics, sermons]);

  const matchingSermons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sermons.filter((s) => {
      const matchesTopic =
        selectedTopicId === 'all' || s.topic_id === selectedTopicId;
      const matchesSearch =
        !q ||
        s.title.toLowerCase().includes(q) ||
        (s.topic_name || '').toLowerCase().includes(q) ||
        (s.scripture_ref || '').toLowerCase().includes(q);
      return matchesTopic && matchesSearch;
    });
  }, [sermons, selectedTopicId, searchQuery]);

  const handleSelectTopicCard = (topicId: string) => {
    const nextTopic = selectedTopicId === topicId ? 'all' : topicId;
    setSelectedTopicId(nextTopic);
    const match = sermons.find((s) => nextTopic === 'all' || s.topic_id === nextTopic);
    if (match) setActiveSermon(match);
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F7FAFC] dark:bg-[#05080F]">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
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
              TEENS ALOUD / GO DEEPER
            </Text>
            <View className="shrink-0">
              <ThemeToggleButton />
            </View>
          </View>

          <Text className="text-[28px] font-extrabold text-slate-900 dark:text-white mt-1 tracking-tight">
            KK Baidoo Sermons
          </Text>
          <Text className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
            Sound teaching. A stronger foundation.
          </Text>

          {/* SEARCH BAR */}
          <View className="flex-row items-center gap-2.5 mt-4 px-4 py-3 rounded-2xl bg-white dark:bg-[#0B121F] border border-slate-200 dark:border-slate-800/90 border-b-[3px] border-b-slate-300 dark:border-b-black">
            <Search size={17} color="#64748B" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search topics, series, or scripture"
              placeholderTextColor="#64748B"
              className="flex-1 text-sm text-slate-900 dark:text-slate-100"
            />
          </View>

          {/* EXPLORE BY TOPIC */}
          <View className="flex-row justify-between items-center mt-5 mb-3">
            <Text className="text-[15px] font-extrabold text-slate-900 dark:text-white">
              Explore by topic
            </Text>
            <TouchableOpacity
              onPress={() => {
                setSelectedTopicId('all');
                setSearchQuery('');
              }}
            >
              <Text className="text-xs font-bold text-sky-500 dark:text-sky-400">
                View all
              </Text>
            </TouchableOpacity>
          </View>

          <View className="flex-row gap-3">
            {topicCards.map((card) => {
              const isBlue = card.accent === 'blue';
              const isSelected = selectedTopicId === card.id;

              return (
                <TouchableOpacity
                  key={card.id}
                  activeOpacity={0.88}
                  onPress={() => handleSelectTopicCard(card.id)}
                  className="flex-1"
                >
                  <View
                    className={`rounded-2xl p-4 min-h-[136px] justify-between border border-b-4 ${
                      isSelected
                        ? isBlue
                          ? 'bg-sky-50 dark:bg-[#0B1B30] border-sky-400 border-b-[#05101F]'
                          : 'bg-orange-50 dark:bg-[#1E140A] border-amber-500 border-b-[#0F0903]'
                        : 'bg-white dark:bg-[#0B121F] border-slate-200 dark:border-slate-800/90 border-b-slate-300 dark:border-b-black'
                    }`}
                  >
                    <View>
                      <Text
                        className={`text-[10px] font-extrabold tracking-widest ${
                          isBlue
                            ? 'text-sky-500 dark:text-sky-400'
                            : 'text-amber-500 dark:text-orange-400'
                        }`}
                      >
                        {card.eyebrow}
                      </Text>
                      <Text className="text-xl font-extrabold text-slate-900 dark:text-white mt-1.5 leading-6">
                        {card.title}
                      </Text>
                    </View>

                    <View className="flex-row justify-between items-center mt-4">
                      <Text
                        className={`text-xs font-bold ${
                          isBlue
                            ? 'text-sky-500 dark:text-sky-400'
                            : 'text-amber-500 dark:text-orange-400'
                        }`}
                      >
                        {card.countLabel}
                      </Text>
                      <ArrowRight
                        size={16}
                        color={isBlue ? '#38BDF8' : '#F59E0B'}
                      />
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Optional matching sermon switcher when searching or filtering */}
          {(searchQuery.trim().length > 0 || selectedTopicId !== 'all') &&
            matchingSermons.length > 0 && (
              <View className="mt-4 gap-2">
                {matchingSermons.map((s) => {
                  const isActive = activeSermon?.id === s.id;
                  return (
                    <TouchableOpacity
                      key={s.id}
                      onPress={() => setActiveSermon(s)}
                      className={`px-3.5 py-2.5 rounded-xl border flex-row justify-between items-center ${
                        isActive
                          ? 'bg-sky-500/15 border-sky-500/60'
                          : 'bg-white dark:bg-[#0B121F] border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <View className="flex-1 pr-2">
                        <Text className="text-xs font-extrabold text-slate-900 dark:text-white">
                          {s.title}
                        </Text>
                        <Text className="text-[11px] text-slate-500 dark:text-slate-400">
                          {s.topic_name} {s.scripture_ref ? `• ${s.scripture_ref}` : ''}
                        </Text>
                      </View>
                      <Text className="text-[11px] font-bold text-sky-500">
                        {isActive ? 'Studying' : 'Select'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

          {/* YOUR STUDY SPACE */}
          <Text className="text-[15px] font-extrabold text-slate-900 dark:text-white mt-5 mb-3">
            Your study space
          </Text>

          {activeSermon && (
            <>
              <GradientAudioPlayer item={activeSermon} variant="card" />

              <View className="mt-3.5">
                <DatedNotePad
                  sectionType="sermon"
                  itemId={activeSermon.id}
                  itemTitle={activeSermon.title}
                  topicOrRef={activeSermon.scripture_ref || activeSermon.topic_name || 'Sermon'}
                  entryDate={todayIso}
                  titleLabel="Dated Sermon Notes"
                />
                <View className="flex-row items-center gap-1.5 mt-2 px-1">
                  <Lock size={11} color="#64748B" />
                  <Text className="text-[11px] text-slate-500 dark:text-slate-400">
                    A quiet space for your reflections.
                  </Text>
                </View>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}