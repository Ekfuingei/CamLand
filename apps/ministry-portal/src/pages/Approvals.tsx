import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

interface Transaction {
  id: string;
  type: string;
  status: string;
  parcel: { parcelId: string };
  initiator: { firstName: string; lastName: string };
  createdAt: string;
}

export function Approvals() {
  const { t } = useTranslation();
  const [pending, setPending] = useState<Transaction[]>([]);

  useEffect(() => {
    fetch(`${API_URL}/api/transactions?status=pending&pageSize=50`)
      .then((r) => r.json())
      .then((data) => setPending(data.items ?? []))
      .catch(() => setPending([]));
  }, []);

  return (
    <div className="page">
      <h1>{t('approvals.title')}</h1>
      <p className="subtitle">{t('approvals.subtitle')}</p>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>{t('approvals.parcel')}</th>
              <th>{t('approvals.type')}</th>
              <th>{t('approvals.initiator')}</th>
              <th>{t('approvals.date')}</th>
              <th>{t('approvals.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {pending.length === 0 ? (
              <tr>
                <td colSpan={5}>{t('approvals.noPending')}</td>
              </tr>
            ) : (
              pending.map((tx) => (
                <tr key={tx.id}>
                  <td>{tx.parcel?.parcelId ?? '—'}</td>
                  <td>{tx.type}</td>
                  <td>{tx.initiator ? `${tx.initiator.firstName} ${tx.initiator.lastName}` : '—'}</td>
                  <td>{new Date(tx.createdAt).toLocaleDateString()}</td>
                  <td>
                    <button className="btn-sm btn-primary">{t('approvals.approve')}</button>
                    <button className="btn-sm btn-outline">{t('approvals.reject')}</button>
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
