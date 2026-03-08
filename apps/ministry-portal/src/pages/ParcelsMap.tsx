import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

export function ParcelsMap() {
  const { t } = useTranslation();
  const mapRef = useRef<HTMLDivElement>(null);
  const [parcels, setParcels] = useState<unknown[]>([]);

  useEffect(() => {
    fetch(`${API_URL}/api/parcels?pageSize=100`)
      .then((r) => r.json())
      .then((data) => setParcels(data.items ?? []))
      .catch(() => setParcels([]));
  }, []);

  return (
    <div className="page">
      <h1>{t('map.title')}</h1>
      <p className="subtitle">{t('map.subtitle')}</p>

      <div ref={mapRef} className="map-container" style={{ height: 500, background: '#1a2f1a' }}>
        <div className="map-placeholder">
          <p>{t('map.mapboxNote')}</p>
          <p>{t('map.parcelsLoaded', { count: parcels.length })}</p>
        </div>
      </div>
    </div>
  );
}
