/**
 * GPS boundary survey - walk parcel boundary, draw polygon in real time
 * Section 5: "walk a parcel boundary with GPS tracking... draw the polygon in real time"
 */

import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import MapView, { Polygon, PROVIDER_DEFAULT } from 'react-native-maps';
import * as Location from 'expo-location';
import { saveSurveyOffline, enqueueSync } from '../sync/db';
import { theme } from '../theme';

const YAOUNDE = { latitude: 3.848, longitude: 11.502, latitudeDelta: 0.01, longitudeDelta: 0.01 };

export function SurveyScreen({ onComplete }: { onComplete: () => void }) {
  const { t } = useTranslation();
  const [points, setPoints] = useState<{ latitude: number; longitude: number }[]>([]);
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setError(t('survey.locationError'));
        setLoading(false);
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.BestForNavigation });
      setLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
      setLoading(false);
    })();
  }, []);

  const addPoint = useCallback(() => {
    if (!location) return;
    setPoints((p) => [...p, { ...location }]);
  }, [location]);

  const completeSurvey = useCallback(() => {
    if (points.length < 3) {
      Alert.alert(t('survey.notEnoughPoints'), t('survey.notEnoughPointsMsg'));
      return;
    }
    const closed = [...points, points[0]];
    const geometry = {
      type: 'Polygon' as const,
      coordinates: [closed.map((p) => [p.longitude, p.latitude])],
    };
    const id = `survey_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    saveSurveyOffline({
      id,
      parcelId: null,
      geometry: JSON.stringify(geometry),
      notes: '',
      photos: '[]',
    });
    enqueueSync('field-surveys', { geometry, notes: '' });
    Alert.alert(t('survey.saved'), t('survey.savedMessage'), [
      { text: t('survey.ok'), onPress: onComplete },
    ]);
  }, [points, onComplete, t]);

  const reset = useCallback(() => setPoints([]), []);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.statusText}>{t('survey.gettingLocation')}</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.btn} onPress={onComplete} activeOpacity={0.8}>
          <Text style={styles.btnText}>{t('survey.back')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const region = location
    ? { ...location, latitudeDelta: 0.002, longitudeDelta: 0.002 }
    : YAOUNDE;

  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        provider={PROVIDER_DEFAULT}
        region={region}
        showsUserLocation
        showsMyLocationButton
      >
        {points.length >= 2 && (
          <Polygon
            coordinates={points}
            fillColor="rgba(0, 200, 83, 0.25)"
            strokeColor={theme.colors.primary}
            strokeWidth={3}
          />
        )}
      </MapView>
      <View style={styles.controls}>
        <Text style={styles.pointsText}>{t('survey.points')}: {points.length}</Text>
        <TouchableOpacity style={styles.addBtn} onPress={addPoint}>
          <Text style={styles.btnText}>{t('survey.addPoint')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.addBtn, points.length < 3 && styles.btnDisabled]} onPress={completeSurvey} disabled={points.length < 3}>
          <Text style={styles.btnText}>{t('survey.complete')}</Text>
        </TouchableOpacity>
        {points.length > 0 && (
          <TouchableOpacity style={styles.resetBtn} onPress={reset}>
            <Text style={styles.btnText}>{t('survey.reset')}</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.backBtn} onPress={onComplete}>
          <Text style={styles.btnText}>{t('survey.cancel')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1, width: '100%' },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.bg,
    padding: 24,
  },
  controls: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radiusLg,
    padding: 20,
    gap: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadow,
  },
  pointsText: {
    color: theme.colors.textMuted,
    fontSize: 15,
    marginBottom: 6,
    fontWeight: '500',
  },
  addBtn: {
    backgroundColor: theme.colors.primary,
    paddingVertical: 14,
    borderRadius: theme.radius,
    alignItems: 'center',
  },
  resetBtn: {
    backgroundColor: theme.colors.surfaceElevated,
    paddingVertical: 12,
    borderRadius: theme.radius,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  backBtn: {
    backgroundColor: 'transparent',
    paddingVertical: 10,
    alignItems: 'center',
  },
  btn: {
    backgroundColor: theme.colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: theme.radius,
    marginTop: 20,
    alignItems: 'center',
  },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  btnDisabled: { opacity: 0.5 },
  statusText: { color: theme.colors.textMuted, marginTop: 16, fontSize: 15 },
  errorText: {
    color: theme.colors.danger,
    textAlign: 'center',
    marginBottom: 20,
    fontSize: 15,
  },
});
