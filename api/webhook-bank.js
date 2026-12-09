import {
  firestoreListCollection,
  isFirebaseAdminConfigured,
  isLocalDevBridgeAllowed,
  readDevVaultStore,
} from './_lib/firebaseAdminRest.js';
import { parseBankCreditAlert, verifyBankWebhookSignature } from './_lib/vaultSecurity.js';
import { loadPayoutConfig, parseRequestJson } from './_lib/vaultStore.js';
import { approveOrderInBackend, writePrivateAudit } from './vault.js';

/**
 * Zero-Fee Direct Bank / Merchant Auto-Verification Webhook
 * Accepts HMAC-SHA256 signed SMS / Email credit alerts from Founder's bank parser / MacroDroid.
 * Automatically unlocks the matching user's Premium plan in seconds with 0% gateway fees!
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const payout = await loadPayoutConfig();
    if (!payout.webhookSecret) {
      return res.status(400).json({ ok: false, error: 'Bank webhook secret not configured yet.' });
    }

    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
    const sig = req.headers?.['x-roomkhata-signature'] || req.headers?.['X-Roomkhata-Signature'] || '';

    if (!verifyBankWebhookSignature(rawBody, sig, payout.webhookSecret)) {
      await writePrivateAudit({ action: 'WEBHOOK_INVALID_SIGNATURE' }).catch(() => {});
      return res.status(401).json({ ok: false, error: 'Invalid webhook HMAC signature.' });
    }

    const body = parseRequestJson(req);
    const parsedFromText = body.rawText ? parseBankCreditAlert(body.rawText) : {};
    const amount = Number(body.amount || parsedFromText.amount || 0);
    const utr = String(body.utr || parsedFromText.utr || '').trim();
    const orderCode = String(body.orderCode || parsedFromText.orderCode || '').toUpperCase().trim();

    if (!amount || (!utr && !orderCode)) {
      return res.status(400).json({
        ok: false,
        error: 'Webhook alert missing amount and UTR / Order Code.',
      });
    }

    let orders = [];
    if (isFirebaseAdminConfigured()) {
      orders = await firestoreListCollection('payment_orders', 250);
    } else if (isLocalDevBridgeAllowed()) {
      orders = Object.values(readDevVaultStore().orders || {});
    }

    const matchedOrder = orders.find((o) => {
      if (o.status === 'approved' || o.status === 'rejected') return false;
      const amtMatches = Math.abs(Number(o.amount || 0) - amount) <= 0.5;
      if (!amtMatches) return false;
      if (orderCode && o.orderCode === orderCode) return true;
      if (utr && o.utr === utr) return true;
      return false;
    });

    if (!matchedOrder) {
      await writePrivateAudit({
        action: 'WEBHOOK_UNMATCHED_CREDIT',
        amount,
        utr,
        orderCode,
      });
      return res.status(200).json({
        ok: true,
        matched: false,
        note: 'Bank credit logged cleanly; waiting for user UTR claim match.',
      });
    }

    const approved = await approveOrderInBackend({
      orderId: matchedOrder.id,
      adminUid: 'auto_bank_webhook',
      verifiedBy: 'auto_bank_webhook',
      bankUtr: utr || matchedOrder.utr,
    });

    await writePrivateAudit({
      action: 'AUTO_VERIFIED_INSTANT_UNLOCK',
      orderId: approved.id,
      uid: approved.uid,
      amount: approved.amount,
      utr: approved.utr,
    });

    return res.status(200).json({
      ok: true,
      matched: true,
      orderId: approved.id,
      uid: approved.uid,
      planTier: approved.planTier,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Webhook error.' });
  }
}
