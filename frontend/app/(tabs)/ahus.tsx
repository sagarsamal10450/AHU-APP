import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, RefreshControl, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { api } from '@/src/api';
import { COLORS, RADIUS, SPACING, FONT, STATUS_COLOR } from '@/src/theme';
import { FilterChips } from '@/src/components/FilterChips';

export default function AHUList() {
  const router = useRouter();
  const [ahus, setAhus] = useState<any[]>([]);
  const [fans, setFans] = useState<any[]>([]);
  const [filter, setFilter] = useState('all');
  const [tab, setTab] = useState<'ahu' | 'fan'>('ahu');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [a, f] = await Promise.all([api.listAhus(), api.listFans()]);
      setAhus(a);
      setFans(f);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  useEffect(() => {
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true); await load(); setRefreshing(false);
  }, [load]);

  const filteredAhus = filter === 'all' ? ahus : ahus.filter((a) => a.status === filter);
  const filteredFans = filter === 'all' ? fans : fans.filter((f) => f.status === filter);

  const counts = {
    all: tab === 'ahu' ? ahus.length : fans.length,
    running: (tab === 'ahu' ? ahus : fans).filter((x) => x.status === 'running').length,
    warning: (tab === 'ahu' ? ahus : fans).filter((x) => x.status === 'warning').length,
    critical: (tab === 'ahu' ? ahus : fans).filter((x) => x.status === 'critical').length,
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>{tab === 'ahu' ? 'AHU Overview' : 'EC Fan Monitoring'}</Text>
        <Text style={styles.subtitle}>Manufacturing Block A</Text>
      </View>

      <View style={styles.tabs}>
        <Pressable
          style={[styles.tabBtn, tab === 'ahu' && styles.tabBtnActive]}
          onPress={() => setTab('ahu')}
          testID="tab-ahu"
        >
          <Text style={[styles.tabText, tab === 'ahu' && styles.tabTextActive]}>AHUs</Text>
        </Pressable>
        <Pressable
          style={[styles.tabBtn, tab === 'fan' && styles.tabBtnActive]}
          onPress={() => setTab('fan')}
          testID="tab-fan"
        >
          <Text style={[styles.tabText, tab === 'fan' && styles.tabTextActive]}>EC Fans</Text>
        </Pressable>
      </View>

      <FilterChips
        chips={[
          { key: 'all', label: 'All', count: counts.all },
          { key: 'running', label: 'Running', count: counts.running },
          { key: 'warning', label: 'Warning', count: counts.warning },
          { key: 'critical', label: 'Critical', count: counts.critical },
        ]}
        selected={filter}
        onChange={setFilter}
        testIDPrefix="filter"
      />

      {loading ? (
        <ActivityIndicator color={COLORS.brandPrimary} style={{ marginTop: SPACING.xxl }} />
      ) : tab === 'ahu' ? (
        <FlatList
          data={filteredAhus}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <AHUCard item={item} onPress={() => router.push(`/ahu/${item.id}`)} />}
          contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100 }}
          ItemSeparatorComponent={() => <View style={{ height: SPACING.md }} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.brandPrimary} />}
          ListEmptyComponent={<EmptyState />}
        />
      ) : (
        <FlatList
          data={filteredFans}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <FanCard item={item} />}
          contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100 }}
          ItemSeparatorComponent={() => <View style={{ height: SPACING.md }} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.brandPrimary} />}
          ListEmptyComponent={<EmptyState />}
        />
      )}
    </SafeAreaView>
  );
}

function AHUCard({ item, onPress }: any) {
  const color = STATUS_COLOR[item.status] || COLORS.brand;
  return (
    <Pressable style={[styles.card, { borderLeftColor: color }]} onPress={onPress} testID={`ahu-card-${item.id}`}>
      <View style={styles.cardHeader}>
        <View>
          <Text style={styles.cardTitle}>{item.id}</Text>
          <Text style={styles.cardSub}>{item.location}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: color + '20' }]}>
          <View style={[styles.statusDot, { backgroundColor: color }]} />
          <Text style={[styles.statusText, { color }]}>{item.status.toUpperCase()}</Text>
        </View>
      </View>
      <View style={styles.miniGrid}>
        <MiniStat icon="thermometer-outline" label="Supply" value={`${item.supply_air_temp}°C`} />
        <MiniStat icon="water-outline" label="Humidity" value={`${item.humidity}%`} />
        <MiniStat icon="speedometer-outline" label="RPM" value={`${item.fan_rpm}`} />
        <MiniStat icon="flash-outline" label="Power" value={`${item.power}kW`} />
        <MiniStat icon="git-compare-outline" label="Static P." value={`${item.static_pressure}Pa`} />
        <MiniStat icon="airplane-outline" label="Air Flow" value={`${(item.air_flow / 1000).toFixed(1)}K`} />
      </View>
      <View style={styles.cardFooter}>
        <Text style={styles.footerText}>Tap for detail · EC Fan trends</Text>
        <Ionicons name="chevron-forward" size={16} color={COLORS.onSurfaceTertiary} />
      </View>
    </Pressable>
  );
}

function FanCard({ item }: any) {
  const color = STATUS_COLOR[item.status] || COLORS.brand;
  return (
    <View style={[styles.card, { borderLeftColor: color }]} testID={`fan-card-${item.id}`}>
      <View style={styles.cardHeader}>
        <View>
          <Text style={styles.cardTitle}>{item.id}</Text>
          <Text style={styles.cardSub}>Linked to {item.linked_ahu}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: color + '20' }]}>
          <View style={[styles.statusDot, { backgroundColor: color }]} />
          <Text style={[styles.statusText, { color }]}>{item.status.toUpperCase()}</Text>
        </View>
      </View>
      <View style={styles.miniGrid}>
        <MiniStat icon="speedometer-outline" label="Fan Speed" value={`${item.fan_speed_pct}%`} />
        <MiniStat icon="pulse-outline" label="RPM" value={`${item.rpm}`} />
        <MiniStat icon="flash-outline" label="Power" value={`${item.power}kW`} />
        <MiniStat icon="flash" label="Current" value={`${item.current}A`} />
        <MiniStat icon="thermometer-outline" label="Temp" value={`${item.temperature}°C`} />
        <MiniStat icon="git-compare-outline" label="Voltage" value={`${item.voltage}V`} />
      </View>
      <View style={styles.vibRow}>
        <Text style={styles.vibLabel}>Vibration (mm/s):</Text>
        <VibChip axis="X" v={item.vibration_x} />
        <VibChip axis="Y" v={item.vibration_y} />
        <VibChip axis="Z" v={item.vibration_z} />
      </View>
      {item.alarm_message !== 'No Alarm' && (
        <View style={styles.alarmStrip}>
          <Ionicons name="warning" size={14} color={COLORS.error} />
          <Text style={styles.alarmStripText}>{item.alarm_message}</Text>
        </View>
      )}
    </View>
  );
}

function VibChip({ axis, v }: { axis: string; v: number }) {
  const isHigh = v >= 3;
  const color = isHigh ? COLORS.error : v >= 2.5 ? COLORS.warning : COLORS.success;
  return (
    <View style={[styles.vibChip, { backgroundColor: color + '20' }]}>
      <Text style={[styles.vibText, { color }]}>{axis} {v}</Text>
    </View>
  );
}

function MiniStat({ icon, label, value }: any) {
  return (
    <View style={styles.miniStat}>
      <Ionicons name={icon} size={14} color={COLORS.onSurfaceTertiary} />
      <View style={{ marginLeft: 6 }}>
        <Text style={styles.miniLabel}>{label}</Text>
        <Text style={styles.miniValue}>{value}</Text>
      </View>
    </View>
  );
}

function EmptyState() {
  return (
    <View style={{ alignItems: 'center', paddingTop: SPACING.xxxl }}>
      <Ionicons name="cube-outline" size={48} color={COLORS.onSurfaceTertiary} />
      <Text style={{ color: COLORS.onSurfaceTertiary, marginTop: SPACING.md }}>No units match this filter.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.surfaceSecondary },
  header: { padding: SPACING.lg, paddingBottom: SPACING.sm, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title: { fontSize: FONT.xxl, fontWeight: '800', color: COLORS.onSurface },
  subtitle: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: 2 },
  tabs: { flexDirection: 'row', backgroundColor: COLORS.surface, paddingHorizontal: SPACING.lg, gap: SPACING.lg, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  tabBtn: { paddingVertical: SPACING.md, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabBtnActive: { borderBottomColor: COLORS.brandPrimary },
  tabText: { fontSize: FONT.base, color: COLORS.onSurfaceTertiary, fontWeight: '600' },
  tabTextActive: { color: COLORS.brandPrimary },
  card: {
    backgroundColor: COLORS.surface, borderRadius: RADIUS.md, padding: SPACING.lg,
    borderWidth: 1, borderColor: COLORS.border, borderLeftWidth: 4,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: SPACING.md },
  cardTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface },
  cardSub: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: 2 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  miniGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md, marginBottom: SPACING.sm },
  miniStat: { flexDirection: 'row', alignItems: 'center', width: '30%', marginBottom: SPACING.sm },
  miniLabel: { fontSize: 10, color: COLORS.onSurfaceTertiary },
  miniValue: { fontSize: FONT.base, color: COLORS.onSurface, fontWeight: '600' },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: SPACING.sm, borderTopWidth: 1, borderTopColor: COLORS.divider },
  footerText: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary },
  vibRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingTop: SPACING.sm, borderTopWidth: 1, borderTopColor: COLORS.divider, flexWrap: 'wrap' },
  vibLabel: { fontSize: FONT.sm, color: COLORS.onSurfaceSecondary, fontWeight: '600' },
  vibChip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: RADIUS.sm },
  vibText: { fontSize: FONT.sm, fontWeight: '700' },
  alarmStrip: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: SPACING.md, padding: SPACING.sm, backgroundColor: '#FEF2F2', borderRadius: RADIUS.sm },
  alarmStripText: { color: COLORS.error, fontSize: FONT.sm, fontWeight: '600' },
});
