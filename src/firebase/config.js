import { deleteApp, initializeApp } from 'firebase/app';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  linkWithCredential,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  enableIndexedDbPersistence,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId
);

let app = null;
let auth = null;
let db = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);

  setPersistence(auth, browserLocalPersistence).catch((err) => {
    console.warn('Auth persistence setup:', err.message);
  });

  enableIndexedDbPersistence(db).catch((err) => {
    if (err.code === 'failed-precondition') {
      console.warn('Firestore persistence: multiple tabs open, using memory cache.');
    } else if (err.code === 'unimplemented') {
      console.warn('Firestore persistence: browser does not support IndexedDB.');
    }
  });
}

export function subscribeAuthUser(onUser) {
  if (!isFirebaseConfigured || !auth) {
    onUser?.(null);
    return () => {};
  }
  return onAuthStateChanged(auth, (user) => {
    onUser?.(user || null);
  });
}

export async function fetchUserProfile(uid) {
  if (!db || !uid) return null;
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? snap.data() : null;
}

export async function upgradeAnonymousToAdmin({
  email,
  password,
  displayName,
  roomName,
  upiId,
  localCycles = [],
}) {
  if (!auth || !db) throw new Error('Firebase is not configured.');
  let user = auth.currentUser;

  if (user && user.isAnonymous) {
    const cred = EmailAuthProvider.credential(email.trim(), password);
    const result = await linkWithCredential(user, cred);
    user = result.user;
  } else if (!user) {
    const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
    user = result.user;
  }

  const roomId = `room_${user.uid.slice(0, 10)}`;
  const cleanName = displayName.trim() || 'Admin';
  const profile = {
    email: email.trim(),
    displayName: cleanName,
    role: 'admin',
    roomId,
    memberName: cleanName,
    upiId: (upiId || '').trim(),
  };

  await setDoc(doc(db, 'users', user.uid), profile, { merge: true });
  await setDoc(
    doc(db, 'rooms', roomId),
    {
      roomName: roomName.trim() || 'My RoomKhata',
      adminUid: user.uid,
      adminName: profile.displayName,
      upiId: profile.upiId,
      createdAt: new Date().toISOString(),
    },
    { merge: true }
  );

  // Only migrate explicit localCycles belonging to this anonymous session (NEVER legacy shared /cycles)
  for (const cycle of localCycles || []) {
    if (cycle?.id) await syncCycleToFirestore(cycle, roomId);
  }

  return { user, profile };
}

export async function registerNewRoomAdmin({
  email,
  password,
  displayName,
  roomName,
  upiId,
}) {
  if (!auth || !db) throw new Error('Firebase is not configured.');
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const user = result.user;
  const roomId = `room_${user.uid.slice(0, 10)}`;

  const profile = {
    email: email.trim(),
    displayName: displayName.trim() || 'Admin',
    role: 'admin',
    roomId,
    memberName: displayName.trim() || 'Admin',
    upiId: (upiId || '').trim(),
  };

  await setDoc(doc(db, 'users', user.uid), profile, { merge: true });
  await setDoc(
    doc(db, 'rooms', roomId),
    {
      roomName: roomName.trim() || 'My RoomKhata',
      adminUid: user.uid,
      adminName: profile.displayName,
      upiId: profile.upiId,
      createdAt: new Date().toISOString(),
    },
    { merge: true }
  );

  // Seed fresh empty current-month cycle for new user (never copy previous user's cycles)
  const now = new Date();
  const curId = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const curLabel = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  await syncCycleToFirestore(
    {
      id: curId,
      monthLabel: curLabel,
      totalRent: 0,
      splitCount: 1,
      members: [],
      expenses: [],
      exitPool: { name: '', given: 0, loan: 0, allocations: {} },
      paymentStatus: {},
      partialPayments: {},
      auditLogs: [],
    },
    roomId
  ).catch(() => {});

  return { user, profile };
}

export async function loginWithEmail(email, password) {
  if (!auth) throw new Error('Firebase is not configured.');
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  const profile = await fetchUserProfile(result.user.uid);
  return { user: result.user, profile };
}

export async function loginWithGoogleAccount() {
  if (!auth || !db) throw new Error('Firebase is not configured.');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  const user = result.user;

  let profile = await fetchUserProfile(user.uid);
  if (!profile) {
    const roomId = `room_${user.uid.slice(0, 10)}`;
    const cleanName = (user.displayName || user.email?.split('@')[0] || 'Room Admin').slice(0, 60);
    profile = {
      uid: user.uid,
      email: (user.email || '').trim(),
      displayName: cleanName,
      memberName: cleanName,
      role: 'admin',
      roomId,
      upiId: '',
      photoDataUrl: user.photoURL || '',
      planTier: 'free',
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'users', user.uid), profile, { merge: true });
    await setDoc(
      doc(db, 'rooms', roomId),
      {
        roomName: `${cleanName}'s Room`,
        adminUid: user.uid,
        adminName: cleanName,
        upiId: '',
        createdAt: new Date().toISOString(),
      },
      { merge: true }
    );
    const now = new Date();
    const curId = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const curLabel = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    await syncCycleToFirestore(
      {
        id: curId,
        monthLabel: curLabel,
        totalRent: 0,
        splitCount: 1,
        members: [],
        expenses: [],
        exitPool: { name: '', given: 0, loan: 0, allocations: {} },
        paymentStatus: {},
        partialPayments: {},
        auditLogs: [],
      },
      roomId
    ).catch(() => {});
  }
  return { user, profile };
}

export async function logoutUser() {
  if (!auth) return;
  await signOut(auth);
}

export async function createMemberAccount({ roomId, memberName, email, password }) {
  if (!isFirebaseConfigured || !db) throw new Error('Firebase is not configured.');
  const secondaryApp = initializeApp(firebaseConfig, `Provisioner_${Date.now()}`);
  const secondaryAuth = getAuth(secondaryApp);
  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email.trim(), password);
    const memberUid = cred.user.uid;
    await setDoc(doc(db, 'users', memberUid), {
      email: email.trim(),
      displayName: memberName,
      memberName,
      role: 'member',
      roomId,
      savedPassword: password,
      disabled: false,
      createdAt: new Date().toISOString(),
    });
    await signOut(secondaryAuth);
    return { memberUid, email: email.trim(), memberName };
  } finally {
    await deleteApp(secondaryApp).catch(() => {});
  }
}

export function subscribeToRoomMeta(roomId, onMeta) {
  if (!db || !roomId) return () => {};
  return onSnapshot(doc(db, 'rooms', roomId), (snap) => {
    if (snap.exists()) onMeta(snap.data());
  });
}

export async function syncRoomMeta(roomId, patch) {
  if (!db || !roomId) return;
  await setDoc(doc(db, 'rooms', roomId), patch, { merge: true });
}

export function subscribeToCycles(onCycles, roomId = null) {
  if (!db || !roomId) return () => {};
  const colRef = collection(db, 'rooms', roomId, 'cycles');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => a.id.localeCompare(b.id));
      onCycles(list);
    },
    (err) => {
      console.warn('Firestore cycles listener error:', err.message);
    }
  );
}

export async function syncUserProfile(uid, profile) {
  if (!db || !uid) return;
  await setDoc(doc(db, 'users', uid), profile, { merge: true });
}

export async function syncCycleToFirestore(cycle, roomId = null) {
  if (!db || !cycle?.id) return;
  const docRef = roomId
    ? doc(db, 'rooms', roomId, 'cycles', cycle.id)
    : doc(db, 'cycles', cycle.id);

  const payload = {
    monthLabel: cycle.monthLabel,
    totalRent: cycle.totalRent,
    splitCount: cycle.splitCount,
    members: cycle.members || [],
    activeMembers: (cycle.members || []).filter((m) => m.active !== false).map((m) => m.name),
    expenses: cycle.expenses || [],
    exitPool: cycle.exitPool || {},
    paymentStatus: cycle.paymentStatus || {},
    partialPayments: cycle.partialPayments || {},
    auditLogs: (cycle.auditLogs || []).slice(0, 50),
  };
  await setDoc(docRef, payload, { merge: true });
}

export async function syncExpenseToFirestore(cycleId, expense, roomId = null) {
  if (!db || !cycleId || !expense) return;
  const docRef = roomId
    ? doc(db, 'rooms', roomId, 'cycles', cycleId, 'expenses', expense.id)
    : doc(db, 'cycles', cycleId, 'expenses', expense.id);

  await setDoc(docRef, {
    type: expense.type,
    source: expense.source || null,
    amount: expense.amount,
    note: expense.note,
    member: expense.member || null,
    paidBy: expense.paidBy || null,
    splitMembers: expense.splitMembers || null,
    addedBy: expense.addedBy || null,
    addedByUid: expense.addedByUid || null,
    createdAt: expense.createdAt,
  });
}

export async function deleteExpenseFromFirestore(cycleId, expenseId, roomId = null) {
  if (!db || !cycleId || !expenseId) return;
  const docRef = roomId
    ? doc(db, 'rooms', roomId, 'cycles', cycleId, 'expenses', expenseId)
    : doc(db, 'cycles', cycleId, 'expenses', expenseId);
  await deleteDoc(docRef);
}

export async function appendAuditLogToFirestore(cycleId, logEntry, roomId = null) {
  if (!db || !cycleId || !logEntry) return;
  const colRef = roomId
    ? collection(db, 'rooms', roomId, 'cycles', cycleId, 'auditLogs')
    : collection(db, 'cycles', cycleId, 'auditLogs');
  await addDoc(colRef, logEntry);
}

// Room Group Chat (rooms/{roomId}/messages)
export function subscribeToRoomMessages(roomId, onMessages) {
  if (!db || !roomId) return () => {};
  const q = query(
    collection(db, 'rooms', roomId, 'messages'),
    orderBy('createdAtMs', 'asc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const msgs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      onMessages(msgs);
    },
    (err) => {
      console.warn('Room chat listener error:', err.message);
    }
  );
}

export async function sendRoomMessage(
  roomId,
  {
    senderUid,
    senderName,
    role = 'member',
    text = '',
    messageType = 'text',
    imageUrl = '',
    replyTo = null,
    poll = null,
    billMeta = null,
    pinned = false,
    pinnedBy = '',
  }
) {
  if (!db || !roomId) return;
  const cleanText = String(text || '').trim().slice(0, 2000);
  const cleanImage = String(imageUrl || '').trim().slice(0, 1000);
  if (!cleanText && !cleanImage && !poll && !billMeta) return;

  const payload = {
    senderUid,
    senderName: String(senderName || 'Member').trim().slice(0, 80) || 'Member',
    role: role === 'admin' ? 'admin' : 'member',
    text: cleanText,
    messageType: messageType || (cleanImage ? 'image' : poll ? 'poll' : 'text'),
    createdAtMs: Date.now(),
    createdAt: new Date().toISOString(),
  };

  if (cleanImage) {
    payload.imageUrl = cleanImage;
  }
  if (replyTo && replyTo.id) {
    payload.replyTo = {
      id: String(replyTo.id).slice(0, 128),
      senderName: String(replyTo.senderName || 'Member').slice(0, 80),
      text: String(replyTo.text || (replyTo.imageUrl ? '📷 Photo' : replyTo.poll ? '📊 Poll' : '')).slice(0, 240),
    };
  }
  if (poll && poll.question && Array.isArray(poll.options) && poll.options.length >= 2) {
    payload.poll = {
      question: String(poll.question).trim().slice(0, 240),
      options: poll.options.slice(0, 6).map((opt, idx) => ({
        id: String(opt.id || `opt_${idx + 1}`).slice(0, 40),
        text: String(opt.text || '').trim().slice(0, 100),
        votes: Array.isArray(opt.votes) ? opt.votes : [],
      })),
      closed: Boolean(poll.closed),
      multiple: Boolean(poll.multiple),
    };
  }
  if (billMeta && typeof billMeta === 'object') {
    payload.billMeta = {
      title: String(billMeta.title || 'Room Khata').slice(0, 120),
      amount: Number(billMeta.amount || 0),
      category: String(billMeta.category || 'shared').slice(0, 40),
      payerName: String(billMeta.payerName || '').slice(0, 80),
      upiId: String(billMeta.upiId || '').slice(0, 120),
      splitNote: String(billMeta.splitNote || '').slice(0, 160),
      ...(billMeta.expenseId ? { expenseId: String(billMeta.expenseId).slice(0, 128) } : {}),
      ...(billMeta.cycleId ? { cycleId: String(billMeta.cycleId).slice(0, 64) } : {}),
    };
  }
  if (pinned) {
    payload.pinned = true;
    payload.pinnedBy = String(pinnedBy || payload.senderName).slice(0, 80);
  }

  await addDoc(collection(db, 'rooms', roomId, 'messages'), payload);
}

export async function toggleRoomMessageReaction(
  roomId,
  msgId,
  emoji,
  uid,
  currentReactions = {}
) {
  if (!db || !roomId || !msgId || !emoji || !uid) return;
  const nextReactions = { ...(currentReactions || {}) };
  const prevList = Array.isArray(nextReactions[emoji]) ? nextReactions[emoji] : [];
  const nextList = prevList.includes(uid)
    ? prevList.filter((x) => x !== uid)
    : [...prevList, uid];
  if (nextList.length === 0) {
    delete nextReactions[emoji];
  } else {
    nextReactions[emoji] = nextList;
  }
  await updateDoc(doc(db, 'rooms', roomId, 'messages', msgId), {
    reactions: nextReactions,
  });
}

export async function voteRoomPoll(roomId, msgId, optionId, uid, currentPoll) {
  if (!db || !roomId || !msgId || !optionId || !uid || !currentPoll?.options) return;
  if (currentPoll.closed) return;
  const allowMultiple = Boolean(currentPoll.multiple);
  const nextOptions = currentPoll.options.map((opt) => {
    const votes = Array.isArray(opt.votes) ? opt.votes : [];
    const hasVoted = votes.includes(uid);
    if (opt.id === optionId) {
      return {
        ...opt,
        votes: hasVoted ? votes.filter((v) => v !== uid) : [...votes, uid],
      };
    }
    return allowMultiple
      ? opt
      : { ...opt, votes: votes.filter((v) => v !== uid) };
  });
  await updateDoc(doc(db, 'rooms', roomId, 'messages', msgId), {
    poll: { ...currentPoll, options: nextOptions },
  });
}

export async function closeRoomPoll(roomId, msgId, currentPoll, closed = true) {
  if (!db || !roomId || !msgId || !currentPoll) return;
  await updateDoc(doc(db, 'rooms', roomId, 'messages', msgId), {
    poll: { ...currentPoll, closed: Boolean(closed) },
  });
}

export async function togglePinRoomMessage(roomId, msgId, nextPinned, pinnedBy = '') {
  if (!db || !roomId || !msgId) return;
  await updateDoc(doc(db, 'rooms', roomId, 'messages', msgId), {
    pinned: Boolean(nextPinned),
    pinnedBy: nextPinned ? String(pinnedBy || '').slice(0, 80) : '',
  });
}

export async function editRoomMessage(roomId, msgId, nextText) {
  if (!db || !roomId || !msgId) return;
  const cleanText = String(nextText || '').trim().slice(0, 2000);
  if (!cleanText) return;
  await updateDoc(doc(db, 'rooms', roomId, 'messages', msgId), {
    text: cleanText,
    editedAtMs: Date.now(),
  });
}

export async function deleteRoomMessage(roomId, msgId) {
  if (!db || !roomId || !msgId) return;
  await deleteDoc(doc(db, 'rooms', roomId, 'messages', msgId));
}

export async function fetchRoomMemberProfiles(roomId) {
  if (!db || !roomId) return [];
  const q = query(collection(db, 'users'), where('roomId', '==', roomId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
}

export async function adminSendPasswordReset(email) {
  if (!auth || !email) throw new Error('Valid email is required.');
  await sendPasswordResetEmail(auth, email.trim());
}

export async function uploadDpToCloudinary(file) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', 'Roomkhata');

  const res = await fetch('https://api.cloudinary.com/v1_1/oio2efzd/image/upload', {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    throw new Error('Cloudinary DP upload failed. Check preset "Roomkhata".');
  }
  const data = await res.json();
  return data.secure_url;
}

export async function setMemberDisabledStatus(uid, disabled) {
  if (!db || !uid) return;
  await setDoc(doc(db, 'users', uid), { disabled: Boolean(disabled) }, { merge: true });
}

export async function saveMemberVaultPassword(uid, savedPassword) {
  if (!db || !uid) return;
  await setDoc(doc(db, 'users', uid), { savedPassword }, { merge: true });
}

export async function syncUserPersonalTracker(uid, payload) {
  if (!db || !uid) return;
  await setDoc(doc(db, 'users', uid), payload, { merge: true });
}

export async function deleteMemberProfileDoc(uid) {
  if (!db || !uid) return;
  await deleteDoc(doc(db, 'users', uid));
}

export { auth, db };
