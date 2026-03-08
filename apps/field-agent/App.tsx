import './src/i18n';
import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { initDb } from './src/sync/db';
import { useSync, useOfflineParcels } from './src/sync/useSync';
import { SurveyScreen } from './src/screens/SurveyScreen';
import { theme } from './src/theme';

export default function App() {
  const { t, i18n } = useTranslation();
  const [ready, setReady] = useState(false);
  const [screen, setScreen] = useState<'home' | 'survey'>('home');
  const { syncPending, isSyncing, pendingCount } = useSync(null);
  const { parcels, refresh } = useOfflineParcels();

  useEffect(() => {
    try {
      initDb();
      setReady(true);
      refresh();
    } catch (e) {
      console.error('DB init failed', e);
      setReady(true);
    }
  }, [refresh]);

  if (screen === 'survey') {
    return <SurveyScreen onComplete={() => setScreen('home')} />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.langRow}>
        <TouchableOpacity
          style={[styles.langBtn, i18n.language === 'fr' && styles.langBtnActive]}
          onPress={() => i18n.changeLanguage('fr')}
        >
          <Text style={[styles.langBtnText, i18n.language === 'fr' && styles.langBtnTextActive]}>FR</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.langBtn, i18n.language === 'en' && styles.langBtnActive]}
          onPress={() => i18n.changeLanguage('en')}
        >
          <Text style={[styles.langBtnText, i18n.language === 'en' && styles.langBtnTextActive]}>EN</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.title}>{t('home.title')}</Text>
      <Text style={styles.subtitle}>{t('home.subtitle')}</Text>
      {ready && (
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.surveyBtn}
            onPress={() => setScreen('survey')}
            activeOpacity={0.8}
          >
            <Text style={styles.btnText}>{t('home.walkBoundary')}</Text>
          </TouchableOpacity>
          <View style={styles.stats}>
            <Text style={styles.statText}>{t('home.parcelsOffline', { count: parcels.length })}</Text>
            <Text style={styles.statText}>{t('home.pendingSync', { count: pendingCount })}</Text>
          </View>
          {pendingCount > 0 && (
            <TouchableOpacity
              style={[styles.syncBtn, isSyncing && styles.syncBtnDisabled]}
              onPress={() => syncPending()}
              disabled={isSyncing}
              activeOpacity={0.8}
            >
              <Text style={styles.btnText}>{isSyncing ? t('home.syncing') : t('home.syncNow')}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
      <StatusBar style="light" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  langRow: {
    flexDirection: 'row',
    gap: 8,
    position: 'absolute',
    top: 48,
    right: 24,
  },
  langBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: theme.radius,
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  langBtnActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  langBtnText: {
    color: theme.colors.text,
    fontWeight: '600',
    fontSize: 14,
  },
  langBtnTextActive: {
    color: '#fff',
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: theme.colors.text,
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: theme.colors.textMuted,
    marginBottom: 24,
    textAlign: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radiusLg,
    padding: 24,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadow,
  },
  surveyBtn: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius,
    alignItems: 'center',
  },
  stats: {
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  statText: {
    fontSize: 14,
    color: theme.colors.textMuted,
    marginBottom: 4,
    textAlign: 'center',
  },
  syncBtn: {
    marginTop: 16,
    paddingVertical: 12,
    paddingHorizontal: 20,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius,
    alignItems: 'center',
  },
  syncBtnDisabled: { opacity: 0.6 },
  btnText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
});
