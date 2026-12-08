import { useEffect, useMemo, useState } from 'react'
import { subscribe } from '../data'

/**
 * Waiter calls, live.
 *
 * Open and claimed only; the backend never sends finished ones.
 *
 * `minutes` comes from a ticker elsewhere on the page rather than a timer in
 * here, so the ageing colours move with the rest of the floor plan instead of
 * on their own schedule.
 */
export function useCalls() {
  const [calls, setCalls] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsubscribe = subscribe('calls', (rows) => {
      setCalls(Array.isArray(rows) ? rows : [])
      setLoading(false)
    })
    return unsubscribe // STRICT UNMOUNT
  }, [])

  const open = useMemo(() => calls.filter((c) => c.status === 'open'), [calls])
  const claimed = useMemo(() => calls.filter((c) => c.status === 'claimed'), [calls])

  /** Table number -> its live call, for marking a tile on the floor plan. */
  const byTable = useMemo(() => {
    const map = new Map()
    for (const call of calls) map.set(String(call.table_number), call)
    return map
  }, [calls])

  return { calls, open, claimed, byTable, loading }
}

/**
 * How long a call has been waiting, and how worried to look about it.
 *
 * Under two minutes is ordinary service and gets no colour at all — a screen
 * that shouts about everything is a screen nobody reads. Two minutes is long
 * enough to be noticeable from a table; four is long enough to be the thing
 * somebody complains about afterwards.
 *
 * Derived from created_at rather than stored, so it needs no extra writes and
 * cannot drift.
 */
export function callAge(call, now = Date.now()) {
  const started = call?.created_at
  const ms = started ? now - new Date(started).getTime() : 0
  const minutes = Math.max(0, Math.floor(ms / 60000))

  if (minutes >= 4) return { minutes, level: 'late' }
  if (minutes >= 2) return { minutes, level: 'due' }
  return { minutes, level: 'fresh' }
}

/** What the guest asked for, if they said. */
export const CALL_REASONS = [
  { id: 'water', label: 'Water' },
  { id: 'order', label: 'Ready to order' },
  { id: 'bill', label: 'The bill' },
  { id: 'problem', label: 'Something’s wrong' },
]

export const reasonLabel = (id) => CALL_REASONS.find((r) => r.id === id)?.label ?? null
