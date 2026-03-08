import { useTranslation } from 'react-i18next';

export function Reports() {
  const { t } = useTranslation();
  return (
    <div className="page">
      <h1>{t('reports.title')}</h1>
      <p className="subtitle">{t('reports.subtitle')}</p>
      <p>{t('reports.comingSoon')}</p>
    </div>
  );
}
