export type Category = 'General' | 'OBC' | 'SC' | 'ST' | 'EWS' | 'Minority';
export type Gender = 'Any' | 'Male' | 'Female' | 'Other';
export type EducationLevel =
  | 'Class 9-10'
  | 'Class 11-12'
  | 'Undergraduate'
  | 'Postgraduate'
  | 'Diploma/ITI';

export interface UserProfile {
  state: string;
  age: number;
  annualIncomeInr: number;
  category: Category;
  gender: Gender;
  educationLevel: EducationLevel;
  marksPercent?: number;
}

export interface SchemeRule {
  id: string;
  name: string;
  level: 'Central' | 'State';
  benefitSummary: string;
  sourceUrl: string;
  lastVerified: string; // YYYY-MM-DD
  requiredDocs: string[];
  rules: {
    states?: string[]; // empty or omitted = All India
    maxIncomeInr?: number;
    minAge?: number;
    maxAge?: number;
    allowedCategories?: Category[];
    gender?: Gender;
    educationLevels?: EducationLevel[];
    minMarksPercent?: number;
  };
}

export type MatchStatus = 'ELIGIBLE' | 'NEEDS_CHECK' | 'NOT_ELIGIBLE';

export interface MatchResult {
  scheme: SchemeRule;
  status: MatchStatus;
  passedRules: string[];
  failedRules: string[];
  missingFields: string[];
  isStale: boolean;
}
