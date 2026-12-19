'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ExternalLink,
  Sparkles,
  WifiOff,
  Wifi,
  ShieldCheck,
  Languages,
  ClipboardCheck,
} from 'lucide-react';
import schemesData from '@/data/schemes.json';
import { matchAllSchemes } from '@/lib/matcher';
import type {
  Category,
  EducationLevel,
  Gender,
  MatchStatus,
  SchemeRule,
  UserProfile,
} from '@/lib/types';

const DEMO_PRESETS: { label: string; labelHi: string; profile: UserProfile }[] = [
  {
    label: 'Class 11 Girl · Delhi · OBC · ₹2L',
    labelHi: 'कक्षा 11 छात्रा · दिल्ली · OBC · ₹2L',
    profile: {
      state: 'Delhi',
      age: 16,
      annualIncomeInr: 200000,
      category: 'OBC',
      gender: 'Female',
      educationLevel: 'Class 11-12',
      marksPercent: 78,
    },
  },
  {
    label: 'Class 9 Student · UP · SC · ₹1.8L (No Marks)',
    labelHi: 'कक्षा 9 छात्र · UP · SC · ₹1.8L (अंक नहीं)',
    profile: {
      state: 'Uttar Pradesh',
      age: 14,
      annualIncomeInr: 180000,
      category: 'SC',
      gender: 'Male',
      educationLevel: 'Class 9-10',
    },
  },
  {
    label: 'UG Engineering Girl · Jharkhand · General · ₹6L',
    labelHi: 'UG इंजीनियरिंग छात्रा · झारखंड · General · ₹6L',
    profile: {
      state: 'Jharkhand',
      age: 19,
      annualIncomeInr: 600000,
      category: 'General',
      gender: 'Female',
      educationLevel: 'Undergraduate',
      marksPercent: 82,
    },
  },
];

const INITIAL_PROFILE: UserProfile = {
  state: 'Delhi',
  age: 16,
  annualIncomeInr: 200000,
  category: 'OBC',
  gender: 'Female',
  educationLevel: 'Class 11-12',
  marksPercent: 78,
};

export default function YojanaAuditPage() {
  const [lang, setLang] = useState<'en' | 'hi'>('en');
  const [offlineMode, setOfflineMode] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(INITIAL_PROFILE);
  const [referenceNowMs, setReferenceNowMs] = useState(0);
  const [nlText, setNlText] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [parseMessage, setParseMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<MatchStatus>('ELIGIBLE');
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setReferenceNowMs(Date.now());
      try {
        const saved = localStorage.getItem('yojana-audit-docs');
        if (saved) setCheckedDocs(JSON.parse(saved));
      } catch {
        // ignore storage errors
      }
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, []);

  const toggleDoc = (schemeId: string, doc: string) => {
    const key = `${schemeId}::${doc}`;
    setCheckedDocs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem('yojana-audit-docs', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const results = useMemo(
    () =>
      matchAllSchemes(profile, schemesData as SchemeRule[], referenceNowMs),
    [profile, referenceNowMs]
  );

  const grouped = useMemo(
    () => ({
      ELIGIBLE: results.filter((r) => r.status === 'ELIGIBLE'),
      NEEDS_CHECK: results.filter((r) => r.status === 'NEEDS_CHECK'),
      NOT_ELIGIBLE: results.filter((r) => r.status === 'NOT_ELIGIBLE'),
    }),
    [results]
  );

  const handleAiParse = async () => {
    if (!nlText.trim()) return;
    if (offlineMode) {
      setParseMessage(
        lang === 'en'
          ? 'Offline Mode is ON — use the Quick Form or Demo Presets below.'
          : 'ऑफ़लाइन मोड चालू है — नीचे Quick Form या Demo Preset का उपयोग करें।'
      );
      return;
    }

    setIsParsing(true);
    setParseMessage(null);
    try {
      const res = await fetch('/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: nlText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Parse failed');
      setProfile(data.profile);
      setParseMessage(
        lang === 'en'
          ? 'Profile extracted by AI and audited by deterministic rules.'
          : 'AI ने प्रोफ़ाइल निकाली और नियमों से सत्यापित किया गया।'
      );
    } catch (err) {
      setParseMessage(
        err instanceof Error
          ? err.message
          : 'Could not reach AI parser. Use Quick Form or Demo Presets.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const t = {
    tagline:
      lang === 'en'
        ? 'Hybrid AI intake + deterministic .gov.in eligibility audit'
        : 'हाइब्रिड AI इनटेक + सटीक .gov.in पात्रता ऑडिट',
    nlPlaceholder:
      lang === 'en'
        ? 'e.g. I am a Class 11 girl in Delhi, OBC category, family income ₹2 lakh, 78% marks...'
        : 'जैसे: मैं दिल्ली की कक्षा 11 की छात्रा हूँ, OBC श्रेणी, परिवार की आय ₹2 लाख, 78% अंक...',
    parseBtn: lang === 'en' ? 'Audit with AI' : 'AI से जाँचें',
    presets: lang === 'en' ? 'Demo Presets' : 'डेमो प्रीसेट',
    eligible: lang === 'en' ? 'Eligible' : 'पात्र',
    needsCheck: lang === 'en' ? 'Needs Check' : 'जाँच आवश्यक',
    notEligible: lang === 'en' ? 'Not Eligible' : 'अपात्र',
    docsTitle: lang === 'en' ? 'Document Checklist' : 'दस्तावेज़ सूची',
    privacyNote:
      lang === 'en'
        ? 'No Aadhaar, bank account, or phone number required.'
        : 'आधार, बैंक खाता या फ़ोन नंबर की आवश्यकता नहीं।',
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-emerald-400" />
              <h1 className="text-2xl font-bold tracking-tight">YojanaAudit</h1>
            </div>
            <p className="mt-1 text-sm text-slate-400">{t.tagline}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500"
            >
              <Languages className="h-3.5 w-3.5" />
              {lang === 'en' ? 'हिन्दी' : 'English'}
            </button>
            <button
              onClick={() => setOfflineMode((prev) => !prev)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                offlineMode
                  ? 'border-amber-500/60 bg-amber-500/10 text-amber-300'
                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              }`}
            >
              {offlineMode ? (
                <>
                  <WifiOff className="h-3.5 w-3.5" /> Offline Mode
                </>
              ) : (
                <>
                  <Wifi className="h-3.5 w-3.5" /> Online Ready
                </>
              )}
            </button>
          </div>
        </header>

        {/* Natural Language Input */}
        <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={nlText}
              onChange={(e) => setNlText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAiParse()}
              placeholder={t.nlPlaceholder}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              onClick={handleAiParse}
              disabled={isParsing}
              className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {isParsing ? 'Parsing...' : t.parseBtn}
            </button>
          </div>

          {parseMessage && (
            <p className="mt-2 text-xs text-slate-300">{parseMessage}</p>
          )}

          {/* Demo Presets */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-400">{t.presets}:</span>
            {DEMO_PRESETS.map((preset) => (
              <button
                key={preset.label}
                onClick={() => {
                  setProfile(preset.profile);
                  setParseMessage(null);
                }}
                className="rounded-full border border-slate-700 bg-slate-800/70 px-3 py-1 text-xs text-slate-200 transition hover:border-emerald-500/60 hover:text-emerald-300"
              >
                {lang === 'en' ? preset.label : preset.labelHi}
              </button>
            ))}
          </div>
        </section>

        {/* 6-Field Quick Form */}
        <section className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-4 sm:grid-cols-3 lg:grid-cols-6">
          <label className="text-xs text-slate-400">
            State
            <input
              value={profile.state}
              onChange={(e) => setProfile({ ...profile, state: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-100"
            />
          </label>
          <label className="text-xs text-slate-400">
            Income (₹/yr)
            <input
              type="number"
              value={profile.annualIncomeInr}
              onChange={(e) =>
                setProfile({ ...profile, annualIncomeInr: Number(e.target.value) || 0 })
              }
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-100"
            />
          </label>
          <label className="text-xs text-slate-400">
            Category
            <select
              value={profile.category}
              onChange={(e) =>
                setProfile({ ...profile, category: e.target.value as Category })
              }
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-100"
            >
              {['General', 'OBC', 'SC', 'ST', 'EWS', 'Minority'].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-slate-400">
            Gender
            <select
              value={profile.gender}
              onChange={(e) =>
                setProfile({ ...profile, gender: e.target.value as Gender })
              }
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-100"
            >
              {['Any', 'Female', 'Male', 'Other'].map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-slate-400">
            Education
            <select
              value={profile.educationLevel}
              onChange={(e) =>
                setProfile({
                  ...profile,
                  educationLevel: e.target.value as EducationLevel,
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-100"
            >
              {[
                'Class 9-10',
                'Class 11-12',
                'Undergraduate',
                'Postgraduate',
                'Diploma/ITI',
              ].map((ed) => (
                <option key={ed} value={ed}>
                  {ed}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-slate-400">
            Marks (%)
            <input
              type="number"
              placeholder="Optional"
              value={profile.marksPercent ?? ''}
              onChange={(e) =>
                setProfile({
                  ...profile,
                  marksPercent: e.target.value === '' ? undefined : Number(e.target.value),
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-100"
            />
          </label>
        </section>

        {/* Bucket Tabs */}
        <div className="mt-6 flex flex-wrap gap-2">
          {(
            [
              {
                key: 'ELIGIBLE',
                label: t.eligible,
                count: grouped.ELIGIBLE.length,
                icon: CheckCircle2,
                activeClass: 'border-emerald-500 bg-emerald-500/15 text-emerald-300',
              },
              {
                key: 'NEEDS_CHECK',
                label: t.needsCheck,
                count: grouped.NEEDS_CHECK.length,
                icon: AlertTriangle,
                activeClass: 'border-amber-500 bg-amber-500/15 text-amber-300',
              },
              {
                key: 'NOT_ELIGIBLE',
                label: t.notEligible,
                count: grouped.NOT_ELIGIBLE.length,
                icon: XCircle,
                activeClass: 'border-rose-500 bg-rose-500/15 text-rose-300',
              },
            ] as const
          ).map(({ key, label, count, icon: Icon, activeClass }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition ${
                activeTab === key
                  ? activeClass
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-200">
                {count}
              </span>
            </button>
          ))}
        </div>

        {/* Results */}
        <section className="mt-4 space-y-4">
          {grouped[activeTab].length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
              No schemes in this bucket for the current profile.
            </div>
          ) : (
            grouped[activeTab].map(({ scheme, passedRules, failedRules, missingFields, isStale }) => (
              <article
                key={scheme.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-white">{scheme.name}</h2>
                      <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
                        {scheme.level}
                      </span>
                      {isStale && (
                        <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-xs text-amber-300">
                          Needs Re-verification
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-emerald-300/90">
                      {scheme.benefitSummary}
                    </p>
                  </div>
                  <a
                    href={scheme.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:border-emerald-500"
                  >
                    Official Portal <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>

                {/* Rule Audit Trail */}
                <div className="mt-4 space-y-1.5 text-xs">
                  {failedRules.map((reason) => (
                    <p key={reason} className="text-rose-300">
                      ✗ {reason}
                    </p>
                  ))}
                  {missingFields.map((field) => (
                    <p key={field} className="text-amber-300">
                      ? Missing: {field}
                    </p>
                  ))}
                  {passedRules.map((rule) => (
                    <p key={rule} className="text-emerald-300/90">
                      ✓ {rule}
                    </p>
                  ))}
                </div>

                {/* Tickable Document Checklist */}
                <div className="mt-4 border-t border-slate-800 pt-3">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-400">
                    <ClipboardCheck className="h-3.5 w-3.5" />
                    {t.docsTitle} (Last verified: {scheme.lastVerified})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {scheme.requiredDocs.map((doc) => {
                      const checked = !!checkedDocs[`${scheme.id}::${doc}`];
                      return (
                        <button
                          key={doc}
                          onClick={() => toggleDoc(scheme.id, doc)}
                          className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                            checked
                              ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200 line-through'
                              : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {checked ? '✓ ' : '☐ '}
                          {doc}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </article>
            ))
          )}
        </section>

        <footer className="mt-8 border-t border-slate-800 pt-4 text-center text-xs text-slate-500">
          {t.privacyNote} · Always verify final deadlines on the official .gov.in portal.
        </footer>
      </div>
    </main>
  );
}