'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  Languages,
  Loader2,
  Moon,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import schemesData from '@/data/schemes.json';
import { BrandMark } from '@/components/BrandMark';
import { SchemeCard } from '@/components/SchemeCard';
import { AskGeminiDrawer } from '@/components/AskGeminiDrawer';
import { matchAllSchemes } from '@/lib/matcher';
import { INDIAN_STATES, parseProfileOffline } from '@/lib/offlineParser';
import type {
  Category,
  EducationLevel,
  Gender,
  MatchStatus,
  SchemeRule,
  UserProfile,
} from '@/lib/types';

const DOCS_STORAGE_KEY = 'yojana-audit-docs';
const THEME_STORAGE_KEY = 'yojana-audit-theme';
const INTRO_SESSION_KEY = 'yojana-audit-intro-seen';

const CATEGORIES: Category[] = ['General', 'OBC', 'SC', 'ST', 'EWS', 'Minority'];
const GENDERS: Gender[] = ['Any', 'Female', 'Male', 'Other'];
const EDUCATION_LEVELS: EducationLevel[] = [
  'Class 9-10',
  'Class 11-12',
  'Undergraduate',
  'Postgraduate',
  'Diploma/ITI',
];

function readSavedDocs(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DOCS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function readInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // ignore storage access issues
  }
  return 'light';
}

function shouldPlayIntroOnce(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(INTRO_SESSION_KEY) !== '1';
  } catch {
    return false;
  }
}

function countActiveFields(profile: Partial<UserProfile>): number {
  let count = 0;
  if (profile.state) count += 1;
  if (profile.age !== undefined && !Number.isNaN(profile.age)) count += 1;
  if (profile.annualIncomeInr !== undefined && !Number.isNaN(profile.annualIncomeInr)) count += 1;
  if (profile.category) count += 1;
  if (profile.gender) count += 1;
  if (profile.educationLevel) count += 1;
  if (profile.marksPercent !== undefined && !Number.isNaN(profile.marksPercent)) count += 1;
  return count;
}

function formatCompactIncome(amount: number): string {
  if (amount >= 100000) {
    const lakhs = amount / 100000;
    return `₹${Number.isInteger(lakhs) ? lakhs : lakhs.toFixed(1)}L`;
  }
  if (amount >= 1000) {
    return `₹${Math.round(amount / 1000)}k`;
  }
  return `₹${amount}`;
}

function formatProfileSummary(profile: Partial<UserProfile>, lang: 'en' | 'hi'): string {
  const parts: string[] = [];
  if (profile.state) {
    const shortStates: Record<string, string> = {
      'Uttar Pradesh': 'UP',
      'Madhya Pradesh': 'MP',
      'West Bengal': 'WB',
      'Tamil Nadu': 'TN',
      'Andhra Pradesh': 'AP',
      'Himachal Pradesh': 'HP',
    };
    parts.push(shortStates[profile.state] ?? profile.state);
  }
  if (profile.annualIncomeInr !== undefined && !Number.isNaN(profile.annualIncomeInr)) {
    parts.push(formatCompactIncome(profile.annualIncomeInr));
  }
  if (profile.category) parts.push(profile.category);
  if (profile.educationLevel) {
    const shortEdu: Record<string, string> = {
      Undergraduate: 'UG',
      Postgraduate: 'PG',
      'Class 11-12': '11–12',
      'Class 9-10': '9–10',
      'Diploma/ITI': 'Diploma/ITI',
    };
    parts.push(shortEdu[profile.educationLevel] ?? profile.educationLevel);
  }
  if (parts.length === 0) {
    return lang === 'hi' ? 'कोई फ़िल्टर सेट नहीं' : 'No filters set';
  }
  return parts.join(' · ');
}

function hasRequiredProfileFields(
  profile: Partial<UserProfile>
): profile is Partial<UserProfile> &
  Pick<UserProfile, 'state' | 'annualIncomeInr' | 'category' | 'educationLevel'> {
  return Boolean(
    profile.state &&
      profile.annualIncomeInr !== undefined &&
      profile.category &&
      profile.educationLevel
  );
}

function getProfileMatches(
  profile: Partial<UserProfile>,
  nowMs: number
): ReturnType<typeof matchAllSchemes> {
  if (!hasRequiredProfileFields(profile)) return [];

  const matches = matchAllSchemes(
    {
      state: profile.state,
      age: profile.age ?? 0,
      annualIncomeInr: profile.annualIncomeInr,
      category: profile.category,
      gender: profile.gender ?? 'Any',
      educationLevel: profile.educationLevel,
      marksPercent: profile.marksPercent,
    },
    schemesData as SchemeRule[],
    nowMs
  );

  return matches.map((match) => {
    const missingFields = [...match.missingFields];
    const failedRules = match.failedRules.filter((rule) => {
      if (profile.age === undefined && rule.startsWith('Age ')) return false;
      if (profile.gender === undefined && rule.startsWith('Restricted to ')) return false;
      return true;
    });

    if (
      profile.age === undefined &&
      (match.scheme.rules.minAge !== undefined || match.scheme.rules.maxAge !== undefined)
    ) {
      missingFields.push('Age');
    }
    if (profile.gender === undefined && match.scheme.rules.gender && match.scheme.rules.gender !== 'Any') {
      missingFields.push('Gender');
    }

    const status: MatchStatus = failedRules.length
      ? 'NOT_ELIGIBLE'
      : missingFields.length
        ? 'NEEDS_CHECK'
        : 'ELIGIBLE';

    return { ...match, failedRules, missingFields, status };
  });
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [themeHydrated, setThemeHydrated] = useState(false);
  const [lang, setLang] = useState<'en' | 'hi'>('en');
  const [mode, setMode] = useState<'online' | 'offline'>('online');
  const [introPhase, setIntroPhase] = useState<'visible' | 'leaving' | 'done'>('done');

  // Capture current timestamp once on client mount (avoids Date.now() during render)
  const [referenceNowMs, setReferenceNowMs] = useState(0);

  // Core eligibility state
  const [query, setQuery] = useState('');
  const [profile, setProfile] = useState<Partial<UserProfile>>({});
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<MatchStatus>('ELIGIBLE');
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});
  const [isAuditing, setIsAuditing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parseNote, setParseNote] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  // Capture reference timestamp once on mount
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setReferenceNowMs(Date.now());
      setCheckedDocs(readSavedDocs());
      setTheme(readInitialTheme());
      setThemeHydrated(true);
      if (shouldPlayIntroOnce()) setIntroPhase('visible');
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  // Sync theme class on <html> and persist
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    if (!themeHydrated) return;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme, themeHydrated]);

  // One-time 1.1s kinetic intro transition per session
  useEffect(() => {
    if (introPhase !== 'visible') return;
    try {
      window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }
    const exitTimer = window.setTimeout(() => {
      setIntroPhase('leaving');
    }, 780);
    const doneTimer = window.setTimeout(() => {
      setIntroPhase('done');
    }, 1120);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [introPhase]);

  const results = useMemo(
    () => getProfileMatches(profile, referenceNowMs),
    [profile, referenceNowMs]
  );

  const grouped = useMemo(() => {
    return {
      ELIGIBLE: results.filter((r) => r.status === 'ELIGIBLE'),
      NEEDS_CHECK: results.filter((r) => r.status === 'NEEDS_CHECK'),
      NOT_ELIGIBLE: results.filter((r) => r.status === 'NOT_ELIGIBLE'),
    };
  }, [results]);

  const hasProfileChanges = Object.values(profile).some(
    (value) => value !== undefined && value !== ''
  );
  const profileSummary = useMemo(() => formatProfileSummary(profile, lang), [profile, lang]);
  const currentList = grouped[activeTab];
  const profileAnimKey = useMemo(
    () => `${activeTab}-${JSON.stringify(profile)}`,
    [activeTab, profile]
  );

  const handleToggleDoc = (schemeId: string, docKey: string) => {
    const compoundKey = `${schemeId}::${docKey}`;
    setCheckedDocs((prev) => {
      const next = { ...prev, [compoundKey]: !prev[compoundKey] };
      try {
        window.localStorage.setItem(DOCS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleAuditSubmit = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      inputRef.current?.focus();
      return;
    }

    setParseError(null);
    setParseNote(null);

    if (mode === 'offline') {
      const extracted = parseProfileOffline(trimmed);
      const extractedCount = countActiveFields(extracted);
      if (extractedCount === 0) {
        setParseError(
          lang === 'hi'
            ? 'कोई जानकारी नहीं मिली। कृपया प्रोफ़ाइल फ़िल्टर भरें या जानकारी फिर से लिखें।'
            : 'No profile details were detected. Enter your information or adjust Profile Filters.'
        );
        return;
      }
      setProfile((prev) => ({ ...prev, ...extracted }));
      setParseNote(
        lang === 'hi'
          ? `ऑफ़लाइन नियम द्वारा ${extractedCount} फ़ील्ड अपडेट किए गए।`
          : `Updated ${extractedCount} fields via offline rule extraction.`
      );
      return;
    }

    const applyLocalFallback = () => {
      const extracted = parseProfileOffline(trimmed);
      const extractedCount = countActiveFields(extracted);
      if (extractedCount > 0) {
        setProfile((prev) => ({ ...prev, ...extracted }));
        setParseNote(
          lang === 'hi'
            ? `स्थानीय नियमों से ${extractedCount} फ़ील्ड अपडेट किए गए।`
            : `Updated ${extractedCount} fields using local rules.`
        );
      } else {
        setParseNote(
          lang === 'hi'
            ? 'पार्सर से संपर्क नहीं हो सका और स्थानीय रूप से जानकारी नहीं मिली। मौजूदा फ़िल्टर अपरिवर्तित हैं।'
            : 'Could not reach the parser, and no profile details were detected locally. Existing filters are unchanged.'
        );
      }
      setParseError(null);
    };

    setIsAuditing(true);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch('/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed }),
        signal: controller.signal,
      });

      const data = (await res.json().catch(() => ({}))) as {
        profile?: Partial<UserProfile>;
        error?: string;
      };

      if (!res.ok) {
        applyLocalFallback();
        return;
      }

      const incoming = data.profile ?? {};
      const nextCount = countActiveFields(incoming);
      if (nextCount === 0) {
        applyLocalFallback();
        return;
      }

      setProfile((prev) => ({ ...prev, ...incoming }));
      setParseNote(
        lang === 'hi'
          ? `${nextCount} प्रोफ़ाइल फ़ील्ड निकालकर ऑडिट किया गया।`
          : `Extracted ${nextCount} profile parameters and re-audited all schemes.`
      );
    } catch {
      applyLocalFallback();
    } finally {
      window.clearTimeout(timeout);
      setIsAuditing(false);
    }
  };

  const handleResetProfile = () => {
    setProfile({});
    setQuery('');
    setParseError(null);
    setParseNote(null);
    setActiveTab('ELIGIBLE');
  };

  const updateField = <K extends keyof UserProfile>(
    key: K,
    value: UserProfile[K] | undefined
  ) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
  };

  const tabs: Array<{
    id: MatchStatus;
    label: string;
    count: number;
    color: string;
    Icon: typeof CheckCircle2;
  }> = [
    {
      id: 'ELIGIBLE',
      label: lang === 'hi' ? 'पात्र' : 'Eligible',
      count: grouped.ELIGIBLE.length,
      color: 'var(--status-eligible)',
      Icon: CheckCircle2,
    },
    {
      id: 'NEEDS_CHECK',
      label: lang === 'hi' ? 'जाँच आवश्यक' : 'Needs Check',
      count: grouped.NEEDS_CHECK.length,
      color: 'var(--status-check)',
      Icon: HelpCircle,
    },
    {
      id: 'NOT_ELIGIBLE',
      label: lang === 'hi' ? 'अपात्र' : 'Not Eligible',
      count: grouped.NOT_ELIGIBLE.length,
      color: 'var(--status-fail)',
      Icon: XCircle,
    },
  ];

  const activeTabIndex = Math.max(
    0,
    tabs.findIndex((t) => t.id === activeTab)
  );

  return (
    <div
      className="theme-surface min-h-screen"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--text-primary)',
      }}
    >
      {/* One-time 1.1s Kinetic Intro Veil */}
      {introPhase !== 'done' && (
        <div
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center px-6 ${
            introPhase === 'leaving' ? 'intro-veil-leaving' : ''
          }`}
          style={{ backgroundColor: 'var(--bg-canvas)' }}
          aria-hidden="true"
        >
          <div className="flex items-center gap-4">
            <BrandMark size={64} animated />
            <div className="intro-wordmark-enter flex flex-col">
              <span
                className="text-3xl font-bold tracking-tight sm:text-4xl"
                style={{ color: 'var(--text-primary)' }}
              >
                YojanaAudit
              </span>
              <span
                className="mt-0.5 font-mono text-xs font-medium tracking-wide"
                style={{ color: 'var(--accent)' }}
              >
                Deterministic Civic Audit
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Ultra-Clean Top Bar */}
      <header
        className="theme-surface sticky top-0 z-30 border-b"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Left: Brand mark + wordmark */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandMark size={28} />
            <span
              className="text-base font-bold tracking-tight sm:text-lg"
              style={{ color: 'var(--text-primary)' }}
            >
              YojanaAudit
            </span>
          </button>

          {/* Right: Compact pill controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Language toggle */}
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
              className="theme-surface inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
              aria-label="Toggle language"
            >
              <Languages className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>{lang === 'en' ? 'EN / हिन्दी' : 'हिन्दी / EN'}</span>
            </button>

            {/* Online / Offline Mode toggle */}
            <button
              type="button"
              onClick={() => {
                setMode((prev) => (prev === 'online' ? 'offline' : 'online'));
                setParseError(null);
              }}
              className="theme-surface inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor:
                  mode === 'online' ? 'var(--status-eligible-bg)' : 'var(--bg-subtle)',
                borderColor:
                  mode === 'online' ? 'var(--status-eligible-border)' : 'var(--border-hairline)',
                color: mode === 'online' ? 'var(--status-eligible)' : 'var(--text-muted)',
              }}
              aria-label="Toggle Online or Offline Mode"
            >
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${mode === 'online' ? 'live-dot' : ''}`}
                style={{
                  backgroundColor:
                    mode === 'online' ? 'var(--status-eligible)' : 'var(--text-muted)',
                }}
              />
              {mode === 'online' ? (
                <Wifi className="hidden h-3.5 w-3.5 sm:block shrink-0" />
              ) : (
                <WifiOff className="hidden h-3.5 w-3.5 sm:block shrink-0" />
              )}
              <span className="hidden sm:inline">
                {mode === 'online'
                  ? lang === 'hi'
                    ? 'ऑनलाइन तैयार'
                    : 'Online Ready'
                  : lang === 'hi'
                    ? 'ऑफ़लाइन मोड'
                    : 'Offline Mode'}
              </span>
              <span className="sm:hidden">{mode === 'online' ? 'Online' : 'Offline'}</span>
            </button>

            {/* Dark / Light theme icon toggle */}
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              className="theme-surface inline-flex h-9 w-9 items-center justify-center rounded-full border cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
            >
              {theme === 'light' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-28 sm:px-6">
        {/* Hero AI Intake Panel */}
        <section className="civic-grid-bg relative -mx-4 px-4 pt-8 pb-6 sm:-mx-6 sm:px-6 sm:pt-11 sm:pb-7">
          <div className="mx-auto max-w-3xl text-center">
            <h1
              className="text-balance text-3xl font-bold tracking-tight sm:text-4xl"
              style={{ color: 'var(--text-primary)' }}
            >
              {lang === 'hi' ? 'सेकंडों में योजना जाँचें।' : 'Audit schemes in seconds.'}
            </h1>
            <p
              className="mx-auto mt-2 max-w-xl text-sm leading-relaxed sm:text-[15px]"
              style={{ color: 'var(--text-muted)' }}
            >
              {lang === 'hi'
                ? 'अंग्रेज़ी या हिन्दी में अपनी जानकारी लिखें — नियम-आधारित पात्रता तुरंत देखें।'
                : 'Describe your student profile in English or हिन्दी for deterministic eligibility checks.'}
            </p>

            {/* Command-style AI Intake Bar */}
            <form
              onSubmit={handleAuditSubmit}
              className="theme-surface mt-5 flex flex-col gap-2 rounded-2xl border p-1.5 sm:flex-row sm:items-center"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'राज्य, शिक्षा, श्रेणी और वार्षिक पारिवारिक आय दर्ज करें...'
                    : 'Enter your state, education, category, and annual family income...'
                }
                className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm outline-none sm:text-[15px]"
                style={{ color: 'var(--text-primary)' }}
                aria-label="Describe student eligibility profile"
              />
              <button
                type="submit"
                disabled={isAuditing}
                className={`btn-shimmer-track press-tactile inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold whitespace-nowrap shrink-0 disabled:opacity-80 cursor-pointer ${
                  isAuditing ? 'btn-shimmer-active' : ''
                }`}
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {isAuditing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                    <span>{lang === 'hi' ? 'जाँच रहे हैं...' : 'Auditing...'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 shrink-0" />
                    <span>{lang === 'hi' ? 'AI से ऑडिट करें' : 'Audit with AI'}</span>
                  </>
                )}
              </button>
            </form>

            <p className="mt-2 text-left text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {lang === 'hi'
                ? 'आवश्यक: राज्य, शिक्षा स्तर/कोर्स, श्रेणी, वार्षिक पारिवारिक आय। सहायक (वैकल्पिक): लिंग, पिछली परीक्षा के अंक/प्रतिशत।'
                : 'Required: State, education level/course, category, annual family income. Helpful (optional): gender, last exam marks/percentage.'}
            </p>

            {/* Feedback banners */}
            {parseError && (
              <div
                className="theme-surface mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-xs font-medium"
                style={{
                  backgroundColor: 'var(--status-fail-bg)',
                  borderColor: 'var(--status-fail-border)',
                  color: 'var(--status-fail)',
                }}
                role="alert"
              >
                <span className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{parseError}</span>
                </span>
                {mode === 'online' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('offline');
                      setParseError(null);
                    }}
                    className="underline underline-offset-2 whitespace-nowrap cursor-pointer"
                  >
                    {lang === 'hi' ? 'ऑफ़लाइन मोड चुनें' : 'Switch to Offline'}
                  </button>
                )}
              </div>
            )}

            {parseNote && !parseError && (
              <p
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium"
                style={{ color: 'var(--status-eligible)' }}
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{parseNote}</span>
              </p>
            )}

          </div>
        </section>

        {/* Collapsible Quick Form Drawer + Subtle Profile Summary */}
        <section className="mt-1">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen((prev) => !prev)}
                aria-expanded={drawerOpen}
                className="press-tactile inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                style={{
                  backgroundColor: drawerOpen ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  borderColor: drawerOpen ? 'var(--accent-border)' : 'var(--border-hairline)',
                  color: drawerOpen ? 'var(--accent)' : 'var(--text-primary)',
                }}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                <span>{lang === 'hi' ? 'प्रोफ़ाइल फ़िल्टर बदलें' : 'Adjust Profile Filters'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                    drawerOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {!drawerOpen && (
                <span
                  className="truncate font-mono text-xs tabular-nums"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {profileSummary}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 text-xs" style={{ color: 'var(--text-muted)' }}>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <span>{lang === 'hi' ? 'कोई आधार/फ़ोन नहीं' : 'Zero-PII audit'}</span>
              </span>
              {hasProfileChanges && (
                <button
                  type="button"
                  onClick={handleResetProfile}
                  className="inline-flex items-center gap-1 font-medium hover:underline cursor-pointer whitespace-nowrap"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <RotateCcw className="h-3 w-3 shrink-0" />
                  <span>{lang === 'hi' ? 'रीसेट' : 'Reset'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Expandable Profile Filters */}
          <div className="drawer-collapse" data-open={drawerOpen ? 'true' : 'false'}>
            <div className="drawer-inner">
              <div
                className="theme-surface mt-3 grid grid-cols-1 gap-4 rounded-2xl border p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  boxShadow: 'var(--shadow-card)',
                }}
              >
                {/* State */}
                <label className="flex flex-col gap-1.5 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  <span>{lang === 'hi' ? 'राज्य (State)' : 'State'}</span>
                  <select
                    value={profile.state ?? ''}
                    onChange={(e) => updateField('state', e.target.value)}
                    className="theme-surface h-10 rounded-lg border px-3 text-sm font-medium outline-none"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <option value="">
                      {lang === 'hi' ? 'राज्य चुनें' : 'Select a state'}
                    </option>
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Income */}
                <label className="flex flex-col gap-1.5 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  <span>{lang === 'hi' ? 'वार्षिक आय (₹/वर्ष)' : 'Income (₹/yr)'}</span>
                  <input
                    type="number"
                    min={0}
                    max={50000000}
                    step={10000}
                    value={profile.annualIncomeInr ?? ''}
                    onChange={(e) =>
                      updateField(
                        'annualIncomeInr',
                        e.target.value === '' ? undefined : Number(e.target.value)
                      )
                    }
                    className="theme-surface h-10 rounded-lg border px-3 font-mono text-sm font-medium tabular-nums outline-none"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>

                {/* Category */}
                <label className="flex flex-col gap-1.5 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  <span>{lang === 'hi' ? 'श्रेणी (Category)' : 'Category'}</span>
                  <select
                    value={profile.category ?? ''}
                    onChange={(e) =>
                      updateField(
                        'category',
                        e.target.value === '' ? undefined : (e.target.value as Category)
                      )
                    }
                    className="theme-surface h-10 rounded-lg border px-3 text-sm font-medium outline-none"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <option value="">
                      {lang === 'hi' ? 'श्रेणी चुनें' : 'Select a category'}
                    </option>
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Gender */}
                <label className="flex flex-col gap-1.5 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  <span>{lang === 'hi' ? 'लिंग (Gender)' : 'Gender'}</span>
                  <select
                    value={profile.gender ?? ''}
                    onChange={(e) =>
                      updateField('gender', e.target.value === '' ? undefined : (e.target.value as Gender))
                    }
                    className="theme-surface h-10 rounded-lg border px-3 text-sm font-medium outline-none"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <option value="">
                      {lang === 'hi' ? 'लिंग चुनें' : 'Select gender'}
                    </option>
                    {GENDERS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Education */}
                <label className="flex flex-col gap-1.5 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  <span>{lang === 'hi' ? 'शिक्षा स्तर (Education)' : 'Education'}</span>
                  <select
                    value={profile.educationLevel ?? ''}
                    onChange={(e) =>
                      updateField(
                        'educationLevel',
                        e.target.value === '' ? undefined : (e.target.value as EducationLevel)
                      )
                    }
                    className="theme-surface h-10 rounded-lg border px-3 text-sm font-medium outline-none"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <option value="">
                      {lang === 'hi' ? 'शिक्षा स्तर चुनें' : 'Select education level'}
                    </option>
                    {EDUCATION_LEVELS.map((ed) => (
                      <option key={ed} value={ed}>
                        {ed}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Marks % */}
                <label className="flex flex-col gap-1.5 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  <span>{lang === 'hi' ? 'अंक प्रतिशत (Marks %)' : 'Marks (%)'}</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={profile.marksPercent ?? ''}
                    onChange={(e) =>
                      updateField(
                        'marksPercent',
                        e.target.value === '' ? undefined : Number(e.target.value)
                      )
                    }
                    className="theme-surface h-10 rounded-lg border px-3 font-mono text-sm font-medium tabular-nums outline-none"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>
              </div>
            </div>
          </div>
        </section>

        {/* Animated Segmented Status Tabs & Counter Badges */}
        <section className="mt-5">
          <div
            className="theme-surface relative grid grid-cols-3 rounded-2xl border p-1"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-hairline)',
            }}
            role="tablist"
            aria-label="Eligibility status categories"
          >
            {/* Sliding active pill indicator */}
            <div
              className="tab-slider pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-xl border"
              style={{
                transform: `translate3d(${activeTabIndex * 100}%, 0, 0)`,
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                boxShadow: 'var(--shadow-card)',
              }}
              aria-hidden="true"
            />

            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              const TabIcon = tab.Icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className="relative z-10 flex h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold whitespace-nowrap transition-colors sm:gap-2 sm:text-sm cursor-pointer"
                  style={{
                    color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                  }}
                >
                  <TabIcon
                    className="h-4 w-4 shrink-0"
                    style={{ color: isActive ? tab.color : 'var(--text-muted)' }}
                  />
                  <span className="truncate">{tab.label}</span>
                  <span
                    key={`${tab.id}-${tab.count}`}
                    className="animate-count-tick rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums"
                    style={{
                      backgroundColor: isActive ? 'var(--bg-subtle)' : 'transparent',
                      color: isActive ? tab.color : 'var(--text-muted)',
                    }}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Scheme Audit Cards Grid */}
        <section className="mt-5" aria-live="polite">
          {currentList.length === 0 ? (
            <div
              className="theme-surface rounded-2xl border px-6 py-12 text-center"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                {!hasRequiredProfileFields(profile)
                  ? lang === 'hi'
                    ? 'योजना मिलान देखने के लिए आवश्यक प्रोफ़ाइल फ़ील्ड भरें।'
                    : 'Complete the required profile fields to see scheme matches.'
                  : lang === 'hi'
                    ? 'इस श्रेणी में कोई योजना नहीं मिली।'
                    : 'No schemes match this status bucket right now.'}
              </p>
              <p className="mt-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                {!hasRequiredProfileFields(profile)
                  ? lang === 'hi'
                    ? 'राज्य, शिक्षा स्तर, श्रेणी और वार्षिक पारिवारिक आय आवश्यक हैं।'
                    : 'State, education level, category, and annual family income are required.'
                  : lang === 'hi'
                    ? 'अन्य टैब देखें या प्रोफ़ाइल फ़िल्टर समायोजित करें।'
                    : 'Adjust Profile Filters or check another status tab.'}
              </p>
              <div className="mt-4 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="theme-surface rounded-lg border px-4 py-2 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    borderColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  {lang === 'hi' ? 'फ़िल्टर खोलें' : 'Adjust Filters'}
                </button>
              </div>
            </div>
          ) : (
            <div
              key={profileAnimKey}
              className="grid grid-cols-1 gap-5 md:grid-cols-2"
            >
              {currentList.map((result, idx) => (
                <SchemeCard
                  key={result.scheme.id}
                  result={result}
                  lang={lang}
                  index={idx}
                  checkedDocs={checkedDocs}
                  onToggleDoc={handleToggleDoc}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Minimal Quiet Footer */}
      <footer
        className="theme-surface border-t py-6 pb-20 sm:pb-6"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div
          className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 text-xs sm:flex-row sm:px-6"
          style={{ color: 'var(--text-muted)' }}
        >
          <span>
            YojanaAudit · {lang === 'hi' ? 'डिटरमिनिस्टिक पात्रता ऑडिट' : 'Deterministic civic audit'}
          </span>
          <span className="font-mono tabular-nums">
            {(schemesData as SchemeRule[]).length}{' '}
            {lang === 'hi' ? 'सत्यापित योजना नियम (.gov.in)' : 'official scheme rules (.gov.in)'}
          </span>
        </div>
      </footer>

      {/* Floating Ask Gemini Contextual Help Drawer */}
      <AskGeminiDrawer
        profile={profile}
        activeTab={activeTab}
        offlineMode={mode === 'offline'}
        lang={lang}
      />
    </div>
  );
}
