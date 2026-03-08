/**
 * LandVerify - Buyer scans seller's QR to verify parcel ownership
 * URL: /verify?parcel=CM-CEN-YDE-001 or /verify?token=xxx (5-min secure QR)
 */

import { useEffect, useState, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const API_URL = import.meta.env.VITE_API_URL ?? '';
const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN ?? '';

export function VerifyFromQR() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const parcelParam = searchParams.get('parcel');
  const tokenParam = searchParams.get('token');
  const [data, setData] = useState<{
    parcelId: string;
    ownerName: string;
    status: string;
    trustGrade?: string;
    region?: string;
    division?: string;
    hasDisputes?: boolean;
    hasOutstandingTax?: boolean;
    geometry?: unknown;
  } | null>(null);
  const [loading, setLoading] = useState(!!(parcelParam || tokenParam));
  const [error, setError] = useState('');
  const mapContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!parcelParam && !tokenParam) {
      setError(t('verify.noParcelToken'));
      setLoading(false);
      return;
    }
    setLoading(true);
    const url = tokenParam
      ? `${API_URL}/api/verification/verify?token=${tokenParam}`
      : `${API_URL}/api/verification/parcel/${parcelParam}`;
    fetch(url)
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          const p = res.parcel ?? res;
          setData({
            parcelId: p.parcelId,
            ownerName: p.ownerName,
            status: p.status,
            region: p.region,
            division: p.division,
            hasDisputes: p.hasDisputes,
            hasOutstandingTax: p.hasOutstandingTax,
            geometry: p.geometry,
          });
        } else setError(res.error ?? t('verify.parcelNotFound'));
      })
      .catch(() => setError(t('verify.verifyError')))
      .finally(() => setLoading(false));
  }, [parcelParam, tokenParam, t]);

  useEffect(() => {
    if (!data?.geometry || !mapContainerRef.current || !MAPBOX_TOKEN) return;
    const geom = data.geometry as { type?: string; coordinates?: number[][][] };
    if (geom?.type !== 'Polygon' || !geom?.coordinates?.[0]?.length) return;

    let map: { remove: () => void } | null = null;
    import('mapbox-gl').then((mapboxgl) => {
      if (!mapContainerRef.current) return;
      mapboxgl.default.accessToken = MAPBOX_TOKEN;
      const coords = geom.coordinates[0];
      const lngs = coords.map((c) => c[0]);
      const lats = coords.map((c) => c[1]);
      const center: [number, number] = [
        (Math.min(...lngs) + Math.max(...lngs)) / 2,
        (Math.min(...lats) + Math.max(...lats)) / 2,
      ];
      map = new mapboxgl.default.Map({
        container: mapContainerRef.current,
        style: 'mapbox://styles/mapbox/satellite-streets-v12',
        center,
        zoom: 16,
      });
      map.on('load', () => {
        map!.addSource('parcel', {
          type: 'geojson',
          data: { type: 'Feature', geometry: geom, properties: {} },
        });
        map!.addLayer({
          id: 'parcel-fill',
          type: 'fill',
          source: 'parcel',
          paint: { 'fill-color': '#2d5016', 'fill-opacity': 0.4 },
        });
        map!.addLayer({
          id: 'parcel-line',
          type: 'line',
          source: 'parcel',
          paint: { 'line-color': '#2d5016', 'line-width': 3 },
        });
      });
    });
    return () => { map?.remove(); };
  }, [data?.geometry]);

  if (!parcelParam && !tokenParam) {
    return (
      <div className="verify-page">
        <div className="verify-card">
          <h2>{t('verify.title')}</h2>
          <p>{t('verify.scanPrompt')}</p>
          <p className="verify-error">{error}</p>
        </div>
      </div>
    );
  }

  if (loading) return <div className="verify-page verify-loading">{t('verify.verifying')}</div>;
  if (error) return <div className="verify-page"><p className="verify-error">{error}</p></div>;

  return (
    <div className="verify-page">
      <div className="verify-card">
        <h2>{t('verify.verified')}</h2>
        <p><strong>{t('verify.parcel')}:</strong> {data?.parcelId}</p>
        <p><strong>{t('verify.owner')}:</strong> {data?.ownerName}</p>
        <p><strong>{t('verify.status')}:</strong> <span className={`verify-status-badge ${data?.status === 'active' ? 'active' : 'pending'}`}>{data?.status}</span></p>
        {data?.region && <p><strong>{t('verify.location')}:</strong> {data.region}</p>}
        {data?.hasDisputes && <p className="verify-warning conflict">{t('search.conflictWarning')}</p>}
        {data?.hasOutstandingTax && <p className="verify-warning tax">{t('search.taxWarning')}</p>}
      </div>
      {data?.geometry && MAPBOX_TOKEN && (
        <div className="verify-map-section">
          <p className="verify-note">{t('verify.mapLabel')}</p>
          <div ref={mapContainerRef} className="verify-map-container" />
        </div>
      )}
      <p className="verify-note">
        {t('verify.officialNote')}
      </p>
    </div>
  );
}
