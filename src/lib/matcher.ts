import { MatchResult, SchemeRule, UserProfile } from './types';

const STALE_AFTER_DAYS = 180;

function isRuleStale(lastVerified: string, nowMs: number): boolean {
  const verifiedDate = new Date(lastVerified);
  if (Number.isNaN(verifiedDate.getTime())) return true;
  const diffDays = (nowMs - verifiedDate.getTime()) / (1000 * 60 * 60 * 24);
  return diffDays > STALE_AFTER_DAYS;
}

export function evaluateScheme(
  profile: UserProfile,
  scheme: SchemeRule,
  nowMs: number = Date.now()
): MatchResult {
  const passedRules: string[] = [];
  const failedRules: string[] = [];
  const missingFields: string[] = [];
  const { rules } = scheme;

  // State / Domicile check
  if (rules.states && rules.states.length > 0) {
    if (rules.states.includes(profile.state)) {
      passedRules.push(`Domicile: ${profile.state}`);
    } else {
      failedRules.push(
        `State mismatch: requires ${rules.states.join(', ')} (you selected ${profile.state})`
      );
    }
  } else {
    passedRules.push('All-India scheme (no state restriction)');
  }

  // Annual income cap check
  if (rules.maxIncomeInr !== undefined) {
    if (profile.annualIncomeInr <= rules.maxIncomeInr) {
      passedRules.push(
        `Income ₹${profile.annualIncomeInr.toLocaleString('en-IN')} ≤ ₹${rules.maxIncomeInr.toLocaleString('en-IN')}`
      );
    } else {
      const gap = profile.annualIncomeInr - rules.maxIncomeInr;
      failedRules.push(
        `Income exceeds cap by ₹${gap.toLocaleString('en-IN')} (max ₹${rules.maxIncomeInr.toLocaleString('en-IN')})`
      );
    }
  }

  // Age check
  if (rules.minAge !== undefined && profile.age < rules.minAge) {
    failedRules.push(`Age ${profile.age} is below minimum ${rules.minAge}`);
  }
  if (rules.maxAge !== undefined && profile.age > rules.maxAge) {
    failedRules.push(`Age ${profile.age} exceeds maximum ${rules.maxAge}`);
  }

  // Category check
  if (rules.allowedCategories && rules.allowedCategories.length > 0) {
    if (rules.allowedCategories.includes(profile.category)) {
      passedRules.push(`Category matches: ${profile.category}`);
    } else {
      failedRules.push(
        `Category mismatch: open to ${rules.allowedCategories.join(', ')}`
      );
    }
  }

  // Gender check
  if (rules.gender && rules.gender !== 'Any') {
    if (profile.gender === rules.gender) {
      passedRules.push(`Gender matches: ${profile.gender}`);
    } else {
      failedRules.push(`Restricted to ${rules.gender} applicants`);
    }
  }

  // Education level check
  if (rules.educationLevels && rules.educationLevels.length > 0) {
    if (rules.educationLevels.includes(profile.educationLevel)) {
      passedRules.push(`Education level matches: ${profile.educationLevel}`);
    } else {
      failedRules.push(`Requires: ${rules.educationLevels.join(', ')}`);
    }
  }

  // Minimum marks check (triggers NEEDS_CHECK if omitted)
  if (rules.minMarksPercent !== undefined) {
    if (profile.marksPercent === undefined) {
      missingFields.push(
        `Previous exam percentage (needs ≥ ${rules.minMarksPercent}%)`
      );
    } else if (profile.marksPercent >= rules.minMarksPercent) {
      passedRules.push(
        `Marks ${profile.marksPercent}% ≥ ${rules.minMarksPercent}%`
      );
    } else {
      failedRules.push(
        `Marks ${profile.marksPercent}% is ${rules.minMarksPercent - profile.marksPercent}% below ${rules.minMarksPercent}% cutoff`
      );
    }
  }

  let status: MatchResult['status'] = 'ELIGIBLE';
  if (failedRules.length > 0) {
    status = 'NOT_ELIGIBLE';
  } else if (missingFields.length > 0) {
    status = 'NEEDS_CHECK';
  }

  return {
    scheme,
    status,
    passedRules,
    failedRules,
    missingFields,
    isStale: isRuleStale(scheme.lastVerified, nowMs),
  };
}

export function matchAllSchemes(
  profile: UserProfile,
  schemes: SchemeRule[],
  nowMs?: number
): MatchResult[] {
  const referenceNowMs = nowMs ?? Date.now();
  return schemes.map((scheme) => evaluateScheme(profile, scheme, referenceNowMs));
}
