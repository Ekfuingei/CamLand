/**
 * LandVerify QR Generator - Seller generates QR for buyer to scan
 */

import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const API_URL = import.meta.env.VITE_API_URL ?? '';
const BASE_URL = typeof window !== 'undefined' ? window.location.origin : '';

import { QRCodeSVG } from 'qrcode.react';

/** Scannable QR code for LandVerify URL */
function QRCodeDisplay({ url }: { url: string }) {
  return <QRCodeSVG value={url} size={200} level="M" includeMargin />;
}

export function QRGenerator() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const parcelId = searchParams.get('parcel');
  const [payload, setPayload] = useState<{ parcelId: string; ownerName: string; verifyUrl: string } | null>(null);
  const [loading, setLoading] = useState(!!parcelId);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!parcelId) {
      setError(t('qr.parcelRequired'));
      return;
    }
    setLoading(true);
    fetch(`${API_URL}/api/verification/qr/${parcelId}`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success && res.qrPayload) {
          const p = res.qrPayload;
          const verifyUrl = p.verifyUrl ?? `${BASE_URL}/verify?parcel=${p.parcelId}`;
          setPayload({ parcelId: p.parcelId, ownerName: p.ownerName, verifyUrl });
        } else setError(res.error ?? t('verify.parcelNotFound'));
      })
      .catch(() => setError(t('qr.error')))
      .finally(() => setLoading(false));
  }, [parcelId, t]);

  if (!parcelId) {
    return (
      <div className="verify-page">
        <div className="verify-card">
          <h2>{t('qr.title')}</h2>
          <p>{t('qr.subtitle')}</p>
          <p className="verify-error">{error}</p>
        </div>
      </div>
    );
  }

  if (loading) return <div className="verify-page verify-loading">{t('qr.loading')}</div>;
  if (error) return <div className="verify-page"><p className="verify-error">{error}</p></div>;

  return (
    <div className="verify-page">
      <div className="verify-card">
        <h2>{t('qr.displayTitle')}</h2>
        <p><strong>{payload?.parcelId}</strong> — {payload?.ownerName}</p>
        <div className="verify-qr-wrap">
          <QRCodeDisplay url={payload?.verifyUrl ?? ''} />
        </div>
        <p className="verify-note">{t('qr.buyerNote')}</p>
      </div>
    </div>
  );
}
