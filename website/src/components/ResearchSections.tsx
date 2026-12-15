import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  Cpu,
  FileText,
  Globe,
  Mail,
  Send,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import {
  BOM_ITEMS,
  COMPARISON_ROWS,
  COMPETITOR_PRICING,
  PROJECT_META,
} from '../data/projectData';
import { ComponentIcon } from './ComponentIcon';
import { SensoryLogo } from './SensoryLogo';
import {
  CONTACT_EMAIL,
  INQUIRY_TOPICS,
  INPUT_LIMITS,
  buildSafeInquiryDraft,
  openSafeHttpsUrl,
} from '../utils/security';

interface ResearchSectionsProps {
  onInspectComponent: (componentId: string) => void;
  onOpenResearch: () => void;
}

export const ResearchSections: React.FC<ResearchSectionsProps> = ({
  onInspectComponent,
  onOpenResearch,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [topic, setTopic] = useState<string>(INQUIRY_TOPICS[0]);
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [inquiryError, setInquiryError] = useState<string | null>(null);
  const [inquiryDraft, setInquiryDraft] = useState<{
    mailtoUrl: string;
    gmailUrl: string;
    plainText: string;
  } | null>(null);
  const [copiedDraft, setCopiedDraft] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const blocks = Array.from(root.querySelectorAll('.reveal-block'));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: '0px 0px 80px 0px' }
    );
    blocks.forEach((b) => io.observe(b));
    return () => io.disconnect();
  }, []);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = `mailto:${CONTACT_EMAIL}`;
    }
  };

  const handleInquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = buildSafeInquiryDraft({
      name: senderName,
      email: senderEmail,
      topic,
      message,
      honeypot,
    });
    if (!res.ok) {
      if (!res.silentBotDrop) {
        setInquiryError(res.error);
      }
      return;
    }
    setInquiryError(null);
    setInquiryDraft({
      mailtoUrl: res.mailtoUrl,
      gmailUrl: res.gmailUrl,
      plainText: res.plainText,
    });
    setCopiedDraft(false);
    window.location.href = res.mailtoUrl;
  };

  const handleCopyDraft = async () => {
    if (!inquiryDraft) return;
    try {
      await navigator.clipboard.writeText(inquiryDraft.plainText);
      setCopiedDraft(true);
      setTimeout(() => setCopiedDraft(false), 2200);
    } catch {
      openSafeHttpsUrl(inquiryDraft.gmailUrl);
    }
  };

  return (
    <div ref={rootRef} className="relative z-20 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      {/* SECTION 1: Minimal Product Capabilities */}
      <section id="capabilities" className="scroll-mt-14 mx-auto max-w-6xl px-4 py-12 sm:px-8 sm:py-16">
        <div className="reveal-block flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[var(--brand-blue-text)]">
              Core Product Capabilities
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold text-[var(--text-main)] sm:text-4xl">
              Designed for Everyday Independence
            </h2>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-full bg-[var(--bg-accent-soft)] px-3 py-1 text-[var(--brand-blue-text)]">
              100% Offline Core
            </span>
            <span className="rounded-full bg-[var(--bg-green-soft)] px-3 py-1 text-[var(--text-green)]">
              2–3 hr Portable Battery
            </span>
          </div>
        </div>

        <div className="reveal-block mt-9 grid gap-5 md:grid-cols-3">
          <div className="flex flex-col justify-between rounded-3xl border border-[var(--border-card)] bg-[var(--bg-surface-alt)] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-[var(--border-accent)] hover:shadow-md">
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--bg-accent-soft)] text-[var(--brand-blue-text)]">
                <FileText className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-xl font-bold text-[var(--text-main)]">
                Instant Text Reading
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                Reads medicine strips, signboards, menus, and labels aloud via Tesseract OCR with
                smart low-light cleanup.
              </p>
            </div>
            <div className="mt-5">
              <button
                type="button"
                onClick={() => onInspectComponent('camera')}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-accent)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-[11px] font-semibold text-[var(--brand-blue-text)] transition hover:bg-[var(--brand-blue)] hover:text-white"
              >
                View Camera in 3D <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-[var(--border-card)] bg-[var(--bg-surface-alt)] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-[var(--border-accent)] hover:shadow-md">
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--bg-green-soft)] text-[var(--text-green)]">
                <Cpu className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-xl font-bold text-[var(--text-main)]">
                Spatial Object Cues
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                Runs lightweight object detection on-device and filters low-confidence results so it
                never guesses—speaking short phrases like &ldquo;chair on the left&rdquo;.
              </p>
            </div>
            <div className="mt-5">
              <button
                type="button"
                onClick={() => onInspectComponent('pi')}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-accent)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-[11px] font-semibold text-[var(--brand-blue-text)] transition hover:bg-[var(--brand-blue)] hover:text-white"
              >
                View Pi Zero in 3D <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-[var(--border-card)] bg-[var(--bg-surface-alt)] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-[var(--border-accent)] hover:shadow-md">
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--bg-info-soft)] text-[var(--brand-blue-text)]">
                <Globe className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-xl font-bold text-[var(--text-main)]">
                Multilingual &amp; Silent Control
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                Translates offline across 5 languages with Argos Translate, controlled via Vosk
                voice commands or a discreet temple touch pad.
              </p>
            </div>
            <div className="mt-5">
              <button
                type="button"
                onClick={() => onInspectComponent('touch_mic')}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-accent)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-[11px] font-semibold text-[var(--brand-blue-text)] transition hover:bg-[var(--brand-blue)] hover:text-white"
              >
                View Touch &amp; Mic in 3D <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>

        <div className="reveal-block mt-6 grid gap-4 md:grid-cols-2">
          <div className="flex items-center gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-5 transition-all duration-300 hover:border-[var(--border-accent)] hover:shadow-xs">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-accent-soft)] text-[var(--brand-blue-text)]">
              <Volume2 className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-base font-bold text-[var(--text-main)]">
                Short, Ambient-Safe Audio
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Wireless earbuds deliver concise cues at a calm cadence so traffic and voices remain
                clearly audible.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-5 transition-all duration-300 hover:border-[var(--border-accent)] hover:shadow-xs">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-green-soft)] text-[var(--text-green)]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-base font-bold text-[var(--text-main)]">
                Built for Privacy & Cane Support
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Routine images stay on the glasses without cloud uploads, supplementing a white cane
                with semantic sight.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: Minimal Pricing & Affordability Visualization */}
      <section id="pricing" className="scroll-mt-14 border-t border-[var(--border-subtle)] bg-[var(--bg-page)] py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="reveal-block flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[var(--text-green)]">
                Accessible Prototype Cost
              </span>
              <h2 className="mt-2 font-display text-3xl font-bold text-[var(--text-main)] sm:text-4xl">
                Built for ₹8,500 — 42× More Affordable
              </h2>
            </div>
            <span className="rounded-full bg-[var(--bg-green-soft)] px-4 py-1.5 font-mono text-xs font-bold text-[var(--text-green)]">
              97.6% Lower Cost vs Commercial Alternatives
            </span>
          </div>

          <div className="reveal-block mt-8 grid gap-6 lg:grid-cols-12">
            <div className="rounded-3xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-6 shadow-xs transition-all duration-300 hover:border-[var(--border-accent)] hover:shadow-sm lg:col-span-7">
              <div className="flex items-center justify-between">
                <span className="font-display text-lg font-bold text-[var(--text-main)]">
                  Hardware Bill of Materials
                </span>
                <span className="font-mono text-lg font-extrabold text-[var(--brand-blue-text)]">
                  ₹8,500
                </span>
              </div>

              <div className="mt-4 flex h-4 w-full overflow-hidden rounded-full bg-[var(--bg-pill)]">
                {BOM_ITEMS.map((item) => {
                  const pct = (item.cost / PROJECT_META.totalCostRs) * 100;
                  return (
                    <div
                      key={item.component}
                      style={{ width: `${Math.max(1.5, pct)}%`, backgroundColor: item.color }}
                      title={`${item.component}: ₹${item.cost.toLocaleString('en-IN')}`}
                    />
                  );
                })}
              </div>

              <div className="mt-5 divide-y divide-[var(--border-subtle)]">
                {BOM_ITEMS.map((item) => {
                  const pct = ((item.cost / PROJECT_META.totalCostRs) * 100).toFixed(0);
                  return (
                    <div
                      key={item.component}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 -mx-2 py-2.5 text-xs transition-colors hover:bg-[var(--bg-surface-alt)]"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="text-[var(--brand-blue-text)]">
                          <ComponentIcon id={item.id} className="h-3.5 w-3.5" />
                        </span>
                        <span className="font-semibold text-[var(--text-main)]">
                          {item.component}
                        </span>
                        <span className="hidden text-[var(--text-subtle)] sm:inline">
                          · {item.role}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold text-[var(--text-green)]">
                          ₹{item.cost.toLocaleString('en-IN')}
                        </span>
                        <span className="w-8 text-right font-mono text-[11px] text-[var(--text-subtle)]">
                          {pct}%
                        </span>
                        <button
                          type="button"
                          onClick={() => onInspectComponent(item.id)}
                          className="inline-flex items-center gap-0.5 rounded-full border border-[var(--border-accent)] bg-[var(--bg-info-soft)] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--brand-blue-text)] transition hover:bg-[var(--brand-blue)] hover:text-white"
                        >
                          3D <ArrowUpRight className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-6 lg:col-span-5">
              <div className="rounded-3xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-6 shadow-xs transition-all duration-300 hover:border-[var(--border-accent)] hover:shadow-sm">
                <h3 className="font-display text-lg font-bold text-[var(--text-main)]">
                  Price vs Commercial Wearables
                </h3>
                <div className="mt-4 space-y-4">
                  {COMPETITOR_PRICING.map((item) => {
                    const widthPct = Math.max(4, (item.priceRs / 365000) * 100);
                    return (
                      <div key={item.name}>
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-[var(--text-main)]">{item.name}</span>
                          <span className="font-mono font-bold text-[var(--text-main)]">
                            ₹{item.priceRs.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-pill)]">
                          <div
                            className="h-full rounded-full transition-all duration-700 ease-out"
                            style={{ width: `${widthPct}%`, backgroundColor: item.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-3xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-6 shadow-xs transition-all duration-300 hover:border-[var(--border-accent)] hover:shadow-sm">
                <h3 className="font-display text-lg font-bold text-[var(--text-main)]">
                  Quick Comparison
                </h3>
                <div className="mt-3 overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                  <table className="w-full text-left text-[11px]">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] font-mono uppercase text-[var(--text-subtle)]">
                      <tr>
                        <th className="px-3 py-2">Feature</th>
                        <th className="px-2 py-2">Cane</th>
                        <th className="px-3 py-2 text-[var(--brand-blue-text)]">Sensory Steps</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {COMPARISON_ROWS.slice(0, 5).map((row) => (
                        <tr key={row.feature}>
                          <td className="px-3 py-2 font-medium text-[var(--text-main)]">
                            {row.feature}
                          </td>
                          <td className="px-2 py-2 text-[var(--text-subtle)]">{row.cane}</td>
                          <td className="px-3 py-2 font-semibold text-[var(--brand-blue-text)]">
                            {row.sensory}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: Contact & Prototype Inquiry */}
      <section id="contact" className="scroll-mt-14 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="reveal-block grid gap-6 rounded-3xl border border-[var(--border-card)] bg-[var(--bg-surface-alt)] p-4 sm:gap-8 sm:p-10 lg:grid-cols-12">
            <div className="flex flex-col justify-between space-y-5 lg:col-span-5">
              <div>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-widest text-[var(--brand-blue-text)]">
                  <Mail className="h-3.5 w-3.5" />
                  Get in Touch
                </span>
                <h2 className="mt-2 font-display text-2xl font-bold text-[var(--text-main)] sm:text-3xl">
                  Partner or Request a Prototype Demo
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-muted)]">
                  Reach out for assistive tech pilots, NGO partnerships, hardware customization, or
                  prototype demonstrations.
                </p>
              </div>

              <div className="space-y-3 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-4 sm:p-5">
                <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-subtle)]">
                  Official Contact Email
                </div>
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="block break-all font-display text-base font-bold text-[var(--brand-blue-text)] hover:underline sm:text-lg"
                >
                  {CONTACT_EMAIL}
                </a>
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-blue)] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[var(--brand-blue-hover)]"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Email App
                  </a>
                  <a
                    href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(CONTACT_EMAIL)}&su=${encodeURIComponent('[Sensory Steps] Inquiry')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface-alt)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-main)] transition hover:border-[var(--brand-blue)] hover:text-[var(--brand-blue-text)]"
                  >
                    Gmail Web
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface-alt)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-main)] transition hover:border-[var(--brand-blue)]"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[var(--text-green)]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Static-hosting compatible Inquiry Form with sanitization, rate limit, and Gmail fallbacks */}
            <form
              onSubmit={handleInquirySubmit}
              className="space-y-4 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-4 sm:p-6 lg:col-span-7"
            >
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="contact-org-url">Organization Website</label>
                <input
                  id="contact-org-url"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-4">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="block font-mono text-[11px] font-semibold uppercase text-[var(--text-subtle)]"
                  >
                    Your Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    minLength={INPUT_LIMITS.nameMin}
                    maxLength={INPUT_LIMITS.nameMax}
                    value={senderName}
                    onChange={(e) => {
                      setSenderName(e.target.value);
                      if (inquiryError) setInquiryError(null);
                    }}
                    placeholder="e.g. Priya Sharma"
                    className="mt-1.5 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-alt)] px-3.5 py-2.5 text-sm text-[var(--text-main)] outline-none transition focus:border-[var(--brand-blue)] focus:ring-2 focus:ring-[#0866FF]/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor="contact-email"
                    className="block font-mono text-[11px] font-semibold uppercase text-[var(--text-subtle)]"
                  >
                    Your Email
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    maxLength={INPUT_LIMITS.emailMax}
                    value={senderEmail}
                    onChange={(e) => {
                      setSenderEmail(e.target.value);
                      if (inquiryError) setInquiryError(null);
                    }}
                    placeholder="you@organization.org"
                    className="mt-1.5 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-alt)] px-3.5 py-2.5 text-sm text-[var(--text-main)] outline-none transition focus:border-[var(--brand-blue)] focus:ring-2 focus:ring-[#0866FF]/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="contact-topic"
                  className="block font-mono text-[11px] font-semibold uppercase text-[var(--text-subtle)]"
                >
                  Inquiry Type
                </label>
                <select
                  id="contact-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-alt)] px-3.5 py-2.5 text-sm text-[var(--text-main)] outline-none transition focus:border-[var(--brand-blue)]"
                >
                  {INQUIRY_TOPICS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="contact-msg"
                    className="block font-mono text-[11px] font-semibold uppercase text-[var(--text-subtle)]"
                  >
                    Message
                  </label>
                  <span className="font-mono text-[10px] text-[var(--text-subtle)]">
                    {message.length}/{INPUT_LIMITS.messageMax}
                  </span>
                </div>
                <textarea
                  id="contact-msg"
                  rows={3}
                  required
                  minLength={INPUT_LIMITS.messageMin}
                  maxLength={INPUT_LIMITS.messageMax}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (inquiryError) setInquiryError(null);
                  }}
                  placeholder="Tell us about your demo request or collaboration idea..."
                  className="mt-1.5 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-alt)] px-3.5 py-2.5 text-sm text-[var(--text-main)] outline-none transition focus:border-[var(--brand-blue)]"
                />
              </div>

              {inquiryError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-400/50 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-500"
                >
                  {inquiryError}
                </div>
              )}

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--brand-blue)] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--brand-blue-hover)] sm:w-auto"
              >
                <Send className="h-4 w-4" />
                Send Message
              </button>

              {inquiryDraft && (
                <div className="space-y-2 rounded-xl border border-[var(--border-accent)] bg-[var(--bg-accent-soft)] p-3 text-xs text-[var(--text-main)]">
                  <div className="font-semibold text-[var(--brand-blue-text)]">
                    Message prepared for {CONTACT_EMAIL}. If your mail app did not open:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={inquiryDraft.gmailUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-blue)] px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-[var(--brand-blue-hover)]"
                    >
                      Open Gmail Web
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyDraft}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface)] px-3 py-1 text-[11px] font-semibold text-[var(--text-main)] transition hover:border-[var(--brand-blue)]"
                    >
                      {copiedDraft ? (
                        <>
                          <Check className="h-3 w-3 text-[var(--text-green)]" />
                          Draft Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy Message
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      </section>

      {/* Clean Hosting-Ready Footer */}
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-page)] py-8 text-xs text-[var(--text-subtle)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex items-center gap-3">
            <SensoryLogo className="h-8 w-8 shrink-0" />
            <div>
              <div className="font-semibold text-[var(--text-main)]">
                Sensory Steps — Wearable Assistive AI
              </div>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="font-mono text-[11px] text-[var(--brand-blue-text)] hover:underline"
              >
                {CONTACT_EMAIL}
              </a>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenResearch}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface)] px-4 py-1.5 font-semibold text-[var(--text-main)] transition hover:border-[var(--brand-blue)] hover:text-[var(--brand-blue-text)]"
            >
              <BookOpen className="h-3.5 w-3.5 text-[var(--brand-blue-text)]" />
              Research, Patent & Team
            </button>
            <button
              type="button"
              onClick={() => onInspectComponent('frame')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-blue)] px-4 py-1.5 font-semibold text-white shadow-xs transition hover:bg-[var(--brand-blue-hover)]"
            >
              View 3D Smart Glasses ↑
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
