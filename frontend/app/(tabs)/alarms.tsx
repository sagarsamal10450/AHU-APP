import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, RefreshControl, ActivityIndicator, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { api } from '@/src/api';
import { COLORS, RADIUS, SPACING, FONT, STATUS_COLOR } from '@/src/theme';
import { FilterChips } from '@/src/components/FilterChips';
import { Toast } from '@/src/components/Toast';

export default function Alarms() {
  const [alarms, setAlarms] = useState<any[]>([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ message: string; type?: 'success' | 'error' | 'info' } | null>(null);
  const [phone, setPhone] = useState('+919876543210');

  const load = useCallback(async () => {
    try {
      const [a, s] = await Promise.all([api.listAlarms(), api.getSettings()]);
      setAlarms(a);
      if (s?.whatsapp_phone) setPhone(s.whatsapp_phone);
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

  const filtered = filter === 'all' ? alarms : alarms.filter((al) => al.severity === filter);

  const acknowledge = async (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await api.acknowledgeAlarm(id);
      setAlarms((prev) => prev.map((a) => (a.id === id ? { ...a, acknowledged: true } : a)));
      setToast({ message: 'Alarm acknowledged', type: 'success' });
    } catch (e) {
      setToast({ message: 'Failed to acknowledge', type: 'error' });
    }
  };

  const sendWhatsApp = async (alarm: any) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const body = `🚨 *AAD TECH Alert*\n${alarm.severity.toUpperCase()} • ${alarm.asset_id}\n${alarm.title}\n${alarm.message}`;
    try {
      const r = await api.whatsappAlarm(alarm.id, phone);
      if (r.status === 'sent') {
        setToast({ message: `WhatsApp sent to ${phone}`, type: 'success' });
      } else {
        // Open native WhatsApp share link as a fallback so the user can forward instantly.
        const url = `whatsapp://send?phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(body)}`;
        const supported = await Linking.canOpenURL(url);
        if (supported) {
          Linking.openURL(url);
          setToast({ message: 'Opening WhatsApp…', type: 'info' });
        } else {
          setToast({ message: 'Alert logged (WhatsApp creds not set)', type: 'info' });
        }
      }
    } catch (e) {
      setToast({ message: 'WhatsApp send failed', type: 'error' });
    }
  };

  const counts = {
    all: alarms.length,
    critical: alarms.filter((a) => a.severity === 'critical').length,
    major: alarms.filter((a) => a.severity === 'major').length,
    warning: alarms.filter((a) => a.severity === 'warning').length,
    minor: alarms.filter((a) => a.severity === 'minor').length,
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Alarm Management</Text>
          <Text style={styles.subtitle}>{counts.critical} critical · {counts.major} major</Text>
        </View>
        <View style={styles.bellWrap}>
          <Ionicons name="notifications" size={22} color={COLORS.brandPrimary} />
          {counts.all > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{counts.all}</Text>
            </View>
          )}
        </View>
      </View>

      <FilterChips
        chips={[
          { key: 'all', label: 'All', count: counts.all },
          { key: 'critical', label: 'Critical', count: counts.critical },
          { key: 'major', label: 'Major', count: counts.major },
          { key: 'warning', label: 'Warning', count: counts.warning },
          { key: 'minor', label: 'Minor', count: counts.minor },
        ]}
        selected={filter}
        onChange={setFilter}
        testIDPrefix="alarm-filter"
      />

      {loading ? (
        <ActivityIndicator color={COLORS.brandPrimary} style={{ marginTop: SPACING.xxl }} />
      ) : filtered.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Ionicons name="checkmark-circle" size={64} color={COLORS.success} />
          <Text style={styles.emptyText}>All systems normal</Text>
          <Text style={styles.emptySub}>No alarms match this filter</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <AlarmCard
              item={item}
              onAcknowledge={() => acknowledge(item.id)}
              onWhatsApp={() => sendWhatsApp(item)}
            />
          )}
          contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100 }}
          ItemSeparatorComponent={() => <View style={{ height: SPACING.md }} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.brandPrimary} />}
        />
      )}

      {toast && <Toast message={toast.message} type={toast.type} onHide={() => setToast(null)} />}
    </SafeAreaView>
  );
}

function AlarmCard({ item, onAcknowledge, onWhatsApp }: any) {
  const color = STATUS_COLOR[item.severity] || COLORS.error;
  const time = new Date(item.timestamp).toLocaleString([], { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' });
  return (
    <View style={[styles.card, { borderLeftColor: color }]} testID={`alarm-card-${item.id}`}>
      <View style={styles.cardTop}>
        <View style={{ flex: 1 }}>
          <View style={[styles.sevBadge, { backgroundColor: color + '20' }]}>
            <Ionicons name="warning" size={11} color={color} />
            <Text style={[styles.sevText, { color }]}>{item.severity.toUpperCase()}</Text>
          </View>
          <Text style={styles.alarmTitle} numberOfLines={2}>{item.title}</Text>
          <Text style={styles.alarmMeta}>{item.asset_id} · {item.parameter} · {time}</Text>
        </View>
        {item.acknowledged && (
          <View style={styles.ackBadge}>
            <Ionicons name="checkmark" size={12} color={COLORS.success} />
            <Text style={styles.ackText}>ACK</Text>
          </View>
        )}
      </View>
      <Text style={styles.alarmMessage}>{item.message}</Text>
      {item.threshold && (
        <Text style={styles.threshold}>Threshold: <Text style={{ fontWeight: '700' }}>{item.threshold}</Text></Text>
      )}
      <View style={styles.actionsRow}>
        <Pressable
          onPress={onWhatsApp}
          style={[styles.actionBtn, { backgroundColor: COLORS.whatsapp + '15', borderColor: COLORS.whatsapp }]}
          testID={`whatsapp-${item.id}`}
        >
          <Ionicons name="logo-whatsapp" size={16} color={COLORS.whatsapp} />
          <Text style={[styles.actionText, { color: COLORS.whatsapp }]}>WhatsApp</Text>
        </Pressable>
        <Pressable
          onPress={onAcknowledge}
          disabled={item.acknowledged}
          style={[styles.actionBtn, styles.ackBtn, item.acknowledged && { opacity: 0.5 }]}
          testID={`ack-${item.id}`}
        >
          <Ionicons name="checkmark-circle" size={16} color="#fff" />
          <Text style={[styles.actionText, { color: '#fff' }]}>
            {item.acknowledged ? 'Acknowledged' : 'Acknowledge'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.surfaceSecondary },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg, paddingVertical: SPACING.lg, backgroundColor: COLORS.surface,
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  title: { fontSize: FONT.xxl, fontWeight: '800', color: COLORS.onSurface },
  subtitle: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: 2 },
  bellWrap: { position: 'relative', padding: 4 },
  badge: { position: 'absolute', top: 0, right: 0, backgroundColor: COLORS.error, borderRadius: 10, minWidth: 18, paddingHorizontal: 4, alignItems: 'center' },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.md, padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border, borderLeftWidth: 5 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  sevBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: RADIUS.pill, marginBottom: 6 },
  sevText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  alarmTitle: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface, marginBottom: 4 },
  alarmMeta: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary },
  alarmMessage: { fontSize: FONT.base, color: COLORS.onSurfaceSecondary, marginTop: SPACING.sm, lineHeight: 20 },
  threshold: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: SPACING.xs },
  actionsRow: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.md },
  actionBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: RADIUS.md, borderWidth: 1.5,
  },
  ackBtn: { backgroundColor: COLORS.brandPrimary, borderColor: COLORS.brandPrimary },
  actionText: { fontSize: FONT.base, fontWeight: '700' },
  ackBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#D1FAE5', paddingHorizontal: 8, paddingVertical: 4, borderRadius: RADIUS.pill },
  ackText: { color: COLORS.success, fontSize: 10, fontWeight: '800' },
  emptyWrap: { alignItems: 'center', paddingTop: SPACING.xxxl },
  emptyText: { fontSize: FONT.xl, fontWeight: '700', color: COLORS.onSurface, marginTop: SPACING.md },
  emptySub: { fontSize: FONT.base, color: COLORS.onSurfaceTertiary, marginTop: 4 },
});
