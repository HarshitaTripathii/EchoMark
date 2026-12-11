import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRightIcon,
  BookmarkIcon,
  ChevronDownIcon,
  EchoMark,
  LayersIcon,
  LockIcon,
  MailIcon,
} from "./Logo";

const RELEASES_URL =
  "https://github.com/HarshitaTripathii/EchoMark/releases/latest";
const CONTACT = "hello@harshita.xyz";

function useReveal() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.querySelectorAll(".reveal").forEach((node) => {
        node.classList.add("is-visible");
      });
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.08 },
    );
    document.querySelectorAll(".reveal").forEach((node) => {
      observer.observe(node);
    });
    return () => observer.disconnect();
  }, []);
}

function Droplets() {
  const drops = useMemo(
    () =>
      Array.from({ length: 18 }, (_, index) => {
        const size = 6 + ((index * 7) % 26);
        const x = (index * 37 + 9) % 96;
        const y = (index * 23 + 6) % 78;
        return {
          id: index,
          style: {
            "--x": `${x}%`,
            "--y": `${y}%`,
            "--s": `${size}px`,
            "--dur": `${13 + (index % 7) * 3}s`,
            "--delay": `${-(index % 9) * 1.7}s`,
            "--dx": `${(index % 2 === 0 ? 1 : -1) * (8 + (index % 5) * 4)}px`,
            "--dy": `${-12 - (index % 6) * 5}px`,
          } as React.CSSProperties,
        };
      }),
    [],
  );

  return (
    <div className="droplets" aria-hidden="true">
      {drops.map((drop) => (
        <span className="droplet" key={drop.id} style={drop.style} />
      ))}
    </div>
  );
}

function SiteBackground() {
  return (
    <>
      <div className="site-bg" aria-hidden="true">
        <div className="pond" />
        <div className="ripple ripple-a" />
        <div className="ripple ripple-b" />
        <div className="ripple ripple-c" />
        <svg
          className="caustic"
          viewBox="0 0 1440 420"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M-40 210C180 80 350 330 574 204S940 60 1128 196s250 118 380 38" />
          <path d="M-20 286C210 154 398 392 610 276s390-130 574 10 214 90 330 18" />
          <path d="M-30 360C196 238 394 452 620 344s368-112 552 20 200 74 320 8" />
        </svg>
      </div>
      <Droplets />
    </>
  );
}

function Header() {
  return (
    <header className="site-header">
      <div className="nav">
        <a className="brand" href="/" aria-label="EchoMark home">
          <span className="brand-mark">
            <EchoMark />
          </span>
          <span>EchoMark</span>
        </a>
        <nav className="nav-links" aria-label="Main">
          <a href="#how">How it works</a>
          <a href="#email">Email</a>
          <a href="#privacy">Privacy</a>
          <a href="#faq">FAQ</a>
        </nav>
        <a className="btn btn-small" href="#install">
          Get EchoMark
        </a>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <span className="brand-mark">
            <EchoMark />
          </span>
          <div>
            <p className="footer-name">EchoMark</p>
            <p className="footer-line">Your X bookmarks, back.</p>
          </div>
        </div>
        <div className="footer-links">
          <a href="/privacy">Privacy</a>
          <a href="/unsubscribe">Email preferences</a>
          <a href={RELEASES_URL} target="_blank" rel="noreferrer">
            Releases
          </a>
        </div>
        <p className="footer-love">Made with love by Harshita.</p>
        <p className="footer-copy">© 2026 EchoMark</p>
      </div>
    </footer>
  );
}

function HeroVisual() {
  return (
    <div className="hero-visual reveal" aria-hidden="true">
      <div className="stage-glow" />
      <div className="x-window">
        <div className="x-bar">
          <span className="x-dot" />
          <span className="x-title">Home</span>
          <span className="x-spacer" />
          <span className="x-pill">For you</span>
        </div>
        <div className="x-feed">
          {[0, 1, 2].map((post) => (
            <div className="x-post" key={post}>
              <span className="x-avatar" />
              <div className="x-lines">
                <span className="x-line w-30" />
                <span className="x-line w-88" />
                <span className="x-line w-64" />
                <span className="x-line w-44" />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="float-toast">
        <div className="float-toast-top">
          <span className="float-mark">
            <EchoMark />
          </span>
          <span className="float-title">Saved post: Sports</span>
          <span className="float-x">×</span>
        </div>
        <span className="float-action">View post</span>
      </div>

      <div className="float-inbox">
        <EchoMark />
        <span>Inbox</span>
        <span className="float-badge">3</span>
      </div>

      <span className="float-chip chip-sports">Sports</span>
      <span className="float-chip chip-movies">Movies &amp; TV</span>
      <span className="float-chip chip-food">Food &amp; Cooking</span>

      <div className="stage-reflection" />
    </div>
  );
}

function Hero() {
  return (
    <main>
      <section className="hero">
        <div className="hero-pool" aria-hidden="true">
          <span className="pool-ring ring-1" />
          <span className="pool-ring ring-2" />
          <span className="pool-ring ring-3" />
        </div>
        <div className="hero-copy">
          <div className="hero-meta">
            <span className="meta-dot" />
            Local-first. Optional email.
          </div>
          <h1>
            Your X bookmarks,
            <br />
            <span className="hero-accent">sent back to you.</span>
          </h1>
          <p className="hero-sub">
            EchoMark groups the posts you bookmark on X and brings them back —
            quietly on X, and in one email every three days.
          </p>
          <div className="hero-actions">
            <a className="btn btn-primary" href="#install">
              Get EchoMark
              <ArrowUpRightIcon />
            </a>
            <a className="btn btn-quiet" href="#how">
              See how it works
            </a>
          </div>
          <p className="hero-note">
            Free. No account needed for the extension. Email is your choice.
          </p>
        </div>
        <HeroVisual />
      </section>

      <div className="topic-rail" aria-label="Example topics">
        <span>Sports</span>
        <span>Movies &amp; TV</span>
        <span>Relationships</span>
        <span>Food &amp; Cooking</span>
        <span>Money &amp; Finance</span>
        <span>Health &amp; Fitness</span>
        <span>Tech &amp; Programming</span>
        <span>Pets &amp; Animals</span>
      </div>

      <section className="section" id="how">
        <div className="section-head reveal">
          <h2>Bookmark on X. Let it come back.</h2>
          <p>
            No new folder to maintain. No second reading app. EchoMark works
            with the bookmarks you already have.
          </p>
        </div>
        <div className="steps">
          <article className="glass-card step reveal">
            <span className="step-icon">
              <BookmarkIcon />
            </span>
            <h3>You bookmark on X.</h3>
            <p>
              Keep saving posts the way you already do. Nothing changes on X.
            </p>
          </article>
          <article className="glass-card step reveal">
            <span className="step-icon">
              <LayersIcon />
            </span>
            <h3>EchoMark groups them.</h3>
            <p>
              It finds the topics inside your bookmarks — Sports, Movies &amp;
              TV, Relationships, Food &amp; Cooking, and more — locally in your
              browser.
            </p>
          </article>
          <article className="glass-card step reveal">
            <span className="step-icon">
              <MailIcon />
            </span>
            <h3>They come back.</h3>
            <p>
              Matching posts show up while you scroll. If you turn on email, one
              quiet letter arrives every three days.
            </p>
          </article>
        </div>
        <p className="name-note reveal">
          The name is simple: a bookmark should come back to you, not disappear
          into a folder.
        </p>
      </section>

      <section className="section email-section" id="email">
        <div className="email-copy reveal">
          <h2>One email, only when there is something new.</h2>
          <p>
            Every three days, EchoMark can send one quiet email with a single
            topic and a few posts you bookmarked. If you saved nothing new,
            nothing is sent.
          </p>
          <ul className="plain-list">
            <li>One topic per email. No count, no streak, no daily ping.</li>
            <li>Only posts you have not already received.</li>
            <li>Pause for 30 days or turn it off from any email.</li>
          </ul>
          <p className="fine-print">
            Email is optional. Turn it on in Settings, add your address, and
            confirm it. No email is sent before that.
          </p>
        </div>
        <div className="mail-stage reveal" aria-hidden="true">
          <div className="mail-card">
            <div className="mail-top">
              <span className="mail-brand">
                <EchoMark />
                EchoMark
              </span>
              <span className="mail-time">now</span>
            </div>
            <p className="mail-subject">X posts worth another look</p>
            <p className="mail-intro">
              You bookmarked these posts on X. Maybe one is worth another look.
            </p>
            <span className="mail-topic">Sports</span>
            {[0, 1, 2].map((post) => (
              <div className="mail-post" key={post}>
                <div>
                  <span className={`mail-avatar a-${post}`} />
                  <span className="mail-author">@author</span>
                  <p className="mail-text">
                    A saved post worth opening again.
                  </p>
                </div>
                <span className="mail-open">Open on X</span>
              </div>
            ))}
            <p className="mail-footer">
              You turned on X bookmarks by email. Pause 30 days · Turn off.
            </p>
          </div>
          <div className="mail-reflection" />
        </div>
      </section>

      <section className="section" id="privacy">
        <div className="glass-card privacy-card reveal">
          <div className="privacy-head">
            <span className="step-icon">
              <LockIcon />
            </span>
            <div>
              <h2>Your library stays in your browser.</h2>
              <p>
                EchoMark is local-first. Your bookmarks, topics, and embeddings
                are stored on your device. No analytics. No tracking pixels. No
                remote fonts.
              </p>
            </div>
          </div>
          <div className="privacy-grid">
            <div>
              <h3>No account</h3>
              <p>The extension works without signing in.</p>
            </div>
            <div>
              <h3>Email is optional</h3>
              <p>
                If you turn it on, we store your address, one topic, a one-line
                post text, and the post link. Nothing else.
              </p>
            </div>
            <div>
              <h3>Delete anytime</h3>
              <p>
                Clear the library in the popup, or turn email off from any
                letter.
              </p>
            </div>
          </div>
          <a className="text-link" href="/privacy">
            Read the privacy page
            <ArrowUpRightIcon />
          </a>
        </div>
      </section>

      <section className="section" id="faq">
        <div className="section-head reveal">
          <h2>Questions, answered plainly.</h2>
        </div>
        <div className="faq-list">
          <Faq q="Does EchoMark read my DMs?">
            No. It only reads posts that are publicly visible on X and the
            bookmarks X already loads for you. It never touches your DMs.
          </Faq>
          <Faq q="Where are my bookmarks stored?">
            In your browser, in a local database. If you turn on email, a small
            summary leaves the browser so the email can be sent.
          </Faq>
          <Faq q="How often will I get an email?">
            At most one every three days, and only when you have saved something
            new since the last one. If nothing is new, nothing is sent.
          </Faq>
          <Faq q="Can I pause or stop the email?">
            Yes. Every email has a “Pause 30 days” link and a “Turn off” link.
            You can also turn the email option off in Settings.
          </Faq>
          <Faq q="Is it free?">
            Yes. The extension is free. The email is free at the project’s
            current scale, with no paid plan required.
          </Faq>
          <Faq q="When is it on the Chrome Web Store?">
            The store listing is coming. Until then, the developer build is the
            only install path. It is published from the GitHub release.
          </Faq>
        </div>
      </section>

      <section className="section install-section" id="install">
        <div className="glass-card install-card reveal">
          <div className="install-copy">
            <h2>Install EchoMark.</h2>
            <p>
              The Chrome Web Store listing is coming. Until it is live, use the
              developer build from the GitHub release.
            </p>
            <div className="install-actions">
              <a
                className="btn btn-primary"
                href={RELEASES_URL}
                target="_blank"
                rel="noreferrer"
              >
                Developer build
                <ArrowUpRightIcon />
              </a>
              <span className="btn btn-disabled" aria-disabled="true">
                Chrome Web Store — coming soon
              </span>
            </div>
            <p className="fine-print">
              Only install from the GitHub release or the Chrome Web Store. A
              ZIP from anywhere else is not trustworthy.
            </p>
          </div>
          <ol className="install-steps">
            <li>Download the latest release.</li>
            <li>Unzip it.</li>
            <li>Open chrome://extensions and turn on Developer mode.</li>
            <li>Choose Load unpacked and select the unzipped folder.</li>
          </ol>
        </div>
      </section>
    </main>
  );
}

function Faq({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <details className="faq-item reveal">
      <summary>
        <span>{q}</span>
        <ChevronDownIcon />
      </summary>
      <p>{children}</p>
    </details>
  );
}

function Landing() {
  useReveal();
  return (
    <>
      <SiteBackground />
      <Header />
      <Hero />
      <Footer />
    </>
  );
}

function PrivacyPage() {
  useReveal();
  return (
    <>
      <SiteBackground />
      <Header />
      <main className="legal-page">
        <a className="back-link" href="/">
          ← Back to EchoMark
        </a>
        <h1>Privacy</h1>
        <p className="legal-lede">
          EchoMark is built to keep your library on your device. This page
          explains what stays local and what leaves the browser if you turn on
          email.
        </p>
        <section className="legal-card">
          <h2>What stays on your device</h2>
          <p>
            Your saved posts, topics, embeddings, settings, and the local
            database stay in your browser. EchoMark does not send your library
            to a server.
          </p>
        </section>
        <section className="legal-card">
          <h2>What leaves the browser</h2>
          <p>
            Only if you turn on “X bookmarks by email”: your email address, the
            selected topic name, the author, a one-line post text, the post URL,
            and the time it was saved. This is the minimum needed to send one
            email. No password, no DMs, and no full library are sent.
          </p>
        </section>
        <section className="legal-card">
          <h2>No analytics or tracking</h2>
          <p>
            EchoMark does not use analytics, advertising pixels, remote fonts, or
            tracking links. Emails do not contain tracking pixels.
          </p>
        </section>
        <section className="legal-card">
          <h2>Delete your data</h2>
          <p>
            Use “Clear library” in the popup to delete your local library. Use
            “Turn off” in any email to delete your email record and pending
            posts.
          </p>
        </section>
        <section className="legal-card">
          <h2>Contact</h2>
          <p>
            Questions about privacy: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>
          </p>
          <p className="fine-print">Last updated: December 2026.</p>
        </section>
      </main>
      <Footer />
    </>
  );
}

function UnsubscribePage() {
  useReveal();
  const token = new URLSearchParams(window.location.search).get("token");
  return (
    <>
      <SiteBackground />
      <Header />
      <main className="legal-page narrow">
        <a className="back-link" href="/">
          ← Back to EchoMark
        </a>
        <h1>Email preferences</h1>
        {token ? (
          <>
            <p className="legal-lede">
              You can pause X bookmarks by email for 30 days, or turn it off
              completely.
            </p>
            <div className="preference-actions">
              <a
                className="btn btn-primary"
                href={`/api/email/pause?token=${encodeURIComponent(token)}`}
              >
                Pause 30 days
              </a>
              <a
                className="btn btn-quiet"
                href={`/api/email/off?token=${encodeURIComponent(token)}`}
              >
                Turn off
              </a>
            </div>
          </>
        ) : (
          <>
            <p className="legal-lede">
              Open the “Pause 30 days” or “Turn off” link from your latest
              EchoMark email.
            </p>
            <p className="fine-print">
              If you do not have the email, write to{" "}
              <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
            </p>
          </>
        )}
      </main>
      <Footer />
    </>
  );
}

export function App() {
  const path = window.location.pathname.replace(/\/+$/, "");
  if (path.endsWith("/privacy")) return <PrivacyPage />;
  if (path.endsWith("/unsubscribe")) return <UnsubscribePage />;
  return <Landing />;
}
