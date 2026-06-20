import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { getStoredUser } from '@/src/api';
import { COLORS } from '@/src/theme';

export default function Index() {
  const router = useRouter();
  useEffect(() => {
    (async () => {
      const u = await getStoredUser();
      if (u) router.replace('/(tabs)/dashboard');
      else router.replace('/login');
    })();
  }, [router]);
  return (
    <View style={styles.center}>
      <ActivityIndicator color={COLORS.brandPrimary} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface },
});
