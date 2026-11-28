// components/Tactile3DButton.tsx
import React from 'react';
import { TouchableOpacity, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

interface Props {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  className?: string;
}

export function Tactile3DButton({
  title,
  onPress,
  disabled = false,
  className = '',
}: Props) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      disabled={disabled}
      className={className}
    >
      <View className="bg-[#7A3806] rounded-2xl pb-[3px] opacity-100">
        <LinearGradient
          colors={disabled ? ['#64748B', '#475569'] : ['#0C85C7', '#EF8324']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{
            paddingVertical: 12,
            paddingHorizontal: 18,
            borderRadius: 14,
            alignItems: 'center',
            justifyContent: 'center',
            borderTopWidth: 1,
            borderTopColor: 'rgba(255,255,255,0.35)',
          }}
        >
          <Text className="text-sm font-extrabold text-white tracking-wide">
            {title}
          </Text>
        </LinearGradient>
      </View>
    </TouchableOpacity>
  );
}