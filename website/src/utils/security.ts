// Centralized input sanitization, payload/runtime limits, and anti-abuse rate limiting.

export const CONTACT_EMAIL = 'sensorysteps01@gmail.com';

export const INQUIRY_TOPICS = [
  'Prototype Demo & Partnership',
  'NGO / Accessibility Trial',
  'Investment & Manufacturing',
  'Technical & Research Inquiry',
] as const;

export type InquiryTopic = (typeof INQUIRY_TOPICS)[number];

export const INPUT_LIMITS = {
  nameMin: 2,
  nameMax: 80,
  emailMax: 120,
  messageMin: 10,
  messageMax: 1000,
  mailtoUrlMax: 1850,
} as const;

export const RATE_LIMITS = {
  cooldownMs: 15_000,
  windowMs: 10 * 60_000,
  maxAttemptsPerWindow: 5,
  storageKey: 'sensory-steps-rl-v1',
} as const;

export const RUNTIME_LIMITS = {
  maxDprDesktop: 1.5,
  maxDprMobile: 1.2,
  maxFrameDeltaSec: 0.05,
  maxModelRetries: 2,
  maxManualExplodeDelta: 1,
} as const;

const EMAIL_RE = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

function stripUnsafeChars(value: string, allowNewline: boolean): string {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    const isBidi =
      (code >= 0x202a && code <= 0x202e) || (code >= 0x2066 && code <= 0x2069);
    const isControl = code < 32 || code === 127;
    if (isBidi) continue;
    if (isControl) {
      if (allowNewline && code === 10) out += '\n';
      else if (!allowNewline) out += ' ';
      continue;
    }
    out += value[i];
  }
  return out;
}

/** Strips control/CRLF/bidi-override chars from single-line fields and enforces max length. */
export function sanitizeSingleLine(value: string, maxLength: number): string {
  return stripUnsafeChars(value, false).replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/** Strips unsafe control/bidi chars while preserving clean line breaks in message bodies. */
export function sanitizeMultiline(value: string, maxLength: number): string {
  return stripUnsafeChars(value.replace(/\r\n?/g, '\n'), true)
    .trim()
    .slice(0, maxLength);
}

export function isValidEmail(email: string): boolean {
  if (!email || email.length > INPUT_LIMITS.emailMax) return false;
  return EMAIL_RE.test(email);
}

export function normalizeInquiryTopic(topic: string): InquiryTopic {
  return (INQUIRY_TOPICS as readonly string[]).includes(topic)
    ? (topic as InquiryTopic)
    : INQUIRY_TOPICS[0];
}

export interface RateLimitStatus {
  allowed: boolean;
  retryAfterSec: number;
  remainingInWindow: number;
}

let inMemoryTimestamps: number[] = [];

function readAttemptTimestamps(now: number): number[] {
  let stored: number[] = [];
  try {
    const raw = window.localStorage.getItem(RATE_LIMITS.storageKey);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        stored = parsed.filter(
          (n): n is number => typeof n === 'number' && Number.isFinite(n) && n <= now
        );
      }
    }
  } catch {
    // Fallback cleanly to in-memory limiter if storage is blocked
  }
  const merged = stored.length > 0 ? stored : inMemoryTimestamps;
  const recent = merged.filter((ts) => now - ts < RATE_LIMITS.windowMs);
  inMemoryTimestamps = recent;
  return recent;
}

function writeAttemptTimestamps(timestamps: number[]): void {
  const capped = timestamps.slice(-RATE_LIMITS.maxAttemptsPerWindow);
  inMemoryTimestamps = capped;
  try {
    window.localStorage.setItem(RATE_LIMITS.storageKey, JSON.stringify(capped));
  } catch {
    // Ignore storage quota/privacy restrictions
  }
}

/** Checks cooldown and sliding-window limit before creating outbound inquiry URLs. */
export function checkSubmissionRateLimit(now = Date.now()): RateLimitStatus {
  const recent = readAttemptTimestamps(now);
  const last = recent[recent.length - 1];
  if (last !== undefined && now - last < RATE_LIMITS.cooldownMs) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((RATE_LIMITS.cooldownMs - (now - last)) / 1000),
      remainingInWindow: Math.max(0, RATE_LIMITS.maxAttemptsPerWindow - recent.length),
    };
  }
  if (recent.length >= RATE_LIMITS.maxAttemptsPerWindow) {
    const oldest = recent[0];
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((RATE_LIMITS.windowMs - (now - oldest)) / 1000)),
      remainingInWindow: 0,
    };
  }
  return {
    allowed: true,
    retryAfterSec: 0,
    remainingInWindow: RATE_LIMITS.maxAttemptsPerWindow - recent.length,
  };
}

export function recordInquiryAttempt(now = Date.now()): void {
  const recent = readAttemptTimestamps(now);
  recent.push(now);
  writeAttemptTimestamps(recent);
}

export interface ValidatedInquiryDraft {
  ok: true;
  mailtoUrl: string;
  gmailUrl: string;
  plainText: string;
}

export interface RejectedInquiryDraft {
  ok: false;
  error: string;
  silentBotDrop?: boolean;
}

/** Validates, sanitizes, and bounds outbound mailto / Gmail Web inquiry URLs. */
export function buildSafeInquiryDraft(input: {
  name: string;
  email: string;
  topic: string;
  message: string;
  honeypot?: string;
}): ValidatedInquiryDraft | RejectedInquiryDraft {
  if (input.honeypot && input.honeypot.trim().length > 0) {
    return { ok: false, error: 'Unable to prepare message.', silentBotDrop: true };
  }

  const rate = checkSubmissionRateLimit();
  if (!rate.allowed) {
    return {
      ok: false,
      error: `Rate limit active. Please wait ${rate.retryAfterSec}s before preparing another inquiry.`,
    };
  }

  const cleanName = sanitizeSingleLine(input.name, INPUT_LIMITS.nameMax);
  const cleanEmail = sanitizeSingleLine(input.email, INPUT_LIMITS.emailMax);
  const cleanTopic = normalizeInquiryTopic(input.topic);
  const cleanMsg = sanitizeMultiline(input.message, INPUT_LIMITS.messageMax);

  if (cleanName.length < INPUT_LIMITS.nameMin) {
    return { ok: false, error: 'Please enter at least 2 characters for your name.' };
  }
  if (!isValidEmail(cleanEmail)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (cleanMsg.length < INPUT_LIMITS.messageMin) {
    return { ok: false, error: 'Please enter a message of at least 10 characters.' };
  }

  const subjectText = `[Sensory Steps] ${cleanTopic}`;
  const bodyText = `Name: ${cleanName}\nEmail: ${cleanEmail}\nTopic: ${cleanTopic}\n\nMessage:\n${cleanMsg}`;
  const encodedSubject = encodeURIComponent(subjectText);
  const encodedBody = encodeURIComponent(bodyText);

  let mailtoUrl = `mailto:${CONTACT_EMAIL}?subject=${encodedSubject}&body=${encodedBody}`;
  if (mailtoUrl.length > INPUT_LIMITS.mailtoUrlMax) {
    const truncatedBody = encodeURIComponent(`${bodyText.slice(0, 750)}...`);
    mailtoUrl = `mailto:${CONTACT_EMAIL}?subject=${encodedSubject}&body=${truncatedBody}`;
  }

  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    CONTACT_EMAIL
  )}&su=${encodedSubject}&body=${encodeURIComponent(bodyText.slice(0, 900))}`;

  recordInquiryAttempt();

  return {
    ok: true,
    mailtoUrl,
    gmailUrl,
    plainText: `To: ${CONTACT_EMAIL}\nSubject: ${subjectText}\n\n${bodyText}`,
  };
}

/** Verifies local static asset paths cannot escape origin or use dangerous schemes. */
export function isSafeLocalAssetPath(assetPath: string): boolean {
  return assetPath.startsWith('/') && !assetPath.startsWith('//') && !assetPath.includes('..');
}

/** Opens only verified HTTPS URLs safely with noopener/noreferrer. */
export function openSafeHttpsUrl(url: string): void {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return;
    window.open(parsed.toString(), '_blank', 'noopener,noreferrer');
  } catch {
    // Reject malformed URLs silently
  }
}
