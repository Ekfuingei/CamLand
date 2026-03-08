import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

interface Dispute {
  id: string;
  status: string;
  ruling?: string;
  resolvedAt?: string;
  parcel?: { parcelId: string };
}

export function Rulings() {
  const { t } = useTranslation();
  const [rulings, setRulings] = useState<Dispute[]>([]);

  useEffect(() => {
    fetch(`${API_URL}/api/disputes`)
      .then((r) => r.json())
      .then((data) => {
        const items = data.disputes ?? data.items ?? [];
        setRulings(items.filter((d: Dispute) => d.status === 'resolved'));
      })
      .catch(() => setRulings([]));
  }, []);

  return (
    <div className="page">
      <h1>{t('rulings.title')}</h1>
      <p className="subtitle">{t('rulings.subtitle')}</p>
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>{t('rulings.parcel')}</th>
              <th>{t('rulings.ruling')}</th>
              <th>{t('rulings.resolutionDate')}</th>
            </tr>
          </thead>
          <tbody>
            {rulings.length === 0 ? (
              <tr>
                <td colSpan={3}>{t('rulings.none')}</td>
              </tr>
            ) : (
              rulings.map((d) => (
                <tr key={d.id}>
                  <td>{d.parcel?.parcelId ?? '—'}</td>
                  <td>{d.ruling ?? '—'}</td>
                  <td>{d.resolvedAt ? new Date(d.resolvedAt).toLocaleDateString() : '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
