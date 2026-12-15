// app/signup.tsx
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Flame, Sparkles } from 'lucide-react-native';
import { useAuth } from '../providers/AuthProvider';

const DARK_UNDER_SHADOW = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.65,
  shadowRadius: 8,
  elevation: 6,
};

export default function FirstTimeSignUpScreen() {
  const router = useRouter();
  const isDark = useColorScheme() === 'dark';
  const { signUp, signIn, markOnboarded, authError, clearAuthError } = useAuth();

  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [infoMsg, setInfoMsg] = useState('');

  const darkShadow = isDark ? DARK_UNDER_SHADOW : undefined;

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setInfoMsg('');
    if (mode === 'signup') {
      const res = await signUp({ email, password, username, displayName });
      setSubmitting(false);
      if (!res.ok) return;
      if (res.needsEmailConfirm) {
        // No session yet: they must confirm their email before signing in.
        setMode('signin');
        setPassword('');
        setInfoMsg('Account created! Check your inbox to confirm your email, then sign in here.');
        return;
      }
      router.replace('/(tabs)/devotional');
      return;
    }

    const res = await signIn(email, password);
    setSubmitting(false);
    if (res.ok) router.replace('/(tabs)/devotional');
  };

  const handleContinueWithoutAccount = async () => {
    await markOnboarded();
    router.replace('/(tabs)/devotional');
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F7FAFC] dark:bg-[#05080F]">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'center',
            paddingHorizontal: 20,
            paddingVertical: 24,
          }}
          showsVerticalScrollIndicator={false}
        >
          <View className="flex-row items-center gap-2 mb-2">
            <Sparkles size={15} color="#0C85C7" />
            <Text className="text-[10px] font-extrabold tracking-widest text-[#0C85C7] dark:text-sky-400">
              TEENS ALOUD / QUIET TIME
            </Text>
          </View>

          <Text className="text-[28px] font-extrabold text-slate-900 dark:text-white tracking-tight">
            {mode === 'signup' ? 'Start your daily streak' : 'Welcome back'}
          </Text>
          <Text className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 mb-5">
            {mode === 'signup'
              ? 'Create your profile once—we will sign you in automatically next time.'
              : 'Sign in to restore your saved streak and quiet time notes.'}
          </Text>

          <View
            style={darkShadow}
            className="rounded-3xl p-5 bg-white dark:bg-[#0D1624] border border-slate-200 dark:border-slate-800"
          >
            {/* MODE SWITCHER */}
            <View className="flex-row p-1 rounded-2xl bg-slate-100 dark:bg-[#070C14] mb-4">
              <TouchableOpacity
                onPress={() => {
                  clearAuthError();
                  setInfoMsg('');
                  setMode('signup');
                }}
                className={`flex-1 py-2 rounded-xl items-center ${
                  mode === 'signup' ? 'bg-white dark:bg-[#072334]' : ''
                }`}
              >
                <Text
                  className={`text-xs font-extrabold ${
                    mode === 'signup'
                      ? 'text-[#0C85C7] dark:text-sky-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Create Account
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  clearAuthError();
                  setInfoMsg('');
                  setMode('signin');
                }}
                className={`flex-1 py-2 rounded-xl items-center ${
                  mode === 'signin' ? 'bg-white dark:bg-[#072334]' : ''
                }`}
              >
                <Text
                  className={`text-xs font-extrabold ${
                    mode === 'signin'
                      ? 'text-[#0C85C7] dark:text-sky-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Sign In
                </Text>
              </TouchableOpacity>
            </View>

            <View className="gap-3">
              {mode === 'signup' && (
                <>
                  <View>
                    <Text className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Username (@handle)
                    </Text>
                    <TextInput
                      value={username}
                      onChangeText={setUsername}
                      placeholder="e.g. daniel_k"
                      placeholderTextColor="#64748B"
                      autoCapitalize="none"
                      autoCorrect={false}
                      className="px-3.5 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white bg-slate-50 dark:bg-[#070C14] border border-slate-200 dark:border-slate-800"
                    />
                  </View>

                  <View>
                    <Text className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Display Name
                    </Text>
                    <TextInput
                      value={displayName}
                      onChangeText={setDisplayName}
                      placeholder="Your first name"
                      placeholderTextColor="#64748B"
                      className="px-3.5 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white bg-slate-50 dark:bg-[#070C14] border border-slate-200 dark:border-slate-800"
                    />
                  </View>
                </>
              )}

              <View>
                <Text className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Email
                </Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  placeholderTextColor="#64748B"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  className="px-3.5 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white bg-slate-50 dark:bg-[#070C14] border border-slate-200 dark:border-slate-800"
                />
              </View>

              <View>
                <Text className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Password
                </Text>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="At least 6 characters"
                  placeholderTextColor="#64748B"
                  secureTextEntry
                  className="px-3.5 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white bg-slate-50 dark:bg-[#070C14] border border-slate-200 dark:border-slate-800"
                />
              </View>
            </View>

            {infoMsg ? (
              <Text className="text-xs font-semibold text-sky-600 dark:text-sky-400 mt-3">
                {infoMsg}
              </Text>
            ) : null}

            {authError ? (
              <Text className="text-xs font-semibold text-rose-500 mt-3">
                {authError}
              </Text>
            ) : null}

            <TouchableOpacity
              activeOpacity={0.88}
              disabled={submitting}
              onPress={handleSubmit}
              style={darkShadow}
              className="mt-4 rounded-2xl overflow-hidden"
            >
              <LinearGradient
                colors={['#0C85C7', '#EF8324']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{
                  paddingVertical: 13,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  borderRadius: 16,
                }}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Flame size={15} color="#FFFFFF" fill="#FFFFFF" />
                    <Text className="text-sm font-extrabold text-white">
                      {mode === 'signup' ? 'Create Account & Start' : 'Sign In'}
                    </Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={handleContinueWithoutAccount}
            className="mt-4 py-2 items-center"
          >
            <Text className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Skip for now (you can sign in anytime from your @profile)
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}