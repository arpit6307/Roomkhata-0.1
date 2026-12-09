import { useState } from 'react';
import FeatureLockedCard from '../components/FeatureLockedCard.jsx';
import { PoolIcon } from '../components/Icons.jsx';
import SectionInfoButton from '../components/SectionInfoButton.jsx';
import { formatINR, round2 } from '../utils/calculateSplit.js';
import { getAvatarClass } from '../utils/uiHelpers.js';

const SEG_COLORS = ['#4F46E5', '#059669', '#D97706', '#0284C7', '#E11D48', '#7C3AED'];

export default function ExitPoolPage({
  cycle,
  isAdmin = true,
  onUpdateExitPool,
  isFeatureUnlocked = true,
  onRequestUpgrade,
}) {
  const activeMembers = (cycle.members || []).filter((m) => m.active !== false);
  const [poolName, setPoolName] = useState(cycle.exitPool?.name || '');
  const [poolGiven, setPoolGiven] = useState(cycle.exitPool?.given ?? 0);
  const [poolLoan, setPoolLoan] = useState(cycle.exitPool?.loan ?? 0);
  const [allocations, setAllocations] = useState(cycle.exitPool?.allocations || {});

  const netPool = round2(Number(poolGiven || 0) - Number(poolLoan || 0));
  const totalAllocated = round2(
    activeMembers.reduce((sum, m) => sum + Number(allocations[m.name] || 0), 0)
  );
  const unallocated = round2(netPool - totalAllocated);

  const handleAllocationChange = (memberName, rawVal) => {
    const val = rawVal === '' ? 0 : round2(rawVal);
    const updated = { ...allocations, [memberName]: val };
    const others = activeMembers.filter((m) => m.name !== memberName);
    if (others.length === 1) {
      updated[others[0].name] = round2(Math.max(0, netPool - val));
    }
    setAllocations(updated);
  };

  const handleAutoBalance = (targetName) => {
    const otherSum = activeMembers
      .filter((m) => m.name !== targetName)
      .reduce((sum, m) => sum + Number(allocations[m.name] || 0), 0);
    setAllocations({ ...allocations, [targetName]: round2(Math.max(0, netPool - otherSum)) });
  };

  const handleSplitEqually = () => {
    if (activeMembers.length === 0) return;
    const perHead = round2(Math.max(0, netPool) / activeMembers.length);
    const next = {};
    let running = 0;
    activeMembers.forEach((m, i) => {
      if (i === activeMembers.length - 1) {
        next[m.name] = round2(Math.max(0, netPool - running));
      } else {
        next[m.name] = perHead;
        running = round2(running + perHead);
      }
    });
    setAllocations(next);
  };

  const handleSave = (e) => {
    e.preventDefault();
    onUpdateExitPool({
      name: poolName.trim(),
      given: round2(poolGiven),
      loan: round2(poolLoan),
      allocations,
    });
  };

  if (!isFeatureUnlocked) {
    return (
      <FeatureLockedCard
        title="Exit Pool & Deposit Equity Splitter"
        description="Distribute security deposits and exited roommate loan deductions across active roommates with RoomKhata Pro."
        featureLabel="Exit Pool & Deposit Splitter"
        onRequestUpgrade={onRequestUpgrade}
      />
    );
  }

  return (
    <div className="rk-page-enter d-flex flex-column gap-4">
      <div>
        <div className="rk-hud-title small fw-semibold mb-1" style={{ color: 'var(--rk-brand)' }}>
          MID-MONTH EXIT SETTLEMENT
        </div>
        <div className="d-flex align-items-center gap-2">
          <h4 className="mb-0 rk-heading">Exit Pool &amp; Loan Splitter</h4>
          <SectionInfoButton guideKey="exit_pool_splitter" />
        </div>
        <small className="rk-muted">
          Distribute exited member deposits and old loan deductions across remaining roommates
        </small>
      </div>

      <form onSubmit={handleSave} className="d-flex flex-column gap-4">
        <fieldset disabled={!isAdmin} className="d-flex flex-column gap-4 border-0 p-0 m-0">
          {/* Equation Top Hero Card */}
          <div className="rk-hero-surface p-3 p-md-4">
            <div className="row g-3 align-items-end">
              <div className="col-12 col-md-3">
                <label className="form-label small fw-semibold rk-muted mb-1">Exited Roommate Name</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g., Karan / Rohit"
                  value={poolName}
                  onChange={(e) => setPoolName(e.target.value)}
                />
              </div>
              <div className="col-6 col-md-3">
                <label className="form-label small fw-semibold rk-muted mb-1 text-nowrap">Deposit (₹)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  className="form-control tabular-nums"
                  value={poolGiven}
                  onChange={(e) => setPoolGiven(e.target.value)}
                />
              </div>
              <div className="col-6 col-md-3">
                <label className="form-label small fw-semibold rk-muted mb-1 text-nowrap">Old Loan (₹)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  className="form-control tabular-nums text-danger"
                  value={poolLoan}
                  onChange={(e) => setPoolLoan(e.target.value)}
                />
              </div>
              <div className="col-12 col-md-3">
                <div className="rk-card-subtle p-2 px-3 d-flex d-md-block justify-content-between align-items-center text-md-center">
                  <div className="rk-hud-title small rk-muted text-uppercase" style={{ fontSize: '0.68rem' }}>
                    Net Exit Pool
                  </div>
                  <div className="fs-4 fw-bold tabular-nums rk-text-cyan">
                    ₹{formatINR(netPool)}
                  </div>
                </div>
              </div>
            </div>

            {/* Live Multi-Segment Allocation Stack Bar */}
            {activeMembers.length > 0 && netPool > 0 && (
              <div className="mt-4 pt-3 border-top" style={{ borderColor: 'var(--rk-border)' }}>
                <div className="d-flex justify-content-between align-items-center mb-2 small">
                  <span className="rk-muted fw-semibold">Live Allocation Mix</span>
                  <span className="tabular-nums rk-muted">
                    Allocated: ₹{formatINR(totalAllocated)} / ₹{formatINR(netPool)}
                  </span>
                </div>
                <div className="rk-alloc-bar" style={{ height: 12 }}>
                  {activeMembers.map((m, idx) => {
                    const val = Number(allocations[m.name] || 0);
                    const w = Math.max(0, Math.min(100, (val / netPool) * 100));
                    if (w <= 0) return null;
                    return (
                      <div
                        key={m.name}
                        className="rk-alloc-seg"
                        style={{
                          width: `${w}%`,
                          backgroundColor: SEG_COLORS[idx % SEG_COLORS.length],
                        }}
                        title={`${m.name}: ₹${formatINR(val)}`}
                      />
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Allocation Rows Card */}
          <div className="rk-card p-3 p-md-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div className="d-flex align-items-center gap-2 fw-bold">
                <PoolIcon size={18} style={{ color: 'var(--rk-brand)' }} />
                <span>Roommate Share Allocation</span>
              </div>

              <div className="d-flex flex-wrap align-items-center gap-2">
                {isAdmin && activeMembers.length > 0 && netPool > 0 && (
                  <button
                    type="button"
                    className="btn btn-sm rk-btn-hud-outline"
                    onClick={handleSplitEqually}
                  >
                    Split Equally (÷{activeMembers.length})
                  </button>
                )}
                <span
                  className={`tabular-nums ${
                    unallocated === 0 ? 'rk-badge-paid' : 'rk-badge-gold'
                  }`}
                >
                  {unallocated === 0 ? 'Balanced (₹0 left)' : `Left: ₹${formatINR(unallocated)}`}
                </span>
              </div>
            </div>

            {activeMembers.length === 0 ? (
              <p className="rk-muted small mb-0">
                Add active roommates in <strong>Expenses</strong> first to allocate the exit pool.
              </p>
            ) : (
              <div className="d-flex flex-column gap-2 gap-md-3">
                {activeMembers.map((m, idx) => {
                  const val = Number(allocations[m.name] || 0);
                  const pct = netPool > 0 ? Math.min(100, Math.round((val / netPool) * 100)) : 0;
                  const segColor = SEG_COLORS[idx % SEG_COLORS.length];
                  return (
                    <div key={m.name} className="rk-ledger-row p-3">
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                        <div className="d-flex align-items-center gap-2">
                          <span
                            className={`rk-av-pill ${getAvatarClass(m.name)}`}
                            style={{ width: 32, height: 32, fontSize: '0.78rem' }}
                          >
                            {m.name.charAt(0).toUpperCase()}
                          </span>
                          <span className="fw-bold">{m.name}</span>
                          <span className="rk-tag-chip tabular-nums" style={{ fontSize: '0.7rem' }}>
                            {pct}%
                          </span>
                        </div>
                        <div className="d-flex align-items-center gap-2 w-100 w-sm-auto justify-content-between justify-content-sm-end">
                          <div className="input-group input-group-sm flex-grow-1" style={{ maxWidth: '175px' }}>
                            <span className="input-group-text">₹</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.01"
                              className="form-control tabular-nums"
                              value={val}
                              onChange={(e) => handleAllocationChange(m.name, e.target.value)}
                            />
                          </div>
                          <button
                            type="button"
                            className="btn btn-sm rk-btn-hud-outline flex-shrink-0"
                            onClick={() => handleAutoBalance(m.name)}
                          >
                            Fill Bal
                          </button>
                        </div>
                      </div>

                      <input
                        type="range"
                        className="form-range mb-2"
                        min="0"
                        max={Math.max(100, netPool)}
                        step="1"
                        value={val}
                        onChange={(e) => handleAllocationChange(m.name, e.target.value)}
                      />
                      <div className="rk-cat-bar-track" style={{ height: 6 }}>
                        <div
                          className="rk-cat-bar-fill"
                          style={{ width: `${pct}%`, backgroundColor: segColor }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </fieldset>

        <div className="d-flex justify-content-end">
          {isAdmin ? (
            <button type="submit" className="btn rk-btn-brand w-100 w-md-auto px-4 rk-btn-touch">
              Save Exit Pool Allocation
            </button>
          ) : (
            <span className="badge rk-badge-pending px-3 py-2 text-wrap text-center">
              View Only — Only Room Admin can edit Exit Pool
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
