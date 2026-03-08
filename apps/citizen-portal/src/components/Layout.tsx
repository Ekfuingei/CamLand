import { Outlet, Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';

const LANGUAGES = [
  { code: 'fr', label: 'FR' },
  { code: 'en', label: 'EN' },
];

export function Layout() {
  const location = useLocation();
  const { user } = useAuth();
  const { t, i18n } = useTranslation();

  const navItems = [
    { path: '/', key: 'nav.dashboard' },
    { path: '/parcels', key: 'nav.parcels' },
    { path: '/register', key: 'nav.register' },
    { path: '/sell', key: 'nav.sell' },
    { path: '/verify', key: 'nav.verify' },
    { path: '/dispute', key: 'nav.dispute' },
    { path: '/will', key: 'nav.will' },
    { path: '/tax', key: 'nav.tax' },
    { path: '/whistleblower', key: 'nav.whistleblower' },
  ];

  return (
    <div className="layout">
      <header className="header">
        <Link to="/" className="logo">
          <img src="/logo.svg" alt="CamLand" className="logo-img" width={32} height={32} />
          <span>CamLand</span>
        </Link>
        <nav className="nav">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`nav-link ${location.pathname === item.path ? 'active' : ''}`}
            >
              {t(item.key)}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <select
            value={i18n.language}
            onChange={(e) => i18n.changeLanguage(e.target.value)}
            className="lang-select"
            aria-label="Language"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>{lang.label}</option>
            ))}
          </select>
          {user ? (
            <span className="user-badge">{user.firstName} {user.lastName}</span>
          ) : (
            <Link to="/login" className="btn btn-outline">{t('nav.login')}</Link>
          )}
        </div>
      </header>
      <main className="main">
        <Outlet />
      </main>
      <footer className="footer">
        <p>{t('footer.tagline')}</p>
        <p className="footer-links">
          <a href="#">{t('footer.help')}</a> · <a href="#">{t('footer.contact')}</a> · <a href="#">{t('footer.ussd')}</a>
        </p>
      </footer>
    </div>
  );
}
