import React, { useState } from 'react';
import {
  View, Text, TextInput, Pressable, StyleSheet, KeyboardAvoidingView,
  Platform, ActivityIndicator, ScrollView,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { api, saveAuth } from '@/src/api';
import { COLORS, RADIUS, SPACING, FONT } from '@/src/theme';

export default function Login() {
  const router = useRouter();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setError(null);
    if (!username.trim() || !password.trim()) {
      setError('Please enter username and password');
      return;
    }
    setLoading(true);
    try {
      const res = await api.login(username.trim(), password);
      await saveAuth(res.access_token, res.user);
      router.replace('/(tabs)/dashboard');
    } catch (e: any) {
      setError('Invalid username or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero} testID="login-hero">
          <Image
            source={{ uri: 'https://images.pexels.com/photos/7605260/pexels-photo-7605260.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940' }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          <LinearGradient
            colors={['rgba(15,23,42,0.65)', 'rgba(30,58,138,0.95)']}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.heroContent}>
            <View style={styles.logoCircle}>
              <Ionicons name="leaf" size={22} color="#10B981" />
            </View>
            <Text style={styles.brandText}>AAD TECH</Text>
            <Text style={styles.brandSub}>Smart AHU Management</Text>
            <Text style={styles.tagline}>Real-time Monitoring.{'\n'}Intelligent Analytics. Optimized Performance.</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.welcome}>Welcome back</Text>
          <Text style={styles.welcomeSub}>Please login to your account.</Text>

          <View style={styles.inputWrap}>
            <Ionicons name="person-outline" size={18} color={COLORS.onSurfaceTertiary} />
            <TextInput
              testID="login-username-input"
              style={styles.input}
              placeholder="Username"
              placeholderTextColor={COLORS.onSurfaceTertiary}
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={styles.inputWrap}>
            <Ionicons name="lock-closed-outline" size={18} color={COLORS.onSurfaceTertiary} />
            <TextInput
              testID="login-password-input"
              style={styles.input}
              placeholder="Password"
              placeholderTextColor={COLORS.onSurfaceTertiary}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPass}
            />
            <Pressable onPress={() => setShowPass((v) => !v)} testID="login-toggle-password">
              <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={18} color={COLORS.onSurfaceTertiary} />
            </Pressable>
          </View>

          <View style={styles.rowBetween}>
            <Pressable
              onPress={() => setRemember((v) => !v)}
              style={styles.rememberRow}
              testID="login-remember-toggle"
            >
              <View style={[styles.checkbox, remember && styles.checkboxOn]}>
                {remember && <Ionicons name="checkmark" size={12} color="#fff" />}
              </View>
              <Text style={styles.rememberText}>Remember me</Text>
            </Pressable>
            <Pressable testID="login-forgot-link">
              <Text style={styles.link}>Forgot Password?</Text>
            </Pressable>
          </View>

          {error ? <Text style={styles.error} testID="login-error">{error}</Text> : null}

          <Pressable
            onPress={handleLogin}
            disabled={loading}
            style={[styles.cta, loading && { opacity: 0.7 }]}
            testID="login-submit-button"
          >
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.ctaText}>Login</Text>}
          </Pressable>

          <View style={styles.dividerRow}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.divider} />
          </View>

          <Pressable style={styles.ssoBtn} testID="login-sso-button">
            <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.brandPrimary} />
            <Text style={styles.ssoText}>Login with Single Sign-On (SSO)</Text>
          </Pressable>

          <Text style={styles.footer}>© 2026 AAD TECH. All rights reserved.</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.surface },
  scroll: { flexGrow: 1, backgroundColor: COLORS.surface },
  hero: { height: 320, justifyContent: 'flex-end' },
  heroContent: { padding: SPACING.xl, paddingBottom: SPACING.xxl, alignItems: 'flex-start' },
  logoCircle: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center', marginBottom: SPACING.md,
    borderWidth: 3, borderColor: '#FFD54F',
  },
  brandText: { color: '#fff', fontSize: 28, fontWeight: '800', letterSpacing: 1 },
  brandSub: { color: '#BFDBFE', fontSize: FONT.lg, fontWeight: '600', marginTop: 2 },
  tagline: { color: '#E0E7FF', fontSize: FONT.base, marginTop: SPACING.md, lineHeight: 20 },
  card: {
    backgroundColor: COLORS.surface,
    marginTop: -24,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: SPACING.xl,
    paddingTop: SPACING.xxl,
    minHeight: 480,
  },
  welcome: { fontSize: FONT.xxl, fontWeight: '700', color: COLORS.onSurface },
  welcomeSub: { fontSize: FONT.base, color: COLORS.onSurfaceTertiary, marginTop: 4, marginBottom: SPACING.xl },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md, paddingVertical: Platform.OS === 'ios' ? 14 : 8,
    marginBottom: SPACING.md, gap: SPACING.sm,
  },
  input: { flex: 1, fontSize: FONT.lg, color: COLORS.onSurface, paddingVertical: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: SPACING.xs },
  rememberRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  checkbox: {
    width: 18, height: 18, borderRadius: 4, borderWidth: 1.5, borderColor: COLORS.borderStrong,
    alignItems: 'center', justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: COLORS.brandPrimary, borderColor: COLORS.brandPrimary },
  rememberText: { color: COLORS.onSurfaceSecondary, fontSize: FONT.base },
  link: { color: COLORS.brandSecondary, fontSize: FONT.base, fontWeight: '600' },
  cta: {
    backgroundColor: COLORS.brandPrimary, borderRadius: RADIUS.md,
    paddingVertical: 16, alignItems: 'center', marginTop: SPACING.lg,
  },
  ctaText: { color: '#fff', fontSize: FONT.lg, fontWeight: '700' },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginTop: SPACING.xl, gap: SPACING.md },
  divider: { flex: 1, height: 1, backgroundColor: COLORS.border },
  dividerText: { color: COLORS.onSurfaceTertiary, fontSize: FONT.sm },
  ssoBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.sm,
    borderWidth: 1.5, borderColor: COLORS.brandPrimary, borderRadius: RADIUS.md,
    paddingVertical: 14, marginTop: SPACING.lg,
  },
  ssoText: { color: COLORS.brandPrimary, fontSize: FONT.lg, fontWeight: '600' },
  error: { color: COLORS.error, fontSize: FONT.base, marginTop: SPACING.sm },
  footer: { textAlign: 'center', color: COLORS.onSurfaceTertiary, fontSize: FONT.sm, marginTop: SPACING.xl },
});
