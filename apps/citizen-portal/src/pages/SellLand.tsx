/**
 * Initiate land sale - seller flow
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

export function SellLand() {
  const { t } = useTranslation();
  const { token } = useAuth();
  const [parcelId, setParcelId] = useState('');
  const [buyerNationalId, setBuyerNationalId] = useState('');
  const [amountFcfa, setAmountFcfa] = useState('');
  const [result, setResult] = useState<{ success: boolean; message?: string; sale?: object } | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch(`${API_URL}/api/sales/initiate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          parcelId,
          buyerNationalId,
          amountFcfa: parseFloat(amountFcfa),
        }),
      });
      const data = await res.json();
      setResult(data);
    } catch (err) {
      setResult({ success: false, message: t('sell.networkError') });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <h1>{t('sell.title')}</h1>
      <p className="page-subtitle">{t('sell.subtitle')}</p>
      <form onSubmit={handleSubmit} className="form-card">
        <div className="form-group">
          <label>{t('sell.parcelLabel')}</label>
          <input
            value={parcelId}
            onChange={(e) => setParcelId(e.target.value)}
            placeholder={t('sell.parcelPlaceholder')}
            required
          />
        </div>
        <div className="form-group">
          <label>{t('sell.buyerIdLabel')}</label>
          <input
            value={buyerNationalId}
            onChange={(e) => setBuyerNationalId(e.target.value)}
            placeholder={t('sell.buyerIdPlaceholder')}
            required
          />
        </div>
        <div className="form-group">
          <label>{t('sell.amountLabel')}</label>
          <input
            type="number"
            value={amountFcfa}
            onChange={(e) => setAmountFcfa(e.target.value)}
            placeholder={t('sell.amountPlaceholder')}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? t('common.loading') : t('sell.initiateSale')}
        </button>
      </form>
      {result && (
        <div className={`alert ${result.success ? 'alert-success' : 'alert-error'}`}>
          {result.message}
          {result.sale && <p>{t('sell.transferFees')}</p>}
        </div>
      )}
    </div>
  );
}
