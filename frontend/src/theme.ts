export const COLORS = {
  surface: '#FFFFFF',
  onSurface: '#111827',
  surfaceSecondary: '#F8FAFC',
  onSurfaceSecondary: '#334155',
  surfaceTertiary: '#F1F5F9',
  onSurfaceTertiary: '#475569',
  surfaceInverse: '#0F172A',
  onSurfaceInverse: '#F8FAFC',
  brand: '#1E3A8A',
  brandPrimary: '#1E3A8A',
  onBrandPrimary: '#FFFFFF',
  brandSecondary: '#3B82F6',
  brandTertiary: '#DBEAFE',
  onBrandTertiary: '#1E3A8A',
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  info: '#3B82F6',
  minor: '#0EA5E9',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  divider: '#F1F5F9',
  whatsapp: '#25D366',
};

export const SPACING = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };
export const RADIUS = { sm: 6, md: 12, lg: 20, pill: 999 };
export const FONT = { sm: 12, base: 14, lg: 16, xl: 20, xxl: 24, xxxl: 32 };

export const STATUS_COLOR: Record<string, string> = {
  running: COLORS.success,
  warning: COLORS.warning,
  critical: COLORS.error,
  stopped: '#94A3B8',
  major: COLORS.warning,
  minor: COLORS.minor,
};
