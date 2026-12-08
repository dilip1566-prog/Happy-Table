import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { useRestaurant } from '../tenant/context'
import { isValidEmail } from '../lib/validate'
import { looksLikeEmail, usernameProblem } from '../lib/staffLogin'
import { areaForRole, canonical, inArea } from '../lib/staffArea'
import { Banner, Button, Field, inputClass } from '../components/ui'
import { PasswordField } from '../components/PasswordField'

/** Which screen this person should land on, in order of preference. */
const HOME_BY_PERMISSION = [
  ['floor.view', '/manager'],
  ['orders.view', '/kitchen'],
  ['billing.view', '/manager/billing'],
  ['menu.view', '/manager/menu'],
  ['reports.sales', '/manager/sales'],
  ['staff.manage', '/manager/people'],
  ['staff.pin', '/manager/people'],
]

const ROUTE_PERMISSION = {
  '/manager': 'floor.view',
  '/manager/menu': 'menu.view',
  '/manager/billing': 'billing.view',
  '/manager/sales': 'reports.sales',
  '/manager/people': 'staff.manage',
  '/kitchen': 'orders.view',
}

/**
 * Where to send somebody who has just signed in.
 *
 * The tables above are written under /manager, the canonical name; an owner
 * arriving at /owner/people is read against /manager/people, and the answer
 * is written back out under whichever word belongs to their role.
 *
 * The rewrite is applied to the remembered destination as well as the
 * default. Signing out of /owner leaves /owner as the remembered
 * destination, and the next person on that tablet is usually a waiter - who
 * would then be looking at the word the owner asked us to remove, which is
 * the same confusion the other way round.
 */
function landingFor(requested, can, role) {
  const forRole = (path) => inArea(path, areaForRole(role))

  const needed = requested ? ROUTE_PERMISSION[canonical(requested)] : null
  if (requested && (!needed || can(needed))) return forRole(requested)

  const match = HOME_BY_PERMISSION.find(([permission]) => can(permission))
  return match ? forRole(match[1]) : '/'
}

/**
 * Staff sign-in. One box, two kinds of account.
 *
 * ===========================================================================
 * An owner or a manager signs in with an email address and a password.
 * A waiter or a cook signs in with a first name and a PIN.
 * ===========================================================================
 *
 * The reason there is one box rather than two tabs is the person standing at
 * it. A waiter does not know, and should not have to know, that the app
 * thinks of their login as a different kind of thing from the manager's. They
 * know their name is Rishi and their number is 4821. So the box takes
 * whatever they have, and the only thing that decides which door it opens is
 * whether what they typed contains an @ — the one difference nobody gets
 * wrong by accident.
 *
 * Everything below the box follows that choice. Typing an email offers a
 * password reset, because a reset email can reach them. Typing a username
 * does not, because there is no address to send it to — it says who to ask
 * instead, which is the true answer and the one a dead-end link would hide.
 */
export default function Login() {
  const restaurant = useRestaurant()
  const [params] = useSearchParams()

  // Two ways to be prefilled. ?email= is carried here by the reset screen so
  // somebody who has just set a password is not asked to type their own
  // address straight back in. ?u= exists so a tablet at the pass can be
  // bookmarked for the person who works it.
  const [form, setForm] = useState({
    identifier: params.get('email') ?? params.get('u') ?? '',
    secret: '',
  })
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const { signIn, user, can, ready, signedOutElsewhere, dismissSignedOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const requested = location.state?.from ?? null

  useEffect(() => {
    if (!user || !ready) return
    // The remembered destination belongs to whoever was here last. Sending the
    // next person to a page their role cannot open greets them with a padlock,
    // so fall back to the first screen they actually have.
    navigate(landingFor(requested, can, user.role), { replace: true })
  }, [user, ready, requested, can, navigate])

  const typed = form.identifier.trim()
  const byEmail = looksLikeEmail(typed)

  // Only complain about something that is trying to be an address. A waiter
  // halfway through typing "rishi" is not making a mistake.
  const emailLooksWrong = touched && byEmail && !isValidEmail(typed)
  const usernameLooksWrong = touched && !byEmail && typed.length > 0 && Boolean(usernameProblem(typed))

  // Only pass an address on that is worth prefilling. Half an email in the
  // box on the next screen is worse than an empty one.
  const resetHref = isValidEmail(typed) ? `/reset?email=${encodeURIComponent(typed)}` : '/reset'

  const set = (field) => (event) => {
    setError(null)
    setForm((f) => ({ ...f, [field]: event.target.value }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setTouched(true)

    if (byEmail && !isValidEmail(typed)) {
      setError(new Error('Enter a valid email address.'))
      return
    }
    if (!byEmail) {
      const problem = usernameProblem(typed)
      if (problem) {
        setError(new Error(problem))
        return
      }
    }

    setBusy(true)
    setError(null)
    try {
      await signIn(typed, form.secret)
    } catch (err) {
      setError(err)
      setForm((f) => ({ ...f, secret: '' }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="wash grid min-h-full place-items-center px-6 py-10">
      <div className="w-full max-w-[340px]">
        <div className="mb-7 text-center">
          <p className="font-display text-[40px] leading-none">{restaurant.name}</p>
          <p className="mt-2 text-[12px] uppercase tracking-[0.14em] text-ink-faint">
            Staff sign in
          </p>
        </div>

          {/* Said out loud, because the alternative is what used to happen:
              the screen kept showing a name, every save came back "Missing
              or insufficient permissions", and nobody could tell those two
              facts were the same fact. A browser holds one Firebase sign-in
              across all its tabs, so signing in - or failing to - anywhere
              else ends this one. */}
          {signedOutElsewhere && (
            <Banner tone="bad" onDismiss={dismissSignedOut}>
              You were signed out, because somebody signed in on another tab
              or window of this browser. Only one account at a time, per
              browser. Sign in again to carry on.
            </Banner>
          )}

        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field
            label="Email or username"
            hint={
              emailLooksWrong
                ? 'That does not look like an email address'
                : usernameLooksWrong
                  ? usernameProblem(typed)
                  : 'Managers use their email. Everyone else, just your first name.'
            }
          >
            <input
              // Deliberately not type="email": the browser would refuse to
              // submit "rishi" and show its own message, which is wrong here.
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck="false"
              required
              value={form.identifier}
              onChange={set('identifier')}
              onBlur={() => setTouched(true)}
              aria-invalid={emailLooksWrong || usernameLooksWrong || undefined}
              placeholder="rishi"
              className={`${inputClass} ${
                emailLooksWrong || usernameLooksWrong ? 'border-state-late' : ''
              }`}
            />
          </Field>

          {/* The label follows what they typed, so the field asks for the
              thing they actually have in their head. */}
          <Field label={byEmail ? 'Password' : 'PIN'}>
            <PasswordField
              autoComplete="current-password"
              required
              // A numeric keypad for a PIN on a phone, and the full keyboard
              // for a password. inputMode rather than type="number", which
              // would strip a leading zero.
              inputMode={byEmail ? 'text' : 'numeric'}
              value={form.secret}
              onChange={set('secret')}
              placeholder={byEmail ? '••••••••' : '••••'}
            />
          </Field>

          {/* Only where it can actually help. A username has no inbox, so a
              reset link would be a door onto a wall. */}
          {byEmail && (
            <div className="flex justify-end">
              <Link
                to={resetHref}
                className="text-[12px] text-ink-faint underline decoration-line-strong underline-offset-2 transition-colors hover:text-ink"
              >
                Forgot your password?
              </Link>
            </div>
          )}

          <Button type="submit" full size="lg" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>

        {byEmail ? (
          /* First shift, no password yet. Without this line the only route in
             is a link labelled for a password they have never had. */
          <p className="mt-3.5 text-center text-[12px] leading-relaxed text-ink-faint">
            First time signing in?{' '}
            <Link to={resetHref} className="font-semibold text-accent hover:underline">
              Set your password
            </Link>
          </p>
        ) : (
          /* The honest answer, rather than a link that cannot work. Whoever
             is on shift can issue a new PIN from the People screen in about
             ten seconds, which is faster than any email would be anyway. */
          <p className="mt-3.5 text-center text-[12px] leading-relaxed text-ink-faint">
            Forgotten your PIN? Ask your manager — they can set a new one on the
            spot.
          </p>
        )}

        <div className="mt-4 min-h-[52px]">
          <Banner tone="bad" onDismiss={() => setError(null)}>
            {error}
          </Banner>

          {/* A rejected sign-in is the moment the link is actually wanted, and
              the moment it is furthest from the eye. Repeat it here rather
              than make them hunt back up the form — but again, only for the
              door where it leads somewhere. */}
          {error && byEmail && (
            <Link to={resetHref}>
              <Button variant="secondary" full size="sm" className="mt-2">
                Set or reset your password &rarr;
              </Button>
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
