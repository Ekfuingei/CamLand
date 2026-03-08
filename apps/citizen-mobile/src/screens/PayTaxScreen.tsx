import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { theme } from '../theme';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

export function PayTaxScreen() {
  const { t } = useTranslation();
  const [parcelId, setParcelId] = useState('');
  const [message, setMessage] = useState('');
  const { token } = useAuth();

  const payTax = async () => {
    if (!parcelId.trim() || !token) return;
    setMessage(t('payTax.initiating'));
    try {
      const res = await fetch(`${API_URL}/api/tax/initiate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ parcelId }),
      });
      const data = await res.json();
      setMessage(data.paymentRef ? t('payTax.initiated', { ref: data.paymentRef }) : data.error ?? t('payTax.error'));
    } catch {
      setMessage(t('payTax.connectionError'));
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{t('payTax.parcelLabel')}</Text>
      <TextInput
        style={styles.input}
        value={parcelId}
        onChangeText={setParcelId}
        placeholder="CM-CEN-YDE-001-000001"
        placeholderTextColor={theme.colors.inkMuted}
      />
      <TouchableOpacity style={styles.btn} onPress={payTax} activeOpacity={0.8}>
        <Text style={styles.btnText}>{t('payTax.payBtn')}</Text>
      </TouchableOpacity>
      {message ? <Text style={styles.message}>{message}</Text> : null}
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
  message: { color: theme.colors.inkMuted, marginTop: 20, fontSize: 15 },
});
