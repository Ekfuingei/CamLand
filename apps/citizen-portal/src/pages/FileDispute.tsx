/**
 * File a dispute against a parcel
 * Two-step: 1) Initiate 5 000 FCFA payment, 2) Pay via Mobile Money, 3) File with paymentRef
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

export function FileDispute() {
  const { t } = useTranslation();
  const { token } = useAuth();
  const [parcelId, setParcelId] = useState('');
  const [evidenceHashes, setEvidenceHashes] = useState('');
  const [paymentRef, setPaymentRef] = useState<string | null>(null);
  const [result, setResult] = useState<{ success: boolean; message?: string } | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleInitiatePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!parcelId.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch(`${API_URL}/api/disputes/initiate-payment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ parcelId: parcelId.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        setPaymentRef(data.paymentRef);
        setResult({ success: true, message: t('dispute.paymentSuccess', { amount: data.amountFcfa }) });
      } else {
        setResult({ success: false, message: data.error ?? t('common.error') });
      }
    } catch (err) {
      setResult({ success: false, message: t('dispute.networkError') });
    } finally {
      setLoading(false);
    }
  }

  async function handleFileDispute(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setResult(null);
    try {
      const hashes = evidenceHashes.split(/[\n,]/).map((h) => h.trim()).filter(Boolean);
      const res = await fetch(`${API_URL}/api/disputes/file`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ parcelId, evidenceHashes: hashes, paymentRef }),
      });
      const data = await res.json();
      setResult(data);
      if (data.success) setPaymentRef(null);
    } catch (err) {
      setResult({ success: false, message: t('dispute.networkError') });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <h1>{t('dispute.title')}</h1>
      <p className="page-subtitle">{t('dispute.subtitle')}</p>
      <form onSubmit={handleInitiatePayment} className="form-card">
        <div className="form-group">
          <label>{t('dispute.parcelLabel')}</label>
          <input
            value={parcelId}
            onChange={(e) => setParcelId(e.target.value)}
            placeholder={t('dispute.parcelPlaceholder')}
            required
          />
        </div>
        <button type="submit" className="btn btn-outline" disabled={loading}>
          {loading ? t('common.loading') : t('dispute.initiatePayment')}
        </button>
      </form>

      {paymentRef && (
        <form onSubmit={handleFileDispute} className="form-card" style={{ marginTop: '1.5rem' }}>
          <div className="form-group">
            <label>{t('dispute.evidenceLabel')}</label>
            <textarea
              value={evidenceHashes}
              onChange={(e) => setEvidenceHashes(e.target.value)}
              placeholder={t('dispute.evidencePlaceholder')}
              rows={4}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? t('common.loading') : t('dispute.fileDispute')}
          </button>
        </form>
      )}

      {result && (
        <div className={`alert ${result.success ? 'alert-success' : 'alert-error'}`} style={{ marginTop: '1rem' }}>
          {result.message}
        </div>
      )}
    </div>
  );
}
