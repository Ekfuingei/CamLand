import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

interface Parcel {
  id: string;
  parcelId: string;
  status: string;
  areaSqm: number;
  region: string;
  division: string;
  trustGrade: string;
}

export function MyParcels() {
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/parcels')
      .then((res) => res.json())
      .then((data) => {
        setParcels(data.items ?? []);
      })
      .catch(() => setParcels([]))
      .finally(() => setLoading(false));
  }, []);

  const { t } = useTranslation();
  const statusLabel: Record<string, string> = {
    active: t('parcels.statusActive'),
    disputed: t('parcels.statusDisputed'),
    frozen: t('parcels.statusFrozen'),
    encumbered: t('parcels.statusEncumbered'),
  };

  return (
    <div className="page">
      <h1>{t('parcels.title')}</h1>
      {loading ? (
        <p>{t('parcels.loading')}</p>
      ) : parcels.length === 0 ? (
        <div className="empty-state">
          <p>{t('parcels.empty')}</p>
          <a href="/register" className="btn btn-primary">
            {t('parcels.registerFirst')}
          </a>
        </div>
      ) : (
        <div className="parcel-list">
          {parcels.map((p) => (
            <article key={p.id} className="parcel-card">
              <div className="parcel-header">
                <h3>{p.parcelId}</h3>
                <span className={`badge badge-${p.status}`}>{statusLabel[p.status] ?? p.status}</span>
              </div>
              <div className="parcel-details">
                <p>
                  <strong>{t('parcels.region')}:</strong> {p.region} · {p.division}
                </p>
                <p>
                  <strong>{t('parcels.area')}:</strong> {p.areaSqm.toLocaleString()} m²
                </p>
                <p>
                  <strong>{t('parcels.trustGrade')}:</strong> {p.trustGrade}
                </p>
              </div>
              <div className="parcel-actions">
                <button type="button" className="btn btn-outline btn-sm">
                  {t('parcels.viewOnMap')}
                </button>
                <button type="button" className="btn btn-outline btn-sm">
                  {t('parcels.downloadCert')}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
