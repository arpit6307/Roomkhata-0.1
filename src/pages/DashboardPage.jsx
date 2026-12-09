import { useMemo, useState } from 'react';
import {
  ArrowRightIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CrownIcon,
  LedgerIcon,
  PdfIcon,
  PlusIcon,
  PoolIcon,
  QrIcon,
  ReceiptIcon,
  ShopIcon,
  TrendIcon,
  WalletIcon,
} from '../components/Icons.jsx';
import ReactorRing from '../components/ReactorRing.jsx';
import SectionInfoButton from '../components/SectionInfoButton.jsx';
import { formatINR, round2 } from '../utils/calculateSplit.js';
import { getAvatarClass, getDateGroupLabel } from '../utils/uiHelpers.js';

export default function DashboardPage({
  cycle,
  summary,
  isAdmin = true,
  onNavigate,
  onCloneNextMonth,
  onTogglePaymentStatus,
  effectiveTier = 'free',
  onRequestUpgrade,
}) {
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pending' | 'paid'
  const [expandedMemberId, setExpandedMemberId] = useState(null);
  const [showAllMembers, setShowAllMembers] = useState(false);

  const totalShopAndPersonal = round2(summary.totalSharedShop + summary.totalPersonal);
  const activeRows = useMemo(() => summary.rows.filter((r) => r.active), [summary.rows]);

  const pendingCount = activeRows.filter((r) => r.status !== 'paid').length;
  const paidCount = activeRows.length - pendingCount;
  const collectedPct =
    summary.exactDatasetTotal > 0
      ? Math.min(100, Math.round((summary.totalPaid / summary.exactDatasetTotal) * 100))
      : 0;

  const sortedFilteredRows = useMemo(() => {
    const base = activeRows.filter((r) => {
      if (statusFilter === 'pending') return r.status !== 'paid';
      if (statusFilter === 'paid') return r.status === 'paid';
      return true;
    });
    return [...base].sort((a, b) => Number(a.status === 'paid') - Number(b.status === 'paid'));
  }, [activeRows, statusFilter]);

  // Stacked proportional allocation bar metrics
  const allocTotal = Math.max(
    1,
    Number(summary.totalRent || 0) +
      Number(summary.totalSharedShop || 0) +
      Number(summary.totalPersonal || 0)
  );
  const rentPct = Math.round(((Number(summary.totalRent) || 0) / allocTotal) * 100);
  const shopPct = Math.round(((Number(summary.totalSharedShop) || 0) / allocTotal) * 100);
  const personalPct = Math.max(0, 100 - rentPct - shopPct);

  const recentExpenses = useMemo(
    () => [...(cycle.expenses || [])].reverse().slice(0, 5),
    [cycle.expenses]
  );

  return (
    <div className="rk-page-enter d-flex flex-column gap-4">
      {/* Page Header Row */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 min-w-0">
        <div className="min-w-0">
          <div className="d-flex align-items-center gap-2 mb-1">
            <span className="rk-hud-title small fw-semibold" style={{ color: 'var(--rk-brand)' }}>
              {cycle.monthLabel || cycle.id}
            </span>
            <span className="rk-tag-chip" style={{ fontSize: '0.68rem', padding: '1px 8px' }}>
              {isAdmin ? 'Admin' : 'Member'}
            </span>
          </div>
          <div className="d-flex align-items-center gap-2 min-w-0">
            <h4 className="mb-0 rk-heading text-truncate">Room Ledger Overview</h4>
            <SectionInfoButton guideKey="dashboard_overview" />
          </div>
        </div>

        <div className="d-flex align-items-center gap-2 flex-shrink-0">
          {effectiveTier === 'free' && onRequestUpgrade && (
            <button
              type="button"
              className="btn btn-sm rk-btn-brand d-inline-flex align-items-center gap-1 px-2 px-sm-3"
              onClick={() => onRequestUpgrade('')}
            >
              <CrownIcon size={14} />
              <span>Upgrade Pro</span>
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              className="btn btn-sm rk-btn-hud-outline d-inline-flex align-items-center gap-1 px-3"
              onClick={onCloneNextMonth}
            >
              <PlusIcon size={14} />
              <span className="d-none d-sm-inline">Clone Month</span>
              <span className="d-sm-none">Clone</span>
            </button>
          )}
        </div>
      </div>

      {/* =================================================================
          ROW 1: ASYMMETRIC BENTO HERO (8 Col Balance Highlight + 4 Col Goal)
         ================================================================= */}
      <div className="rk-bento-grid">
        {/* Left 8 Cols: Headline Balance + Cost Composition Bar + Inline KPI Strip */}
        <div className="rk-col-8">
          <div className="rk-hero-surface p-3 p-md-4 h-100 d-flex flex-column justify-content-between gap-3">
            <div>
              <div className="d-flex justify-content-between align-items-center gap-2 mb-2 min-w-0">
                <span className="rk-hud-title small fw-semibold rk-muted text-truncate">
                  {summary.totalPending > 0 ? 'PENDING COLLECTION' : 'CYCLE COLLECTION'}
                </span>
                <span
                  className={
                    summary.totalPending <= 0 && summary.exactDatasetTotal > 0
                      ? 'rk-badge-paid'
                      : 'rk-badge-pending'
                  }
                >
                  {collectedPct}% Collected
                </span>
              </div>

              <div className="d-flex flex-wrap align-items-baseline gap-2 gap-sm-3 mb-3">
                <div
                  className="fw-bold tabular-nums lh-1"
                  style={{
                    fontSize: 'clamp(1.65rem, 3vw, 2.35rem)',
                    color: summary.totalPending > 0 ? 'var(--rk-text)' : 'var(--rk-mint)',
                  }}
                >
                  {summary.totalPending > 0
                    ? `₹${formatINR(summary.totalPending)}`
                    : 'All Cleared ✓'}
                </div>
                <span className="small rk-muted tabular-nums">
                  of <strong>₹{formatINR(summary.grandTotalPayable)}</strong> total net payable
                </span>
              </div>

              {/* Stacked Proportional Breakdown Bar */}
              <div className="mb-2">
                <div className="rk-alloc-bar" aria-label="Monthly expense breakdown bar">
                  {summary.totalRent > 0 && (
                    <div
                      className="rk-alloc-seg"
                      style={{ width: `${rentPct}%`, backgroundColor: 'var(--rk-brand)' }}
                      title={`Rent: ₹${formatINR(summary.totalRent)} (${rentPct}%)`}
                    />
                  )}
                  {summary.totalSharedShop > 0 && (
                    <div
                      className="rk-alloc-seg"
                      style={{ width: `${shopPct}%`, backgroundColor: 'var(--rk-amber)' }}
                      title={`Shared Shop: ₹${formatINR(summary.totalSharedShop)} (${shopPct}%)`}
                    />
                  )}
                  {summary.totalPersonal > 0 && (
                    <div
                      className="rk-alloc-seg"
                      style={{ width: `${personalPct}%`, backgroundColor: '#EC4899' }}
                      title={`Personal Udhaar: ₹${formatINR(summary.totalPersonal)} (${personalPct}%)`}
                    />
                  )}
                </div>

                <div className="d-flex flex-wrap align-items-center gap-3 mt-2 small rk-muted" style={{ fontSize: '0.75rem' }}>
                  <span className="d-inline-flex align-items-center gap-1">
                    <span className="rounded-circle d-inline-block" style={{ width: 8, height: 8, backgroundColor: 'var(--rk-brand)' }} />
                    <span>Rent ({rentPct}%)</span>
                  </span>
                  <span className="d-inline-flex align-items-center gap-1">
                    <span className="rounded-circle d-inline-block" style={{ width: 8, height: 8, backgroundColor: 'var(--rk-amber)' }} />
                    <span>Shop ({shopPct}%)</span>
                  </span>
                  {summary.totalPersonal > 0 && (
                    <span className="d-inline-flex align-items-center gap-1">
                      <span className="rounded-circle d-inline-block" style={{ width: 8, height: 8, backgroundColor: '#EC4899' }} />
                      <span>Udhaar ({personalPct}%)</span>
                    </span>
                  )}
                  {summary.totalPaidByMembers > 0 && (
                    <span className="d-inline-flex align-items-center gap-1 rk-text-cyan fw-semibold">
                      <span className="rounded-circle d-inline-block" style={{ width: 8, height: 8, backgroundColor: 'var(--rk-mint)' }} />
                      <span>Paid Direct Credit: -₹{formatINR(summary.totalPaidByMembers)}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Clean Hairline Inline 4-Metric Strip (No Box-Inside-Box Clutter) */}
            <div className="rk-inline-kpi-row">
              <div className="rk-inline-kpi-cell">
                <div className="small rk-muted" style={{ fontSize: '0.72rem' }}>Monthly Rent</div>
                <div className="fw-bold fs-5 tabular-nums">₹{formatINR(summary.totalRent)}</div>
                <div className="rk-muted tabular-nums" style={{ fontSize: '0.71rem' }}>
                  ₹{formatINR(summary.baseRentPerHead)} × {summary.splitCount}
                </div>
              </div>

              <div className="rk-inline-kpi-cell">
                <div className="small rk-muted" style={{ fontSize: '0.72rem' }}>Shop &amp; Udhaar</div>
                <div className="fw-bold fs-5 tabular-nums rk-text-gold">₹{formatINR(totalShopAndPersonal)}</div>
                <div className="rk-muted tabular-nums" style={{ fontSize: '0.71rem' }}>
                  Pool ₹{formatINR(summary.totalSharedShop)}
                </div>
              </div>

              <div className="rk-inline-kpi-cell">
                <div className="small rk-muted" style={{ fontSize: '0.72rem' }}>Paid Direct Offset</div>
                <div className="fw-bold fs-5 tabular-nums rk-text-cyan">
                  {summary.totalPaidByMembers > 0 ? `-₹${formatINR(summary.totalPaidByMembers)}` : '₹0.00'}
                </div>
                <div className="rk-muted" style={{ fontSize: '0.71rem' }}>
                  Direct credits
                </div>
              </div>

              <div className="rk-inline-kpi-cell">
                <div className="small rk-muted" style={{ fontSize: '0.72rem' }}>Exit Pool Net</div>
                <div className="fw-bold fs-5 tabular-nums">₹{formatINR(summary.netExitPool)}</div>
                <div className="rk-muted tabular-nums" style={{ fontSize: '0.71rem' }}>
                  Split ₹{formatINR(summary.totalPoolAllocated)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right 4 Cols: Collection Ring + Embedded Quick Actions */}
        <div className="rk-col-4">
          <div className="rk-card p-3 p-md-4 h-100 d-flex flex-column justify-content-between gap-3">
            <div className="d-flex justify-content-between align-items-center">
              <span className="rk-hud-title small fw-semibold rk-muted">COLLECTION PROGRESS</span>
              <span className="rk-tag-chip tabular-nums text-nowrap" style={{ fontSize: '0.72rem' }}>
                {summary.activeCount} Active
              </span>
            </div>

            <div className="d-flex d-lg-block align-items-center justify-content-around gap-3 py-1 text-center">
              <ReactorRing summary={summary} size={136} />
              <div className="d-flex flex-column align-items-start align-items-lg-center gap-1 mt-lg-2">
                <div className="small rk-muted">Collected So Far</div>
                <div className="fw-bold fs-5 tabular-nums rk-text-cyan">
                  ₹{formatINR(summary.totalPaid)}
                </div>
                <small className="rk-muted tabular-nums">
                  {paidCount} settled • {pendingCount} pending
                </small>
              </div>
            </div>

            <div className="d-flex flex-column gap-2">
              <button
                type="button"
                className="btn btn-sm rk-btn-brand w-100 rk-btn-touch d-inline-flex align-items-center justify-content-center gap-2"
                onClick={() => onNavigate('/expenses')}
              >
                <PlusIcon size={16} />
                <span>Log Shared Bill</span>
              </button>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-sm rk-btn-hud-outline flex-fill d-inline-flex align-items-center justify-content-center gap-1"
                  onClick={() => onNavigate('/pdf-studio')}
                >
                  <QrIcon size={15} />
                  <span>Slips &amp; QR</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm rk-btn-hud-outline flex-fill d-inline-flex align-items-center justify-content-center gap-1"
                  onClick={() => onNavigate('/my-expenses')}
                >
                  <WalletIcon size={15} />
                  <span>My Wallet</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MOBILE QUICK NAVIGATION PILL STRIP (< 992px) */}
      <div className="rk-hscroll-pills d-lg-none" aria-label="Quick tools">
        <button
          type="button"
          className="btn btn-sm rk-btn-brand rk-btn-touch d-inline-flex align-items-center gap-1 px-3"
          onClick={() => onNavigate('/expenses')}
        >
          <ShopIcon size={15} />
          <span>+ Shared / Udhaar</span>
        </button>
        <button
          type="button"
          className="btn btn-sm rk-btn-hud-outline rk-btn-touch d-inline-flex align-items-center gap-1 px-3"
          onClick={() => onNavigate('/settlements')}
        >
          <LedgerIcon size={15} />
          <span>Full Ledger</span>
        </button>
        <button
          type="button"
          className="btn btn-sm rk-btn-hud-outline rk-btn-touch d-inline-flex align-items-center gap-1 px-3"
          onClick={() => onNavigate('/pdf-studio')}
        >
          <PdfIcon size={15} />
          <span>UPI QR &amp; PDF</span>
        </button>
        <button
          type="button"
          className="btn btn-sm rk-btn-hud-outline rk-btn-touch d-inline-flex align-items-center gap-1 px-3"
          onClick={() => onNavigate('/exit-pool')}
        >
          <PoolIcon size={15} />
          <span>Exit Pool</span>
        </button>
        <button
          type="button"
          className="btn btn-sm rk-btn-hud-outline rk-btn-touch d-inline-flex align-items-center gap-1 px-3"
          onClick={() => onNavigate('/analytics')}
        >
          <TrendIcon size={15} />
          <span>Trends</span>
        </button>
      </div>

      {/* =================================================================
          ROW 2: 7+5 SPLIT WORKSPACE (Roommate Balances + Live Feed)
         ================================================================= */}
      <div className="rk-bento-grid">
        {/* Left 7 Cols: Interactive Filterable Roommate Statement Rows */}
        <div className="rk-col-7">
          <div className="rk-card p-3 p-md-4 h-100">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div>
                <div className="d-flex align-items-center gap-2">
                  <h6 className="rk-heading mb-0">Roommate Balances</h6>
                  <SectionInfoButton guideKey="dashboard_balances" />
                </div>
                <small className="rk-muted">Tap any member row to inspect exact split receipt</small>
              </div>

              <div className="rk-segmented-pills w-100 w-sm-auto" style={{ minWidth: '240px' }}>
                <button
                  type="button"
                  className={`rk-pill-tab px-2 px-sm-3 ${statusFilter === 'all' ? 'active' : ''}`}
                  style={{ minHeight: 34, fontSize: '0.76rem' }}
                  onClick={() => setStatusFilter('all')}
                >
                  All ({activeRows.length})
                </button>
                <button
                  type="button"
                  className={`rk-pill-tab px-2 px-sm-3 ${statusFilter === 'pending' ? 'active' : ''}`}
                  style={{ minHeight: 34, fontSize: '0.76rem' }}
                  onClick={() => setStatusFilter('pending')}
                >
                  Pending ({pendingCount})
                </button>
                <button
                  type="button"
                  className={`rk-pill-tab px-2 px-sm-3 ${statusFilter === 'paid' ? 'active' : ''}`}
                  style={{ minHeight: 34, fontSize: '0.76rem' }}
                  onClick={() => setStatusFilter('paid')}
                >
                  Paid ({paidCount})
                </button>
              </div>
            </div>

            {sortedFilteredRows.length === 0 ? (
              <div className="rk-card-subtle p-4 text-center">
                <div className="fw-bold mb-1">
                  {activeRows.length === 0 ? 'No roommates added yet' : 'No roommates match this filter'}
                </div>
                <small className="rk-muted d-block mb-3">
                  {activeRows.length === 0
                    ? 'Add roommates and monthly rent in Expenses to start calculating splits.'
                    : 'Try switching back to All to inspect every roommate.'}
                </small>
                {activeRows.length === 0 && (
                  <button
                    type="button"
                    className="btn btn-sm rk-btn-brand px-3 rk-btn-touch"
                    onClick={() => onNavigate('/expenses')}
                  >
                    + Setup Roommates &amp; Rent
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="d-flex flex-column gap-2">
                  {sortedFilteredRows.map((row, idx) => {
                    const isPaid = row.status === 'paid';
                    const isOpen = expandedMemberId === row.id;
                    const hideMobileExtra = idx >= 4 && !showAllMembers;

                    return (
                      <div
                        key={row.id}
                        className={`rk-ledger-row ${isPaid ? 'is-paid' : 'is-pending'} ${isOpen ? 'is-open' : ''} ${
                          hideMobileExtra ? 'd-none d-lg-block' : ''
                        }`}
                      >
                        <div className="d-flex justify-content-between align-items-center gap-2">
                          <div
                            role="button"
                            tabIndex={0}
                            className="d-flex align-items-center gap-2 flex-grow-1 min-w-0 overflow-hidden cursor-pointer"
                            onClick={() => setExpandedMemberId(isOpen ? null : row.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setExpandedMemberId(isOpen ? null : row.id);
                              }
                            }}
                            aria-expanded={isOpen}
                          >
                            <span
                              className={`rk-av-pill ${getAvatarClass(row.name)}`}
                              style={{ width: 32, height: 32, fontSize: '0.78rem' }}
                            >
                              {row.name.charAt(0).toUpperCase()}
                            </span>
                            <div className="min-w-0 flex-grow-1 overflow-hidden">
                              <div className="fw-bold text-truncate">{row.name}</div>
                              <div
                                className="fw-bold tabular-nums lh-1 d-sm-none"
                                style={{
                                  fontSize: '0.84rem',
                                  color: isPaid || row.refundCredit > 0 ? 'var(--rk-mint)' : 'var(--rk-text)',
                                }}
                              >
                                {row.refundCredit > 0
                                  ? `Get ₹${formatINR(row.refundCredit)}`
                                  : `₹${formatINR(row.totalPayable)}`}
                              </div>
                              <div className="rk-muted tabular-nums text-truncate d-none d-sm-block" style={{ fontSize: '0.73rem' }}>
                                Rent ₹{formatINR(row.baseRent)} • Shop ₹{formatINR(row.sharedShop)}
                                {row.paidByCredit > 0 && (
                                  <span className="rk-text-cyan fw-semibold">
                                    {' '}• Paid -₹{formatINR(row.paidByCredit)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="d-flex align-items-center gap-1 gap-sm-2 flex-shrink-0">
                            <div className="text-end d-none d-sm-block">
                              <div
                                className="fw-bold tabular-nums lh-1"
                                style={{
                                  fontSize: '0.96rem',
                                  color: isPaid || row.refundCredit > 0 ? 'var(--rk-mint)' : 'var(--rk-text)',
                                }}
                              >
                                {row.refundCredit > 0
                                  ? `Get ₹${formatINR(row.refundCredit)}`
                                  : `₹${formatINR(row.totalPayable)}`}
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={!isAdmin}
                              onClick={() => isAdmin && onTogglePaymentStatus(row.name)}
                              className={`btn btn-sm px-2 px-sm-3 ${isPaid ? 'rk-badge-paid' : 'rk-badge-pending'}`}
                              title={isAdmin ? 'Click to toggle Paid/Pending' : 'Admin controls payment status'}
                            >
                              {isPaid ? 'PAID' : 'PENDING'}
                            </button>

                            <button
                              type="button"
                              className="btn btn-sm p-1 rk-muted border-0 bg-transparent"
                              onClick={() => setExpandedMemberId(isOpen ? null : row.id)}
                              aria-label={`Inspect ${row.name} breakdown`}
                            >
                              {isOpen ? <ChevronUpIcon size={16} /> : <ChevronDownIcon size={16} />}
                            </button>
                          </div>
                        </div>

                        <div className="rk-muted tabular-nums d-flex flex-wrap align-items-center gap-1 d-sm-none mt-1 ps-4 ms-3" style={{ fontSize: '0.71rem' }}>
                          <span>Rent ₹{formatINR(row.baseRent)} • Shop ₹{formatINR(row.sharedShop)}</span>
                          {row.paidByCredit > 0 && (
                            <span className="rk-text-cyan fw-semibold">
                              • Paid -₹{formatINR(row.paidByCredit)}
                            </span>
                          )}
                        </div>

                        {isOpen && (
                          <div
                            className="mt-2 pt-2 border-top d-flex flex-wrap justify-content-between align-items-center gap-2"
                            style={{ borderColor: 'var(--rk-border)' }}
                          >
                            <div className="d-flex flex-wrap gap-1">
                              <span className="rk-tag-chip tabular-nums" style={{ fontSize: '0.72rem' }}>
                                Base: ₹{formatINR(row.baseRent)}
                              </span>
                              <span className="rk-tag-chip tabular-nums" style={{ fontSize: '0.72rem' }}>
                                Pool Adj: ₹{formatINR(row.poolAdjustment)}
                              </span>
                              <span className="rk-tag-chip tabular-nums" style={{ fontSize: '0.72rem' }}>
                                Shared Shop: ₹{formatINR(row.sharedShop)}
                              </span>
                              {row.personalCredit > 0 && (
                                <span className="rk-tag-chip tabular-nums" style={{ fontSize: '0.72rem' }}>
                                  Udhaar: ₹{formatINR(row.personalCredit)}
                                </span>
                              )}
                              {row.paidByCredit > 0 && (
                                <span className="rk-tag-chip tabular-nums rk-text-cyan" style={{ fontSize: '0.72rem' }}>
                                  Paid Direct: -₹{formatINR(row.paidByCredit)}
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold d-inline-flex align-items-center gap-1"
                              style={{ color: 'var(--rk-brand)', fontSize: '0.78rem' }}
                              onClick={() => onNavigate('/pdf-studio')}
                            >
                              <span>Open Slip &amp; QR</span>
                              <ArrowRightIcon size={13} />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {sortedFilteredRows.length > 4 && (
                  <button
                    type="button"
                    className="rk-show-more-btn d-lg-none mt-2"
                    onClick={() => setShowAllMembers((p) => !p)}
                  >
                    <span>
                      {showAllMembers
                        ? 'Show Fewer Roommates'
                        : `Show All Roommates (${sortedFilteredRows.length - 4} more)`}
                    </span>
                    {showAllMembers ? <ChevronUpIcon size={15} /> : <ChevronDownIcon size={15} />}
                  </button>
                )}
              </>
            )}

            <div className="mt-3 pt-2 border-top d-flex justify-content-between align-items-center" style={{ borderColor: 'var(--rk-border)' }}>
              <small className="rk-muted">Need partial payments or full spreadsheet?</small>
              <button
                type="button"
                className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"
                style={{ color: 'var(--rk-brand)' }}
                onClick={() => onNavigate('/settlements')}
              >
                Open Full Ledger →
              </button>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Recent Room Bills Activity + Exit Pool Summary */}
        <div className="rk-col-5">
          <div className="rk-card p-3 p-md-4 h-100 d-flex flex-column justify-content-between gap-3">
            <div>
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div className="d-flex align-items-center gap-2">
                  <ReceiptIcon size={18} style={{ color: 'var(--rk-brand)' }} />
                  <h6 className="rk-heading mb-0">Recent Room Bills</h6>
                  <SectionInfoButton guideKey="dashboard_recent_bills" />
                </div>
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"
                  style={{ color: 'var(--rk-brand)' }}
                  onClick={() => onNavigate('/expenses')}
                >
                  View all ({(cycle.expenses || []).length}) →
                </button>
              </div>

              {recentExpenses.length === 0 ? (
                <div className="rk-card-subtle p-4 text-center small rk-muted">
                  No shared groceries or personal udhaar entries in this cycle yet.
                </div>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {recentExpenses.map((exp) => {
                    const isShared = exp.type === 'shared_shop';
                    return (
                      <div
                        key={exp.id}
                        className="rk-card-subtle p-2 px-3 d-flex justify-content-between align-items-center gap-2"
                      >
                        <div className="d-flex align-items-center gap-2 min-w-0 flex-grow-1 overflow-hidden">
                          <span
                            className={`rk-av-pill ${
                              isShared ? 'rk-av-2' : getAvatarClass(exp.member)
                            }`}
                            style={{ width: 32, height: 32, fontSize: '0.75rem' }}
                          >
                            {isShared ? <ShopIcon size={14} /> : (exp.member || 'P').charAt(0).toUpperCase()}
                          </span>
                          <div className="min-w-0 flex-grow-1 overflow-hidden">
                            <div className="fw-semibold small text-truncate">{exp.note || 'Expense'}</div>
                            <div className="d-flex flex-wrap align-items-center gap-1 rk-muted" style={{ fontSize: '0.7rem' }}>
                              <span>{getDateGroupLabel(exp.createdAt)}</span>
                              <span>•</span>
                              <span>{isShared ? 'Shared' : exp.member}</span>
                              {isShared && exp.paidBy && (
                                <span className="rk-badge-paid" style={{ fontSize: '0.6rem', padding: '1px 6px' }}>
                                  Paid: {exp.paidBy}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="fw-bold tabular-nums small flex-shrink-0">
                          ₹{formatINR(exp.amount)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Exit Pool Context Strip */}
            <div
              className="rk-card-subtle p-3 d-flex justify-content-between align-items-center gap-2"
              style={{ borderLeft: '3px solid var(--rk-brand)' }}
            >
              <div className="min-w-0 flex-grow-1 overflow-hidden">
                <div className="fw-semibold small d-flex align-items-center gap-1 text-truncate">
                  <PoolIcon size={14} className="flex-shrink-0" style={{ color: 'var(--rk-brand)' }} />
                  <span className="text-truncate">Exit Pool &amp; Loan Balance</span>
                </div>
                <small className="rk-muted tabular-nums text-truncate d-block">
                  {summary.netExitPool > 0
                    ? `Net Pool: ₹${formatINR(summary.netExitPool)} (${cycle.exitPool?.name || 'Member'})`
                    : 'No active mid-month exit pool configured'}
                </small>
              </div>
              <button
                type="button"
                className="btn btn-sm rk-btn-hud-outline flex-shrink-0"
                onClick={() => onNavigate('/exit-pool')}
              >
                Open
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
