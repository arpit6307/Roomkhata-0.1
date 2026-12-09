import QRCode from 'qrcode';
import {
  firestoreGetDoc,
  firestoreSetDoc,
  isFirebaseAdminConfigured,
  isLocalDevBridgeAllowed,
  readDevVaultStore,
  writeDevVaultStore,
} from './_lib/firebaseAdminRest.js';
import {
  loadPayoutConfig,
  parseRequestJson,
  requireAuthenticatedUser,
} from './_lib/vaultStore.js';

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function generateOrderCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `RK-${suffix}`;
}

export default async function handler(req, res) {
  const action = String(req.query?.action || parseRequestJson(req)?.action || '').trim();

  try {
    const authUser = await requireAuthenticatedUser(req);

    // -------------------------------------------------------------------------
    // Create Branded Merchant Order + Server-Generated Masked QR PNG
    // Notice: Merchant VPA never enters client source bundle; dynamic QR uses
    // Brand Name ("RoomKhata") & unique RK-XXXXXX order remark.
    // -------------------------------------------------------------------------
    if (action === 'create-order') {
      const { planId, couponCode = '' } = parseRequestJson(req);
      let plansConfig = null;
      if (isFirebaseAdminConfigured()) {
        plansConfig = await firestoreGetDoc('system_config/pricing_plans').catch(() => null);
      }

      const planFromServer = (plansConfig?.plans || []).find((p) => p.id === planId && p.active !== false);
      const clientPlan = !isFirebaseAdminConfigured() ? parseRequestJson(req)?.planSnapshot : null;
      const selectedPlan = planFromServer || clientPlan;

      if (!selectedPlan || Number(selectedPlan.price) <= 0) {
        return res.status(400).json({ ok: false, error: 'Selected plan is unavailable or invalid.' });
      }

      let finalAmount = round2(selectedPlan.price);
      let appliedCoupon = null;

      if (couponCode.trim() && Array.isArray(plansConfig?.coupons)) {
        const match = plansConfig.coupons.find(
          (c) =>
            c.code?.toUpperCase() === couponCode.trim().toUpperCase() &&
            c.active !== false &&
            (!c.expiresAt || new Date(c.expiresAt).getTime() > Date.now())
        );
        if (match) {
          appliedCoupon = match.code;
          if (match.type === 'percent') {
            finalAmount = round2(Math.max(1, finalAmount * (1 - Number(match.value || 0) / 100)));
          } else {
            finalAmount = round2(Math.max(1, finalAmount - Number(match.value || 0)));
          }
        }
      }

      const payout = await loadPayoutConfig();
      const orderCode = generateOrderCode();
      const orderId = `ord_${Date.now()}_${orderCode}`;
      const nowIso = new Date().toISOString();

      const orderDoc = {
        id: orderId,
        orderCode,
        uid: authUser.uid,
        userEmail: authUser.email,
        planId: selectedPlan.id,
        planName: selectedPlan.name || 'RoomKhata Pro',
        planTier: selectedPlan.tier || 'pro',
        billingCycle: selectedPlan.billingCycle || 'monthly',
        durationDays: Number(selectedPlan.durationDays || 30),
        originalAmount: round2(selectedPlan.price),
        amount: finalAmount,
        couponCode: appliedCoupon,
        status: 'created',
        utr: '',
        createdAt: nowIso,
        expiresAt: new Date(Date.now() + 20 * 60 * 1000).toISOString(),
      };

      if (isFirebaseAdminConfigured()) {
        await firestoreSetDoc(`payment_orders/${orderId}`, orderDoc, false);
      } else if (isLocalDevBridgeAllowed()) {
        const s = readDevVaultStore();
        s.orders = s.orders || {};
        s.orders[orderId] = orderDoc;
        writeDevVaultStore(s);
      }

      // Generate Branded UPI QR PNG strictly on the server without sending raw personal UPI to JS code
      let qrDataUrl = null;
      let maskedIntentHint = false;
      let upiIntentLink = null;
      if (payout.merchantUpiId) {
        const pa = encodeURIComponent(payout.merchantUpiId);
        const pn = encodeURIComponent(payout.brandName || 'RoomKhata');
        const am = finalAmount.toFixed(2);
        const tn = encodeURIComponent(`RoomKhata ${orderCode}`);
        upiIntentLink = `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
        qrDataUrl = await QRCode.toDataURL(upiIntentLink, {
          width: 260,
          margin: 1,
          color: { dark: '#0F172A', light: '#FFFFFF' },
        });
        maskedIntentHint = true;
      }

      return res.status(200).json({
        ok: true,
        order: orderDoc,
        brandDisplayName: payout.brandName || 'RoomKhata',
        qrReady: maskedIntentHint,
        qrDataUrl,
        upiIntentLink,
        autoGraceMinutes: payout.autoGraceMinutes || 0,
      });
    }

    // -------------------------------------------------------------------------
    // Submit 12-digit UTR & Check Global Duplicate-UTR Fraud Registry
    // -------------------------------------------------------------------------
    if (action === 'submit-utr') {
      const { orderId, utr, screenshotUrl = '' } = parseRequestJson(req);
      const cleanUtr = String(utr || '').replace(/\s+/g, '');
      if (!/^\d{12}$/.test(cleanUtr)) {
        return res.status(400).json({
          ok: false,
          error: 'Please enter a valid 12-digit UPI UTR / Reference number.',
        });
      }

      let order = null;
      let existingUtr = null;
      if (isFirebaseAdminConfigured()) {
        order = await firestoreGetDoc(`payment_orders/${orderId}`);
        existingUtr = await firestoreGetDoc(`utr_registry/${cleanUtr}`);
      } else if (isLocalDevBridgeAllowed()) {
        const s = readDevVaultStore();
        order = s.orders?.[orderId] || null;
        existingUtr = s.utrRegistry?.[cleanUtr] || null;
      }

      if (!order || order.uid !== authUser.uid) {
        return res.status(404).json({ ok: false, error: 'Payment order not found for your account.' });
      }
      if (existingUtr && existingUtr.orderId !== orderId) {
        return res.status(409).json({
          ok: false,
          error: 'This 12-digit UTR has already been used for another transaction.',
        });
      }

      const payout = await loadPayoutConfig();
      const graceMins = Number(payout.autoGraceMinutes || 0);
      const nowIso = new Date().toISOString();
      const updatedOrder = {
        ...order,
        utr: cleanUtr,
        screenshotUrl: String(screenshotUrl || '').slice(0, 500),
        status: 'pending_verification',
        submittedAt: nowIso,
      };

      if (isFirebaseAdminConfigured()) {
        await firestoreSetDoc(
          `utr_registry/${cleanUtr}`,
          { utr: cleanUtr, orderId, uid: authUser.uid, amount: order.amount, status: 'claimed', claimedAt: nowIso },
          false
        );
        await firestoreSetDoc(`payment_orders/${orderId}`, updatedOrder, true);
        if (graceMins > 0) {
          await firestoreSetDoc(
            `users/${authUser.uid}`,
            {
              planTier: order.planTier || 'pro',
              subscription: {
                status: 'grace',
                planId: order.planId,
                planName: `${order.planName} (Verifying)`,
                orderId,
                utr: cleanUtr,
                startedAt: nowIso,
                expiresAt: new Date(Date.now() + graceMins * 60 * 1000).toISOString(),
              },
            },
            true
          );
        }
      } else if (isLocalDevBridgeAllowed()) {
        const s = readDevVaultStore();
        s.orders[orderId] = updatedOrder;
        s.utrRegistry[cleanUtr] = { utr: cleanUtr, orderId, uid: authUser.uid, status: 'claimed', claimedAt: nowIso };
        writeDevVaultStore(s);
      }

      return res.status(200).json({
        ok: true,
        order: updatedOrder,
        graceGranted: graceMins > 0,
        graceMinutes: graceMins,
      });
    }

    if (action === 'order-status') {
      const orderId = String(req.query?.orderId || '').trim();
      let order = null;
      if (isFirebaseAdminConfigured()) {
        order = await firestoreGetDoc(`payment_orders/${orderId}`);
      } else if (isLocalDevBridgeAllowed()) {
        order = readDevVaultStore().orders?.[orderId] || null;
      }
      if (!order || order.uid !== authUser.uid) {
        return res.status(404).json({ ok: false, error: 'Order not found.' });
      }
      return res.status(200).json({ ok: true, order });
    }

    return res.status(400).json({ ok: false, error: 'Unsupported checkout action.' });
  } catch (err) {
    return res.status(400).json({ ok: false, error: err?.message || 'Checkout failed.' });
  }
}
