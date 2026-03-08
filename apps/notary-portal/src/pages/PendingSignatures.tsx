import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

interface Sale {
  id: string;
  parcelId: string;
  amountFcfa: number;
  status: string;
  sellerSignedAt?: string;
  buyerSignedAt?: string;
  notarySignedAt?: string;
  parcel?: { parcelId: string };
}

export function PendingSignatures() {
  const { t } = useTranslation();
  const [sales, setSales] = useState<Sale[]>([]);

  useEffect(() => {
    fetch(`${API_URL}/api/sales`)
      .then((r) => r.json())
      .then((data) => {
        const items = data.sales ?? data.items ?? data ?? [];
        const pending = Array.isArray(items)
          ? items.filter((s: Sale) => !s.notarySignedAt && s.sellerSignedAt && s.buyerSignedAt)
          : [];
        setSales(pending);
      })
      .catch(() => setSales([]));
  }, []);

  const handleSign = async (id: string) => {
    const token = localStorage.getItem('token');
    const res = await fetch(`${API_URL}/api/sales/${id}/notary-sign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    });
    if (res.ok) setSales((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <div className="page">
      <h1>{t('signatures.title')}</h1>
      <p className="subtitle">{t('signatures.subtitle')}</p>

      <div className="table-container" style={{ marginTop: '1.5rem', overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--color-border)' }}>
              <th style={{ textAlign: 'left', padding: '0.75rem' }}>{t('signatures.parcel')}</th>
              <th style={{ textAlign: 'left', padding: '0.75rem' }}>{t('signatures.amount')}</th>
              <th style={{ textAlign: 'left', padding: '0.75rem' }}>{t('signatures.status')}</th>
              <th style={{ textAlign: 'left', padding: '0.75rem' }}>{t('signatures.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {sales.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ padding: '1.5rem', color: 'var(--color-text-muted)' }}>
                  {t('signatures.noPending')}
                </td>
              </tr>
            ) : (
              sales.map((s) => (
                <tr key={s.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                  <td style={{ padding: '0.75rem' }}>{s.parcel?.parcelId ?? s.parcelId ?? '—'}</td>
                  <td style={{ padding: '0.75rem' }}>{s.amountFcfa?.toLocaleString() ?? '—'}</td>
                  <td style={{ padding: '0.75rem' }}>{s.status}</td>
                  <td style={{ padding: '0.75rem' }}>
                    <button
                      className="btn-sm btn-primary"
                      onClick={() => handleSign(s.id)}
                      style={{ padding: '0.4rem 0.8rem', borderRadius: 4, background: 'var(--color-primary)', color: '#fff', border: 'none', cursor: 'pointer' }}
                    >
                      {t('signatures.sign')}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
