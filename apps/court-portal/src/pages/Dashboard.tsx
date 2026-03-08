import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

export function Dashboard() {
  const { t } = useTranslation();
  const [stats, setStats] = useState({ disputes: 0, pending: 0 });

  useEffect(() => {
    fetch(`${API_URL}/api/disputes`)
      .then((r) => r.json())
      .then((data) => {
        const items = data.disputes ?? data.items ?? [];
        const pending = items.filter((d: { status: string }) => !['resolved', 'appealed'].includes(d.status));
        setStats({ disputes: items.length, pending: pending.length });
      })
      .catch(() => {});
  }, []);

  return (
    <div className="page">
      <h1>{t('dashboard.title')}</h1>
      <p className="subtitle">{t('dashboard.subtitle')}</p>
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-value">{stats.disputes}</span>
          <span className="stat-label">{t('dashboard.totalDisputes')}</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{stats.pending}</span>
          <span className="stat-label">{t('dashboard.pending')}</span>
        </div>
      </div>
    </div>
  );
}
