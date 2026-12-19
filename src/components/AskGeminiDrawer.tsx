'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Send,
  SlidersHorizontal,
  WifiOff,
  X,
} from 'lucide-react';
import type { MatchStatus, UserProfile } from '@/lib/types';

function GeminiIcon({
  size = 18,
  gradientId = 'gemini-star-grad',
  active = false,
}: {
  size?: number;
  gradientId?: string;
  active?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`gemini-sparkle shrink-0 ${active ? 'gemini-sparkle-active' : ''}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="2"
          y1="26"
          x2="26"
          y2="2"
          gradientUnits="userSpaceOnUse"
        >
          <stop className="gemini-gradient-stop gemini-stop-blue" offset="0%" stopColor="#1BA1E3" />
          <stop className="gemini-gradient-stop gemini-stop-violet" offset="48%" stopColor="#5489D6" />
          <stop className="gemini-gradient-stop gemini-stop-rose" offset="100%" stopColor="#D96570" />
        </linearGradient>
      </defs>
      <path
        d="M14 1.5C14 8.404 19.596 14 26.5 14C19.596 14 14 19.596 14 26.5C14 19.596 8.404 14 1.5 14C8.404 14 14 8.404 14 1.5Z"
        fill={`url(#${gradientId})`}
      />
    </svg>
  );
}

function AnimatedReply({ text }: { text: string }) {
  let wordIndex = 0;

  return (
    <p className="gemini-reply-text">
      {text.split(/(\s+)/).map((part, index) => {
        if (!part) return null;
        if (/^\s+$/.test(part)) return part;

        const delay = Math.min(wordIndex++ * 14, 280);
        return (
          <span
            key={index}
            className="gemini-reply-word"
            style={{ animationDelay: `${delay}ms` }}
          >
            {part}
          </span>
        );
      })}
    </p>
  );
}

interface AskGeminiDrawerProps {
  profile: UserProfile;
  activeTab: MatchStatus;
  offlineMode: boolean;
  lang: 'en' | 'hi';
  onOpenFilters: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  source?: 'ai' | 'offline' | 'fallback';
}

const QUICK_CHIPS: Array<{ id: string; en: string; hi: string }> = [
  {
    id: 'needs-check',
    en: 'Why did I get Needs Check?',
    hi: 'मुझे "जाँच आवश्यक" क्यों मिला?',
  },
  {
    id: 'income-gap',
    en: 'Income gap rules',
    hi: 'आय सीमा के नियम',
  },
  {
    id: 'offline-vs-ai',
    en: 'Offline Mode vs AI',
    hi: 'ऑफ़लाइन मोड बनाम AI',
  },
  {
    id: 'doc-checklist',
    en: 'Document checklist help',
    hi: 'दस्तावेज़ सूची सहायता',
  },
];

function getOfflineChipGuidance(question: string, lang: 'en' | 'hi'): string {
  const q = question.toLowerCase();
  if (q.includes('needs check') || q.includes('जाँच')) {
    return lang === 'hi'
      ? '"जाँच आवश्यक" का मतलब है कि कोई नियम असफल नहीं हुआ, लेकिन राज्य, आय, श्रेणी, लिंग, शिक्षा या अंक में से कोई आवश्यक फ़ील्ड खाली है। "प्रोफ़ाइल फ़िल्टर बदलें" खोलकर बाकी जानकारी भरें।'
      : '"Needs Check" means zero rules failed, but a required field (such as state, income, category, gender, education, or marks) is missing. Open Adjust Profile Filters to complete those fields.';
  }
  if (q.includes('income') || q.includes('आय')) {
    return lang === 'hi'
      ? 'ऑडिट इंजन आपकी वार्षिक आय की तुलना प्रत्येक योजना की अधिकतम आय सीमा से करता है और ठीक रुपये का अंतर (कम या अधिक) दिखाता है। अंतिम पुष्टि आधिकारिक .gov.in पोर्टल पर करें।'
      : 'The matcher compares your annual family income against each scheme cap and reports the exact rupee headroom or excess. Always verify income certificate cutoffs on the official .gov.in portal.';
  }
  if (q.includes('offline') || q.includes('ऑफ़लाइन')) {
    return lang === 'hi'
      ? 'ऑफ़लाइन मोड बिना AI कॉल के लोकल नियम-आधारित कीवर्ड पार्सिंग चलाता है। आप क्विक फ़िल्टर ड्रॉअर या डेमो प्रीसेट से तुरंत पात्रता जाँच सकते हैं।'
      : 'Offline Mode extracts keywords locally without calling the AI parser. You can also use the Adjust Profile Filters drawer or Demo Presets to audit instantly with zero network dependency.';
  }
  if (q.includes('document') || q.includes('दस्तावेज़')) {
    return lang === 'hi'
      ? 'दस्तावेज़ सूची में किसी भी आइटम पर क्लिक करके उसे पूरा चिह्नित करें — यह आपकी ब्राउज़र मेमोरी (localStorage) में सुरक्षित रहता है। किसी भी आधार या बैंक नंबर की आवश्यकता नहीं है।'
      : 'Click any document pill on a scheme card to mark it ready. Progress saves locally in your browser (localStorage), and no Aadhaar or bank details are ever collected.';
  }
  return lang === 'hi'
    ? 'ऑफ़लाइन मोड सक्रिय है। कृपया "प्रोफ़ाइल फ़िल्टर बदलें" ड्रॉअर या डेमो प्रीसेट का उपयोग करें और अंतिम पुष्टि आधिकारिक .gov.in पोर्टल पर करें।'
    : 'Offline Mode is active. Use the Adjust Profile Filters drawer or Demo Presets to audit your eligibility, and confirm final deadlines on the official .gov.in portal.';
}

export function AskGeminiDrawer({
  profile,
  activeTab,
  offlineMode,
  lang,
  onOpenFilters,
}: AskGeminiDrawerProps) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const inputRef = useRef<HTMLInputElement>(null);
  const listEndRef = useRef<HTMLDivElement>(null);
  const messageIdRef = useRef(0);

  const createMessageId = (prefix: string) => `${prefix}-${messageIdRef.current++}`;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 180);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  useEffect(() => {
    if (messages.length > 0) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, loading]);

  const sendQuestion = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: createMessageId('u'),
      role: 'user',
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setQuestion('');

    if (offlineMode) {
      setMessages((prev) => [
        ...prev,
        {
          id: createMessageId('o'),
          role: 'assistant',
          source: 'offline',
          text: getOfflineChipGuidance(trimmed, lang),
        },
      ]);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/help', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          context: {
            profile,
            activeTab,
            offlineMode,
            lang,
          },
        }),
      });

      const data = (await res.json().catch(() => null)) as { reply?: unknown } | null;
      const reply = typeof data?.reply === 'string' ? data.reply.trim() : '';

      if (reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: createMessageId('a'),
            role: 'assistant',
            source: res.ok ? 'ai' : 'fallback',
            text: reply,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: createMessageId('e'),
          role: 'error',
          text:
            lang === 'hi'
              ? 'Gemini सहायता सेवा से मान्य उत्तर नहीं मिला। नीचे ऑफ़लाइन मार्गदर्शन दिया गया है।'
              : 'The Gemini help service returned no valid reply. Offline guidance is shown below.',
        },
        {
          id: createMessageId('o'),
          role: 'assistant',
          source: 'offline',
          text: getOfflineChipGuidance(trimmed, lang),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: createMessageId('e'),
          role: 'error',
          text:
            lang === 'hi'
              ? 'Gemini सहायता सेवा तक पहुँचा नहीं जा सका। नीचे ऑफ़लाइन मार्गदर्शन दिया गया है।'
              : 'Could not reach Gemini help. Offline guidance is shown below.',
        },
        {
          id: createMessageId('o'),
          role: 'assistant',
          source: 'offline',
          text: getOfflineChipGuidance(trimmed, lang),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(question);
  };

  return (
    <>
      {/* Floating bottom-right Ask Gemini pill button */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="press-tactile fixed right-5 bottom-5 z-40 inline-flex h-11 items-center gap-2 rounded-full border px-4 text-xs font-semibold sm:right-6 sm:bottom-6 cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-primary)',
          boxShadow: '0 8px 24px -6px rgba(15, 23, 42, 0.24)',
        }}
        aria-label={lang === 'hi' ? 'Gemini से सहायता लें' : 'Open Ask Gemini help drawer'}
        aria-expanded={open}
      >
        <GeminiIcon size={18} gradientId="gemini-fab-grad" active={open || loading} />
        <span className="whitespace-nowrap">{lang === 'hi' ? 'Gemini से पूछें' : 'Ask Gemini'}</span>
      </button>

      {/* Lightweight opaque scrim (zero heavy backdrop-blur) */}
      <div
        className="help-scrim fixed inset-0 z-50"
        data-open={open ? 'true' : 'false'}
        style={{ backgroundColor: 'rgba(9, 13, 22, 0.48)' }}
        onClick={() => setOpen(false)}
        aria-hidden={!open}
      />

      {/* Slide-over drawer */}
      <aside
        className="help-drawer theme-surface fixed top-0 right-0 bottom-0 z-50 flex w-full max-w-md flex-col border-l"
        data-open={open ? 'true' : 'false'}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          boxShadow: '-12px 0 36px -12px rgba(9, 13, 22, 0.35)',
        }}
        role="dialog"
        aria-modal="true"
        aria-label={lang === 'hi' ? 'Gemini सहायता पैनल' : 'Ask Gemini Help Drawer'}
        aria-hidden={!open}
      >
        {/* Drawer header */}
        <div
          className="flex items-center justify-between gap-3 border-b px-5 py-4"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-muted)',
              }}
            >
              {offlineMode ? (
                <WifiOff className="h-4 w-4" />
              ) : (
                <GeminiIcon size={18} gradientId="gemini-header-grad" active={open || loading} />
              )}
            </span>
            <div className="min-w-0">
              <h2
                className="truncate text-sm font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                {lang === 'hi' ? 'Gemini सहायता' : 'Ask Gemini'}
              </h2>
              <p className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {offlineMode
                  ? lang === 'hi'
                    ? 'ऑफ़लाइन मार्गदर्शन मोड'
                    : 'Offline guidance mode'
                  : lang === 'hi'
                    ? 'नियम और समस्या निवारण'
                    : 'Contextual audit guidance'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOpen(false)}
            className="press-tactile inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-muted)',
            }}
            aria-label={lang === 'hi' ? 'बंद करें' : 'Close help drawer'}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drawer body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {/* Quick-fix chips */}
          <div>
            <p className="mb-2.5 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              {lang === 'hi' ? 'त्वरित प्रश्न' : 'Quick help'}
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_CHIPS.map((chip) => {
                const label = lang === 'hi' ? chip.hi : chip.en;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => void sendQuestion(label)}
                    disabled={loading}
                    className="press-tactile gemini-quick-pill rounded-full border px-3 py-1.5 text-left text-xs font-medium disabled:opacity-60 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Empty state guidance */}
          {messages.length === 0 && (
            <div
              className="mt-5 rounded-xl border p-4 text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-muted)',
              }}
            >
              <p className="font-medium" style={{ color: 'var(--text-primary)' }}>
                {lang === 'hi'
                  ? 'मैं आपकी क्या मदद कर सकता हूँ?'
                  : 'Need help reading your audit?'}
              </p>
              <p className="mt-1">
                {lang === 'hi'
                  ? 'ऊपर दिए गए प्रश्न चुनें या नीचे लिखें। हम कभी भी आधार, फ़ोन या बैंक विवरण नहीं मांगते।'
                  : 'Pick a quick question above or ask anything about missing fields, rupee gaps, or documents. Zero-PII: never share Aadhaar, phone, or bank numbers.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenFilters();
                }}
                className="press-tactile mt-3 inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--accent)',
                }}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                <span>{lang === 'hi' ? 'प्रोफ़ाइल फ़िल्टर खोलें' : 'Open Profile Filters'}</span>
              </button>
            </div>
          )}

          {/* Messages */}
          {messages.length > 0 && (
            <div className="mt-5 space-y-3">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed sm:text-[13px] ${
                      msg.role === 'assistant' ? 'gemini-reply-bubble' : ''
                    }`}
                    style={
                      msg.role === 'user'
                        ? {
                            backgroundColor: 'var(--accent)',
                            borderColor: 'var(--accent)',
                            color: 'var(--accent-contrast)',
                          }
                        : msg.role === 'error'
                          ? {
                              backgroundColor: 'var(--status-fail-bg)',
                              borderColor: 'var(--status-fail-border)',
                              color: 'var(--status-fail)',
                            }
                          : {
                              backgroundColor: 'var(--bg-canvas)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-primary)',
                            }
                    }
                  >
                    {msg.role === 'error' && (
                      <div className="mb-1 flex items-center gap-1.5 font-semibold">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{lang === 'hi' ? 'सहायता सूचना' : 'Service notice'}</span>
                      </div>
                    )}
                    {msg.role === 'assistant' && msg.source && (
                      <div
                        className="mb-1 font-mono text-[10px] font-medium uppercase tracking-wide"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {msg.source === 'offline'
                          ? lang === 'hi'
                            ? 'ऑफ़लाइन मार्गदर्शन'
                            : 'Offline guidance'
                          : msg.source === 'fallback'
                            ? lang === 'hi'
                              ? 'वैकल्पिक सहायता'
                              : 'Fallback guidance'
                            : 'Gemini'}
                      </div>
                    )}
                    {msg.role === 'assistant' ? (
                      <AnimatedReply text={msg.text} />
                    ) : (
                      <p>{msg.text}</p>
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div
                    className="gemini-thinking-bubble w-64 max-w-[88%] rounded-2xl border px-4 py-3"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                    }}
                    role="status"
                    aria-label={lang === 'hi' ? 'Gemini सोच रहा है' : 'Gemini is thinking'}
                  >
                    <span className="sr-only">
                      {lang === 'hi' ? 'सोच रहे हैं...' : 'Gemini is thinking...'}
                    </span>
                    <div className="flex items-center gap-2.5">
                      <GeminiIcon size={17} gradientId="gemini-thinking-grad" active />
                      <div className="gemini-aurora-bar" aria-hidden="true" />
                    </div>
                    <div className="gemini-thinking-dots mt-3" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                </div>
              )}

              <div ref={listEndRef} />
            </div>
          )}
        </div>

        {/* Drawer input footer */}
        <form
          onSubmit={handleSubmit}
          className="border-t p-4"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div
            className="gemini-input-shell flex items-center gap-2 rounded-xl p-1.5"
            style={{
              backgroundColor: 'var(--bg-canvas)',
            }}
          >
            <input
              ref={inputRef}
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                lang === 'hi' ? 'पात्रता या नियमों पर प्रश्न पूछें...' : 'Ask about rules, gaps, or documents...'
              }
              className="min-w-0 flex-1 bg-transparent px-2.5 py-1.5 text-xs outline-none sm:text-sm"
              style={{ color: 'var(--text-primary)' }}
              aria-label={lang === 'hi' ? 'सहायता प्रश्न लिखें' : 'Ask a help question'}
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="press-tactile gemini-send-button inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg disabled:opacity-45 cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
              aria-label={lang === 'hi' ? 'भेजें' : 'Send question'}
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      </aside>
    </>
  );
}
