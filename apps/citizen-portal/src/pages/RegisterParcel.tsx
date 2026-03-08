import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export function RegisterParcel() {
  const [step, setStep] = useState(1);
  const { t } = useTranslation();

  return (
    <div className="page">
      <h1>{t('register.title')}</h1>
      <p className="page-subtitle">
        {t('register.subtitle')}
      </p>

      <div className="stepper">
        <div className={`step ${step >= 1 ? 'active' : ''}`}>{t('register.step1')}</div>
        <div className={`step ${step >= 2 ? 'active' : ''}`}>{t('register.step2')}</div>
        <div className={`step ${step >= 3 ? 'active' : ''}`}>{t('register.step3')}</div>
        <div className={`step ${step >= 4 ? 'active' : ''}`}>{t('register.step4')}</div>
      </div>

      <div className="register-info">
        <h3>{t('register.documentsTitle')}</h3>
        <ul>
          <li>{t('register.doc1')}</li>
          <li>{t('register.doc2')}</li>
          <li>{t('register.doc3')}</li>
        </ul>
        <p>
          <strong>{t('register.fees')}:</strong> {t('register.feesNote')}
        </p>
      </div>

      <div className="assistant-inline">
        <button type="button" className="btn btn-primary" onClick={() => setStep((s) => (s % 4) + 1)}>
          {t('register.simulateStep')}
        </button>
      </div>
    </div>
  );
}
