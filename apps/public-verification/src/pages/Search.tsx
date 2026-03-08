import { useState } from 'react';
import { useTranslation } from 'react-i18next';

const API_URL = import.meta.env.VITE_API_URL ?? '';

export function Search() {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ parcelId: string; status: string; region: string; division: string; owner: { firstName: string; lastName: string } }[] | null>(null);
  const [detail, setDetail] = useState<{
    parcelId: string;
    status: string;
    ownerName: string;
    hasDisputes: boolean;
    hasOutstandingTax: boolean;
    region: string;
    division: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError('');
    setDetail(null);
    try {
      const res = await fetch(`${API_URL}/api/verification/search?q=${encodeURIComponent(query.trim())}`);
      const data = await res.json();
      if (data.success) setResults(data.parcels);
      else setError(data.error ?? t('search.searchFailed'));
    } catch {
      setError(t('search.searchFailed'));
    } finally {
      setLoading(false);
    }
  }

  async function viewParcel(parcelId: string) {
    setLoading(true);
    setError('');
    setResults(null);
    try {
      const res = await fetch(`${API_URL}/api/verification/parcel/${parcelId}`);
      const data = await res.json();
      if (data.success) setDetail(data.parcel);
      else setError(data.error ?? t('search.loadFailed'));
    } catch {
      setError(t('search.loadFailed'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="verify-page">
      <section className="verify-hero">
        <h1>{t('search.title')}</h1>
        <p>{t('search.subtitle')}</p>
        <p>
          <a href="/verify/generate" className="verify-sellers-link">{t('search.sellersLink')}</a>
        </p>
      </section>

      <form onSubmit={handleSearch} className="verify-search-form">
        <input
          type="text"
          className="verify-search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('search.placeholder')}
        />
        <button type="submit" className="verify-search-btn" disabled={loading}>
          {loading ? t('search.searching') : t('search.searchBtn')}
        </button>
      </form>

      {error && <p className="verify-error">{error}</p>}

      {results && (
        <div className="verify-results">
          <h3>{t('search.results', { count: results.length })}</h3>
          <ul className="verify-result-list">
            {results.map((p) => (
              <li
                key={p.parcelId}
                className="verify-result-item"
                onClick={() => viewParcel(p.parcelId)}
                onKeyDown={(e) => e.key === 'Enter' && viewParcel(p.parcelId)}
                role="button"
                tabIndex={0}
              >
                <strong>{p.parcelId}</strong> — {p.owner.firstName} {p.owner.lastName} · {p.region}/{p.division} ·{' '}
                <span className={p.status === 'active' ? 'status-active' : 'status-pending'}>{p.status}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {detail && (
        <div className="verify-detail-card">
          <h3>{t('search.parcel')} {detail.parcelId}</h3>
          <p><strong>{t('search.owner')}:</strong> {detail.ownerName}</p>
          <p><strong>{t('search.status')}:</strong> <span className={`verify-status-badge ${detail.status === 'active' ? 'active' : 'pending'}`}>{detail.status}</span></p>
          <p><strong>{t('search.location')}:</strong> {detail.region} / {detail.division}</p>
          {detail.hasDisputes && <p className="verify-warning conflict">{t('search.conflictWarning')}</p>}
          {detail.hasOutstandingTax && <p className="verify-warning tax">{t('search.taxWarning')}</p>}
        </div>
      )}

      {loading && !results && !detail && <div className="verify-loading">{t('search.searching')}</div>}
    </div>
  );
}
