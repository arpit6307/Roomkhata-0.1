import { useEffect, useState } from 'react';
import {
  AlertIcon,
  CheckIcon,
  CrownIcon,
  PlusIcon,
  SlidersIcon,
  TrashIcon,
} from '../Icons.jsx';
import { FEATURE_CATALOG, DEFAULT_FEATURE_CONFIG, DEFAULT_PRICING_CONFIG } from '../../utils/featureGate.js';

export default function GodFeaturesAndPricingTab({
  featuresConfig = DEFAULT_FEATURE_CONFIG,
  pricingConfig = DEFAULT_PRICING_CONFIG,
  onSaveFeatures,
  onSavePricing,
  onArchivePricingItem,
}) {
  const [draftFeatures, setDraftFeatures] = useState(featuresConfig);
  const [draftPricing, setDraftPricing] = useState(pricingConfig);
  const [savingFlags, setSavingFlags] = useState(false);
  const [savingPrice, setSavingPrice] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    setDraftFeatures(featuresConfig);
  }, [featuresConfig]);

  useEffect(() => {
    setDraftPricing(pricingConfig);
  }, [pricingConfig]);

  const showSaved = (label) => {
    setSavedMsg(label);
    setTimeout(() => setSavedMsg(''), 2500);
  };

  const toggleTierFeature = (tier, key, val) => {
    setDraftFeatures((prev) => ({
      ...prev,
      tiers: {
        ...prev.tiers,
        [tier]: {
          ...(prev.tiers?.[tier] || {}),
          [key]: val,
        },
      },
    }));
  };

  const toggleGlobalDisable = (key) => {
    setDraftFeatures((prev) => ({
      ...prev,
      globalDisabled: {
        ...(prev.globalDisabled || {}),
        [key]: !prev.globalDisabled?.[key],
      },
    }));
  };

  const handleSaveFeatureMatrix = async () => {
    setSavingFlags(true);
    try {
      await onSaveFeatures?.(draftFeatures);
      showSaved('Feature Flag Matrix pushed live to all accounts!');
    } finally {
      setSavingFlags(false);
    }
  };

  const updatePlanField = (planId, field, value) => {
    setDraftPricing((prev) => ({
      ...prev,
      plans: (prev.plans || []).map((p) => (p.id === planId ? { ...p, [field]: value } : p)),
    }));
  };

  const handleAddPlan = () => {
    const newId = `pro_custom_${Date.now().toString().slice(-4)}`;
    setDraftPricing((prev) => ({
      ...prev,
      plans: [
        ...(prev.plans || []),
        {
          id: newId,
          name: 'Quarter Pack',
          badge: 'Value',
          tier: 'pro',
          billingCycle: 'quarterly',
          durationDays: 90,
          mrp: 299,
          price: 129,
          active: true,
          perks: ['All Pro features unlocked', 'Instant UTR activation'],
        },
      ],
    }));
  };

  const handleAddCoupon = () => {
    setDraftPricing((prev) => ({
      ...prev,
      coupons: [
        ...(prev.coupons || []),
        {
          code: `RK${Math.floor(10 + Math.random() * 89)}`,
          type: 'percent',
          value: 25,
          active: true,
          expiresAt: '',
          note: 'Promo discount',
        },
      ],
    }));
  };

  const handleSavePricingPlans = async () => {
    setSavingPrice(true);
    try {
      await onSavePricing?.(draftPricing);
      showSaved('Subscription Prices & Coupons updated globally!');
    } finally {
      setSavingPrice(false);
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      {savedMsg && (
        <div className="alert alert-success py-2 small d-flex align-items-center gap-2 mb-0">
          <CheckIcon size={16} />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* =========================================================
          1. FEATURE FLAG & ROOM HEAD ENTITLEMENT MATRIX
          ========================================================= */}
      <div className="rk-god-card p-3 p-md-4 d-flex flex-column gap-3">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-start gap-3">
          <div className="rk-god-card-head">
            <span className="rk-god-icon-badge sky">
              <SlidersIcon size={18} />
            </span>
            <div className="min-w-0">
              <h5 className="mb-0 fw-bold text-white">Feature Flags &amp; Room Head Matrix</h5>
              <small className="rk-god-muted d-block mt-1">
                Control Free, Pro, and Global Kill-Switch tiers. Override individual users anytime in Accounts.
              </small>
            </div>
          </div>
          <button
            type="button"
            disabled={savingFlags}
            onClick={handleSaveFeatureMatrix}
            className="btn btn-sm btn-success rk-btn-touch fw-bold px-3 d-inline-flex align-items-center justify-content-center gap-1 flex-shrink-0"
          >
            <CheckIcon size={15} />
            <span>{savingFlags ? 'Publishing...' : 'Push Flags Live'}</span>
          </button>
        </div>

        {/* Maintenance Switch */}
        <div className="rk-god-sub p-3 rounded-3 d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
          <div className="min-w-0 flex-grow-1">
            <div className="rk-god-card-head align-items-center">
              <span className="rk-god-icon-badge amber" style={{ width: 28, height: 28, borderRadius: 8 }}>
                <AlertIcon size={14} />
              </span>
              <span className="fw-bold small text-warning">Global Maintenance Banner</span>
            </div>
            <input
              type="text"
              className="form-control form-control-sm bg-dark text-white border-secondary mt-2"
              value={draftFeatures.maintenanceMessage || ''}
              onChange={(e) =>
                setDraftFeatures((prev) => ({ ...prev, maintenanceMessage: e.target.value }))
              }
              placeholder="Maintenance notice displayed to regular users..."
            />
          </div>
          <button
            type="button"
            onClick={() =>
              setDraftFeatures((prev) => ({ ...prev, maintenanceMode: !prev.maintenanceMode }))
            }
            className={`btn btn-sm rk-btn-touch fw-bold px-3 flex-shrink-0 ${
              draftFeatures.maintenanceMode ? 'btn-danger' : 'btn-outline-secondary text-light'
            }`}
          >
            {draftFeatures.maintenanceMode ? 'MAINTENANCE ON' : 'Maintenance OFF'}
          </button>
        </div>

        {/* Feature Rows */}
        <div className="d-flex flex-column gap-2">
          {FEATURE_CATALOG.map((feat) => {
            const isGlobalOff = Boolean(draftFeatures.globalDisabled?.[feat.key]);
            const freeVal = draftFeatures.tiers?.free?.[feat.key];
            const proVal = draftFeatures.tiers?.pro?.[feat.key];

            return (
              <div
                key={feat.key}
                className="rk-god-sub p-3 rounded-3 d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3"
              >
                <div className="min-w-0 flex-grow-1">
                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    <span className="fw-bold text-white" style={{ fontSize: '0.9rem' }}>
                      {feat.label}
                    </span>
                    <span className="badge bg-dark border border-secondary rk-god-muted" style={{ fontSize: '0.62rem' }}>
                      {feat.category}
                    </span>
                  </div>
                  <small className="rk-god-muted d-block mt-1" style={{ fontSize: '0.75rem' }}>
                    {feat.description}
                  </small>
                </div>

                <div className="flex-shrink-0 w-100 w-md-auto" style={{ maxWidth: '100%' }}>
                  {feat.type === 'limit' ? (
                    <div className="rk-god-flag-controls align-items-center">
                      <div className="d-flex align-items-center gap-1 small">
                        <span className="rk-god-muted">Free:</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="1"
                          max="999"
                          className="form-control form-control-sm bg-dark text-white border-secondary tabular-nums flex-grow-1"
                          style={{ minWidth: 56 }}
                          value={Number(freeVal || 5)}
                          onChange={(e) => toggleTierFeature('free', feat.key, Number(e.target.value || 1))}
                        />
                      </div>
                      <div className="d-flex align-items-center gap-1 small">
                        <span className="text-primary fw-semibold">Pro:</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="1"
                          max="999"
                          className="form-control form-control-sm bg-dark text-white border-secondary tabular-nums flex-grow-1"
                          style={{ minWidth: 56 }}
                          value={Number(proVal || 99)}
                          onChange={(e) => toggleTierFeature('pro', feat.key, Number(e.target.value || 1))}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleGlobalDisable(feat.key)}
                        className={`btn btn-sm text-nowrap ${
                          isGlobalOff ? 'btn-danger fw-bold' : 'btn-outline-secondary text-light'
                        }`}
                        style={{ fontSize: '0.72rem' }}
                      >
                        {isGlobalOff ? 'KILLED' : 'Kill Switch'}
                      </button>
                    </div>
                  ) : (
                    <div className="rk-god-flag-controls">
                      <button
                        type="button"
                        onClick={() => toggleTierFeature('free', feat.key, !freeVal)}
                        className={`btn btn-sm text-nowrap ${
                          freeVal ? 'btn-success' : 'btn-outline-secondary text-light'
                        }`}
                        style={{ fontSize: '0.72rem' }}
                      >
                        Free: {freeVal ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleTierFeature('pro', feat.key, !proVal)}
                        className={`btn btn-sm text-nowrap ${
                          proVal ? 'btn-primary' : 'btn-outline-secondary text-light'
                        }`}
                        style={{ fontSize: '0.72rem' }}
                      >
                        Pro: {proVal ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleGlobalDisable(feat.key)}
                        className={`btn btn-sm text-nowrap ${
                          isGlobalOff ? 'btn-danger fw-bold' : 'btn-outline-secondary text-light'
                        }`}
                        style={{ fontSize: '0.72rem' }}
                      >
                        {isGlobalOff ? 'KILLED' : 'Kill'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* =========================================================
          2. SUBSCRIPTION PRICING & COUPON STUDIO
          ========================================================= */}
      <div className="rk-god-card p-3 p-md-4 d-flex flex-column gap-3">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
          <div className="rk-god-card-head">
            <span className="rk-god-icon-badge amber">
              <CrownIcon size={18} />
            </span>
            <div className="min-w-0">
              <h5 className="mb-0 fw-bold text-white">Premium Pricing &amp; Promo Coupons</h5>
              <small className="rk-god-muted d-block mt-1">
                Set INR prices, MRPs, and promo codes shown live in Paywall Checkout.
              </small>
            </div>
          </div>
          <div className="d-flex gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={handleAddPlan}
              className="btn btn-sm btn-outline-light d-inline-flex align-items-center justify-content-center gap-1 flex-fill flex-md-grow-0"
            >
              <PlusIcon size={14} /> Add Plan
            </button>
            <button
              type="button"
              disabled={savingPrice}
              onClick={handleSavePricingPlans}
              className="btn btn-sm btn-success fw-bold px-3 d-inline-flex align-items-center justify-content-center gap-1 flex-fill flex-md-grow-0"
            >
              <CheckIcon size={15} />
              <span>{savingPrice ? 'Saving...' : 'Save Prices Live'}</span>
            </button>
          </div>
        </div>

        <div className="row g-2">
          <div className="col-12 col-md-6">
            <label className="form-label small rk-god-muted mb-1">Paywall Headline</label>
            <input
              type="text"
              className="form-control form-control-sm bg-dark text-white border-secondary"
              value={draftPricing.headline || ''}
              onChange={(e) => setDraftPricing((p) => ({ ...p, headline: e.target.value }))}
            />
          </div>
          <div className="col-12 col-md-6">
            <label className="form-label small rk-god-muted mb-1">Paywall Subheadline</label>
            <input
              type="text"
              className="form-control form-control-sm bg-dark text-white border-secondary"
              value={draftPricing.subheadline || ''}
              onChange={(e) => setDraftPricing((p) => ({ ...p, subheadline: e.target.value }))}
            />
          </div>
        </div>

        <div className="row g-3">
          {(draftPricing.plans || []).map((plan) => (
            <div key={plan.id} className="col-12 col-lg-4">
              <div className="rk-god-sub p-3 rounded-3 h-100 d-flex flex-column gap-2">
                <div className="d-flex justify-content-between align-items-center gap-2">
                  <input
                    type="text"
                    className="form-control form-control-sm bg-dark text-white border-secondary fw-bold"
                    value={plan.name}
                    onChange={(e) => updatePlanField(plan.id, 'name', e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => updatePlanField(plan.id, 'active', !(plan.active !== false))}
                    className={`btn btn-sm flex-shrink-0 ${
                      plan.active !== false ? 'btn-success' : 'btn-outline-secondary text-light'
                    }`}
                    style={{ fontSize: '0.7rem' }}
                  >
                    {plan.active !== false ? 'Visible' : 'Hidden'}
                  </button>
                </div>

                <div className="row g-2">
                  <div className="col-6">
                    <label className="small rk-god-muted" style={{ fontSize: '0.68rem' }}>Offer Price (₹)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      className="form-control form-control-sm bg-dark text-white border-secondary tabular-nums fw-bold"
                      value={plan.price}
                      onChange={(e) => updatePlanField(plan.id, 'price', Number(e.target.value || 0))}
                    />
                  </div>
                  <div className="col-6">
                    <label className="small rk-god-muted" style={{ fontSize: '0.68rem' }}>Original MRP (₹)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      className="form-control form-control-sm bg-dark text-white border-secondary tabular-nums"
                      value={plan.mrp}
                      onChange={(e) => updatePlanField(plan.id, 'mrp', Number(e.target.value || 0))}
                    />
                  </div>
                  <div className="col-6">
                    <label className="small rk-god-muted" style={{ fontSize: '0.68rem' }}>Badge</label>
                    <input
                      type="text"
                      className="form-control form-control-sm bg-dark text-white border-secondary"
                      value={plan.badge || ''}
                      onChange={(e) => updatePlanField(plan.id, 'badge', e.target.value)}
                    />
                  </div>
                  <div className="col-6">
                    <label className="small rk-god-muted" style={{ fontSize: '0.68rem' }}>Days Valid</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      className="form-control form-control-sm bg-dark text-white border-secondary tabular-nums"
                      value={plan.durationDays}
                      onChange={(e) => updatePlanField(plan.id, 'durationDays', Number(e.target.value || 30))}
                    />
                  </div>
                </div>

                <div className="d-flex justify-content-end mt-auto pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onArchivePricingItem?.('pricing_plan', plan);
                      setDraftPricing((p) => ({
                        ...p,
                        plans: (p.plans || []).filter((item) => item.id !== plan.id),
                      }));
                    }}
                    className="btn btn-sm btn-outline-danger py-0 px-2 d-inline-flex align-items-center gap-1"
                    style={{ fontSize: '0.7rem' }}
                  >
                    <TrashIcon size={12} /> Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Coupons List */}
        <div className="pt-2 border-top border-secondary border-opacity-25">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="fw-bold small">Discount Coupons</span>
            <button type="button" onClick={handleAddCoupon} className="btn btn-sm btn-outline-info py-0 px-2">
              + Add Coupon
            </button>
          </div>
          <div className="d-flex flex-column gap-2">
            {(draftPricing.coupons || []).map((c, idx) => (
              <div key={idx} className="rk-god-sub p-2 rounded-3 row g-2 align-items-center mx-0">
                <div className="col-12 col-sm-3">
                  <input
                    type="text"
                    className="form-control form-control-sm bg-dark text-white border-secondary text-uppercase fw-bold"
                    value={c.code}
                    onChange={(e) => {
                      const next = [...draftPricing.coupons];
                      next[idx] = { ...next[idx], code: e.target.value.toUpperCase() };
                      setDraftPricing((p) => ({ ...p, coupons: next }));
                    }}
                  />
                </div>
                <div className="col-6 col-sm-3">
                  <select
                    className="form-select form-select-sm bg-dark text-white border-secondary"
                    value={c.type}
                    onChange={(e) => {
                      const next = [...draftPricing.coupons];
                      next[idx] = { ...next[idx], type: e.target.value };
                      setDraftPricing((p) => ({ ...p, coupons: next }));
                    }}
                  >
                    <option value="percent">% Off</option>
                    <option value="flat">Flat ₹ Off</option>
                  </select>
                </div>
                <div className="col-6 col-sm-2">
                  <input
                    type="number"
                    inputMode="numeric"
                    className="form-control form-control-sm bg-dark text-white border-secondary tabular-nums"
                    value={c.value}
                    onChange={(e) => {
                      const next = [...draftPricing.coupons];
                      next[idx] = { ...next[idx], value: Number(e.target.value || 0) };
                      setDraftPricing((p) => ({ ...p, coupons: next }));
                    }}
                  />
                </div>
                <div className="col-12 col-sm-4 d-flex justify-content-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...draftPricing.coupons];
                      next[idx] = { ...next[idx], active: !(next[idx].active !== false) };
                      setDraftPricing((p) => ({ ...p, coupons: next }));
                    }}
                    className={`btn btn-sm ${c.active !== false ? 'btn-success' : 'btn-outline-secondary'}`}
                    style={{ fontSize: '0.7rem' }}
                  >
                    {c.active !== false ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onArchivePricingItem?.('pricing_coupon', c);
                      setDraftPricing((p) => ({
                        ...p,
                        coupons: p.coupons.filter((_, i) => i !== idx),
                      }));
                    }}
                    className="btn btn-sm btn-outline-danger"
                  >
                    <TrashIcon size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
