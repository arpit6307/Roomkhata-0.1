import { useState } from 'react';
import {
  AlertIcon,
  CheckIcon,
  CloseIcon,
  CreditCardIcon,
  VerifiedIcon,
  ZapIcon,
} from '../Icons.jsx';
import { formatINR } from '../../utils/calculateSplit.js';

export default function GodPaymentsTab({
  orders = [],
  payoutConfig = {},
  onApproveOrder,
  onRejectOrder,
  onSimulateBankWebhook,
}) {
  const [filter, setFilter] = useState('pending_verification');
  const [busyId, setBusyId] = useState('');
  const [sampleSms, setSampleSms] = useState('');
  const [webhookOutput, setWebhookOutput] = useState('');
  const [previewImg, setPreviewImg] = useState('');

  const pendingOrders = orders.filter((o) =>
    ['pending_verification', 'created'].includes(o.status)
  );
  const approvedOrders = orders.filter((o) => o.status === 'approved');
  const rejectedOrders = orders.filter((o) => o.status === 'rejected');

  const visible =
    filter === 'approved'
      ? approvedOrders
      : filter === 'rejected'
      ? rejectedOrders
      : pendingOrders;

  const totalDirectRevenue = approvedOrders.reduce((s, o) => s + Number(o.amount || 0), 0);

  const handleTestWebhook = async (e) => {
    e.preventDefault();
    if (!sampleSms.trim()) return;
    setWebhookOutput('Testing bank auto-matcher...');
    try {
      const res = await onSimulateBankWebhook?.(sampleSms.trim());
      setWebhookOutput(
        res?.matched
          ? `MATCHED & AUTO-UNLOCKED! Order ${res.orderId} -> PRO ACTIVE`
          : res?.note || 'No matching pending order found for SMS amount/code.'
      );
    } catch (err) {
      setWebhookOutput(`Error: ${err?.message || 'Test failed'}`);
    }
  };

  return (
    <div className="d-flex flex-column gap-3">
      {/* Direct Revenue Banner */}
      <div className="rk-god-card p-3 p-md-4 d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
        <div className="rk-god-card-head">
          <span className="rk-god-icon-badge emerald">
            <CreditCardIcon size={18} />
          </span>
          <div className="min-w-0">
            <small className="rk-god-muted text-uppercase fw-semibold d-block" style={{ fontSize: '0.68rem' }}>
              Direct Bank Settlements (0% Fee)
            </small>
            <div className="fs-2 fw-bold tabular-nums lh-sm" style={{ color: '#22C55E' }}>
              ₹{formatINR(totalDirectRevenue)}
            </div>
            <small className="rk-god-muted d-block">
              Payee: <strong>{payoutConfig?.brandName || 'RoomKhata'}</strong> •{' '}
              {payoutConfig?.merchantUpiId ? 'Merchant VPA Active' : 'Setup VPA in Vault tab'}
            </small>
          </div>
        </div>

        <div className="rk-god-segmented" role="tablist" aria-label="Payment Queue Filter">
          <button
            type="button"
            onClick={() => setFilter('pending_verification')}
            className={`rk-god-seg-btn ${filter === 'pending_verification' ? 'active' : ''}`}
          >
            Pending · {pendingOrders.length}
          </button>
          <button
            type="button"
            onClick={() => setFilter('approved')}
            className={`rk-god-seg-btn ${filter === 'approved' ? 'active' : ''}`}
          >
            Approved · {approvedOrders.length}
          </button>
          <button
            type="button"
            onClick={() => setFilter('rejected')}
            className={`rk-god-seg-btn ${filter === 'rejected' ? 'active' : ''}`}
          >
            Rejected · {rejectedOrders.length}
          </button>
        </div>
      </div>

      {/* Orders List */}
      <div className="row g-3">
        {visible.length === 0 ? (
          <div className="col-12">
            <div className="rk-god-card p-4 text-center small rk-god-muted">
              No payment orders in this queue.
            </div>
          </div>
        ) : (
          visible.map((ord) => (
            <div key={ord.id} className="col-12 col-lg-6">
              <div className="rk-god-card p-3 h-100 d-flex flex-column justify-content-between gap-3">
                <div className="d-flex justify-content-between align-items-start gap-2">
                  <div className="min-w-0 flex-grow-1 overflow-hidden">
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <span className="badge bg-dark border border-secondary tabular-nums">
                        {ord.orderCode}
                      </span>
                      <span className="fw-bold text-white text-truncate">{ord.planName}</span>
                    </div>
                    <small className="rk-god-muted d-block text-truncate mt-1">
                      {ord.userEmail || ord.uid}
                    </small>
                  </div>
                  <div className="text-end flex-shrink-0">
                    <div className="fs-5 fw-bold tabular-nums" style={{ color: '#22C55E' }}>
                      ₹{formatINR(ord.amount)}
                    </div>
                    <span
                      className={`badge ${
                        ord.status === 'approved'
                          ? 'bg-success'
                          : ord.status === 'rejected'
                          ? 'bg-danger'
                          : 'bg-warning text-dark'
                      }`}
                      style={{ fontSize: '0.62rem' }}
                    >
                      {ord.status?.toUpperCase()}
                    </span>
                  </div>
                </div>

                <div className="rk-god-sub p-2 px-3 rounded-3 d-flex flex-wrap justify-content-between align-items-center gap-2 small">
                  <div>
                    <span className="rk-god-muted">UTR Ref: </span>
                    <strong className="tabular-nums text-info">
                      {ord.utr || 'Awaiting user UTR'}
                    </strong>
                  </div>
                  {ord.screenshotUrl && (
                    <button
                      type="button"
                      className="btn btn-sm btn-link p-0 text-info text-decoration-none"
                      onClick={() => setPreviewImg(ord.screenshotUrl)}
                    >
                      View Proof
                    </button>
                  )}
                </div>

                {ord.status !== 'approved' && (
                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      disabled={busyId === ord.id}
                      onClick={async () => {
                        setBusyId(ord.id);
                        try {
                          await onApproveOrder?.(ord);
                        } finally {
                          setBusyId('');
                        }
                      }}
                      className="btn btn-sm btn-success flex-fill rk-btn-touch d-flex align-items-center justify-content-center gap-1 fw-bold"
                    >
                      <VerifiedIcon size={15} />
                      <span>Approve &amp; Unlock Pro</span>
                    </button>
                    {ord.status !== 'rejected' && (
                      <button
                        type="button"
                        disabled={busyId === ord.id}
                        onClick={async () => {
                          setBusyId(ord.id);
                          try {
                            await onRejectOrder?.(ord);
                          } finally {
                            setBusyId('');
                          }
                        }}
                        className="btn btn-sm btn-outline-danger rk-btn-touch px-3 d-flex align-items-center justify-content-center gap-1"
                      >
                        <CloseIcon size={15} />
                        <span>Reject</span>
                      </button>
                    )}
                  </div>
                )}

                {ord.status === 'approved' && (
                  <small className="rk-god-muted d-flex align-items-center gap-1" style={{ fontSize: '0.72rem' }}>
                    <CheckIcon size={13} className="text-success" />
                    <span>
                      Verified via {ord.verifiedBy === 'auto_bank_webhook' ? 'Bank Auto-Webhook' : 'Founder 1-Tap'} •{' '}
                      {ord.approvedAt ? new Date(ord.approvedAt).toLocaleString('en-IN') : ''}
                    </span>
                  </small>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Zero-Fee Auto-Verify Bank SMS Simulator */}
      <div className="rk-god-card p-3 p-md-4 d-flex flex-column gap-3">
        <div className="rk-god-card-head">
          <span className="rk-god-icon-badge amber">
            <ZapIcon size={17} />
          </span>
          <div className="min-w-0">
            <h6 className="mb-0 fw-bold text-white">Zero-Fee Bank Credit Auto-Matcher</h6>
            <small className="rk-god-muted d-block mt-1">
              Paste a sample bank credit SMS with amount + UTR or Order Code to test instant HMAC-signed auto-unlock.
            </small>
          </div>
        </div>
        <form onSubmit={handleTestWebhook} className="d-flex flex-column flex-sm-row gap-2">
          <input
            type="text"
            className="form-control form-control-sm bg-dark text-white border-secondary tabular-nums"
            placeholder="e.g. Credited Rs. 499.00 UPI Ref 432918442019 RK-XXXXXX"
            value={sampleSms}
            onChange={(e) => setSampleSms(e.target.value)}
          />
          <button
            type="submit"
            disabled={!sampleSms.trim()}
            className="btn btn-sm btn-warning text-dark fw-bold flex-shrink-0 px-3"
          >
            Simulate Bank Credit
          </button>
        </form>
        {webhookOutput && (
          <div className="mt-2 small text-info fw-semibold d-flex align-items-center gap-1">
            <AlertIcon size={14} />
            <span>{webhookOutput}</span>
          </div>
        )}
      </div>

      {previewImg && (
        <div className="rk-modal-backdrop" onClick={() => setPreviewImg('')}>
          <div className="rk-modal-card p-3" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="fw-bold small d-flex align-items-center gap-1">
                <CreditCardIcon size={15} /> Payment Screenshot
              </span>
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setPreviewImg('')}>
                Close
              </button>
            </div>
            <img src={previewImg} alt="User payment proof" className="w-100 rounded-3" />
          </div>
        </div>
      )}
    </div>
  );
}
