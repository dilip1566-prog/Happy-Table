import { useState } from 'react'
import { claimCall, completeCall, releaseCall } from '../../data'
import { useAuth } from '../../auth/context'
import { callAge, reasonLabel } from '../../hooks/useCalls'
import { Button } from '../../components/ui'

/**
 * Tables asking for somebody, across the top of the floor.
 *
 * ===========================================================================
 * WHY THERE ARE TWO BUTTONS AND NOT ONE
 * ===========================================================================
 *
 * The obvious design is one button: a table calls, every screen flashes,
 * whoever goes taps "attended". It fails in a busy room, in both directions
 * at once. Either nobody goes, because each person nearest the screen assumes
 * somebody closer has gone, or three people arrive at table nine together.
 *
 * So a call is CLAIMED before it is completed. The first waiter taps "I'll
 * go", their name appears on every other screen, and the row stops demanding
 * attention without disappearing. Then they mark it done. The floor can see
 * "Sandy is going to table 9", which is the entire difference between this
 * being useful and being noise.
 *
 * The claim is a transaction in the backend, because two people tapping at
 * the same moment is the normal case here rather than an edge case - that is
 * exactly what a flashing screen in front of five people produces.
 *
 * Nothing rings. Browsers refuse to make noise until somebody has touched the
 * page, so a sound would be silent on the one device that matters - the
 * tablet propped at the pass that nobody has touched since service started -
 * and silent in a way nobody could diagnose. Worth doing properly later, with
 * a deliberate "turn sounds on" tap; not worth faking now.
 */
export function CallsStrip({ calls, canAttend }) {
  if (!calls.length) return null

  return (
    <section
      // Announced rather than just drawn: a floor tablet is often at the edge
      // of somebody's vision, and this is the one thing on the screen that is
      // somebody waiting.
      aria-live="polite"
      aria-label="Tables waiting for a waiter"
      // Boxes side by side rather than one full-width row each. Four calls
      // stacked pushed the dining room off the bottom of a tablet, which is
      // the one thing on this screen somebody always needs to see. Three
      // across on a laptop, two on a tablet, one on a phone.
      className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3"
    >
      {calls.map((call) => (
        <CallRow key={call.id} call={call} canAttend={canAttend} />
      ))}
    </section>
  )
}

function CallRow({ call, canAttend }) {
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const { minutes, level } = callAge(call)
  const claimed = call.status === 'claimed'
  const mine = claimed && call.claimed_by?.id === user?.id
  const reason = reasonLabel(call.reason)

  const run = (action) => async () => {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (err) {
      // Usually "Sandy is already going" - which is information, not a
      // failure, and belongs where the person is looking.
      setError(err?.message ?? 'That did not work.')
      setTimeout(() => setError(null), 4000)
    } finally {
      setBusy(false)
    }
  }

  // Unclaimed and ageing is the only state that gets loud. A claimed call is
  // in hand, so it stays visible and stops competing for attention.
  const tone = claimed
    ? 'border-line-strong bg-surface'
    : level === 'late'
      ? 'border-state-late/40 bg-state-late-bg'
      : level === 'due'
        ? 'border-state-new/40 bg-state-new-bg'
        : 'border-accent/40 bg-accent-wash'

  return (
    <div
      className={`flex items-center gap-3 rounded-card border px-4 py-3 ${tone} ${
        !claimed && level !== 'fresh' ? 'pulse-soft' : ''
      }`}
    >
      <span className="font-display text-[26px] leading-none">
        {call.table_number}
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold">
          {claimed ? (
            <>
              {mine ? 'You are' : `${call.claimed_by?.name ?? 'Somebody'} is`} going to
              table {call.table_number}
            </>
          ) : (
            <>Table {call.table_number} needs a waiter</>
          )}
        </p>
        <p className="text-[12px] text-ink-faint">
          {reason ? `${reason} · ` : ''}
          {minutes < 1 ? 'just now' : `${minutes} min ago`}
          {error ? ` · ${error}` : ''}
        </p>
      </div>

      {canAttend && (
        <div className="flex shrink-0 items-center gap-2">
          {claimed ? (
            <>
              {/* Only the person who claimed it can hand it back. Anybody
                  else doing that reopens a call that is being dealt with. */}
              {mine && (
                <Button
                  size="sm"
                  variant="quiet"
                  disabled={busy}
                  onClick={run(() => releaseCall(call.id))}
                >
                  Not me
                </Button>
              )}
              <Button
                size="sm"
                disabled={busy}
                onClick={run(() => completeCall(call.id))}
              >
                {busy ? '…' : 'Done'}
              </Button>
            </>
          ) : (
            <Button size="sm" disabled={busy} onClick={run(() => claimCall(call.id, user))}>
              {busy ? '…' : 'I’ll go'}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
