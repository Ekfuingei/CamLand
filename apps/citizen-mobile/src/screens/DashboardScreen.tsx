import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { theme } from '../theme';

type RootStackParamList = {
  Login: undefined;
  Dashboard: undefined;
  Parcels: undefined;
  Verify: undefined;
  PayTax: undefined;
  FileDispute: undefined;
  Whistleblower: undefined;
};

export function DashboardScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Dashboard'>) {
  const { t, i18n } = useTranslation();
  const { token } = useAuth();

  const actions = [
    { key: 'parcels', labelKey: 'dashboard.parcels', icon: '🗺️', screen: 'Parcels' as const },
    { key: 'verify', labelKey: 'dashboard.verify', icon: '✓', screen: 'Verify' as const },
    { key: 'tax', labelKey: 'dashboard.tax', icon: '💳', screen: 'PayTax' as const },
    { key: 'dispute', labelKey: 'dashboard.dispute', icon: '⚖️', screen: 'FileDispute' as const },
    { key: 'whistleblower', labelKey: 'dashboard.whistleblower', icon: '📢', screen: 'Whistleblower' as const },
  ];

  return (
    <View style={styles.container}>
      <Text style={styles.welcome}>{t('dashboard.welcome')}</Text>
      <Text style={styles.subtitle}>{t('dashboard.subtitle')}</Text>
      <View style={styles.grid}>
        {actions.map((a) => (
          <TouchableOpacity
            key={a.key}
            style={styles.card}
            onPress={() => navigation.navigate(a.screen)}
            activeOpacity={0.8}
          >
            <Text style={styles.icon}>{a.icon}</Text>
            <Text style={styles.label}>{t(a.labelKey)}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.bg,
    padding: 20,
  },
  welcome: {
    fontSize: 24,
    fontWeight: '700',
    color: theme.colors.primaryDim,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 15,
    color: theme.colors.inkMuted,
    marginBottom: 24,
  },
  grid: {
    gap: 12,
  },
  card: {
    backgroundColor: theme.colors.surface,
    padding: 18,
    borderRadius: theme.radiusLg,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadow,
  },
  icon: {
    fontSize: 28,
    marginRight: 18,
  },
  label: {
    fontSize: 17,
    fontWeight: '600',
    color: theme.colors.ink,
  },
});
