import { Outlet, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export function Layout() {
  const { t, i18n } = useTranslation();

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="logo">
          <img src="/logo.svg" alt="CamLand" className="logo-icon" width={36} height={36} />
          <h1>{t('nav.logoTitle')}</h1>
          <span className="logo-sub">{t('nav.logoSub')}</span>
        </div>
        <nav>
          <NavLink to="/" end>{t('nav.dashboard')}</NavLink>
          <NavLink to="/approvals">{t('nav.approvals')}</NavLink>
          <NavLink to="/parcels">{t('nav.parcels')}</NavLink>
          <NavLink to="/transactions">{t('nav.transactions')}</NavLink>
          <NavLink to="/disputes">{t('nav.disputes')}</NavLink>
          <NavLink to="/map">{t('nav.map')}</NavLink>
          <NavLink to="/reports">{t('nav.reports')}</NavLink>
        </nav>
        <div className="lang-wrap">
          <select
            value={i18n.language}
            onChange={(e) => i18n.changeLanguage(e.target.value)}
            aria-label={t('common.language')}
            className="lang-select"
          >
            <option value="fr">FR</option>
            <option value="en">EN</option>
          </select>
        </div>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
