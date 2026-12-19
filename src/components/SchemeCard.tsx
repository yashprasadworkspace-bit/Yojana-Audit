import type { CSSProperties } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  HelpCircle,
  XCircle,
} from 'lucide-react';
import type { MatchResult } from '@/lib/types';

interface SchemeCardProps {
  result: MatchResult;
  lang: 'en' | 'hi';
  index: number;
  checkedDocs: Record<string, boolean>;
  onToggleDoc: (schemeId: string, docKey: string) => void;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return 'gov.in';
  }
}

export function SchemeCard({
  result,
  lang,
  index,
  checkedDocs,
  onToggleDoc,
}: SchemeCardProps) {
  const { scheme, status, isStale } = result;
  const docs = scheme.requiredDocs;
  const auditTrail = [
    ...result.passedRules.map((detail, index) => ({
      field: `passed-${index}`,
      label: 'Passed',
      labelHi: 'सफल',
      status: 'pass' as const,
      detail,
      detailHi: detail,
    })),
    ...result.failedRules.map((detail, index) => ({
      field: `failed-${index}`,
      label: 'Failed',
      labelHi: 'असफल',
      status: 'fail' as const,
      detail,
      detailHi: detail,
    })),
    ...result.missingFields.map((detail, index) => ({
      field: `missing-${index}`,
      label: 'Needs check',
      labelHi: 'जाँच आवश्यक',
      status: 'missing' as const,
      detail,
      detailHi: detail,
    })),
  ];
  const completedCount = docs.reduce((acc, doc) => {
    return acc + (checkedDocs[`${scheme.id}::${doc}`] ? 1 : 0);
  }, 0);
  const progressPct = docs.length > 0 ? Math.round((completedCount / docs.length) * 100) : 0;

  const statusTone =
    status === 'ELIGIBLE'
      ? {
          label: lang === 'hi' ? 'पात्र' : 'Eligible',
          color: 'var(--status-eligible)',
          bg: 'var(--status-eligible-bg)',
          border: 'var(--status-eligible-border)',
        }
      : status === 'NEEDS_CHECK'
        ? {
            label: lang === 'hi' ? 'जाँच आवश्यक' : 'Needs Check',
            color: 'var(--status-check)',
            bg: 'var(--status-check-bg)',
            border: 'var(--status-check-border)',
          }
        : {
            label: lang === 'hi' ? 'अपात्र' : 'Not Eligible',
            color: 'var(--status-fail)',
            bg: 'var(--status-fail-bg)',
            border: 'var(--status-fail-border)',
          };

  const animStyle: CSSProperties = {
    ['--stagger-delay' as string]: `${Math.min(index * 35, 280)}ms`,
    backgroundColor: 'var(--bg-surface)',
    borderColor: 'var(--border-hairline)',
    boxShadow: 'var(--shadow-card)',
  };

  return (
    <article
      className="animate-card-enter theme-surface flex h-full flex-col rounded-2xl border p-5"
      style={animStyle}
    >
      {/* Top quiet unboxed metadata row */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex flex-wrap items-center gap-2 text-xs font-medium"
          style={{ color: 'var(--text-muted)' }}
        >
          <span
            style={{ color: statusTone.color }}
            className="font-semibold"
          >
            {statusTone.label}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {scheme.level === 'Central'
              ? lang === 'hi'
                ? 'केंद्र सरकार'
                : 'Central'
              : lang === 'hi'
                ? 'राज्य सरकार'
                : 'State'}
          </span>
          {scheme.rules.states && scheme.rules.states.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{scheme.rules.states[0]}</span>
            </>
          )}
        </div>

        {isStale && (
          <div
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0"
            style={{
              color: 'var(--status-check)',
              backgroundColor: 'var(--status-check-bg)',
              borderColor: 'var(--status-check-border)',
            }}
            title={
              lang === 'hi'
                ? `अंतिम सत्यापन: ${scheme.lastVerified}`
                : `Last verified on ${scheme.lastVerified}`
            }
          >
            <AlertTriangle className="h-3 w-3 shrink-0" />
            <span>{lang === 'hi' ? 'पुनः सत्यापन आवश्यक' : 'Needs Re-verification'}</span>
          </div>
        )}
      </div>

      {/* Scheme title & department */}
      <h3
        className="text-lg font-semibold leading-snug tracking-tight"
        style={{ color: 'var(--text-primary)' }}
      >
        {scheme.name}
      </h3>
      <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
        {lang === 'hi'
          ? scheme.level === 'Central'
            ? 'केंद्र सरकार'
            : 'राज्य सरकार'
          : scheme.level === 'Central'
            ? 'Government of India'
            : 'State Government'}
      </p>

      {/* Highlighted benefit line */}
      <div
        className="theme-surface mt-4 rounded-xl border px-3.5 py-2.5 text-sm font-medium leading-relaxed"
        style={{
          backgroundColor: 'var(--accent-soft)',
          borderColor: 'var(--accent-border)',
          color: 'var(--text-primary)',
        }}
      >
        {scheme.benefitSummary}
      </div>

      {/* Deterministic Audit Trail */}
      <div className="mt-4">
        <div
          className="mb-2 flex items-center justify-between text-xs font-medium"
          style={{ color: 'var(--text-muted)' }}
        >
          <span>{lang === 'hi' ? 'नियम ऑडिट विवरण' : 'Rule Audit Trail'}</span>
          <span className="font-mono tabular-nums">
            {result.passedRules.length}/{auditTrail.length}
          </span>
        </div>
        <div
          className="divide-y border-t border-b"
          style={{
            borderColor: 'var(--border-hairline)',
          }}
        >
          {auditTrail.map((item) => {
            const Icon =
              item.status === 'pass'
                ? CheckCircle2
                : item.status === 'fail'
                  ? XCircle
                  : HelpCircle;
            const iconColor =
              item.status === 'pass'
                ? 'var(--status-eligible)'
                : item.status === 'fail'
                  ? 'var(--status-fail)'
                  : 'var(--status-check)';
            return (
              <div
                key={`${scheme.id}-${item.field}`}
                className="flex items-start justify-between gap-3 py-2 text-xs"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <span className="flex items-center gap-2 font-medium shrink-0" style={{ color: 'var(--text-primary)' }}>
                  <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: iconColor }} />
                  <span>{lang === 'hi' ? item.labelHi : item.label}</span>
                </span>
                <span
                  className="text-right font-mono tabular-nums leading-snug"
                  style={{
                    color: item.status === 'fail' ? 'var(--status-fail)' : item.status === 'missing' ? 'var(--status-check)' : 'var(--text-muted)',
                  }}
                >
                  {lang === 'hi' ? item.detailHi : item.detail}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive Document Checklist */}
      <div className="mt-4 flex-1">
        <div className="mb-2 flex items-center justify-between gap-3 text-xs">
          <span className="font-medium" style={{ color: 'var(--text-muted)' }}>
            {lang === 'hi' ? 'दस्तावेज़ सूची' : 'Documents'}
          </span>
          <span
            className="font-mono text-[11px] font-medium tabular-nums"
            style={{ color: completedCount === docs.length ? 'var(--status-eligible)' : 'var(--text-muted)' }}
          >
            {completedCount}/{docs.length} {lang === 'hi' ? 'तैयार' : 'ready'}
          </span>
        </div>

        {/* Sleek mini progress bar */}
        <div
          className="mb-3 h-1 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          <div
            className="h-full rounded-full transition-[width,background-color] duration-300"
            style={{
              width: `${progressPct}%`,
              backgroundColor:
                completedCount === docs.length ? 'var(--status-eligible)' : 'var(--accent)',
            }}
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {docs.map((docEn) => {
            const docKey = `${scheme.id}::${docEn}`;
            const isChecked = Boolean(checkedDocs[docKey]);
            const label = docEn;
            return (
              <button
                key={docKey}
                type="button"
                onClick={() => onToggleDoc(scheme.id, docEn)}
                aria-pressed={isChecked}
                className="press-tactile inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                style={{
                  backgroundColor: isChecked ? 'var(--status-eligible-bg)' : 'var(--bg-subtle)',
                  borderColor: isChecked ? 'var(--status-eligible-border)' : 'var(--border-hairline)',
                  color: isChecked ? 'var(--status-eligible)' : 'var(--text-primary)',
                }}
              >
                <span
                  className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border"
                  style={{
                    borderColor: isChecked ? 'var(--status-eligible)' : 'var(--border-strong)',
                    backgroundColor: isChecked ? 'var(--status-eligible)' : 'transparent',
                  }}
                >
                  {isChecked && <Check className="h-2.5 w-2.5 text-white dark:text-[#090d16]" strokeWidth={3} />}
                </span>
                <span className={isChecked ? 'line-through opacity-85' : undefined}>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer provenance & Official Portal CTA */}
      <div
        className="mt-5 flex items-center justify-between gap-3 border-t pt-4"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <span
          className="truncate font-mono text-[11px] tabular-nums"
          style={{ color: 'var(--text-muted)' }}
          title={scheme.sourceUrl}
        >
          {getHostname(scheme.sourceUrl)} · {scheme.lastVerified}
        </span>

        <a
          href={scheme.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="press-tactile inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
          style={{
            backgroundColor: 'var(--accent)',
            borderColor: 'var(--accent)',
            color: 'var(--accent-contrast)',
          }}
        >
          <span>{lang === 'hi' ? 'आधिकारिक पोर्टल' : 'Official Portal'}</span>
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
        </a>
      </div>
    </article>
  );
}
