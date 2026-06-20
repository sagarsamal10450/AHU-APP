import React from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet } from 'react-native';
import { COLORS, RADIUS, SPACING, FONT } from '../theme';

export type Chip = { key: string; label: string; count?: number };

export function FilterChips({
  chips,
  selected,
  onChange,
  testIDPrefix,
}: {
  chips: Chip[];
  selected: string;
  onChange: (k: string) => void;
  testIDPrefix?: string;
}) {
  return (
    <View style={styles.row}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {chips.map((c) => {
          const active = c.key === selected;
          return (
            <Pressable
              key={c.key}
              onPress={() => onChange(c.key)}
              style={[styles.chip, active && styles.chipActive]}
              testID={testIDPrefix ? `${testIDPrefix}-${c.key}` : undefined}
            >
              <Text style={[styles.text, active && styles.textActive]} numberOfLines={1}>
                {c.label}
                {c.count !== undefined ? ` ${c.count}` : ''}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { height: 56, justifyContent: 'center', backgroundColor: COLORS.surface },
  content: { gap: SPACING.sm, paddingHorizontal: SPACING.lg, alignItems: 'center' },
  chip: {
    height: 36,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  chipActive: { backgroundColor: COLORS.brandPrimary, borderColor: COLORS.brandPrimary },
  text: { fontSize: FONT.base, color: COLORS.onSurfaceSecondary, fontWeight: '500' },
  textActive: { color: COLORS.onBrandPrimary, fontWeight: '600' },
});
