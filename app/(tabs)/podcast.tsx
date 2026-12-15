// app/(tabs)/podcast.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Play, Pause } from 'lucide-react-native';
import { ThemeToggleButton } from '@/components/ThemeToggleButton';
import { GradientAudioPlayer } from '../../components/GradientAudioPlayer';
import { DatedNotePad } from '../../components/DatedNotePad';
import {
  FALLBACK_PODCASTS,
  FALLBACK_PODCAST_TOPICS,
  MediaItem,
  TopicItem,
  fetchMediaBySection,
} from '../../services/supabase';
import { todayLocalIso } from '../../lib/dates';

const DARK_UNDER_SHADOW = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.65,
  shadowRadius: 8,
  elevation: 6,
};

const TOPIC_PILL_HEIGHT = 36;

export default function PodcastScreen() {
  const isDark = useColorScheme() === 'dark';
  const todayIso = todayLocalIso();

  const [topics, setTopics] = useState<TopicItem[]>(FALLBACK_PODCAST_TOPICS || []);
  const [episodes, setEpisodes] = useState<MediaItem[]>(FALLBACK_PODCASTS || []);
  const [selectedTopicId, setSelectedTopicId] = useState<string>('all');
  const [activeEpisode, setActiveEpisode] = useState<MediaItem | null>(
    FALLBACK_PODCASTS?.[0] ?? null
  );
  const [playRequest, setPlayRequest] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    let active = true;
    fetchMediaBySection('podcast').then((res) => {
      if (!active || !res) return;
      if (res.topics?.length) setTopics(res.topics);
      if (res.items?.length) {
        setEpisodes(res.items);
        // Keep the user's pick if they already chose an episode.
        setActiveEpisode((prev) =>
          prev && res.items.some((i) => i.id === prev.id) ? prev : res.items[0]
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const sharedPillWidth = useMemo(() => {
    const maxChars = topics.reduce(
      (max, item) => Math.max(max, (item.name || '').length),
      0
    );
    return Math.max(92, Math.min(164, maxChars * 7.2 + 28));
  }, [topics]);

  const filteredEpisodes =
    selectedTopicId === 'all'
      ? episodes
      : episodes.filter((ep) => ep.topic_id === selectedTopicId);

  const darkShadow = isDark ? DARK_UNDER_SHADOW : undefined;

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
          {/* HEADER */}
          <View className="flex-row items-center justify-between w-full">
            <Text
              numberOfLines={1}
              className="flex-1 pr-3 text-[10px] font-bold tracking-widest text-slate-400 dark:text-slate-400"
            >
              M633 DEVOTIONAL / LISTEN & GROW
            </Text>
            <View className="shrink-0">
              <ThemeToggleButton />
            </View>
          </View>

          <Text className="text-[28px] font-extrabold text-slate-900 dark:text-white mt-1 tracking-tight">
            Podcast with KK Baidoo
          </Text>
          <Text className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
            Real conversations. Faith for everyday life.
          </Text>

          {/* TOPIC FILTER PILLS (UNIFORM SIZE + FULL TEXT VISIBILITY) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingVertical: 16 }}
          >
            {topics.map((topic) => {
              const isSelected = topic.id === selectedTopicId;
              if (isSelected) {
                return (
                  <TouchableOpacity
                    key={topic.id}
                    activeOpacity={0.88}
                    onPress={() => setSelectedTopicId(topic.id)}
                    style={[
                      darkShadow,
                      {
                        width: sharedPillWidth,
                        height: TOPIC_PILL_HEIGHT,
                        borderRadius: 999,
                      },
                    ]}
                  >
                    <LinearGradient
                      colors={['#0C85C7', '#EF8324']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={{
                        width: '100%',
                        height: '100%',
                        paddingHorizontal: 10,
                        borderRadius: 999,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.82}
                        className="text-xs font-extrabold text-white text-center"
                      >
                        {topic.name}
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>
                );
              }

              return (
                <TouchableOpacity
                  key={topic.id}
                  onPress={() => setSelectedTopicId(topic.id)}
                  style={[
                    darkShadow,
                    {
                      width: sharedPillWidth,
                      height: TOPIC_PILL_HEIGHT,
                    },
                  ]}
                  className="px-2.5 rounded-full items-center justify-center bg-white dark:bg-[#0D1624] border border-slate-200/90 dark:border-slate-800"
                >
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.82}
                    className="text-xs font-bold text-slate-600 dark:text-slate-300 text-center"
                  >
                    {topic.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View className="flex-row justify-between items-center mb-3">
            <Text className="text-[15px] font-extrabold text-slate-900 dark:text-white">
              For your everyday walk
            </Text>
            <TouchableOpacity onPress={() => setSelectedTopicId('all')}>
              <Text className="text-xs font-bold text-[#0C85C7] dark:text-sky-400">
                See all
              </Text>
            </TouchableOpacity>
          </View>

          {/* 3D EPISODE CARDS */}
          <View className="gap-3">
            {filteredEpisodes.map((ep, idx) => {
              const isCurrent = activeEpisode?.id === ep.id;
              const mins = Math.round((ep.duration_seconds || 1200) / 60);
              const shortTopic = (ep.topic_name || 'FAITH').split(' ')[0].toUpperCase();
              const tileColors: [string, string] =
                idx % 2 === 0 ? ['#0C85C7', '#EF8324'] : ['#EF8324', '#0C85C7'];

              return (
                <TouchableOpacity
                  key={ep.id}
                  activeOpacity={0.88}
                  accessibilityRole="button"
                  accessibilityLabel={`Play ${ep.title}`}
                  onPress={() => {
                    setActiveEpisode(ep);
                    setPlayRequest((n) => n + 1);
                  }}
                >
                  <View
                    style={darkShadow}
                    className={`flex-row items-center justify-between p-3 rounded-2xl border ${
                      isCurrent
                        ? 'bg-[#EBF6FF] dark:bg-[#0A1B2E] border-[#C8E4FA] dark:border-sky-800/80'
                        : 'bg-white dark:bg-[#0D1624] border-slate-200/90 dark:border-slate-800/90'
                    }`}
                  >
                    <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                      <View className="bg-black/20 rounded-2xl pb-[2px]">
                        <LinearGradient
                          colors={tileColors}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={{
                            width: 52,
                            height: 52,
                            borderRadius: 14,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text className="text-white font-black text-base leading-tight">
                            KK
                          </Text>
                          <Text className="text-[8px] font-extrabold text-white/90 tracking-wider">
                            {shortTopic}
                          </Text>
                        </LinearGradient>
                      </View>

                      <View className="flex-1">
                        <Text
                          numberOfLines={1}
                          className="text-[15px] font-extrabold text-slate-900 dark:text-white"
                        >
                          {ep.title}
                        </Text>
                        <Text className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                          {ep.episode_label || `EP. ${30 - idx}`} • {ep.topic_name} • {mins} min
                        </Text>
                      </View>
                    </View>

                    <View className="bg-slate-200/80 dark:bg-[#072942] rounded-full pb-[2px]">
                      <View
                        className={`w-10 h-10 rounded-full items-center justify-center border ${
                          isCurrent
                            ? 'bg-sky-100 dark:bg-[#0E3A5D] border-sky-300 dark:border-sky-400/60'
                            : 'bg-slate-50 dark:bg-[#0B1626] border-slate-200 dark:border-sky-900/70'
                        }`}
                      >
                        {isCurrent && isPlaying ? (
                          <Pause size={15} color="#0C85C7" fill="#0C85C7" />
                        ) : (
                          <Play size={15} color="#0C85C7" fill="#0C85C7" />
                        )}
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {activeEpisode && (
            <>
              <GradientAudioPlayer
                item={activeEpisode}
                variant="gradient"
                playRequest={playRequest}
                onPlayingChange={setIsPlaying}
              />
              <DatedNotePad
                sectionType="podcast"
                itemId={activeEpisode.id}
                itemTitle={activeEpisode.title}
                topicOrRef={activeEpisode.topic_name || 'Podcast'}
                entryDate={todayIso}
                titleLabel="Dated Episode Notes"
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}