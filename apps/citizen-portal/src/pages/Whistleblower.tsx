/**
 * Whistleblower - report fraud, manipulation, corruption
 * Anonymous or identified
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

const API_URL = import.meta.env.VITE_API_URL ?? '';

const CATEGORY_KEYS: Record<string, string> = {
  fraud: 'whistleblower.categoryFraud',
  manipulation: 'whistleblower.categoryManipulation',
  corruption: 'whistleblower.categoryCorruption',
  other: 'whistleblower.categoryOther',
};

export function Whistleblower() {
  const { t } = useTranslation();
  const [category, setCategory] = useState('fraud');
  const [description, setDescription] = useState('');
  const [evidenceRefs, setEvidenceRefs] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (description.length < 20) {
      setError(t('whistleblower.descriptionError'));
      return;
    }
    try {
      const token = localStorage.getItem('camland_token');
      const res = await fetch(`${API_URL}/api/whistleblower/report`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify({
          category,
          description,
          evidenceRefs: evidenceRefs.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setSubmitted(true);
      } else {
        setError(data.error ?? t('whistleblower.sendError'));
      }
    } catch {
      setError(t('whistleblower.connectionError'));
    }
  };

  if (submitted) {
    return (
      <div className="page">
        <h1>{t('whistleblower.submittedTitle')}</h1>
        <p style={{ color: 'var(--color-earth)' }}>{t('whistleblower.submittedMsg')}</p>
      </div>
    );
  }

  return (
    <div className="page">
      <h1>{t('whistleblower.title')}</h1>
      <p style={{ color: 'var(--color-ink-muted)', marginBottom: '1.5rem' }}>{t('whistleblower.subtitle')}</p>
      <form onSubmit={handleSubmit} style={{ maxWidth: 500 }}>
        <div style={{ marginBottom: '1rem' }}>
          <label htmlFor="category">{t('whistleblower.categoryLabel')}</label>
          <select
            id="category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            style={{ display: 'block', width: '100%', padding: 8, marginTop: 4 }}
          >
            <option value="fraud">{t('whistleblower.categoryFraud')}</option>
            <option value="manipulation">{t('whistleblower.categoryManipulation')}</option>
            <option value="corruption">{t('whistleblower.categoryCorruption')}</option>
            <option value="other">{t('whistleblower.categoryOther')}</option>
          </select>
        </div>
        <div style={{ marginBottom: '1rem' }}>
          <label htmlFor="description">{t('whistleblower.descriptionLabel')}</label>
          <textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={6}
            required
            minLength={20}
            style={{ display: 'block', width: '100%', padding: 8, marginTop: 4 }}
          />
        </div>
        <div style={{ marginBottom: '1rem' }}>
          <label htmlFor="evidence">{t('whistleblower.evidenceLabel')}</label>
          <input
            id="evidence"
            type="text"
            value={evidenceRefs}
            onChange={(e) => setEvidenceRefs(e.target.value)}
            placeholder={t('whistleblower.evidencePlaceholder')}
            style={{ display: 'block', width: '100%', padding: 8, marginTop: 4 }}
          />
        </div>
        {error && <p style={{ color: 'var(--color-terracotta)', marginBottom: '1rem' }}>{error}</p>}
        <button type="submit" className="btn btn-primary">
          {t('whistleblower.submitBtn')}
        </button>
      </form>
    </div>
  );
}
