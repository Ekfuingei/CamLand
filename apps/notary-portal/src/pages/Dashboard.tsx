import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

export function Dashboard() {
  const { t } = useTranslation();
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    fetch(`${API_URL}/api/sales`)
      .then((r) => r.json())
      .then((data) => {
        const sales = data.sales ?? data.items ?? [];
        const awaiting = sales.filter((s: { notarySignedAt?: string }) => !s.notarySignedAt);
        setPendingCount(awaiting.length);
      })
      .catch(() => setPendingCount(0));
  }, []);

  return (
    <div className="page">
      <h1>{t('dashboard.title')}</h1>
      <p className="subtitle">{t('dashboard.subtitle')}</p>

      <div className="card-grid">
        <div className="card">
          <span className="stat-value">{pendingCount}</span>
          <span className="stat-label">{t('dashboard.pendingSales')}</span>
        </div>
      </div>
    </div>
  );
}
