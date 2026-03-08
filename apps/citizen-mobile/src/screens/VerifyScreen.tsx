import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { theme } from '../theme';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

export function VerifyScreen() {
  const { t } = useTranslation();
  const [parcelId, setParcelId] = useState('');
  const [result, setResult] = useState<any>(null);

  const verify = () => {
    if (!parcelId.trim()) return;
    fetch(`${API_URL}/api/verification/parcel/${encodeURIComponent(parcelId)}`)
      .then((r) => r.json())
      .then(setResult)
      .catch(() => setResult({ error: t('verify.connectionError') }));
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{t('verify.parcelLabel')}</Text>
      <TextInput
        style={styles.input}
        value={parcelId}
        onChangeText={setParcelId}
        placeholder="CM-CEN-YDE-001-000001"
        placeholderTextColor={theme.colors.inkMuted}
      />
      <TouchableOpacity style={styles.btn} onPress={verify} activeOpacity={0.8}>
        <Text style={styles.btnText}>{t('verify.verifyBtn')}</Text>
      </TouchableOpacity>
      {result && (
        <View style={styles.result}>
          {result.error ? (
            <Text style={styles.error}>{result.error}</Text>
          ) : (
            <>
              <Text style={styles.owner}>{t('verify.owner')}: {result.ownerName ?? 'N/A'}</Text>
              <Text style={styles.status}>{t('verify.status')}: {result.status ?? 'N/A'}</Text>
            </>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg, padding: 20 },
  label: { color: theme.colors.ink, fontWeight: '600', marginBottom: 10, fontSize: 15 },
  input: {
    backgroundColor: theme.colors.surface,
    color: theme.colors.ink,
    padding: 14,
    borderRadius: theme.radius,
    marginBottom: 18,
    fontSize: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  btn: {
    backgroundColor: theme.colors.primary,
    padding: 16,
    borderRadius: theme.radius,
    alignItems: 'center',
  },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  result: {
    marginTop: 24,
    padding: 18,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radiusLg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadow,
  },
  owner: { color: theme.colors.primary, fontSize: 16, fontWeight: '600' },
  status: { color: theme.colors.inkMuted, marginTop: 10, fontSize: 15 },
  error: { color: theme.colors.error, fontSize: 15 },
});
