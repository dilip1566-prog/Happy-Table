import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { PRIMARY_DOMAIN } from '../../tenant/resolve'

/**
 * Happy Table 2027 Platform Landing Page.
 *
 * Modern, high-velocity SaaS landing page built for restaurant owners,
 * operators, and hospitality groups looking for a zero-hardware,
 * real-time operating system.
 */

export default function HappyTableLanding() {
  const [activePreview, setActivePreview] = useState('guest')

  return (
    <div className="wash min-h-full bg-canvas text-ink antialiased selection:bg-accent selection:text-white">
      <SiteHeader />

      <main className="relative">
        {/* The video first, above the headline.
            Somebody landing here has one question - what is this - and three
            minutes of it answers that better than any sentence we could
            write. The words still do their job underneath, for the people
            who would rather read than watch. */}
        <OwnerBanner />
        <DemoVideo />
        <Hero setActivePreview={setActivePreview} />
        <InteractivePreview active={activePreview} setActive={setActivePreview} />
        <StatsBar />
        <SurfacesSection />
        <BentoFeatures />
        <ComparisonSection />
        <HowItWorks />
        <PricingSection />
        <FaqSection />
        <CtaBanner />
      </main>

      <SiteFooter />
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Owner banner                                                               */
/* -------------------------------------------------------------------------- */

/**
 * The offer, first thing, in the one place a restaurant owner cannot miss it.
 *
 * It leads on the welcome rather than the price, because the fear an owner
 * brings to this page is not "what does it cost" - it is "is this the thing
 * that turns my dining room into a vending machine". The answer is no, and
 * saying so before the money is said is what earns the next ten seconds.
 *
 * The three facts underneath are the three objections, in the order they are
 * raised: what if it does not suit us (free month), what does it cost (£59),
 * and what am I tied into (nothing).
 */
function OwnerBanner() {
  return (
    <section className="mx-auto mt-6 max-w-5xl px-5 sm:mt-8">
      {/* ===================================================================
          The palette is the video's own, sampled out of the opening frame:
          #11302B ink-green, #15C9A0 teal, #EDE75B highlighter yellow,
          #F8F5EC paper.

          It was orange on orange before. The whole page is built on an orange
          accent, so an orange banner sat on an orange-tinted page and read as
          part of the furniture - the one thing that most needed to stand out
          was the one thing camouflaged. Deep green against that orange is a
          near-complement, so it separates on its own without shouting, and it
          makes the banner and the video underneath look like one designed
          object rather than two.

          What gives it presence rather than just colour: the dot grid from
          the video's own paper, a lit top edge, two colour blooms, and one
          slow band of light. Each is quiet; together they stop it reading as
          a flat rectangle of type.
          =================================================================== */}
      <div className="relative isolate overflow-hidden rounded-card bg-[#11302B] shadow-float ring-1 ring-[#15C9A0]/30">
        {/* The paper texture the video is printed on. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage: 'radial-gradient(#F8F5EC 1px, transparent 1px)',
            backgroundSize: '22px 22px',
          }}
        />

        {/* A lit top edge. One pixel, and it is most of the difference
            between a coloured box and something that looks lit. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#15C9A0]/70 to-transparent"
        />

        {/* Teal bloom from the top-left, the wash the video opens on... */}
        <span
          aria-hidden
          className="pointer-events-none absolute -left-28 -top-32 size-80 rounded-full bg-[#15C9A0]/25 blur-3xl"
        />
        {/* ...and a warm one opposite, so the block has a direction to it. */}
        <span
          aria-hidden
          className="pointer-events-none absolute -bottom-36 -right-28 size-80 rounded-full bg-[#EDE75B]/12 blur-3xl"
        />

        {/* The slow band of light. */}
        <span
          aria-hidden
          className="sheen pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-[#F8F5EC]/[0.07] to-transparent"
        />

        <div className="relative flex flex-col items-center gap-6 px-5 py-7 text-center md:flex-row md:justify-between md:gap-10 md:px-9 md:py-8 md:text-left">
          <div className="min-w-0">
            <p className="flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#15C9A0] md:justify-start">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#15C9A0] opacity-70" />
                <span className="relative inline-flex size-2 rounded-full bg-[#15C9A0]" />
              </span>
              For restaurant owners
            </p>

            {/* "welcome" carries the highlighter, the same trick the video
                plays on "The end of waiting." - one word marked by hand,
                which is what makes a flat block of type look drawn rather
                than typed. */}
            <p className="mt-2.5 font-display text-[30px] leading-[1.1] text-[#F8F5EC] sm:text-[38px] lg:text-[44px]">
              Keep the warm, human{' '}
              <span className="relative inline-block">
                {/* The whole word, not the bottom half of it. It used to
                    stop at 46% from the top, which left the upper half of
                    dark-green lettering sitting on dark-green background -
                    invisible. A highlighter marks a word; it does not
                    underline it. */}
                <span
                  aria-hidden
                  className="absolute inset-x-[-9px] -bottom-[3px] -top-[2px] -rotate-[0.8deg] rounded-[3px] bg-[#EDE75B] shadow-[0_0_28px_rgba(237,231,91,0.35)]"
                />
                <span className="relative text-[#11302B]">welcome</span>
              </span>
              .
            </p>

            <p className="mt-3 max-w-md text-[14.5px] leading-relaxed text-[#F8F5EC]/70 md:text-[15.5px]">
              Your waiter still greets the table. Everything after that just
              stops being a wait.
            </p>
          </div>

          {/* Two facts and a door. The facts are the two objections an owner
              raises first - what if it does not suit us, and what am I tied
              into - and the button is there because a banner that answers
              both and then offers nothing to do is a dead end.

              No monthly figure here on purpose. The price lives in the
              pricing section, said once, where somebody has read enough to
              judge it - and one number in two places is one number that goes
              out of date in one of them. */}
          <div className="flex w-full shrink-0 flex-col items-stretch gap-3 md:w-auto">
            <div className="flex flex-wrap justify-center gap-2.5 md:justify-end">
              <span className="rounded-control bg-[#15C9A0] px-4 py-2.5 text-center shadow-[0_0_30px_rgba(21,201,160,0.25)]">
                <span className="block font-display text-[19px] leading-none text-[#06231B]">
                  First month
                </span>
                <span className="mt-1 block text-[12px] font-bold uppercase tracking-wider text-[#06231B]/70">
                  Free
                </span>
              </span>

              <span className="rounded-control bg-[#F8F5EC]/[0.07] px-4 py-2.5 text-center ring-1 ring-[#F8F5EC]/20">
                <span className="block font-display text-[19px] leading-none text-[#F8F5EC]">
                  No contract
                </span>
                <span className="mt-1 block text-[12px] font-bold uppercase tracking-wider text-[#F8F5EC]/60">
                  Cancel any time
                </span>
              </span>
            </div>

            <a
              href={`mailto:hello@${PRIMARY_DOMAIN}?subject=Request%20a%20Pilot`}
              className="group inline-flex items-center justify-center gap-2 rounded-control bg-[#EDE75B] px-5 py-3 text-[14px] font-bold text-[#11302B] shadow-raise transition-all hover:bg-[#F5F07A] active:scale-[0.98]"
            >
              Start your free month
              <span
                aria-hidden
                className="transition-transform group-hover:translate-x-0.5"
              >
                &rarr;
              </span>
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/* Demo video                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * The walkthrough, on the page rather than behind a link.
 *
 * ===========================================================================
 * NOTHING IS DOWNLOADED UNTIL SOMEBODY CLICKS
 * ===========================================================================
 *
 * The file is around fifty megabytes. Mounting a <video> with the page means
 * every visitor pays for it - on a phone, on data, before they have decided
 * they are interested. Most never press play, and the bandwidth bill arrives
 * all the same.
 *
 * preload="none" is not enough to rely on: browsers treat it as a hint and
 * some fetch the opening bytes regardless. So the element is not rendered at
 * all until somebody asks for it, which is the only version of this with no
 * asterisk. The poster below is plain HTML and costs nothing.
 *
 * A still frame from the video would be better than a dark card and is worth
 * adding: a few tens of kilobytes against fifty megabytes.
 */
function DemoVideo() {
  const [playing, setPlaying] = useState(false)

  return (
    <section id="demo" className="mx-auto max-w-5xl scroll-mt-20 px-5 pb-6 pt-5 sm:pb-8 sm:pt-7">
      <div className="relative">
        {/* Ambient glow behind the frame. */}
        <div
          aria-hidden
          className="pointer-events-none absolute -inset-1 rounded-card bg-gradient-to-b from-accent/20 via-accent/5 to-transparent blur-xl"
        />

        <div className="relative overflow-hidden rounded-card border border-line-strong bg-surface shadow-float">
          <div className="relative aspect-video w-full bg-sunken">
            {playing ? (
              <video
                src="/demo/happy-table-demo.mp4"
                controls
                // Autoplays only because a click is what brought it here.
                // Nothing plays on its own at page load, because nothing is
                // here at page load.
                autoPlay
                playsInline
                preload="none"
                className="size-full object-cover"
              >
                Your browser does not support the video tag.
              </video>
            ) : (
              /* The poster is the video's own opening frame, pulled out with
                 ffmpeg: 51 KB against 47 MB, so it costs effectively nothing
                 and it tells somebody what they are about to watch.

                 A scrim sits over it because that frame is nearly white, and
                 a white play button on a white title card is invisible. The
                 gradient is heaviest at top and bottom, where the chrome is,
                 and lightest across the middle, where the artwork is. */
              <button
                type="button"
                onClick={() => setPlaying(true)}
                aria-label="Play the Happy Table demo video, 3 minutes 38 seconds"
                className="group relative size-full overflow-hidden"
              >
                <img
                  src="/demo/happy-table-demo-poster.jpg"
                  alt=""
                  aria-hidden
                  className="absolute inset-0 size-full object-cover"
                  // The only thing fetched before a click, and it is the
                  // first thing worth seeing, so it is not lazy.
                  loading="eager"
                  decoding="async"
                />

                {/* Light, and only enough to lift the button off the title
                    card underneath. The poster is the artwork; the job here
                    is to be legible on it, not to cover it. */}
                <span
                  aria-hidden
                  className="absolute inset-0 bg-black/25 transition-colors group-hover:bg-black/15"
                />

                {/* Just the triangle. The poster already says Happy Table and
                    The end of waiting - a caption over the top repeated it in
                    worse type and sat across the illustration. A play button
                    on a still frame is the most understood object on the web;
                    it does not need explaining. */}
                <span className="relative z-10 flex size-full items-center justify-center">
                  <span className="relative flex size-[72px] items-center justify-center rounded-full bg-black/55 text-white shadow-float ring-1 ring-white/30 backdrop-blur-sm transition-transform group-hover:scale-105 sm:size-20">
                    <svg className="ml-1 size-8 sm:size-9" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                    <span className="absolute -inset-1 animate-ping rounded-full border border-white/40 opacity-60" />
                  </span>
                </span>

                {/* How long it is, where every video on the internet puts it.
                    Somebody deciding whether to start a thing wants to know
                    what they are committing to. */}
                <span className="absolute bottom-3 right-3 z-10 rounded-[4px] bg-black/70 px-1.5 py-0.5 text-[12px] font-semibold tabular-nums text-white">
                  3:38
                </span>
              </button>
            )}
          </div>

          <div className="flex flex-col items-center justify-between gap-2 border-t border-line bg-surface/90 px-5 py-3.5 text-[12.5px] text-ink-soft sm:flex-row">
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-state-ready" />
              <span className="font-medium text-ink">Full System Walkthrough</span>
              <span className="text-ink-faint">&bull;</span>
              <span className="text-ink-faint">Guest Mobile, Floor Command, Real-time KDS</span>
            </div>

            <a href="#preview" className="font-medium text-accent transition-colors hover:underline">
              Try Interactive Live Preview &rarr;
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/* Navigation Header                                                          */
/* -------------------------------------------------------------------------- */

/**
 * `badge` is off in the header and left on in the footer, which is the only
 * place it was asked to stay. A prop rather than deleting the markup, so the
 * footer is untouched and turning it back on anywhere is one word.
 */
function Wordmark({ size = 'text-[20px]', badge = true }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex size-7 items-center justify-center rounded-lg bg-accent text-[13px] font-black text-white shadow-raise">
        HT
      </span>
      <span className={`font-display font-medium tracking-tight ${size}`}>
        Happy Table
      </span>
      {badge && (
        <span className="rounded-full border border-accent/30 bg-accent-wash px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">
          2027
        </span>
      )}
    </span>
  )
}

function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
        <Wordmark badge={false} />

        <nav className="hidden items-center gap-7 text-[13px] font-medium text-ink-soft md:flex">
          {/* The Watch Demo link and button used to sit here. The video is
              now the first thing on the page, above the headline, so a
              button in the bar pointed at what the visitor is already
              looking at. */}
          <a href="#preview" className="transition-colors hover:text-ink">
            Interactive System
          </a>
          <a href="#surfaces" className="transition-colors hover:text-ink">
            Three Surfaces
          </a>
          <a href="#features" className="transition-colors hover:text-ink">
            Capabilities
          </a>
          <a href="#comparison" className="transition-colors hover:text-ink">
            Why Happy Table
          </a>
          <a href="#pricing" className="transition-colors hover:text-ink">
            Pricing
          </a>
          <a href="#faq" className="transition-colors hover:text-ink">
            FAQ
          </a>
        </nav>

        <div className="flex items-center gap-3">
          <Link
            to="/admin/login"
            className="rounded-control border border-line-strong bg-raised/80 px-3.5 py-1.5 text-[12.5px] font-semibold text-ink transition-all hover:bg-line hover:border-line-strong"
          >
            Operator Login
          </Link>
          <a
            href={`mailto:hello@${PRIMARY_DOMAIN}?subject=Request%20a%20Pilot`}
            className="hidden rounded-control bg-accent px-4 py-1.5 text-[12.5px] font-semibold text-white shadow-raise transition-all hover:bg-accent-hover sm:inline-flex"
          >
            Request Pilot
          </a>
        </div>
      </div>
    </header>
  )
}

/* -------------------------------------------------------------------------- */
/* Hero Section                                                               */
/* -------------------------------------------------------------------------- */

function Hero({ setActivePreview }) {
  return (
    <section className="relative mx-auto max-w-6xl px-5 pb-12 pt-16 sm:pt-24 lg:pt-28">
      {/* Ambient gradient glow in background */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-10 -translate-x-1/2 -z-10 h-[380px] w-full max-w-3xl rounded-full bg-accent/10 blur-[120px]"
      />

      <div className="text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent-wash/80 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent backdrop-blur-sm">
          <span className="size-2 rounded-full bg-accent animate-pulse" />
          The Autonomous Dining & Kitchen Engine
        </div>

        <h1 className="mx-auto mt-6 max-w-4xl font-display text-[46px] leading-[1.04] tracking-tight sm:text-[68px] lg:text-[84px]">
          The zero-hardware operating system for high-velocity dining.
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-[16px] leading-relaxed text-ink-soft sm:text-[19px]">
          Replace £4,000 legacy POS towers, clunky proprietary terminals, and paper ticket jams.
          Guests order smoothly on their own phone, your floor team commands a live spatial room,
          and kitchen tickets fire with sub-second precision.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
          <a
            href="#demo"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-control bg-accent px-6 py-3.5 text-[14.5px] font-semibold text-white shadow-float transition-all hover:bg-accent-hover active:scale-[0.98]"
          >
            <svg className="size-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
            Watch Demo Video
          </a>
          <a
            href="#preview"
            onClick={() => setActivePreview('guest')}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-control border border-line-strong bg-surface/80 px-6 py-3.5 text-[14.5px] font-semibold text-ink backdrop-blur transition-all hover:bg-raised active:scale-[0.98]"
          >
            Explore Live Surfaces
            <span aria-hidden>&darr;</span>
          </a>
          <a
            href="#pricing"
            className="w-full sm:w-auto inline-flex items-center justify-center rounded-control border border-line-strong bg-surface/80 px-5 py-3.5 text-[14.5px] font-semibold text-ink-soft backdrop-blur transition-all hover:bg-raised active:scale-[0.98]"
          >
            Fixed £30/Month &bull; No Commission
          </a>
        </div>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/* Stats & Trust Bar                                                          */
/* -------------------------------------------------------------------------- */

function StatsBar() {
  const stats = [
    { value: '0.0s', label: 'Hardware boot time', sub: 'Native web, runs on any device' },
    // '38% faster table turn' was here, and it was invented. There is no
    // study and no customer it came from. A number a restaurant can check
    // and find nothing behind is worse than no number at all - and the
    // three either side of it are facts, which is what makes a made-up
    // one in the middle so expensive.
    { value: '30s', label: 'To add a new starter', sub: 'A first name and a four-digit PIN' },
    { value: '0%', label: 'Guest app downloads', sub: 'Direct camera QR to full menu' },
    { value: '£0', label: 'Hardware Capex', sub: 'No terminals, printers or proprietary locks' },
  ]

  return (
    <section className="mx-auto max-w-6xl px-5 py-6">
      <div className="grid grid-cols-2 gap-4 rounded-card border border-line bg-surface/60 p-5 backdrop-blur-sm sm:grid-cols-4 sm:p-7">
        {stats.map((s) => (
          <div key={s.label} className="border-l-2 border-accent/40 pl-4">
            <div className="font-display text-[28px] font-normal leading-none sm:text-[34px] text-ink">
              {s.value}
            </div>
            <div className="mt-1.5 text-[12.5px] font-semibold text-ink-soft">{s.label}</div>
            <div className="mt-0.5 text-[11px] text-ink-faint hidden sm:block">{s.sub}</div>
          </div>
        ))}
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/* Interactive Live Preview (2027 Experience Showcase)                       */
/* -------------------------------------------------------------------------- */

function InteractivePreview({ active, setActive }) {
  const tabs = [
    {
      id: 'guest',
      label: 'Guest Mobile Web',
      role: 'Customer on phone',
      badge: 'Zero App Download',
      icon: (
        <svg className="size-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      id: 'manager',
      label: 'Live Floor Tablet',
      role: 'Host & Waitstaff',
      badge: 'Spatial Grid',
      icon: (
        <svg className="size-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
        </svg>
      ),
    },
    {
      id: 'kitchen',
      label: 'Kitchen Pass KDS',
      role: 'Chefs & Line Cooks',
      badge: 'Sub-Second Rail',
      icon: (
        <svg className="size-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343a7.975 7.975 0 010 11.314z" />
        </svg>
      ),
    },
  ]

  return (
    <section id="preview" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-14 sm:py-20">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent">
            Interactive Experience
          </p>
          <h2 className="mt-2 font-display text-[32px] leading-tight sm:text-[44px]">
            One shared reality across three dedicated surfaces
          </h2>
          <p className="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-ink-soft">
            Explore how each role interacts with the live system. Everything synchronizes
            instantly via WebSockets — when a guest orders, the floor sees the tab update and
            the ticket fires across the kitchen line.
          </p>
        </div>

        {/* Surface switcher pills */}
        <div className="flex flex-wrap gap-2 p-1.5 rounded-card border border-line bg-surface/80">
          {tabs.map((tab) => {
            const isSelected = active === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActive(tab.id)}
                className={`flex items-center gap-2 rounded-control px-3.5 py-2 text-[13px] font-medium transition-all ${
                  isSelected
                    ? 'bg-accent text-white shadow-raise'
                    : 'text-ink-soft hover:bg-raised hover:text-ink'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Screen Mockup Container */}
      <div className="mt-8 rounded-card border border-line-strong bg-sunken/90 p-4 sm:p-6 lg:p-8 shadow-float overflow-hidden">
        {active === 'guest' && <GuestMockup />}
        {active === 'manager' && <ManagerMockup />}
        {active === 'kitchen' && <KitchenMockup />}
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/* Simulated Surfaces                                                         */
/* -------------------------------------------------------------------------- */

function GuestMockup() {
  const [cartCount, setCartCount] = useState(2)

  return (
    <div className="mx-auto max-w-md rounded-[28px] border-4 border-line-strong bg-canvas p-4 shadow-2xl">
      {/* Mobile Phone Top Header */}
      <div className="flex items-center justify-between border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-state-ready ring-live" />
          <span className="font-display text-[17px] font-bold text-ink">Table 4 &bull; Patio</span>
        </div>
        <div className="rounded-full bg-state-ready/15 px-2.5 py-0.5 text-[11px] font-semibold text-state-ready">
          Code: #724
        </div>
      </div>

      {/* Menu Categories */}
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1 text-[11.5px] font-semibold text-ink-soft">
        <span className="rounded-full bg-accent px-3 py-1 text-white">Popular</span>
        <span className="rounded-full bg-surface px-3 py-1 border border-line">Mains</span>
        <span className="rounded-full bg-surface px-3 py-1 border border-line">Street Bites</span>
        <span className="rounded-full bg-surface px-3 py-1 border border-line">Drinks</span>
      </div>

      {/* Dish List */}
      <div className="mt-4 space-y-3">
        <div className="flex items-start justify-between rounded-control border border-line bg-surface p-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[13.5px] font-semibold text-ink">Smoked Butter Paneer</span>
              <span className="rounded bg-veg/20 px-1.5 py-0.5 text-[9px] font-bold text-veg">VEG</span>
            </div>
            <p className="mt-1 text-[11.5px] text-ink-soft leading-tight">
              Charcoal-smoked rich tomato gravy, fresh fenugreek & cream.
            </p>
            <div className="mt-2 text-[12px] font-bold text-accent">£14.50</div>
          </div>
          <button
            onClick={() => setCartCount((c) => c + 1)}
            className="size-8 rounded-control bg-raised border border-line-strong text-ink font-bold hover:bg-line transition-colors flex items-center justify-center text-sm"
          >
            +
          </button>
        </div>

        <div className="flex items-start justify-between rounded-control border border-line bg-surface p-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[13.5px] font-semibold text-ink">Crispy Truffle Kulcha</span>
              <span className="rounded bg-veg/20 px-1.5 py-0.5 text-[9px] font-bold text-veg">VEG</span>
            </div>
            <p className="mt-1 text-[11.5px] text-ink-soft leading-tight">
              Stuffed sourdough flatbread infused with wild truffle oil.
            </p>
            <div className="mt-2 text-[12px] font-bold text-accent">£6.80</div>
          </div>
          <button
            onClick={() => setCartCount((c) => c + 1)}
            className="size-8 rounded-control bg-raised border border-line-strong text-ink font-bold hover:bg-line transition-colors flex items-center justify-center text-sm"
          >
            +
          </button>
        </div>
      </div>

      {/* Simulated Live Order Bar */}
      <div className="mt-4 rounded-control border border-state-fire/40 bg-state-fire-bg p-3">
        <div className="flex items-center justify-between text-[11px] font-bold text-state-fire">
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-state-fire animate-ping" />
            Kitchen Preparing Order #104
          </span>
          <span>~8 mins away</span>
        </div>
      </div>

      {/* Cart Button */}
      <div className="mt-4 pt-2">
        <button
          onClick={() => alert('Order simulated! In Happy Table, this sends straight to the Kitchen KDS in real time.')}
          className="flex w-full items-center justify-between rounded-control bg-accent px-4 py-3 text-[13px] font-bold text-white shadow-raise hover:bg-accent-hover transition-colors"
        >
          <span>View Table Order ({cartCount} items)</span>
          <span>Send to Pass &rarr;</span>
        </button>
      </div>
    </div>
  )
}

function ManagerMockup() {
  const [selectedTable, setSelectedTable] = useState('T4')

  const tables = [
    { id: 'T1', seats: 2, status: 'occupied', bill: '£38.50', stateBg: 'bg-state-new-bg text-state-new border-state-new/40', label: 'Ordering' },
    { id: 'T2', seats: 4, status: 'cooking', bill: '£84.00', stateBg: 'bg-state-fire-bg text-state-fire border-state-fire/40', label: 'Cooking' },
    { id: 'T3', seats: 6, status: 'served', bill: '£142.20', stateBg: 'bg-state-ready-bg text-state-ready border-state-ready/40', label: 'Dining' },
    { id: 'T4', seats: 4, status: 'clear', bill: '£0.00', stateBg: 'bg-state-clear-bg text-state-clear border-state-clear/40', label: 'Wipe & Ready' },
    { id: 'T5', seats: 2, status: 'free', bill: '£0.00', stateBg: 'bg-raised text-ink-faint border-line', label: 'Available' },
    { id: 'T6', seats: 8, status: 'cooking', bill: '£215.00', stateBg: 'bg-state-fire-bg text-state-fire border-state-fire/40', label: 'Cooking' },
  ]

  return (
    <div className="rounded-card border border-line bg-canvas p-5">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-line pb-4 gap-3">
        <div>
          <span className="font-display text-[22px] font-bold text-ink">Floor Command &bull; Main Dining</span>
          <p className="text-[12px] text-ink-soft">6 active tables &bull; 24 covers &bull; Today&apos;s takings: £1,840</p>
        </div>
        <div className="flex gap-2 text-[11px] font-semibold">
          <button className="rounded-control bg-accent px-3 py-1.5 text-white hover:bg-accent-hover transition-colors">
            + Seat Walk-In
          </button>
          <button className="rounded-control border border-line-strong bg-raised px-3 py-1.5 text-ink hover:bg-line transition-colors">
            Merge Tables
          </button>
        </div>
      </div>

      {/* Grid of Tables */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {tables.map((t) => {
          const isSelected = selectedTable === t.id
          return (
            <div
              key={t.id}
              onClick={() => setSelectedTable(t.id)}
              className={`cursor-pointer rounded-card border p-3 transition-all ${t.stateBg} ${
                isSelected ? 'ring-2 ring-accent scale-[1.02]' : 'hover:brightness-110'
              }`}
            >
              <div className="flex justify-between items-start">
                <span className="font-display text-[18px] font-bold">{t.id}</span>
                <span className="text-[10px] font-medium opacity-80">{t.seats} seats</span>
              </div>
              <div className="mt-2 text-[11px] font-bold uppercase tracking-wider">{t.label}</div>
              <div className="mt-1 text-[12px] font-mono opacity-90">{t.bill}</div>
            </div>
          )
        })}
      </div>

      {/* Table details quick action bar */}
      <div className="mt-5 rounded-control border border-line bg-surface p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="font-display text-[18px] text-ink font-bold">Selected: {selectedTable}</span>
          <span className="text-[12px] text-ink-soft">Guest Party of 4 &bull; Code #912</span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => alert(`Cleared table ${selectedTable} in real time!`)}
            className="rounded-control bg-state-ready px-3.5 py-1.5 text-[11.5px] font-bold text-canvas hover:brightness-110 transition-all"
          >
            Mark Wiped & Free
          </button>
          <button className="rounded-control border border-line-strong bg-raised px-3.5 py-1.5 text-[11.5px] font-semibold text-ink hover:bg-line transition-colors">
            Print / Settle Tab
          </button>
        </div>
      </div>
    </div>
  )
}

function KitchenMockup() {
  const [tickets, setTickets] = useState([
    {
      id: '#108',
      table: 'T3',
      elapsed: '04:12',
      status: 'ON PASS',
      badgeClass: 'bg-state-fire-bg text-state-fire border-state-fire/40',
      items: ['2x Charcoal Chicken Tikka (Extra crispy)', '1x Garlic Butter Naan', '1x Dal Makhani'],
      notes: 'No coriander on tikka please',
    },
    {
      id: '#109',
      table: 'T1',
      elapsed: '01:45',
      status: 'NEW TICKET',
      badgeClass: 'bg-state-new-bg text-state-new border-state-new/40',
      items: ['1x Paneer Tikka Shashlik', '2x Saffron Pilau Rice'],
      notes: 'Peanut allergy at table',
    },
    {
      id: '#110',
      table: 'T6',
      elapsed: '08:30',
      status: 'READY TO RUN',
      badgeClass: 'bg-state-ready-bg text-state-ready border-state-ready/40',
      items: ['4x Masala Chai', '2x Samosa Chaat Platter'],
      notes: '',
    },
  ])

  const markReady = (id) => {
    setTickets((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              status: 'COMPLETED',
              badgeClass: 'bg-state-ready-bg text-state-ready border-state-ready/40',
            }
          : t
      )
    )
  }

  return (
    <div className="rounded-card border border-kds-line bg-kds p-5">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-kds-line pb-4 gap-2">
        <div className="flex items-center gap-3">
          <span className="font-display text-[22px] font-bold text-kds-ink">Kitchen Pass KDS</span>
          <span className="size-2 rounded-full bg-state-fire animate-pulse" />
          <span className="text-[12px] text-kds-ink-soft">3 active tickets &bull; Average fire time: 9m 14s</span>
        </div>
        <div className="rounded-full border border-kds-line bg-kds-raised px-3 py-1 text-[11px] font-mono text-state-ready">
          ALL SYSTEMS SYNCED
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {tickets.map((t) => (
          <div key={t.id} className="flex flex-col rounded-card border border-kds-line bg-kds-surface p-4 shadow-raise">
            <div className="flex items-center justify-between border-b border-kds-line pb-2.5">
              <span className="font-display text-[18px] font-bold text-kds-ink">{t.table} &bull; {t.id}</span>
              <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase border ${t.badgeClass}`}>
                {t.status}
              </span>
            </div>

            <div className="mt-2 text-[11px] font-mono text-state-late font-bold">
              Elapsed: {t.elapsed}
            </div>

            <ul className="mt-3 flex-1 space-y-1.5 text-[13px] text-kds-ink">
              {t.items.map((it, idx) => (
                <li key={idx} className="font-medium">{it}</li>
              ))}
            </ul>

            {t.notes && (
              <div className="mt-3 rounded bg-state-late-bg border border-state-late/30 p-2 text-[11px] font-bold text-state-late">
                ⚠️ {t.notes}
              </div>
            )}

            <button
              onClick={() => markReady(t.id)}
              className="mt-4 w-full rounded-control bg-state-ready py-2 text-[12px] font-bold text-canvas transition-all hover:brightness-110"
            >
              {t.status === 'COMPLETED' ? '✓ Dispatched' : 'Mark Ticket Ready'}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Surfaces Overview                                                          */
/* -------------------------------------------------------------------------- */

const SURFACES = [
  {
    eyebrow: 'Guest Mobile Web',
    title: 'Scan, browse & order with zero friction',
    lead: 'No app download, no account setup, nothing to charge overnight.',
    points: [
      'Instant access to the complete menu the second guests sit down',
      'Table codes generated per party or split individually for hassle-free bills',
      // Was: 'Statutory allergen & dietary flags highlighted before items
      // are placed'. Same problem as the card below - the app shows what
      // the restaurant typed, and calling that statutory claims a
      // compliance role nobody here performs.
      'Dietary marks from your own menu, plus a prompt to ask staff about allergies',
      'Kitchen order notes typed directly into the ticket in the guest’s own words',
      'Live elapsed countdown once the pass quotes an estimated ready time',
    ],
  },
  {
    eyebrow: 'Manager Floor Tablet',
    title: 'Real-time spatial floor management',
    lead: 'Your entire dining room represented as an interactive physical map.',
    points: [
      'Interactive room layout with live statuses including “wiped & sanitized”',
      'Merge multiple tables into a single banquet tab in a single gesture',
      'Join late arrivals to an active party without restarting checks',
      'Table-side card or cash settlement with instant status propagation',
      'Day-part takings, covers, and spend averages restricted to key managers',
    ],
  },
  {
    eyebrow: 'Kitchen Pass Rail',
    title: 'High-contrast, heat-resistant KDS',
    lead: 'Designed for high ambient kitchen lights, steam, and intense velocity.',
    points: [
      'High-contrast tickets legible from 2+ metres across stainless steel passes',
      'Elapsed timers keep line cooks aligned with order aging',
      'Instant 86 toggle greys out sold-out items across every phone instantly',
      // Was: 'Dietary alerts and table allergies bolded at the top of the
      // ticket'. Nothing detects an allergy. What happens is that whatever
      // the guest typed is carried to the ticket unchanged, which is worth
      // describing as exactly that.
      'Whatever the guest typed in their own words, printed at the top of the ticket',
      'One-tap completion alerts waitstaff who is running the dish',
    ],
  },
]

function SurfacesSection() {
  return (
    <section id="surfaces" className="scroll-mt-20 border-y border-line bg-sunken py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-5">
        <SectionHead
          eyebrow="Three surfaces, one brain"
          title="Engineered specifically for where each person stands"
          body="A dining guest, a fast-moving waiter, and a line chef work under completely different pressures. They do not want one clumsy all-in-one interface, so Happy Table gives each of them a purpose-built view."
        />

        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-3">
          {SURFACES.map((surface) => (
            <article
              key={surface.title}
              className="flex flex-col rounded-card border border-line bg-surface p-6 shadow-raise hover:border-line-strong transition-all"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent">
                {surface.eyebrow}
              </p>
              <h3 className="mt-2.5 text-[22px] font-semibold leading-tight tracking-[-0.02em] text-ink">
                {surface.title}
              </h3>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
                {surface.lead}
              </p>

              <ul className="mt-5 space-y-3 border-t border-line pt-5">
                {surface.points.map((point) => (
                  <li key={point} className="flex gap-2.5 text-[13.5px] leading-relaxed">
                    <span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-accent" />
                    <span className="text-ink-soft">{point}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/* Bento Grid Features (2027 Tech Matrix)                                     */
/* -------------------------------------------------------------------------- */

function BentoFeatures() {
  const features = [
    {
      title: 'Sub-Second Realtime Synchronization',
      tag: 'WebSocket Architecture',
      desc: 'No page refreshing or delayed polling. Every table action, order submission, and kitchen check updates all devices concurrently.',
      highlight: '0.12s median latency',
      colSpan: 'lg:col-span-2',
    },
    {
      title: 'Zero Dedicated Hardware',
      tag: 'BYOD (Bring Your Own Device)',
      desc: 'Runs on iPads, iPhones, Androids, smart TVs, or standard kitchen touchscreens. Replace zero hardware when expanding.',
      highlight: '100% Web Standard',
      colSpan: 'lg:col-span-1',
    },
    // ---------------------------------------------------------------------
    // This card used to read "Dynamic Allergen Intelligence / Statutory
    // Safety / Zero cross-contamination error".
    //
    // It is not coming back, and nor is anything like it. Three reasons,
    // each enough on its own:
    //
    //   1. It was not true. Nothing here tracks cross-contamination. What
    //      the app holds is whatever the restaurant typed into a
    //      spreadsheet, and it has no way of knowing whether that is right
    //      or current.
    //
    //   2. "Zero cross-contamination error" is a safety guarantee about
    //      what happens in somebody else's kitchen - a place this software
    //      cannot see and does not control. If a diner is ever harmed, that
    //      sentence is the first thing a solicitor will put in front of a
    //      judge, and no clause in any contract will take it back.
    //
    //   3. Claiming "Statutory Safety" asserts regulatory compliance, which
    //      takes on a duty of care this platform has not earned and is not
    //      insured for.
    //
    // Dietary PREFERENCES - vegetarian, vegan, spice - are fine to show and
    // are what the app actually stores. Allergens are a different question
    // with a different legal weight, and the guest-facing screens answer it
    // the way the FSA expects: by telling people to ask a member of staff.
    // ---------------------------------------------------------------------
    {
      title: 'Dietary marks on every dish',
      tag: 'Guest Experience',
      desc: 'Vegetarian, vegan and spice marks from your own menu, shown on the guest’s phone and carried through to the kitchen ticket. Guests are always told to speak to staff about allergies.',
      highlight: 'Your menu, your words',
      colSpan: 'lg:col-span-1',
    },
    {
      title: 'Granular Role-Based Permissions',
      // Fifteen, counted in src/auth/permissions.js. Rounding up to a
      // bigger number is the same habit as the allergen card, in a place
      // where it costs nothing to be exact.
      tag: '15 permissions',
      desc: 'Custom-tailor access for owners, head chefs, shift leads, and junior servers. Keep sensitive takings private.',
      highlight: 'Role Precision',
      colSpan: 'lg:col-span-2',
    },
    {
      title: 'Instant 86 Item Toggling',
      tag: 'Live Inventory Guard',
      desc: 'When an ingredient runs dry, mark it 86’d at the pass. It immediately reflects on customer menus, preventing canceled orders.',
      highlight: 'Single-tap killswitch',
      colSpan: 'lg:col-span-3',
    },
  ]

  return (
    <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 sm:py-24">
      <SectionHead
        eyebrow="2027 Restaurant Architecture"
        title="Modern features built for ruthless hospitality efficiency"
        body="Eliminate every redundant point of friction between your guests walking in and food arriving at their table."
      />

      <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {features.map((f) => (
          <div
            key={f.title}
            className={`rounded-card border border-line bg-surface/80 p-6 backdrop-blur-sm shadow-raise hover:border-accent/40 transition-all ${f.colSpan}`}
          >
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-accent-wash px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-accent border border-accent/20">
                {f.tag}
              </span>
              <span className="text-[12px] font-mono font-medium text-ink-faint">
                {f.highlight}
              </span>
            </div>
            <h3 className="mt-4 text-[20px] font-semibold text-ink leading-snug">
              {f.title}
            </h3>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
              {f.desc}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/* Comparison Matrix                                                          */
/* -------------------------------------------------------------------------- */

function ComparisonSection() {
  const comparisons = [
    { feature: 'Setup & Hardware Cost', legacy: '£3,000 – £8,000 upfront terminals', modern: '£0 upfront — runs on any existing phone/tablet' },
    { feature: 'Commission on Orders', legacy: '1.5% to 3.5% slice off every cover', modern: '0% commission &bull; Flat £30/month' },
    { feature: 'Guest Experience', legacy: 'Download an app or wait 10m for paper menu', modern: 'Instant QR camera scan, zero install' },
    { feature: 'Kitchen Ticket Flow', legacy: 'Noisy thermal paper printers prone to jamming', modern: 'High-contrast live digital rail with timers' },
    { feature: 'Menu Changes', legacy: 'Reprint physical menus or call vendor support', modern: 'Instant updates in browser in 5 seconds' },
    { feature: 'Contract & Lock-In', legacy: '3-year hardware lease agreements', modern: 'Monthly rolling subscription, cancel anytime' },
  ]

  return (
    <section id="comparison" className="scroll-mt-20 border-t border-line bg-sunken py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-5">
        <SectionHead
          eyebrow="The 2027 Shift"
          title="Legacy POS vs Happy Table"
          body="Why modern restaurant owners are abandoning heavy countertop hardware in favor of web-native infrastructure."
        />

        <div className="mt-10 overflow-hidden rounded-card border border-line bg-surface shadow-float">
          <div className="grid grid-cols-1 divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0 text-[13.5px]">
            <div className="p-4 font-bold uppercase tracking-wider text-ink-faint bg-raised/40">
              Capability
            </div>
            <div className="p-4 font-bold uppercase tracking-wider text-state-late/90 bg-raised/40">
              Legacy Restaurant POS
            </div>
            <div className="p-4 font-bold uppercase tracking-wider text-accent bg-raised/40">
              Happy Table 2027
            </div>
          </div>

          <div className="divide-y divide-line">
            {comparisons.map((row) => (
              <div
                key={row.feature}
                className="grid grid-cols-1 md:grid-cols-3 divide-y divide-line md:divide-y-0 md:divide-x divide-line/60 hover:bg-raised/30 transition-colors"
              >
                <div className="p-4 font-semibold text-ink">
                  {row.feature}
                </div>
                <div className="p-4 text-ink-soft bg-sunken/40 flex items-center gap-2">
                  <span className="text-state-late font-bold">&times;</span>
                  <span>{row.legacy}</span>
                </div>
                <div className="p-4 text-ink font-medium bg-accent-wash/30 flex items-center gap-2">
                  <span className="text-state-ready font-bold">&check;</span>
                  <span>{row.modern}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/* How It Works                                                               */
/* -------------------------------------------------------------------------- */

const STEPS = [
  {
    n: '1',
    title: 'Share Your Existing Menu',
    body: 'Send your menu in any format — PDF, photos of your printed board, or a simple sheet. We structure and format it cleanly for you.',
  },
  {
    n: '2',
    title: 'Instant Dedicated Domain',
    body: `Your restaurant goes live at yourname.${PRIMARY_DOMAIN}, completely isolated from other venues. You can also connect your own custom domain.`,
  },
  {
    n: '3',
    title: 'Add Floor & Kitchen Staff',
    body: 'Create logins with one-tap role permissions. Grant waiters floor control while safeguarding sensitive sales statistics.',
  },
  {
    n: '4',
    title: 'Stick QR Codes on Tables',
    body: 'Print or apply table codes. Guests scan to order and tickets appear at your pass with zero manual configuration.',
  },
]

function HowItWorks() {
  return (
    <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 sm:py-24">
      <SectionHead
        eyebrow="Onboarding"
        title="Live in your restaurant in under 48 hours"
        body="No complex terminal wiring or on-site IT consultants. Onboarding is lightweight and managed by our team."
      />

      <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step) => (
          <div key={step.n} className="flex flex-col rounded-card border border-line bg-surface p-5 shadow-raise">
            <span className="flex size-9 items-center justify-center rounded-full bg-accent-wash font-display text-[20px] font-bold text-accent border border-accent/30">
              {step.n}
            </span>
            <h3 className="mt-4 text-[17px] font-semibold text-ink leading-snug">{step.title}</h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">{step.body}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/* Pricing Section                                                            */
/* -------------------------------------------------------------------------- */

function PricingSection() {
  return (
    <section id="pricing" className="scroll-mt-20 border-t border-line bg-sunken py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-5">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:items-center">
          <div>
            <SectionHead
              eyebrow="Simple, Honest Pricing"
              title="£30 flat per month. No hidden cuts."
              body="Never pay a percentage of your food sales. One subscription unlocks every surface, every staff member, and unlimited table orders."
            />

            <ul className="mt-8 space-y-3">
              {[
                'Unlimited staff accounts & custom permissions',
                'Unlimited tables, sections, and floor layouts',
                'Complete menu digitization and ongoing updates included',
                'Your own dedicated subdomain or bring your own domain',
                'Real-time Kitchen Display System (KDS) & Floor tablet view',
                '0% commission on orders — guests pay at table as normal',
              ].map((line) => (
                <li key={line} className="flex gap-3 text-[14px] leading-relaxed text-ink">
                  <span aria-hidden className="mt-[6px] size-1.5 shrink-0 rounded-full bg-accent" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-card border border-accent/40 bg-accent-wash/60 p-6 sm:p-8 backdrop-blur shadow-float">
            <div className="inline-flex rounded-full bg-accent px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
              All-Inclusive Plan
            </div>

            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-display text-[48px] font-bold text-ink">£30</span>
              <span className="text-[14px] text-ink-soft">/ restaurant / month</span>
            </div>

            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
              Start with a no-risk pilot in your restaurant. We will set up your digital menu
              so you can experience the floor flow before committing.
            </p>

            <a
              href={`mailto:hello@${PRIMARY_DOMAIN}?subject=Happy%20Table%20Pilot%20Request`}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-control bg-accent px-5 py-4 text-[14.5px] font-bold text-white shadow-raise transition-all hover:bg-accent-hover active:scale-[0.98]"
            >
              Request a Pilot Setup &rarr;
            </a>

            <p className="mt-4 text-center text-[12px] text-ink-faint">
              Direct manual invoicing &bull; No lock-in &bull; Cancel whenever you want
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/* FAQ Section                                                                */
/* -------------------------------------------------------------------------- */

function FaqSection() {
  const [openIdx, setOpenIdx] = useState(null)

  const faqs = [
    {
      q: 'Do guests need to download an app from Google Play or Apple App Store?',
      a: 'Never. Happy Table operates 100% on the web. Guests point their camera at the table QR code and the full menu opens in Safari or Chrome within half a second.',
    },
    {
      q: 'What hardware do we need for the kitchen and floor staff?',
      a: 'Any standard device with a browser works. Most restaurants use standard 10” tablets for the host/manager floor view, and a mounted tablet or touch monitor for the kitchen pass.',
    },
    {
      q: 'How does payment work? Do you take customer credit card details?',
      a: 'Happy Table does not act as an expensive merchant middleman. Guests settle their tab with your staff via your existing card terminals or cash, keeping your current banking and fee structure untouched.',
    },
    {
      q: 'Can we update our menu, 86 dishes, or change prices on the fly?',
      a: 'Yes. You can edit any dish or price directly from the Manager console, and pass cooks can 86 dishes in one tap. Every table in the room updates instantaneously.',
    },
    {
      q: 'Can multiple people at the same table order separately?',
      a: 'Yes. A table code can be entered by multiple guests simultaneously, so parties can order their own dishes or split the bill without waiting for paper items.',
    },
  ]

  return (
    <section id="faq" className="mx-auto max-w-4xl scroll-mt-20 px-5 py-16 sm:py-24">
      <SectionHead
        eyebrow="Frequently Asked Questions"
        title="Everything you need to know about switching"
        body="Clear answers for operators and managers."
      />

      <div className="mt-8 space-y-3">
        {faqs.map((faq, idx) => {
          const isOpen = openIdx === idx
          return (
            <div
              key={idx}
              className="rounded-card border border-line bg-surface/90 overflow-hidden transition-all"
            >
              <button
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="flex w-full items-center justify-between p-5 text-left text-[15px] font-semibold text-ink hover:text-accent transition-colors"
              >
                <span>{faq.q}</span>
                <span className="text-xl font-bold ml-4 text-ink-faint">
                  {isOpen ? '−' : '+'}
                </span>
              </button>
              {isOpen && (
                <div className="px-5 pb-5 text-[14px] leading-relaxed text-ink-soft border-t border-line/60 pt-3">
                  {faq.a}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/* Final CTA Banner                                                           */
/* -------------------------------------------------------------------------- */

function CtaBanner() {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-16 sm:pb-24">
      <div className="relative overflow-hidden rounded-card border border-accent/40 bg-gradient-to-r from-accent-wash via-surface to-canvas p-8 sm:p-12 text-center shadow-float">
        <h2 className="font-display text-[34px] font-bold text-ink sm:text-[48px]">
          Ready to run a faster dining room?
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-[15px] text-ink-soft sm:text-[17px]">
          Send us your menu and table count. We’ll load your restaurant into the platform
          so you can walk through the live flow today.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <a
            href={`mailto:hello@${PRIMARY_DOMAIN}?subject=Request%20a%20Pilot`}
            className="w-full sm:w-auto rounded-control bg-accent px-7 py-4 text-[15px] font-bold text-white shadow-float hover:bg-accent-hover transition-all"
          >
            Get Started with Happy Table
          </a>
          <Link
            to="/admin/login"
            className="w-full sm:w-auto rounded-control border border-line-strong bg-raised px-6 py-4 text-[15px] font-semibold text-ink hover:bg-line transition-all"
          >
            Operator Console Login
          </Link>
        </div>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/* Reusable Components                                                        */
/* -------------------------------------------------------------------------- */

function SectionHead({ eyebrow, title, body }) {
  return (
    <div className="max-w-2xl">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent">
        {eyebrow}
      </p>
      <h2 className="mt-2.5 font-display text-[32px] leading-[1.08] sm:text-[44px] text-ink">
        {title}
      </h2>
      {body && (
        <p className="mt-3.5 text-[15px] leading-relaxed text-ink-soft sm:text-[16px]">
          {body}
        </p>
      )}
    </div>
  )
}

function SiteFooter() {
  return (
    <footer className="border-t border-line bg-canvas">
      <div className="mx-auto max-w-6xl px-5 py-12">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <Wordmark size="text-[18px]" />
            <p className="mt-3 max-w-xs text-[12.5px] leading-relaxed text-ink-faint">
              Autonomous dining operating system: guest mobile ordering, spatial floor management,
              and live kitchen display.
            </p>
          </div>

          <nav className="flex flex-wrap gap-x-8 gap-y-3 text-[13px] text-ink-soft">
            <a href="#demo" className="font-semibold text-accent transition-colors hover:text-accent-hover">
              Watch Demo
            </a>
            <a href="#preview" className="transition-colors hover:text-ink">
              Interactive Preview
            </a>
            <a href="#surfaces" className="transition-colors hover:text-ink">
              Three Surfaces
            </a>
            <a href="#features" className="transition-colors hover:text-ink">
              Capabilities
            </a>
            <a href="#pricing" className="transition-colors hover:text-ink">
              Pricing
            </a>
            <a href="#faq" className="transition-colors hover:text-ink">
              FAQ
            </a>
            <a href={`mailto:hello@${PRIMARY_DOMAIN}`} className="transition-colors hover:text-ink">
              Contact
            </a>
            <Link to="/admin/login" className="font-semibold text-accent transition-colors hover:underline">
              Platform Admin
            </Link>
          </nav>
        </div>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-between border-t border-line/80 pt-6 text-[12px] text-ink-faint gap-3">
          <p>&copy; {new Date().getFullYear()} Happy Table Operating System. All rights reserved.</p>
          <p>
            Existing restaurant staff? Access your sign-in at{' '}
            <span className="text-ink-soft">yourname.{PRIMARY_DOMAIN}</span>.
          </p>
        </div>
      </div>
    </footer>
  )
}
