import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { useSharedValue, withTiming, useAnimatedStyle, runOnJS } from 'react-native-reanimated';
import { COLORS, RADIUS, SPACING, FONT } from '../theme';

export function Toast({
  message,
  type = 'info',
  onHide,
  duration = 2500,
}: {
  message: string;
  type?: 'success' | 'error' | 'info';
  onHide: () => void;
  duration?: number;
}) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(60);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 200 });
    translateY.value = withTiming(0, { duration: 200 });
    const t = setTimeout(() => {
      opacity.value = withTiming(0, { duration: 200 });
      translateY.value = withTiming(60, { duration: 200 }, () => runOnJS(onHide)());
    }, duration);
    return () => clearTimeout(t);
  }, [duration, onHide, opacity, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  const tone =
    type === 'success' ? { bg: '#10B981', icon: 'checkmark-circle' as const }
      : type === 'error' ? { bg: '#EF4444', icon: 'close-circle' as const }
        : { bg: '#1E3A8A', icon: 'information-circle' as const };

  return (
    <Animated.View style={[styles.wrap, animStyle, { backgroundColor: tone.bg }]} pointerEvents="none">
      <Ionicons name={tone.icon} size={18} color="#fff" />
      <Text style={styles.text}>{message}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    bottom: 96,
    left: SPACING.lg,
    right: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  text: { color: '#fff', fontSize: FONT.base, fontWeight: '600', flex: 1 },
});
