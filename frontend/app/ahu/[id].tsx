import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LineChart } from 'react-native-gifted-charts';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '@/src/api';
import { COLORS, RADIUS, SPACING, FONT, STATUS_COLOR } from '@/src/theme';

const SCREEN_W = Dimensions.get('window').width;

export default function AHUDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [ahu, setAhu] = useState<any>(null);
  const [trend, setTrend] = useState<any>(null);
  const [fans, setFans] = useState<any[]>([]);
  const [range, setRange] = useState<'1H' | '24H' | '7D' | '30D'>('24H');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [a, t, allFans] = await Promise.all([api.getAhu(id), api.ahuTrend(id), api.listFans()]);
      setAhu(a);
      setTrend(t);
      setFans(allFans.filter((f: any) => f.linked_ahu === id));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loading || !ahu) {
    return (
      <SafeAreaView style={[styles.root, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator color={COLORS.brandPrimary} />
      </SafeAreaView>
    );
  }

  const color = STATUS_COLOR[ahu.status] || COLORS.brand;
  const rpmData = (trend?.rpm || []).map((p: any) => ({ value: p.value, label: '' }));
  const tempData = (trend?.temperature || []).map((p: any) => ({ value: p.value, label: '' }));

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} testID="back-button" hitSlop={8}>
          <Ionicons name="chevron-back" size={26} color={COLORS.onSurface} />
        </Pressable>
        <View style={{ flex: 1, marginLeft: SPACING.sm }}>
          <Text style={styles.title}>{ahu.id}</Text>
          <Text style={styles.subtitle}>{ahu.location} · {ahu.floor}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: color + '20' }]}>
          <View style={[styles.statusDot, { backgroundColor: color }]} />
          <Text style={[styles.statusText, { color }]}>{ahu.status.toUpperCase()}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 80 }}>
        {/* Parameter grid */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Live Parameters</Text>
          <View style={styles.grid}>
            <ParamBig icon="thermometer" tone={COLORS.error} label="Supply Temp" value={ahu.supply_air_temp} unit="°C" />
            <ParamBig icon="thermometer" tone={COLORS.warning} label="Return Temp" value={ahu.return_air_temp} unit="°C" />
            <ParamBig icon="water" tone={COLORS.brandSecondary} label="Humidity" value={ahu.humidity} unit="%" />
            <ParamBig icon="speedometer" tone={COLORS.success} label="Static P." value={ahu.static_pressure} unit="Pa" />
            <ParamBig icon="git-compare" tone={COLORS.brand} label="Diff P." value={ahu.diff_pressure} unit="Pa" />
            <ParamBig icon="airplane" tone={COLORS.info} label="Air Flow" value={ahu.air_flow.toLocaleString()} unit="CFM" />
            <ParamBig icon="pulse" tone={COLORS.brandPrimary} label="Fan RPM" value={ahu.fan_rpm} unit="rpm" />
            <ParamBig icon="flash" tone={COLORS.warning} label="Power" value={ahu.power} unit="kW" />
            <ParamBig icon="cloud" tone={COLORS.onSurfaceTertiary} label="CO₂" value={ahu.co2} unit="ppm" />
            <ParamBig icon="ellipse" tone="#A855F7" label="PM2.5" value={ahu.pm25} unit="μg/m³" />
          </View>
        </View>

        {/* Range Selector */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Performance Trends</Text>
            <View style={styles.rangeRow}>
              {(['1H', '24H', '7D', '30D'] as const).map((r) => (
                <Pressable
                  key={r}
                  onPress={() => setRange(r)}
                  style={[styles.rangeBtn, range === r && styles.rangeBtnActive]}
                  testID={`range-${r}`}
                >
                  <Text style={[styles.rangeText, range === r && styles.rangeTextActive]}>{r}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <Text style={styles.chartLabel}>Fan RPM</Text>
          <LineChart
            data={rpmData}
            thickness={2.5}
            color={COLORS.brandSecondary}
            hideDataPoints
            hideRules
            height={120}
            initialSpacing={6}
            spacing={Math.max(8, (SCREEN_W - 100) / rpmData.length)}
            yAxisColor={COLORS.border}
            xAxisColor={COLORS.border}
            yAxisTextStyle={{ color: COLORS.onSurfaceTertiary, fontSize: 10 }}
            isAnimated
            curved
            areaChart
            startFillColor={COLORS.brandSecondary}
            endFillColor={COLORS.brandSecondary}
            startOpacity={0.25}
            endOpacity={0.02}
          />

          <Text style={[styles.chartLabel, { marginTop: SPACING.md }]}>Temperature (°C)</Text>
          <LineChart
            data={tempData}
            thickness={2.5}
            color={COLORS.error}
            hideDataPoints
            hideRules
            height={100}
            initialSpacing={6}
            spacing={Math.max(8, (SCREEN_W - 100) / tempData.length)}
            yAxisColor={COLORS.border}
            xAxisColor={COLORS.border}
            yAxisTextStyle={{ color: COLORS.onSurfaceTertiary, fontSize: 10 }}
            isAnimated
            curved
          />
        </View>

        {/* Linked Fans */}
        {fans.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Linked EC Fans</Text>
            {fans.map((f) => {
              const fc = STATUS_COLOR[f.status] || COLORS.brand;
              return (
                <View key={f.id} style={[styles.fanCard, { borderLeftColor: fc }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fanTitle}>{f.id}</Text>
                    <Text style={styles.fanMeta}>{f.fan_speed_pct}% · {f.rpm} RPM · {f.power} kW</Text>
                    <View style={styles.vibRow}>
                      <Text style={styles.vibTxt}>X {f.vibration_x}</Text>
                      <Text style={styles.vibTxt}>Y {f.vibration_y}</Text>
                      <Text style={styles.vibTxt}>Z {f.vibration_z}</Text>
                    </View>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: fc + '20' }]}>
                    <Text style={[styles.statusText, { color: fc }]}>{f.status.toUpperCase()}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function ParamBig({ icon, tone, label, value, unit }: any) {
  return (
    <View style={styles.paramBig}>
      <View style={[styles.paramBigIcon, { backgroundColor: tone + '15' }]}>
        <Ionicons name={icon} size={18} color={tone} />
      </View>
      <Text style={styles.paramBigLabel}>{label}</Text>
      <Text style={styles.paramBigValue}>
        {value} <Text style={styles.paramBigUnit}>{unit}</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.surfaceSecondary },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md,
    backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  title: { fontSize: FONT.xl, fontWeight: '800', color: COLORS.onSurface },
  subtitle: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: 2 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.pill },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  section: {
    backgroundColor: COLORS.surface, marginHorizontal: SPACING.lg, marginTop: SPACING.md,
    borderRadius: RADIUS.md, padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: SPACING.md },
  sectionTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface, marginBottom: SPACING.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  paramBig: { width: '47.5%', backgroundColor: COLORS.surfaceSecondary, padding: SPACING.md, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  paramBigIcon: { width: 30, height: 30, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  paramBigLabel: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary },
  paramBigValue: { fontSize: FONT.xl, fontWeight: '700', color: COLORS.onSurface, marginTop: 2 },
  paramBigUnit: { fontSize: FONT.sm, fontWeight: '500', color: COLORS.onSurfaceTertiary },
  rangeRow: { flexDirection: 'row', gap: 4, backgroundColor: COLORS.surfaceSecondary, padding: 3, borderRadius: RADIUS.md },
  rangeBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  rangeBtnActive: { backgroundColor: COLORS.brandPrimary },
  rangeText: { fontSize: FONT.sm, color: COLORS.onSurfaceSecondary, fontWeight: '600' },
  rangeTextActive: { color: '#fff' },
  chartLabel: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginBottom: 4, fontWeight: '600' },
  fanCard: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.md,
    padding: SPACING.md, backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.sm,
    borderLeftWidth: 4, marginBottom: SPACING.sm,
  },
  fanTitle: { fontSize: FONT.base, fontWeight: '700', color: COLORS.onSurface },
  fanMeta: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: 2 },
  vibRow: { flexDirection: 'row', gap: SPACING.md, marginTop: 4 },
  vibTxt: { fontSize: FONT.sm, color: COLORS.onSurfaceSecondary, fontWeight: '600' },
});
