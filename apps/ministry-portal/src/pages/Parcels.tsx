import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

interface Parcel {
  id: string;
  parcelId: string;
  status: string;
  region: string;
  division: string;
  areaSqm: number;
  owner?: { firstName: string; lastName: string };
}

export function Parcels() {
  const { t } = useTranslation();
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    fetch(`${API_URL}/api/parcels?page=${page}&pageSize=20`)
      .then((r) => r.json())
      .then((data) => {
        setParcels(data.items ?? []);
        setTotalPages(data.totalPages ?? 1);
      })
      .catch(() => setParcels([]));
  }, [page]);

  return (
    <div className="page">
      <h1>{t('parcels.title')}</h1>
      <p className="subtitle">{t('parcels.subtitle')}</p>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>{t('parcels.parcelId')}</th>
              <th>{t('parcels.region')}</th>
              <th>{t('parcels.division')}</th>
              <th>{t('parcels.area')}</th>
              <th>{t('parcels.status')}</th>
              <th>{t('parcels.owner')}</th>
            </tr>
          </thead>
          <tbody>
            {parcels.map((p) => (
              <tr key={p.id}>
                <td><code>{p.parcelId}</code></td>
                <td>{p.region}</td>
                <td>{p.division}</td>
                <td>{p.areaSqm?.toLocaleString()}</td>
                <td><span className={`badge badge-${p.status}`}>{p.status}</span></td>
                <td>{p.owner ? `${p.owner.firstName} ${p.owner.lastName}` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="pagination">
        <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>{t('parcels.previous')}</button>
        <span>{t('parcels.pageOf', { current: page, total: totalPages })}</span>
        <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>{t('parcels.next')}</button>
      </div>
    </div>
  );
}
