import { useTranslation } from 'react-i18next';

export function Disputes() {
  const { t } = useTranslation();
  return (
    <div className="page">
      <h1>{t('disputes.title')}</h1>
      <p className="subtitle">{t('disputes.subtitle')}</p>
      <p>{t('disputes.comingSoon')}</p>
    </div>
  );
}
