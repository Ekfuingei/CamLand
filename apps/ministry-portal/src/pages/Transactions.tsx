import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

interface Transaction {
  id: string;
  type: string;
  status: string;
  amountFcfa?: number;
  parcel: { parcelId: string };
  initiator: { firstName: string; lastName: string };
  createdAt: string;
}

export function Transactions() {
  const { t } = useTranslation();
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  useEffect(() => {
    fetch(`${API_URL}/api/transactions?pageSize=50`)
      .then((r) => r.json())
      .then((data) => setTransactions(data.items ?? []))
      .catch(() => setTransactions([]));
  }, []);

  return (
    <div className="page">
      <h1>{t('transactions.title')}</h1>
      <p className="subtitle">{t('transactions.subtitle')}</p>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>{t('transactions.id')}</th>
              <th>{t('transactions.type')}</th>
              <th>{t('transactions.status')}</th>
              <th>{t('transactions.amount')}</th>
              <th>{t('transactions.parcel')}</th>
              <th>{t('transactions.initiator')}</th>
              <th>{t('transactions.date')}</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((tx) => (
              <tr key={tx.id}>
                <td><code>{tx.id.slice(0, 8)}...</code></td>
                <td>{tx.type}</td>
                <td><span className={`badge badge-${tx.status}`}>{tx.status}</span></td>
                <td>{tx.amountFcfa?.toLocaleString() ?? '—'}</td>
                <td>{tx.parcel?.parcelId ?? '—'}</td>
                <td>{tx.initiator ? `${tx.initiator.firstName} ${tx.initiator.lastName}` : '—'}</td>
                <td>{new Date(tx.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
