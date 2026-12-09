import { useEffect, useMemo, useState } from 'react';
import { useGuide } from '../context/GuideContext.jsx';
import { SECTION_GUIDES } from '../data/sectionGuides.js';
import {
  AuditIcon,
  BookOpenIcon,
  CalendarIcon,
  ChatIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  DashboardIcon,
  InfoIcon,
  LedgerIcon,
  LightbulbIcon,
  PdfIcon,
  PlusIcon,
  PoolIcon,
  QrIcon,
  ReceiptIcon,
  RentIcon,
  SearchIcon,
  SettledCircleIcon,
  ShieldIcon,
  ShopIcon,
  SparklesIcon,
  TrendIcon,
  UserIcon,
  UsersIcon,
  WalletIcon,
} from './Icons.jsx';

const ICON_MAP = {
  dashboard: DashboardIcon,
  users: UsersIcon,
  receipt: ReceiptIcon,
  rent: RentIcon,
  shop: ShopIcon,
  wallet: WalletIcon,
  plus: PlusIcon,
  trend: TrendIcon,
  ledger: LedgerIcon,
  pool: PoolIcon,
  check: SettledCircleIcon,
  pdf: PdfIcon,
  qr: QrIcon,
  audit: AuditIcon,
  chat: ChatIcon,
  calendar: CalendarIcon,
  user: UserIcon,
  shield: ShieldIcon,
};

export default function SectionInfoModal() {
  const {
    activeGuideKey,
    viewMode,
    setViewMode,
    lang,
    setLang,
    availableGuides,
    openGuide,
    closeGuide,
  } = useGuide();

  const [indexSearch, setIndexSearch] = useState('');

  useEffect(() => {
    if (!activeGuideKey) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeGuide();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeGuideKey, closeGuide]);

  useEffect(() => {
    if (activeGuideKey) setIndexSearch('');
  }, [activeGuideKey, viewMode]);

  const currentGuide =
    (activeGuideKey && SECTION_GUIDES[activeGuideKey]) ||
    availableGuides[0] ||
    SECTION_GUIDES.dashboard_overview;

  const currentIdx = useMemo(
    () => availableGuides.findIndex((g) => g.key === currentGuide?.key),
    [availableGuides, currentGuide?.key]
  );

  const prevGuide = currentIdx > 0 ? availableGuides[currentIdx - 1] : null;
  const nextGuide =
    currentIdx >= 0 && currentIdx < availableGuides.length - 1
      ? availableGuides[currentIdx + 1]
      : null;

  const filteredDirectory = useMemo(() => {
    const q = indexSearch.trim().toLowerCase();
    if (!q) return availableGuides;
    return availableGuides.filter((g) => {
      const content = g[lang] || g.hi;
      const hay = `${content.title} ${content.badge} ${content.summary}`.toLowerCase();
      return hay.includes(q);
    });
  }, [availableGuides, indexSearch, lang]);

  if (!activeGuideKey) return null;

  const copy = currentGuide[lang] || currentGuide.hi;
  const IconComp = ICON_MAP[currentGuide.iconName] || InfoIcon;

  return (
    <>
      <div
        className="rk-drawer-backdrop"
        style={{ zIndex: 1120 }}
        onClick={closeGuide}
        aria-hidden="true"
      />

      <div
        className="rk-guide-dialog-wrap"
        role="dialog"
        aria-modal="true"
        aria-label={copy.title}
      >
        <div
          className="rk-guide-sheet"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Mobile Drag Handle */}
          <div className="rk-sheet-handle d-sm-none" />

          {/* Clean Header */}
          <div className="rk-modal-header-clean p-3 px-sm-4 d-flex align-items-start justify-content-between gap-2 flex-shrink-0">
            <div className="d-flex align-items-center gap-2 min-w-0 flex-grow-1">
              <span className="rk-section-icon flex-shrink-0" style={{ width: 38, height: 38 }}>
                <IconComp size={19} />
              </span>
              <div className="min-w-0">
                <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
                  <span className="rk-badge-indigo" style={{ fontSize: '0.62rem', padding: '2px 8px' }}>
                    {viewMode === 'index' ? (lang === 'en' ? 'App Handbook' : 'RoomKhata Guide') : copy.badge}
                  </span>
                  {viewMode === 'detail' && (
                    <span className="rk-tag-chip" style={{ fontSize: '0.62rem', padding: '1px 7px' }}>
                      {currentGuide.roleScope?.[lang] || currentGuide.roleScope?.hi}
                    </span>
                  )}
                </div>
                <h5 className="mb-0 rk-heading fw-bold text-truncate">
                  {viewMode === 'index'
                    ? lang === 'en'
                      ? `All Section Guides (${availableGuides.length})`
                      : `Sabhi Sections Guide (${availableGuides.length})`
                    : copy.title}
                </h5>
              </div>
            </div>

            <button
              type="button"
              className="rk-topbar-btn justify-content-center px-2 flex-shrink-0"
              style={{ width: 34, height: 34 }}
              onClick={closeGuide}
              aria-label="Close guide"
            >
              <CloseIcon size={16} />
            </button>
          </div>

          {/* Language Switch & All Guides Toggle Toolbar */}
          <div
            className="px-3 px-sm-4 py-2 border-bottom d-flex flex-wrap align-items-center justify-content-between gap-2 flex-shrink-0"
            style={{ borderColor: 'var(--rk-border)', backgroundColor: 'var(--rk-surface-elevated)' }}
          >
            <div className="rk-segmented-pills" style={{ maxWidth: 196 }}>
              <button
                type="button"
                className={`rk-pill-tab px-2 ${lang === 'hi' ? 'active' : ''}`}
                style={{ minHeight: 30, fontSize: '0.74rem' }}
                onClick={() => setLang('hi')}
              >
                Hinglish
              </button>
              <button
                type="button"
                className={`rk-pill-tab px-2 ${lang === 'en' ? 'active' : ''}`}
                style={{ minHeight: 30, fontSize: '0.74rem' }}
                onClick={() => setLang('en')}
              >
                English
              </button>
            </div>

            <button
              type="button"
              className={`btn btn-sm ${viewMode === 'index' ? 'rk-btn-brand' : 'rk-btn-hud-outline'} d-inline-flex align-items-center gap-1`}
              style={{ minHeight: 32, fontSize: '0.74rem' }}
              onClick={() => setViewMode((m) => (m === 'index' ? 'detail' : 'index'))}
            >
              <BookOpenIcon size={13} />
              <span>
                {viewMode === 'index'
                  ? lang === 'en'
                    ? 'Back to Guide'
                    : 'Current Guide'
                  : lang === 'en'
                  ? 'All Guides'
                  : 'Sabhi Guides'}
              </span>
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="rk-guide-body p-3 p-sm-4">
            {viewMode === 'index' ? (
              <div className="d-flex flex-column gap-2">
                <div className="input-group input-group-sm mb-1">
                  <span className="input-group-text bg-transparent" style={{ borderColor: 'var(--rk-border)' }}>
                    <SearchIcon size={14} />
                  </span>
                  <input
                    type="text"
                    className="form-control"
                    placeholder={
                      lang === 'en'
                        ? 'Search rent, UPI, exit pool, chat, wallet...'
                        : 'Search karein (rent, UPI, exit pool, chat...)'
                    }
                    value={indexSearch}
                    onChange={(e) => setIndexSearch(e.target.value)}
                  />
                </div>

                {filteredDirectory.length === 0 ? (
                  <div className="rk-card-subtle p-4 text-center small rk-muted">
                    {lang === 'en' ? 'No matching section guides found.' : 'Koi matching section guide nahi mila.'}
                  </div>
                ) : (
                  filteredDirectory.map((item) => {
                    const c = item[lang] || item.hi;
                    const ItemIcon = ICON_MAP[item.iconName] || InfoIcon;
                    const isCurrent = item.key === currentGuide.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        className={`rk-guide-index-item ${isCurrent ? 'active' : ''}`}
                        onClick={() => openGuide(item.key)}
                      >
                        <span className="rk-section-icon flex-shrink-0" style={{ width: 32, height: 32 }}>
                          <ItemIcon size={15} />
                        </span>
                        <div className="min-w-0 flex-grow-1 text-start">
                          <div className="d-flex align-items-center justify-content-between gap-2">
                            <span className="fw-bold small text-truncate">{c.title}</span>
                            <span className="rk-muted tabular-nums flex-shrink-0" style={{ fontSize: '0.68rem' }}>
                              #{item.order}
                            </span>
                          </div>
                          <div className="rk-muted text-truncate" style={{ fontSize: '0.73rem' }}>
                            {c.summary}
                          </div>
                        </div>
                        <ChevronRightIcon size={15} className="rk-muted flex-shrink-0" />
                      </button>
                    );
                  })
                )}
              </div>
            ) : (
              <div className="d-flex flex-column gap-3">
                {/* Concise Intro Card */}
                <div className="rk-card-subtle p-3 rounded-3">
                  <div className="d-flex align-items-center gap-1 fw-bold small mb-1" style={{ color: 'var(--rk-brand)' }}>
                    <SparklesIcon size={14} />
                    <span>{lang === 'en' ? 'What this section does' : 'Yeh section kya karta hai'}</span>
                  </div>
                  <p className="mb-0 small lh-base">{copy.summary}</p>
                </div>

                {/* Step-by-Step Instructions */}
                <div>
                  <div className="fw-bold small mb-2 d-flex align-items-center gap-2">
                    <span>{lang === 'en' ? 'How to Use Step by Step' : 'Use Karne Ka Tarika (Step by Step)'}</span>
                  </div>
                  <div className="d-flex flex-column gap-2">
                    {(copy.steps || []).map((stepText, idx) => (
                      <div key={idx} className="rk-guide-step-row p-2 px-3 rounded-3 d-flex align-items-start gap-2">
                        <span className="rk-guide-step-num flex-shrink-0">{idx + 1}</span>
                        <span className="small lh-base">{stepText}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Formula / Real Example Card */}
                {copy.formula && (
                  <div className="rk-guide-formula-box p-3 rounded-3">
                    <div className="fw-bold small mb-1" style={{ color: 'var(--rk-cyan)' }}>
                      {copy.formula.label}
                    </div>
                    <div
                      className="p-2 px-3 rounded-2 small fw-semibold tabular-nums mb-2"
                      style={{
                        backgroundColor: 'var(--rk-surface)',
                        border: '1px solid var(--rk-border)',
                        fontFamily: 'JetBrains Mono, monospace',
                        fontSize: '0.76rem',
                      }}
                    >
                      {copy.formula.expression}
                    </div>
                    {copy.formula.example && (
                      <div className="small rk-muted">{copy.formula.example}</div>
                    )}
                  </div>
                )}

                {/* Pro Tips / Good to Know */}
                {Array.isArray(copy.tips) && copy.tips.length > 0 && (
                  <div className="rk-guide-tip-box p-3 rounded-3">
                    <div className="d-flex align-items-center gap-1 fw-bold small mb-2" style={{ color: 'var(--rk-gold-text)' }}>
                      <LightbulbIcon size={15} />
                      <span>{lang === 'en' ? 'Good to Know & Pro Tips' : 'Zaroori Baatein & Pro Tips'}</span>
                    </div>
                    <ul className="mb-0 ps-3 d-flex flex-column gap-1 small">
                      {copy.tips.map((tip, idx) => (
                        <li key={idx} className="lh-base">{tip}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sticky Footer Navigation */}
          <div
            className="p-2 px-3 px-sm-4 border-top d-flex align-items-center justify-content-between gap-2 flex-shrink-0"
            style={{ borderColor: 'var(--rk-border)', backgroundColor: 'var(--rk-surface)' }}
          >
            {viewMode === 'detail' ? (
              <div className="d-flex align-items-center gap-2">
                <button
                  type="button"
                  className="btn btn-sm rk-btn-hud-outline d-inline-flex align-items-center gap-1"
                  disabled={!prevGuide}
                  onClick={() => prevGuide && openGuide(prevGuide.key)}
                >
                  <ChevronLeftIcon size={14} />
                  <span className="d-none d-sm-inline">{lang === 'en' ? 'Prev' : 'Pichla'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm rk-btn-hud-outline d-inline-flex align-items-center gap-1"
                  disabled={!nextGuide}
                  onClick={() => nextGuide && openGuide(nextGuide.key)}
                >
                  <span className="d-none d-sm-inline">{lang === 'en' ? 'Next' : 'Agla'}</span>
                  <ChevronRightIcon size={14} />
                </button>
              </div>
            ) : (
              <span className="small rk-muted">
                {lang === 'en' ? 'Pick any topic to view guide' : 'Kisi bhi section par tap karein'}
              </span>
            )}

            <button
              type="button"
              className="btn btn-sm rk-btn-brand px-3 d-inline-flex align-items-center gap-1 rk-btn-touch"
              onClick={closeGuide}
            >
              <CheckIcon size={14} />
              <span>{lang === 'en' ? 'Got It' : 'Samajh Aa Gaya'}</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
