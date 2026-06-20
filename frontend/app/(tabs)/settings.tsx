import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, Switch, TextInput, ActivityIndicator, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { api, clearAuth, getStoredUser } from '@/src/api';
import { COLORS, RADIUS, SPACING, FONT } from '@/src/theme';
import { Toast } from '@/src/components/Toast';

export default function Settings() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editingPhone, setEditingPhone] = useState(false);
  const [phone, setPhone] = useState('');
  const [toast, setToast] = useState<{ message: string; type?: any } | null>(null);

  const load = useCallback(async () => {
    try {
      const [u, s] = await Promise.all([getStoredUser(), api.getSettings()]);
      setUser(u);
      setSettings(s);
      setPhone(s.whatsapp_phone || '');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const updateSetting = async (patch: any) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    try {
      await api.updateSettings(next);
    } catch (e) {
      setToast({ message: 'Failed to save', type: 'error' });
    }
  };

  const savePhone = async () => {
    if (!phone.startsWith('+')) {
      setToast({ message: 'Phone must start with + and country code', type: 'error' });
      return;
    }
    await updateSetting({ whatsapp_phone: phone });
    setEditingPhone(false);
    setToast({ message: 'WhatsApp number updated', type: 'success' });
  };

  const logout = async () => {
    await clearAuth();
    router.replace('/login');
  };

  const testWhatsApp = async () => {
    const body = encodeURIComponent('🚨 Test alert from AAD TECH Smart AHU - Connection looks good!');
    const url = `whatsapp://send?phone=${encodeURIComponent(phone)}&text=${body}`;
    const supported = await Linking.canOpenURL(url);
    if (supported) Linking.openURL(url);
    else setToast({ message: 'WhatsApp not installed on this device', type: 'info' });
  };

  if (loading || !settings || !user) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator color={COLORS.brandPrimary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={styles.header}>
          <Text style={styles.title}>Settings</Text>
        </View>

        {/* Profile */}
        <View style={styles.profile}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{user.name?.[0] || 'A'}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.profileName}>{user.name}</Text>
            <Text style={styles.profileRole}>{user.role}</Text>
            <Text style={styles.profileEmail}>{user.email}</Text>
          </View>
        </View>

        <SectionHeader title="NOTIFICATIONS" />
        <View style={styles.group}>
          <Row
            icon="logo-whatsapp"
            iconColor={COLORS.whatsapp}
            title="WhatsApp Alarms"
            subtitle="Send critical alerts to WhatsApp"
            right={
              <Switch
                value={settings.whatsapp_enabled}
                onValueChange={(v) => updateSetting({ whatsapp_enabled: v })}
                trackColor={{ true: COLORS.whatsapp, false: COLORS.borderStrong }}
                testID="toggle-whatsapp"
              />
            }
          />
          <Divider />
          {editingPhone ? (
            <View style={styles.phoneRow}>
              <Ionicons name="call" size={18} color={COLORS.brandPrimary} />
              <TextInput
                style={styles.phoneInput}
                value={phone}
                onChangeText={setPhone}
                placeholder="+919876543210"
                keyboardType="phone-pad"
                autoFocus
                testID="phone-input"
              />
              <Pressable onPress={savePhone} style={styles.saveBtn} testID="save-phone">
                <Text style={styles.saveBtnText}>Save</Text>
              </Pressable>
            </View>
          ) : (
            <Row
              icon="call-outline"
              title="WhatsApp Number"
              subtitle={settings.whatsapp_phone}
              right={
                <Pressable onPress={() => setEditingPhone(true)} testID="edit-phone">
                  <Ionicons name="create-outline" size={20} color={COLORS.brandSecondary} />
                </Pressable>
              }
            />
          )}
          <Divider />
          <Row
            icon="paper-plane-outline"
            iconColor={COLORS.whatsapp}
            title="Test WhatsApp Alert"
            subtitle="Open WhatsApp with sample alert"
            onPress={testWhatsApp}
            testID="test-whatsapp"
          />
          <Divider />
          <Row
            icon="notifications-outline"
            title="Push Notifications"
            subtitle="In-app push alerts"
            right={
              <Switch
                value={settings.push_enabled}
                onValueChange={(v) => updateSetting({ push_enabled: v })}
                trackColor={{ true: COLORS.brandPrimary, false: COLORS.borderStrong }}
                testID="toggle-push"
              />
            }
          />
        </View>

        <SectionHeader title="ADMIN" />
        <View style={styles.group}>
          <Row icon="grid-outline" title="Floor Mapping" subtitle="Configure facility layout" right={<Chevron />} />
          <Divider />
          <Row icon="options-outline" title="Parameter Configuration" subtitle="Units & defaults" right={<Chevron />} />
          <Divider />
          <Row icon="alert-circle-outline" title="Alarm Thresholds" subtitle="Set high/low limits" right={<Chevron />} />
          <Divider />
          <Row icon="people-outline" title="User & Role Management" subtitle="48 users · 6 roles" right={<Chevron />} />
        </View>

        <SectionHeader title="REPORTS" />
        <View style={styles.group}>
          <Row icon="document-text-outline" title="EC Fan Performance" subtitle="Daily · Weekly · Monthly" right={<Chevron />} />
          <Divider />
          <Row icon="flash-outline" title="Energy Consumption" subtitle="Historical analysis" right={<Chevron />} />
          <Divider />
          <Row icon="warning-outline" title="Alarm History" subtitle="Acknowledged & resolved" right={<Chevron />} />
          <Divider />
          <Row icon="construct-outline" title="Maintenance Report" subtitle="Schedule & history" right={<Chevron />} />
        </View>

        <SectionHeader title="PREFERENCES" />
        <View style={styles.group}>
          <Row
            icon="thermometer-outline"
            title="Temperature Unit"
            subtitle={settings.temp_unit === 'celsius' ? 'Celsius (°C)' : 'Fahrenheit (°F)'}
            right={
              <Pressable
                onPress={() => updateSetting({ temp_unit: settings.temp_unit === 'celsius' ? 'fahrenheit' : 'celsius' })}
                testID="toggle-temp-unit"
              >
                <Text style={styles.linkText}>Switch</Text>
              </Pressable>
            }
          />
          <Divider />
          <Row
            icon="refresh-outline"
            title="Auto Refresh"
            subtitle={`Every ${settings.auto_refresh_seconds}s`}
            right={
              <Pressable
                onPress={() => {
                  const next = settings.auto_refresh_seconds === 10 ? 30 : settings.auto_refresh_seconds === 30 ? 60 : 10;
                  updateSetting({ auto_refresh_seconds: next });
                }}
                testID="toggle-refresh"
              >
                <Text style={styles.linkText}>Cycle</Text>
              </Pressable>
            }
          />
        </View>

        <Pressable style={styles.logoutBtn} onPress={logout} testID="logout-button">
          <Ionicons name="log-out-outline" size={18} color={COLORS.error} />
          <Text style={styles.logoutText}>Logout</Text>
        </Pressable>

        <Text style={styles.footer}>AAD TECH Smart AHU v1.0 · © 2026</Text>
      </ScrollView>

      {toast && <Toast message={toast.message} type={toast.type} onHide={() => setToast(null)} />}
    </SafeAreaView>
  );
}

function SectionHeader({ title }: { title: string }) {
  return <Text style={styles.sectionHeader}>{title}</Text>;
}

function Row({
  icon, iconColor, title, subtitle, right, onPress, testID,
}: any) {
  return (
    <Pressable style={styles.row} onPress={onPress} disabled={!onPress} testID={testID}>
      <View style={[styles.rowIcon, { backgroundColor: (iconColor || COLORS.brandPrimary) + '15' }]}>
        <Ionicons name={icon} size={18} color={iconColor || COLORS.brandPrimary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSub}>{subtitle}</Text> : null}
      </View>
      {right}
    </Pressable>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

function Chevron() {
  return <Ionicons name="chevron-forward" size={18} color={COLORS.onSurfaceTertiary} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.surfaceSecondary },
  header: { padding: SPACING.lg, paddingBottom: SPACING.sm, backgroundColor: COLORS.surface },
  title: { fontSize: FONT.xxl, fontWeight: '800', color: COLORS.onSurface },
  profile: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.md,
    padding: SPACING.lg, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  avatar: {
    width: 60, height: 60, borderRadius: 30, backgroundColor: COLORS.brandPrimary,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: FONT.xl, fontWeight: '700' },
  profileName: { fontSize: FONT.lg, fontWeight: '700', color: COLORS.onSurface },
  profileRole: { fontSize: FONT.sm, color: COLORS.brandSecondary, fontWeight: '600', marginTop: 2 },
  profileEmail: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: 2 },
  sectionHeader: {
    fontSize: FONT.sm, fontWeight: '700', color: COLORS.onSurfaceTertiary, letterSpacing: 0.8,
    paddingHorizontal: SPACING.lg, paddingTop: SPACING.xl, paddingBottom: SPACING.sm,
  },
  group: {
    backgroundColor: COLORS.surface, marginHorizontal: SPACING.lg,
    borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md },
  rowIcon: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: FONT.lg, color: COLORS.onSurface, fontWeight: '500' },
  rowSub: { fontSize: FONT.sm, color: COLORS.onSurfaceTertiary, marginTop: 2 },
  divider: { height: 1, backgroundColor: COLORS.divider, marginLeft: 64 },
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md },
  phoneInput: {
    flex: 1, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md, paddingVertical: 8, fontSize: FONT.lg, color: COLORS.onSurface,
  },
  saveBtn: { backgroundColor: COLORS.brandPrimary, paddingHorizontal: SPACING.lg, paddingVertical: 8, borderRadius: RADIUS.sm },
  saveBtnText: { color: '#fff', fontWeight: '700' },
  linkText: { color: COLORS.brandSecondary, fontWeight: '600', fontSize: FONT.base },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.sm,
    margin: SPACING.lg, padding: SPACING.md, borderRadius: RADIUS.md, backgroundColor: '#FEE2E2',
  },
  logoutText: { color: COLORS.error, fontWeight: '700', fontSize: FONT.lg },
  footer: { textAlign: 'center', color: COLORS.onSurfaceTertiary, fontSize: FONT.sm, marginTop: SPACING.md },
});
