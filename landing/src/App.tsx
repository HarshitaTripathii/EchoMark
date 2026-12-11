import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRightIcon,
  BookmarkIcon,
  ChevronDownIcon,
  EchoMark,
  LayersIcon,
  LikeIcon,
  LockIcon,
  MailIcon,
  ReplyIcon,
  RepostIcon,
  ViewsIcon,
} from "./Logo";

const RELEASES_URL =
  "https://github.com/HarshitaTripathii/EchoMark/releases/latest";
const CONTACT = "hello@harshita.xyz";

const X_POSTS = [
  {
    name: "Matchday Notes",
    handle: "@matchdaynotes",
    time: "2h",
    initials: "MN",
    text: "The 70th-minute substitution changed the game. Fresh legs in the half-space, and suddenly the midfield had a passing lane.",
  },
  {
    name: "Coach Maya",
    handle: "@coachmaya",
    time: "5h",
    initials: "CM",
    text: "The best teams do not chase the highlight. They rehearse the boring five-yard patterns until they are automatic.",
  },
  {
    name: "Hoops Notes",
    handle: "@hoopsnotes",
    time: "8h",
    initials: "HN",
    text: "A simple rule: if the help defender has to travel more than two steps, the closeout is already late.",
  },
];

const MAIL_POSTS = [
  {
    name: "Matchday Notes",
    handle: "@matchdaynotes",
    initials: "MN",
    text: "The 70th-minute substitution changed the game. Fresh legs in the half-space, and suddenly the midfield had a passing lane.",
  },
  {
    name: "Coach Maya",
    handle: "@coachmaya",
    initials: "CM",
    text: "The best teams do not chase the highlight. They rehearse the boring five-yard patterns until they are automatic.",
  },
  {
    name: "Hoops Notes",
    handle: "@hoopsnotes",
    initials: "HN",
    text: "A simple rule: if the help defender has to travel more than two steps, the closeout is already late.",
  },
];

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

function FloatingMarks() {
  const marks = useMemo(
    () =>
      Array.from({ length: 16 }, (_, index) => {
        const size = 14 + ((index * 9) % 28);
        const x = (index * 41 + 7) % 94;
        const y = (index * 29 + 11) % 76;
        return {
          id: index,
          style: {
            "--x": `${x}%`,
            "--y": `${y}%`,
            "--s": `${size}px`,
            "--dur": `${16 + (index % 7) * 4}s`,
            "--delay": `${-(index % 8) * 2.1}s`,
            "--dx": `${(index % 2 === 0 ? 1 : -1) * (10 + (index % 5) * 5)}px`,
            "--dy": `${-14 - (index % 6) * 7}px`,
            "--rot": `${(index % 2 === 0 ? -1 : 1) * (4 + (index % 4) * 3)}deg`,
            "--o": `${0.16 + (index % 4) * 0.045}`,
            "--wave-dur": `${5.5 + (index % 4) * 1.4}s`,
            "--wave-delay": `${-(index % 6) * 0.9}s`,
          } as React.CSSProperties,
        };
      }),
    [],
  );

  return (
    <div className="floating-marks" aria-hidden="true">
      {marks.map((mark) => (
        <span className="floating-mark" key={mark.id} style={mark.style}>
          <EchoMark />
          <span className="mark-wave" />
        </span>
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
      <FloatingMarks />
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
        <p className="footer-love">
          Made with <span className="heart">♥</span> by Harshita.
        </p>
        <div className="footer-links">
          <a href="/privacy">Privacy</a>
          <a href="/unsubscribe">Email preferences</a>
          <a href={RELEASES_URL} target="_blank" rel="noreferrer">
            Releases
          </a>
        </div>
        <p className="footer-copy">© 2026 EchoMark</p>
      </div>
    </footer>
  );
}

function HeroVisual() {
  return (
    <div className="hero-visual reveal" aria-hidden="true">
      <div className="stage-glow" />
      <div className="x-stage">
        <div className="x-window">
        <div className="x-bar">
          <span className="x-logo">X</span>
          <span className="x-title">Home</span>
          <span className="x-spacer" />
          <span className="x-compose">Post</span>
        </div>
        <div className="x-tabs">
          <span className="x-tab active">For you</span>
          <span className="x-tab">Following</span>
        </div>
        <div className="x-feed">
          {X_POSTS.map((post, index) => (
            <div className="x-post" key={post.handle}>
              <span className={`x-avatar a-${index}`}>{post.initials}</span>
              <div className="x-post-body">
                <div className="x-post-meta">
                  <strong>{post.name}</strong>
                  <span>
                    {post.handle} · {post.time}
                  </span>
                </div>
                <p className="x-text">{post.text}</p>
                <div className="x-actions">
                  <span>
                    <ReplyIcon />
                    24
                  </span>
                  <span>
                    <RepostIcon />
                    118
                  </span>
                  <span>
                    <LikeIcon />
                    2.4K
                  </span>
                  <span>
                    <ViewsIcon />
                    18K
                  </span>
                </div>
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
      </div>

      <div className="stage-reflection" />
    </div>
  );
}

function MiniPills() {
  return (
    <div className="mini-pills">
      <span>Sports</span>
      <span>Movies &amp; TV</span>
      <span>Food &amp; Cooking</span>
    </div>
  );
}

function MiniToast() {
  return (
    <div className="mini-toast">
      <span className="mini-toast-mark">
        <EchoMark />
      </span>
      <span>Saved post: Sports</span>
      <strong>View post</strong>
    </div>
  );
}

function MiniInbox() {
  return (
    <div className="mini-inbox">
      <div className="mini-inbox-head">
        <span>Inbox</span>
        <span>2</span>
      </div>
      <div className="mini-inbox-row">
        <span>Saved post: Sports</span>
        <i />
      </div>
      <div className="mini-inbox-row">
        <span>Saved post: Movies &amp; TV</span>
        <i />
      </div>
    </div>
  );
}

function MiniMail() {
  return (
    <div className="mini-mail">
      <div className="mini-mail-top">
        <EchoMark />
        <span>EchoMark</span>
      </div>
      <strong>X posts worth another look</strong>
      <i />
      <i className="short" />
    </div>
  );
}

function MiniLocal() {
  return (
    <div className="mini-local">
      <LockIcon />
      <span>Stored on this device</span>
    </div>
  );
}

function MiniOpen() {
  return (
    <div className="mini-open">
      <span>@matchdaynotes</span>
      <span>Open on X →</span>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  children,
  visual,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  visual: React.ReactNode;
}) {
  return (
    <article className="glass-card feature-card reveal">
      <span className="step-icon">{icon}</span>
      <h3>{title}</h3>
      <p>{children}</p>
      <div className="feature-visual">{visual}</div>
    </article>
  );
}

function FeatureGrid() {
  return (
    <section className="section feature-section" id="features">
      <div className="section-head center reveal">
        <h2>What it does</h2>
        <p>
          A small set of tools that work together, without asking you to change
          how you use X.
        </p>
      </div>
      <div className="feature-grid">
        <FeatureCard
          icon={<LayersIcon />}
          title="Groups your saves"
          visual={<MiniPills />}
        >
          Posts with the same meaning land in one topic, automatically.
        </FeatureCard>
        <FeatureCard
          icon={<BookmarkIcon />}
          title="Brings one back"
          visual={<MiniToast />}
        >
          A saved post appears while you are reading something related.
        </FeatureCard>
        <FeatureCard
          icon={<EchoMark />}
          title="Waits in the Inbox"
          visual={<MiniInbox />}
        >
          If you miss one, it stays for 24 hours, then gets out of the way.
        </FeatureCard>
        <FeatureCard
          icon={<MailIcon />}
          title="Sends a quiet email"
          visual={<MiniMail />}
        >
          One topic and a few posts, every three days, only when there is
          something new.
        </FeatureCard>
        <FeatureCard
          icon={<LockIcon />}
          title="Stays in your browser"
          visual={<MiniLocal />}
        >
          No account, no analytics, no tracking. Your library stays on your
          device.
        </FeatureCard>
        <FeatureCard
          icon={<ArrowUpRightIcon />}
          title="Opens on X"
          visual={<MiniOpen />}
        >
          Every saved post opens in the same tab, with back and forward intact.
        </FeatureCard>
      </div>
    </section>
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
          <h1>
            Your X bookmarks,
            <br />
            <span className="hero-accent">sent back to you.</span>
          </h1>
          <p className="hero-sub">
            EchoMark groups the posts you bookmark on X and shows them again
            while you scroll. If you turn on email, a few come back every three
            days.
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
            Free. No account needed. Email needs one confirmation.
          </p>
        </div>
        <HeroVisual />
      </section>

      <FeatureGrid />

      <section className="section" id="how">
        <div className="section-head center reveal">
          <h2>How it works</h2>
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
          </ul>
          <p className="fine-print">
            Email is on in Settings, but no email is sent until you add and
            confirm an address.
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
              You saved these posts on X. Here are a few worth another look.
            </p>
            <span className="mail-topic">Sports</span>
            {MAIL_POSTS.map((post, index) => (
              <div className="mail-post" key={post.handle}>
                <div className="mail-post-main">
                  <span className={`mail-avatar a-${index}`}>
                    {post.initials}
                  </span>
                  <div>
                    <span className="mail-author">
                      {post.name}{" "}
                      <span className="mail-handle">{post.handle}</span>
                    </span>
                    <p className="mail-text">{post.text}</p>
                  </div>
                </div>
                <span className="mail-open">Open on X</span>
              </div>
            ))}
            <p className="mail-footer">You saved these on X.</p>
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
              <h3>No account needed</h3>
              <p>The extension works without signing in.</p>
            </div>
            <div>
              <h3>Email needs confirmation</h3>
              <p>
                If you turn it on, we store your address, one topic, a one-line
                post text, and the post link. Confirm the address before
                anything is sent.
              </p>
            </div>
            <div>
              <h3>Clear anytime</h3>
              <p>Use Clear library in the popup whenever you want.</p>
            </div>
          </div>
          <a className="text-link" href="/privacy">
            Read the privacy page
            <ArrowUpRightIcon />
          </a>
        </div>
      </section>

      <section className="section" id="faq">
        <div className="section-head center reveal">
          <h2>Frequently asked questions</h2>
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
        <div className="final-cta reveal">
          <h2>Ready to bring your X saves back?</h2>
          <p>
            Install EchoMark and let the posts you bookmark come back to you.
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
            The Chrome Web Store listing is coming. Until it is live, use the
            developer build from the GitHub release.
          </p>
        </div>
        <div className="glass-card install-card reveal">
          <div className="install-copy">
            <h3>Install in four steps</h3>
            <p>Only install from the GitHub release or the Chrome Web Store.</p>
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
            Use “Clear library” in the popup to delete your local library. If
            you enabled email, write to the contact below to delete your email
            record.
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
              You can pause X bookmarks by email, or stop them completely.
            </p>
            <div className="preference-actions">
              <a
                className="btn btn-primary"
                href={`/api/email/pause?token=${encodeURIComponent(token)}`}
              >
                Pause emails
              </a>
              <a
                className="btn btn-quiet"
                href={`/api/email/off?token=${encodeURIComponent(token)}`}
              >
                Stop emails
              </a>
            </div>
          </>
        ) : (
          <>
            <p className="legal-lede">
              Open the pause or stop link from your latest EchoMark email.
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
