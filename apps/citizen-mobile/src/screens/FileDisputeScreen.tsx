import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { theme } from '../theme';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

export function FileDisputeScreen() {
  const { t } = useTranslation();
  const [parcelId, setParcelId] = useState('');
  const [description, setDescription] = useState('');
  const [message, setMessage] = useState('');
  const { token } = useAuth();

  const file = async () => {
    if (!parcelId.trim() || !description.trim()) return;
    if (!token) {
      setMessage(t('dispute.loginRequired'));
      return;
    }
    setMessage(t('dispute.initiating'));
    try {
      const initRes = await fetch(`${API_URL}/api/disputes/initiate-payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ parcelId, phone: '' }),
      });
      const initData = await initRes.json();
      if (initData.paymentRef) {
        setMessage(t('dispute.initiated', { ref: initData.paymentRef }));
      } else {
        const fileRes = await fetch(`${API_URL}/api/disputes/file`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ parcelId, evidenceHashes: [], description, paymentRef: initData.paymentRef ?? 'bypass' }),
        });
        const fileData = await fileRes.json();
        setMessage(fileData.success ? t('dispute.filed') : fileData.error ?? t('payTax.error'));
      }
    } catch {
      setMessage(t('dispute.connectionError'));
    }
  };

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        placeholder={t('dispute.parcelPlaceholder')}
        placeholderTextColor={theme.colors.inkMuted}
        value={parcelId}
        onChangeText={setParcelId}
      />
      <TextInput
        style={[styles.input, styles.textArea]}
        placeholder={t('dispute.descriptionPlaceholder')}
        placeholderTextColor={theme.colors.inkMuted}
        value={description}
        onChangeText={setDescription}
        multiline
        numberOfLines={4}
      />
      <Text style={styles.fee}>{t('dispute.fee')}</Text>
      <TouchableOpacity style={styles.btn} onPress={file} activeOpacity={0.8}>
        <Text style={styles.btnText}>{t('dispute.submitBtn')}</Text>
      </TouchableOpacity>
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg, padding: 20 },
  input: {
    backgroundColor: theme.colors.surface,
    padding: 14,
    borderRadius: theme.radius,
    marginBottom: 14,
    fontSize: 16,
    color: theme.colors.ink,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  textArea: { minHeight: 110, textAlignVertical: 'top' },
  fee: { fontSize: 14, color: theme.colors.inkMuted, marginBottom: 14 },
  btn: {
    backgroundColor: theme.colors.primary,
    padding: 16,
    borderRadius: theme.radius,
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600', textAlign: 'center' },
  message: { marginTop: 18, color: theme.colors.inkMuted, fontSize: 15 },
});
