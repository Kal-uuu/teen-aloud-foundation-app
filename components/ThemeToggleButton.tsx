// components/ThemeToggleButton.tsx
import React from 'react';
import { TouchableOpacity } from 'react-native';
import { useColorScheme } from 'nativewind';
import { Sun, Moon } from 'lucide-react-native';

export function ThemeToggleButton() {
  const { colorScheme, toggleColorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  return (
    <TouchableOpacity
      onPress={toggleColorScheme}
      accessibilityLabel={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      activeOpacity={0.85}
      className="w-8 h-8 rounded-full bg-white dark:bg-[#0D1624] border border-slate-200 dark:border-sky-900/70 border-b-2 border-b-slate-300 dark:border-b-black items-center justify-center"
    >
      {isDark ? (
        <Sun size={15} color="#EF8324" />
      ) : (
        <Moon size={15} color="#334155" />
      )}
    </TouchableOpacity>
  );
}