// app/(tabs)/podcast.tsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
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

export default function PodcastScreen() {
  const todayIso = new Date().toISOString().split('T')[0];

  const [topics, setTopics] = useState<TopicItem[]>(FALLBACK_PODCAST_TOPICS || []);
  const [episodes, setEpisodes] = useState<MediaItem[]>(FALLBACK_PODCASTS || []);
  const [selectedTopicId, setSelectedTopicId] = useState<string>('all');
  const [activeEpisode, setActiveEpisode] = useState<MediaItem | null>(
    FALLBACK_PODCASTS?.[0] ?? null
  );

  useEffect(() => {
    let active = true;
    fetchMediaBySection('podcast').then((res) => {
      if (!active || !res) return;
      if (res.topics?.length) setTopics(res.topics);
      if (res.items?.length) {
        setEpisodes(res.items);
        setActiveEpisode(res.items[0]);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const filteredEpisodes =
    selectedTopicId === 'all'
      ? episodes
      : episodes.filter((ep) => ep.topic_id === selectedTopicId);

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
              TEENS ALOUD / LISTEN & GROW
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

          {/* TOPIC FILTER PILLS */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingVertical: 16 }}
          >
            {topics.map((topic) => {
              const isSelected = topic.id === selectedTopicId;
              if (isSelected) {
                return (
                  <View key={topic.id} className="bg-[#7A3806] rounded-full pb-[3px]">
                    <LinearGradient
                      colors={['#0C85C7', '#EF8324']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={{
                        paddingHorizontal: 18,
                        paddingVertical: 8,
                        borderRadius: 999,
                        borderTopWidth: 1,
                        borderTopColor: 'rgba(255,255,255,0.35)',
                      }}
                    >
                      <Text className="text-xs font-extrabold text-white">
                        {topic.name}
                      </Text>
                    </LinearGradient>
                  </View>
                );
              }

              return (
                <TouchableOpacity
                  key={topic.id}
                  onPress={() => setSelectedTopicId(topic.id)}
                  className="px-4 py-2 rounded-full bg-white dark:bg-[#0D1624] border border-slate-200/90 dark:border-slate-800 border-b-[3px] border-b-slate-300/90 dark:border-b-black"
                >
                  <Text className="text-xs font-bold text-slate-600 dark:text-slate-300">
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
                  onPress={() => setActiveEpisode(ep)}
                >
                  <View
                    className={`flex-row items-center justify-between p-3 rounded-2xl border border-b-4 ${
                      isCurrent
                        ? 'bg-[#EBF6FF] dark:bg-[#0A1B2E] border-[#C8E4FA] dark:border-sky-800/80 border-b-[#B5D9F7] dark:border-b-[#040B14]'
                        : 'bg-white dark:bg-[#0D1624] border-slate-200/90 dark:border-slate-800/90 border-b-slate-300/90 dark:border-b-black'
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
                            borderTopWidth: 1,
                            borderTopColor: 'rgba(255,255,255,0.35)',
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
                        {isCurrent ? (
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
              <GradientAudioPlayer item={activeEpisode} variant="gradient" />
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