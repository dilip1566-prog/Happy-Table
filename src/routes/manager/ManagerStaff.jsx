import { useEffect, useState } from 'react'
import {
  addStaff,
  removeStaff,
  resetRolePermissions,
  resetStaffPin,
  sendPasswordReset,
  setRolePermission,
  subscribe,
  updateStaff,
} from '../../data'
import { useAuth } from '../../auth/context'
import {
  LOCKED_ROLES,
  PERMISSIONS,
  PERMISSION_GROUPS,
  ROLES,
  roleLabel,
} from '../../auth/permissions'
import {
  Banner,
  Button,
  Card,
  Field,
  SectionTitle,
  Spinner,
  Switch,
  inputClass,
} from '../../components/ui'
import { PasswordField } from '../../components/PasswordField'
import { CopyableLink } from '../../components/CopyableLink'
import { PASSWORD_MIN } from '../../lib/passwords'
import {
  PIN_LENGTH,
  pinProblem,
  signInHandle,
  slugifyUsername,
  usernameProblem,
} from '../../lib/staffLogin'

/**
 * Owner-only: who works here, and what each role may do.
 *
 * The matrix is the point. Rather than four hard-coded roles, the owner sets
 * each capability per role — so "the manager can do everything except see the
 * takings" is a switch, not a code change.
 *
 * The owner's own row is fixed. There has to be one account that can always
 * undo a mistake, including a mistake made on this screen.
 */
export default function ManagerStaff() {
  const { user, can } = useAuth()
  const [staff, setStaff] = useState([])
  const [access, setAccess] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(null)
  const [notice, setNotice] = useState(null)

  useEffect(() => {
    const offStaff = subscribe('staff', (rows) => {
      setStaff(rows)
      setLoading(false)
    })
    const offAccess = subscribe('access', setAccess)
    return () => {
      offStaff()
      offAccess()
    } // STRICT UNMOUNT
  }, [])

  const toggle = async (role, permissionId, granted) => {
    setBusy(`${role}:${permissionId}`)
    setError(null)
    try {
      await setRolePermission(role, permissionId, granted)
    } catch (err) {
      setError(err)
    } finally {
      setBusy(null)
    }
  }

  if (loading) return <Spinner label="Loading people" />

  return (
    <div className="space-y-9">
      {/* Sticky, because this screen is taller than a laptop and the thing
          that fails - saving a card at the bottom - puts its explanation at
          the top, where nobody is looking. An error nobody can see reads as
          a button that does nothing. */}
      {(error || notice) && (
        <div className="sticky top-[70px] z-30 space-y-2">
          {error && (
            <Banner tone="bad" onDismiss={() => setError(null)}>
              {error}
            </Banner>
          )}
          {notice && (
            <Banner tone="good" onDismiss={() => setNotice(null)}>
              {notice}
            </Banner>
          )}
        </div>
      )}

      {/* Who may do what is the owner's business. A manager who is only here
          to get a new starter signed in does not see this half at all, which
          is the difference between staff.pin and staff.manage. */}
      {can('staff.manage') && (
        <AccessMatrix access={access} busy={busy} onToggle={toggle} onError={setError} />
      )}

      <People
        staff={staff}
        currentUserId={user?.id}
        fullAccess={can('staff.manage')}
        onError={setError}
        onNotice={setNotice}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// The matrix
// ---------------------------------------------------------------------------

function AccessMatrix({ access, busy, onToggle, onError }) {
  return (
    <section>
      <SectionTitle hint="Tick what each role is allowed to do. Changes apply to every signed-in device immediately.">
        What each role can do
      </SectionTitle>

      <Card className="overflow-hidden">
        {/* Desktop: a real matrix. */}
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-line">
                <th className="px-5 py-3 text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-faint">
                  Capability
                </th>
                {ROLES.map((role) => (
                  <th key={role.id} className="px-3 py-3 text-center">
                    <span className="block text-[13px] font-bold">{role.label}</span>
                    <span className="mt-0.5 block text-[11px] font-normal text-ink-faint">
                      {LOCKED_ROLES.includes(role.id) ? 'always full' : role.blurb}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSION_GROUPS.map((group) => (
                <GroupRows
                  key={group}
                  group={group}
                  access={access}
                  busy={busy}
                  onToggle={onToggle}
                />
              ))}
            </tbody>
          </table>
        </div>

        {/* Tablet & phone: one role at a time, because a 4-column matrix at
            375px is unreadable. */}
        <div className="lg:hidden">
          <StackedMatrix access={access} busy={busy} onToggle={onToggle} />
        </div>
      </Card>

      <div className="mt-3 flex flex-wrap gap-2">
        {ROLES.filter((r) => !LOCKED_ROLES.includes(r.id)).map((role) => (
          <Button
            key={role.id}
            variant="quiet"
            size="sm"
            onClick={() => resetRolePermissions(role.id).catch(onError)}
          >
            Reset {role.label} to defaults
          </Button>
        ))}
      </div>
    </section>
  )
}

function GroupRows({ group, access, busy, onToggle }) {
  const rows = PERMISSIONS.filter((p) => p.group === group)

  return (
    <>
      <tr className="bg-sunken">
        <td
          colSpan={ROLES.length + 1}
          className="px-5 py-2 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-faint"
        >
          {group}
        </td>
      </tr>
      {rows.map((permission) => (
        <tr key={permission.id} className="border-b border-line last:border-0">
          <td className="px-5 py-3">
            <span className="flex items-center gap-2 text-[14px] font-medium">
              {permission.label}
              {permission.sensitive && (
                <span className="rounded-pill bg-state-late-bg px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-state-late">
                  Sensitive
                </span>
              )}
            </span>
            {permission.hint && (
              <span className="mt-0.5 block text-[12px] text-ink-faint">{permission.hint}</span>
            )}
          </td>

          {ROLES.map((role) => {
            const locked = LOCKED_ROLES.includes(role.id)
            const on = locked || (access[role.id] ?? []).includes(permission.id)
            return (
              <td key={role.id} className="px-3 py-3 text-center">
                <div className="flex justify-center">
                  <Switch
                    checked={on}
                    disabled={locked || busy === `${role.id}:${permission.id}`}
                    onChange={(next) => onToggle(role.id, permission.id, next)}
                    label={`${role.label}: ${permission.label}`}
                  />
                </div>
              </td>
            )
          })}
        </tr>
      ))}
    </>
  )
}

function StackedMatrix({ access, busy, onToggle }) {
  const [role, setRole] = useState(ROLES[1].id)
  const locked = LOCKED_ROLES.includes(role)

  return (
    <div>
      <div className="rail flex gap-1.5 overflow-x-auto border-b border-line p-3">
        {ROLES.map((r) => (
          <button
            key={r.id}
            onClick={() => setRole(r.id)}
            className={`shrink-0 rounded-pill px-3.5 py-2 text-[13px] font-semibold transition-colors ${
              role === r.id ? 'bg-accent text-white' : 'bg-raised text-ink-soft'
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      {locked && (
        <p className="border-b border-line bg-sunken px-4 py-2.5 text-[12px] text-ink-faint">
          The owner always holds every permission.
        </p>
      )}

      {PERMISSION_GROUPS.map((group) => (
        <div key={group}>
          <p className="bg-sunken px-4 py-2 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-faint">
            {group}
          </p>
          {PERMISSIONS.filter((p) => p.group === group).map((permission) => {
            const on = locked || (access[role] ?? []).includes(permission.id)
            return (
              <div
                key={permission.id}
                className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-medium">{permission.label}</p>
                  {permission.hint && (
                    <p className="mt-0.5 text-[12px] text-ink-faint">{permission.hint}</p>
                  )}
                </div>
                <Switch
                  checked={on}
                  disabled={locked || busy === `${role}:${permission.id}`}
                  onChange={(next) => onToggle(role, permission.id, next)}
                  label={`${role}: ${permission.label}`}
                />
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// People
// ---------------------------------------------------------------------------

const BLANK = { name: '', role: 'waiter', email: '', password: '', username: '', pin: '' }

/**
 * How a role signs in, unless whoever is filling the form says otherwise.
 *
 * Managers get an email address because they are few, they are permanent, and
 * they need to be able to recover their own account without asking anybody.
 * Everyone else gets a username and a PIN, because a restaurant with twenty
 * waiters does not have twenty work email addresses and never will.
 */
const DEFAULT_MODE = (role) => (role === 'manager' ? 'invite' : 'username')

/**
 * Hiring, in the order it actually happens.
 *
 * The owner creates the profile — name, role, address — and the new starter
 * chooses their own password from a link. The owner is never asked to invent
 * one, which matters for a reason that is not really about cryptography: a
 * password the owner types is a password the owner has to communicate, and
 * across a kitchen that means saying it out loud or writing it down by the
 * till. Both end with four people knowing one waiter's password.
 *
 * Typing one by hand is still here, because a new starter stood at the pass
 * with no phone signal is a real Tuesday, and refusing to help them is not
 * better security. It is the second option rather than the only one.
 */
function People({ staff, currentUserId, fullAccess, onError, onNotice }) {
  const [form, setForm] = useState(BLANK)
  // 'username' = a name and a PIN. 'invite' / 'password' = an email address,
  // either chosen by them or set here.
  const [mode, setMode] = useState(DEFAULT_MODE(BLANK.role))
  const [saving, setSaving] = useState(false)
  const [added, setAdded] = useState(null)
  // Once the username has been edited by hand, stop rewriting it from the
  // name. Two Rishis means the second one is rishik, and that must survive
  // the next keystroke in the name box.
  const [handleEdited, setHandleEdited] = useState(false)

  // Only the owner may hire a manager. A shift manager with staff.pin is here
  // to get a waiter working, and the security rules refuse anything else
  // whatever this list says.
  const roleOptions = ROLES.filter(
    (r) => r.id !== 'owner' && (fullAccess || r.id === 'waiter' || r.id === 'kitchen')
  )

  const reset = () => {
    setForm(BLANK)
    setMode(DEFAULT_MODE(BLANK.role))
    setHandleEdited(false)
    setAdded(null)
  }

  /** Typing a name fills the username in, until somebody edits it. */
  const setName = (value) => {
    setForm((f) => ({
      ...f,
      name: value,
      username: handleEdited ? f.username : slugifyUsername(value),
    }))
  }

  const setRole = (value) => {
    setForm((f) => ({ ...f, role: value }))
    // Changing the role moves the default, but never overrules a deliberate
    // choice already made below it.
    setMode((current) =>
      current === DEFAULT_MODE(form.role) ? DEFAULT_MODE(value) : current
    )
  }

  const handleIssue = mode === 'username' && form.username ? usernameProblem(form.username) : null
  const pinIssue = mode === 'username' && form.pin ? pinProblem(form.pin) : null

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      // An empty password is the instruction to invite. Sending the box's
      // contents when it is hidden would create an account with whatever was
      // typed before the owner switched modes.
      // Send only the fields this door uses. Passing the whole form would
      // carry an email address typed before the owner switched to a username
      // straight into the account, and vice versa.
      const result = await addStaff(
        mode === 'username'
          ? {
              name: form.name,
              role: form.role,
              username: form.username,
              pin: form.pin,
            }
          : {
              name: form.name,
              role: form.role,
              email: form.email,
              password: mode === 'password' ? form.password : '',
            }
      )

      setAdded({
        name: form.name.trim(),
        email: form.email.trim(),
        username: result?.username ?? '',
        pin: mode === 'username' ? form.pin.trim() : '',
        mode,
        result,
      })
      setForm(BLANK)
      setHandleEdited(false)
    } catch (err) {
      onError(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,340px)_1fr]">
      <div>
        <SectionTitle hint="A manager signs in with email. Everyone else, a name and a PIN.">
          Add someone
        </SectionTitle>

        {added ? (
          <AddedPanel added={added} onAgain={reset} />
        ) : (
          <Card className="p-5">
            <form onSubmit={submit} className="space-y-4">
              <Field label="Name">
                <input
                  required
                  value={form.name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Priya"
                  className={inputClass}
                />
              </Field>

              <Field label="Role">
                <select
                  value={form.role}
                  onChange={(e) => setRole(e.target.value)}
                  className={inputClass}
                >
                  {roleOptions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label} &mdash; {r.blurb}
                    </option>
                  ))}
                </select>
              </Field>

              <fieldset className="space-y-2">
                <legend className="mb-1.5 block text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-faint">
                  How they sign in
                </legend>

                <Choice
                  checked={mode === 'username'}
                  onChange={() => setMode('username')}
                  title="A name and a PIN"
                  blurb="No email address needed. Four digits, like a card PIN."
                  recommended={form.role !== 'manager'}
                />
                <Choice
                  checked={mode === 'invite'}
                  onChange={() => setMode('invite')}
                  title="Email, they set their own password"
                  blurb="Sends a link to choose a password. Nobody else ever knows it."
                  recommended={form.role === 'manager'}
                />
                <Choice
                  checked={mode === 'password'}
                  onChange={() => setMode('password')}
                  title="Email, I'll set a temporary password"
                  blurb="For someone standing here with no phone. Ask them to change it."
                />
              </fieldset>

              {mode === 'username' ? (
                <>
                  <Field
                    label="Username"
                    hint={handleIssue ?? 'Their first name is usually enough'}
                  >
                    <input
                      required
                      autoCapitalize="none"
                      spellCheck="false"
                      value={form.username}
                      onChange={(e) => {
                        setHandleEdited(true)
                        setForm((f) => ({ ...f, username: e.target.value.toLowerCase() }))
                      }}
                      aria-invalid={Boolean(handleIssue) || undefined}
                      placeholder="priya"
                      className={`${inputClass} ${handleIssue ? 'border-state-late' : ''}`}
                    />
                  </Field>

                  <Field
                    label="PIN"
                    hint={pinIssue ?? `${PIN_LENGTH} digits. You will need to tell them what it is.`}
                  >
                    <PasswordField
                      required
                      // Not type="number": that strips a leading zero and
                      // puts spinner arrows on a PIN box.
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={8}
                      autoComplete="off"
                      value={form.pin}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, pin: e.target.value.replace(/[^0-9]/g, '') }))
                      }
                      aria-invalid={Boolean(pinIssue) || undefined}
                      placeholder="&bull;&bull;&bull;&bull;"
                    />
                  </Field>

                  {/* Said plainly rather than buried, because it is the one
                      real difference between this door and the other two. */}
                  <p className="text-[12px] leading-relaxed text-ink-faint">
                    You will know this PIN, so treat it like a till code rather
                    than a personal password. Change it from their card any time.
                  </p>
                </>
              ) : (
                <Field label="Email" hint="Must be a working address &mdash; it is their sign-in">
                  <input
                    required
                    type="email"
                    inputMode="email"
                    autoCapitalize="none"
                    spellCheck="false"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="priya@restaurant.co.uk"
                    className={inputClass}
                  />
                </Field>
              )}

              {mode === 'password' && (
                <Field label="Temporary password" hint={`At least ${PASSWORD_MIN} characters`}>
                  <PasswordField
                    required
                    minLength={PASSWORD_MIN}
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                    placeholder="&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;"
                  />
                </Field>
              )}

              <Button type="submit" full size="lg" disabled={saving}>
                {saving
                  ? 'Adding…'
                  : mode === 'invite'
                    ? 'Add & send invite'
                    : 'Add to the team'}
              </Button>
            </form>
          </Card>
        )}
      </div>

      <div>
        <SectionTitle hint={`${staff.filter((s) => s.active).length} active`}>
          The team
        </SectionTitle>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {staff.map((person) => (
            <PersonCard
              key={person.id}
              person={person}
              isMe={person.id === currentUserId}
              fullAccess={fullAccess}
              onError={onError}
              onNotice={onNotice}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

/** One of two ways to give somebody a password, as a real radio. */
function Choice({ checked, onChange, title, blurb, recommended }) {
  return (
    <label
      className={`flex cursor-pointer gap-3 rounded-control border p-3 transition-colors ${
        checked ? 'border-accent bg-accent-wash' : 'border-line bg-sunken hover:border-line-strong'
      }`}
    >
      <input
        type="radio"
        name="password-mode"
        checked={checked}
        onChange={onChange}
        className="mt-0.5 size-4 shrink-0 accent-[var(--color-accent)]"
      />
      <span className="min-w-0">
        <span className="flex items-center gap-2 text-[14px] font-semibold">
          {title}
          {recommended && (
            <span className="rounded-pill bg-accent/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-accent">
              Better
            </span>
          )}
        </span>
        <span className="mt-0.5 block text-[12px] leading-relaxed text-ink-faint">{blurb}</span>
      </span>
    </label>
  )
}

/**
 * What happened, and what the owner has to do next.
 *
 * Replaces the form rather than sitting under it, because there is exactly
 * one thing worth doing at this moment — passing the link on — and a form
 * underneath invites adding the same person twice.
 */
function AddedPanel({ added, onAgain }) {
  const invite = added.result?.invite

  // A bookmarkable address with the username already in it, so a tablet at
  // the pass opens on the right person and only the PIN gets typed.
  const signInLink =
    added.mode === 'username' && added.username
      ? `${window.location.origin}/login?u=${encodeURIComponent(added.username)}`
      : null

  return (
    <Card className="p-5">
      <p className="text-[15px] font-semibold text-state-ready">
        {added.name} is on the team
      </p>

      {added.mode === 'username' ? (
        <>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
            They sign in as{' '}
            <span className="font-semibold text-ink">@{added.username}</span> with the{' '}
            {added.pin.length}-digit PIN you just set. Tell them both.
          </p>
          {signInLink && <CopyableLink link={signInLink} />}
          <p className="mt-2 text-[12px] leading-relaxed text-ink-faint">
            That link opens the sign-in box with the username already filled in.
            Bookmark it on whichever device they use.
          </p>
          {/* They can work; a future PIN reset cannot. Worth saying now,
              while somebody is looking, rather than on the evening it
              matters. */}
          {added.result?.loginRecord === false && (
            <Banner tone="bad">
              They can sign in, but the username record could not be saved, so
              “Set a new PIN” will not work for them yet. Publish the security
              rules, then add them again.
            </Banner>
          )}
        </>
      ) : added.mode === 'password' ? (
        <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
          Tell them the password you just set, and ask them to change it from{' '}
          <span className="font-semibold text-ink">Forgot your password?</span> on the
          sign-in screen. Until they do, it is a password you both know.
        </p>
      ) : invite?.link ? (
        <>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
            Demo data has no mail server, so here is the link that would have been sent
            to <span className="font-semibold text-ink">{added.email}</span>. Give it to
            them and they choose their own password.
          </p>
          <CopyableLink link={invite.link} />
          <p className="mt-2 text-[12px] text-ink-faint">
            Good for one hour, and it works once.
          </p>
        </>
      ) : invite?.delivered ? (
        <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
          An invite is on its way to{' '}
          <span className="font-semibold text-ink">{added.email}</span>. They have an
          hour to set a password, and can ask for a fresh link any time after that.
        </p>
      ) : (
        <Banner tone="bad">
          {`${added.name} was added, but the invite email could not be sent. Use “Send a set-password link” on their card to try again.`}
        </Banner>
      )}

      <Button variant="secondary" full className="mt-4" onClick={onAgain}>
        Add someone else
      </Button>
    </Card>
  )
}

/**
 * One person, readable at a glance and editable in place.
 *
 * Address changes happen here rather than in a separate screen because the
 * two questions — "who is this" and "how do they get in" — are always asked
 * together, usually while the person is standing next to you.
 */
function PersonCard({ person, isMe, fullAccess, onError, onNotice }) {
  const isOwner = person.role === 'owner'
  // No address at all, so every screen that would show or edit one has to
  // show the username instead. Not a cosmetic difference: there is no inbox
  // behind this account, so nothing may offer to email it anything.
  const byUsername = Boolean(person.username)

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState({ name: person.name, role: person.role, email: person.email })
  const [saving, setSaving] = useState(false)

  const open = () => {
    setDraft({ name: person.name, role: person.role, email: person.email })
    setEditing(true)
  }

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      // Name and role only for a username account: the username is the login
      // key, and changing it would leave them unable to sign in with either
      // the old name or the new one.
      await updateStaff(person.id, byUsername ? { name: draft.name, role: draft.role } : draft)
      setEditing(false)
    } catch (err) {
      onError(err)
    } finally {
      setSaving(false)
    }
  }

  if (editing) {
    return (
      <Card className="p-4">
        <form onSubmit={save} className="space-y-3">
          <Field label="Name">
            <input
              required
              value={draft.name}
              onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
              className={inputClass}
            />
          </Field>

          <div className={byUsername ? '' : 'grid grid-cols-2 gap-3'}>
            <Field label="Role">
              <select
                value={draft.role}
                disabled={isOwner || !fullAccess}
                onChange={(e) => setDraft((d) => ({ ...d, role: e.target.value }))}
                className={`${inputClass} disabled:opacity-50`}
              >
                {ROLES.filter((r) => r.id !== 'owner' || isOwner).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </Field>

            {!byUsername && (
              <Field label="Email">
                <input
                  required
                  type="email"
                  inputMode="email"
                  autoCapitalize="none"
                  spellCheck="false"
                  value={draft.email ?? ''}
                  onChange={(e) => setDraft((d) => ({ ...d, email: e.target.value }))}
                  className={inputClass}
                />
              </Field>
            )}
          </div>

          {/* There is deliberately no password box here. A browser cannot set
              another account's password: for an email account only they can,
              from the link below, and for a username account the PIN row does
              it by issuing a new one. A field that always failed used to sit
              here, and all it did was waste somebody's evening. */}
          <p className="text-[12px] leading-relaxed text-ink-faint">
            {byUsername
              ? `Signs in as @${person.username}. Use Set a new PIN below to change it.`
              : 'Passwords are changed by them, from the link below.'}
          </p>

          <div className="flex gap-2 pt-1">
            <Button type="button" variant="quiet" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button type="submit" full disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </form>
      </Card>
    )
  }

  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-raised font-display text-[19px] text-ink-soft">
          {person.name.charAt(0)}
        </span>

        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 truncate text-[15px] font-semibold">
            {person.name}
            {isMe && (
              <span className="rounded-pill bg-accent-wash px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-accent">
                You
              </span>
            )}
            {!person.active && (
              <span className="rounded-pill bg-state-late-bg px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-state-late">
                Off
              </span>
            )}
            {/* The one thing an owner wants to know about a new starter that
                the rest of the card cannot tell them: have they actually got
                in yet. Never shown for a username account, which has a PIN
                from the moment it exists. */}
            {person.mustSetPassword && (
              <span className="rounded-pill bg-state-new-bg px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-state-new">
                Invited
              </span>
            )}
          </p>
          <p className="flex items-center gap-2 truncate text-[12px] text-ink-faint">
            {roleLabel(person.role)}
            <span>&middot;</span>
            {/* How they sign in, as they would say it out loud. Never the
                made-up address behind a username: showing that would invite
                somebody to try emailing it. */}
            <span className="truncate text-ink-soft">{signInHandle(person)}</span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button size="sm" variant="secondary" onClick={open}>
            Edit
          </Button>

          {!isOwner && (
            <>
              <Switch
                checked={person.active}
                onChange={(next) => updateStaff(person.id, { active: next }).catch(onError)}
                label={`${person.name} active`}
              />
              <button
                onClick={() => removeStaff(person.id).catch(onError)}
                aria-label={`Remove ${person.name}`}
                className="grid size-8 place-items-center rounded-[8px] bg-raised text-ink-faint transition-colors hover:bg-state-late-bg hover:text-state-late"
              >
                &times;
              </button>
            </>
          )}
        </div>
      </div>

      {person.active &&
        (byUsername ? (
          <PinRow person={person} onError={onError} onNotice={onNotice} />
        ) : (
          <ResetLinkRow person={person} onError={onError} />
        ))}
    </Card>
  )
}

/**
 * "He has forgotten his PIN" — the single most common thing anybody will
 * ever ask this screen, and it has to be answerable in ten seconds by
 * whoever is on shift.
 *
 * Note what it does NOT do: it never shows the current PIN, because nothing
 * anywhere knows it. Firebase holds a hash and this app holds nothing at all.
 * The only thing on offer is a new one.
 */
function PinRow({ person, onError, onNotice }) {
  const [open, setOpen] = useState(false)
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)

  const issue = pin ? pinProblem(pin) : null

  const save = async (event) => {
    event.preventDefault()

    const problem = pinProblem(pin)
    if (problem) {
      onError(new Error(problem))
      return
    }

    setBusy(true)
    try {
      await resetStaffPin(person.id, pin.trim())
      // Said upstairs rather than here. Resetting a PIN replaces the account
      // behind the username, so this card is about to be swapped for a fresh
      // one and anything written inside it would vanish unread.
      onNotice?.(
        `${person.name} can sign in as @${person.username} with the new PIN. The old one no longer works.`
      )
      setPin('')
      setOpen(false)
    } catch (err) {
      onError(err)
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
        <p className="text-[12px] leading-relaxed text-ink-faint">
          Forgotten their PIN?
        </p>
        <Button size="sm" variant="quiet" onClick={() => setOpen(true)}>
          Set a new PIN
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={save} className="mt-3 space-y-2 border-t border-line pt-3">
      <Field label={`New PIN for ${person.name}`} hint={issue ?? `${PIN_LENGTH} digits`}>
        <PasswordField
          required
          autoFocus
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={8}
          autoComplete="off"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, ''))}
          aria-invalid={Boolean(issue) || undefined}
          placeholder="&bull;&bull;&bull;&bull;"
        />
      </Field>

      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          variant="quiet"
          onClick={() => {
            setPin('')
            setOpen(false)
          }}
        >
          Cancel
        </Button>
        <Button type="submit" size="sm" full disabled={busy}>
          {busy ? 'Setting…' : 'Save and tell them'}
        </Button>
      </div>
    </form>
  )
}

/**
 * "They cannot get in" — handled from the owner's screen in one tap.
 *
 * This is the single most common thing an owner is asked about an account,
 * usually ten minutes before service. Note it sends a link rather than
 * revealing or setting anything: the owner can always let somebody back in,
 * and still never learns their password.
 */
function ResetLinkRow({ person, onError }) {
  const [sent, setSent] = useState(null)
  const [busy, setBusy] = useState(false)

  const send = async () => {
    setBusy(true)
    try {
      setSent(await sendPasswordReset(person.email))
    } catch (err) {
      onError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-3 border-t border-line pt-3">
      {sent ? (
        <>
          <p className="text-[12px] leading-relaxed text-state-ready">
            {sent.link
              ? 'Link ready — demo data sends no email, so pass this on yourself:'
              : `Sent to ${person.email}. Good for an hour, and it works once.`}
          </p>
          {sent.link && <CopyableLink link={sent.link} />}
          <button
            type="button"
            onClick={() => setSent(null)}
            className="mt-2 text-[12px] text-ink-faint transition-colors hover:text-ink"
          >
            Done
          </button>
        </>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <p className="text-[12px] leading-relaxed text-ink-faint">
            {person.mustSetPassword
              ? 'Waiting for them to choose a password.'
              : 'Locked out or forgotten it?'}
          </p>
          <Button size="sm" variant="quiet" disabled={busy} onClick={send}>
            {busy ? 'Sending…' : person.mustSetPassword ? 'Send again' : 'Send a link'}
          </Button>
        </div>
      )}
    </div>
  )
}
