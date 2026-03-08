import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export function Header() {
  const { t, i18n } = useTranslation();

  return (
    <header className="verify-header">
      <Link to="/" className="verify-logo">
        <img src="/logo.svg" alt="CamLand" width={32} height={32} />
        <span>{t('header.title')}</span>
      </Link>
      <select
        value={i18n.language}
        onChange={(e) => i18n.changeLanguage(e.target.value)}
        aria-label={t('common.language')}
        className="verify-lang-select"
      >
        <option value="fr">FR</option>
        <option value="en">EN</option>
      </select>
    </header>
  );
}
