import { useEffect, useState } from 'react';
import {
  CheckIcon,
  CloseIcon,
  CopyIcon,
  CrownIcon,
  MegaphoneIcon,
  SparklesIcon,
} from './Icons.jsx';
import { doesCampaignMatchUser } from '../utils/featureGate.js';

const THEME_GRADIENTS = {
  indigo: 'linear-gradient(135deg, #4F46E5 0%, #6366F1 55%, #0EA5E9 100%)',
  emerald: 'linear-gradient(135deg, #059669 0%, #10B981 55%, #0D9488 100%)',
  gold: 'linear-gradient(135deg, #D97706 0%, #F59E0B 55%, #EA580C 100%)',
  obsidian: 'linear-gradient(135deg, #0F172A 0%, #1E293B 55%, #4F46E5 100%)',
  crimson: 'linear-gradient(135deg, #BE123C 0%, #E11D48 55%, #F97316 100%)',
};

export function PromoBannerRenderer({
  campaigns = [],
  userProfile,
  effectiveTier = 'free',
  onClaimOffer,
  placementFilter = null, // 'ribbon' | 'hero_poster' | 'popup'
}) {
  const [dismissedIds, setDismissedIds] = useState(() => {
    try {
      const saved = sessionStorage.getItem('rk_dismissed_campaigns');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [copiedCode, setCopiedCode] = useState('');

  const visibleList = (campaigns || []).filter((c) => {
    if (dismissedIds.includes(c.id)) return false;
    if (placementFilter && (c.placement || 'hero_poster') !== placementFilter) return false;
    return doesCampaignMatchUser(c, { userProfile, effectiveTier });
  });

  useEffect(() => {
    try {
      sessionStorage.setItem('rk_dismissed_campaigns', JSON.stringify(dismissedIds));
    } catch {}
  }, [dismissedIds]);

  const dismiss = (id) => setDismissedIds((prev) => [...prev, id]);

  const handleCopyCoupon = async (code) => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(''), 1800);
    } catch {}
  };

  if (visibleList.length === 0) return null;

  return (
    <>
      {visibleList.map((c) => {
        const placement = c.placement || 'hero_poster';
        const bg = THEME_GRADIENTS[c.theme || 'indigo'] || THEME_GRADIENTS.indigo;

        if (placement === 'ribbon') {
          return (
            <div
              key={c.id}
              className="w-100 px-3 py-2 d-flex flex-wrap align-items-center justify-content-center gap-2 text-white"
              style={{ background: bg, fontSize: '0.82rem' }}
            >
              <div className="d-flex align-items-center gap-2 min-w-0">
                <MegaphoneIcon size={15} className="flex-shrink-0" />
                {c.badge && (
                  <span className="badge bg-white text-dark fw-bold" style={{ fontSize: '0.68rem' }}>
                    {c.badge}
                  </span>
                )}
                <span className="fw-semibold text-truncate">{c.title}</span>
                {c.subtitle && (
                  <span className="d-none d-md-inline opacity-75 text-truncate">{c.subtitle}</span>
                )}
              </div>

              <div className="d-flex align-items-center gap-2 flex-shrink-0">
                {c.couponCode && (
                  <button
                    type="button"
                    className="btn btn-sm px-2 py-0 fw-bold text-white border border-white border-opacity-50 d-inline-flex align-items-center gap-1"
                    style={{ background: 'rgba(255,255,255,0.16)', fontSize: '0.72rem' }}
                    onClick={() => handleCopyCoupon(c.couponCode)}
                  >
                    <span>{c.couponCode}</span>
                    {copiedCode === c.couponCode ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm btn-light fw-bold py-0 px-2"
                  style={{ fontSize: '0.74rem' }}
                  onClick={() => {
                    if (c.ctaUrl) {
                      window.open(c.ctaUrl, '_blank', 'noopener,noreferrer');
                    } else {
                      onClaimOffer?.(c);
                    }
                  }}
                >
                  {c.ctaLabel || 'Claim Offer'}
                </button>
                <button
                  type="button"
                  className="btn btn-link p-0 text-white opacity-75"
                  onClick={() => dismiss(c.id)}
                  aria-label="Dismiss announcement"
                >
                  <CloseIcon size={15} />
                </button>
              </div>
            </div>
          );
        }

        if (placement === 'popup') {
          return (
            <div key={c.id} className="rk-modal-backdrop" role="dialog" aria-modal="true">
              <div
                className="rk-modal-card p-0 overflow-hidden shadow-lg"
                style={{ maxWidth: 460, width: '100%' }}
              >
                <div className="p-4 text-white position-relative" style={{ background: bg }}>
                  <button
                    type="button"
                    onClick={() => dismiss(c.id)}
                    aria-label="Close offer"
                    className="btn btn-sm position-absolute top-0 end-0 m-3 text-white border-0"
                    style={{ background: 'rgba(0,0,0,0.28)', borderRadius: 10 }}
                  >
                    <CloseIcon size={16} />
                  </button>

                  {c.imageUrl && (
                    <img
                      src={c.imageUrl}
                      alt={c.title}
                      className="w-100 rounded-3 mb-3 object-fit-cover"
                      style={{ maxHeight: 190 }}
                    />
                  )}
                  <div className="d-inline-flex align-items-center gap-1 px-2 py-1 rounded-pill bg-white text-dark fw-bold mb-2" style={{ fontSize: '0.72rem' }}>
                    <SparklesIcon size={13} />
                    <span>{c.badge || 'SPECIAL OFFER'}</span>
                  </div>
                  <h4 className="fw-bold mb-1 text-white">{c.title}</h4>
                  {c.subtitle && <p className="mb-0 small opacity-90">{c.subtitle}</p>}
                </div>

                <div className="p-4 d-flex flex-column gap-3">
                  {c.couponCode && (
                    <div
                      className="p-2 px-3 rounded-3 d-flex justify-content-between align-items-center"
                      style={{ backgroundColor: 'var(--rk-surface-soft)', border: '1px dashed var(--rk-brand)' }}
                    >
                      <div className="small">
                        <span className="rk-muted">Promo Code: </span>
                        <strong className="tabular-nums" style={{ color: 'var(--rk-brand)' }}>
                          {c.couponCode}
                        </strong>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm rk-btn-hud-outline py-0 px-2"
                        onClick={() => handleCopyCoupon(c.couponCode)}
                      >
                        {copiedCode === c.couponCode ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  )}

                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      className="btn rk-btn-brand flex-fill rk-btn-touch d-inline-flex align-items-center justify-content-center gap-2"
                      onClick={() => {
                        dismiss(c.id);
                        if (c.ctaUrl) {
                          window.open(c.ctaUrl, '_blank', 'noopener,noreferrer');
                        } else {
                          onClaimOffer?.(c);
                        }
                      }}
                    >
                      <CrownIcon size={16} />
                      <span>{c.ctaLabel || 'Upgrade Now'}</span>
                    </button>
                    <button
                      type="button"
                      className="btn rk-btn-hud-outline rk-btn-touch px-3"
                      onClick={() => dismiss(c.id)}
                    >
                      Later
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        }

        // Default: 'hero_poster' — clean card inside workspace
        return (
          <div
            key={c.id}
            className="rounded-4 p-3 p-md-4 text-white position-relative overflow-hidden shadow-sm"
            style={{ background: bg }}
          >
            <button
              type="button"
              onClick={() => dismiss(c.id)}
              aria-label="Dismiss promo poster"
              className="btn btn-sm position-absolute top-0 end-0 m-2 m-md-3 text-white border-0"
              style={{ background: 'rgba(15, 23, 42, 0.25)', borderRadius: 10 }}
            >
              <CloseIcon size={15} />
            </button>

            <div className="row g-3 align-items-center">
              {c.imageUrl && (
                <div className="col-12 col-md-4">
                  <img
                    src={c.imageUrl}
                    alt={c.title}
                    className="w-100 rounded-3 object-fit-cover shadow-sm"
                    style={{ maxHeight: 140 }}
                  />
                </div>
              )}
              <div className={c.imageUrl ? 'col-12 col-md-8 pe-4' : 'col-12 pe-4'}>
                <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                  <span
                    className="badge bg-white text-dark fw-bold d-inline-flex align-items-center gap-1"
                    style={{ fontSize: '0.7rem' }}
                  >
                    <SparklesIcon size={12} />
                    <span>{c.badge || 'LIMITED DEAL'}</span>
                  </span>
                  {c.couponCode && (
                    <button
                      type="button"
                      onClick={() => handleCopyCoupon(c.couponCode)}
                      className="btn btn-sm px-2 py-0 text-white fw-bold border border-white border-opacity-50 d-inline-flex align-items-center gap-1"
                      style={{ background: 'rgba(255,255,255,0.16)', fontSize: '0.72rem' }}
                    >
                      <span>Code: {c.couponCode}</span>
                      {copiedCode === c.couponCode ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
                    </button>
                  )}
                </div>

                <h5 className="fw-bold mb-1 text-white">{c.title}</h5>
                {c.subtitle && (
                  <p className="mb-3 small opacity-90" style={{ maxWidth: 640 }}>
                    {c.subtitle}
                  </p>
                )}

                <button
                  type="button"
                  className="btn btn-sm btn-light fw-bold px-3 py-2 d-inline-flex align-items-center gap-2"
                  onClick={() => {
                    if (c.ctaUrl) {
                      window.open(c.ctaUrl, '_blank', 'noopener,noreferrer');
                    } else {
                      onClaimOffer?.(c);
                    }
                  }}
                >
                  <CrownIcon size={15} />
                  <span>{c.ctaLabel || 'Grab Pro Offer'}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}

export default PromoBannerRenderer;
