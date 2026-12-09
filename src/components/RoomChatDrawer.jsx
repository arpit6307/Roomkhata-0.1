import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AtSignIcon,
  ChatIcon,
  CheckCheckIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  EditIcon,
  ExternalLinkIcon,
  ImagePlusIcon,
  LedgerIcon,
  MegaphoneIcon,
  OutflowIcon,
  PhoneIcon,
  PinIcon,
  PinOffIcon,
  PlusIcon,
  PollIcon,
  QrIcon,
  ReceiptIcon,
  ReplyIcon,
  SearchIcon,
  SendIcon,
  SmileIcon,
  TrashIcon,
  UploadIcon,
  UsersIcon,
} from './Icons.jsx';
import SectionInfoButton from './SectionInfoButton.jsx';
import { formatINR } from '../utils/calculateSplit.js';

const QUICK_REACTIONS = ['👍', '❤️', '😂', '🙏', '🔥', '🎉'];

const QUICK_HINGLISH_CHIPS = [
  'Paid ✅',
  'Aata hoon 🏃',
  'Rashan le aao 🛒',
  'Bill bhejo 🧾',
  'Khata check karo 📊',
  'Gas khatam hai 🔥',
];

const CHAT_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'pinned', label: 'Pinned' },
  { id: 'bills', label: 'Bills & UPI' },
  { id: 'polls', label: 'Polls' },
  { id: 'media', label: 'Photos' },
];

function formatDayLabel(ms) {
  if (!ms) return 'Recent';
  const d = new Date(ms);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfMsg = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfMsg) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

function getDayKey(ms) {
  if (!ms) return 'unknown';
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function formatMsgTime(ms) {
  if (!ms) return '';
  return new Date(ms).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getAvatarTone(name = 'M') {
  const palette = [
    { bg: 'var(--rk-brand-soft)', fg: 'var(--rk-brand)' },
    { bg: 'var(--rk-cyan-soft)', fg: 'var(--rk-cyan)' },
    { bg: 'var(--rk-mint-soft)', fg: 'var(--rk-mint)' },
    { bg: 'var(--rk-gold-soft)', fg: 'var(--rk-gold-text)' },
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % palette.length;
  }
  return palette[Math.abs(hash) % palette.length];
}

function renderMessageText(text) {
  if (!text) return null;
  const parts = String(text).split(/(@[A-Za-z0-9_.-]{1,24})/g);
  return parts.map((part, idx) => {
    if (part.startsWith('@') && part.length > 1) {
      return (
        <span key={idx} className="rk-chat-mention">
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function RoomChatDrawerContent({
  onClose,
  messages = [],
  currentUid = '',
  currentUserName = 'Member',
  roomName = 'Room',
  canChat = false,
  isAdmin = false,
  cycle = null,
  summary = null,
  upiSettings = { upiId: '', displayName: '' },
  roomMembers = [],
  onSendMessage,
  onToggleReaction,
  onVotePoll,
  onClosePoll,
  onTogglePin,
  onEditMessage,
  onDeleteMessage,
  onUploadImage,
  onQuickLogExpense,
  onNavigate,
  onOpenAuth,
}) {
  const [drawerTab, setDrawerTab] = useState('chat'); // 'chat' | 'roster'
  const [isExpandedWidth, setIsExpandedWidth] = useState(false);

  const [filterMode, setFilterMode] = useState('all');
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState('');
  const [chatNotice, setChatNotice] = useState('');

  const [replyingTo, setReplyingTo] = useState(null);
  const [editingMsg, setEditingMsg] = useState(null);
  const [openReactionPickerId, setOpenReactionPickerId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [copiedUpiId, setCopiedUpiId] = useState('');
  const [loggedBillMsgIds, setLoggedBillMsgIds] = useState({});

  const [showRichComposer, setShowRichComposer] = useState(false);
  const [richTab, setRichTab] = useState('poll');
  const [showMentionMenu, setShowMentionMenu] = useState(false);

  // Poll composer state
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [pollMultiple, setPollMultiple] = useState(false);

  // Bill card composer state
  const [billTitle, setBillTitle] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billSplitNote, setBillSplitNote] = useState('Split equally among active roommates');
  const [billCaption, setBillCaption] = useState('');
  const [selectedExistingExpId, setSelectedExistingExpId] = useState('');

  // UPI nudge composer state
  const [nudgeMessage, setNudgeMessage] = useState('');

  // Photo / receipt composer state
  const [pendingPhotoFile, setPendingPhotoFile] = useState(null);
  const [pendingPhotoPreview, setPendingPhotoPreview] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Admin notice toggle
  const [sendAsNotice, setSendAsNotice] = useState(false);
  const [pinSentNotice, setPinSentNotice] = useState(true);

  const [isAtBottom, setIsAtBottom] = useState(true);

  const feedRef = useRef(null);
  const msgRefs = useRef({});
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);

  const safeMessages = useMemo(
    () => (Array.isArray(messages) ? messages : []),
    [messages]
  );

  const roommateRoster = useMemo(() => {
    const map = new Map();

    const rows = Array.isArray(summary?.rows) ? summary.rows : [];
    rows.forEach((r) => {
      if (!r?.name) return;
      map.set(r.name.toLowerCase(), {
        key: r.name.toLowerCase(),
        name: r.name,
        active: r.active !== false,
        whatsapp: r.whatsapp || '',
        totalPayable: Number(r.totalPayable || 0),
        refundCredit: Number(r.refundCredit || 0),
        status: r.status || 'pending',
        role: 'member',
        photoDataUrl: '',
        upiId: '',
      });
    });

    (Array.isArray(roomMembers) ? roomMembers : []).forEach((m) => {
      const name = m.displayName || m.memberName || 'Member';
      const k = name.toLowerCase();
      const prev = map.get(k) || {
        key: k,
        name,
        active: !m.disabled,
        totalPayable: 0,
        refundCredit: 0,
        status: 'pending',
      };
      map.set(k, {
        ...prev,
        uid: m.uid || prev.uid,
        name,
        whatsapp: m.whatsapp || prev.whatsapp || '',
        photoDataUrl: m.photoDataUrl || prev.photoDataUrl || '',
        upiId: m.upiId || prev.upiId || '',
        role: m.role === 'admin' ? 'admin' : prev.role || 'member',
        active: m.disabled ? false : prev.active,
      });
    });

    if (currentUserName) {
      const k = currentUserName.toLowerCase();
      const prev = map.get(k);
      if (prev) {
        map.set(k, {
          ...prev,
          isSelf: true,
          role: isAdmin ? 'admin' : prev.role,
          upiId: isAdmin && upiSettings?.upiId ? upiSettings.upiId : prev.upiId,
        });
      }
    }

    safeMessages.forEach((m) => {
      const name = m.senderName || '';
      if (!name) return;
      const k = name.toLowerCase();
      if (!map.has(k)) {
        map.set(k, {
          key: k,
          uid: m.senderUid,
          name,
          active: true,
          role: m.role === 'admin' ? 'admin' : 'member',
          totalPayable: 0,
          refundCredit: 0,
          status: 'settled',
          whatsapp: '',
          photoDataUrl: '',
          upiId: '',
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      if (a.role === 'admin' && b.role !== 'admin') return -1;
      if (b.role === 'admin' && a.role !== 'admin') return 1;
      return a.name.localeCompare(b.name);
    });
  }, [summary?.rows, roomMembers, currentUserName, isAdmin, upiSettings?.upiId, safeMessages]);

  const pinnedMessages = useMemo(
    () => safeMessages.filter((m) => m.pinned),
    [safeMessages]
  );

  const filterCounts = useMemo(() => {
    let bills = 0;
    let polls = 0;
    let media = 0;
    safeMessages.forEach((m) => {
      if (m.messageType === 'bill_card' || m.messageType === 'upi_nudge' || m.billMeta) bills += 1;
      if (m.messageType === 'poll' || m.poll) polls += 1;
      if (m.imageUrl || m.messageType === 'image') media += 1;
    });
    return {
      all: safeMessages.length,
      pinned: pinnedMessages.length,
      bills,
      polls,
      media,
    };
  }, [safeMessages, pinnedMessages.length]);

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return safeMessages.filter((m) => {
      if (filterMode === 'pinned' && !m.pinned) return false;
      if (
        filterMode === 'bills' &&
        m.messageType !== 'bill_card' &&
        m.messageType !== 'upi_nudge' &&
        !m.billMeta
      ) {
        return false;
      }
      if (filterMode === 'polls' && m.messageType !== 'poll' && !m.poll) return false;
      if (filterMode === 'media' && !m.imageUrl && m.messageType !== 'image') return false;

      if (!q) return true;
      const hay = [
        m.text,
        m.senderName,
        m.poll?.question,
        m.billMeta?.title,
        m.billMeta?.payerName,
        m.billMeta?.splitNote,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [safeMessages, filterMode, searchQuery]);

  const pendingRows = useMemo(
    () =>
      (Array.isArray(summary?.rows) ? summary.rows : []).filter(
        (r) => r.active && r.totalPayable > 0 && r.status !== 'paid'
      ),
    [summary?.rows]
  );

  const recentSharedExpenses = useMemo(
    () =>
      (Array.isArray(cycle?.expenses) ? cycle.expenses : [])
        .slice()
        .reverse()
        .slice(0, 8),
    [cycle?.expenses]
  );

  useEffect(() => {
    if (drawerTab === 'chat' && isAtBottom && filterMode === 'all' && !searchQuery && feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [drawerTab, safeMessages.length, isAtBottom, filterMode, searchQuery]);

  useEffect(() => {
    if (!chatNotice) return;
    const t = setTimeout(() => setChatNotice(''), 2800);
    return () => clearTimeout(t);
  }, [chatNotice]);

  useEffect(() => {
    if (!confirmDeleteId) return;
    const t = setTimeout(() => setConfirmDeleteId(null), 3200);
    return () => clearTimeout(t);
  }, [confirmDeleteId]);

  useEffect(() => {
    if (!highlightedMsgId) return;
    const t = setTimeout(() => setHighlightedMsgId(null), 1800);
    return () => clearTimeout(t);
  }, [highlightedMsgId]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (lightboxImage) {
          setLightboxImage(null);
        } else if (openReactionPickerId) {
          setOpenReactionPickerId(null);
        } else if (showMentionMenu) {
          setShowMentionMenu(false);
        } else {
          onClose?.();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxImage, openReactionPickerId, showMentionMenu, onClose]);

  useEffect(() => {
    return () => {
      if (pendingPhotoPreview && pendingPhotoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(pendingPhotoPreview);
      }
    };
  }, [pendingPhotoPreview]);

  const handleFeedScroll = () => {
    const el = feedRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setIsAtBottom(distanceFromBottom < 80);
  };

  const scrollToMessage = (msgId) => {
    setDrawerTab('chat');
    const scrollFn = () => {
      const node = msgRefs.current[msgId];
      const feed = feedRef.current;
      if (node && feed) {
        feed.scrollTo({ top: Math.max(0, node.offsetTop - 24), behavior: 'smooth' });
        setHighlightedMsgId(msgId);
      }
    };
    if (msgRefs.current[msgId] && filterMode === 'all' && !searchQuery) {
      scrollFn();
    } else {
      setFilterMode('all');
      setSearchQuery('');
      setTimeout(scrollFn, 90);
    }
  };

  const handleCopyUpi = (val) => {
    if (!val) return;
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedUpiId(val);
    setChatNotice(`Copied UPI ID: ${val}`);
    setTimeout(() => setCopiedUpiId(''), 1800);
  };

  const insertTokenToDraft = (token) => {
    setDrawerTab('chat');
    setDraftText((prev) => (prev ? `${prev.trimEnd()} ${token} ` : `${token} `));
    setShowMentionMenu(false);
    setTimeout(() => textareaRef.current?.focus(), 30);
  };

  const handleSubmitText = async (e) => {
    e?.preventDefault();
    if (!canChat || sending) return;
    const clean = draftText.trim();
    if (!clean) return;
    setChatError('');
    setSending(true);
    try {
      if (editingMsg && onEditMessage) {
        await onEditMessage(editingMsg.id, clean);
        setEditingMsg(null);
        setDraftText('');
        setChatNotice('Message updated.');
      } else if (onSendMessage) {
        await onSendMessage({
          text: clean,
          messageType: isAdmin && sendAsNotice ? 'announcement' : 'text',
          replyTo: replyingTo,
          pinned: Boolean(isAdmin && sendAsNotice && pinSentNotice),
        });
        setDraftText('');
        setReplyingTo(null);
        setSendAsNotice(false);
        setIsAtBottom(true);
      }
    } catch (err) {
      setChatError(err?.message || 'Message send failed. Check connection.');
    } finally {
      setSending(false);
    }
  };

  const handleComposerKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmitText();
    }
  };

  const handleSendPoll = async (e) => {
    e.preventDefault();
    if (!canChat || !onSendMessage || sending) return;
    const q = pollQuestion.trim();
    const validOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (!q || validOpts.length < 2) {
      setChatError('Poll ke liye question aur kam se kam 2 options likhein.');
      return;
    }
    setChatError('');
    setSending(true);
    try {
      await onSendMessage({
        text: q,
        messageType: 'poll',
        replyTo: replyingTo,
        poll: {
          question: q,
          options: validOpts.map((txt, idx) => ({
            id: `opt_${Date.now()}_${idx + 1}`,
            text: txt,
            votes: [],
          })),
          closed: false,
          multiple: pollMultiple,
        },
      });
      setPollQuestion('');
      setPollOptions(['', '']);
      setPollMultiple(false);
      setReplyingTo(null);
      setShowRichComposer(false);
      setChatNotice('Live poll shared.');
      setIsAtBottom(true);
    } catch (err) {
      setChatError(err?.message || 'Poll send failed.');
    } finally {
      setSending(false);
    }
  };

  const handleSelectExistingExpense = (expId) => {
    setSelectedExistingExpId(expId);
    const exp = recentSharedExpenses.find((x) => x.id === expId);
    if (!exp) return;
    setBillTitle(exp.note || 'Shared Expense');
    setBillAmount(String(exp.amount || ''));
    setBillSplitNote(
      exp.paidBy
        ? `Paid by ${exp.paidBy} • ${exp.type === 'personal' ? `For ${exp.member}` : 'Shared Shop'}`
        : exp.type === 'personal'
        ? `Personal Udhaar (${exp.member || 'Member'})`
        : 'Shared Shop Bill'
    );
  };

  const handleSendBillCard = async (e) => {
    e.preventDefault();
    if (!canChat || !onSendMessage || sending) return;
    const amountNum = Number(billAmount);
    if (!billTitle.trim() || !Number.isFinite(amountNum) || amountNum <= 0) {
      setChatError('Bill title aur valid ₹ amount daalein.');
      return;
    }
    setChatError('');
    setSending(true);
    try {
      await onSendMessage({
        text: billCaption.trim() || `${billTitle.trim()} — ₹${formatINR(amountNum)}`,
        messageType: 'bill_card',
        replyTo: replyingTo,
        billMeta: {
          title: billTitle.trim(),
          amount: amountNum,
          category: selectedExistingExpId ? 'logged_expense' : 'bill_request',
          payerName: currentUserName,
          upiId: upiSettings?.upiId || '',
          splitNote: billSplitNote.trim() || 'Shared Room Expense',
          ...(selectedExistingExpId ? { expenseId: selectedExistingExpId } : {}),
          ...(cycle?.id ? { cycleId: cycle.id } : {}),
        },
      });
      setBillTitle('');
      setBillAmount('');
      setBillCaption('');
      setSelectedExistingExpId('');
      setReplyingTo(null);
      setShowRichComposer(false);
      setChatNotice('Bill card shared.');
      setIsAtBottom(true);
    } catch (err) {
      setChatError(err?.message || 'Could not share bill card.');
    } finally {
      setSending(false);
    }
  };

  const handleSendUpiNudge = async (e) => {
    e.preventDefault();
    if (!canChat || !onSendMessage || sending) return;
    const totalDue = pendingRows.reduce((s, r) => s + Number(r.totalPayable || 0), 0);
    const pendingNames = pendingRows
      .map((r) => `${r.name} (₹${formatINR(r.totalPayable)})`)
      .join(', ');
    const defaultNote = pendingRows.length
      ? `${cycle?.monthLabel || 'Current Month'} pending: ${pendingNames}`
      : `${cycle?.monthLabel || 'Current Month'} Room Khata Update`;
    const customMsg = nudgeMessage.trim() || 'Please clear your pending RoomKhata share via UPI 🙏';

    setChatError('');
    setSending(true);
    try {
      await onSendMessage({
        text: customMsg,
        messageType: 'upi_nudge',
        billMeta: {
          title: `${cycle?.monthLabel || 'Monthly'} Settlement Reminder`,
          amount: totalDue,
          category: 'upi_nudge',
          payerName: currentUserName,
          upiId: upiSettings?.upiId || '',
          splitNote: defaultNote.slice(0, 160),
          ...(cycle?.id ? { cycleId: cycle.id } : {}),
        },
      });
      setNudgeMessage('');
      setShowRichComposer(false);
      setChatNotice('UPI settlement reminder sent.');
      setIsAtBottom(true);
    } catch (err) {
      setChatError(err?.message || 'Failed to send UPI nudge.');
    } finally {
      setSending(false);
    }
  };

  const handlePickPhotoFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setChatError('Image size 6MB se kam rakhein.');
      return;
    }
    setChatError('');
    setPendingPhotoFile(file);
    const previewUrl = URL.createObjectURL(file);
    setPendingPhotoPreview(previewUrl);
  };

  const handleSendPhoto = async (e) => {
    e.preventDefault();
    if (!canChat || !onSendMessage || uploadingPhoto || !pendingPhotoFile) return;
    setChatError('');
    setUploadingPhoto(true);
    try {
      if (!onUploadImage) {
        throw new Error('Image uploader is unavailable right now.');
      }
      const secureUrl = await onUploadImage(pendingPhotoFile);
      await onSendMessage({
        text: photoCaption.trim(),
        messageType: 'image',
        imageUrl: secureUrl,
        replyTo: replyingTo,
      });
      setPendingPhotoFile(null);
      setPendingPhotoPreview('');
      setPhotoCaption('');
      setReplyingTo(null);
      setShowRichComposer(false);
      setChatNotice('Photo / receipt sent.');
      setIsAtBottom(true);
    } catch (err) {
      setChatError(err?.message || 'Image upload failed. Please retry.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleLogBillToKhata = (msg) => {
    if (!isAdmin || !onQuickLogExpense || !msg?.billMeta) return;
    onQuickLogExpense({
      type: 'shared_shop',
      note: msg.billMeta.title || 'Chat Shared Bill',
      amount: Number(msg.billMeta.amount || 0),
      paidBy: msg.billMeta.payerName || msg.senderName || '',
      date: new Date(msg.createdAtMs || Date.now()).toISOString().slice(0, 10),
    });
    setLoggedBillMsgIds((prev) => ({ ...prev, [msg.id]: true }));
    setChatNotice(`Logged ₹${formatINR(msg.billMeta.amount)} to ${cycle?.monthLabel || 'current cycle'}.`);
  };

  const latestPin = pinnedMessages[pinnedMessages.length - 1] || null;

  return (
    <>
      <div
        className="rk-drawer-backdrop"
        style={{ zIndex: 1075 }}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`rk-drawer rk-chat-drawer p-0 ${isExpandedWidth ? 'expanded' : ''}`}
        style={{ zIndex: 1080 }}
        role="dialog"
        aria-label="Room Group Chat Studio"
      >
        {/* Drawer Header */}
        <div className="rk-modal-header-clean p-2 px-3 d-flex align-items-center justify-content-between gap-2 flex-shrink-0">
          <div className="d-flex align-items-center gap-2 min-w-0 flex-grow-1 overflow-hidden">
            <span
              className="rk-section-icon flex-shrink-0"
              style={{ width: 34, height: 34 }}
            >
              <ChatIcon size={17} />
            </span>
            <div className="min-w-0 flex-grow-1 overflow-hidden">
              <div className="d-flex align-items-center gap-1 min-w-0">
                <span className="fw-bold small text-truncate">{roomName || 'Room'} Chat</span>
                <SectionInfoButton guideKey="room_chat_studio" size={13} />
                <span className="rk-badge-mint flex-shrink-0 text-nowrap" style={{ fontSize: '0.6rem', padding: '1px 6px' }}>
                  <span className="rk-sync-dot-pulse me-1" /> Live
                </span>
              </div>
              <small className="rk-muted tabular-nums d-block text-truncate" style={{ fontSize: '0.7rem' }}>
                {roommateRoster.length} members • {safeMessages.length} msg{safeMessages.length === 1 ? '' : 's'}
              </small>
            </div>
          </div>

          <div className="d-flex align-items-center gap-1 flex-shrink-0">
            <button
              type="button"
              className={`btn btn-sm ${drawerTab === 'chat' && showSearchBar ? 'rk-btn-brand' : 'rk-btn-hud-outline'} px-2`}
              style={{ minHeight: 32 }}
              onClick={() => {
                setDrawerTab('chat');
                setShowSearchBar((s) => !s);
              }}
              title="Search messages"
              aria-label="Search messages"
            >
              <SearchIcon size={14} />
            </button>

            <button
              type="button"
              className={`btn btn-sm ${drawerTab === 'roster' ? 'rk-btn-cyan' : 'rk-btn-hud-outline'} px-2 d-inline-flex align-items-center gap-1`}
              style={{ minHeight: 32 }}
              onClick={() => setDrawerTab((t) => (t === 'chat' ? 'roster' : 'chat'))}
              title="Roommates & UPI Directory"
              aria-label="Roommates and UPI details"
            >
              <UsersIcon size={14} />
              <span className="small fw-semibold tabular-nums">{roommateRoster.length}</span>
            </button>

            <button
              type="button"
              className="btn btn-sm rk-btn-hud-outline px-2 d-none d-sm-inline-flex"
              style={{ minHeight: 32 }}
              onClick={() => setIsExpandedWidth((w) => !w)}
              title={isExpandedWidth ? 'Compact Width' : 'Wide View'}
              aria-label={isExpandedWidth ? 'Compact drawer width' : 'Expand drawer width'}
            >
              <OutflowIcon size={14} />
            </button>

            <button
              type="button"
              className="rk-topbar-btn justify-content-center px-2"
              style={{ width: 32, height: 32 }}
              onClick={onClose}
              aria-label="Close chat"
            >
              <CloseIcon size={15} />
            </button>
          </div>
        </div>

        {/* Filter Chips + Search Bar + Pinned Notice (Chat tab only) */}
        {drawerTab === 'chat' && (
          <div className="px-3 py-2 border-bottom flex-shrink-0 d-flex flex-column gap-2" style={{ borderColor: 'var(--rk-border)', background: 'var(--rk-surface)' }}>
            <div className="rk-hscroll-pills">
              {CHAT_FILTERS.map((f) => {
                const count = filterCounts[f.id] || 0;
                const active = filterMode === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    className={`rk-chat-filter-chip ${active ? 'active' : ''}`}
                    style={{ fontSize: '0.73rem', padding: '4px 10px' }}
                    onClick={() => setFilterMode(f.id)}
                  >
                    <span>{f.label}</span>
                    {count > 0 && <span className="opacity-75 tabular-nums">({count})</span>}
                  </button>
                );
              })}
            </div>

            {showSearchBar && (
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-transparent" style={{ borderColor: 'var(--rk-border)' }}>
                  <SearchIcon size={13} />
                </span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search messages, polls, bills..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                  >
                    <CloseIcon size={13} />
                  </button>
                )}
              </div>
            )}

            {latestPin && (
              <div className="rk-chat-pinned-bar p-1 px-2 rounded-3 d-flex align-items-center justify-content-between gap-2 overflow-hidden min-w-0">
                <button
                  type="button"
                  className="btn btn-link p-0 text-start text-decoration-none d-flex align-items-center gap-2 min-w-0 flex-grow-1 overflow-hidden"
                  onClick={() => scrollToMessage(latestPin.id)}
                >
                  <span className="rk-badge-gold flex-shrink-0 text-nowrap" style={{ fontSize: '0.62rem', padding: '2px 7px' }}>
                    <PinIcon size={11} /> Pin
                  </span>
                  <span className="small fw-semibold text-truncate d-block flex-grow-1 min-w-0" style={{ color: 'var(--rk-text)', fontSize: '0.76rem' }}>
                    {latestPin.senderName}: {latestPin.poll?.question || latestPin.billMeta?.title || latestPin.text || 'Pinned Photo'}
                  </span>
                </button>
                {isAdmin && onTogglePin && (
                  <button
                    type="button"
                    className="btn btn-sm rk-btn-hud-outline py-0 px-1 flex-shrink-0"
                    onClick={() => onTogglePin(latestPin, false)}
                    title="Unpin"
                    aria-label="Unpin message"
                  >
                    <PinOffIcon size={12} />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Notice / Error Alert Strip */}
        {(chatError || chatNotice) && (
          <div
            className="mx-3 mt-2 p-2 px-3 rounded-3 d-flex align-items-center justify-content-between gap-2 small fw-semibold flex-shrink-0"
            style={{
              backgroundColor: chatError ? 'var(--rk-danger-soft)' : 'var(--rk-mint-soft)',
              color: chatError ? 'var(--rk-danger)' : 'var(--rk-mint)',
              border: `1px solid ${chatError ? 'var(--rk-danger)' : 'var(--rk-mint)'}`,
              fontSize: '0.76rem',
            }}
          >
            <span>{chatError || chatNotice}</span>
            <button
              type="button"
              className="btn btn-link p-0"
              style={{ color: 'inherit' }}
              onClick={() => {
                setChatError('');
                setChatNotice('');
              }}
              aria-label="Dismiss notification"
            >
              <CloseIcon size={13} />
            </button>
          </div>
        )}

        {/* Drawer Body */}
        {drawerTab === 'roster' ? (
          <div className="flex-grow-1 p-3 d-flex flex-column gap-3" style={{ overflowY: 'auto', minHeight: 0 }}>
            <div className="rk-chat-roster-card p-3 rounded-3">
              <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                <div className="min-w-0">
                  <div className="fw-bold small text-truncate">{roomName || 'My RoomKhata'}</div>
                  <small className="rk-muted" style={{ fontSize: '0.72rem' }}>
                    {cycle?.monthLabel || 'Active Month'}
                  </small>
                </div>
                <button
                  type="button"
                  className="btn btn-sm rk-btn-hud-outline flex-shrink-0"
                  onClick={() => setDrawerTab('chat')}
                >
                  Back to Chat
                </button>
              </div>

              {upiSettings?.upiId && (
                <div
                  className="p-2 rounded-3 d-flex align-items-center justify-content-between gap-2 mt-2"
                  style={{
                    backgroundColor: 'var(--rk-surface)',
                    border: '1px solid var(--rk-border)',
                  }}
                >
                  <div className="min-w-0">
                    <div className="rk-muted" style={{ fontSize: '0.68rem' }}>Room UPI Handle</div>
                    <div className="fw-semibold small text-truncate">{upiSettings.upiId}</div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm rk-btn-hud-outline px-2 py-1 flex-shrink-0"
                    onClick={() => handleCopyUpi(upiSettings.upiId)}
                    title="Copy UPI ID"
                  >
                    {copiedUpiId === upiSettings.upiId ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                  </button>
                </div>
              )}

              {onNavigate && (
                <div className="d-flex gap-2 mt-2">
                  <button
                    type="button"
                    className="btn btn-sm rk-btn-hud-outline flex-fill"
                    onClick={() => onNavigate('/settlements')}
                  >
                    <LedgerIcon size={13} /> Ledger
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm rk-btn-hud-outline flex-fill"
                    onClick={() => onNavigate('/pdf-studio')}
                  >
                    <QrIcon size={13} /> UPI Slips
                  </button>
                </div>
              )}
            </div>

            <div className="d-flex flex-column gap-2">
              <div className="d-flex align-items-center justify-content-between px-1">
                <span className="rk-rail-group-title m-0">Roommates ({roommateRoster.length})</span>
                <small className="rk-muted" style={{ fontSize: '0.72rem' }}>Tap @ to mention</small>
              </div>

              {roommateRoster.length === 0 ? (
                <div className="rk-chat-roster-card p-3 rounded-3 text-center rk-muted small">
                  Add roommates in Add Expense → Rent &amp; Roster to tag &amp; split bills here.
                </div>
              ) : (
                roommateRoster.map((member) => {
                  const tone = getAvatarTone(member.name);
                  const cleanFirst = member.name.split(/\s+/)[0] || member.name;
                  const waDigits = String(member.whatsapp || '').replace(/\D/g, '');
                  const waUrl = waDigits
                    ? `https://wa.me/${waDigits.length === 10 ? `91${waDigits}` : waDigits}?text=${encodeURIComponent(
                        `Hi ${member.name}, RoomKhata (${cycle?.monthLabel || 'Month'}) check kar lena.`
                      )}`
                    : '';

                  return (
                    <div key={member.key} className="rk-chat-member-row p-2 px-3 rounded-3">
                      <div className="d-flex align-items-center gap-2 min-w-0 flex-grow-1">
                        <div
                          className="rk-avatar-ring flex-shrink-0"
                          style={{
                            width: 34,
                            height: 34,
                            background: member.photoDataUrl ? 'transparent' : tone.bg,
                            color: tone.fg,
                            fontSize: '0.82rem',
                          }}
                        >
                          {member.photoDataUrl ? (
                            <img src={member.photoDataUrl} alt={member.name} className="w-100 h-100 object-fit-cover" />
                          ) : (
                            member.name.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0 flex-grow-1">
                          <div className="d-flex align-items-center gap-1 flex-wrap">
                            <span className="fw-semibold small text-truncate">{member.name}</span>
                            {member.role === 'admin' && (
                              <span className="rk-badge-indigo" style={{ fontSize: '0.58rem', padding: '1px 5px' }}>
                                HEAD
                              </span>
                            )}
                            {member.isSelf && (
                              <span className="rk-badge-cyan" style={{ fontSize: '0.58rem', padding: '1px 5px' }}>
                                YOU
                              </span>
                            )}
                          </div>
                          <div className="mt-1">
                            {!member.active ? (
                              <small className="rk-muted" style={{ fontSize: '0.7rem' }}>Inactive</small>
                            ) : member.refundCredit > 0 ? (
                              <small className="fw-semibold tabular-nums" style={{ fontSize: '0.72rem', color: 'var(--rk-cyan)' }}>
                                Refund ₹{formatINR(member.refundCredit)}
                              </small>
                            ) : member.status === 'paid' || member.totalPayable === 0 ? (
                              <small className="fw-semibold" style={{ fontSize: '0.72rem', color: 'var(--rk-mint)' }}>
                                Settled ✓
                              </small>
                            ) : (
                              <small className="fw-semibold tabular-nums" style={{ fontSize: '0.72rem', color: 'var(--rk-danger)' }}>
                                Due ₹{formatINR(member.totalPayable)}
                              </small>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="d-flex align-items-center gap-1 flex-shrink-0">
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-sm rk-btn-hud-outline px-2 py-1"
                            title={`WhatsApp ${member.name}`}
                            aria-label={`WhatsApp ${member.name}`}
                          >
                            <PhoneIcon size={12} />
                          </a>
                        )}
                        <button
                          type="button"
                          className="btn btn-sm rk-btn-hud-outline px-2 py-1"
                          onClick={() => insertTokenToDraft(`@${cleanFirst}`)}
                          title={`Mention @${cleanFirst}`}
                          aria-label={`Mention @${cleanFirst}`}
                        >
                          <AtSignIcon size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Chat Feed */}
            <div
              ref={feedRef}
              onScroll={handleFeedScroll}
              className="rk-chat-feed p-3 flex-grow-1 position-relative"
            >
              {!canChat && (
                <div
                  className="p-2 px-3 rounded-3 mb-2 d-flex flex-wrap align-items-center justify-content-between gap-2 small"
                  style={{
                    backgroundColor: 'var(--rk-gold-soft)',
                    border: '1px solid rgba(245, 158, 11, 0.35)',
                    color: 'var(--rk-gold-text)',
                  }}
                >
                  <span className="fw-semibold">Sign in to post messages, vote &amp; share receipts.</span>
                  {onOpenAuth && (
                    <button
                      type="button"
                      className="btn btn-sm rk-btn-brand py-1 px-2"
                      onClick={() => {
                        onClose?.();
                        onOpenAuth();
                      }}
                    >
                      Sign In
                    </button>
                  )}
                </div>
              )}

              {filteredMessages.length === 0 ? (
                <div className="text-center py-4 my-auto px-2">
                  <div
                    className="rk-section-icon mx-auto mb-3"
                    style={{ width: 46, height: 46, backgroundColor: 'var(--rk-cyan-soft)', color: 'var(--rk-cyan)' }}
                  >
                    <ChatIcon size={22} />
                  </div>
                  <div className="fw-bold small mb-1">
                    {safeMessages.length === 0 ? 'Start Room Discussion' : 'No matching messages'}
                  </div>
                  <p className="rk-muted small mb-3">
                    {safeMessages.length === 0
                      ? 'Ask dinner poll, drop rashan bills, share receipt photos, or send 1-tap UPI nudges!'
                      : 'Clear filters to view all room messages.'}
                  </p>
                  {safeMessages.length > 0 ? (
                    <button
                      type="button"
                      className="btn btn-sm rk-btn-hud-outline"
                      onClick={() => {
                        setFilterMode('all');
                        setSearchQuery('');
                      }}
                    >
                      Reset Filters
                    </button>
                  ) : (
                    canChat && (
                      <div className="d-flex justify-content-center gap-2 flex-wrap">
                        <button
                          type="button"
                          className="btn btn-sm rk-btn-hud-outline"
                          onClick={() => {
                            setRichTab('poll');
                            setShowRichComposer(true);
                          }}
                        >
                          <PollIcon size={13} /> Poll
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm rk-btn-hud-outline"
                          onClick={() => {
                            setRichTab('bill');
                            setShowRichComposer(true);
                          }}
                        >
                          <ReceiptIcon size={13} /> Bill Card
                        </button>
                      </div>
                    )
                  )}
                </div>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {filteredMessages.map((msg, idx) => {
                    const prevMsg = idx > 0 ? filteredMessages[idx - 1] : null;
                    const showDayDivider =
                      !prevMsg || getDayKey(prevMsg.createdAtMs) !== getDayKey(msg.createdAtMs);
                    const isSameAuthorGrouped =
                      !showDayDivider &&
                      prevMsg &&
                      prevMsg.senderUid === msg.senderUid &&
                      Math.abs((msg.createdAtMs || 0) - (prevMsg.createdAtMs || 0)) < 5 * 60 * 1000 &&
                      msg.messageType !== 'announcement';

                    const isMine = Boolean(currentUid && msg.senderUid === currentUid);
                    const tone = getAvatarTone(msg.senderName || 'M');
                    const reactionsMap =
                      msg.reactions && typeof msg.reactions === 'object' ? msg.reactions : {};
                    const reactionEntries = Object.entries(reactionsMap).filter(
                      ([, list]) => Array.isArray(list) && list.length > 0
                    );

                    const pollObj = msg.poll;
                    const totalPollVotes = pollObj?.options
                      ? pollObj.options.reduce(
                          (sum, o) => sum + (Array.isArray(o.votes) ? o.votes.length : 0),
                          0
                        )
                      : 0;

                    const billMeta = msg.billMeta;
                    const upiDeepLink =
                      billMeta?.upiId && Number(billMeta?.amount || 0) > 0
                        ? `upi://pay?pa=${encodeURIComponent(billMeta.upiId)}&pn=${encodeURIComponent(
                            billMeta.payerName || roomName || 'RoomKhata'
                          )}&am=${Number(billMeta.amount).toFixed(2)}&cu=INR&tn=${encodeURIComponent(
                            billMeta.title || 'RoomKhata Split'
                          )}`
                        : '';

                    return (
                      <div
                        key={msg.id}
                        ref={(el) => {
                          if (el) msgRefs.current[msg.id] = el;
                        }}
                      >
                        {showDayDivider && (
                          <div className="d-flex justify-content-center my-2">
                            <span className="rk-chat-date-pill">{formatDayLabel(msg.createdAtMs)}</span>
                          </div>
                        )}

                        <div
                          className={`rk-chat-row d-flex gap-2 ${
                            isMine ? 'justify-content-end' : 'justify-content-start'
                          } ${highlightedMsgId === msg.id ? 'rk-chat-highlighted' : ''}`}
                        >
                          {!isMine && (
                            <div
                              className="rk-avatar-ring flex-shrink-0 align-self-start"
                              style={{
                                width: 28,
                                height: 28,
                                fontSize: '0.72rem',
                                background: tone.bg,
                                color: tone.fg,
                                opacity: isSameAuthorGrouped ? 0 : 1,
                                visibility: isSameAuthorGrouped ? 'hidden' : 'visible',
                              }}
                            >
                              {(msg.senderName || 'M').charAt(0).toUpperCase()}
                            </div>
                          )}

                          <div
                            className={`rk-chat-bubble-wrap d-flex flex-column ${
                              isMine ? 'align-items-end' : 'align-items-start'
                            }`}
                          >
                            {!isSameAuthorGrouped && (
                              <div className="d-flex align-items-center gap-1 mb-1 px-1 flex-wrap">
                                <span className="fw-semibold" style={{ fontSize: '0.72rem' }}>
                                  {isMine ? 'You' : msg.senderName || 'Member'}
                                </span>
                                {msg.role === 'admin' && (
                                  <span className="rk-badge-indigo" style={{ fontSize: '0.56rem', padding: '1px 5px' }}>
                                    HEAD
                                  </span>
                                )}
                                {msg.pinned && (
                                  <span className="rk-badge-gold" style={{ fontSize: '0.56rem', padding: '1px 5px' }}>
                                    <PinIcon size={9} /> Pinned
                                  </span>
                                )}
                              </div>
                            )}

                            <div
                              className={`rk-chat-bubble ${
                                msg.messageType === 'announcement'
                                  ? 'rk-chat-bubble-notice'
                                  : isMine
                                  ? 'rk-chat-bubble-mine'
                                  : 'rk-chat-bubble-other'
                              }`}
                            >
                              {msg.messageType === 'announcement' && (
                                <div className="d-flex align-items-center gap-1 mb-1 fw-bold" style={{ fontSize: '0.7rem' }}>
                                  <MegaphoneIcon size={12} />
                                  <span>Official Room Notice</span>
                                </div>
                              )}

                              {msg.replyTo?.id && (
                                <button
                                  type="button"
                                  className="rk-chat-quote w-100 text-start mb-2"
                                  onClick={() => scrollToMessage(msg.replyTo.id)}
                                >
                                  <div className="fw-bold text-truncate" style={{ fontSize: '0.68rem' }}>
                                    {msg.replyTo.senderName || 'Member'}
                                  </div>
                                  <div className="text-truncate opacity-75" style={{ fontSize: '0.72rem' }}>
                                    {msg.replyTo.text}
                                  </div>
                                </button>
                              )}

                              {msg.imageUrl && (
                                <div className="mb-2">
                                  <button
                                    type="button"
                                    className="btn p-0 border-0 rounded-3 overflow-hidden d-block rk-chat-img-btn"
                                    onClick={() =>
                                      setLightboxImage({
                                        url: msg.imageUrl,
                                        caption: msg.text || `Shared by ${msg.senderName}`,
                                      })
                                    }
                                  >
                                    <img
                                      src={msg.imageUrl}
                                      alt={msg.text || 'Shared room receipt'}
                                      className="rk-chat-img"
                                    />
                                  </button>
                                </div>
                              )}

                              {pollObj && Array.isArray(pollObj.options) && (
                                <div className="rk-chat-poll-card mb-2">
                                  <div className="d-flex align-items-start justify-content-between gap-2 mb-2">
                                    <div className="fw-bold small d-flex align-items-start gap-1 min-w-0 flex-grow-1">
                                      <PollIcon size={14} className="flex-shrink-0 mt-1" />
                                      <span>{pollObj.question}</span>
                                    </div>
                                    <span className="rk-tag-chip flex-shrink-0 text-nowrap" style={{ fontSize: '0.62rem', padding: '1px 6px' }}>
                                      {pollObj.closed ? 'Closed' : pollObj.multiple ? 'Multi' : 'Poll'}
                                    </span>
                                  </div>

                                  <div className="d-flex flex-column gap-1">
                                    {pollObj.options.map((opt) => {
                                      const votes = Array.isArray(opt.votes) ? opt.votes : [];
                                      const pct =
                                        totalPollVotes > 0
                                          ? Math.round((votes.length / totalPollVotes) * 100)
                                          : 0;
                                      const hasVoted = Boolean(currentUid && votes.includes(currentUid));

                                      return (
                                        <button
                                          key={opt.id}
                                          type="button"
                                          disabled={!canChat || pollObj.closed}
                                          className={`rk-chat-poll-opt ${hasVoted ? 'voted' : ''}`}
                                          onClick={() => onVotePoll && onVotePoll(msg, opt.id)}
                                        >
                                          <span
                                            className="rk-chat-poll-fill"
                                            style={{ width: `${pct}%` }}
                                            aria-hidden="true"
                                          />
                                          <span className="rk-chat-poll-opt-inner d-flex align-items-center justify-content-between gap-2">
                                            <span className="d-flex align-items-center gap-1 min-w-0 flex-grow-1 overflow-hidden">
                                              {hasVoted && <CheckIcon size={12} className="flex-shrink-0" />}
                                              <span className="text-truncate d-block flex-grow-1 min-w-0">{opt.text}</span>
                                            </span>
                                            <span className="tabular-nums fw-bold flex-shrink-0 text-nowrap" style={{ fontSize: '0.7rem' }}>
                                              {pct}% ({votes.length})
                                            </span>
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>

                                  <div className="d-flex align-items-center justify-content-between gap-2 mt-2 pt-1 opacity-75" style={{ fontSize: '0.68rem' }}>
                                    <span className="tabular-nums">
                                      {totalPollVotes} vote{totalPollVotes === 1 ? '' : 's'}
                                    </span>
                                    {(isAdmin || isMine) && onClosePoll && (
                                      <button
                                        type="button"
                                        className="btn btn-link p-0 fw-semibold text-decoration-none"
                                        style={{ fontSize: '0.68rem', color: 'inherit' }}
                                        onClick={() => onClosePoll(msg, !pollObj.closed)}
                                      >
                                        {pollObj.closed ? 'Reopen Poll' : 'Close Poll'}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}

                              {billMeta && (
                                <div className="rk-chat-bill-card mb-2">
                                  <div className="d-flex align-items-start justify-content-between gap-2 mb-1">
                                    <div className="min-w-0">
                                      <div className="fw-bold small d-flex align-items-center gap-1">
                                        {msg.messageType === 'upi_nudge' ? (
                                          <QrIcon size={13} />
                                        ) : (
                                          <ReceiptIcon size={13} />
                                        )}
                                        <span className="text-truncate">{billMeta.title}</span>
                                      </div>
                                      {billMeta.splitNote && (
                                        <div className="opacity-75" style={{ fontSize: '0.7rem' }}>
                                          {billMeta.splitNote}
                                        </div>
                                      )}
                                    </div>
                                    {Number(billMeta.amount || 0) > 0 && (
                                      <span className="fw-bold tabular-nums flex-shrink-0" style={{ fontSize: '0.88rem' }}>
                                        ₹{formatINR(billMeta.amount)}
                                      </span>
                                    )}
                                  </div>

                                  <div className="d-flex flex-wrap gap-1 mt-2">
                                    {upiDeepLink && (
                                      <a
                                        href={upiDeepLink}
                                        className="btn btn-sm rk-btn-emerald py-1 px-2"
                                        style={{ fontSize: '0.7rem' }}
                                      >
                                        Pay UPI
                                      </a>
                                    )}
                                    {billMeta.upiId && (
                                      <button
                                        type="button"
                                        className="btn btn-sm rk-btn-hud-outline py-1 px-2"
                                        style={{ fontSize: '0.7rem' }}
                                        onClick={() => handleCopyUpi(billMeta.upiId)}
                                      >
                                        {copiedUpiId === billMeta.upiId ? 'Copied ✓' : `UPI: ${billMeta.upiId}`}
                                      </button>
                                    )}
                                    {isAdmin &&
                                      msg.messageType === 'bill_card' &&
                                      !billMeta.expenseId &&
                                      Number(billMeta.amount || 0) > 0 &&
                                      onQuickLogExpense && (
                                        <button
                                          type="button"
                                          className="btn btn-sm rk-btn-brand py-1 px-2"
                                          disabled={Boolean(loggedBillMsgIds[msg.id])}
                                          style={{ fontSize: '0.7rem' }}
                                          onClick={() => handleLogBillToKhata(msg)}
                                        >
                                          {loggedBillMsgIds[msg.id] ? 'Logged ✓' : '+ Log in Khata'}
                                        </button>
                                      )}
                                    {onNavigate && (
                                      <button
                                        type="button"
                                        className="btn btn-sm rk-btn-hud-outline py-1 px-2"
                                        style={{ fontSize: '0.7rem' }}
                                        onClick={() => onNavigate('/settlements')}
                                      >
                                        Ledger <ExternalLinkIcon size={10} />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}

                              {msg.text && !(pollObj && msg.text.trim() === pollObj.question.trim()) && (
                                <div className="rk-chat-text">{renderMessageText(msg.text)}</div>
                              )}

                              <div
                                className="d-flex align-items-center justify-content-end gap-1 mt-1 opacity-75"
                                style={{ fontSize: '0.64rem' }}
                              >
                                {msg.editedAtMs && <span>edited</span>}
                                <span className="tabular-nums">{formatMsgTime(msg.createdAtMs)}</span>
                                {isMine && <CheckCheckIcon size={12} />}
                              </div>
                            </div>

                            {reactionEntries.length > 0 && (
                              <div className="d-flex flex-wrap gap-1 mt-1">
                                {reactionEntries.map(([emoji, uids]) => {
                                  const iReacted = Boolean(currentUid && uids.includes(currentUid));
                                  return (
                                    <button
                                      key={emoji}
                                      type="button"
                                      disabled={!canChat}
                                      className={`rk-chat-reaction-pill ${iReacted ? 'active' : ''}`}
                                      onClick={() => onToggleReaction && onToggleReaction(msg, emoji)}
                                    >
                                      <span>{emoji}</span>
                                      <span className="tabular-nums">{uids.length}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {canChat && (
                              <div className="rk-chat-actions d-flex align-items-center gap-1 mt-1 position-relative">
                                <button
                                  type="button"
                                  className="rk-chat-act-btn"
                                  onClick={() =>
                                    setOpenReactionPickerId((cur) => (cur === msg.id ? null : msg.id))
                                  }
                                  title="React"
                                  aria-label="Add reaction"
                                >
                                  <SmileIcon size={13} />
                                </button>

                                <button
                                  type="button"
                                  className="rk-chat-act-btn"
                                  onClick={() => {
                                    setReplyingTo(msg);
                                    setEditingMsg(null);
                                    textareaRef.current?.focus();
                                  }}
                                  title="Reply"
                                  aria-label="Reply to message"
                                >
                                  <ReplyIcon size={13} />
                                </button>

                                {isAdmin && onTogglePin && (
                                  <button
                                    type="button"
                                    className="rk-chat-act-btn"
                                    onClick={() => onTogglePin(msg, !msg.pinned)}
                                    title={msg.pinned ? 'Unpin' : 'Pin Notice'}
                                    aria-label={msg.pinned ? 'Unpin message' : 'Pin message'}
                                  >
                                    {msg.pinned ? <PinOffIcon size={13} /> : <PinIcon size={13} />}
                                  </button>
                                )}

                                {isMine &&
                                  onEditMessage &&
                                  msg.messageType !== 'poll' &&
                                  msg.messageType !== 'bill_card' &&
                                  msg.messageType !== 'upi_nudge' && (
                                    <button
                                      type="button"
                                      className="rk-chat-act-btn"
                                      onClick={() => {
                                        setEditingMsg(msg);
                                        setReplyingTo(null);
                                        setDraftText(msg.text || '');
                                        textareaRef.current?.focus();
                                      }}
                                      title="Edit"
                                      aria-label="Edit message"
                                    >
                                      <EditIcon size={13} />
                                    </button>
                                  )}

                                {(isMine || isAdmin) && onDeleteMessage && (
                                  confirmDeleteId === msg.id ? (
                                    <button
                                      type="button"
                                      className="btn btn-sm rk-btn-danger py-0 px-2"
                                      style={{ fontSize: '0.68rem' }}
                                      onClick={() => {
                                        onDeleteMessage(msg);
                                        setConfirmDeleteId(null);
                                      }}
                                    >
                                      Delete?
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      className="rk-chat-act-btn"
                                      onClick={() => setConfirmDeleteId(msg.id)}
                                      title="Delete"
                                      aria-label="Delete message"
                                    >
                                      <TrashIcon size={13} />
                                    </button>
                                  )
                                )}

                                {openReactionPickerId === msg.id && (
                                  <div className={`rk-chat-emoji-pop ${isMine ? 'right' : 'left'}`}>
                                    {QUICK_REACTIONS.map((emoji) => (
                                      <button
                                        key={emoji}
                                        type="button"
                                        className="rk-chat-emoji-opt"
                                        onClick={() => {
                                          onToggleReaction && onToggleReaction(msg, emoji);
                                          setOpenReactionPickerId(null);
                                        }}
                                      >
                                        {emoji}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {!isAtBottom && safeMessages.length > 0 && (
                <button
                  type="button"
                  className="btn btn-sm rk-btn-cyan rk-chat-jump-btn shadow"
                  onClick={() => {
                    if (feedRef.current) {
                      feedRef.current.scrollTo({ top: feedRef.current.scrollHeight, behavior: 'smooth' });
                    }
                    setIsAtBottom(true);
                  }}
                >
                  ↓ Latest
                </button>
              )}
            </div>

            {/* Rich Tray (Poll / Bill Card / UPI Nudge / Photo) */}
            {showRichComposer && canChat && (
              <div className="rk-chat-rich-tray p-2 p-sm-3 border-top" style={{ borderColor: 'var(--rk-border)' }}>
                <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                  <div className="rk-hscroll-pills flex-grow-1 min-w-0">
                    <button
                      type="button"
                      className={`rk-chat-filter-chip ${richTab === 'poll' ? 'active' : ''}`}
                      onClick={() => setRichTab('poll')}
                    >
                      <PollIcon size={12} /> Poll
                    </button>
                    <button
                      type="button"
                      className={`rk-chat-filter-chip ${richTab === 'bill' ? 'active' : ''}`}
                      onClick={() => setRichTab('bill')}
                    >
                      <ReceiptIcon size={12} /> Bill
                    </button>
                    <button
                      type="button"
                      className={`rk-chat-filter-chip ${richTab === 'nudge' ? 'active' : ''}`}
                      onClick={() => setRichTab('nudge')}
                    >
                      <QrIcon size={12} /> UPI Nudge
                    </button>
                    <button
                      type="button"
                      className={`rk-chat-filter-chip ${richTab === 'photo' ? 'active' : ''}`}
                      onClick={() => setRichTab('photo')}
                    >
                      <ImagePlusIcon size={12} /> Photo
                    </button>
                  </div>
                  <button
                    type="button"
                    className="rk-topbar-btn justify-content-center px-2 flex-shrink-0"
                    style={{ width: 30, height: 30 }}
                    onClick={() => setShowRichComposer(false)}
                    aria-label="Close rich composer"
                  >
                    <CloseIcon size={14} />
                  </button>
                </div>

                {richTab === 'poll' && (
                  <form onSubmit={handleSendPoll} className="d-flex flex-column gap-2">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Ask a question (e.g., Aaj dinner mein kya banega?)"
                      value={pollQuestion}
                      onChange={(e) => setPollQuestion(e.target.value)}
                      maxLength={220}
                      required
                    />
                    <div className="d-flex flex-column gap-1">
                      {pollOptions.map((opt, idx) => (
                        <div key={idx} className="d-flex gap-1">
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            placeholder={`Option ${idx + 1}`}
                            value={opt}
                            maxLength={90}
                            onChange={(e) =>
                              setPollOptions((prev) =>
                                prev.map((x, i) => (i === idx ? e.target.value : x))
                              )
                            }
                            required={idx < 2}
                          />
                          {pollOptions.length > 2 && (
                            <button
                              type="button"
                              className="btn btn-sm rk-btn-hud-outline px-2"
                              onClick={() =>
                                setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                              }
                              aria-label="Remove option"
                            >
                              <CloseIcon size={12} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-1">
                      <div className="d-flex align-items-center gap-2">
                        {pollOptions.length < 6 && (
                          <button
                            type="button"
                            className="btn btn-sm rk-btn-hud-outline"
                            onClick={() => setPollOptions((prev) => [...prev, ''])}
                          >
                            <PlusIcon size={12} /> Add
                          </button>
                        )}
                        <label className="form-check form-check-inline m-0 small">
                          <input
                            type="checkbox"
                            className="form-check-input"
                            checked={pollMultiple}
                            onChange={(e) => setPollMultiple(e.target.checked)}
                          />
                          <span className="form-check-label small rk-muted">Multi</span>
                        </label>
                      </div>
                      <button type="submit" className="btn btn-sm rk-btn-brand px-3" disabled={sending}>
                        {sending ? 'Posting...' : 'Launch Poll'}
                      </button>
                    </div>
                  </form>
                )}

                {richTab === 'bill' && (
                  <form onSubmit={handleSendBillCard} className="d-flex flex-column gap-2">
                    {recentSharedExpenses.length > 0 && (
                      <select
                        className="form-select form-select-sm"
                        value={selectedExistingExpId}
                        onChange={(e) => handleSelectExistingExpense(e.target.value)}
                      >
                        <option value="">— Custom Bill / Split Request —</option>
                        {recentSharedExpenses.map((exp) => (
                          <option key={exp.id} value={exp.id}>
                            {exp.note} • ₹{formatINR(exp.amount)}
                          </option>
                        ))}
                      </select>
                    )}
                    <div className="row g-2">
                      <div className="col-7">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Bill Title"
                          value={billTitle}
                          onChange={(e) => {
                            setSelectedExistingExpId('');
                            setBillTitle(e.target.value);
                          }}
                          maxLength={120}
                          required
                        />
                      </div>
                      <div className="col-5">
                        <input
                          type="number"
                          step="0.01"
                          min="1"
                          className="form-control form-control-sm"
                          placeholder="Amount ₹"
                          value={billAmount}
                          onChange={(e) => setBillAmount(e.target.value)}
                          required
                        />
                      </div>
                      <div className="col-12">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Split note (e.g., Split 4 ways)"
                          value={billSplitNote}
                          onChange={(e) => setBillSplitNote(e.target.value)}
                          maxLength={140}
                        />
                      </div>
                    </div>
                    <div className="d-flex justify-content-end">
                      <button type="submit" className="btn btn-sm rk-btn-brand px-3" disabled={sending}>
                        {sending ? 'Sharing...' : 'Share Bill'}
                      </button>
                    </div>
                  </form>
                )}

                {richTab === 'nudge' && (
                  <form onSubmit={handleSendUpiNudge} className="d-flex flex-column gap-2">
                    <div
                      className="p-2 rounded-3 small"
                      style={{ backgroundColor: 'var(--rk-surface)', border: '1px solid var(--rk-border)', fontSize: '0.74rem' }}
                    >
                      {pendingRows.length > 0 ? (
                        <span className="tabular-nums">
                          <strong>{pendingRows.length} Pending:</strong>{' '}
                          {pendingRows.map((r) => `${r.name} ₹${formatINR(r.totalPayable)}`).join(', ')}
                        </span>
                      ) : (
                        <span className="rk-muted">All active roommates are settled!</span>
                      )}
                    </div>
                    <div className="d-flex gap-2">
                      <input
                        type="text"
                        className="form-control form-control-sm flex-grow-1"
                        placeholder="Reminder message..."
                        value={nudgeMessage}
                        onChange={(e) => setNudgeMessage(e.target.value)}
                        maxLength={240}
                      />
                      <button type="submit" className="btn btn-sm rk-btn-emerald px-3 flex-shrink-0" disabled={sending}>
                        {sending ? '...' : 'Nudge'}
                      </button>
                    </div>
                  </form>
                )}

                {richTab === 'photo' && (
                  <form onSubmit={handleSendPhoto} className="d-flex flex-column gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="d-none"
                      onChange={handlePickPhotoFile}
                    />
                    {!pendingPhotoPreview ? (
                      <button
                        type="button"
                        className="btn btn-sm rk-btn-hud-outline py-3 d-flex align-items-center justify-content-center gap-2"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <UploadIcon size={16} />
                        <span>Upload Receipt / Photo (Max 6MB)</span>
                      </button>
                    ) : (
                      <div className="d-flex align-items-center gap-2">
                        <img
                          src={pendingPhotoPreview}
                          alt="Preview"
                          className="rounded-3 object-fit-cover flex-shrink-0"
                          style={{ width: 58, height: 58, border: '1px solid var(--rk-border)' }}
                        />
                        <div className="flex-grow-1 min-w-0 d-flex flex-column gap-1">
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            placeholder="Photo caption..."
                            value={photoCaption}
                            onChange={(e) => setPhotoCaption(e.target.value)}
                            maxLength={220}
                          />
                          <div className="d-flex justify-content-between gap-2">
                            <button
                              type="button"
                              className="btn btn-sm rk-btn-hud-outline py-0 px-2"
                              onClick={() => {
                                setPendingPhotoFile(null);
                                setPendingPhotoPreview('');
                              }}
                            >
                              Clear
                            </button>
                            <button
                              type="submit"
                              className="btn btn-sm rk-btn-brand py-0 px-3"
                              disabled={uploadingPhoto}
                            >
                              {uploadingPhoto ? 'Uploading...' : 'Send Photo'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </form>
                )}
              </div>
            )}

            {/* Composer Bar */}
            {canChat && (
              <div className="rk-chat-composer p-2 px-3 border-top" style={{ borderColor: 'var(--rk-border)' }}>
                {(replyingTo || editingMsg) && (
                  <div
                    className="d-flex align-items-center justify-content-between gap-2 p-2 rounded-3 mb-2 small"
                    style={{
                      backgroundColor: 'var(--rk-surface-elevated)',
                      borderLeft: '3px solid var(--rk-cyan)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="fw-bold" style={{ fontSize: '0.7rem', color: 'var(--rk-cyan)' }}>
                        {editingMsg
                          ? 'Editing message'
                          : `Replying to ${replyingTo.senderName || 'Member'}`}
                      </div>
                      <div className="text-truncate rk-muted" style={{ fontSize: '0.72rem' }}>
                        {(editingMsg || replyingTo).poll?.question ||
                          (editingMsg || replyingTo).billMeta?.title ||
                          (editingMsg || replyingTo).text ||
                          'Attachment'}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm rk-btn-hud-outline p-1"
                      onClick={() => {
                        setReplyingTo(null);
                        if (editingMsg) {
                          setEditingMsg(null);
                          setDraftText('');
                        }
                      }}
                      aria-label="Cancel reply or edit"
                    >
                      <CloseIcon size={13} />
                    </button>
                  </div>
                )}

                {!editingMsg && !showRichComposer && (
                  <div className="rk-hscroll-pills mb-2">
                    {QUICK_HINGLISH_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        className="rk-chat-quick-chip text-nowrap"
                        onClick={() => insertTokenToDraft(chip)}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}

                {isAdmin && !editingMsg && !showRichComposer && (
                  <div className="d-flex align-items-center gap-3 mb-2">
                    <label className="form-check form-check-inline m-0 d-flex align-items-center gap-1">
                      <input
                        type="checkbox"
                        className="form-check-input m-0"
                        checked={sendAsNotice}
                        onChange={(e) => setSendAsNotice(e.target.checked)}
                      />
                      <span className="small fw-semibold" style={{ fontSize: '0.72rem' }}>
                        <MegaphoneIcon size={12} /> Official Notice
                      </span>
                    </label>
                    {sendAsNotice && (
                      <label className="form-check form-check-inline m-0 d-flex align-items-center gap-1">
                        <input
                          type="checkbox"
                          className="form-check-input m-0"
                          checked={pinSentNotice}
                          onChange={(e) => setPinSentNotice(e.target.checked)}
                        />
                        <span className="small rk-muted" style={{ fontSize: '0.72rem' }}>Auto-Pin</span>
                      </label>
                    )}
                  </div>
                )}

                <form onSubmit={handleSubmitText} className="d-flex align-items-end gap-2 position-relative">
                  <button
                    type="button"
                    className={`btn btn-sm rk-btn-touch px-2 flex-shrink-0 ${
                      showRichComposer ? 'rk-btn-brand' : 'rk-btn-hud-outline'
                    }`}
                    onClick={() => {
                      setShowRichComposer((s) => !s);
                      setShowMentionMenu(false);
                    }}
                    title="Polls, Bill Cards, UPI Nudges & Photos"
                    aria-label="Open attachments and polls"
                  >
                    <PlusIcon size={17} />
                  </button>

                  {roommateRoster.length > 0 && (
                    <div className="position-relative flex-shrink-0">
                      <button
                        type="button"
                        className={`btn btn-sm rk-btn-touch px-2 ${
                          showMentionMenu ? 'rk-btn-cyan' : 'rk-btn-hud-outline'
                        }`}
                        onClick={() => setShowMentionMenu((m) => !m)}
                        title="Mention a Roommate"
                        aria-label="Mention a Roommate"
                      >
                        <AtSignIcon size={15} />
                      </button>

                      {showMentionMenu && (
                        <div className="rk-chat-mention-pop p-2 rounded-3 shadow-lg">
                          <div className="rk-muted fw-bold px-2 pb-1" style={{ fontSize: '0.66rem' }}>
                            TAG ROOMMATE
                          </div>
                          {roommateRoster.map((m) => {
                            const first = m.name.split(/\s+/)[0] || m.name;
                            return (
                              <button
                                key={m.key}
                                type="button"
                                className="rk-chat-mention-item"
                                onClick={() => insertTokenToDraft(`@${first}`)}
                              >
                                <span className="fw-semibold small">{m.name}</span>
                                <small className="rk-muted">@{first}</small>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  <textarea
                    ref={textareaRef}
                    rows={1}
                    className="form-control rk-chat-textarea flex-grow-1"
                    placeholder={editingMsg ? 'Update message...' : 'Type a message...'}
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    onKeyDown={handleComposerKeyDown}
                    disabled={sending}
                    maxLength={2000}
                  />

                  <button
                    type="submit"
                    className="btn rk-btn-brand rk-btn-touch px-3 flex-shrink-0 d-inline-flex align-items-center justify-content-center"
                    disabled={sending || !draftText.trim()}
                    aria-label="Send message"
                  >
                    <SendIcon size={16} />
                  </button>
                </form>
              </div>
            )}
          </>
        )}
      </aside>

      {lightboxImage && (
        <div
          className="rk-chat-lightbox"
          role="dialog"
          aria-label="Image Preview"
          onClick={() => setLightboxImage(null)}
        >
          <div className="rk-chat-lightbox-card p-3 rounded-4" onClick={(e) => e.stopPropagation()}>
            <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
              <span className="small fw-semibold text-truncate text-white">
                {lightboxImage.caption || 'Room Attachment'}
              </span>
              <div className="d-flex align-items-center gap-2">
                <a
                  href={lightboxImage.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-sm rk-btn-hud-outline text-white border-secondary"
                >
                  Open <ExternalLinkIcon size={13} />
                </a>
                <button
                  type="button"
                  className="btn btn-sm rk-btn-danger"
                  onClick={() => setLightboxImage(null)}
                  aria-label="Close image preview"
                >
                  <CloseIcon size={15} />
                </button>
              </div>
            </div>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.caption || 'Preview'}
              className="rk-chat-lightbox-img rounded-3"
            />
          </div>
        </div>
      )}
    </>
  );
}

export default function RoomChatDrawer(props) {
  if (!props.isOpen) return null;
  return <RoomChatDrawerContent {...props} />;
}
