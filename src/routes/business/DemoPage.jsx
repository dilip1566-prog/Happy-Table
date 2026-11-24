import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PRIMARY_DOMAIN } from '../../tenant/resolve'

/**
 * ============================================================================
 * PLUG YOUR DEMO VIDEO HERE
 * ============================================================================
 * You can set `DEFAULT_VIDEO_SOURCE` below to any of the following:
 * 
 * 1. Direct MP4 video (local in public/ folder or CDN):
 *    e.g. "/demo-video.mp4" or "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4"
 * 
 * 2. YouTube embed:
 *    e.g. "https://www.youtube.com/embed/dQw4w9WgXcQ"
 * 
 * 3. Vimeo embed:
 *    e.g. "https://player.vimeo.com/video/76979871"
 * 
 * 4. Loom embed:
 *    e.g. "https://www.loom.com/embed/..."
 * 
 * NOTE: You can also test any video instantly without editing code by adding
 * ?video=<url> or ?v=<youtube_id> to the page URL in the browser!
 */
const DEFAULT_VIDEO_SOURCE = ''

export default function DemoPage() {
  const [searchParams] = useSearchParams()
  const [isPlaying, setIsPlaying] = useState(false)

  // URL query parameter takes priority for quick testing, falling back to constant
  const paramVideo = searchParams.get('video') || (searchParams.get('v') ? `https://www.youtube.com/embed/${searchParams.get('v')}?autoplay=1` : null)
  const videoSource = paramVideo || DEFAULT_VIDEO_SOURCE

  const isIframe = videoSource.includes('youtube.com') ||
    videoSource.includes('youtu.be') ||
    videoSource.includes('vimeo.com') ||
    videoSource.includes('loom.com')

  // Transform standard watch links into embed links if user pasted a regular URL
  const resolvedEmbedUrl = isIframe
    ? videoSource
        .replace('watch?v=', 'embed/')
        .replace('youtu.be/', 'www.youtube.com/embed/')
    : videoSource

  return (
    <div className="min-h-screen bg-canvas text-ink antialiased selection:bg-accent selection:text-white">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-line/80 bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
          <div className="flex items-center gap-4">
            <Link to="/" className="group flex items-center gap-2">
              <span className="font-display text-[21px] tracking-tight text-ink transition-colors group-hover:text-accent">
                Happy Table
              </span>
              <span className="rounded-pill border border-accent/30 bg-accent-wash px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">
                Demo
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-control border border-line-strong bg-surface/80 px-3.5 py-1.5 text-[12.5px] font-semibold text-ink-soft transition-all hover:bg-raised hover:text-ink"
            >
              <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Back to Home
            </Link>

            <a
              href={`mailto:hello@${PRIMARY_DOMAIN}?subject=Request%20a%20Pilot`}
              className="rounded-control bg-accent px-4 py-1.5 text-[12.5px] font-semibold text-white shadow-raise transition-all hover:bg-accent-hover"
            >
              Request Pilot
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-5 py-12 sm:py-16">
        {/* Header Text */}
        <div className="text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent-wash/80 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent backdrop-blur-sm">
            <span className="size-2 rounded-full bg-accent animate-pulse" />
            Product Walkthrough &amp; Demonstration
          </div>

          <h1 className="mx-auto mt-5 max-w-3xl font-display text-[38px] leading-[1.08] sm:text-[54px] lg:text-[62px]">
            See Happy Table in action.
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-[15.5px] leading-relaxed text-ink-soft sm:text-[18px]">
            Discover how guests order seamlessly from their own mobile phones, floor staff command table turns with real-time spatial awareness, and kitchen tickets fire with instant precision.
          </p>
        </div>

        {/* Video Player Showcase */}
        <div className="relative mx-auto mt-10 max-w-4xl">
          {/* Ambient glow behind video frame */}
          <div
            aria-hidden
            className="pointer-events-none absolute -inset-1 rounded-card bg-gradient-to-b from-accent/20 via-accent/5 to-transparent blur-xl"
          />

          <div className="relative overflow-hidden rounded-card border border-line-strong bg-surface shadow-float">
            {/* Aspect Ratio 16:9 Wrapper */}
            <div className="relative aspect-video w-full bg-sunken">
              {videoSource ? (
                isIframe ? (
                  <iframe
                    src={resolvedEmbedUrl}
                    title="Happy Table Product Demo"
                    className="size-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                ) : (
                  <video
                    src={videoSource}
                    controls
                    autoPlay={isPlaying}
                    playsInline
                    className="size-full object-cover"
                  >
                    Your browser does not support the video tag.
                  </video>
                )
              ) : (
                /* Sleek Placeholder when no video source is configured yet */
                <div className="relative flex size-full flex-col items-center justify-center p-6 text-center">
                  {/* Subtle Grid Graphic in background */}
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 opacity-[0.03]"
                    style={{
                      backgroundImage: `radial-gradient(var(--ink) 1px, transparent 1px)`,
                      backgroundSize: '24px 24px',
                    }}
                  />

                  <div className="relative z-10 flex flex-col items-center">
                    <div className="relative mb-4 flex size-20 items-center justify-center rounded-full border border-accent/40 bg-accent/15 text-accent shadow-raise transition-transform hover:scale-105">
                      <svg className="ml-1 size-8" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                      <span className="absolute -inset-1 animate-ping rounded-full border border-accent/25 opacity-75" />
                    </div>

                    <p className="font-display text-[22px] sm:text-[26px] text-ink">
                      Demo Video Plug-in Container
                    </p>

                    <p className="mt-2 max-w-md text-[13.5px] leading-relaxed text-ink-soft">
                      This player is ready for your demo video. You can plug your video URL or file path directly into{' '}
                      <code className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[12px] text-accent">
                        src/routes/business/DemoPage.jsx
                      </code>.
                    </p>

                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                      <span className="rounded-pill border border-line bg-canvas/80 px-2.5 py-1 text-[11px] font-mono text-ink-faint">
                        MP4 / WebM
                      </span>
                      <span className="rounded-pill border border-line bg-canvas/80 px-2.5 py-1 text-[11px] font-mono text-ink-faint">
                        YouTube Embed
                      </span>
                      <span className="rounded-pill border border-line bg-canvas/80 px-2.5 py-1 text-[11px] font-mono text-ink-faint">
                        Vimeo Embed
                      </span>
                      <span className="rounded-pill border border-line bg-canvas/80 px-2.5 py-1 text-[11px] font-mono text-ink-faint">
                        Loom Embed
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Video Controls / Info Footer Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-line bg-surface/90 px-5 py-3.5 text-[12.5px] text-ink-soft gap-2">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-state-ready" />
                <span className="font-medium text-ink">Full System Walkthrough</span>
                <span className="text-ink-faint">&bull;</span>
                <span className="text-ink-faint">Guest Mobile, Floor Command, Real-time KDS</span>
              </div>

              <div className="flex items-center gap-3">
                <Link
                  to="/#preview"
                  className="font-medium text-accent transition-colors hover:underline"
                >
                  Try Interactive Live Preview &rarr;
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* System Chapters / Key Walkthrough Highlights */}
        <section className="mx-auto mt-16 max-w-4xl">
          <h2 className="text-center font-display text-[26px] sm:text-[32px] text-ink">
            What is covered in the walkthrough
          </h2>
          <p className="mx-auto mt-2 text-center text-[14px] text-ink-soft">
            Explore the three synchronized surfaces operating with zero proprietary hardware.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {/* Feature 1 */}
            <div className="rounded-card border border-line bg-surface/70 p-5 backdrop-blur-sm transition-all hover:border-line-strong hover:bg-surface">
              <div className="flex size-9 items-center justify-center rounded-control bg-accent-wash text-accent font-mono text-[13px] font-bold">
                01
              </div>
              <h3 className="mt-3 font-display text-[18px] text-ink">
                Guest Mobile Experience
              </h3>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
                Guests scan a table QR code and instantly browse dietary badges, customize orders, and settle tabs without downloading any native app.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="rounded-card border border-line bg-surface/70 p-5 backdrop-blur-sm transition-all hover:border-line-strong hover:bg-surface">
              <div className="flex size-9 items-center justify-center rounded-control bg-accent-wash text-accent font-mono text-[13px] font-bold">
                02
              </div>
              <h3 className="mt-3 font-display text-[18px] text-ink">
                Spatial Floor Command
              </h3>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
                Servers and floor managers monitor live table occupancy, guest seating requests, server call bells, and split bill authorizations.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="rounded-card border border-line bg-surface/70 p-5 backdrop-blur-sm transition-all hover:border-line-strong hover:bg-surface">
              <div className="flex size-9 items-center justify-center rounded-control bg-accent-wash text-accent font-mono text-[13px] font-bold">
                03
              </div>
              <h3 className="mt-3 font-display text-[18px] text-ink">
                Instant Kitchen Pass (KDS)
              </h3>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
                Chefs receive tickets with sub-second latency, sorted by preparation time and course, with real-time 86 inventory toggling.
              </p>
            </div>
          </div>
        </section>

        {/* Bottom Call to Action */}
        <section className="mx-auto mt-16 max-w-4xl rounded-card border border-accent/25 bg-gradient-to-br from-accent/10 via-surface to-surface p-8 text-center sm:p-12">
          <h2 className="font-display text-[28px] sm:text-[38px] text-ink">
            Ready to deploy in your restaurant?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-[14.5px] leading-relaxed text-ink-soft sm:text-[16px]">
            Set up your restaurant in under 10 minutes. Upload your menu from Excel, connect your tables, and go live with zero upfront hardware cost.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href={`mailto:hello@${PRIMARY_DOMAIN}?subject=Request%20a%20Pilot`}
              className="w-full sm:w-auto rounded-control bg-accent px-6 py-3 text-[14px] font-semibold text-white shadow-raise transition-all hover:bg-accent-hover"
            >
              Request a Pilot
            </a>
            <Link
              to="/#pricing"
              className="w-full sm:w-auto rounded-control border border-line-strong bg-surface px-6 py-3 text-[14px] font-semibold text-ink transition-all hover:bg-raised"
            >
              View Simple £30/mo Pricing
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-line bg-canvas py-8 text-center text-[12px] text-ink-faint">
        <p>&copy; {new Date().getFullYear()} Happy Table Operating System. All rights reserved.</p>
      </footer>
    </div>
  )
}
