import { useState } from 'react';
import { View, TextInput, TouchableOpacity, Text, StyleSheet, Alert } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { theme } from '../theme';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

type RootStackParamList = {
  Login: undefined;
  Dashboard: undefined;
  Parcels: undefined;
  Verify: undefined;
  PayTax: undefined;
  FileDispute: undefined;
  Whistleblower: undefined;
};

export function LoginScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Login'>) {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { setToken } = useAuth();

  const login = async () => {
    if (!email || !password) {
      Alert.alert(t('common.error'), t('login.emailRequired'));
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (data.token) {
        setToken(data.token);
        navigation.replace('Dashboard');
      } else {
        Alert.alert(t('common.error'), data.error ?? t('login.loginFailed'));
      }
    } catch {
      Alert.alert(t('common.error'), t('login.connectionError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.card}>
        <Text style={styles.title}>{t('login.title')}</Text>
        <Text style={styles.subtitle}>{t('login.subtitle')}</Text>
        <TextInput
          style={styles.input}
          placeholder={t('login.email')}
          placeholderTextColor={theme.colors.inkMuted}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <TextInput
          style={styles.input}
          placeholder={t('login.password')}
          placeholderTextColor={theme.colors.inkMuted}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />
        <TouchableOpacity
          style={[styles.btn, loading && styles.btnDisabled]}
          onPress={login}
          disabled={loading}
          activeOpacity={0.8}
        >
          <Text style={styles.btnText}>{loading ? t('login.submitting') : t('login.submit')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.bg,
    padding: 24,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radiusLg,
    padding: 28,
    maxWidth: 400,
    width: '100%',
    alignSelf: 'center',
    ...theme.shadow,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: theme.colors.primaryDim,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: theme.colors.inkMuted,
    textAlign: 'center',
    marginBottom: 24,
  },
  input: {
    backgroundColor: theme.colors.surface,
    color: theme.colors.ink,
    padding: 14,
    borderRadius: theme.radius,
    marginBottom: 14,
    fontSize: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  btn: {
    backgroundColor: theme.colors.primary,
    padding: 16,
    borderRadius: theme.radius,
    marginTop: 8,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
});
