import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AssistantChat } from '../components/AssistantChat';

export function Dashboard() {
  const [showAssistant, setShowAssistant] = useState(false);
  const { t } = useTranslation();
  return (
    <div className="dashboard">
      <section className="hero">
        <h1>{t('dashboard.welcome')}</h1>
        <p className="hero-subtitle">{t('dashboard.subtitle')}</p>
      </section>

      <section className="quick-actions">
        <h2>{t('dashboard.quickActions')}</h2>
        <div className="action-grid">
          <Link to="/register" className="action-card">
            <span className="action-icon">📋</span>
            <h3>{t('dashboard.registerTitle')}</h3>
            <p>{t('dashboard.registerDesc')}</p>
          </Link>
          <Link to="/parcels" className="action-card">
            <span className="action-icon">🗺️</span>
            <h3>{t('dashboard.parcelsTitle')}</h3>
            <p>{t('dashboard.parcelsDesc')}</p>
          </Link>
          <Link to="/verify" className="action-card">
            <span className="action-icon">✓</span>
            <h3>{t('dashboard.verifyTitle')}</h3>
            <p>{t('dashboard.verifyDesc')}</p>
          </Link>
          <Link to="/tax" className="action-card">
            <span className="action-icon">💳</span>
            <h3>{t('dashboard.taxTitle')}</h3>
            <p>{t('dashboard.taxDesc')}</p>
          </Link>
          <Link to="/sell" className="action-card">
            <span className="action-icon">🏠</span>
            <h3>{t('dashboard.sellTitle')}</h3>
            <p>{t('dashboard.sellDesc')}</p>
          </Link>
          <Link to="/dispute" className="action-card">
            <span className="action-icon">⚖️</span>
            <h3>{t('dashboard.disputeTitle')}</h3>
            <p>{t('dashboard.disputeDesc')}</p>
          </Link>
          <Link to="/will" className="action-card">
            <span className="action-icon">📜</span>
            <h3>{t('dashboard.willTitle')}</h3>
            <p>{t('dashboard.willDesc')}</p>
          </Link>
        </div>
      </section>

      <section className="assistant-cta">
        <div className="assistant-card">
          <p>
            <strong>{t('dashboard.assistantHelp')}</strong> {t('dashboard.assistantDesc')}
          </p>
          <button type="button" className="btn btn-primary" onClick={() => setShowAssistant(true)}>
            {t('dashboard.assistantBtn')}
          </button>
        </div>
      </section>
      {showAssistant && <AssistantChat onClose={() => setShowAssistant(false)} />}
    </div>
  );
}
