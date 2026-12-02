// app/index.tsx
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { VideoView, useVideoPlayer } from 'expo-video';
import { BookOpen } from 'lucide-react-native';
import { useAuth } from '../providers/AuthProvider';

const SECOND_SPLASH_VIDEO = require('../assets/videos/onboarding2.mp4');
const END_TRIM_SECONDS = 0;
// Adjust in px (e.g. 16 or 24) to shift the video slightly to the right
const VIDEO_SHIFT_RIGHT = 20;,

export default function SplashGateScreen() {
  const router = useRouter();
  const { loading, session, isFirstTimeUser } = useAuth();

  const [step, setStep] = useState<'intro' | 'video' | 'done'>('intro');

  const scaleAnim = useRef(new Animated.Value(0.78)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const subtitleY = useRef(new Animated.Value(12)).current;

  const videoPlayer = useVideoPlayer(SECOND_SPLASH_VIDEO, (player) => {
    player.loop = false;
    player.muted = true;
  });

  // 1. Play the built intro animation first, then start onboarding2.mp4 muted
  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 550,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 6,
          tension: 70,
          useNativeDriver: true,
        }),
        Animated.timing(subtitleY, {
          toValue: 0,
          duration: 550,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(650),
    ]).start(({ finished }) => {
      if (!finished) return;
      videoPlayer.muted = true;
      videoPlayer.currentTime = 0;
      setStep('video');
      videoPlayer.play();
    });
  }, [opacityAnim, scaleAnim, subtitleY, videoPlayer]);

  // 2. Wait for the video to finish playing
  useEffect(() => {
    if (step !== 'video') return;

    const finishVideo = () => {
      videoPlayer.pause();
      setStep('done');
    };

    const endSub = videoPlayer.addListener('playToEnd', finishVideo);

    const pollId =
      END_TRIM_SECONDS > 0
        ? setInterval(() => {
            const duration = videoPlayer.duration;
            const current = videoPlayer.currentTime;
            if (duration > 0 && current >= Math.max(0, duration - END_TRIM_SECONDS)) {
              clearInterval(pollId);
              finishVideo();
            }
          }, 80)
        : null;

    return () => {
      if (pollId) clearInterval(pollId);
      endSub.remove();
    };
  }, [step, videoPlayer]);

  // 3. Route once sequence finishes and auth state is ready
  useEffect(() => {
    if (step !== 'done' || loading) return;

    if (!session && isFirstTimeUser) {
      router.replace('/signup');
    } else {
      router.replace('/(tabs)/devotional');
    }
  }, [step, loading, session, isFirstTimeUser, router]);

  const handleSkip = () => {
    opacityAnim.stopAnimation();
    scaleAnim.stopAnimation();
    subtitleY.stopAnimation();
    videoPlayer.pause();
    setStep('done');
  };

  return (
    <View style={styles.container}>
      {step === 'intro' && (
        <View style={styles.introWrap}>
          <Animated.View
            style={{
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
            }}
          >
            <LinearGradient
              colors={['#0C85C7', '#EF8324']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.badge}
            >
              <BookOpen size={38} color="#FFFFFF" strokeWidth={2.2} />
            </LinearGradient>
          </Animated.View>

          <Animated.View
            style={{
              opacity: opacityAnim,
              transform: [{ translateY: subtitleY }],
              alignItems: 'center',
            }}
          >
            <Text style={styles.eyebrow}>TEENS ALOUD</Text>
            <Text style={styles.title}>Quiet Time</Text>
          </Animated.View>
        </View>
      )}

      {step === 'video' && (
        <View style={styles.videoStage}>
          <VideoView
            player={videoPlayer}
            style={[styles.video, { marginLeft: VIDEO_SHIFT_RIGHT }]}
            contentFit="contain"
            nativeControls={false}
          />
        </View>
      )}

      {step !== 'done' && (
        <TouchableOpacity
          onPress={handleSkip}
          activeOpacity={0.8}
          style={styles.skipButton}
        >
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  introWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoStage: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  badge: {
    width: 84,
    height: 84,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    marginTop: 16,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 3,
    color: '#0C85C7',
  },
  title: {
    marginTop: 4,
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
  },
  skipButton: {
    position: 'absolute',
    top: 54,
    right: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(5, 8, 15, 0.08)',
  },
  skipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
});