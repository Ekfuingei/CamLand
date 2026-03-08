import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { theme } from '../theme';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

const CATEGORY_KEYS: Record<string, string> = {
  fraud: 'whistleblower.categoryFraud',
  manipulation: 'whistleblower.categoryManipulation',
  corruption: 'whistleblower.categoryCorruption',
  other: 'whistleblower.categoryOther',
};

export function WhistleblowerScreen() {
  const { t } = useTranslation();
  const [category, setCategory] = useState('fraud');
  const [description, setDescription] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const categoryLabels: Record<string, string> = {
    fraud: t('whistleblower.categoryFraud'),
    manipulation: t('whistleblower.categoryManipulation'),
    corruption: t('whistleblower.categoryCorruption'),
    other: t('whistleblower.categoryOther'),
  };

  const submit = async () => {
    if (description.length < 20) return;
    try {
      const res = await fetch(`${API_URL}/api/whistleblower/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, description }),
      });
      const data = await res.json();
      if (data.success) setSubmitted(true);
    } catch {
      setSubmitted(true);
    }
  };

  if (submitted) {
    return (
      <View style={[styles.container, styles.successContainer]}>
        <Text style={styles.success}>{t('whistleblower.success')}</Text>
        <Text style={styles.successSubtitle}>{t('whistleblower.successMsg')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{t('whistleblower.category')}</Text>
      <View style={styles.row}>
        {['fraud', 'manipulation', 'corruption', 'other'].map((c) => (
          <TouchableOpacity
            key={c}
            style={[styles.chip, category === c && styles.chipActive]}
            onPress={() => setCategory(c)}
            activeOpacity={0.8}
          >
            <Text style={[styles.chipText, category === c && styles.chipTextActive]}>{t(CATEGORY_KEYS[c])}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.label}>{t('whistleblower.description')}</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        placeholder={t('whistleblower.placeholder')}
        placeholderTextColor={theme.colors.inkMuted}
        value={description}
        onChangeText={setDescription}
        multiline
        numberOfLines={5}
      />
      <TouchableOpacity
        style={[styles.btn, description.length < 20 && styles.btnDisabled]}
        onPress={submit}
        disabled={description.length < 20}
        activeOpacity={0.8}
      >
        <Text style={styles.btnText}>{t('whistleblower.submitBtn')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg, padding: 20 },
  successContainer: { justifyContent: 'center' },
  label: { fontSize: 15, fontWeight: '600', marginBottom: 10, color: theme.colors.ink },
  row: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 18 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: theme.colors.surface,
    marginRight: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chipActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipText: { fontSize: 14, color: theme.colors.inkMuted },
  chipTextActive: { color: '#fff', fontWeight: '600' },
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
  textArea: { minHeight: 120, textAlignVertical: 'top' },
  btn: {
    backgroundColor: theme.colors.primary,
    padding: 16,
    borderRadius: theme.radius,
    marginTop: 10,
  },
  btnDisabled: { opacity: 0.5 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600', textAlign: 'center' },
  success: { fontSize: 24, fontWeight: '700', color: theme.colors.primary, marginBottom: 12 },
  successSubtitle: { fontSize: 15, color: theme.colors.inkMuted, lineHeight: 22 },
});
