import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING, FONT } from '../theme';

export function KpiCard({
  icon,
  label,
  value,
  unit,
  sublabel,
  tone = 'default',
  testID,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string | number;
  unit?: string;
  sublabel?: string;
  tone?: 'default' | 'success' | 'warning' | 'error' | 'info';
  testID?: string;
}) {
  const toneMap: Record<string, { bg: string; color: string }> = {
    default: { bg: COLORS.brandTertiary, color: COLORS.brandPrimary },
    success: { bg: '#D1FAE5', color: COLORS.success },
    warning: { bg: '#FEF3C7', color: COLORS.warning },
    error: { bg: '#FEE2E2', color: COLORS.error },
    info: { bg: '#DBEAFE', color: COLORS.brandSecondary },
  };
  const t = toneMap[tone];
  return (
    <View style={styles.card} testID={testID}>
      <View style={[styles.iconBox, { backgroundColor: t.bg }]}>
        <Ionicons name={icon} size={20} color={t.color} />
      </View>
      <Text style={styles.label} numberOfLines={1}>{label}</Text>
      <Text style={styles.value} numberOfLines={1}>
        {value}
        {unit ? <Text style={styles.unit}> {unit}</Text> : null}
      </Text>
      {sublabel ? <Text style={[styles.sublabel, { color: t.color }]}>{sublabel}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    width: 150,
    marginRight: SPACING.md,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },
  label: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginBottom: 2 },
  value: { fontSize: FONT.xl, fontWeight: '700', color: COLORS.onSurface },
  unit: { fontSize: FONT.sm, fontWeight: '500', color: COLORS.onSurfaceTertiary },
  sublabel: { fontSize: FONT.sm, marginTop: 2, fontWeight: '600' },
});
