import { useEffect, useState } from 'react';
import {
  CheckIcon,
  CloseIcon,
  CrownIcon,
  LockIcon,
  QrIcon,
  ShieldIcon,
  SparklesIcon,
  UploadIcon,
  VerifiedIcon,
} from './Icons.jsx';
import { callCheckoutApi } from '../firebase/superAdmin.js';
import { uploadDpToCloudinary } from '../firebase/config.js';
import { applyCouponToPrice, DEFAULT_PRICING_CONFIG } from '../utils/featureGate.js';
import { formatINR } from '../utils/calculateSplit.js';

export default function PaywallModal({
  isOpen,
  onClose,
  pricingConfig = DEFAULT_PRICING_CONFIG,
  lockedReason = '',
  initialCoupon = '',
  userProfile = null,
}) {
  const plans = (pricingConfig?.plans || DEFAULT_PRICING_CONFIG.plans).filter(
    (p) => p.active !== false
  );
  const [selectedPlanId, setSelectedPlanId] = useState(
    () => plans.find((p) => p.badge === 'Most Popular')?.id || plans[0]?.id || 'pro_yearly'
  );
  const [couponInput, setCouponInput] = useState(initialCoupon || '');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');

  const [step, setStep] = useState('plans'); // 'plans' | 'qr' | 'submitted' | 'unlocked'
  const [checkoutData, setCheckoutData] = useState(null);
  const [utr, setUtr] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [uploadingShot, setUploadingShot] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [graceMessage, setGraceMessage] = useState('');

  useEffect(() => {
    if (isOpen) {
      setStep('plans');
      setError('');
      setCouponError('');
      if (initialCoupon) {
        setCouponInput(initialCoupon);
      }
    }
  }, [isOpen, initialCoupon]);

  // Live detect when subscription turns active (e.g., via Bank Webhook or Founder 1-Tap Approve)
  useEffect(() => {
    if (!isOpen) return;
    if (
      userProfile?.planTier === 'pro' &&
      userProfile?.subscription?.status === 'active' &&
      step !== 'plans'
    ) {
      setStep('unlocked');
    }
  }, [isOpen, userProfile?.planTier, userProfile?.subscription?.status, step]);

  // Poll order status cleanly while waiting after UTR claim
  useEffect(() => {
    if (!isOpen || step !== 'submitted' || !checkoutData?.order?.id) return undefined;
    const timer = setInterval(async () => {
      try {
        const res = await callCheckoutApi('order-status&orderId=' + encodeURIComponent(checkoutData.order.id));
        if (res?.order?.status === 'approved') {
          setStep('unlocked');
        } else if (res?.order?.status === 'rejected') {
          setError(res.order.rejectionReason || 'Order was rejected. Contact support.');
          setStep('qr');
        }
      } catch {
        // Silent retry
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [isOpen, step, checkoutData?.order?.id]);

  if (!isOpen) return null;

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || plans[0];
  const coupons = pricingConfig?.coupons || [];

  const handleApplyCoupon = () => {
    setCouponError('');
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setAppliedCoupon(null);
      return;
    }
    const found = coupons.find(
      (c) =>
        c.code?.toUpperCase() === code &&
        c.active !== false &&
        (!c.expiresAt || new Date(c.expiresAt).getTime() > Date.now())
    );
    if (!found) {
      setAppliedCoupon(null);
      setCouponError('Invalid or expired promo code.');
      return;
    }
    setAppliedCoupon(found);
  };

  const finalPrice = selectedPlan
    ? applyCouponToPrice(selectedPlan.price, appliedCoupon)
    : 0;

  const handleProceedToPay = async () => {
    if (!selectedPlan) return;
    setError('');
    setLoading(true);
    try {
      const res = await callCheckoutApi('create-order', {
        planId: selectedPlan.id,
        couponCode: appliedCoupon?.code || '',
        planSnapshot: selectedPlan,
      });
      setCheckoutData(res);
      setStep('qr');
    } catch (err) {
      setError(err?.message || 'Unable to generate secure QR checkout.');
    } finally {
      setLoading(false);
    }
  };

  const handleUploadScreenshot = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingShot(true);
    setError('');
    try {
      const url = await uploadDpToCloudinary(file);
      setScreenshotUrl(url);
    } catch {
      setError('Screenshot upload failed; UTR number alone is enough.');
    } finally {
      setUploadingShot(false);
    }
  };

  const handleSubmitUtr = async (e) => {
    e.preventDefault();
    const clean = utr.replace(/\s+/g, '');
    if (!/^\d{12}$/.test(clean)) {
      setError('Enter exact 12-digit UPI UTR / Transaction Reference Number.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await callCheckoutApi('submit-utr', {
        orderId: checkoutData.order.id,
        utr: clean,
        screenshotUrl,
      });
      if (res.graceGranted) {
        setGraceMessage(
          `Pro access temporarily unlocked for ${res.graceMinutes}m while payment finalizes!`
        );
      } else {
        setGraceMessage('');
      }
      setStep('submitted');
    } catch (err) {
      setError(err?.message || 'Could not verify UTR. Please double-check your 12-digit number.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rk-modal-backdrop" role="dialog" aria-modal="true" aria-label="RoomKhata Pro Checkout">
      <div
        className="rk-modal-card p-0 overflow-hidden shadow-lg"
        style={{ maxWidth: 680, width: '100%', maxHeight: '92dvh', overflowY: 'auto' }}
      >
        {/* Top Gradient Header */}
        <div
          className="p-3 p-md-4 text-white position-relative"
          style={{ background: 'linear-gradient(135deg, #4F46E5 0%, #3730A3 60%, #0EA5E9 100%)' }}
        >
          <button
            type="button"
            className="btn btn-sm position-absolute top-0 end-0 m-3 text-white border-0"
            style={{ background: 'rgba(15, 23, 42, 0.28)', borderRadius: 10, width: 34, height: 34 }}
            onClick={onClose}
            aria-label="Close upgrade modal"
          >
            <CloseIcon size={16} />
          </button>

          <div className="d-inline-flex align-items-center gap-1 px-2 py-1 rounded-pill bg-white text-dark fw-bold mb-2" style={{ fontSize: '0.7rem' }}>
            <CrownIcon size={13} />
            <span>ROOMKHATA PRO</span>
          </div>
          <h5 className="fw-bold mb-1 text-white pe-4">
            {pricingConfig?.headline || DEFAULT_PRICING_CONFIG.headline}
          </h5>
          <p className="mb-0 small opacity-90">
            {lockedReason
              ? `Locked Feature: ${lockedReason}`
              : pricingConfig?.subheadline || DEFAULT_PRICING_CONFIG.subheadline}
          </p>
        </div>

        <div className="p-3 p-md-4 d-flex flex-column gap-3">
          {error && <div className="alert alert-danger py-2 small mb-0">{error}</div>}

          {step === 'plans' && (
            <>
              <div className="row g-2 g-md-3">
                {plans.map((p) => {
                  const selected = p.id === selectedPlan?.id;
                  const effective = applyCouponToPrice(p.price, appliedCoupon);
                  const discountPct =
                    p.mrp > effective ? Math.round(((p.mrp - effective) / p.mrp) * 100) : 0;
                  return (
                    <div key={p.id} className="col-12 col-md-4">
                      <button
                        type="button"
                        onClick={() => setSelectedPlanId(p.id)}
                        className="w-100 h-100 text-start p-3 rounded-4 d-flex flex-column justify-content-between gap-2 transition-all"
                        style={{
                          backgroundColor: selected ? 'var(--rk-brand-soft)' : 'var(--rk-card)',
                          border: selected ? '2px solid var(--rk-brand)' : '1px solid var(--rk-border)',
                        }}
                      >
                        <div>
                          <div className="d-flex justify-content-between align-items-center gap-1 mb-1">
                            <span className="fw-bold rk-heading small">{p.name}</span>
                            {p.badge && (
                              <span
                                className="badge rounded-pill"
                                style={{
                                  backgroundColor: selected ? 'var(--rk-brand)' : 'var(--rk-surface-soft)',
                                  color: selected ? '#fff' : 'var(--rk-text-muted)',
                                  fontSize: '0.62rem',
                                }}
                              >
                                {p.badge}
                              </span>
                            )}
                          </div>
                          <div className="d-flex align-items-baseline gap-2 my-1">
                            <span className="fs-4 fw-bold tabular-nums" style={{ color: 'var(--rk-brand)' }}>
                              ₹{formatINR(effective)}
                            </span>
                            {p.mrp > effective && (
                              <small className="rk-muted text-decoration-line-through tabular-nums">
                                ₹{formatINR(p.mrp)}
                              </small>
                            )}
                          </div>
                          {discountPct > 0 && (
                            <span className="rk-badge-paid" style={{ fontSize: '0.62rem' }}>
                              SAVE {discountPct}%
                            </span>
                          )}
                        </div>

                        <ul className="list-unstyled mb-0 d-flex flex-column gap-1 small rk-muted" style={{ fontSize: '0.73rem' }}>
                          {(p.perks || []).map((perk, idx) => (
                            <li key={idx} className="d-flex align-items-start gap-1">
                              <CheckIcon size={13} className="text-success flex-shrink-0 mt-1" />
                              <span>{perk}</span>
                            </li>
                          ))}
                        </ul>
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Coupon Row */}
              <div className="rk-card-subtle p-2 p-md-3">
                <div className="d-flex gap-2 align-items-center">
                  <input
                    type="text"
                    className="form-control form-control-sm text-uppercase fw-semibold"
                    placeholder="Promo / Coupon code (e.g. LAUNCH50)"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-sm rk-btn-hud-outline flex-shrink-0 px-3"
                    onClick={handleApplyCoupon}
                  >
                    Apply
                  </button>
                </div>
                {couponError && <small className="text-danger d-block mt-1">{couponError}</small>}
                {appliedCoupon && (
                  <small className="text-success fw-semibold d-block mt-1">
                    Coupon {appliedCoupon.code} applied! Final Payable: ₹{formatINR(finalPrice)}
                  </small>
                )}
              </div>

              <button
                type="button"
                disabled={loading || !selectedPlan}
                onClick={handleProceedToPay}
                className="btn rk-btn-brand w-100 rk-btn-touch d-flex align-items-center justify-content-center gap-2"
              >
                <QrIcon size={18} />
                <span>
                  {loading
                    ? 'Generating Masked Brand QR...'
                    : `Pay ₹${formatINR(finalPrice)} via Brand UPI (0% Fee)`}
                </span>
              </button>
            </>
          )}

          {step === 'qr' && checkoutData && (
            <div className="d-flex flex-column gap-3">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                <div>
                  <span className="small rk-muted d-block">Selected Plan</span>
                  <strong>{checkoutData.order.planName}</strong>
                </div>
                <div className="text-end">
                  <span className="small rk-muted d-block">Order Code</span>
                  <span className="badge bg-dark text-white tabular-nums px-2 py-1">
                    {checkoutData.order.orderCode}
                  </span>
                </div>
              </div>

              <div className="rk-card-subtle p-3 text-center">
                {checkoutData.qrReady && checkoutData.qrDataUrl ? (
                  <>
                    <div className="small fw-semibold mb-2" style={{ color: 'var(--rk-brand)' }}>
                      Scan QR in GPay / PhonePe / Paytm (Payee: {checkoutData.brandDisplayName})
                    </div>
                    <img
                      src={checkoutData.qrDataUrl}
                      alt="RoomKhata Official Payment QR"
                      className="rounded-3 bg-white p-2 shadow-sm mx-auto d-block"
                      style={{ width: 200, height: 200 }}
                    />
                    <div className="fs-3 fw-bold tabular-nums mt-2" style={{ color: 'var(--rk-mint)' }}>
                      ₹{formatINR(checkoutData.order.amount)}
                    </div>
                    <small className="rk-muted d-block mb-2">
                      Note automatically tagged: <strong>{checkoutData.order.orderCode}</strong>
                    </small>
                    {checkoutData.upiIntentLink && (
                      <a
                        href={checkoutData.upiIntentLink}
                        className="btn btn-sm rk-btn-emerald px-3 d-inline-flex align-items-center gap-2"
                      >
                        <SparklesIcon size={14} />
                        <span>Open Installed UPI App</span>
                      </a>
                    )}
                  </>
                ) : (
                  <div className="py-3">
                    <LockIcon size={28} className="mb-2 rk-muted" />
                    <div className="fw-semibold">Merchant Brand QR Not Configured Yet</div>
                    <small className="rk-muted d-block">
                      Super Admin must configure the Brand Merchant VPA in Sovereign Vault &rarr; Payout Setup before accepting QR payments.
                    </small>
                  </div>
                )}
              </div>

              <form onSubmit={handleSubmitUtr} className="d-flex flex-column gap-2">
                <label className="form-label small fw-bold rk-heading mb-0">
                  Step 2: Enter 12-Digit UTR / UPI Ref Number
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9\s]{12,16}"
                  required
                  className="form-control tabular-nums fw-bold"
                  placeholder="e.g. 432918442019"
                  value={utr}
                  onChange={(e) => setUtr(e.target.value)}
                />

                <div className="d-flex align-items-center justify-content-between gap-2">
                  <label className="btn btn-sm rk-btn-hud-outline d-inline-flex align-items-center gap-1 mb-0 cursor-pointer">
                    <UploadIcon size={14} />
                    <span>
                      {uploadingShot
                        ? 'Uploading...'
                        : screenshotUrl
                        ? 'Screenshot Attached ✓'
                        : 'Attach Payment Proof (Optional)'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="d-none"
                      onChange={handleUploadScreenshot}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn btn-sm btn-link rk-muted text-decoration-none"
                    onClick={() => setStep('plans')}
                  >
                    &larr; Change Plan
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn rk-btn-brand w-100 rk-btn-touch mt-1"
                >
                  {loading ? 'Verifying UTR...' : 'Submit UTR & Activate Pro'}
                </button>
              </form>
            </div>
          )}

          {step === 'submitted' && (
            <div className="text-center py-4 d-flex flex-column align-items-center gap-3">
              <div className="spinner-border" style={{ color: 'var(--rk-brand)' }} role="status" />
              <div>
                <h5 className="fw-bold mb-1">Verifying Direct Bank Settlement...</h5>
                <small className="rk-muted d-block">
                  Order <strong>{checkoutData?.order?.orderCode}</strong> • UTR{' '}
                  <strong className="tabular-nums">{utr}</strong>
                </small>
                {graceMessage ? (
                  <div className="badge bg-success-subtle text-success mt-2 p-2">{graceMessage}</div>
                ) : (
                  <p className="small rk-muted mt-2 mb-0" style={{ maxWidth: 420 }}>
                    As soon as our Bank Auto-Verifier detects the credit (5–10 sec) or Founder approves your UTR, your Pro features unlock automatically!
                  </p>
                )}
              </div>
              <button type="button" className="btn btn-sm rk-btn-hud-outline px-4" onClick={onClose}>
                Continue in Background
              </button>
            </div>
          )}

          {step === 'unlocked' && (
            <div className="text-center py-4 d-flex flex-column align-items-center gap-3">
              <div
                className="rounded-circle d-grid place-items-center text-white"
                style={{ width: 64, height: 64, backgroundColor: 'var(--rk-mint)', display: 'grid', placeItems: 'center' }}
              >
                <VerifiedIcon size={34} />
              </div>
              <div>
                <h4 className="fw-bold mb-1">RoomKhata Pro Unlocked!</h4>
                <p className="small rk-muted mb-0">
                  Your subscription is active and synced across all your devices.
                </p>
              </div>
              <button type="button" className="btn rk-btn-emerald px-4 rk-btn-touch" onClick={onClose}>
                Explore Pro Features
              </button>
            </div>
          )}

          <div className="d-flex align-items-center justify-content-center gap-2 small rk-muted pt-1" style={{ fontSize: '0.72rem' }}>
            <ShieldIcon size={14} className="text-success" />
            <span>100% Direct Verified UPI • Anti-Duplicate UTR Protected</span>
          </div>
        </div>
      </div>
    </div>
  );
}
