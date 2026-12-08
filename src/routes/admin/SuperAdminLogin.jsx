import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAdmin } from '../../admin/context'
import { isValidEmail } from '../../lib/validate'
import { Banner, Button, Field, inputClass } from '../../components/ui'
import { PasswordField } from '../../components/PasswordField'

/**
 * Sign in to the operator console.
 *
 * Kept visibly apart from a restaurant's staff sign-in, because they are not
 * the same door and a tired person must never wonder which one they are at.
 * A restaurant owner reaching this screen has gone wrong, and the line at the
 * bottom says so and points them home rather than letting them try their
 * password three times.
 */
export default function SuperAdminLogin() {
  const { admin, signIn, signedOutElsewhere, dismissSignedOut } = useAdmin()
  const [form, setForm] = useState({ email: '', password: '' })
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  // Where they were headed before the guard sent them here.
  const from = location.state?.from ?? '/admin'

  useEffect(() => {
    if (admin) navigate(from, { replace: true })
  }, [admin, from, navigate])

  const emailLooksWrong = touched && form.email.length > 0 && !isValidEmail(form.email)

  // Carry a whole address across, never a half-typed one: a fragment sitting
  // in the box on the next screen is worse than an empty box.
  const resetHref = isValidEmail(form.email)
    ? `/reset?email=${encodeURIComponent(form.email.trim())}`
    : '/reset'

  const set = (field) => (event) => {
    setError(null)
    setForm((f) => ({ ...f, [field]: event.target.value }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setTouched(true)

    if (!isValidEmail(form.email)) {
      setError(new Error('Enter a valid email address.'))
      return
    }

    setBusy(true)
    setError(null)
    try {
      await signIn(form.email, form.password)
    } catch (err) {
      setError(err)
      setForm((f) => ({ ...f, password: '' }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="wash grid min-h-full place-items-center px-6 py-10">
      <div className="w-full max-w-[360px]">
        <div className="mb-8 text-center">
          <p className="font-display text-[34px] leading-none">Happy Table</p>
          <p className="mt-2.5 text-[12px] uppercase tracking-[0.14em] text-ink-faint">
            Operator console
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
            label="Email"
            hint={emailLooksWrong ? 'That does not look like an email address' : null}
          >
            <input
              type="email"
              autoComplete="username"
              inputMode="email"
              autoCapitalize="none"
              spellCheck="false"
              required
              autoFocus
              value={form.email}
              onChange={set('email')}
              onBlur={() => setTouched(true)}
              aria-invalid={emailLooksWrong || undefined}
              placeholder={`you@happytable.co.uk`}
              className={`${inputClass} ${emailLooksWrong ? 'border-state-late' : ''}`}
            />
          </Field>

          <Field label="Password">
            <PasswordField
              autoComplete="current-password"
              required
              value={form.password}
              onChange={set('password')}
              placeholder="••••••••"
            />
          </Field>

          {/* Quiet and small, but always there. It carries whatever address
              is already typed, so reaching it costs one tap and no retyping.
              Without it the only person who can run the platform has no way
              back in at all — there is no colleague to ask. */}
          <div className="flex justify-end">
            <Link
              to={resetHref}
              className="text-[12px] text-ink-faint underline decoration-line-strong underline-offset-2 transition-colors hover:text-ink"
            >
              Forgot your password?
            </Link>
          </div>

          <Button type="submit" full size="lg" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>

        <div className="mt-4 min-h-[52px]">
          <Banner tone="bad" onDismiss={() => setError(null)}>
            {error}
          </Banner>

          {/* A rejected sign-in is the moment the link is actually wanted,
              and the moment it is furthest from the eye.

              But not for every rejection. Someone told their account is not
              the operator has the right password for the wrong door, and
              offering them a reset sends them round a loop that cannot end.
              They need their restaurant's address, so that is what they get. */}
          {error && error.kind !== 'not-admin' && (
            <Link to={resetHref}>
              <Button variant="secondary" full size="sm" className="mt-2">
                Send me a reset link &rarr;
              </Button>
            </Link>
          )}
        </div>

        {/* The wrong-door case, answered before they try their password. */}
        <p className="mt-6 text-center text-[12px] leading-relaxed text-ink-faint">
          Work at a restaurant? Your sign-in is on your restaurant&rsquo;s own
          address, not here.
          <br />
          <Link to="/" className="mt-1 inline-block text-ink-soft hover:text-ink">
            &larr; Back to happytable.co.uk
          </Link>
        </p>
      </div>
    </div>
  )
}
