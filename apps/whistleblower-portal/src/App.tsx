import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

export default function App() {
  const { t, i18n } = useTranslation();
  const [token, setToken] = useState<string | null>(localStorage.getItem('wb_token'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [reports, setReports] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (data.token) {
        localStorage.setItem('wb_token', data.token);
        setToken(data.token);
      } else {
        alert(data.error ?? t('login.loginFailed'));
      }
    } catch {
      alert(t('login.connectionError'));
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('wb_token');
    setToken(null);
  };

  useEffect(() => {
    if (!token) return;
    const url = statusFilter ? `${API_URL}/api/whistleblower?status=${statusFilter}` : `${API_URL}/api/whistleblower`;
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((d) => setReports(d.reports ?? []))
      .catch(() => setReports([]));
  }, [token, statusFilter]);

  const updateStatus = async (id: string, status: string) => {
    if (!token) return;
    const res = await fetch(`${API_URL}/api/whistleblower/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    }
  };

  const langSelect = (
    <select
      className="wb-lang-select"
      value={i18n.language}
      onChange={(e) => i18n.changeLanguage(e.target.value)}
      aria-label={t('common.language')}
    >
      <option value="fr">FR</option>
      <option value="en">EN</option>
    </select>
  );

  if (!token) {
    return (
      <div className="wb-login">
        <div className="wb-login-inner">
          <div className="wb-login-header">
            <img src="/logo.svg" alt="CamLand" width={44} height={44} />
            {langSelect}
          </div>
          <h1>{t('login.title')}</h1>
          <p className="subtitle">{t('login.subtitle')}</p>
          <form onSubmit={login}>
            <input
              type="email"
              placeholder={t('login.email')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <input
              type="password"
              placeholder={t('login.password')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button type="submit" disabled={loading}>{loading ? t('login.submitting') : t('login.submit')}</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="wb-portal">
      <header className="wb-portal-header">
        <div>
          <img src="/logo.svg" alt="CamLand" width={36} height={36} />
          <h1>{t('portal.title')}</h1>
        </div>
        <div className="wb-header-actions">
          {langSelect}
          <button onClick={logout}>{t('portal.logout')}</button>
        </div>
      </header>
      <div className="filters">
        <label>{t('portal.statusFilter')}</label>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">{t('portal.all')}</option>
          <option value="pending">{t('portal.pending')}</option>
          <option value="under_review">{t('portal.underReview')}</option>
          <option value="resolved">{t('portal.resolved')}</option>
        </select>
      </div>
      <div className="reports">
        {reports.map((r) => (
          <div key={r.id} className="report-card">
            <div className="report-meta">
              <span className="category">{r.category}</span>
              <span className={`status ${r.status}`}>{r.status}</span>
              <span className="date">{new Date(r.createdAt).toLocaleDateString()}</span>
            </div>
            <p className="description">{r.description}</p>
            {r.evidenceRefs && <p className="evidence">{t('portal.evidence')}: {r.evidenceRefs}</p>}
            <div className="actions">
              {r.status === 'pending' && (
                <button onClick={() => updateStatus(r.id, 'under_review')}>{t('portal.takeCharge')}</button>
              )}
              {r.status === 'under_review' && (
                <button onClick={() => updateStatus(r.id, 'resolved')}>{t('portal.markResolved')}</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
