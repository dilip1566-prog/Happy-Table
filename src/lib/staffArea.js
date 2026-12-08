/**
 * The staff area has one set of screens and several addresses.
 *
 * ===========================================================================
 * /owner  /manager  /waiter  — all the same screens.
 * ===========================================================================
 *
 * Not three copies and not redirects: App.jsx mounts one route subtree once
 * per name, so there is nothing to keep in step. What differs is only the
 * word in the address bar, and the reason that is worth any code at all is
 * that people read it. An owner who landed on a URL saying "manager"
 * concluded they had been given the wrong account, and said so.
 *
 * Every name works for everybody, so no bookmark ever breaks and nobody is
 * locked out by following a colleague's link. The name only decides where
 * somebody is sent when they have expressed no preference.
 *
 * What the screens actually permit is decided by the staff document and the
 * security rules, and is not affected by any of this. An address is a label,
 * never a credential: /owner does not make anybody an owner.
 */

/** Every name the staff area answers to. Order is not significant. */
export const STAFF_AREAS = ['/owner', '/manager', '/waiter']

/**
 * The one written into the permission tables and the tab list.
 *
 * Having a canonical name means those tables are written once rather than
 * once per address, which is what stops a fourth name being added one day
 * and quietly missing from a lookup.
 */
export const CANONICAL_AREA = '/manager'

/** Where each role is sent when nothing else decides it. */
const AREA_BY_ROLE = {
  owner: '/owner',
  manager: '/manager',
  waiter: '/waiter',
  // Kitchen staff live at /kitchen, which is a different screen entirely.
  // Listed so that a cook who is also given floor access lands somewhere
  // sensible rather than falling through to a word that is wrong for them.
  kitchen: '/manager',
}

const AREA_PATTERN = /^\/(owner|manager|waiter)(?=\/|$)/

export function areaForRole(role) {
  return AREA_BY_ROLE[role] ?? CANONICAL_AREA
}

/** Which name this address was entered at. */
export function areaOf(pathname) {
  return AREA_PATTERN.exec(String(pathname ?? ''))?.[0] ?? CANONICAL_AREA
}

/**
 * Rewrite an address to use a different one of the names.
 *
 * Anything that is not in the staff area comes back untouched, which is why
 * the pattern is anchored and requires a boundary: /kitchen must survive
 * this, and so must a future /managers-report.
 */
export function inArea(path, area) {
  return String(path ?? '').replace(AREA_PATTERN, area)
}

/** The same address under the canonical name, for looking things up. */
export function canonical(path) {
  return inArea(path, CANONICAL_AREA)
}
