import { useTranslation } from 'react-i18next';

export function Certificates() {
  const { t } = useTranslation();
  return (
    <div className="page">
      <h1>{t('certificates.title')}</h1>
      <p className="subtitle">{t('certificates.subtitle')}</p>
      <div style={{ marginTop: '1.5rem', padding: '1.5rem', background: 'var(--color-surface)', borderRadius: 8, border: '1px solid var(--color-border)' }}>
        <p style={{ color: 'var(--color-text-muted)' }}>
          {t('certificates.note')}
        </p>
      </div>
    </div>
  );
}
