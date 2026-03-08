import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

interface Dispute {
  id: string;
  status: string;
  parcel?: { parcelId: string };
  filer?: { firstName: string; lastName: string };
  createdAt: string;
}

export function Disputes() {
  const { t } = useTranslation();
  const [disputes, setDisputes] = useState<Dispute[]>([]);

  useEffect(() => {
    fetch(`${API_URL}/api/disputes`)
      .then((r) => r.json())
      .then((data) => setDisputes(data.disputes ?? data.items ?? []))
      .catch(() => setDisputes([]));
  }, []);

  return (
    <div className="page">
      <h1>{t('disputes.title')}</h1>
      <p className="subtitle">{t('disputes.subtitle')}</p>
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>{t('disputes.parcel')}</th>
              <th>{t('disputes.filer')}</th>
              <th>{t('disputes.status')}</th>
              <th>{t('disputes.date')}</th>
            </tr>
          </thead>
          <tbody>
            {disputes.length === 0 ? (
              <tr>
                <td colSpan={4}>{t('disputes.none')}</td>
              </tr>
            ) : (
              disputes.map((d) => (
                <tr key={d.id}>
                  <td>{d.parcel?.parcelId ?? '—'}</td>
                  <td>{d.filer ? `${d.filer.firstName} ${d.filer.lastName}` : '—'}</td>
                  <td><span className={`badge badge-${d.status}`}>{d.status}</span></td>
                  <td>{new Date(d.createdAt).toLocaleDateString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
