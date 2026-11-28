// app/(tabs)/_layout.tsx
import React from 'react';
import { View, Text, Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { BookOpen, Mic, Box, FileText } from 'lucide-react-native';

const TABS = [
  { name: 'devotional', label: 'Devotional', Icon: BookOpen },
  { name: 'podcast', label: 'Podcast', Icon: Mic },
  { name: 'sermons', label: 'Sermons', Icon: Box },
  { name: 'notes', label: 'Notes', Icon: FileText },
] as const;

export default function TabLayout() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const activeColor = '#0C85C7';
  const inactiveColor = isDark ? '#CBD5E1' : '#475569';
  const barBackground = isDark ? '#0B0F1A' : '#FFFFFF';
  const barBorder = isDark ? '#1E293B' : '#E2E8F0';
  const activePillBg = isDark ? '#102A43' : '#E0F2FE';

  return (
    <Tabs
      key={colorScheme || 'light'}
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: barBackground,
          borderTopColor: barBorder,
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 84 : 68,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? 20 : 8,
        },
        tabBarItemStyle: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 2,
        },
      }}
    >
      {TABS.map(({ name, label, Icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            tabBarIcon: ({ focused }) => (
              <View
                style={{
                  backgroundColor: focused ? activePillBg : 'transparent',
                  paddingHorizontal: 14,
                  paddingVertical: 4,
                  borderRadius: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon
                  size={20}
                  color={focused ? activeColor : inactiveColor}
                  strokeWidth={focused ? 2.5 : 2}
                />
              </View>
            ),
            tabBarLabel: ({ focused }) => (
              <Text
                numberOfLines={1}
                style={{
                  color: focused ? activeColor : inactiveColor,
                  fontSize: 11,
                  lineHeight: 14,
                  marginTop: 3,
                  fontWeight: focused ? '800' : '600',
                  textAlign: 'center',
                }}
              >
                {label}
              </Text>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}