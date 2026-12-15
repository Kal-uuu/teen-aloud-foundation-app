// components/GradientAudioPlayer.tsx
import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, Pressable } from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus, type AudioPlayer } from 'expo-audio';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Play, Pause, SkipBack, SkipForward, Headphones } from 'lucide-react-native';
import { MediaItem } from '../services/supabase';

interface Props {
  item: MediaItem;
  variant?: 'gradient' | 'card';
  /** Increment to start playing the current item (e.g. when a list row is tapped). */
  playRequest?: number;
  onPlayingChange?: (playing: boolean) => void;
}

// The Podcast and Sermons tabs each own a player and both stay mounted.
// Only one may play at a time: starting one pauses the other.
let activePlayer: AudioPlayer | null = null;

function claimPlayback(player: AudioPlayer) {
  if (activePlayer && activePlayer !== player) {
    try {
      activePlayer.pause();
      activePlayer.clearLockScreenControls();
    } catch {
      // The other player may already be released.
    }
  }
  activePlayer = player;
}

function formatTime(seconds: number) {
  if (!seconds || isNaN(seconds)) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function GradientAudioPlayer({
  item,
  variant = 'gradient',
  playRequest = 0,
  onPlayingChange,
}: Props) {
  const player = useAudioPlayer({ uri: item.audio_url });
  const status = useAudioPlayerStatus(player);
  const [speed, setSpeed] = useState<1 | 1.25 | 1.5>(1);
  const loadedUrlRef = useRef(item.audio_url);
  const speedRef = useRef(speed);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  const startPlayback = () => {
    claimPlayback(player);
    player.setActiveForLockScreen(true, {
      title: item.title,
      artist: item.speaker,
      albumTitle: 'M633 Devotional',
    });
    player.play();
  };

  // Swap the source only when the episode actually changes.
  useEffect(() => {
    if (loadedUrlRef.current === item.audio_url) return;
    loadedUrlRef.current = item.audio_url;
    player.replace({ uri: item.audio_url });
    player.setPlaybackRate(speedRef.current);
  }, [item.audio_url, player]);

  // A tap on an episode row asks the player to start.
  useEffect(() => {
    if (playRequest > 0) startPlayback();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playRequest]);

  useEffect(() => {
    onPlayingChange?.(status.playing);
  }, [status.playing, onPlayingChange]);

  useEffect(() => {
    return () => {
      if (activePlayer === player) activePlayer = null;
    };
  }, [player]);

  const currentSec = status.currentTime || 0;
  const totalSec = status.duration || item.duration_seconds || 1;
  const progressPct = Math.min(100, Math.max(0, (currentSec / totalSec) * 100));

  const togglePlay = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (status.playing) {
      player.pause();
    } else {
      startPlayback();
    }
  };

  const skipBy = (deltaSec: number) => {
    const next = Math.max(0, Math.min(totalSec, currentSec + deltaSec));
    player.seekTo(next);
  };

  const cycleSpeed = () => {
    const nextSpeed = speed === 1 ? 1.25 : speed === 1.25 ? 1.5 : 1;
    setSpeed(nextSpeed);
    player.setPlaybackRate(nextSpeed);
  };

  if (variant === 'card') {
    return (
      <View className="rounded-2xl p-4 bg-white dark:bg-[#0D1624] border border-slate-200 dark:border-sky-900/60 border-b-4 border-b-slate-300 dark:border-b-black">
        <Text className="text-[10px] font-extrabold tracking-widest text-taf-blue uppercase">
          {item.topic_name} • {item.episode_label || 'PART 01'}
        </Text>
        <Text className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
          {item.title}
        </Text>
        <Text className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
          {item.speaker} {item.scripture_ref ? `• ${item.scripture_ref}` : ''}
        </Text>

        <View className="mt-4">
          <View className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <LinearGradient
              colors={['#0C85C7', '#EF8324']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ width: `${progressPct}%`, height: '100%' }}
            />
          </View>
          <View className="flex-row justify-between mt-1.5">
            <Text className="text-[11px] font-semibold text-slate-400">
              {formatTime(currentSec)}
            </Text>
            <Text className="text-[11px] font-semibold text-slate-400">
              {formatTime(totalSec)}
            </Text>
          </View>
        </View>

        <View className="flex-row items-center justify-center gap-7 mt-2">
          <TouchableOpacity onPress={() => skipBy(-15)}>
            <SkipBack size={22} color="#94A3B8" />
          </TouchableOpacity>

          <Pressable onPress={togglePlay} className="bg-[#7A3806] rounded-full pb-[3px]">
            <LinearGradient
              colors={['#0C85C7', '#EF8324']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                width: 52,
                height: 52,
                borderRadius: 26,
                alignItems: 'center',
                justifyContent: 'center',
                borderTopWidth: 1,
                borderTopColor: 'rgba(255,255,255,0.35)',
              }}
            >
              {status.playing ? (
                <Pause size={22} color="#FFFFFF" fill="#FFFFFF" />
              ) : (
                <Play size={22} color="#FFFFFF" fill="#FFFFFF" />
              )}
            </LinearGradient>
          </Pressable>

          <TouchableOpacity onPress={() => skipBy(15)}>
            <SkipForward size={22} color="#94A3B8" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={cycleSpeed}
            className="absolute right-1 px-2 py-1 rounded-md bg-slate-100 dark:bg-[#070C14]"
          >
            <Text className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
              {speed}x
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View className="bg-[#692F05] rounded-[24px] pb-[4px] mt-4">
      <LinearGradient
        colors={['#0C85C7', '#1B6CA8', '#EF8324']}
        start={{ x: 0, y: 0.2 }}
        end={{ x: 1, y: 0.85 }}
        style={{
          borderRadius: 22,
          padding: 20,
          borderTopWidth: 1,
          borderTopColor: 'rgba(255,255,255,0.3)',
        }}
      >
        <View className="flex-row justify-between items-center">
          <Text className="text-[10px] font-extrabold text-white/85 tracking-widest">
            NOW PLAYING • {item.episode_label || 'EP. 28'}
          </Text>
          <Headphones size={16} color="#FFFFFF" />
        </View>

        <Text className="text-[22px] font-extrabold text-white mt-1.5 tracking-tight">
          {item.title}
        </Text>
        <Text className="text-xs font-medium text-white/85 mt-0.5">
          {item.speaker} • {item.description}
        </Text>

        {/* Scrubber Bar with Orange Thumb */}
        <View className="mt-5">
          <View className="h-1.5 rounded-full bg-white/30 justify-center">
            <View
              style={{ width: `${progressPct}%` }}
              className="h-1.5 bg-[#F59E0B] rounded-full"
            />
            <View
              style={{ left: `${Math.min(96, Math.max(2, progressPct))}%` }}
              className="w-3.5 h-3.5 rounded-full bg-[#F59E0B] border-2 border-white -ml-1.5 absolute"
            />
          </View>
          <View className="flex-row justify-between mt-2">
            <Text className="text-[11px] font-bold text-white/85">
              {formatTime(currentSec)}
            </Text>
            <Text className="text-[11px] font-bold text-white/85">
              {formatTime(totalSec)}
            </Text>
          </View>
        </View>

        {/* Transport Controls: |<   ( || / ▶ )   >|   1x */}
        <View className="flex-row items-center justify-center gap-8 mt-3">
          <TouchableOpacity onPress={() => skipBy(-15)}>
            <SkipBack size={22} color="#FFFFFF" />
          </TouchableOpacity>

          <Pressable onPress={togglePlay} className="bg-[#072942] rounded-full pb-[3px]">
            <LinearGradient
              colors={['#0C85C7', '#EF8324']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                alignItems: 'center',
                justifyContent: 'center',
                borderTopWidth: 1,
                borderTopColor: 'rgba(255,255,255,0.35)',
              }}
            >
              {status.playing ? (
                <Pause size={22} color="#FFFFFF" fill="#FFFFFF" />
              ) : (
                <Play size={22} color="#FFFFFF" fill="#FFFFFF" />
              )}
            </LinearGradient>
          </Pressable>

          <TouchableOpacity onPress={() => skipBy(15)}>
            <SkipForward size={22} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity onPress={cycleSpeed} className="absolute right-1">
            <Text className="text-xs font-extrabold text-white/90">{speed}x</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    </View>
  );
}