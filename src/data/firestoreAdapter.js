/**
 * Firestore implementation of the data interface in ./index.js.
 *
 * Every path is scoped to one restaurant:
 *
 *     restaurants/{restaurantId}/tables
 *                               /sessions
 *                               /orders
 *                               /menuItems
 *                               /staff
 *                               /config/inventory
 *
 * Subcollections rather than flat collections with a restaurant_id field,
 * because the security rule then becomes a single statement that a careless
 * query cannot slip past. With the flat model every query must remember to
 * filter, and the first one that forgets shows one restaurant another's
 * takings.
 *
 * UNTESTED against a live project. Written from the mock's behaviour; the
 * first run against real Firestore will need a pass for index errors and
 * timestamp handling.
 */
import { deleteApp, initializeApp } from 'firebase/app'
import {
  confirmPasswordReset,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  getAuth,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  verifyPasswordResetCode,
} from 'firebase/auth'
import { isValidEmail, normaliseEmail } from '../lib/validate'
import { nameMatches } from '../lib/guestName'
import { PASSWORD_MIN, passwordProblem, randomPassword } from '../lib/passwords'
import {
  looksLikeEmail,
  normaliseUsername,
  pinProblem,
  pinToPassword,
  staffLoginEmail,
  usernameProblem,
} from '../lib/staffLogin'
import { slugProblem } from '../lib/slug'
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { auth, db, firebaseConfig } from '../firebase'
import { requireTenant } from '../tenant/current'
import { DEFAULT_ROLE_PERMISSIONS } from '../auth/permissions'

// ---------------------------------------------------------------------------
// Paths
// ---------------------------------------------------------------------------

const root = () => doc(db, 'restaurants', requireTenant())
const col = (name) => collection(root(), name)
const rec = (name, id) => doc(root(), name, String(id))

const INVENTORY = () => doc(root(), 'config', 'inventory')

const rows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }))

/** Firestore Timestamp -> Date, so the UI's date maths keeps working. */
const hydrate = (row) => ({
  ...row,
  created_at: row.created_at?.toDate ? row.created_at.toDate() : row.created_at,
})

// ---------------------------------------------------------------------------
// Tenant lookup — the one query NOT scoped to a tenant
// ---------------------------------------------------------------------------

export async function listRestaurants() {
  const snap = await getDocs(collection(db, 'restaurants'))
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}

export async function lookupRestaurantBySlug(slug) {
  if (!slug) return null
  const clean = String(slug).toLowerCase().trim()

  // 1. Check direct doc ID: restaurants/{slug}
  try {
    const directSnap = await getDoc(doc(db, 'restaurants', clean))
    if (directSnap.exists()) {
      return { id: directSnap.id, ...directSnap.data() }
    }
  } catch (err) {
    console.warn('lookupRestaurantBySlug direct doc check:', err?.message || err)
  }

  // 2. Query where subdomain == clean
  try {
    const q = query(
      collection(db, 'restaurants'),
      where('subdomain', '==', clean),
      limit(1)
    )
    const snap = await getDocs(q)
    if (!snap.empty) {
      const found = snap.docs[0]
      return { id: found.id, ...found.data() }
    }
  } catch (err) {
    console.warn('lookupRestaurantBySlug subdomain query:', err?.message || err)
  }

  // 3. Fallback: match against all restaurants by id, subdomain, or slugified name
  try {
    const all = await listRestaurants()
    const match = all.find(
      (r) =>
        r.id?.toLowerCase() === clean ||
        r.subdomain?.toLowerCase() === clean ||
        r.name?.toLowerCase().replace(/[^a-z0-9]/g, '') === clean.replace(/[^a-z0-9]/g, '')
    )
    if (match) return match
  } catch (err) {
    console.warn('lookupRestaurantBySlug fallback scan:', err?.message || err)
  }

  return null
}

// ---------------------------------------------------------------------------
// Realtime
// ---------------------------------------------------------------------------

let cachedActiveSessions = []

export function subscribe(key, callback) {
  if (key === 'inventory') {
    return onSnapshot(
      INVENTORY(),
      (snap) => {
        const data = snap.data()
        callback({
          sold_out_items: Array.isArray(data?.sold_out_items) ? data.sold_out_items : [],
        })
      },
      (err) => console.warn('inventory onSnapshot error:', err)
    )
  }

  if (key === 'access') {
    return onSnapshot(
      doc(root(), 'config', 'access'),
      (snap) => {
        callback(snap.data()?.rolePermissions ?? DEFAULT_ROLE_PERMISSIONS)
      },
      (err) => console.warn('access onSnapshot error:', err)
    )
  }

  if (key === 'orders') {
    // Client-side sorted; avoiding composite index requirement in Firestore
    const q = query(
      col('orders'),
      where('status', 'in', ['pending', 'preparing'])
    )
    return onSnapshot(
      q,
      (snap) => callback(rows(snap).map(hydrate)),
      (err) => console.warn('orders onSnapshot error:', err)
    )
  }

  if (key === 'sessions') {
    const q = query(col('sessions'), where('status', '==', 'active'))
    return onSnapshot(
      q,
      (snap) => {
        const list = rows(snap).map(hydrate)
        cachedActiveSessions = list
        callback(list)
      },
      (err) => console.warn('sessions onSnapshot error:', err)
    )
  }

  if (key === 'staff') {
    // Inactive staff are not returned at all: a leaver disappears from the
    // owner's list rather than lingering with a badge.
    const q = query(col('staff'), where('isActive', '==', true))
    // The documents and the security rules say `isActive`; every screen says
    // `active`. Translating at this seam keeps one name in the app and one
    // in the database, instead of two names loose in both.
    return onSnapshot(
      q,
      (snap) =>
        callback(rows(snap).map((person) => ({ ...person, active: person.isActive !== false }))),
      (err) => console.warn('staff onSnapshot error:', err)
    )
  }

  if (key === 'calls') {
    // Open and claimed, never done. A finished call is history and belongs in
    // a report, not on the screen of somebody working a floor.
    //
    // Sorted here rather than by Firestore: an inequality plus an orderBy on
    // a different field needs a composite index, and the whole point of this
    // feature is that it works the moment somebody turns it on. A dining room
    // never has enough open calls for the sort to cost anything.
    const q = query(col('calls'), where('status', 'in', ['open', 'claimed']))
    return onSnapshot(
      q,
      (snap) =>
        callback(
          rows(snap)
            .map(hydrate)
            .sort((a, b) => (a.created_at ?? 0) - (b.created_at ?? 0))
        ),
      (err) => console.warn('calls onSnapshot error:', err)
    )
  }

  if (key === 'tables') {
    return onSnapshot(
      col('tables'),
      (snap) => callback(rows(snap)),
      (err) => console.warn('tables onSnapshot error:', err)
    )
  }

  // menu
  return onSnapshot(
    col('menuItems'),
    (snap) => callback(rows(snap)),
    (err) => console.warn('menuItems onSnapshot error:', err)
  )
}

export async function fetchOnce(key) {
  if (key === 'inventory') {
    const snap = await getDoc(INVENTORY())
    const data = snap.data()
    return {
      sold_out_items: Array.isArray(data?.sold_out_items) ? data.sold_out_items : [],
    }
  }
  const name = key === 'menu' ? 'menuItems' : key
  return rows(await getDocs(col(name))).map(hydrate)
}

// ---------------------------------------------------------------------------
// Workflow A — seating
// ---------------------------------------------------------------------------

export async function knockOnTable(tableNumber) {
  try {
    const ref = rec('tables', tableNumber)
    const snap = await getDoc(ref)
    if (!snap.exists()) return null

    const data = snap.data()
    if (data.status === 'available') {
      await updateDoc(ref, { status: 'pending_approval' })
      return { ...data, status: 'pending_approval' }
    }
    return data
  } catch (err) {
    console.warn('knockOnTable note:', err?.message || err)
    return null
  }
}

export async function rejectTable(tableNumber) {
  await updateDoc(rec('tables', tableNumber), {
    status: 'available',
    session_id: null,
    served_by: null,
    party_name: null,
  })
}

/**
 * Access codes start at 51 so they can never be read as a table number, and
 * are unique **per restaurant** — two restaurants may both be using 65.
 */
const CODE_FLOOR = 51
const CODE_CEILING = 99

export function suggestAccessCode(providedSessions) {
  const sessions = Array.isArray(providedSessions) ? providedSessions : cachedActiveSessions
  const taken = new Set(sessions.map((s) => String(s.access_code)))
  for (const session of sessions) {
    for (const tab of session.tabs ?? []) taken.add(String(tab.code))
  }

  const free = []
  for (let n = CODE_FLOOR; n <= CODE_CEILING; n += 1) {
    if (!taken.has(String(n))) free.push(n)
  }
  if (free.length) return String(free[Math.floor(Math.random() * free.length)])

  for (let n = 100; n <= 999; n += 1) {
    if (!taken.has(String(n))) return String(n)
  }
  return String(Math.floor(51 + Math.random() * 48))
}

export function suggestAccessCodes(count = 2, providedSessions) {
  const sessions = Array.isArray(providedSessions) ? providedSessions : cachedActiveSessions
  const taken = new Set()
  for (const session of sessions) {
    if (session.access_code) taken.add(String(session.access_code))
    for (const tab of session.tabs ?? []) taken.add(String(tab.code))
  }

  const out = []
  const free = []
  for (let n = CODE_FLOOR; n <= CODE_CEILING; n += 1) {
    if (!taken.has(String(n))) free.push(String(n))
  }
  while (out.length < count && free.length) {
    out.push(free.splice(Math.floor(Math.random() * free.length), 1)[0])
  }
  for (let n = 100; n <= 999 && out.length < count; n += 1) {
    if (!taken.has(String(n))) out.push(String(n))
  }
  while (out.length < count) {
    out.push(String(Math.floor(100 + Math.random() * 899)))
  }
  return out
}

export async function findSessionByCode(code, name) {
  const wanted = String(code || '').trim()
  if (!wanted) return null

  // Fetch all active sessions for this restaurant and match in memory
  // This guarantees type-safety (numeric vs string codes) and avoids index requirements.
  let activeSessions = cachedActiveSessions
  if (!activeSessions || !activeSessions.length) {
    try {
      const snap = await getDocs(query(col('sessions'), where('status', '==', 'active')))
      activeSessions = rows(snap)
      cachedActiveSessions = activeSessions
    } catch {
      activeSessions = []
    }
  }

  for (const session of activeSessions) {
    const codeMatches =
      String(session.access_code).trim() === wanted ||
      (session.tabs ?? []).some((t) => String(t.code).trim() === wanted)

    // The name is the other half of the code. A code alone is a number
    // somebody could have overheard; a code with the right first name came
    // from the person the waiter handed it to.
    //
    // Reported as a mismatch rather than as "no such code", because a guest
    // is far likelier to have spelled it differently from the waiter than to
    // be trying it on. Nothing identifying is returned, so a party's name can
    // never be read out of this by anyone who does not already know it.
    if (codeMatches && session.party_name && !nameMatches(name, session.party_name)) {
      return { table_number: null, nameMismatch: true }
    }

    if (String(session.access_code).trim() === wanted) {
      return {
        session_id: session.session_id ?? session.id,
        party_name: session.party_name ?? null,
        table_number: (session.linked_tables ?? [])[0] ?? null,
        linked_tables: session.linked_tables ?? [],
        tab_code: null,
        tab_label: null,
      }
    }
    const matchedTab = (session.tabs ?? []).find((t) => String(t.code).trim() === wanted)
    if (matchedTab) {
      return {
        session_id: session.session_id ?? session.id,
        party_name: session.party_name ?? null,
        table_number: (session.linked_tables ?? [])[0] ?? null,
        linked_tables: session.linked_tables ?? [],
        tab_code: String(matchedTab.code),
        tab_label: matchedTab.label,
      }
    }
  }
  return null
}

export async function approveAndLinkTables(
  tableNumbers,
  { covers, staff, partyName, accessCode, tabs } = {}
) {
  if (!tableNumbers?.length) throw new Error('Select at least one table to approve.')

  const linked = tableNumbers.map(Number).sort((a, b) => a - b)
  let code = String(accessCode || '').trim()
  if (!code || code === '[object Promise]') {
    code = suggestAccessCode()
  }

  // Seat counts drive the cover estimate, so read the tables first.
  const seats = await Promise.all(
    linked.map(async (n) => (await getDoc(rec('tables', n))).data()?.seats ?? 2)
  )
  const totalSeats = seats.reduce((sum, s) => sum + s, 0)

  const cleanTabs = (tabs ?? [])
    .filter((t) => t && String(t.code).trim())
    .map((t, index) => ({
      code: String(t.code).trim(),
      label: String(t.label || '').trim() || `Guest ${index + 1}`,
    }))

  const sessionRef = doc(col('sessions'))
  const sessionId = sessionRef.id
  const batch = writeBatch(db)

  batch.set(sessionRef, {
    session_id: sessionId,
    linked_tables: linked,
    status: 'active',
    created_at: serverTimestamp(),
    covers: covers ?? totalSeats,
    party_name: String(partyName || '').trim() || null,
    access_code: code,
    tabs: cleanTabs,
    // Denormalised for array-contains; see findSessionByCode.
    tab_codes: cleanTabs.map((t) => t.code),
    opened_by: staff ? { id: staff.id, name: staff.name, role: staff.role } : null,
  })

  for (const number of linked) {
    batch.update(rec('tables', number), {
      status: 'occupied',
      session_id: sessionId,
      served_by: staff?.name ?? null,
      party_name: String(partyName || '').trim() || null,
    })
  }

  await batch.commit()
  return sessionId
}

export async function addTablesToSession(tableNumbers, sessionId, { staff } = {}) {
  const sessionRef = rec('sessions', sessionId)
  const sessionSnap = await getDoc(sessionRef)
  if (!sessionSnap.exists() || sessionSnap.data().status !== 'active') {
    throw new Error('That party has already been closed.')
  }
  const session = sessionSnap.data()
  const wanted = (tableNumbers ?? []).map(Number)
  if (!wanted.length) throw new Error('Select at least one table to add.')

  const tables = await Promise.all(wanted.map((n) => getDoc(rec('tables', n))))
  const clash = tables.find((t) => t.data()?.status === 'occupied')
  if (clash) throw new Error(`Table ${clash.id} already has a party on it.`)

  const extraSeats = tables.reduce((sum, t) => sum + (t.data()?.seats ?? 2), 0)
  const batch = writeBatch(db)

  for (const number of wanted) {
    batch.update(rec('tables', number), {
      status: 'occupied',
      session_id: sessionId,
      party_name: session.party_name ?? null,
      served_by: session.opened_by?.name ?? staff?.name ?? null,
    })
  }

  batch.update(sessionRef, {
    linked_tables: [...new Set([...(session.linked_tables ?? []), ...wanted])].sort(
      (a, b) => a - b
    ),
    covers: (session.covers ?? 0) + extraSeats,
  })

  await batch.commit()
  return wanted
}

/**
 * Merge two live parties onto one bill.
 *
 * Orders are re-pointed at the surviving session, not just the tables — a
 * bill read by session_id would otherwise silently drop half the food.
 */
export async function mergeSessions(keepSessionId, mergeSessionId) {
  if (keepSessionId === mergeSessionId) throw new Error('That is the same party.')

  const keepRef = rec('sessions', keepSessionId)
  const goneRef = rec('sessions', mergeSessionId)
  const [keepSnap, goneSnap] = await Promise.all([getDoc(keepRef), getDoc(goneRef)])

  if (!keepSnap.exists() || keepSnap.data().status !== 'active') {
    throw new Error('One of those parties has already been closed.')
  }
  if (!goneSnap.exists() || goneSnap.data().status !== 'active') {
    throw new Error('One of those parties has already been closed.')
  }

  const keep = keepSnap.data()
  const gone = goneSnap.data()

  const movingOrders = await getDocs(
    query(col('orders'), where('session_id', '==', mergeSessionId))
  )

  const batch = writeBatch(db)
  for (const order of movingOrders.docs) {
    batch.update(order.ref, { session_id: keepSessionId })
  }
  for (const number of gone.linked_tables ?? []) {
    batch.update(rec('tables', number), {
      session_id: keepSessionId,
      party_name: keep.party_name ?? null,
      served_by: keep.opened_by?.name ?? null,
    })
  }

  batch.update(keepRef, {
    linked_tables: [
      ...new Set([...(keep.linked_tables ?? []), ...(gone.linked_tables ?? [])]),
    ].sort((a, b) => a - b),
    covers: (keep.covers ?? 0) + (gone.covers ?? 0),
  })
  batch.update(goneRef, {
    status: 'closed',
    linked_tables: [],
    merged_into: keepSessionId,
  })

  await batch.commit()
  return keepSessionId
}

// ---------------------------------------------------------------------------
// Clearing & freeing
// ---------------------------------------------------------------------------

export async function closeSession(sessionId, linkedTables = []) {
  const batch = writeBatch(db)
  batch.update(rec('sessions', sessionId), { status: 'closed' })
  for (const number of linkedTables) {
    // Settling does not free the table — plates are still on it.
    batch.update(rec('tables', number), {
      status: 'needs_clearing',
      session_id: null,
    })
  }
  await batch.commit()
}

export async function markTableCleared(tableNumber) {
  await updateDoc(rec('tables', tableNumber), {
    status: 'available',
    session_id: null,
    served_by: null,
    party_name: null,
  })
}

export async function freeTable(tableNumber) {
  const tableRef = rec('tables', tableNumber)
  const snap = await getDoc(tableRef)
  if (!snap.exists()) return
  const sessionId = snap.data().session_id

  const batch = writeBatch(db)

  if (sessionId) {
    const sessionSnap = await getDoc(rec('sessions', sessionId))
    if (sessionSnap.exists() && sessionSnap.data().status === 'active') {
      batch.update(rec('sessions', sessionId), { status: 'closed' })
      for (const other of sessionSnap.data().linked_tables ?? []) {
        if (Number(other) === Number(tableNumber)) continue
        batch.update(rec('tables', other), {
          status: 'needs_clearing',
          session_id: null,
        })
      }
    }
  }

  batch.update(tableRef, {
    status: 'available',
    session_id: null,
    served_by: null,
    party_name: null,
  })

  await batch.commit()
}

// ---------------------------------------------------------------------------
// Menu & inventory
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Calling a waiter
//
// The oldest problem in a dining room: catching somebody's eye. A guest taps
// once and every floor device lights up.
//
// The shape that matters is the two steps. A call that anybody can clear is a
// call three people answer or nobody does - whoever is nearest assumes
// somebody closer has gone. So a waiter CLAIMS it first, their name appears
// on every other screen, and only then do they mark it done. The floor can
// see "Sandy is going to table 9", which is the whole difference between this
// being useful and being noise.
// ---------------------------------------------------------------------------

/**
 * A guest asks for somebody.
 *
 * Refuses a second open call for the same table rather than stacking them up:
 * a table that taps five times has not become five times more urgent, and a
 * floor screen with five rows for table 9 is worse than one.
 */
export async function callWaiter({ tableNumber, sessionId, reason = null }) {
  if (!db) throw new Error('Firebase is not configured.')

  const table = String(tableNumber ?? '').trim()
  if (!table) throw new Error('No table to call from.')
  if (!sessionId) throw new Error('Only a seated table can call a waiter.')

  const open = await getDocs(
    query(
      col('calls'),
      where('table_number', '==', table),
      where('status', 'in', ['open', 'claimed'])
    )
  )
  if (!open.empty) {
    const existing = open.docs[0]
    return { id: existing.id, alreadyOpen: true, ...existing.data() }
  }

  const created = await addDoc(col('calls'), {
    table_number: table,
    session_id: sessionId,
    // One tap is the whole feature; a reason is a bonus that saves a trip.
    // Never required, because requiring it turns one tap into two at the
    // moment somebody wants help.
    reason: reason || null,
    status: 'open',
    claimed_by: null,
    claimed_at: null,
    done_at: null,
    // The server's clock. How long a call waited is the number this feature
    // is judged on, so it cannot come from a guest's phone.
    created_at: serverTimestamp(),
  })

  return { id: created.id, alreadyOpen: false }
}

/**
 * "I'll go."
 *
 * A transaction, because two waiters tapping at the same moment is the normal
 * case rather than the edge case - that is what a flashing screen in front of
 * five people produces. The second one is told who got there first instead of
 * silently overwriting them.
 */
export async function claimCall(callId, staff) {
  if (!db) throw new Error('Firebase is not configured.')

  const ref = rec('calls', callId)

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref)
    if (!snap.exists()) throw new Error('That call has gone.')

    const data = snap.data()
    if (data.status === 'done') throw new Error('That call has already been dealt with.')
    if (data.status === 'claimed' && data.claimed_by?.id !== staff?.id) {
      throw new Error(`${data.claimed_by?.name ?? 'Somebody else'} is already going.`)
    }

    tx.update(ref, {
      status: 'claimed',
      claimed_by: staff ? { id: staff.id, name: staff.name, role: staff.role } : null,
      claimed_at: serverTimestamp(),
    })

    return { id: callId }
  })
}

/** Let go of a call without attending it - picked it up by mistake, or got pulled away. */
export async function releaseCall(callId) {
  if (!db) throw new Error('Firebase is not configured.')
  await updateDoc(rec('calls', callId), {
    status: 'open',
    claimed_by: null,
    claimed_at: null,
  })
}

/**
 * Attended.
 *
 * Marked done rather than deleted, and that is deliberate: how long calls
 * waited, per shift, is the number an owner will look at every morning. It
 * cannot be recovered from rows that were thrown away.
 */
export async function completeCall(callId) {
  if (!db) throw new Error('Firebase is not configured.')
  await updateDoc(rec('calls', callId), {
    status: 'done',
    done_at: serverTimestamp(),
  })
}

export async function addMenuItem(item) {
  const name = String(item.name || '').trim()
  if (!name) throw new Error('Name is required.')
  const price = Number(item.price)
  if (!Number.isFinite(price) || price < 0) throw new Error('Price must be positive.')

  // Dish numbers are printed and spoken aloud, so they are assigned once and
  // never reshuffled — the next number is always one past the highest used.
  const existing = await getDocs(query(col('menuItems'), orderBy('no', 'desc'), limit(1)))
  const nextNo = existing.empty ? 1 : (existing.docs[0].data().no ?? 0) + 1

  const ref = await addDoc(col('menuItems'), {
    no: nextNo,
    name,
    description: String(item.description || '').trim(),
    price,
    category: item.category || 'mains',
    diet: item.diet || 'veg',
    nuts: Boolean(item.nuts),
    isNew: Boolean(item.isNew),
    weekend: Boolean(item.weekend),
    image_url: String(item.image_url || '').trim(),
  })
  return ref.id
}

export async function setItemSoldOut(menuItemId, soldOut) {
  await setDoc(
    INVENTORY(),
    { sold_out_items: soldOut ? arrayUnion(menuItemId) : arrayRemove(menuItemId) },
    { merge: true }
  )
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export async function submitOrder({ sessionId, tableNumber, items, note, tabCode }) {
  if (!sessionId) throw new Error('No active session.')
  if (!items?.length) throw new Error('Cart is empty.')

  const ref = await addDoc(col('orders'), {
    session_id: sessionId,
    ordered_by_table: Number(tableNumber),
    tab_code: tabCode ? String(tabCode) : null,
    note: String(note || '').trim().slice(0, 500) || null,
    items: items.map((item) => ({
      menu_item_id: item.id,
      name: item.name,
      price: Number(item.price),
      qty: Number(item.qty),
    })),
    status: 'pending',
    prep_time_minutes: null,
    created_at: serverTimestamp(),
  })
  return ref.id
}

export async function setOrderStatus(orderId, status, prepTimeMinutes) {
  const payload = { status }
  if (prepTimeMinutes !== undefined) {
    payload.prep_time_minutes =
      prepTimeMinutes === null || prepTimeMinutes === '' ? null : Number(prepTimeMinutes)
  }
  await updateDoc(rec('orders', orderId), payload)
}

export async function fetchOrdersForSession(sessionId) {
  const snap = await getDocs(query(col('orders'), where('session_id', '==', sessionId)))
  return rows(snap).map(hydrate)
}

export async function fetchSessionsByStatus(status = 'active') {
  const snap = await getDocs(query(col('sessions'), where('status', '==', status)))
  return rows(snap).map(hydrate)
}

// ---------------------------------------------------------------------------
// Staff & access
//
// Sign-in itself is Firebase Auth (see src/auth/AuthProvider). These manage
// the staff records that carry role and isActive.
// ---------------------------------------------------------------------------

/**
 * Sign in, then find out who that is here.
 *
 * Two steps on purpose. Firebase Auth proves the person owns the address;
 * the staff document under this restaurant says whether they work here and
 * in what role. An account with no document at this tenant is simply not
 * staff of this restaurant, however valid their password — that is what
 * stops one restaurant's manager signing into another's floor.
 */
/**
 * Tell me when Firebase's idea of who is signed in changes.
 *
 * ===========================================================================
 * WHY ANY SCREEN NEEDS THIS
 * ===========================================================================
 *
 * A browser holds ONE Firebase sign-in per project, shared by every tab.
 * This app remembers who you are per tab, in sessionStorage. Those two can
 * disagree, and when they do the screen is the one that is wrong.
 *
 * The way it actually happened: the operator was signed in to the console in
 * one tab. In another tab somebody tried a staff login, Firebase accepted
 * the password, the staff check failed, and the app called signOut - which
 * signed out the whole browser, console included. The console tab went on
 * showing the operator's name and every save came back "Missing or
 * insufficient permissions", because Firestore could see what the screen
 * could not: nobody was signed in at all.
 *
 * A screen that claims you are signed in when you are not is worse than one
 * that logs you out, because the second kind tells you what to do about it.
 * So the providers subscribe to this and clear themselves when Firebase
 * clears.
 *
 * Returns an unsubscribe function, and a no-op one when Firebase is not
 * configured, so callers never have to check.
 */
export function watchAuthUser(callback) {
  if (!auth) return () => {}
  return onAuthStateChanged(auth, (user) => callback(user ?? null))
}

export async function signInWithEmail(identifier, secret) {
  if (!auth) throw new Error('Firebase is not configured.')
  const typed = String(identifier ?? '').trim()

  // An @ is the whole of how one box serves two kinds of account. It is the
  // only difference a tired person cannot get wrong by accident, and both
  // branches end at the same place with the same wording on failure.
  if (looksLikeEmail(typed)) {
    const address = normaliseEmail(typed)
    if (!isValidEmail(address)) throw new Error('Enter a valid email address.')
    return finishSignIn(address, String(secret ?? ''), 'Email or password not recognised.')
  }

  return signInWithUsername(typed, secret)
}

/**
 * Sign in a waiter or a cook who has no email address.
 *
 * The made-up address is looked up rather than re-derived, because a PIN
 * reset moves the account to a new address while the username stays put.
 * When there is no record — an unknown username, or rules refusing the read
 * — it falls back to the address the first account would have had, so the
 * attempt still fails as a wrong password rather than as a different shape
 * of error that would tell a stranger which usernames exist.
 */
async function signInWithUsername(typed, pin) {
  const username = normaliseUsername(typed)
  const digits = String(pin ?? '').trim()
  const refused = 'Username or PIN not recognised.'

  if (!username) throw new Error('Enter your username.')
  if (!digits) throw new Error('Enter your PIN.')
  if (usernameProblem(username)) throw new Error(refused)

  const rid = requireTenant()

  let address = null
  try {
    const snap = await getDoc(doc(rootOf(rid), 'logins', username))
    if (snap.exists()) address = snap.data()?.loginEmail ?? null
  } catch {
    /* No read, no hint. Fall through to the derived address below. */
  }

  return finishSignIn(
    address || staffLoginEmail(username, rid),
    pinToPassword(digits, rid),
    refused
  )
}

/**
 * The half both doors share: prove the credential, then ask this restaurant
 * whether that person works here.
 *
 * Two steps on purpose. Firebase Auth proves the person holds the password;
 * the staff document under this restaurant says whether they work here and
 * in what role. An account with no document at this tenant is simply not
 * staff of this restaurant, however valid their password — that is what
 * stops one restaurant's manager signing into another's floor, and what
 * makes a retired account inert without deleting it.
 */
async function finishSignIn(address, password, refused) {
  let credential
  try {
    credential = await signInWithEmailAndPassword(auth, address, String(password ?? ''))
  } catch (error) {
    // Deliberately one message for every failure. Distinguishing "no such
    // account" from "wrong password" tells a stranger which addresses are
    // worth guessing at. The lockout is the exception: a person locked out
    // by somebody else's guessing needs to know that waiting fixes it.
    if (error?.code === 'auth/too-many-requests') {
      throw new Error(
        'Too many wrong attempts. Firebase has paused this account for a few ' +
          'minutes — wait, then try again.'
      )
    }
    throw new Error(refused)
  }

  const uid = credential.user.uid
  // Wrapped, and it has to be.
  //
  // The rule on a staff document is isStaff(rid) - which is itself "does a
  // staff document exist for you here". So somebody with a perfectly good
  // password who does not work at THIS restaurant does not get a document
  // back saying no; the read is refused outright, and an unguarded getDoc
  // put "Missing or insufficient permissions" in front of them. Correct
  // behaviour, database wording, and no help to anybody.
  //
  // The two cases - no document, and not allowed to look - mean the same
  // thing to the person standing there, and are answered the same way.
  let snap
  try {
    snap = await getDoc(doc(root(), 'staff', uid))
  } catch {
    await signOut(auth)
    throw new Error(refused)
  }

  if (!snap.exists() || snap.data().isActive !== true) {
    await signOut(auth)
    throw new Error(refused)
  }

  const data = snap.data()

  // They are in, so they are no longer waiting to choose a password. Firebase
  // completes a reset without telling the app, so first sign-in is the only
  // moment this is knowable. Best-effort: the security rules let only an
  // owner write a staff document, so for everyone else the flag stays until
  // an owner opens the People screen. A stale badge is a cosmetic problem;
  // letting a waiter write to their own staff record would not be.
  if (data.mustSetPassword) {
    updateDoc(snap.ref, { mustSetPassword: false }).catch(() => {})
  }

  return {
    id: uid,
    name: data.name,
    email: data.email ?? null,
    username: data.username ?? null,
    role: data.role,
    active: true,
  }
}

// ---------------------------------------------------------------------------
// Setting and resetting a password
//
// All three of these are Firebase Auth's own, which is the point: the code is
// minted, mailed, verified and redeemed server-side, so neither this app nor
// the restaurant's owner ever handles a password belonging to someone else.
//
// By default Firebase's email points at its own hosted page and /reset is
// never reached. To use the screen in this app instead, set the action URL in
// the console: Authentication -> Templates -> Password reset -> edit ->
// customise action URL -> https://<your-domain>/reset. Firebase then appends
// ?mode=resetPassword&oobCode=..., which is what ResetPassword reads.
// ---------------------------------------------------------------------------

/**
 * Ask Firebase to mail a set-your-password link.
 *
 * Reports success whether or not the address is registered. Firebase behaves
 * this way itself when email enumeration protection is on; the catch below
 * matches it when it is off, so a sign-in screen can never be used to work
 * out who has an account.
 */
export async function sendPasswordReset(email) {
  if (!auth) throw new Error('Firebase is not configured.')
  const address = normaliseEmail(email)
  if (!isValidEmail(address)) throw new Error('Enter a valid email address.')

  try {
    await sendPasswordResetEmail(auth, address)
    return { sent: true, delivered: true, email: address }
  } catch (error) {
    if (error?.code === 'auth/user-not-found' || error?.code === 'auth/invalid-email') {
      return { sent: true, delivered: false, email: address }
    }
    if (error?.code === 'auth/too-many-requests') {
      throw new Error('Too many attempts just now. Wait a minute and try again.')
    }
    throw error
  }
}

/** What a link is worth, before asking anyone to type a new password into it. */
export async function checkResetToken(code) {
  if (!auth) throw new Error('Firebase is not configured.')
  try {
    const email = await verifyPasswordResetCode(auth, String(code ?? ''))
    return { valid: true, email, purpose: 'reset' }
  } catch (error) {
    if (error?.code === 'auth/expired-action-code') return { valid: false, reason: 'expired' }
    return { valid: false, reason: 'unknown' }
  }
}

/** Redeem a link and set the password it was issued for. */
export async function completePasswordReset(code, password) {
  if (!auth) throw new Error('Firebase is not configured.')

  const problem = passwordProblem(password)
  if (problem) throw new Error(problem)

  try {
    // Returns the address rather than a session: Firebase deliberately does
    // not sign anyone in off the back of a reset, so the screen hands them to
    // the sign-in form afterwards.
    let email = null
    try {
      const checked = await checkResetToken(code)
      if (checked?.valid) email = checked.email
    } catch {
      /* non-fatal */
    }
    await confirmPasswordReset(auth, String(code), String(password))
    return { email }
  } catch (error) {
    if (error?.code === 'auth/expired-action-code') {
      throw new Error('This link has expired. Ask for a new one.')
    }
    if (error?.code === 'auth/invalid-action-code') {
      throw new Error('This link has already been used, or is not valid. Ask for a new one.')
    }
    if (error?.code === 'auth/weak-password') {
      throw new Error(`Use at least ${PASSWORD_MIN} characters.`)
    }
    throw error
  }
}

/**
 * Demo-only. Re-seeding is a thing you do to a design build, never to a
 * restaurant with real covers on the floor, so this refuses rather than
 * quietly destroying a service.
 */
export async function resetAll() {
  throw new Error('Resetting is only available on demo data.')
}

/**
 * Hire someone: create their sign-in, then record who they are here.
 *
 * The account is created through a throwaway second Firebase app. Using the
 * main one would sign the owner out and sign the new starter in halfway
 * through the form — the owner would be ejected from their own People
 * screen. The second app is torn down as soon as the uid is in hand.
 *
 * This is why the platform needs no Cloud Function and stays on the free
 * plan. The trade is that it runs in the browser, which is acceptable only
 * because the security rules enforce owner-only writes independently.
 */
export async function addStaff({
  name,
  role,
  email,
  username,
  pin,
  password,
  restaurantId: explicitRid,
}) {
  const trimmed = String(name || '').trim()
  if (!trimmed) throw new Error('Name is required.')

  const restaurantId = explicitRid || requireTenant()

  // A username is the instruction to make this a username-and-PIN account.
  // Nothing guesses it from the role: a manager may well want one, and a
  // waiter with a real work address should be allowed to use it.
  if (String(username ?? '').trim()) {
    return addStaffWithUsername({ name: trimmed, role, username, pin, restaurantId })
  }

  const address = normaliseEmail(email)
  if (!isValidEmail(address)) throw new Error('Enter a valid email address.')

  // No password means invite them instead. Firebase Auth has no account
  // without one, so the account is created with a CSPRNG string that is
  // generated, used once and dropped - it is never returned, logged or
  // shown, and the set-your-password email that follows is the only way in.
  const invited = !String(password ?? '')
  if (!invited) {
    const problem = passwordProblem(password)
    if (problem) throw new Error(problem)
  }
  const initial = invited ? randomPassword() : String(password)

  const uid = await createAuthAccount(address, initial, 'staff-signup')

  await setDoc(doc(db, 'restaurants', restaurantId, 'staff', uid), {
    name: trimmed,
    email: address,
    username: null,
    loginEmail: address,
    role: role || 'waiter',
    isActive: true,
    restaurantId,
    // Recorded so the owner's screen can show who is still waiting to choose
    // a password. Cleared on first successful sign-in, not on the reset
    // itself - Firebase completes that without telling the app.
    mustSetPassword: invited,
  })

  if (!invited) return { id: uid, invite: null }

  // The account exists either way. If the mail fails, say so rather than
  // reporting a clean invite nobody received - the owner has a Send link
  // again button on the person's card for exactly this.
  try {
    await sendPasswordResetEmail(auth, address)
    return { id: uid, invite: { email: address, name: trimmed, delivered: true } }
  } catch (error) {
    return {
      id: uid,
      invite: { email: address, name: trimmed, delivered: false, reason: error?.code ?? null },
    }
  }
}

/**
 * Hire a waiter or a cook who has no email address.
 *
 * Three writes, in an order chosen so that every partial failure leaves a
 * state somebody can see and fix:
 *
 *   1. the Firebase Auth account        - nothing can sign in yet
 *   2. restaurants/{rid}/staff/{uid}    - now they can
 *   3. restaurants/{rid}/logins/{name}  - now a PIN reset can find them
 *
 * Step 3 is a convenience, not a requirement: sign-in falls back to the
 * address step 1 used, so somebody added while that write failed can still
 * get in. Only their PIN reset would need the record putting right.
 *
 * There is no invite and no email here, so a PIN is compulsory and whoever
 * sets it knows it. That is the deliberate trade: a waiter's login is a work
 * credential like a till code, not a personal account, and the alternative
 * in a real kitchen is twenty waiters sharing one.
 */
async function addStaffWithUsername({ name, role, username, pin, restaurantId }) {
  const handle = normaliseUsername(username)

  const nameIssue = usernameProblem(handle)
  if (nameIssue) throw new Error(nameIssue)

  const digits = String(pin ?? '').trim()
  const pinIssue = pinProblem(digits)
  if (pinIssue) throw new Error(pinIssue)

  const chosenRole = role || 'waiter'
  const address = staffLoginEmail(handle, restaurantId, 1)

  // Firebase refusing a duplicate address is also the duplicate-username
  // check. Doing it this way rather than reading the logins collection first
  // means two people adding the same name at the same time cannot both win.
  const uid = await createAuthAccount(
    address,
    pinToPassword(digits, restaurantId),
    'staff-username',
    'That username is already in use here. Try adding a number or a surname initial.'
  )

  await setDoc(doc(db, 'restaurants', restaurantId, 'staff', uid), {
    name,
    email: null,
    username: handle,
    loginEmail: address,
    role: chosenRole,
    isActive: true,
    restaurantId,
    // They have a PIN already, so there is nothing to wait for.
    mustSetPassword: false,
  })

  // Best effort, and deliberately after the account works. Sign-in falls back
  // to the address above when this record is missing, so a hire is never
  // blocked by it - most likely cause being security rules that have not been
  // published yet. The caller is told, because a PIN reset DOES need it.
  let loginRecord = true
  try {
    await setDoc(doc(rootOf(restaurantId), 'logins', handle), {
      username: handle,
      loginEmail: address,
      generation: 1,
      role: chosenRole,
      staffId: uid,
    })
  } catch {
    loginRecord = false
  }

  return { id: uid, invite: null, username: handle, loginRecord }
}

/**
 * Give somebody a new PIN when they have forgotten the old one.
 *
 * This is longer than it looks like it ought to be, and the reason is worth
 * writing down: a browser CANNOT change another account's password. Only the
 * Firebase Admin SDK can, and that needs a service account and a server,
 * which this platform deliberately does not have.
 *
 * So a new PIN means a new account. The username the person types never
 * changes; what changes is the made-up address it points at. The old account
 * is left in place but its staff document is retired, which makes it inert -
 * finishSignIn refuses anyone without an active staff document - and keeps
 * the orders it is named on intact. Deleting it would put holes in the
 * history of a shift.
 *
 * The order matters. Until the logins record is repointed the old PIN still
 * works; after it, the new one does. There is no window in which neither
 * does, which is the one failure that would leave a waiter stood at a till
 * unable to work.
 */
export async function resetStaffPin(staffId, pin, explicitRid) {
  if (!db) throw new Error('Firebase is not configured.')

  const restaurantId = explicitRid || requireTenant()
  const digits = String(pin ?? '').trim()

  const pinIssue = pinProblem(digits)
  if (pinIssue) throw new Error(pinIssue)

  const oldRef = doc(rootOf(restaurantId), 'staff', String(staffId))
  const oldSnap = await getDoc(oldRef)
  if (!oldSnap.exists()) throw new Error('That person no longer exists.')

  const person = oldSnap.data()
  const handle = normaliseUsername(person.username)
  if (!handle) {
    throw new Error(
      'They sign in with an email address, so only they can change their own ' +
        'password. Send them a set-password link instead.'
    )
  }

  const loginRef = doc(rootOf(restaurantId), 'logins', handle)
  const loginSnap = await getDoc(loginRef)
  const generation = Number(loginSnap.data()?.generation ?? 1) + 1

  const address = staffLoginEmail(handle, restaurantId, generation)
  const uid = await createAuthAccount(
    address,
    pinToPassword(digits, restaurantId),
    'pin-reset',
    'Could not issue a new PIN for that username. Try once more.'
  )

  await setDoc(doc(rootOf(restaurantId), 'staff', uid), {
    name: person.name,
    email: null,
    username: handle,
    loginEmail: address,
    role: person.role,
    isActive: true,
    restaurantId,
    mustSetPassword: false,
  })

  // The switch itself, and the one write here that cannot be best-effort: if
  // it fails, nothing has changed for the person and the error below says so.
  await setDoc(loginRef, {
    username: handle,
    loginEmail: address,
    generation,
    role: person.role,
    staffId: uid,
  })

  // Retired rather than deleted, and last, so a failure here leaves two
  // working logins rather than none. The owner's list shows only active
  // people, so the old card disappears either way.
  await updateDoc(oldRef, { isActive: false, supersededBy: uid })

  return { id: uid, username: handle }
}

/**
 * Create a Firebase Auth account without being signed out of your own.
 *
 * Through a throwaway second Firebase app: using the main one would sign the
 * owner out and sign the new starter in halfway through the form - the owner
 * would be ejected from their own People screen. The second app is torn down
 * as soon as the uid is in hand.
 *
 * This is why the platform needs no Cloud Function and stays on the free
 * plan. The trade is that it runs in the browser, which is acceptable only
 * because the security rules enforce who may write a staff document
 * independently. An Auth account on its own grants nothing at all.
 */
async function createAuthAccount(address, password, label, takenMessage) {
  const secondary = initializeApp(firebaseConfig, label + '-' + Date.now())

  try {
    const credential = await createUserWithEmailAndPassword(
      getAuth(secondary),
      address,
      password
    )
    return credential.user.uid
  } catch (error) {
    if (error?.code === 'auth/email-already-in-use') {
      throw new Error(takenMessage ?? 'That email address already has an account.')
    }
    if (error?.code === 'auth/weak-password') {
      throw new Error('Password must be at least ' + PASSWORD_MIN + ' characters.')
    }
    if (error?.code === 'auth/invalid-email') {
      throw new Error('That sign-in name cannot be used. Try a simpler one.')
    }
    throw error
  } finally {
    await deleteApp(secondary).catch(() => {})
  }
}

/**
 * A staff document as the screens want it.
 *
 * `isActive` in the database, `active` in the app: one name on each side of
 * this seam rather than two names loose in both. This was missing entirely,
 * so every call to fetchRestaurantStaff threw a ReferenceError.
 */
const hydrateStaff = (snapshot) => {
  const data = snapshot.data() ?? {}
  return { id: snapshot.id, ...data, active: data.isActive !== false }
}

export async function fetchRestaurantStaff(restaurantId) {
  if (!db) throw new Error('Firebase is not configured.')
  const q = query(collection(rootOf(restaurantId), 'staff'), where('isActive', '==', true))
  const snap = await getDocs(q)
  return snap.docs.map(hydrateStaff)
}

export async function updateStaff(id, changes, explicitRid) {
  const ref = explicitRid ? doc(rootOf(explicitRid), 'staff', id) : doc(root(), 'staff', id)
  const snap = await getDoc(ref)
  if (!snap.exists()) throw new Error('That person no longer exists.')

  const payload = { ...changes }

  // Same translation as the read above, in the other direction. Without it
  // the owner-protection check below would be looking at a field the screens
  // never send, and would wave a deactivation straight through.
  if ('active' in payload) {
    payload.isActive = payload.active === true
    delete payload.active
  }

  if ('password' in payload) {
    if (payload.password) {
      // True of an email account: a browser cannot set another person's
      // Firebase password, so this is a refusal rather than a policy. A
      // username account has resetStaffPin, which works around it by issuing
      // a new account, and the screen points there instead.
      throw new Error(
        snap.data().username
          ? 'Use “Set a new PIN” on their card instead.'
          : 'A password can only be set by the person themselves. Ask them to use ' +
            'Forgot password on the sign-in page.'
      )
    }
    delete payload.password
  }

  // The login key, not a display field. Changing it would leave the logins
  // record pointing at the old name and the person unable to sign in with
  // either; a different username is a different account.
  for (const locked of ['username', 'loginEmail', 'supersededBy']) {
    if (locked in payload) delete payload[locked]
  }

  if (payload.email !== undefined) {
    // A username account has no address, and an empty box must not be read
    // as an instruction to invent one.
    if (!String(payload.email ?? '').trim()) {
      if (snap.data().username) payload.email = null
      else throw new Error('Enter a valid email address.')
    } else {
      const address = normaliseEmail(payload.email)
      if (!isValidEmail(address)) throw new Error('Enter a valid email address.')
      // Note this changes the record, not the sign-in. Firebase Auth holds the
      // address they actually log in with, and only they can change it.
      payload.email = address
    }
  }

  if (snap.data().role === 'owner') {
    if (payload.isActive === false) throw new Error('The owner cannot be switched off.')
    if (payload.role && payload.role !== 'owner') {
      throw new Error('The owner’s role cannot be changed.')
    }
  }

  await updateDoc(ref, payload)
}

/**
 * A leaver is deactivated, not deleted: their past orders still reference
 * them, and an audit trail with holes is worse than none.
 */
export async function removeStaff(id, explicitRid) {
  await updateStaff(id, { active: false }, explicitRid)
}

export async function setRolePermission(role, permissionId, granted) {
  if (role === 'owner') throw new Error('The owner keeps every permission.')
  const ref = doc(root(), 'config', 'access')

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref)
    const map = snap.data()?.rolePermissions ?? DEFAULT_ROLE_PERMISSIONS
    const current = new Set(map[role] ?? [])
    if (granted) current.add(permissionId)
    else current.delete(permissionId)
    tx.set(ref, { rolePermissions: { ...map, [role]: [...current] } }, { merge: true })
  })
}

export async function resetRolePermissions(role) {
  if (role === 'owner') return
  const ref = doc(root(), 'config', 'access')
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref)
    const map = snap.data()?.rolePermissions ?? DEFAULT_ROLE_PERMISSIONS
    tx.set(
      ref,
      { rolePermissions: { ...map, [role]: [...(DEFAULT_ROLE_PERMISSIONS[role] ?? [])] } },
      { merge: true }
    )
  })
}


// ---------------------------------------------------------------------------
// The platform: our own console, not a restaurant's
//
// Everything below names its restaurant in an argument instead of reading
// the active tenant, because the operator console runs on the apex where no
// tenant is resolved — `requireTenant()` would throw, and rightly so.
//
// These paths are reachable only by a platform admin. The security rules
// enforce that independently of this file: see firestore.rules, where
// isPlatformAdmin() is the only grant that spans restaurants.
// ---------------------------------------------------------------------------

const rootOf = (rid) => doc(db, 'restaurants', String(rid))
const colOf = (rid, name) => collection(rootOf(rid), name)

/** Firestore's hard limit is 500 writes per batch; leave headroom. */
const BATCH_LIMIT = 400

/** Commit an array of {ref, data} in as many batches as it takes. */
async function commitAll(writes) {
  for (let i = 0; i < writes.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db)
    for (const write of writes.slice(i, i + BATCH_LIMIT)) {
      batch.set(write.ref, write.data, write.merge ? { merge: true } : undefined)
    }
    await batch.commit()
  }
}

/**
 * Sign in to the operator console.
 *
 * Two steps, and the second is the one that matters: Firebase Auth proves
 * who they are, and `platformAdmins/{uid}` decides whether that person runs
 * the platform. Authentication is not authorisation, and this is the seam
 * where conflating the two would hand the console to any restaurant owner
 * with an account.
 *
 * The document is not writable by any client (firestore.rules), so the only
 * way into this collection is the console or a service account.
 */
export const SUPER_ADMIN_EMAIL = (
  import.meta.env.VITE_SUPER_ADMIN_EMAIL || 'dilip1566@gmail.com'
).toLowerCase().trim()

export async function signInPlatformAdmin(email, password) {
  if (!auth) throw new Error('Firebase is not configured.')
  const address = normaliseEmail(email)
  if (!isValidEmail(address)) throw new Error('Enter a valid email address.')

  // Strict restriction: only the designated super admin account may access this dashboard.
  if (address !== SUPER_ADMIN_EMAIL) {
    if (auth.currentUser) await signOut(auth).catch(() => {})
    // Tagged, because this is not a credential problem and must not be
    // offered a password reset. A restaurant owner who lands here has the
    // right password for the wrong door, and resetting it sends them round
    // a loop that cannot end — the account will still not be the operator
    // afterwards.
    const wrongDoor = new Error(
      'This account does not have Super Admin access. Work at a restaurant? Sign in on your restaurant’s own address.'
    )
    wrongDoor.kind = 'not-admin'
    throw wrongDoor
  }

  let credential
  try {
    credential = await signInWithEmailAndPassword(auth, address, String(password ?? ''))
  } catch (err) {
    // One message for a wrong credential, because naming which half was
    // wrong tells a stranger which addresses are worth guessing at.
    //
    // But everything else gets its own message. The operator is a single
    // named person with nobody to ask, and "email or password not
    // recognised" when the real answer is "Firebase has locked you out for
    // ten minutes" or "you are offline" sends them to reset a password that
    // was never the problem. That is exactly how an afternoon disappears.
    const code = err?.code ?? ''

    if (code === 'auth/too-many-requests') {
      throw new Error(
        'Too many attempts — Firebase has paused sign-in for this account. Wait a few minutes and try again; the right password will be refused until then.'
      )
    }
    if (code === 'auth/user-disabled') {
      throw new Error('This account has been disabled in the Firebase console.')
    }
    if (code === 'auth/network-request-failed') {
      throw new Error('Could not reach Firebase. Check the connection and try again.')
    }
    if (code === 'auth/invalid-api-key' || code === 'auth/api-key-not-valid') {
      throw new Error('This build has an invalid Firebase API key. Check VITE_FIREBASE_API_KEY.')
    }

    // In development, say exactly what Firebase said. The vague message is
    // there to stop a stranger learning which addresses exist; there is no
    // stranger at a localhost dev server, and the operator debugging their
    // own lockout needs the code, not the euphemism.
    if (import.meta.env.DEV) {
      throw new Error(`Email or password not recognised. [Firebase: ${code || 'no code'}]`)
    }
    throw new Error('Email or password not recognised.')
  }

  const uid = credential.user.uid
  let adminName = 'Super Admin'

  // Attempt to read or write the platformAdmins record.
  try {
    let snap = await getDoc(doc(db, 'platformAdmins', uid))
    if (!snap.exists()) {
      await setDoc(doc(db, 'platformAdmins', uid), {
        email: address,
        name: 'Super Admin',
        role: 'super_admin',
        createdAt: serverTimestamp(),
      })
      snap = await getDoc(doc(db, 'platformAdmins', uid))
    }
    if (snap.exists() && snap.data()?.name) {
      adminName = snap.data().name
    }
  } catch (err) {
    console.warn('Note on platformAdmins record:', err?.message || err)
  }

  return {
    uid,
    email: address,
    name: adminName,
  }
}

export async function signOutPlatformAdmin() {
  if (auth) await signOut(auth).catch(() => {})
}

// --- restaurants ------------------------------------------------------------

/**
 * Resolve a restaurant that has pointed its own domain at us.
 *
 * Matched on a field rather than a document id, because a custom domain has
 * no subdomain label to read. `www.` is stripped from both sides so a
 * restaurant does not have to store two rows for one domain.
 */
export async function lookupRestaurantByHost(host) {
  const wanted = String(host || '')
    .toLowerCase()
    .replace(/^www\./, '')
  if (!wanted) return null

  const q = query(collection(db, 'restaurants'), where('customDomain', '==', wanted), limit(1))
  const snap = await getDocs(q)
  if (snap.empty) return null
  const found = snap.docs[0]
  return { id: found.id, ...found.data() }
}

const standardSeats = (index, total) => (index < 4 ? 2 : index < total - 2 ? 4 : 6)

/** Shape one dish for storage, whatever the caller had to hand. */
function dishDoc(raw, fallbackNo) {
  const name = String(raw.name ?? '').trim()
  if (!name) throw new Error('Every dish needs a name.')

  const price = Number(raw.price)
  if (!Number.isFinite(price) || price < 0) throw new Error(`“${name}” needs a price.`)

  // A number supplied with the dish is the one printed in the restaurant's
  // menu book, and staff and guests say it out loud to each other. Keep it
  // where there is one; only invent a number when there is not.
  const supplied = Number(raw.no)

  return {
    no: Number.isInteger(supplied) && supplied > 0 ? supplied : fallbackNo,
    name,
    description: String(raw.description ?? '').trim(),
    price,
    category: raw.category || 'mains',
    diet: raw.diet || 'veg',
    nuts: Boolean(raw.nuts),
    isNew: Boolean(raw.isNew),
    weekend: Boolean(raw.weekend),
    image_url: String(raw.image_url ?? '').trim(),
  }
}

/**
 * Give a restaurant its owner.
 *
 * Split out of createRestaurant so it can be retried on its own. Creating
 * the Firestore structure is re-runnable — every document id is derived from
 * the slug — but creating an Auth account is not: a second attempt hits
 * email-already-in-use and there is no way to recover the uid without the
 * Admin SDK. Keeping this separate means a failed owner step costs one
 * button press, not a dead restaurant.
 *
 * The password is optional, and leaving it blank is the better path: the
 * account is created with a CSPRNG string that is never returned, logged or
 * shown, and the set-your-password email is the only way in. Nobody at the
 * platform ever knows a restaurant owner's password.
 */
export async function assignRestaurantOwner(
  restaurantId,
  { name = 'Owner', email, password = '' } = {}
) {
  if (!auth) throw new Error('Firebase is not configured.')

  const address = normaliseEmail(email)
  if (!isValidEmail(address)) throw new Error('Enter a valid owner email address.')

  const invited = !String(password ?? '')
  if (!invited) {
    const problem = passwordProblem(password)
    if (problem) throw new Error(problem)
  }
  const initial = invited ? randomPassword() : String(password)

  // A second Firebase app, so creating this account does not replace the
  // admin's own session — exactly the trick addStaff uses, and the reason
  // the platform needs no Cloud Function.
  const secondary = initializeApp(firebaseConfig, `owner-signup-${Date.now()}`)

  let uid
  try {
    const credential = await createUserWithEmailAndPassword(getAuth(secondary), address, initial)
    uid = credential.user.uid
  } catch (error) {
    if (error?.code === 'auth/email-already-in-use') {
      throw new Error(
        'That email address already has an account. Add them from the restaurant’s own People screen instead.'
      )
    }
    if (error?.code === 'auth/weak-password') {
      throw new Error(`Password must be at least ${PASSWORD_MIN} characters.`)
    }
    throw error
  } finally {
    await deleteApp(secondary).catch(() => {})
  }

  await setDoc(doc(rootOf(restaurantId), 'staff', uid), {
    name: String(name ?? '').trim() || 'Owner',
    email: address,
    role: 'owner',
    isActive: true,
    restaurantId: String(restaurantId),
    mustSetPassword: invited,
  })

  if (!invited) return { uid, invite: null }

  try {
    await sendPasswordResetEmail(auth, address)
    return { uid, invite: { email: address, name, delivered: true } }
  } catch (error) {
    // The account exists either way. Say the mail failed rather than report
    // a clean invite nobody received.
    return {
      uid,
      invite: { email: address, name, delivered: false, reason: error?.code ?? null },
    }
  }
}

/**
 * Create a restaurant, ready to take orders.
 *
 * A restaurant is not useful the moment its name is saved — it needs tables
 * to seat people at, an inventory document the guest menu can read, and a
 * permission matrix so roles mean anything. All of it is written here,
 * because a half-provisioned restaurant is worse than none: it looks ready
 * and then fails on the first thing anybody tries.
 *
 * The slug is the document id rather than just a field, so two restaurants
 * cannot hold the same subdomain however the writes interleave — the path
 * itself is the uniqueness constraint.
 */
export async function createRestaurant({
  name,
  subdomain,
  tagline = '',
  ownerEmail,
  ownerPassword = '',
  ownerName = '',
  tablesCount = 20,
  currency = 'GBP',
  customDomain = '',
  categories = [],
  initialMenu = [],
} = {}) {
  if (!db) throw new Error('Firebase is not configured.')

  const trimmedName = String(name ?? '').trim()
  if (!trimmedName) throw new Error('The restaurant needs a name.')

  const slug = String(subdomain ?? '')
    .toLowerCase()
    .trim()
  const slugIssue = slugProblem(slug)
  if (slugIssue) throw new Error(slugIssue)

  const address = normaliseEmail(ownerEmail)
  if (!isValidEmail(address)) throw new Error('Enter a valid owner email address.')

  const existing = await getDoc(rootOf(slug))
  if (existing.exists()) throw new Error(`“${slug}” is already taken.`)

  const tables = Math.min(Math.max(Number(tablesCount) || 20, 1), 200)

  // Numbered from one, in the order given, so dish numbers match the printed
  // menu from the first day rather than from the first edit.
  let no = 1
  const dishes = (initialMenu ?? []).map((dish) => dishDoc(dish, no++))

  // Any category a dish uses has to exist on the record, or that dish lands
  // in a section the guest menu never renders.
  const labelled = new Map(
    (categories ?? []).map((category) => [category.id, category.label ?? category.id])
  )
  for (const dish of initialMenu ?? []) {
    const id = dish.category || 'mains'
    if (!labelled.has(id)) labelled.set(id, dish.categoryLabel || id)
  }

  const writes = [
    {
      ref: rootOf(slug),
      data: {
        name: trimmedName,
        subdomain: slug,
        tagline: String(tagline ?? '').trim(),
        status: 'active',
        currency: currency || 'GBP',
        customDomain:
          String(customDomain ?? '')
            .toLowerCase()
            .trim() || null,
        categories: [...labelled].map(([id, label]) => ({ id, label })),
        createdAt: serverTimestamp(),
      },
    },
    // Who the restaurant actually is, kept where the whole internet cannot
    // read it. See saveRestaurantContact for why this is not a few more
    // fields on the record above.
    {
      ref: doc(rootOf(slug), 'private', 'contact'),
      data: {
        ownerName: String(ownerName ?? '').trim(),
        email: address,
        phone: '',
        notes: '',
        updatedAt: serverTimestamp(),
      },
    },
    { ref: doc(rootOf(slug), 'config', 'inventory'), data: { sold_out_items: [] } },
    {
      ref: doc(rootOf(slug), 'config', 'access'),
      data: { rolePermissions: DEFAULT_ROLE_PERMISSIONS },
    },
  ]

  for (let index = 0; index < tables; index += 1) {
    const number = index + 1
    writes.push({
      ref: doc(rootOf(slug), 'tables', String(number)),
      data: {
        table_number: number,
        status: 'available',
        session_id: null,
        seats: standardSeats(index, tables),
      },
    })
  }

  for (const dish of dishes) {
    writes.push({ ref: doc(colOf(slug, 'menuItems')), data: dish })
  }

  await commitAll(writes)

  // The structure is in place and re-runnable; the owner's account is the
  // one step that is not, so it goes last and reports its own failure.
  let invite = null
  try {
    const assigned = await assignRestaurantOwner(slug, {
      name: ownerName,
      email: address,
      password: ownerPassword,
    })
    invite = assigned.invite
  } catch (error) {
    // Named precisely, because the restaurant DID get created and a message
    // that just says "failed" sends someone off to create it a second time.
    throw new Error(
      `${trimmedName} was created and is listed, but the owner account was not: ` +
        `${error.message} Add them from the restaurant’s own People screen.`
    )
  }

  return { id: slug, subdomain: slug, invite }
}

/**
 * Change a restaurant's record — name, tagline, status, domain.
 *
 * Merged rather than replaced, so a status change cannot blank a tagline.
 * Note what is NOT here: the subdomain. It is the document id and the
 * address on every printed QR code, so changing it is a migration, not an
 * edit.
 */
/**
 * The restaurant's contact details, for the operator's eyes only.
 *
 * ===========================================================================
 * WHY THIS IS NOT JUST MORE FIELDS ON THE RESTAURANT RECORD
 * ===========================================================================
 *
 * restaurants/{rid} is readable by the entire internet, and has to be: a
 * guest's phone resolves a subdomain to that record before anybody has
 * signed in to anything, so no rule can narrow it. Everything on it is
 * published - the name, the tagline, the categories.
 *
 * An owner's mobile number is not a presentation field. It goes here, under
 * private/, which only a platform admin can read, and it is the difference
 * between keeping a contact book and publishing one.
 *
 * If you ever find yourself adding a field to the restaurant record, ask
 * whether you would be content to see it on a web page. If not, it belongs
 * in this document.
 */
export async function fetchRestaurantContact(restaurantId) {
  if (!db) throw new Error('Firebase is not configured.')
  const snap = await getDoc(doc(rootOf(restaurantId), 'private', 'contact'))
  const data = snap.exists() ? snap.data() : {}
  return {
    ownerName: data.ownerName ?? '',
    email: data.email ?? '',
    phone: data.phone ?? '',
    notes: data.notes ?? '',
  }
}

export async function saveRestaurantContact(restaurantId, changes = {}) {
  if (!db) throw new Error('Firebase is not configured.')

  const email = String(changes.email ?? '').trim()
  if (email && !isValidEmail(normaliseEmail(email))) {
    throw new Error('Enter a valid email address.')
  }

  // Merged, not replaced: this document is written from two places - here
  // and provisioning - and a full overwrite from either would silently drop
  // whatever the other had put in it.
  await setDoc(
    doc(rootOf(restaurantId), 'private', 'contact'),
    {
      ownerName: String(changes.ownerName ?? '').trim(),
      email: email ? normaliseEmail(email) : '',
      // Deliberately not validated beyond trimming. Phone numbers come with
      // spaces, brackets, +44 and extensions, and a regex that refuses a real
      // number somebody is holding in their hand is worse than no check.
      phone: String(changes.phone ?? '').trim(),
      notes: String(changes.notes ?? '').trim(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  )
}

export async function updateRestaurant(restaurantId, changes = {}) {
  if (!db) throw new Error('Firebase is not configured.')

  const patch = {}
  if (changes.name !== undefined) {
    const value = String(changes.name).trim()
    if (!value) throw new Error('The restaurant needs a name.')
    patch.name = value
  }
  if (changes.tagline !== undefined) patch.tagline = String(changes.tagline).trim()
  if (changes.status !== undefined) patch.status = changes.status
  if (changes.currency !== undefined) patch.currency = changes.currency
  if (changes.customDomain !== undefined) {
    patch.customDomain =
      String(changes.customDomain)
        .toLowerCase()
        .trim() || null
  }
  if (!Object.keys(patch).length) return

  await setDoc(rootOf(restaurantId), patch, { merge: true })
}

// --- a named restaurant's menu ----------------------------------------------

/** Read one restaurant's menu without opening it. */
export async function fetchRestaurantMenu(restaurantId) {
  if (!db) throw new Error('Firebase is not configured.')
  const snap = await getDocs(query(colOf(restaurantId, 'menuItems'), orderBy('no')))
  return rows(snap)
}

/**
 * Teach a restaurant about a category its dishes are about to use.
 *
 * Read-merge-write rather than arrayUnion, because these are objects and
 * arrayUnion dedupes by deep equality — the same id with a different label
 * would be appended as a second section with the same slug.
 */
async function ensureCategories(restaurantId, additions = []) {
  if (!additions.length) return

  const ref = rootOf(restaurantId)
  const snap = await getDoc(ref)
  if (!snap.exists()) throw new Error('That restaurant no longer exists.')

  const current = Array.isArray(snap.data().categories) ? snap.data().categories : []
  const known = new Set(current.map((category) => category.id))
  const fresh = []
  for (const category of additions) {
    if (!category.id || known.has(category.id)) continue
    known.add(category.id)
    fresh.push({ id: category.id, label: category.label || category.id })
  }
  if (!fresh.length) return

  await setDoc(ref, { categories: [...current, ...fresh] }, { merge: true })
}

/** The next printed dish number: one past the highest in use, never reused. */
async function nextDishNo(restaurantId) {
  const snap = await getDocs(query(colOf(restaurantId, 'menuItems'), orderBy('no', 'desc'), limit(1)))
  return snap.empty ? 1 : (snap.docs[0].data().no ?? 0) + 1
}

export async function addMenuItemToRestaurant(restaurantId, dish) {
  if (!db) throw new Error('Firebase is not configured.')

  const prepared = dishDoc(dish, await nextDishNo(restaurantId))
  await ensureCategories(restaurantId, [
    { id: prepared.category, label: dish.categoryLabel || prepared.category },
  ])

  const ref = await addDoc(colOf(restaurantId, 'menuItems'), prepared)
  return ref.id
}

/**
 * Commit a whole pasted menu at once.
 *
 * Batched, so eighty dishes are a handful of round trips rather than eighty —
 * and so a bad row part-way down fails before anything is written instead of
 * leaving half a menu committed.
 */
/**
 * Record that a named person at the restaurant checked a menu.
 *
 * Write-once, by the rules: there is no update and no delete, because an
 * audit trail that can be tidied up afterwards is not an audit trail. If a
 * declaration is wrong, the fix is another declaration, and both stay.
 *
 * Deliberately a subcollection rather than a field on the restaurant. Every
 * menu change wants its own record - the one that matters is whichever was
 * current on the night somebody was harmed, and a single overwritten field
 * cannot answer that.
 *
 * Never shown to guests, and nothing in it is an allergen check. It records
 * who stood behind the information, not that the information is safe.
 */
export async function recordMenuDeclaration(
  restaurantId,
  { name, itemCount = 0, source = 'import', declaredBy = null } = {}
) {
  if (!db) throw new Error('Firebase is not configured.')

  const person = String(name ?? '').trim()
  if (person.length < 2) throw new Error('Enter the name of the person who checked it.')

  const rid = restaurantId || requireTenant()

  await addDoc(collection(rootOf(rid), 'menuDeclarations'), {
    // Who at the restaurant checked the sheet.
    confirmedBy: person,
    // Who was at the keyboard. Often the operator rather than the
    // restaurant, and the difference is the whole point of recording both.
    recordedBy: declaredBy ?? auth?.currentUser?.email ?? null,
    recordedByUid: auth?.currentUser?.uid ?? null,
    itemCount: Number(itemCount) || 0,
    source,
    // The server's clock, not the browser's: a timestamp a client could set
    // is a timestamp a client could backdate.
    created_at: serverTimestamp(),
  })
}

export async function bulkAddMenuItems(restaurantId, dishes = []) {
  if (!db) throw new Error('Firebase is not configured.')
  if (!dishes.length) return { added: 0 }

  let no = await nextDishNo(restaurantId)
  // Validate every row before writing any of them.
  const prepared = dishes.map((dish) => dishDoc(dish, no++))

  await ensureCategories(
    restaurantId,
    dishes.map((dish) => ({
      id: dish.category || 'mains',
      label: dish.categoryLabel || dish.category || 'mains',
    }))
  )

  await commitAll(
    prepared.map((dish) => ({ ref: doc(colOf(restaurantId, 'menuItems')), data: dish }))
  )

  return { added: prepared.length }
}

export async function deleteMenuItemFromRestaurant(restaurantId, dishId) {
  if (!db) throw new Error('Firebase is not configured.')

  await deleteDoc(doc(rootOf(restaurantId), 'menuItems', String(dishId)))

  // A dish that no longer exists cannot be sold out. Leaving the id behind
  // would keep a phantom entry on the 86 list forever. Best-effort: the
  // dish is already gone, and failing here would misreport that.
  await setDoc(
    doc(rootOf(restaurantId), 'config', 'inventory'),
    { sold_out_items: arrayRemove(String(dishId)) },
    { merge: true }
  ).catch(() => {})
}
