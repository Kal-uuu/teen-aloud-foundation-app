// components/AuthAccountModal.tsx
import { LogOut, Trash2, UserCheck, X } from 'lucide-react-native';
import { useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useAuth } from '../providers/AuthProvider';
import { Tactile3DButton } from './Tactile3DButton';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function AuthAccountModal({ visible, onClose }: Props) {
  const { user, profile, signIn, signUp, signOut, deleteAccount } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);

    if (mode === 'signin') {
      const res = await signIn(email, password);
      setSubmitting(false);
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        onClose();
      }
      return;
    }

    const res = await signUp({ email, password, displayName, username });
    setSubmitting(false);
    if (res.error) {
      setErrorMsg(res.error);
    } else if (res.needsEmailConfirm) {
      setInfoMsg('Account created! Check your inbox to confirm your email, then sign in.');
    } else {
      onClose();
    }
  };

  const handleSignOut = async () => {
    setSubmitting(true);
    await signOut();
    setSubmitting(false);
    onClose();
  };

  const runDeleteAccount = async () => {
    setErrorMsg('');
    setSubmitting(true);
    const res = await deleteAccount();
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not delete your account.');
      return;
    }
    onClose();
    Alert.alert('Account deleted', 'Your Teens Aloud account has been permanently deleted.');
  };

  const confirmDeleteAccount = () => {
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your profile, streaks and friend streaks. This cannot be undone. Notes saved on this device stay on this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete Account', style: 'destructive', onPress: runDeleteAccount },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1 bg-black/75 justify-center px-5"
      >
        <View className="rounded-3xl p-5 bg-white dark:bg-[#0D1624] border border-slate-200 dark:border-slate-800 border-b-4 border-b-slate-300 dark:border-b-black">
          <View className="flex-row justify-between items-center">
            <View className="flex-row items-center gap-2">
              <UserCheck size={18} color="#0C85C7" />
              <Text className="text-lg font-extrabold text-slate-900 dark:text-white">
                {user ? 'Teens Aloud Profile' : mode === 'signin' ? 'Sign In' : 'Join Teens Aloud'}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          {user ? (
            <View className="mt-4">
              <Text className="text-sm font-bold text-slate-900 dark:text-white">
                {profile.display_name} (@{profile.username})
              </Text>
              <Text className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {user.email} • Active streak: {profile.current_streak} days
              </Text>

              <TouchableOpacity
                onPress={handleSignOut}
                disabled={submitting}
                className="mt-5 flex-row items-center justify-center gap-2 py-3 rounded-xl bg-amber-500/15 border border-amber-500/40"
              >
                <LogOut size={16} color="#EF8324" />
                <Text className="text-xs font-extrabold text-[#EF8324]">
                  {submitting ? 'Please wait...' : 'Sign Out'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={confirmDeleteAccount}
                disabled={submitting}
                accessibilityRole="button"
                accessibilityLabel="Delete account"
                className="mt-3 flex-row items-center justify-center gap-2 py-3 rounded-xl border border-rose-500/40"
              >
                <Trash2 size={16} color="#F43F5E" />
                <Text className="text-xs font-extrabold text-rose-500">Delete Account</Text>
              </TouchableOpacity>

              {errorMsg ? (
                <Text className="text-xs font-semibold text-rose-500 mt-2.5">
                  {errorMsg}
                </Text>
              ) : null}
            </View>
          ) : (
            <View className="mt-3">
              {/* Mode Switcher */}
              <View className="flex-row p-1 rounded-xl bg-slate-100 dark:bg-[#070C14] mb-3">
                <TouchableOpacity
                  onPress={() => {
                    setMode('signin');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className={`flex-1 py-2 rounded-lg items-center ${
                    mode === 'signin' ? 'bg-white dark:bg-[#131E33]' : ''
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      mode === 'signin'
                        ? 'text-[#0C85C7]'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Sign In
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    setMode('signup');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className={`flex-1 py-2 rounded-lg items-center ${
                    mode === 'signup' ? 'bg-white dark:bg-[#131E33]' : ''
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      mode === 'signup'
                        ? 'text-[#0C85C7]'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Create Account
                  </Text>
                </TouchableOpacity>
              </View>

              {mode === 'signup' && (
                <>
                  <TextInput
                    value={displayName}
                    onChangeText={setDisplayName}
                    placeholder="First name (e.g., Kwame)"
                    placeholderTextColor="#64748B"
                    className="mb-2.5 px-4 py-3 rounded-xl bg-slate-100 dark:bg-[#070C14] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                  />
                  <TextInput
                    value={username}
                    onChangeText={setUsername}
                    placeholder="Unique @username (e.g., kwame_taf)"
                    placeholderTextColor="#64748B"
                    autoCapitalize="none"
                    autoCorrect={false}
                    className="mb-2.5 px-4 py-3 rounded-xl bg-slate-100 dark:bg-[#070C14] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
                  />
                </>
              )}

              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="Email address"
                placeholderTextColor="#64748B"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                className="mb-2.5 px-4 py-3 rounded-xl bg-slate-100 dark:bg-[#070C14] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
              />

              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Password (min. 6 characters)"
                placeholderTextColor="#64748B"
                secureTextEntry
                className="px-4 py-3 rounded-xl bg-slate-100 dark:bg-[#070C14] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
              />

              {errorMsg ? (
                <Text className="text-xs font-semibold text-amber-500 mt-2.5">
                  {errorMsg}
                </Text>
              ) : null}

              {infoMsg ? (
                <Text className="text-xs font-semibold text-sky-500 mt-2.5">
                  {infoMsg}
                </Text>
              ) : null}

              <View className="mt-4">
                {submitting ? (
                  <ActivityIndicator color="#0C85C7" className="py-2" />
                ) : (
                  <Tactile3DButton
                    title={mode === 'signin' ? 'Sign In' : 'Create Profile'}
                    onPress={handleSubmit}
                  />
                )}
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}