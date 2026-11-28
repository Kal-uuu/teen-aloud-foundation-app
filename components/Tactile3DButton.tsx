// components/Tactile3DButton.tsx
import React, { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

interface Props {
  title: string;
  onPress: () => void;
  variant?: 'gradient' | 'blue' | 'orange';
  className?: string;
}

export function Tactile3DButton({
  title,
  onPress,
  variant = 'gradient',
  className = '',
}: Props) {
  const [pressed, setPressed] = useState(false);

  const lipBg =
    variant === 'orange' ? 'bg-taf-orangeDark' : 'bg-taf-blueDark';

  const colors: [string, string] =
    variant === 'gradient'
      ? ['#0C85C7', '#EF8324']
      : variant === 'orange'
      ? ['#EF8324', '#EF8324']
      : ['#0C85C7', '#0C85C7'];

  return (
    <Pressable
      onPressIn={() => {
        setPressed(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }}
      onPressOut={() => setPressed(false)}
      onPress={onPress}
      className={`rounded-xl ${lipBg} ${pressed ? 'translate-y-[2px] pb-[2px]' : 'pb-[4px]'} ${className}`}
    >
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{
          borderRadius: 11,
          paddingVertical: 10,
          paddingHorizontal: 20,
          alignItems: 'center',
          justifyContent: 'center',
          borderTopWidth: 1,
          borderTopColor: 'rgba(255, 255, 255, 0.35)',
        }}
      >
        <Text className="text-white font-bold text-sm">{title}</Text>
      </LinearGradient>
    </Pressable>
  );
}