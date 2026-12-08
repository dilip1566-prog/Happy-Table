import { Link } from 'react-router-dom'
import { useRestaurant } from '../tenant/context'
import { useAuth } from '../auth/context'
import { useMenu } from '../hooks/useMenu'

/**
 * The public front door.
 *
 * Two audiences arrive at this address and they want opposite things, so the
 * page asks once rather than guessing. Guests get the larger, warmer half —
 * they are the overwhelming majority of arrivals and the ones least willing
 * to hunt. Staff get a quieter door, because they come here a handful of
 * times a shift and already know where they are going.
 */
export default function Landing() {
  const { user } = useAuth()
  // The name comes from the tenant record, never a constant — this same
  // component serves every restaurant on the platform.
  const restaurant = useRestaurant()
  const { menu } = useMenu()

  return (
    <div className="wash flex min-h-full flex-col">
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-5 py-12 sm:py-16">
        <header className="text-center">
          <h1 className="font-display text-[54px] leading-none sm:text-[76px]">
            {restaurant.name}
          </h1>
          <p className="mt-3 text-[12px] uppercase tracking-[0.18em] text-ink-faint sm:text-[13px]">
            {restaurant.tagline}
          </p>
        </header>

        {/* One door, because almost everyone arriving here is a guest.
            Staff come to this address a handful of times a shift and already
            know where they are going; a guest arrives once, hungry, and
            should not have to work out which half of the page is theirs. */}
        <div className="mx-auto mt-10 w-full max-w-md sm:mt-14">
          <DoorCard
            to="/customer"
            eyebrow="Dining with us"
            title="View the menu & order"
            body={`Browse ${menu.length ? `all ${menu.length} dishes` : 'the menu'} freely. Your waiter gives you a table code when you are ready to order.`}
            cta="Start browsing"
            primary
          />
        </div>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto max-w-4xl px-5 py-6 text-center text-[12px] text-ink-faint">
          <p>Already at a table? Scan the code on the table to go straight to the menu.</p>
          {/* Kept, but made quiet and last. Removing it outright would leave
              staff with no way in from the address they actually remember. */}
          <p className="mt-2.5">
            {user ? (
              <Link to="/login" className="text-ink-soft hover:text-ink">
                Signed in as {user.name} &middot; continue &rarr;
              </Link>
            ) : (
              <Link to="/login" className="hover:text-ink">
                Staff sign in
              </Link>
            )}
          </p>
        </div>
      </footer>
    </div>
  )
}

/**
 * Sign-in, inline rather than a page away.
 *
 * Staff open this address on a shared tablet many times a week. Making them
 * tap through to a second screen first is one tap of pure friction, so the
 * whole form is here — small, quiet, and clearly the lesser half of the
 * page.
 */
function DoorCard({ to, eyebrow, title, body, cta, primary }) {
  return (
    <Link
      to={to}
      className={`group flex flex-col rounded-card border p-6 transition-all sm:p-7 ${
        primary
          ? 'border-accent/40 bg-accent-wash hover:border-accent'
          : 'border-line bg-surface hover:border-line-strong'
      }`}
    >
      <span
        className={`text-[11px] font-bold uppercase tracking-[0.1em] ${
          primary ? 'text-accent' : 'text-ink-faint'
        }`}
      >
        {eyebrow}
      </span>

      <h2 className="mt-2.5 text-[21px] font-semibold leading-tight tracking-[-0.02em] sm:text-[23px]">
        {title}
      </h2>

      <p className="mt-2 flex-1 text-[14px] leading-relaxed text-ink-soft">{body}</p>

      <span
        className={`mt-6 inline-flex items-center justify-center gap-2 rounded-control px-5 py-3.5 text-[15px] font-semibold transition-colors ${
          primary
            ? 'bg-accent text-white group-hover:bg-accent-hover'
            : 'border border-line-strong bg-raised text-ink group-hover:bg-line'
        }`}
      >
        {cta}
        <span className="transition-transform group-hover:translate-x-0.5">&rarr;</span>
      </span>
    </Link>
  )
}
