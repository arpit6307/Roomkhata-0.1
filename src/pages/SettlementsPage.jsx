import { useMemo, useState } from 'react';
import { ChevronDownIcon, ChevronUpIcon, LedgerIcon } from '../components/Icons.jsx';
import SectionInfoButton from '../components/SectionInfoButton.jsx';
import { formatINR, round2 } from '../utils/calculateSplit.js';
import { getAvatarClass } from '../utils/uiHelpers.js';

export default function SettlementsPage({
  cycle,
  summary,
  isAdmin = true,
  onTogglePaymentStatus,
  onUpdatePartialPaid,
}) {
  const [expandedMember, setExpandedMember] = useState(null);
  const [sortBy, setSortBy] = useState('pending_first'); // 'pending_first' | 'highest_due' | 'alpha'
  const partialPayments = cycle.partialPayments || {};
  const activeRows = summary.rows.filter((r) => r.active);

  const settledCount = activeRows.filter((r) => r.status === 'paid').length;
  const settledPct = activeRows.length > 0 ? Math.round((settledCount / activeRows.length) * 100) : 0;

  const sortedRows = useMemo(() => {
    const computeDue = (r) => {
      const partial = r.status === 'paid' ? r.totalPayable : round2(partialPayments[r.name] || 0);
      return round2(Math.max(0, r.totalPayable - partial));
    };

    return [...summary.rows].sort((a, b) => {
      const activeDiff = Number(b.active) - Number(a.active);
      if (activeDiff !== 0) return activeDiff;

      if (sortBy === 'highest_due') {
        return computeDue(b) - computeDue(a);
      }
      if (sortBy === 'alpha') {
        return a.name.localeCompare(b.name);
      }
      const paidDiff = Number(a.status === 'paid') - Number(b.status === 'paid');
      if (paidDiff !== 0) return paidDiff;
      return computeDue(b) - computeDue(a);
    });
  }, [summary.rows, partialPayments, sortBy]);

  return (
    <div className="rk-page-enter d-flex flex-column gap-4">
      {/* Header Statement Hero */}
      <div className="rk-hero-surface p-3 p-md-4">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
          <div className="rk-section-head">
            <span className="rk-section-icon">
              <LedgerIcon size={18} />
            </span>
            <div className="min-w-0">
              <div className="rk-hud-title small fw-semibold mb-1" style={{ color: 'var(--rk-brand)' }}>
                MONTHLY SETTLEMENTS • {cycle.monthLabel || cycle.id}
              </div>
              <div className="d-flex align-items-center gap-2">
                <h4 className="mb-0 rk-heading">Member Settlement Ledger</h4>
                <SectionInfoButton guideKey="settlements_overview" />
              </div>
            </div>
          </div>

          <span className="rk-badge-paid tabular-nums">
            {settledCount}/{activeRows.length} Settled • {settledPct}%
          </span>
        </div>

        <div className="rk-alloc-bar mb-3" style={{ height: 10 }}>
          <div
            className="rk-alloc-seg"
            style={{ width: `${settledPct}%`, backgroundColor: 'var(--rk-mint)' }}
          />
        </div>

        <div className="d-flex flex-column flex-lg-row justify-content-between align-items-stretch align-items-lg-center gap-3 pt-3 border-top" style={{ borderColor: 'var(--rk-border)' }}>
          <div className="row g-2 g-sm-3 flex-grow-1 min-w-0">
            <div className="col-12 col-sm-4">
              <div className="rk-muted text-nowrap" style={{ fontSize: '0.72rem' }}>Total Net Pool</div>
              <div className="fw-bold fs-5 tabular-nums text-nowrap">₹{formatINR(summary.grandTotalPayable)}</div>
            </div>
            <div className="col-6 col-sm-4">
              <div className="rk-muted text-nowrap" style={{ fontSize: '0.72rem' }}>Collected</div>
              <div className="fw-bold fs-5 tabular-nums rk-text-cyan text-nowrap">₹{formatINR(summary.totalPaid)}</div>
            </div>
            <div className="col-6 col-sm-4">
              <div className="rk-muted text-nowrap" style={{ fontSize: '0.72rem' }}>Pending</div>
              <div className="fw-bold fs-5 tabular-nums rk-text-gold text-nowrap">₹{formatINR(summary.totalPending)}</div>
            </div>
          </div>

          {/* Sort Pill Group */}
          <div className="rk-segmented-pills w-100 w-lg-auto flex-shrink-0">
            {[
              { id: 'pending_first', label: 'Pending First' },
              { id: 'highest_due', label: 'Highest Due' },
              { id: 'alpha', label: 'A–Z' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`rk-pill-tab px-3 text-nowrap flex-shrink-0 ${sortBy === opt.id ? 'active' : ''}`}
                style={{ minHeight: 34, fontSize: '0.74rem' }}
                onClick={() => setSortBy(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Statements Container */}
      <div className="rk-card p-3 p-md-4">
        <div className="d-flex align-items-center justify-content-between gap-2 mb-3">
          <div className="d-flex align-items-center gap-2 min-w-0">
            <h6 className="rk-heading mb-0">Itemized Dues &amp; Partial Payments</h6>
            <SectionInfoButton guideKey="settlements_members" />
          </div>
          {isAdmin && (
            <small className="rk-muted d-none d-sm-inline">Tap Paid / Partial Paid to update</small>
          )}
        </div>
        {summary.rows.length === 0 ? (
          <div className="rk-card-subtle p-4 text-center small rk-muted">
            No roommates in this cycle yet. Add roommates in <strong>Expenses</strong>.
          </div>
        ) : (
          <>
            {/* Desktop Clean Statement Table */}
            <div className="table-responsive d-none d-md-block">
              <table className="table rk-table align-middle mb-0">
                <thead>
                  <tr>
                    <th>Roommate</th>
                    <th className="text-end">Base Rent</th>
                    <th className="text-end">Pool Adj.</th>
                    <th className="text-end">Shared Shop</th>
                    <th className="text-end">Personal</th>
                    {summary.totalPaidByMembers > 0 && <th className="text-end">Paid Direct</th>}
                    <th className="text-end">Total Payable</th>
                    <th className="text-end">Partial Paid (₹)</th>
                    <th className="text-end">Balance Due</th>
                    <th className="text-center">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedRows.map((row) => {
                    const partial = row.status === 'paid' ? row.totalPayable : round2(partialPayments[row.name] || 0);
                    const due = round2(Math.max(0, row.totalPayable - partial));
                    const partialRatio =
                      row.totalPayable > 0 ? Math.min(100, Math.round((partial / row.totalPayable) * 100)) : 100;
                    return (
                      <tr key={row.id} style={{ opacity: row.active ? 1 : 0.5 }}>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <span
                              className={`rk-av-pill ${getAvatarClass(row.name)}`}
                              style={{ width: 32, height: 32, fontSize: '0.78rem' }}
                            >
                              {row.name.charAt(0).toUpperCase()}
                            </span>
                            <div>
                              <div className="fw-semibold">{row.name}</div>
                              {!row.active && <small className="rk-muted">Inactive</small>}
                            </div>
                          </div>
                        </td>
                        <td className="text-end tabular-nums">₹{formatINR(row.baseRent)}</td>
                        <td className="text-end tabular-nums">₹{formatINR(row.poolAdjustment)}</td>
                        <td className="text-end tabular-nums">₹{formatINR(row.sharedShop)}</td>
                        <td className="text-end tabular-nums">₹{formatINR(row.personalCredit)}</td>
                        {summary.totalPaidByMembers > 0 && (
                          <td className="text-end tabular-nums fw-semibold" style={{ color: row.paidByCredit > 0 ? 'var(--rk-mint)' : 'var(--rk-text-muted)' }}>
                            {row.paidByCredit > 0 ? `-₹${formatINR(row.paidByCredit)}` : '—'}
                          </td>
                        )}
                        <td className="text-end tabular-nums fw-bold">
                          {row.refundCredit > 0 ? (
                            <span className="rk-text-cyan">Get ₹{formatINR(row.refundCredit)}</span>
                          ) : (
                            `₹${formatINR(row.totalPayable)}`
                          )}
                        </td>
                        <td className="text-end" style={{ width: '125px' }}>
                          {row.active && (
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.01"
                              min="0"
                              disabled={!isAdmin || row.status === 'paid'}
                              className="form-control form-control-sm text-end tabular-nums"
                              value={partial}
                              onChange={(e) => onUpdatePartialPaid(row.name, Number(e.target.value || 0))}
                            />
                          )}
                        </td>
                        <td className="text-end tabular-nums fw-bold" style={{ color: due > 0 ? 'var(--rk-gold-text)' : 'var(--rk-mint)' }}>
                          <div>₹{formatINR(due)}</div>
                          {partial > 0 && row.status !== 'paid' && row.totalPayable > 0 && (
                            <div className="rk-cat-bar-track mt-1" style={{ height: 4 }}>
                              <div className="rk-cat-bar-fill" style={{ width: `${partialRatio}%`, backgroundColor: 'var(--rk-mint)' }} />
                            </div>
                          )}
                        </td>
                        <td className="text-center">
                          {row.active ? (
                            <button
                              type="button"
                              disabled={!isAdmin}
                              onClick={() => isAdmin && onTogglePaymentStatus(row.name)}
                              className={`btn btn-sm px-3 ${
                                row.status === 'paid' ? 'rk-badge-paid' : 'rk-badge-pending'
                              }`}
                            >
                              {row.status === 'paid' ? 'PAID' : 'PENDING'}
                            </button>
                          ) : (
                            <span className="rk-tag-chip">INACTIVE</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Expandable Statement Cards (< 768px) */}
            <div className="d-md-none d-flex flex-column gap-2">
              {sortedRows.map((row) => {
                const isOpen = expandedMember === row.id;
                const partial = row.status === 'paid' ? row.totalPayable : round2(partialPayments[row.name] || 0);
                const due = round2(Math.max(0, row.totalPayable - partial));
                return (
                  <div
                    key={row.id}
                    className={`rk-ledger-row ${row.status === 'paid' ? 'is-paid' : 'is-pending'} ${isOpen ? 'is-open' : ''}`}
                    style={{ opacity: row.active ? 1 : 0.55 }}
                  >
                    <div className="d-flex justify-content-between align-items-center gap-2">
                      <div
                        role="button"
                        tabIndex={0}
                        className="d-flex align-items-center gap-2 flex-grow-1 min-w-0 overflow-hidden cursor-pointer"
                        onClick={() => setExpandedMember(isOpen ? null : row.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setExpandedMember(isOpen ? null : row.id);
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
                          <div className="fw-bold tabular-nums lh-1" style={{ fontSize: '0.88rem', color: due > 0 ? 'var(--rk-gold-text)' : 'var(--rk-mint)' }}>
                            {row.refundCredit > 0 ? `Get ₹${formatINR(row.refundCredit)}` : `₹${formatINR(due)}`}
                          </div>
                        </div>
                      </div>

                      <div className="d-flex align-items-center gap-1 flex-shrink-0">
                        {row.active && (
                          <button
                            type="button"
                            disabled={!isAdmin}
                            onClick={() => isAdmin && onTogglePaymentStatus(row.name)}
                            className={`btn btn-sm px-2 ${
                              row.status === 'paid' ? 'rk-badge-paid' : 'rk-badge-pending'
                            }`}
                          >
                            {row.status === 'paid' ? 'PAID' : 'PENDING'}
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-sm p-1 rk-muted border-0 bg-transparent"
                          onClick={() => setExpandedMember(isOpen ? null : row.id)}
                          aria-label={`Inspect ${row.name} details`}
                        >
                          {isOpen ? <ChevronUpIcon size={15} /> : <ChevronDownIcon size={15} />}
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="mt-2 pt-2 border-top small" style={{ borderColor: 'var(--rk-border)' }}>
                        <div className="d-flex justify-content-between py-1">
                          <span className="rk-muted">Base Rent</span>
                          <span className="tabular-nums">₹{formatINR(row.baseRent)}</span>
                        </div>
                        <div className="d-flex justify-content-between py-1">
                          <span className="rk-muted">Pool Adjustment</span>
                          <span className="tabular-nums">₹{formatINR(row.poolAdjustment)}</span>
                        </div>
                        <div className="d-flex justify-content-between py-1">
                          <span className="rk-muted">Shared Shop</span>
                          <span className="tabular-nums">₹{formatINR(row.sharedShop)}</span>
                        </div>
                        <div className="d-flex justify-content-between py-1">
                          <span className="rk-muted">Personal Udhaar</span>
                          <span className="tabular-nums">₹{formatINR(row.personalCredit)}</span>
                        </div>
                        {row.paidByCredit > 0 && (
                          <div className="d-flex justify-content-between py-1">
                            <span className="rk-text-cyan fw-semibold">Paid Direct Credit (-)</span>
                            <span className="tabular-nums fw-semibold rk-text-cyan">
                              -₹{formatINR(row.paidByCredit)}
                            </span>
                          </div>
                        )}
                        {row.refundCredit > 0 && (
                          <div className="d-flex justify-content-between py-1">
                            <span className="rk-text-cyan fw-bold">Room Refund Due</span>
                            <span className="tabular-nums fw-bold rk-text-cyan">
                              +₹{formatINR(row.refundCredit)}
                            </span>
                          </div>
                        )}
                        {row.active && row.status !== 'paid' && isAdmin && (
                          <div className="d-flex justify-content-between align-items-center pt-2 mt-1 border-top" style={{ borderColor: 'var(--rk-border)' }}>
                            <span className="rk-muted">Partial Paid (₹)</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.01"
                              min="0"
                              className="form-control form-control-sm text-end tabular-nums"
                              style={{ width: '115px' }}
                              value={partial}
                              onChange={(e) => onUpdatePartialPaid(row.name, Number(e.target.value || 0))}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
