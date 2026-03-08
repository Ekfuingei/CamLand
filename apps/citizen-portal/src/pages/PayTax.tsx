import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export function PayTax() {
  const [parcelId, setParcelId] = useState('');
  const [amount, setAmount] = useState<number | null>(null);

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parcelId.trim()) return;
    // Mock: in real app, fetch tax amount from API
    setAmount(15000);
  };

  const { t } = useTranslation();
  return (
    <div className="page">
      <h1>{t('payTax.title')}</h1>
      <p className="page-subtitle">
        {t('payTax.subtitle')}
      </p>

      <form onSubmit={handleCheck} className="verify-form">
        <input
          type="text"
          placeholder={t('payTax.parcelPlaceholder')}
          value={parcelId}
          onChange={(e) => setParcelId(e.target.value)}
          className="input"
        />
        <button type="submit" className="btn btn-primary">
          {t('payTax.checkAmount')}
        </button>
      </form>

      {amount !== null && (
        <div className="tax-result">
          <p>
            <strong>{t('payTax.amountDue')}:</strong> {amount.toLocaleString()} FCFA
          </p>
          <p className="tax-deadline">{t('payTax.deadline')}: {t('payTax.deadlineDate')}</p>
          <button type="button" className="btn btn-primary">
            {t('payTax.payMobileMoney')}
          </button>
        </div>
      )}
    </div>
  );
}
