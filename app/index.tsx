// app/index.tsx
import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { BookOpen } from 'lucide-react-native';
import { useAuth } from '../providers/AuthProvider';

export default function SplashGateScreen() {
  const router = useRouter();
  const { loading, session, isFirstTimeUser } = useAuth();

  const [introDone, setIntroDone] = useState(false);

  const [scaleAnim] = useState(() => new Animated.Value(0.78));
  const [opacityAnim] = useState(() => new Animated.Value(0));
  const [subtitleY] = useState(() => new Animated.Value(12));

  // 1. Play the short intro animation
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
    ]).start(() => setIntroDone(true));
  }, [opacityAnim, scaleAnim, subtitleY]);

  // 2. Route once the intro finishes and auth state is ready
  useEffect(() => {
    if (!introDone || loading) return;

    if (!session && isFirstTimeUser) {
      router.replace('/signup');
    } else {
      router.replace('/(tabs)/devotional');
    }
  }, [introDone, loading, session, isFirstTimeUser, router]);

  return (
    <View style={styles.container}>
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
          <Text style={styles.title}>M633 Devotional</Text>
        </Animated.View>
      </View>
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
});