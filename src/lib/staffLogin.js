/**
 * Usernames and PINs for staff who have no email address.
 *
 * ===========================================================================
 * WHY THIS FILE EXISTS
 * ===========================================================================
 *
 * A restaurant with twenty waiters does not have twenty work email addresses.
 * Asking the owner to invent them, or to borrow the staff member's personal
 * Gmail, is the single thing most likely to stop a restaurant ever getting
 * past the People screen.
 *
 * So: the owner and the managers sign in with a real email address, and
 * everybody else signs in with a first name and a short PIN, the way they
 * already do on every till in the country.
 *
 * Firebase Auth only understands email addresses, so each username is backed
 * by a made-up address on a subdomain we own and never deliver mail to:
 *
 *     rishi  ->  rishi@regalswee.staff.happytable.co.uk
 *
 * The restaurant's own id is in there, which is what stops Bobby's `rishi`
 * and Regal Sweet Mart's `rishi` being the same account.
 *
 * ===========================================================================
 * WHAT TO KNOW BEFORE CHANGING ANY OF THIS
 * ===========================================================================
 *
 * 1. The app never stores a PIN. It is turned into a Firebase password and
 *    handed straight to Firebase, which hashes it. Nothing readable from the
 *    browser contains it.
 *
 * 2. Four digits is ten thousand possibilities. That is a bank-card PIN, and
 *    it is the right strength for a login whose worst case is a free dessert
 *    rung in on the wrong table — but it is only safe because Firebase locks
 *    an account after repeated wrong attempts. Do not move this check to the
 *    client and do not remove the lockout.
 *
 * 3. The address is NOT re-derived at sign-in. It is looked up in
 *    restaurants/{rid}/logins/{username}. That indirection is what makes a
 *    forgotten PIN fixable: the browser cannot change another account's
 *    password (only the Admin SDK can), so resetting a PIN means pointing
 *    the username at a brand new account. See resetStaffPin.
 */

/**
 * Where made-up staff addresses live.
 *
 * Deliberately a subdomain of the real domain rather than example.com or a
 * domain somebody else might register: an address that could one day belong
 * to a stranger is an address a stranger could one day take a password reset
 * for. Nothing is ever delivered here, and nothing should ever be configured
 * to deliver here.
 */
export const STAFF_EMAIL_DOMAIN = 'staff.happytable.co.uk'

/** 2–20 characters, starting with a letter. Letters, numbers, dots, hyphens. */
const USERNAME_SHAPE = /^[a-z][a-z0-9.-]{1,19}$/

/** Four to eight digits. Four is the default; six is offered for managers. */
const PIN_SHAPE = /^[0-9]{4,8}$/

export const PIN_LENGTH = 4

/**
 * Names the sign-in box has to keep for itself.
 *
 * `admin` and `owner` are here because a waiter called "Owner" on the staff
 * board is a confusion worth preventing, not because anything breaks.
 */
const RESERVED = new Set(['admin', 'owner', 'root', 'staff', 'test', 'support', 'help'])

/** "Rishi K." -> "rishik" */
export function slugifyUsername(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 20)
}

/** Lowercased and trimmed, for comparing and for building a path. */
export function normaliseUsername(value) {
  return String(value ?? '').trim().toLowerCase()
}

/** Null when the username is usable, otherwise why it is not. */
export function usernameProblem(value) {
  const username = normaliseUsername(value)
  if (!username) return 'Choose a username.'
  if (username.includes('@')) return 'A username has no @ in it — that is an email address.'
  if (username.length < 2) return 'A username needs at least two characters.'
  if (username.length > 20) return 'Keep a username to twenty characters or fewer.'
  if (!USERNAME_SHAPE.test(username)) {
    return 'Use lowercase letters, numbers, dots and hyphens, starting with a letter.'
  }
  if (username.endsWith('.') || username.endsWith('-')) {
    return 'A username cannot end with a dot or a hyphen.'
  }
  if (username.includes('..')) return 'A username cannot contain two dots in a row.'
  if (RESERVED.has(username)) return `“${username}” is kept for the app. Try another.`
  return null
}

/** Null when the PIN is usable, otherwise why it is not. */
export function pinProblem(value) {
  const pin = String(value ?? '').trim()
  if (!pin) return 'Choose a PIN.'
  if (!/^[0-9]+$/.test(pin)) return 'A PIN is digits only.'
  if (!PIN_SHAPE.test(pin)) return 'Use between four and eight digits.'
  if (/^(.)\1+$/.test(pin)) return 'Not all the same digit — that is the first one anybody tries.'
  if (pin === '1234' || pin === '0123' || pin === '12345678' || pin === '123456') {
    return 'That is the most guessed PIN there is. Pick another.'
  }
  return null
}

/**
 * Something that looks like an email address, rather than a username.
 *
 * One box on the sign-in screen serves both, and this is the whole of how it
 * decides. An @ is the only reliable difference, and it is one a tired person
 * cannot get wrong by accident.
 */
export function looksLikeEmail(value) {
  return String(value ?? '').includes('@')
}

/**
 * The made-up address behind a username.
 *
 * `generation` exists only for PIN resets. A browser cannot change another
 * account's password, so a new PIN means a new account, which means a new
 * address; the username the person types never changes.
 */
export function staffLoginEmail(username, restaurantId, generation = 1) {
  const name = normaliseUsername(username)
  const rid = String(restaurantId ?? '').toLowerCase()
  const suffix = Number(generation) > 1 ? `.r${Number(generation)}` : ''
  return `${name}${suffix}@${rid}.${STAFF_EMAIL_DOMAIN}`
}

/**
 * The Firebase password behind a PIN.
 *
 * Firebase refuses anything shorter than six characters, and four digits is
 * four characters, so the PIN is padded into a longer string. The padding is
 * public — it is in this file, which ships to the browser — and adds no
 * secrecy whatsoever. It is here to satisfy Firebase's length rule and to
 * make sure the same PIN at two different restaurants is not the same
 * password. The security of a PIN is its lockout, not its length.
 *
 * It must stay stable for the life of an account: change the formula and
 * every existing PIN stops working.
 */
export function pinToPassword(pin, restaurantId) {
  const digits = String(pin ?? '').trim()
  const rid = String(restaurantId ?? '').toLowerCase()
  return `pin.${digits}.${rid}`
}

/** True for an address this app invented, so a screen can show the username instead. */
export function isStaffLoginEmail(value) {
  return String(value ?? '').toLowerCase().endsWith(`.${STAFF_EMAIL_DOMAIN}`)
}

/** `rishi.r2@regalswee.staff.happytable.co.uk` -> `rishi` */
export function usernameFromLoginEmail(value) {
  const local = String(value ?? '').split('@')[0] ?? ''
  return local.replace(/\.r[0-9]+$/, '').toLowerCase()
}

/**
 * What to show as "how this person signs in".
 *
 * A staff record carries either a real email address or a username. Screens
 * ask this rather than reaching for `email`, because rendering
 * `rishi@regalswee.staff.happytable.co.uk` to an owner would invite them to
 * try sending mail to it.
 */
export function signInHandle(person) {
  if (person?.username) return `@${person.username}`
  if (isStaffLoginEmail(person?.email)) return `@${usernameFromLoginEmail(person.email)}`
  return person?.email ?? ''
}
