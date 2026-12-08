import { useState } from 'react'
import { inputClass } from './ui'

/**
 * A password box with an eye to check what you typed.
 *
 * Its own file rather than a thirteenth entry in ui.jsx, which is stateless
 * by design and imports nothing; this needs to remember whether it is
 * showing.
 *
 * Worth having everywhere a password is typed, not just where it is chosen.
 * A password arrives by email, gets pasted or retyped, and is rejected — and
 * with the characters hidden there is no way to tell a wrong password from a
 * trailing space picked up in the copy. That is a genuinely common dead end
 * and the only cure is being able to look.
 *
 * Hidden again on every mount, so a shared tablet at a pass never comes back
 * to a revealed password.
 */
export function PasswordField({ className = '', ...props }) {
  const [shown, setShown] = useState(false)

  return (
    <div className="relative">
      <input
        {...props}
        type={shown ? 'text' : 'password'}
        // Room for the button, so a long password never runs underneath it.
        className={`${inputClass} pr-12 ${className}`}
      />

      <button
        type="button"
        onClick={() => setShown((on) => !on)}
        // Pressed state rather than a changing label, so a screen reader
        // announces the toggle rather than reading two different buttons.
        aria-pressed={shown}
        aria-label={shown ? 'Hide password' : 'Show password'}
        title={shown ? 'Hide password' : 'Show password'}
        // -translate-y-1/2 with top-1/2 keeps it centred whatever the field
        // height, which differs between the sign-in and set-password screens.
        className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-control text-ink-faint transition-colors hover:text-ink"
      >
        <EyeIcon off={shown} />
      </button>
    </div>
  )
}

/**
 * An eye, struck through once the password is visible.
 *
 * The slash means "hide this", matching the action the button performs
 * rather than the state it is in — which is the way every other password
 * field the person has used behaves.
 */
function EyeIcon({ off }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M1.8 12s3.8-7 10.2-7 10.2 7 10.2 7-3.8 7-10.2 7S1.8 12 1.8 12Z" />
      <circle cx="12" cy="12" r="3" />
      {off && <line x1="3.5" y1="20.5" x2="20.5" y2="3.5" />}
    </svg>
  )
}
