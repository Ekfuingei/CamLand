import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

export function Dashboard() {
  const { t } = useTranslation();
  const [stats, setStats] = useState<{
    parcels: number;
    pendingApprovals: number;
    disputes: number;
  } | null>(null);

  useEffect(() => {
    Promise.all([
      fetch(`${API_URL}/api/parcels?pageSize=1`).then((r) => r.json()),
      fetch(`${API_URL}/api/transactions?status=pending&pageSize=1`).then((r) => r.json()),
    ])
      .then(([parcelsRes, txRes]) => {
        setStats({
          parcels: parcelsRes.total ?? 0,
          pendingApprovals: txRes.total ?? 0,
          disputes: 0,
        });
      })
      .catch(() => setStats({ parcels: 0, pendingApprovals: 0, disputes: 0 }));
  }, []);

  return (
    <div className="page">
      <h1>{t('dashboard.title')}</h1>
      <p className="subtitle">{t('dashboard.subtitle')}</p>

      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-value">{stats?.parcels ?? '—'}</span>
          <span className="stat-label">{t('dashboard.totalParcels')}</span>
        </div>
        <div className="stat-card highlight">
          <span className="stat-value">{stats?.pendingApprovals ?? '—'}</span>
          <span className="stat-label">{t('dashboard.pendingApprovals')}</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{stats?.disputes ?? '—'}</span>
          <span className="stat-label">{t('dashboard.activeDisputes')}</span>
        </div>
      </div>

      <section className="section">
        <h2>{t('dashboard.quickActions')}</h2>
        <div className="action-grid">
          <a href="/approvals" className="action-card">
            {t('dashboard.reviewRegistrations')}
          </a>
          <a href="/parcels" className="action-card">
            {t('dashboard.searchParcels')}
          </a>
          <a href="/reports" className="action-card">
            {t('dashboard.generateReports')}
          </a>
        </div>
      </section>
    </div>
  );
}
