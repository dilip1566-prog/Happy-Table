import { useState } from 'react'
import { callWaiter } from '../../data'
import { useCalls, CALL_REASONS } from '../../hooks/useCalls'
import { Button } from '../../components/ui'

/**
 * "Can we get someone?"
 *
 * The oldest problem in a dining room, and the one thing on a guest's phone
 * that is worth a permanent button.
 *
 * Only for a guest who has redeemed a code. A QR sticker is readable from the
 * pavement, so a browse-only visitor who could ring the bell is a bell that
 * gets rung by people who are not in the building.
 *
 * Once tapped it stops being a button and becomes an answer. A guest who taps
 * and sees nothing change taps again, and again, and the floor gets five rows
 * for one table - so the state after tapping has to be visibly different and
 * has to say what is happening.
 */
export function CallWaiter({ tableNumber, sessionId }) {
  const { byTable } = useCalls()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const call = byTable.get(String(tableNumber)) ?? null

  const send = async (reason) => {
    setBusy(true)
    setError(null)
    try {
      await callWaiter({ tableNumber, sessionId, reason })
      setOpen(false)
    } catch (err) {
      setError(err?.message ?? 'That did not go through. Try again.')
    } finally {
      setBusy(false)
    }
  }

  // Somebody is coming. No button at all now - there is nothing useful left
  // to tap, and leaving one there only invites a second call.
  if (call) {
    return (
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 px-4">
        <div className="rise mx-auto flex w-full max-w-lg items-center justify-center gap-2.5 rounded-card border border-state-ready/30 bg-state-ready-bg px-5 py-3.5 text-state-ready shadow-float">
          <span className="text-[14px] font-semibold">
            {call.status === 'claimed' && call.claimed_by?.name
              ? `${call.claimed_by.name} is on the way`
              : 'A waiter is on the way'}
          </span>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 px-4">
        <button
          onClick={() => setOpen(true)}
          className="rise mx-auto flex w-full max-w-lg items-center justify-center gap-2.5 rounded-card border border-line-strong bg-surface px-5 py-3.5 shadow-float transition-transform active:scale-[0.99]"
        >
          <span className="text-[15px] font-semibold">Call a waiter</span>
        </button>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4"
          onClick={() => !busy && setOpen(false)}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="rise w-full max-w-lg space-y-3 rounded-card border border-line bg-canvas p-5"
          >
            <p className="text-[17px] font-semibold">Call a waiter to table {tableNumber}</p>

            {/* The reason is a shortcut, never a requirement. Somebody who
                wants help should not have to classify what kind of help
                before anybody sets off. */}
            <p className="text-[13px] leading-relaxed text-ink-faint">
              Tap what you need, or just send it — either way somebody will
              come over.
            </p>

            <div className="grid grid-cols-2 gap-2">
              {CALL_REASONS.map((reason) => (
                <button
                  key={reason.id}
                  disabled={busy}
                  onClick={() => send(reason.id)}
                  className="rounded-control border border-line bg-surface px-3 py-3 text-[14px] font-medium transition-colors hover:border-line-strong disabled:opacity-50"
                >
                  {reason.label}
                </button>
              ))}
            </div>

            {error && (
              <p className="text-[13px] text-state-late" role="alert">
                {error}
              </p>
            )}

            <Button full disabled={busy} onClick={() => send(null)}>
              {busy ? 'Sending…' : 'Just come over'}
            </Button>

            <button
              disabled={busy}
              onClick={() => setOpen(false)}
              className="block w-full py-1 text-center text-[13px] text-ink-faint"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </>
  )
}
