/**
 * Create or update digital will
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

export function DigitalWill() {
  const { t } = useTranslation();
  const { token } = useAuth();
  const [heirs, setHeirs] = useState([{ parcelId: '', heirNationalId: '', sharePct: 100 }]);
  const [result, setResult] = useState<{ success: boolean; message?: string } | null>(null);
  const [loading, setLoading] = useState(false);

  function addHeir() {
    setHeirs([...heirs, { parcelId: heirs[0]?.parcelId ?? '', heirNationalId: '', sharePct: 0 }]);
  }

  function updateHeir(i: number, field: string, value: string | number) {
    const next = [...heirs];
    (next[i] as Record<string, unknown>)[field] = value;
    setHeirs(next);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch(`${API_URL}/api/inheritance/will`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ heirs }),
      });
      const data = await res.json();
      setResult(data);
    } catch (err) {
      setResult({ success: false, message: t('will.networkError') });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <h1>{t('will.title')}</h1>
      <p className="page-subtitle">{t('will.subtitle')}</p>
      <form onSubmit={handleSubmit} className="form-card">
        {heirs.map((h, i) => (
          <div key={i} className="form-row">
            <div className="form-group">
              <label>{t('will.parcelLabel')}</label>
              <input
                value={h.parcelId}
                onChange={(e) => updateHeir(i, 'parcelId', e.target.value)}
                placeholder="CM-CEN-YDE-001-000001"
              />
            </div>
            <div className="form-group">
              <label>{t('will.heirIdLabel')}</label>
              <input
                value={h.heirNationalId}
                onChange={(e) => updateHeir(i, 'heirNationalId', e.target.value)}
                placeholder="123456789012"
              />
            </div>
            <div className="form-group">
              <label>{t('will.shareLabel')}</label>
              <input
                type="number"
                value={h.sharePct}
                onChange={(e) => updateHeir(i, 'sharePct', parseFloat(e.target.value) || 0)}
                min={0}
                max={100}
              />
            </div>
          </div>
        ))}
        <button type="button" className="btn btn-outline" onClick={addHeir}>
          {t('will.addHeir')}
        </button>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? t('common.loading') : t('will.saveWill')}
        </button>
      </form>
      {result && (
        <div className={`alert ${result.success ? 'alert-success' : 'alert-error'}`}>
          {result.message}
        </div>
      )}
    </div>
  );
}
