import { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { theme } from '../theme';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

export function ParcelsScreen() {
  const { t } = useTranslation();
  const [parcels, setParcels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { token } = useAuth();

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    fetch(`${API_URL}/api/parcels`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d) => setParcels(d.parcels ?? []))
      .catch(() => setParcels([]))
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <View style={styles.container}>
      {loading ? (
        <Text style={styles.text}>{t('parcels.loading')}</Text>
      ) : parcels.length === 0 ? (
        <Text style={styles.text}>{t('parcels.empty')}</Text>
      ) : (
        <FlatList
          data={parcels}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.card} activeOpacity={0.8}>
              <Text style={styles.parcelId}>{item.parcelId}</Text>
              <Text style={styles.region}>{item.region} · {item.areaSqm} m²</Text>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.bg, padding: 20 },
  list: { paddingBottom: 24 },
  text: { color: theme.colors.inkMuted, fontSize: 16, textAlign: 'center', marginTop: 24 },
  card: {
    backgroundColor: theme.colors.surface,
    padding: 18,
    borderRadius: theme.radiusLg,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadow,
  },
  parcelId: { color: theme.colors.primary, fontWeight: '600', fontSize: 17 },
  region: { color: theme.colors.inkMuted, fontSize: 14, marginTop: 6 },
});
