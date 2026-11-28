import { useState } from 'react'
import { inputClass } from './ui'

/**
 * Who at the restaurant checked this menu, and when.
 *
 * ===========================================================================
 * READ THIS BEFORE CHANGING ANYTHING HERE
 * ===========================================================================
 *
 * A menu carries allergen-adjacent information - vegetarian, vegan, spice,
 * and whatever a restaurant has written into a description. If a diner is
 * ever harmed, the question asked will be who put that information on the
 * screen and on what basis. This box is the answer to that question, and the
 * record it writes is worth more in a dispute than any clause in any
 * contract.
 *
 * What it is NOT:
 *
 *   It is not a disclaimer, and it does not transfer liability to the
 *   restaurant. A diner has no contract with this platform, so nothing
 *   agreed between us and a restaurant binds them; they would sue in
 *   negligence, where an agreement between two other parties is beside the
 *   point. In the UK liability for personal injury caused by negligence
 *   cannot be excluded by agreement at all.
 *
 *   What it does is change what actually happened. "A named person at the
 *   restaurant confirmed this menu on this date" is a different fact from
 *   "the platform typed it in off their website", and it is the fact we want
 *   to be true.
 *
 * Which is why the name is required rather than optional, and why it asks
 * for a person rather than the restaurant: a company cannot check a
 * spreadsheet. Somebody does.
 *
 * The honest limit of this component: it sits in the operator console, so
 * today it records a confirmation that somebody at the restaurant GAVE,
 * typed in by whoever is running the import. The stronger version is the
 * restaurant uploading their own menu and ticking this themselves. That is a
 * separate piece of work and this is not a substitute for it.
 */
export function MenuDeclaration({ value, onChange, itemCount = 0 }) {
  const [touched, setTouched] = useState(false)

  const name = value?.name ?? ''
  const confirmed = value?.confirmed === true
  const nameMissing = touched && confirmed && name.trim().length < 2

  const set = (patch) => onChange({ confirmed, name, ...patch })

  return (
    <div className="space-y-3 rounded-card border border-line-strong bg-surface p-4">
      <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-faint">
        Before this menu goes live
      </p>

      <label className="flex cursor-pointer gap-3">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => {
            setTouched(true)
            set({ confirmed: e.target.checked })
          }}
          className="mt-0.5 size-4 shrink-0 accent-[var(--color-accent)]"
        />
        <span className="min-w-0 text-[13px] leading-relaxed text-ink-soft">
          The restaurant has checked{' '}
          <span className="font-semibold text-ink">
            {itemCount > 0 ? `all ${itemCount} dishes` : 'this menu'}
          </span>{' '}
          — names, prices, descriptions and dietary marks — and confirms the
          information is correct and is theirs to keep up to date.
        </span>
      </label>

      {/* Only once they have ticked. Asking for a name first would be asking
          them to sign something they have not read. */}
      {confirmed && (
        <div className="space-y-1.5 pl-7">
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-ink-soft">
              Name of the person at the restaurant who checked it
            </span>
            <input
              value={name}
              onChange={(e) => set({ name: e.target.value })}
              onBlur={() => setTouched(true)}
              placeholder="e.g. Rakesh Patel"
              autoCapitalize="words"
              aria-invalid={nameMissing || undefined}
              className={`${inputClass} ${nameMissing ? 'border-state-late' : ''}`}
            />
          </label>
          <p className="text-[12px] text-ink-faint">
            {nameMissing
              ? 'A person, not a company — somebody checked the sheet.'
              : `Recorded with today’s date, and kept. Not shown to guests.`}
          </p>
        </div>
      )}

      {/* The true position, said plainly to the person ticking the box. If
          they think this makes allergens our problem, or theirs alone, the
          box has done harm rather than good. */}
      <p className="border-t border-line pt-3 text-[12px] leading-relaxed text-ink-faint">
        Guests are always told to speak to a member of staff about allergies.
        This record does not replace that, and nothing here is an allergen
        check.
      </p>
    </div>
  )
}

/** Nothing ticked, nobody named. */
export const BLANK_DECLARATION = { confirmed: false, name: '' }

/** Why this declaration is not yet usable, or null when it is. */
export function declarationProblem(value) {
  if (value?.confirmed !== true) return 'Tick the box to confirm the menu has been checked.'
  if (String(value?.name ?? '').trim().length < 2) {
    return 'Enter the name of the person who checked it.'
  }
  return null
}
