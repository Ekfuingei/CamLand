import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export function VerifyParcel() {
  const { t } = useTranslation();
  const [parcelId, setParcelId] = useState('');
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parcelId.trim()) return;
    setLoading(true);
    setResult(null);
    fetch(`/api/parcels/${encodeURIComponent(parcelId)}`)
      .then((res) => res.json())
      .then(setResult)
      .catch(() => setResult({ error: t('verify.connectionError') }))
      .finally(() => setLoading(false));
  };

  return (
    <div className="page">
      <h1>{t('verify.title')}</h1>
      <p className="page-subtitle">{t('verify.subtitle')}</p>

      <form onSubmit={handleVerify} className="verify-form">
        <input
          type="text"
          placeholder={t('verify.parcelPlaceholder')}
          value={parcelId}
          onChange={(e) => setParcelId(e.target.value)}
          className="input"
        />
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? t('verify.verifying') : t('verify.verifyBtn')}
        </button>
      </form>

      <p className="verify-note">{t('verify.note')}</p>

      {result && (
        <div className="verify-result">
          {result.error ? (
            <p className="error">{String(result.error)}</p>
          ) : (
            <div className="result-card">
              <h3>{t('verify.resultTitle')}</h3>
              <p>
                <strong>{t('verify.owner')}:</strong> {(result as { owner?: { firstName?: string; lastName?: string } }).owner?.firstName}{' '}
                {(result as { owner?: { lastName?: string } }).owner?.lastName}
              </p>
              <p>
                <strong>{t('verify.status')}:</strong> {String(result.status)}
              </p>
              <p>
                <strong>{t('verify.region')}:</strong> {String(result.region)} · {String(result.division)}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
