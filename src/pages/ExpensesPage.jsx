import { useState } from 'react';
import {
  ChevronDownIcon,
  ChevronUpIcon,
  EditIcon,
  EyeIcon,
  EyeOffIcon,
  KeyIcon,
  PersonalIcon,
  PlusIcon,
  ReceiptIcon,
  RentIcon,
  SearchIcon,
  ShareIcon,
  ShopIcon,
  SlidersIcon,
  TrashIcon,
  UsersIcon,
} from '../components/Icons.jsx';
import CustomDatePicker from '../components/CustomDatePicker.jsx';
import CustomSelect from '../components/CustomSelect.jsx';
import SectionInfoButton from '../components/SectionInfoButton.jsx';
import { formatINR, round2 } from '../utils/calculateSplit.js';
import { getAvatarClass, getDateGroupLabel } from '../utils/uiHelpers.js';

export default function ExpensesPage({
  cycle,
  summary,
  isAdmin = true,
  currentUid = null,
  roomId = null,
  initialTab = null,
  onCreateMemberLogin,
  onUpdateRent,
  onToggleMemberActive,
  onAddMember,
  onRemoveMember,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
}) {
  const defaultComposerTab = initialTab === 'personal' ? 'personal' : 'shop';
  const [composerTab, setComposerTab] = useState(defaultComposerTab);
  const [showRentDrawer, setShowRentDrawer] = useState(
    Boolean(isAdmin && (initialTab === 'rent' || (cycle.members || []).length === 0))
  );
  const [mobileSheetOpen, setMobileSheetOpen] = useState(
    Boolean(initialTab === 'shop' || initialTab === 'personal')
  );
  const [showAllReceipts, setShowAllReceipts] = useState(false);
  const [credModal, setCredModal] = useState(null);

  // Rent & Roster state
  const [rentInput, setRentInput] = useState(cycle.totalRent);
  const [splitInput, setSplitInput] = useState(cycle.splitCount);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberPhone, setNewMemberPhone] = useState('');

  // Shared Shop state
  const activeMembers = (cycle.members || []).filter((m) => m.active !== false);
  const activeMemberNames = activeMembers.map((m) => m.name);
  const [shopAmount, setShopAmount] = useState('');
  const [shopNote, setShopNote] = useState('');
  const [shopDate, setShopDate] = useState(new Date().toISOString().slice(0, 10));
  const [shopPaidBy, setShopPaidBy] = useState('');
  const [shopSplitMembers, setShopSplitMembers] = useState(null);

  const selectedShopPaidBy =
    shopPaidBy && activeMembers.some((m) => m.name === shopPaidBy) ? shopPaidBy : '';

  const effectiveShopMembers =
    shopSplitMembers === null
      ? activeMemberNames
      : shopSplitMembers.filter((name) => activeMemberNames.includes(name));

  const toggleShopMember = (name) => {
    const base = effectiveShopMembers;
    if (base.includes(name)) {
      if (base.length <= 1) return;
      setShopSplitMembers(base.filter((n) => n !== name));
    } else {
      setShopSplitMembers([...base, name]);
    }
  };

  // Personal Credit state
  const [personalMember, setPersonalMember] = useState(activeMembers[0]?.name || '');
  const [personalAmount, setPersonalAmount] = useState('');
  const [personalDate, setPersonalDate] = useState(new Date().toISOString().slice(0, 10));
  const [personalSource, setPersonalSource] = useState('shop');
  const [personalNote, setPersonalNote] = useState('');

  // Receipt Feed filter & edit state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [editingExp, setEditingExp] = useState(null);

  const selectedPersonalMember = activeMembers.some((m) => m.name === personalMember)
    ? personalMember
    : activeMembers[0]?.name || '';

  const handleSaveRent = (e) => {
    e.preventDefault();
    onUpdateRent(Number(rentInput || 0), Number(splitInput || 1));
  };

  const handleCreateMember = (e) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    onAddMember({ name: newMemberName.trim(), whatsapp: newMemberPhone.trim() });
    setNewMemberName('');
    setNewMemberPhone('');
  };

  const handleAddSharedShop = (e) => {
    e.preventDefault();
    const amt = round2(shopAmount);
    if (amt <= 0) return;
    onAddExpense({
      type: 'shared_shop',
      amount: amt,
      note: shopNote.trim() || 'Shared Shop Bill',
      paidBy: selectedShopPaidBy,
      splitMembers: effectiveShopMembers,
      createdAt: shopDate,
    });
    setShopAmount('');
    setShopNote('');
    setShopPaidBy('');
    setMobileSheetOpen(false);
  };

  const handleAddPersonal = (e) => {
    e.preventDefault();
    const amt = round2(personalAmount);
    const target = selectedPersonalMember || activeMembers[0]?.name;
    if (amt <= 0 || !target) return;
    onAddExpense({
      type: 'personal',
      source: personalSource,
      amount: amt,
      member: target,
      note:
        personalNote.trim() ||
        (personalSource === 'shop' ? 'Personal Shop Udhaar' : 'Personal Udhaar'),
      createdAt: personalDate,
    });
    setPersonalAmount('');
    setPersonalNote('');
    setMobileSheetOpen(false);
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editingExp) return;
    const patch = {
      amount: round2(editingExp.amount),
      note: editingExp.note.trim() || 'Expense',
      createdAt: editingExp.createdAt,
    };
    if (editingExp.type === 'shared_shop') {
      patch.paidBy = editingExp.paidBy || '';
    }
    onEditExpense(editingExp.id, patch);
    setEditingExp(null);
  };

  const filteredExpenses = [...(cycle.expenses || [])]
    .reverse()
    .filter((exp) => {
      if (filterType !== 'all' && exp.type !== filterType) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (exp.note || '').toLowerCase().includes(q) ||
        (exp.member || '').toLowerCase().includes(q) ||
        (exp.paidBy || '').toLowerCase().includes(q)
      );
    });

  const filteredSum = round2(filteredExpenses.reduce((acc, e) => acc + Number(e.amount || 0), 0));

  const renderComposerForm = () => (
    <>
      <div className="rk-segmented-pills mb-3">
        <button
          type="button"
          className={`rk-pill-tab ${composerTab === 'shop' ? 'active' : ''}`}
          onClick={() => setComposerTab('shop')}
        >
          <ShopIcon size={15} />
          <span>Shared Bill</span>
        </button>
        <button
          type="button"
          className={`rk-pill-tab ${composerTab === 'personal' ? 'active' : ''}`}
          onClick={() => setComposerTab('personal')}
        >
          <PersonalIcon size={15} />
          <span>Personal Udhaar</span>
        </button>
      </div>

      {composerTab === 'shop' ? (
        <form onSubmit={handleAddSharedShop} className="d-flex flex-column gap-3">
          <div className="row g-2">
            <div className="col-6">
              <label className="form-label small rk-muted fw-semibold mb-1">Amount (₹)</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                required
                className="form-control tabular-nums"
                placeholder="e.g., 380"
                value={shopAmount}
                onChange={(e) => setShopAmount(e.target.value)}
              />
            </div>
            <div className="col-6">
              <label className="form-label small rk-muted fw-semibold mb-1">Date</label>
              <CustomDatePicker value={shopDate} onChange={setShopDate} />
            </div>
          </div>

          <div>
            <label className="form-label small rk-muted fw-semibold mb-1">Note / Items</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g., Gas Cylinder, Milk, Bread & Sabzi"
              value={shopNote}
              onChange={(e) => setShopNote(e.target.value)}
            />
          </div>

          <div>
            <label className="form-label small rk-muted fw-semibold mb-1">
              Paid By (Kisne Paisa Diya?)
            </label>
            <CustomSelect
              value={selectedShopPaidBy}
              onChange={setShopPaidBy}
              options={[
                { value: '', label: 'Room Pool / Dukaan Khata (Common)' },
                ...activeMembers.map((m) => ({
                  value: m.name,
                  label: `${m.name} (Apni Jeb Se Diya)`,
                })),
              ]}
            />
            {selectedShopPaidBy && (
              <small className="d-block mt-1 rk-text-cyan tabular-nums" style={{ fontSize: '0.73rem' }}>
                {selectedShopPaidBy} ko credit milega:{' '}
                {Number(shopAmount) > 0
                  ? `₹${formatINR(shopAmount)} unke bill mein se minus ho jayega.`
                  : 'diya hua amount unke bill mein se minus ho jayega.'}
              </small>
            )}
          </div>

          <div>
            <div className="d-flex justify-content-between align-items-center mb-1">
              <label className="form-label small rk-muted fw-semibold mb-0">
                Split Between ({effectiveShopMembers.length} {effectiveShopMembers.length === 1 ? 'person' : 'people'})
              </label>
              {activeMemberNames.length > 0 && (
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"
                  style={{ color: 'var(--rk-brand)', fontSize: '0.74rem' }}
                  onClick={() => setShopSplitMembers(null)}
                >
                  Select All ({activeMemberNames.length})
                </button>
              )}
            </div>
            {activeMemberNames.length === 0 ? (
              <small className="rk-muted d-block">
                No roommates added yet — will split equally once roommates are added.
              </small>
            ) : (
              <div className="d-flex flex-wrap gap-2">
                {activeMemberNames.map((name) => {
                  const isSelected = effectiveShopMembers.includes(name);
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => toggleShopMember(name)}
                      className={`rk-bay-toggle ${isSelected ? 'selected' : ''}`}
                    >
                      <span>{isSelected ? '✓' : '+'}</span>
                      <span>{name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button type="submit" className="btn rk-btn-emerald w-100 rk-btn-touch">
            + Add Shared Bill (÷ {Math.max(effectiveShopMembers.length, 1)}
            {Number(shopAmount) > 0 && effectiveShopMembers.length > 0
              ? ` = ₹${formatINR(Number(shopAmount) / effectiveShopMembers.length)}/head`
              : ''}
            )
          </button>
        </form>
      ) : (
        <form onSubmit={handleAddPersonal} className="d-flex flex-column gap-3">
          {activeMembers.length === 0 && (
            <div
              className="p-2 px-3 rounded-3 d-flex flex-wrap align-items-center justify-content-between gap-2"
              style={{ backgroundColor: 'var(--rk-amber-soft)', border: '1px solid var(--rk-amber)' }}
            >
              <small className="fw-semibold" style={{ color: 'var(--rk-amber)' }}>
                Add a roommate first to assign personal udhaar:
              </small>
              {isAdmin && (
                <button
                  type="button"
                  className="btn btn-sm rk-btn-brand"
                  onClick={() => {
                    setMobileSheetOpen(false);
                    setShowRentDrawer(true);
                  }}
                >
                  + Add Roommate
                </button>
              )}
            </div>
          )}

          <div className="row g-2">
            <div className="col-6">
              <label className="form-label small rk-muted fw-semibold mb-1">Member</label>
              <CustomSelect
                value={selectedPersonalMember}
                onChange={setPersonalMember}
                placeholder="Select roommate"
                options={activeMembers.map((m) => ({
                  value: m.name,
                  label: m.name,
                }))}
              />
            </div>
            <div className="col-6">
              <label className="form-label small rk-muted fw-semibold mb-1">Amount (₹)</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                required
                className="form-control tabular-nums"
                placeholder="e.g., 180"
                value={personalAmount}
                onChange={(e) => setPersonalAmount(e.target.value)}
              />
            </div>
          </div>

          <div className="row g-2">
            <div className="col-6">
              <label className="form-label small rk-muted fw-semibold mb-1">Date</label>
              <CustomDatePicker value={personalDate} onChange={setPersonalDate} />
            </div>
            <div className="col-6">
              <label className="form-label small rk-muted fw-semibold mb-1">Udhaar Type</label>
              <CustomSelect
                value={personalSource}
                onChange={setPersonalSource}
                options={[
                  { value: 'shop', label: 'Shop / Dukaan' },
                  { value: 'other', label: 'Other Personal' },
                ]}
              />
            </div>
          </div>

          <div>
            <label className="form-label small rk-muted fw-semibold mb-1">
              {personalSource === 'shop' ? 'Shop Item / Saman Note' : 'Reason / Note'}
            </label>
            <input
              type="text"
              className="form-control"
              placeholder={
                personalSource === 'shop'
                  ? 'e.g., Dukaan se Biscuit, Cold Drink, Soap'
                  : 'e.g., Personal Udhaar'
              }
              value={personalNote}
              onChange={(e) => setPersonalNote(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="btn rk-btn-brand w-100 rk-btn-touch"
            disabled={activeMembers.length === 0}
          >
            + Add Personal Credit
          </button>
        </form>
      )}
    </>
  );

  return (
    <div className="rk-page-enter d-flex flex-column gap-3 gap-lg-4">
      {/* Page Title & Quick Room Settings Strip */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <div className="d-flex align-items-center gap-2">
            <h4 className="mb-0 rk-heading">Rent &amp; Shop Khata</h4>
            <SectionInfoButton guideKey="expenses_composer" />
          </div>
          <small className="rk-muted d-none d-sm-block">
            Log shared room bills, personal udhaar, and configure monthly rent &amp; roster
          </small>
        </div>

        {isAdmin && (
          <button
            type="button"
            className={`btn btn-sm ${showRentDrawer ? 'rk-btn-brand' : 'rk-btn-hud-outline'} d-inline-flex align-items-center gap-1 px-3`}
            onClick={() => setShowRentDrawer((p) => !p)}
            aria-expanded={showRentDrawer}
          >
            <SlidersIcon size={14} />
            <span>{showRentDrawer ? 'Hide Rent & Roster' : 'Rent & Roster Setup'}</span>
          </button>
        )}
      </div>

      {/* Room Summary & Collapsible Admin Setup Banner */}
      <div className="rk-card p-3">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="d-flex flex-wrap align-items-center gap-2 gap-sm-3 small">
            <span className="d-inline-flex align-items-center gap-1 tabular-nums">
              <RentIcon size={14} style={{ color: 'var(--rk-brand)' }} />
              <span className="rk-muted">Rent:</span>
              <strong>₹{formatINR(cycle.totalRent)}</strong>
              <span className="rk-muted">(÷{cycle.splitCount})</span>
            </span>
            <span className="rk-muted d-none d-sm-inline">•</span>
            <span className="d-inline-flex align-items-center gap-1 tabular-nums">
              <UsersIcon size={14} style={{ color: 'var(--rk-mint)' }} />
              <strong>{summary.activeCount}</strong>
              <span className="rk-muted">Active</span>
            </span>
            <span className="rk-muted d-none d-sm-inline">•</span>
            <span className="tabular-nums">
              <span className="rk-muted">Shared Pool:</span>{' '}
              <strong className="rk-text-gold">₹{formatINR(summary.totalSharedShop)}</strong>
            </span>
            {summary.totalPaidByMembers > 0 && (
              <>
                <span className="rk-muted d-none d-sm-inline">•</span>
                <span className="tabular-nums rk-text-cyan fw-semibold">
                  Paid Direct: ₹{formatINR(summary.totalPaidByMembers)}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Inline Expanded Rent & Roster Panel (Admin) */}
        {isAdmin && showRentDrawer && (
          <div className="mt-3 pt-3 border-top" style={{ borderColor: 'var(--rk-border)' }}>
            <div className="row g-3">
              <div className="col-12 col-lg-5">
                <form onSubmit={handleSaveRent} className="rk-card-subtle p-3 h-100">
                  <div className="fw-semibold small d-flex align-items-center gap-2 mb-2">
                    <span>Monthly Room Rent &amp; Split</span>
                    <SectionInfoButton guideKey="expenses_rent_setup" />
                  </div>
                  <div className="row g-2 mb-3">
                    <div className="col-7">
                      <label className="form-label small rk-muted mb-1">Total Rent (₹)</label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        className="form-control tabular-nums"
                        value={rentInput}
                        onChange={(e) => setRentInput(e.target.value)}
                      />
                    </div>
                    <div className="col-5">
                      <label className="form-label small rk-muted mb-1">Split Count</label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="1"
                        className="form-control tabular-nums"
                        value={splitInput}
                        onChange={(e) => setSplitInput(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="d-flex align-items-center justify-content-between gap-2">
                    <small className="rk-muted tabular-nums">
                      Per head:{' '}
                      <strong>
                        ₹{formatINR(Number(rentInput || 0) / Math.max(Number(splitInput || 1), 1))}
                      </strong>
                    </small>
                    <button type="submit" className="btn btn-sm rk-btn-brand px-3">
                      Update Rent
                    </button>
                  </div>
                </form>
              </div>

              <div className="col-12 col-lg-7">
                <div className="rk-card-subtle p-3 h-100">
                  <div className="fw-semibold small d-flex align-items-center gap-2 mb-2">
                    <UsersIcon size={16} />
                    <span>Roommate Roster ({summary.activeCount} Active)</span>
                    <SectionInfoButton guideKey="expenses_roster" />
                  </div>
                  <div className="d-flex flex-wrap gap-2 mb-3">
                    {(cycle.members || []).length === 0 ? (
                      <small className="rk-muted">No roommates added yet. Add below!</small>
                    ) : (
                      (cycle.members || []).map((m) => (
                        <div
                          key={m.id || m.name}
                          className="d-flex align-items-center gap-2 px-2 px-sm-3 py-1 rounded-pill"
                          style={{
                            backgroundColor: 'var(--rk-card)',
                            border: '1px solid var(--rk-border)',
                          }}
                        >
                          <div className="form-check form-switch m-0 p-0 d-flex align-items-center gap-2">
                            <input
                              className="form-check-input m-0"
                              type="checkbox"
                              checked={m.active !== false}
                              onChange={() => onToggleMemberActive(m.name)}
                              id={`exp-toggle-${m.name}`}
                            />
                            <label className="form-check-label small fw-medium mb-0" htmlFor={`exp-toggle-${m.name}`}>
                              {m.name}
                            </label>
                          </div>
                          {onCreateMemberLogin && (
                            <button
                              type="button"
                              className="btn btn-link btn-sm p-0"
                              style={{ color: 'var(--rk-brand)' }}
                              onClick={() =>
                                setCredModal({
                                  member: m,
                                  email: `${m.name.toLowerCase().replace(/[^a-z0-9]/g, '')}@roomkhata.app`,
                                  password: '',
                                  created: false,
                                  error: '',
                                  loading: false,
                                })
                              }
                              title={`Create login for ${m.name}`}
                            >
                              <KeyIcon size={13} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-link btn-sm p-0 text-danger"
                            onClick={() => onRemoveMember(m.name)}
                            title={`Remove ${m.name}`}
                          >
                            <TrashIcon size={13} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                  <form onSubmit={handleCreateMember} className="row g-2">
                    <div className="col-12 col-sm-5">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Roommate Name"
                        value={newMemberName}
                        onChange={(e) => setNewMemberName(e.target.value)}
                      />
                    </div>
                    <div className="col-8 col-sm-4">
                      <input
                        type="tel"
                        inputMode="tel"
                        className="form-control form-control-sm"
                        placeholder="WhatsApp"
                        value={newMemberPhone}
                        onChange={(e) => setNewMemberPhone(e.target.value)}
                      />
                    </div>
                    <div className="col-4 col-sm-3 d-grid">
                      <button type="submit" className="btn btn-sm rk-btn-emerald">
                        <PlusIcon size={14} /> Add
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MOBILE UPFRONT QUICK ADD CTA STRIP (< 992px) */}
      <div className="rk-mobile-grid-2 d-lg-none">
        <button
          type="button"
          className="btn rk-btn-emerald rk-btn-touch d-flex align-items-center justify-content-center gap-2"
          onClick={() => {
            setComposerTab('shop');
            setMobileSheetOpen(true);
          }}
        >
          <ShopIcon size={16} />
          <span>+ Shared Bill</span>
        </button>
        <button
          type="button"
          className="btn rk-btn-brand rk-btn-touch d-flex align-items-center justify-content-center gap-2"
          onClick={() => {
            setComposerTab('personal');
            setMobileSheetOpen(true);
          }}
        >
          <PersonalIcon size={16} />
          <span>+ Udhaar</span>
        </button>
      </div>

      {/* =================================================================
          MAIN SPLIT WORKSPACE (5 Col Composer Left Desktop + 7 Col Feed Right)
         ================================================================= */}
      <div className="rk-bento-grid">
        {/* Desktop Sticky Composer Left (5 Cols) */}
        <div className="rk-col-5 d-none d-lg-block">
          <div className="rk-card p-4 position-sticky" style={{ top: 78 }}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div className="d-flex align-items-center gap-2">
                <h6 className="rk-heading mb-0">Log Cycle Expense</h6>
                <SectionInfoButton guideKey="expenses_composer" />
              </div>
              <span className="rk-tag-chip" style={{ fontSize: '0.7rem' }}>Instant Split</span>
            </div>
            {renderComposerForm()}
          </div>
        </div>

        {/* Receipt Feed Right (7 Cols Desktop / Full Width Mobile) */}
        <div className="rk-col-7">
          <div className="rk-card p-3 p-md-4 h-100 d-flex flex-column">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <ReceiptIcon size={18} style={{ color: 'var(--rk-brand)' }} />
                <h6 className="rk-heading mb-0">Receipt Ledger ({filteredExpenses.length})</h6>
                <SectionInfoButton guideKey="expenses_ledger" />
                <span className="rk-badge-paid tabular-nums" style={{ fontSize: '0.68rem' }}>
                  ₹{formatINR(filteredSum)}
                </span>
              </div>

              <div className="rk-segmented-pills w-100 w-sm-auto">
                {['all', 'shared_shop', 'personal'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`rk-pill-tab px-2 px-sm-3 ${filterType === t ? 'active' : ''}`}
                    style={{ minHeight: 34, fontSize: '0.75rem' }}
                    onClick={() => setFilterType(t)}
                  >
                    {t === 'all' ? 'All' : t === 'shared_shop' ? 'Shared' : 'Udhaar'}
                  </button>
                ))}
              </div>
            </div>

            <div className="input-group input-group-sm mb-3">
              <span className="input-group-text">
                <SearchIcon size={14} />
              </span>
              <input
                type="text"
                className="form-control"
                placeholder="Search note, payer, or roommate..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {filteredExpenses.length === 0 ? (
              <div className="rk-card-subtle p-4 text-center my-auto small rk-muted">
                No matching receipts found in this billing cycle.
              </div>
            ) : (
              <>
                <div className="d-flex flex-column gap-2" style={{ maxHeight: '560px', overflowY: 'auto' }}>
                  {filteredExpenses.map((exp, idx) => {
                    const hideMobileExtra = idx >= 6 && !showAllReceipts;
                    const isShared = exp.type === 'shared_shop';
                    return (
                      <div
                        key={exp.id}
                        className={`rk-ledger-row ${isShared ? 'is-pending' : ''} p-3 ${
                          hideMobileExtra ? 'd-none d-lg-flex' : 'd-flex'
                        } flex-column flex-sm-row justify-content-between align-items-stretch align-items-sm-center gap-2`}
                      >
                        <div className="d-flex align-items-start gap-2 gap-sm-3 min-w-0 flex-grow-1">
                          <span
                            className={`rk-av-pill ${
                              isShared ? 'rk-av-2' : getAvatarClass(exp.member)
                            }`}
                            style={{ width: 34, height: 34, fontSize: '0.78rem' }}
                          >
                            {isShared ? <ShopIcon size={15} /> : (exp.member || 'P').charAt(0).toUpperCase()}
                          </span>

                          <div className="min-w-0 flex-grow-1">
                            <div className="d-flex justify-content-between align-items-start gap-2">
                              <div className="d-flex flex-wrap align-items-center gap-1 gap-sm-2 min-w-0">
                                <span className="fw-semibold small" style={{ overflowWrap: 'anywhere' }}>
                                  {exp.note}
                                </span>
                                {!isShared && (
                                  <span className="rk-badge-deduction" style={{ fontSize: '0.64rem' }}>
                                    {exp.member}
                                  </span>
                                )}
                                {isShared && exp.paidBy && (
                                  <span className="rk-badge-paid" style={{ fontSize: '0.62rem' }}>
                                    Paid: {exp.paidBy}
                                  </span>
                                )}
                              </div>
                              <span className="fw-bold tabular-nums small flex-shrink-0 d-sm-none">
                                ₹{formatINR(exp.amount)}
                              </span>
                            </div>

                            <small className="rk-muted d-block mt-1" style={{ fontSize: '0.71rem', overflowWrap: 'anywhere' }}>
                              {getDateGroupLabel(exp.createdAt)}
                              {isShared && Array.isArray(exp.splitMembers) && exp.splitMembers.length > 0 && (
                                <span>
                                  {' '}• Split ({exp.splitMembers.length}): {exp.splitMembers.join(', ')}
                                </span>
                              )}
                              {exp.addedBy && <span> • By {exp.addedBy}</span>}
                            </small>
                          </div>
                        </div>

                        <div className="d-flex align-items-center justify-content-end gap-2 flex-shrink-0 pt-1 pt-sm-0 border-top border-sm-0" style={{ borderColor: 'var(--rk-border)' }}>
                          <span className="fw-bold tabular-nums small d-none d-sm-inline">₹{formatINR(exp.amount)}</span>
                          {(isAdmin || (currentUid && exp.addedByUid === currentUid)) && (
                            <>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary px-2 d-inline-flex align-items-center gap-1"
                                style={{ minHeight: 32, minWidth: 32 }}
                                onClick={() => setEditingExp({ ...exp })}
                                title="Edit receipt"
                                aria-label="Edit receipt"
                              >
                                <EditIcon size={13} />
                                <span className="d-sm-none" style={{ fontSize: '0.72rem' }}>Edit</span>
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger px-2 d-inline-flex align-items-center gap-1"
                                style={{ minHeight: 32, minWidth: 32 }}
                                onClick={() => {
                                  if (window.confirm(`Delete "${exp.note}" (₹${formatINR(exp.amount)})?`)) {
                                    onDeleteExpense(exp.id);
                                  }
                                }}
                                title="Delete receipt"
                                aria-label="Delete receipt"
                              >
                                <TrashIcon size={13} />
                                <span className="d-sm-none" style={{ fontSize: '0.72rem' }}>Delete</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {filteredExpenses.length > 6 && (
                  <button
                    type="button"
                    className="rk-show-more-btn d-lg-none mt-3"
                    onClick={() => setShowAllReceipts((p) => !p)}
                  >
                    <span>
                      {showAllReceipts
                        ? 'Show Recent 6 Receipts Only'
                        : `Show All Receipts (${filteredExpenses.length - 6} more)`}
                    </span>
                    {showAllReceipts ? <ChevronUpIcon size={15} /> : <ChevronDownIcon size={15} />}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* MOBILE SLIDE-UP ENTRY SHEET (< 992px) */}
      {mobileSheetOpen && (
        <>
          <div className="rk-drawer-backdrop d-lg-none" onClick={() => setMobileSheetOpen(false)} />
          <div className="rk-bottom-sheet d-lg-none" role="dialog" aria-label="Log Expense Entry">
            <div className="rk-sheet-handle" />
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div className="d-flex align-items-center gap-2">
                <h6 className="mb-0 fw-bold">Add Room Expense</h6>
                <SectionInfoButton guideKey="expenses_composer" />
              </div>
              <button
                type="button"
                className="btn-close"
                onClick={() => setMobileSheetOpen(false)}
                aria-label="Close"
              />
            </div>
            {renderComposerForm()}
          </div>
        </>
      )}

      {/* Edit Receipt Modal */}
      {editingExp && (
        <div className="modal d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(9, 13, 22, 0.72)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content overflow-hidden">
              <form onSubmit={handleSaveEdit}>
                <div className="rk-modal-header-clean">
                  <h5 className="modal-title fw-bold mb-0">Edit Receipt</h5>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setEditingExp(null)}
                  />
                </div>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Amount (₹)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      required
                      className="form-control tabular-nums"
                      value={editingExp.amount}
                      onChange={(e) => setEditingExp({ ...editingExp, amount: e.target.value })}
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Note / Description</label>
                    <input
                      type="text"
                      className="form-control"
                      value={editingExp.note}
                      onChange={(e) => setEditingExp({ ...editingExp, note: e.target.value })}
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Date</label>
                    <CustomDatePicker
                      value={editingExp.createdAt || ''}
                      onChange={(val) => setEditingExp({ ...editingExp, createdAt: val })}
                    />
                  </div>
                  {editingExp.type === 'shared_shop' && (
                    <div>
                      <label className="form-label small fw-semibold">Paid By (Kisne Paisa Diya?)</label>
                      <CustomSelect
                        value={editingExp.paidBy || ''}
                        onChange={(val) => setEditingExp({ ...editingExp, paidBy: val })}
                        options={[
                          { value: '', label: 'Room Pool / Dukaan Khata (Common)' },
                          ...activeMembers.map((m) => ({
                            value: m.name,
                            label: `${m.name} (Apni Jeb Se Diya)`,
                          })),
                        ]}
                      />
                    </div>
                  )}
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => setEditingExp(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn rk-btn-brand btn-sm px-3">
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Create Roommate Login Modal (Admin Only) */}
      {credModal && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(9, 13, 22, 0.75)', backdropFilter: 'blur(6px)', zIndex: 1085 }}
        >
          <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '420px' }}>
            <div className="modal-content overflow-hidden border shadow-lg">
              <div className="rk-modal-header-clean p-3 px-4 d-flex justify-content-between align-items-center">
                <div className="d-flex align-items-center gap-2">
                  <span
                    className="d-inline-flex align-items-center justify-content-center rounded-3"
                    style={{
                      width: 32,
                      height: 32,
                      backgroundColor: 'var(--rk-brand-soft)',
                      color: 'var(--rk-brand)',
                    }}
                  >
                    <KeyIcon size={16} />
                  </span>
                  <h5 className="mb-0 fw-bold">Login for {credModal.member.name}</h5>
                </div>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setCredModal(null)}
                />
              </div>

              <div className="modal-body p-4">
                {!roomId ? (
                  <div className="alert alert-warning py-2 small mb-0">
                    Please upgrade your Admin account to Email first (click <strong>Login / Upgrade</strong> in the top bar) before creating roommate logins.
                  </div>
                ) : credModal.created ? (
                  <div className="text-center">
                    <div
                      className="p-3 rounded-3 mb-3 text-start small"
                      style={{ backgroundColor: 'var(--rk-mint-soft)', border: '1px solid var(--rk-mint)' }}
                    >
                      <div className="fw-bold mb-1" style={{ color: 'var(--rk-mint)' }}>
                        Account Created for {credModal.member.name}!
                      </div>
                      <div><strong>Email:</strong> {credModal.email}</div>
                      <div><strong>Password:</strong> {credModal.password}</div>
                    </div>
                    <button
                      type="button"
                      className="btn rk-btn-emerald w-100 d-inline-flex align-items-center justify-content-center gap-2"
                      onClick={() => {
                        const msg = encodeURIComponent(
                          `Hi ${credModal.member.name}, RoomKhata par aapka login ban gaya hai!\n\nApp Link: ${window.location.origin}\nEmail: ${credModal.email}\nPassword: ${credModal.password}\n\nIsse login karke aap apna hisab, shared rashan, personal udhaar, aur room chat use kar sakte ho.`
                        );
                        const phone = (credModal.member.whatsapp || '').replace(/\D/g, '');
                        window.open(
                          phone ? `https://wa.me/${phone}?text=${msg}` : `https://wa.me/?text=${msg}`,
                          '_blank',
                          'noopener,noreferrer'
                        );
                      }}
                    >
                      <ShareIcon size={16} /> Share Login on WhatsApp
                    </button>
                  </div>
                ) : (
                  <form
                    className="d-flex flex-column gap-3"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setCredModal({ ...credModal, loading: true, error: '' });
                      try {
                        await onCreateMemberLogin({
                          memberName: credModal.member.name,
                          email: credModal.email,
                          password: credModal.password,
                        });
                        setCredModal((prev) => ({ ...prev, loading: false, created: true }));
                      } catch (err) {
                        setCredModal((prev) => ({
                          ...prev,
                          loading: false,
                          error: err?.message || 'Failed to create login',
                        }));
                      }
                    }}
                  >
                    {credModal.error && (
                      <div className="alert alert-danger py-2 small mb-0">{credModal.error}</div>
                    )}
                    <div>
                      <label className="form-label small fw-semibold rk-muted mb-1">
                        Roommate Email
                      </label>
                      <input
                        type="email"
                        required
                        className="form-control"
                        value={credModal.email}
                        onChange={(e) => setCredModal({ ...credModal, email: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="form-label small fw-semibold rk-muted mb-1">
                        Password (min 6 chars)
                      </label>
                      <div className="input-group">
                        <input
                          type={credModal.showPw ? 'text' : 'password'}
                          required
                          minLength={6}
                          className="form-control"
                          placeholder="Set a password to share"
                          value={credModal.password}
                          onChange={(e) => setCredModal({ ...credModal, password: e.target.value })}
                        />
                        <button
                          type="button"
                          className="btn btn-outline-secondary d-flex align-items-center"
                          onClick={() => setCredModal({ ...credModal, showPw: !credModal.showPw })}
                          aria-label={credModal.showPw ? 'Hide password' : 'Show password'}
                        >
                          {credModal.showPw ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                        </button>
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={credModal.loading}
                      className="btn rk-btn-brand w-100 rk-btn-touch"
                    >
                      {credModal.loading ? 'Creating...' : 'Create Roommate Login'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
