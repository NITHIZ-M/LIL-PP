import React, { useEffect, useState } from 'react';
import {
  Award,
  BookMarked,
  CheckCircle2,
  Code2,
  Compass,
  Cpu,
  Globe,
  Layers,
  Mic,
  ShieldCheck,
  Target,
  Users,
  X,
} from 'lucide-react';
import { PROJECT_META, SDG_GOALS, SYSTEM_LAYERS } from '../data/projectData';
import { SensoryLogo } from './SensoryLogo';

interface ResearchModalProps {
  open: boolean;
  onClose: () => void;
}

type DrawerTab = 'ip' | 'architecture' | 'impact' | 'team';

const TABS: { id: DrawerTab; label: string }[] = [
  { id: 'ip', label: 'IP & Survey' },
  { id: 'architecture', label: 'System & API' },
  { id: 'impact', label: 'SDGs & Roadmap' },
  { id: 'team', label: 'Team & Refs' },
];

export const ResearchModal: React.FC<ResearchModalProps> = ({ open, onClose }) => {
  const [tab, setTab] = useState<DrawerTab>('ip');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        aria-label="Research, IP and Technical Details"
        className="animate-drawer-in flex h-full w-full max-w-2xl flex-col border-l border-[var(--border-card)] bg-[var(--bg-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 border-b border-[var(--border-subtle)] px-6 py-4 sm:px-7">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <SensoryLogo className="h-9 w-9 shrink-0" />
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--brand-blue-text)]">
                  Sensory Steps · Documentation
                </div>
                <h2 className="font-display text-lg font-bold text-[var(--text-main)] sm:text-xl">
                  Research, IP & Technical Validation
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close side menu"
              className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-2 text-[var(--text-muted)] transition hover:bg-[var(--bg-accent-soft)] hover:text-[var(--brand-blue-text)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
            {TABS.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--brand-blue-text)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="no-scrollbar flex-1 overflow-y-auto px-6 py-6 sm:px-7">
          {tab === 'ip' && (
            <div className="animate-card-in space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-[var(--border-amber)] bg-[var(--bg-amber-soft)] p-5">
                  <div className="flex items-center gap-2 text-[var(--text-amber)]">
                    <ShieldCheck className="h-4 w-4" />
                    <span className="font-mono text-[11px] font-bold uppercase">
                      Indian Patent Published
                    </span>
                  </div>
                  <div className="mt-2 font-display text-xl font-bold text-[var(--text-main)]">
                    App No. {PROJECT_META.patent.appNo}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                    Filed {PROJECT_META.patent.filingDate} · Published {PROJECT_META.patent.pubDate} ·{' '}
                    {PROJECT_META.patent.claims} Claims ({PROJECT_META.patent.pages} Pages).
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--border-green)] bg-[var(--bg-green-soft)] p-5">
                  <div className="flex items-center gap-2 text-[var(--text-green)]">
                    <Award className="h-4 w-4" />
                    <span className="font-mono text-[11px] font-bold uppercase">
                      Hackathon 1st Prize
                    </span>
                  </div>
                  <div className="mt-2 font-display text-xl font-bold text-[var(--text-main)]">
                    Innovators Day 2025
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                    Won 1st Prize in 24-Hour Hackathon at Sri Manakula Vinayagar Engineering College,
                    Puducherry · Yukthi Portal Registered.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-accent)] bg-[var(--bg-info-soft)] p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[var(--brand-blue-text)]">
                    <Mic className="h-4 w-4" />
                    <span className="font-mono text-[11px] font-bold uppercase">
                      In-Person Field Interviews (n = {PROJECT_META.survey.totalInterviewed})
                    </span>
                  </div>
                  <span className="font-mono text-xs font-bold text-[var(--brand-blue-text)]">
                    77.8% Demand
                  </span>
                </div>
                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                  <div className="h-full rounded-full bg-[var(--brand-blue)]" style={{ width: '77.8%' }} />
                </div>
                <div className="mt-2 flex justify-between font-mono text-[11px] font-semibold text-[var(--text-main)]">
                  <span>14 Agreed (Want Solution)</span>
                  <span>4 Open to Improvements (22.2%)</span>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  Visually affected elders and caregivers highlighted grocery shopping, reading
                  medicine strips/labels, and preferring discreet physical touch controls in public.
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-5">
                <div className="font-display text-sm font-bold text-[var(--text-main)]">
                  Prototype Integration Findings (Functional Scope)
                </div>
                <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[var(--text-muted)]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-green)]" />
                    Camera capture, OpenCV preprocessing, Tesseract OCR, object detection, Vosk
                    voice, Argos Translate, and FastAPI web UI all operate together end-to-end.
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand-blue-text)]" />
                    This stage proves architectural & functional feasibility; formal clinical
                    usability studies with visually impaired participants are the planned next step.
                  </li>
                </ul>
              </div>
            </div>
          )}

          {tab === 'architecture' && (
            <div className="animate-card-in space-y-5">
              <div className="grid gap-3 sm:grid-cols-2">
                {SYSTEM_LAYERS.map((l) => (
                  <div
                    key={l.layer}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
                  >
                    <div className="font-mono text-[11px] font-bold text-[var(--brand-blue-text)]">
                      {l.layer}
                    </div>
                    <div className="mt-0.5 font-display text-base font-bold text-[var(--text-main)]">
                      {l.title}
                    </div>
                    <ul className="mt-2 space-y-1 text-xs text-[var(--text-muted)]">
                      {l.items.map((it) => (
                        <li key={it} className="flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand-blue)]" />
                          {it}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
                  <div className="flex items-center gap-2 text-[var(--brand-blue-text)]">
                    <Globe className="h-4 w-4" />
                    <span className="font-display text-sm font-bold text-[var(--text-main)]">
                      Argos Offline Languages
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {['English', 'Tamil', 'French', 'German', 'Japanese'].map((lang) => (
                      <span
                        key={lang}
                        className="rounded-full border border-[var(--border-card)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-main)]"
                      >
                        {lang}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
                  <div className="flex items-center gap-2 text-[#8B5CF6]">
                    <Cpu className="h-4 w-4" />
                    <span className="font-display text-sm font-bold text-[var(--text-main)]">
                      Vosk Offline Commands
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {['“Read text”', '“Detect objects”', '“Translate text”', '“Stop”'].map(
                      (cmd) => (
                        <span
                          key={cmd}
                          className="rounded-full border border-[var(--border-card)] bg-[var(--bg-surface)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--text-main)]"
                        >
                          {cmd}
                        </span>
                      )
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-accent)] bg-[var(--bg-info-soft)] p-5">
                <div className="flex items-center gap-2 text-[var(--brand-blue-text)]">
                  <Code2 className="h-4 w-4" />
                  <span className="font-display text-sm font-bold text-[var(--text-main)]">
                    Companion FastAPI Accessibility Web Interface
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  Provides large accessible controls, keyboard navigation, and screen-reader labels
                  for demonstration and testing over local endpoints:
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {[
                    { ep: '/ocr', desc: 'Text Extraction' },
                    { ep: '/detect', desc: 'Object Detection' },
                    { ep: '/translate', desc: 'Offline Translation' },
                  ].map((api) => (
                    <div
                      key={api.ep}
                      className="rounded-xl border border-[var(--border-accent)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs"
                    >
                      <code className="font-bold text-[var(--brand-blue-text)]">{api.ep}</code>{' '}
                      <span className="text-[var(--text-muted)]">· {api.desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'impact' && (
            <div className="animate-card-in space-y-5">
              <div className="space-y-3">
                <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[var(--brand-blue-text)]">
                  <Compass className="h-4 w-4" />
                  UN Sustainable Development Goals Alignment
                </div>
                {SDG_GOALS.map((sdg) => (
                  <div
                    key={sdg.goal}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
                  >
                    <div className="flex items-center gap-2">
                      <Target className="h-4 w-4" style={{ color: sdg.color }} />
                      <span className="font-mono text-xs font-bold" style={{ color: sdg.color }}>
                        {sdg.goal}
                      </span>
                      <span className="font-display text-sm font-bold text-[var(--text-main)]">
                        {sdg.title}
                      </span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {sdg.targets.map((t) => (
                        <span
                          key={t}
                          className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)]"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-5">
                <div className="flex items-center gap-2 font-display text-base font-bold text-[var(--text-main)]">
                  <Layers className="h-4 w-4 text-[var(--brand-blue-text)]" />
                  Next-Generation R&D Roadmap
                </div>
                <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand-blue-text)]" />
                    <span>
                      <strong className="text-[var(--text-main)]">Speed & Miniaturization:</strong>{' '}
                      Model quantization, pruning, and dedicated edge AI accelerators to cut latency.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand-blue-text)]" />
                    <span>
                      <strong className="text-[var(--text-main)]">Depth & Haptics:</strong>{' '}
                      Ultrasonic/LiDAR distance sensing paired with directional vibration patterns.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand-blue-text)]" />
                    <span>
                      <strong className="text-[var(--text-main)]">Navigation & Languages:</strong>{' '}
                      Outdoor NEO-6M GPS routing, indoor BLE beacons, and broader Indian language
                      packs.
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          )}

          {tab === 'team' && (
            <div className="animate-card-in space-y-5">
              <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-surface-alt)] p-5">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[var(--brand-blue-text)]" />
                  <span className="font-display text-base font-bold text-[var(--text-main)]">
                    Inventors & Research Team
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">{PROJECT_META.institution}</p>
                <div className="mt-3.5 flex flex-wrap gap-2">
                  {PROJECT_META.authors.map((name) => (
                    <span
                      key={name}
                      className="rounded-full border border-[var(--border-card)] bg-[var(--bg-surface)] px-3.5 py-1 text-xs font-semibold text-[var(--text-main)]"
                    >
                      {name}
                    </span>
                  ))}
                </div>
                <div className="mt-3 text-xs text-[var(--text-muted)]">
                  Faculty Mentors:{' '}
                  <span className="font-semibold text-[var(--text-main)]">
                    {PROJECT_META.mentors.join(' & ')}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-5">
                <div className="flex items-center gap-2 font-display text-sm font-bold text-[var(--text-main)]">
                  <BookMarked className="h-4 w-4 text-[var(--brand-blue-text)]" />
                  Core Open-Source & Reference Stack
                </div>
                <ul className="mt-3 space-y-2 text-xs text-[var(--text-muted)]">
                  <li>• Tesseract OCR Engine & OpenCV Preprocessing</li>
                  <li>• YOLO & MobileNets for Edge Object Detection</li>
                  <li>• Vosk / Kaldi Offline Speech Recognition Toolkit</li>
                  <li>• Argos Translate Offline Neural Machine Translation</li>
                  <li>• Raspberry Pi Zero 2 W & FastAPI Web Framework</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
