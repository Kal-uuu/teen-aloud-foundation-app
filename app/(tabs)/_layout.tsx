// app/(tabs)/_layout.tsx
import React from 'react';
import { View, Text, TouchableOpacity, useColorScheme } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookOpen, Headphones, Mic2, NotebookPen } from 'lucide-react-native';

const TAB_META: Record<
  string,
  {
    label: string;
    Icon: React.ComponentType<{
      size?: number;
      color?: string;
      strokeWidth?: number;
    }>;
  }
> = {
  devotional: { label: 'Devotional', Icon: BookOpen },
  podcast: { label: 'Podcast', Icon: Headphones },
  sermons: { label: 'Sermons', Icon: Mic2 },
  notes: { label: 'Notes', Icon: NotebookPen },
};

// Props the Tabs navigator passes to a custom tabBar (expo-router ships its
// own fork of react-navigation, so the type is derived rather than imported).
type BottomTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

// Max width per tab; tabs shrink evenly on narrow phones (e.g. 360dp Android).
const TAB_BOX_WIDTH = 92;
const TAB_BOX_HEIGHT = 62;
const TAB_RADIUS = 22;

function CustomPillTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const insets = useSafeAreaInsets();

  const barBg = isDark ? '#05080F' : '#FFFFFF';
  const borderTop = isDark ? '#111827' : '#E2E8F0';

  const pillFaceBg = isDark ? '#072334' : '#E0F2FE';
  const pillUnderLipBg = isDark ? '#03060C' : '#BAE6FD';

  const activeTint = isDark ? '#2BB3F3' : '#0C85C7';
  const inactiveTint = isDark ? '#94A3B8' : '#64748B';

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        backgroundColor: barBg,
        borderTopWidth: 1,
        borderTopColor: borderTop,
        paddingTop: 8,
        paddingBottom: Math.max(insets.bottom, 12),
        paddingHorizontal: 8,
      }}
    >
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const meta = TAB_META[route.name] ?? {
          label: route.name,
          Icon: BookOpen,
        };
        const IconComponent = meta.Icon;
        const tint = focused ? activeTint : inactiveTint;

        const onPress = () => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigateToTab(route.key);
          }
        };

        return (
          <TouchableOpacity
            key={route.key}
            onPress={onPress}
            activeOpacity={0.88}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={meta.label}
            style={{
              flex: 1,
              maxWidth: TAB_BOX_WIDTH,
              height: TAB_BOX_HEIGHT,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* Bottom-only 3D shadow lip when selected */}
            {focused && (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: 5,
                  bottom: -4,
                  borderRadius: TAB_RADIUS,
                  backgroundColor: pillUnderLipBg,
                }}
              />
            )}

            {/* Fixed-size pill/slot container */}
            <View
              style={{
                width: '100%',
                height: TAB_BOX_HEIGHT,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: TAB_RADIUS,
                backgroundColor: focused ? pillFaceBg : 'transparent',
              }}
            >
              <IconComponent
                size={22}
                color={tint}
                strokeWidth={focused ? 2.2 : 1.9}
              />
              <Text
                numberOfLines={1}
                style={{
                  marginTop: 4,
                  fontSize: 12,
                  fontWeight: focused ? '700' : '600',
                  color: tint,
                }}
              >
                {meta.label}
              </Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <CustomPillTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="devotional" options={{ title: 'Devotional' }} />
      <Tabs.Screen name="podcast" options={{ title: 'Podcast' }} />
      <Tabs.Screen name="sermons" options={{ title: 'Sermons' }} />
      <Tabs.Screen name="notes" options={{ title: 'Notes' }} />
    </Tabs>
  );
}