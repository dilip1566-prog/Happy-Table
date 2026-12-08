import { useEffect, useMemo, useState } from 'react'
import { signInPlatformAdmin, signOutPlatformAdmin, watchAuthUser } from '../data'
import { AdminContext } from './context'

/**
 * Who is running the platform, on this tab.
 *
 * sessionStorage rather than localStorage, deliberately: this console can
 * suspend a restaurant and read every account on the platform, so a session
 * that outlives the browser window is a session nobody remembers to end.
 * Closing the tab signs out.
 *
 * What is stored here is a convenience, not a credential. In Firestore mode
 * the real gate is `platformAdmins/{uid}`, which is checked at sign-in and
 * again by the security rules on every single read and write — so editing
 * this record by hand opens the console's chrome and nothing behind it. That
 * ordering is the point: the UI is a convenience, the rules are the
 * enforcement.
 */
const STORAGE_KEY = 'happytable-superadmin-session'

const SUPER_ADMIN_EMAIL = (
  import.meta.env.VITE_SUPER_ADMIN_EMAIL || 'dilip1566@gmail.com'
).toLowerCase().trim()

function readStored() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed?.email?.toLowerCase().trim() !== SUPER_ADMIN_EMAIL) {
      sessionStorage.removeItem(STORAGE_KEY)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function AdminProvider({ children }) {
  const [admin, setAdmin] = useState(readStored)
  // Why this exists, said once and referred to from the staff provider too.
  //
  // A browser holds ONE Firebase sign-in per project, shared by every tab,
  // and this record is per tab. They can disagree - and when a staff sign-in
  // in another tab failed its checks, the app signed Firebase out and took
  // this console with it. The screen went on showing the operator's name
  // while every write came back "Missing or insufficient permissions",
  // because Firestore could see what the screen could not.
  //
  // So the screen follows Firebase rather than assuming. Being logged out is
  // not the problem; being logged out and not told is.
  const [signedOutElsewhere, setSignedOutElsewhere] = useState(false)

  useEffect(() => {
    let first = true
    return watchAuthUser((user) => {
      // The first callback is Firebase reporting the session it restored on
      // load, not a change. Acting on it would log out anybody who refreshed
      // before that restore finished.
      if (first) {
        first = false
        if (user) return
      }

      if (user) {
        setSignedOutElsewhere(false)
        return
      }

      // Nobody is signed in. Whatever this tab believes, it is wrong.
      setAdmin((current) => {
        if (current) setSignedOutElsewhere(true)
        return null
      })
      try {
        sessionStorage.removeItem(STORAGE_KEY)
      } catch {
        /* non-fatal */
      }
    })
  }, []) // STRICT UNMOUNT

  const value = useMemo(
    () => ({
      admin,

      /** True once a sign-in elsewhere has ended this one. */
      signedOutElsewhere,
      dismissSignedOut: () => setSignedOutElsewhere(false),

      signIn: async (email, password) => {
        const person = await signInPlatformAdmin(email, password)
        setSignedOutElsewhere(false)
        setAdmin(person)
        try {
          sessionStorage.setItem(STORAGE_KEY, JSON.stringify(person))
        } catch {
          /* private mode — the session just won't survive a reload */
        }
        return person
      },

      signOut: async () => {
        // Clear our own record first. If the Firebase sign-out is slow or
        // fails, the console must already be locked rather than sitting
        // open while we wait on the network.
        setAdmin(null)
        try {
          sessionStorage.removeItem(STORAGE_KEY)
        } catch {
          /* non-fatal */
        }
        await signOutPlatformAdmin()
      },
    }),
    [admin, signedOutElsewhere]
  )

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>
}
