import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, RefreshControl, Pressable, ActivityIndicator, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LineChart, BarChart } from 'react-native-gifted-charts';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useRouter, useFocusEffect } from 'expo-router';
import { api } from '@/src/api';
import { COLORS, RADIUS, SPACING, FONT, STATUS_COLOR } from '@/src/theme';
import { KpiCard } from '@/src/components/KpiCard';

const SCREEN_W = Dimensions.get('window').width;

export default function Dashboard() {
  const router = useRouter();
  const [kpis, setKpis] = useState<any>(null);
  const [energy, setEnergy] = useState<any[]>([]);
  const [areadp, setAreadp] = useState<any[]>([]);
  const [ahus, setAhus] = useState<any[]>([]);
  const [alarms, setAlarms] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());

  // Pulsing live indicator
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(0.3, { duration: 900 }), -1, true);
  }, [pulse]);
  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  const load = useCallback(async () => {
    try {
      const [k, e, dp, a, al] = await Promise.all([
        api.dashboardKpis(),
        api.energyTrend(),
        api.areaDp(),
        api.listAhus(),
        api.listAlarms(),
      ]);
      setKpis(k);
      setEnergy(e.series);
      setAreadp(dp.series);
      setAhus(a);
      setAlarms(al);
      setLastUpdate(new Date());
    } catch (e) {
      // ignore
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  useEffect(() => {
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  if (!kpis) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator color={COLORS.brandPrimary} />
      </View>
    );
  }

  const energyData = energy.map((p, i) => ({
    value: p.value,
    label: i % 4 === 0 ? p.hour.slice(0, 2) : '',
    frontColor: COLORS.success,
  }));
  const dpData = areadp.map((p) => ({ value: p.value, label: p.hour }));

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Dashboard</Text>
          <Text style={styles.subtitle}>Manufacturing Block A • Floor 1</Text>
        </View>
        <View style={styles.liveChip} testID="live-indicator">
          <Animated.View style={[styles.liveDot, pulseStyle]} />
          <Text style={styles.liveText}>LIVE</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 80 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.brandPrimary} />}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.updatedText}>
          Auto Refresh: 10s • Last update {lastUpdate.toLocaleTimeString()}
        </Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.kpiRow}
        >
          <KpiCard icon="business" label="Total AHUs" value={kpis.total_ahus} sublabel="All Units" testID="kpi-total-ahus" />
          <KpiCard icon="play" label="Running" value={kpis.running_ahus} sublabel={`${Math.round((kpis.running_ahus / kpis.total_ahus) * 1000) / 10}%`} tone="success" testID="kpi-running" />
          <KpiCard icon="warning" label="Critical" value={kpis.critical_ahus} sublabel="Alarms" tone="error" testID="kpi-critical" />
          <KpiCard icon="flash" label="Energy Eff" value={`${kpis.energy_efficiency}%`} sublabel="Good" tone="warning" testID="kpi-efficiency" />
          <KpiCard icon="speedometer" label="Avg Air Flow" value={kpis.avg_air_flow.toLocaleString()} unit="CFM" tone="info" testID="kpi-airflow" />
          <KpiCard icon="pulse" label="Avg RPM" value={kpis.avg_fan_rpm} unit="rpm" tone="info" testID="kpi-rpm" />
          <KpiCard icon="flash-outline" label="Total Power" value={kpis.total_power} unit="kW" tone="warning" testID="kpi-power" />
          <KpiCard icon="battery-charging" label="Energy Today" value={kpis.energy_today.toLocaleString()} unit="kWh" tone="success" testID="kpi-energy" />
        </ScrollView>

        {/* Floor map */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Floor Map · Manufacturing Block A</Text>
            <Text style={styles.sectionMeta}>{ahus.length} units</Text>
          </View>
          <View style={styles.legendRow}>
            <Legend color={COLORS.success} label={`Running ${kpis.running_ahus}`} />
            <Legend color={COLORS.warning} label={`Warning ${kpis.warning_ahus}`} />
            <Legend color={COLORS.error} label={`Critical ${kpis.critical_ahus}`} />
          </View>
          <View style={styles.floorMap}>
            <View style={styles.gridBg}>
              {Array.from({ length: 8 }).map((_, i) => (
                <View key={`r${i}`} style={[styles.gridLine, { top: `${(i + 1) * 11}%` }]} />
              ))}
              {Array.from({ length: 8 }).map((_, i) => (
                <View key={`c${i}`} style={[styles.gridLineV, { left: `${(i + 1) * 11}%` }]} />
              ))}
            </View>
            {ahus.map((a) => (
              <Pressable
                key={a.id}
                onPress={() => router.push(`/ahu/${a.id}`)}
                style={[
                  styles.ahuPin,
                  { left: `${a.x * 100}%`, top: `${a.y * 100}%`, borderColor: STATUS_COLOR[a.status] || COLORS.brand },
                ]}
                testID={`map-${a.id}`}
              >
                <View style={[styles.pinDot, { backgroundColor: STATUS_COLOR[a.status] || COLORS.brand }]} />
                <Text style={styles.pinText} numberOfLines={1}>{a.id}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Live AHU Parameters */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Live AHU Parameters</Text>
          <View style={styles.paramGrid}>
            <ParamTile icon="thermometer-outline" color={COLORS.error} label="Avg Supply" value={`${kpis.avg_supply_temp}`} unit="°C" />
            <ParamTile icon="thermometer-outline" color={COLORS.warning} label="Avg Return" value={`${kpis.avg_return_temp}`} unit="°C" />
            <ParamTile icon="water-outline" color={COLORS.brandSecondary} label="Humidity" value={`${kpis.avg_humidity}`} unit="%" />
            <ParamTile icon="speedometer-outline" color={COLORS.success} label="Static P." value={`${kpis.avg_static_pressure}`} unit="Pa" />
            <ParamTile icon="git-compare-outline" color={COLORS.brand} label="Diff P." value={`${kpis.avg_diff_pressure}`} unit="Pa" />
            <ParamTile icon="airplane-outline" color={COLORS.info} label="Air Flow" value={`${(kpis.avg_air_flow / 1000).toFixed(1)}K`} unit="CFM" />
            <ParamTile icon="cloud-outline" color={COLORS.onSurfaceTertiary} label="CO₂" value={`${kpis.avg_co2}`} unit="ppm" />
            <ParamTile icon="ellipse-outline" color="#A855F7" label="PM2.5" value={`${kpis.avg_pm25}`} unit="μg/m³" />
          </View>
        </View>

        {/* Energy chart */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Energy Consumption (kWh)</Text>
          <View style={{ marginLeft: -SPACING.sm }}>
            <BarChart
              data={energyData}
              barWidth={SCREEN_W / 32}
              spacing={6}
              hideRules
              barBorderRadius={3}
              xAxisLabelTextStyle={{ color: COLORS.onSurfaceTertiary, fontSize: 10 }}
              yAxisTextStyle={{ color: COLORS.onSurfaceTertiary, fontSize: 10 }}
              yAxisColor={COLORS.border}
              xAxisColor={COLORS.border}
              height={140}
              maxValue={Math.max(...energy.map((p) => p.value), 1500) * 1.1}
              noOfSections={4}
              isAnimated
              animationDuration={500}
            />
          </View>
        </View>

        {/* Area ΔP chart */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Area ΔP (Pa)</Text>
          <View style={{ marginLeft: -SPACING.sm }}>
            <LineChart
              data={dpData}
              thickness={2}
              color={COLORS.brandSecondary}
              hideDataPoints={false}
              dataPointsColor={COLORS.brandSecondary}
              hideRules
              xAxisLabelTextStyle={{ color: COLORS.onSurfaceTertiary, fontSize: 10 }}
              yAxisTextStyle={{ color: COLORS.onSurfaceTertiary, fontSize: 10 }}
              yAxisColor={COLORS.border}
              xAxisColor={COLORS.border}
              height={140}
              maxValue={400}
              noOfSections={4}
              isAnimated
              animationDuration={500}
              curved
            />
          </View>
        </View>

        {/* Active Alarms */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Active Alarms</Text>
            <Pressable onPress={() => router.push('/(tabs)/alarms')} testID="dashboard-view-all-alarms">
              <Text style={styles.linkText}>View All</Text>
            </Pressable>
          </View>
          {alarms.slice(0, 5).map((al) => (
            <View key={al.id} style={[styles.alarmRow, { borderLeftColor: STATUS_COLOR[al.severity] || COLORS.error }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.alarmTitle} numberOfLines={1}>{al.title}</Text>
                <Text style={styles.alarmMeta} numberOfLines={1}>
                  {al.asset_id} • {new Date(al.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
              <View style={[styles.severityPill, { backgroundColor: (STATUS_COLOR[al.severity] || COLORS.error) + '20' }]}>
                <Text style={[styles.severityText, { color: STATUS_COLOR[al.severity] || COLORS.error }]}>
                  {al.severity.toUpperCase()}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginRight: SPACING.md }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
      <Text style={{ color: COLORS.onSurfaceSecondary, fontSize: FONT.sm }}>{label}</Text>
    </View>
  );
}

function ParamTile({ icon, color, label, value, unit }: any) {
  return (
    <View style={styles.paramTile}>
      <View style={[styles.paramIcon, { backgroundColor: color + '20' }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={styles.paramLabel} numberOfLines={1}>{label}</Text>
      <Text style={styles.paramValue}>
        {value} <Text style={styles.paramUnit}>{unit}</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.surfaceSecondary },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, paddingBottom: SPACING.sm,
    backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  title: { fontSize: FONT.xxl, fontWeight: '800', color: COLORS.onSurface },
  subtitle: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: 2 },
  liveChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#FEE2E2', paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.pill,
  },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.error },
  liveText: { color: COLORS.error, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  updatedText: { color: COLORS.onSurfaceTertiary, fontSize: FONT.sm, paddingHorizontal: SPACING.lg, paddingTop: SPACING.md },
  kpiRow: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md },
  section: {
    backgroundColor: COLORS.surface, marginHorizontal: SPACING.lg, marginTop: SPACING.md,
    borderRadius: RADIUS.md, padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: SPACING.md },
  sectionTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface, marginBottom: SPACING.sm },
  sectionMeta: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: SPACING.md },
  floorMap: {
    height: 280, backgroundColor: '#F8FAFC', borderRadius: RADIUS.md, borderWidth: 1,
    borderColor: COLORS.border, overflow: 'hidden', position: 'relative',
  },
  gridBg: { ...StyleSheet.absoluteFillObject },
  gridLine: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: '#E2E8F0' },
  gridLineV: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: '#E2E8F0' },
  ahuPin: {
    position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: '#fff',
    borderWidth: 1.5, transform: [{ translateX: -28 }, { translateY: -14 }],
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1,
  },
  pinDot: { width: 6, height: 6, borderRadius: 3 },
  pinText: { fontSize: 10, fontWeight: '700', color: COLORS.onSurface },
  paramGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  paramTile: {
    width: '47.5%', backgroundColor: COLORS.surfaceSecondary, padding: SPACING.md,
    borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border,
  },
  paramIcon: { width: 30, height: 30, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  paramLabel: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary },
  paramValue: { fontSize: FONT.xl, fontWeight: '700', color: COLORS.onSurface, marginTop: 2 },
  paramUnit: { fontSize: FONT.sm, fontWeight: '500', color: COLORS.onSurfaceTertiary },
  alarmRow: {
    flexDirection: 'row', alignItems: 'center', borderLeftWidth: 4,
    backgroundColor: COLORS.surfaceSecondary, padding: SPACING.md, borderRadius: RADIUS.sm,
    marginBottom: SPACING.sm,
  },
  alarmTitle: { fontSize: FONT.base, fontWeight: '600', color: COLORS.onSurface },
  alarmMeta: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: 2 },
  severityPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: RADIUS.pill },
  severityText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  linkText: { color: COLORS.brandSecondary, fontWeight: '600', fontSize: FONT.base },
});
