// components/Tactile3DCard.tsx
import React from 'react';
import { View, ViewProps } from 'react-native';

interface Props extends ViewProps {
  children: React.ReactNode;
  className?: string;
}

export function Tactile3DCard({ children, className = '', ...props }: Props) {
  return (
    <View
      className={`rounded-2xl p-4 bg-white dark:bg-taf-darkCard border border-slate-200 dark:border-slate-800 border-b-4 border-b-slate-300 dark:border-b-black shadow-sm ${className}`}
      {...props}
    >
      {children}
    </View>
  );
}