import { GoogleGenAI, Type } from '@google/genai';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { parseProfileOffline } from '@/lib/offlineParser';
import type { Category, EducationLevel, Gender, UserProfile } from '@/lib/types';

export const maxDuration = 30;

const categories: Category[] = ['General', 'OBC', 'SC', 'ST', 'EWS', 'Minority'];
const genders: Gender[] = ['Any', 'Male', 'Female', 'Other'];
const educationLevels: EducationLevel[] = [
  'Class 9-10',
  'Class 11-12',
  'Undergraduate',
  'Postgraduate',
  'Diploma/ITI',
];

const ProfileSchema = z.object({
  state: z.string().trim().min(1).optional(),
  age: z.number().min(5).max(100).optional(),
  annualIncomeInr: z.number().min(0).optional(),
  category: z.enum(categories).optional(),
  gender: z.enum(genders).optional(),
  educationLevel: z.enum(educationLevels).optional(),
  marksPercent: z.number().min(0).max(100).optional(),
});

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    state: { type: Type.STRING, nullable: true },
    age: { type: Type.NUMBER, nullable: true },
    annualIncomeInr: { type: Type.NUMBER, nullable: true },
    category: { type: Type.STRING, enum: categories, nullable: true },
    gender: { type: Type.STRING, enum: genders, nullable: true },
    educationLevel: { type: Type.STRING, enum: educationLevels, nullable: true },
    marksPercent: { type: Type.NUMBER, nullable: true },
  },
};

const stateNames = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

const stateAliases: Record<string, string> = {
  up: 'Uttar Pradesh',
  orissa: 'Odisha',
  uk: 'Uttarakhand',
  pondicherry: 'Puducherry',
  'j&k': 'Jammu and Kashmir',
};

function stripMarkdownFences(text: string): string {
  return text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
}

function parseFirstJsonObject(text: string): unknown {
  const cleaned = stripMarkdownFences(text);
  const start = cleaned.indexOf('{');
  if (start < 0) return undefined;

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < cleaned.length; index += 1) {
    const character = cleaned[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === '"') inString = false;
      continue;
    }

    if (character === '"') inString = true;
    else if (character === '{') depth += 1;
    else if (character === '}') {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(cleaned.slice(start, index + 1)) as unknown;
        } catch {
          return undefined;
        }
      }
    }
  }

  return undefined;
}

function canonicalState(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().toLocaleLowerCase();
  if (!normalized) return undefined;
  if (stateAliases[normalized]) return stateAliases[normalized];
  return stateNames.find((state) => state.toLocaleLowerCase() === normalized) ?? value.trim();
}

function normalizeDigits(value: string): string {
  return value.replace(/[०-९]/g, (digit) => String('०१२३४५६७८९'.indexOf(digit)));
}

function parseNumber(value: unknown, unit: 'income' | 'plain'): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string') return undefined;

  const normalized = normalizeDigits(value).replace(/,/g, '').trim().toLocaleLowerCase();
  const amount = normalized.match(/-?\d+(?:\.\d+)?/);
  if (!amount) return undefined;

  const number = Number(amount[0]);
  if (!Number.isFinite(number)) return undefined;
  if (unit === 'income') {
    if (/(?:lakh|lakhs|lac|lacs|लाख|\bl\b)/i.test(normalized)) return Math.round(number * 100000);
    if (/(?:thousand|हजार|हज़ार|\bk\b)/i.test(normalized)) return Math.round(number * 1000);
  }
  return number;
}

function canonicalCategory(value: unknown): Category | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().toLocaleLowerCase();
  const aliases: Record<string, Category> = {
    gen: 'General',
    unreserved: 'General',
    सामान्य: 'General',
    sc: 'SC',
    'scheduled caste': 'SC',
    दलित: 'SC',
    'अनुसूचित जाति': 'SC',
    st: 'ST',
    'scheduled tribe': 'ST',
    आदिवासी: 'ST',
    'अनुसूचित जनजाति': 'ST',
    obc: 'OBC',
    'other backward class': 'OBC',
    'other backward classes': 'OBC',
    ओबीसी: 'OBC',
    'पिछड़ा वर्ग': 'OBC',
    ews: 'EWS',
    'economically weaker section': 'EWS',
    ईडब्ल्यूएस: 'EWS',
    minority: 'Minority',
    अल्पसंख्यक: 'Minority',
  };
  return categories.find((category) => category.toLocaleLowerCase() === normalized) ?? aliases[normalized];
}

function canonicalGender(value: unknown): Gender | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().toLocaleLowerCase();
  const aliases: Record<string, Gender> = {
    any: 'Any',
    male: 'Male',
    man: 'Male',
    boy: 'Male',
    पुरुष: 'Male',
    female: 'Female',
    woman: 'Female',
    girl: 'Female',
    महिला: 'Female',
    अन्य: 'Other',
    other: 'Other',
    'non-binary': 'Other',
    transgender: 'Other',
  };
  return genders.find((gender) => gender.toLocaleLowerCase() === normalized) ?? aliases[normalized];
}

function canonicalEducation(value: unknown): EducationLevel | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().toLocaleLowerCase().replace(/[.]/g, '');
  const exact = educationLevels.find((level) => level.toLocaleLowerCase() === normalized);
  if (exact) return exact;
  if (/\b(ug|undergraduate|btech|be|bsc|ba|bcom|bca|bba|college|degree)\b/i.test(normalized) || /स्नातक|बीटेक|बीएससी|कॉलेज/.test(normalized)) {
    return 'Undergraduate';
  }
  if (/\b(pg|postgraduate|post graduate|mtech|msc|ma|mba|mca|masters?)\b/i.test(normalized) || /स्नातकोत्तर|एमए|एमटेक/.test(normalized)) {
    return 'Postgraduate';
  }
  if (/\b(diploma|polytechnic|iti)\b/i.test(normalized) || /डिप्लोमा|पॉलिटेक्निक/.test(normalized)) {
    return 'Diploma/ITI';
  }
  if (/\b(class\s*(11|12)|11th|12th|intermediate|hsc)\b/i.test(normalized) || /कक्षा\s*(11|12)|12वीं|11वीं|इंटर/.test(normalized)) {
    return 'Class 11-12';
  }
  if (/\b(class\s*(9|10)|9th|10th|matric|ssc|high school)\b/i.test(normalized) || /कक्षा\s*(9|10)|10वीं|9वीं/.test(normalized)) {
    return 'Class 9-10';
  }
  return undefined;
}

function normalizeProfile(raw: unknown): Partial<UserProfile> {
  const parsed = typeof raw === 'string' ? parseFirstJsonObject(raw) : raw;
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};

  const record = parsed as Record<string, unknown>;
  const profile: Partial<UserProfile> = {};
  const state = canonicalState(record.state);
  const age = parseNumber(record.age, 'plain');
  const income = parseNumber(record.annualIncomeInr, 'income');
  const category = canonicalCategory(record.category);
  const gender = canonicalGender(record.gender);
  const educationLevel = canonicalEducation(record.educationLevel);
  const marks = parseNumber(record.marksPercent, 'plain');

  if (state) profile.state = state;
  if (age !== undefined && age >= 5 && age <= 100) profile.age = age;
  if (income !== undefined && income >= 0) profile.annualIncomeInr = income;
  if (category) profile.category = category;
  if (gender) profile.gender = gender;
  if (educationLevel) profile.educationLevel = educationLevel;
  if (marks !== undefined && marks >= 0 && marks <= 100) profile.marksPercent = marks;

  return profile;
}

function fallbackExtractProfile(text: string): Partial<UserProfile> {
  const profile = normalizeProfile(parseProfileOffline(text));
  const normalizedText = normalizeDigits(text);

  if (!profile.state) {
    const lowerText = normalizedText.toLocaleLowerCase();
    const state = stateNames.find((name) =>
      new RegExp(`(^|[^\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'iu').test(lowerText)
    );
    if (state) profile.state = state;
    else {
      const alias = Object.entries(stateAliases).find(([name]) =>
        new RegExp(`(^|[^\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'iu').test(lowerText)
      );
      if (alias) profile.state = alias[1];
    }
  }

  if (profile.age === undefined) {
    const ageMatch =
      normalizedText.match(/(?:\bage\b|\baged\b|\b(?:i am|am)\b|उम्र|आयु)\s*[:=]?\s*(\d{1,3})/i) ??
      normalizedText.match(/(\d{1,3})\s*(?:years?\s+old|वर्ष\s+का|साल\s+का)/i);
    const age = parseNumber(ageMatch?.[1], 'plain');
    if (age !== undefined && age >= 5 && age <= 100) profile.age = age;
  }

  if (profile.annualIncomeInr === undefined) {
    const incomeMatch = normalizedText.match(
      /(?:annual\s+income|income|आय|कमाई)[^0-9०-९]{0,24}([\d०-९][\d०-९,.]*(?:\s*(?:lakh|lakhs|lac|lacs|l|k|thousand|लाख|हजार|हज़ार))?)/i
    );
    const income = parseNumber(incomeMatch?.[1], 'income');
    if (income !== undefined && income >= 0) profile.annualIncomeInr = income;
  }

  return profile;
}

function fallbackResponse(text: string) {
  return NextResponse.json({ profile: fallbackExtractProfile(text), source: 'fallback' });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Input text is required' }, { status: 400 });
  }

  const text =
    typeof body === 'object' && body !== null && 'text' in body && typeof body.text === 'string'
      ? body.text.trim()
      : '';
  if (!text) {
    return NextResponse.json({ error: 'Input text is required' }, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return fallbackResponse(text);

  try {
    const ai = new GoogleGenAI({ apiKey });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8500);
    let response: Awaited<ReturnType<typeof ai.models.generateContent>>;
    try {
      response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: `Extract the student's profile from this text: ${text}`,
        config: {
          abortSignal: controller.signal,
          systemInstruction:
            'Extract only profile details explicitly stated by the user. The user may write in English or Hindi. Do not infer missing values; return null for unmentioned fields.',
          responseMimeType: 'application/json',
          responseSchema,
        },
      });
    } finally {
      clearTimeout(timeout);
    }

    const rawResponse = response.text ? parseFirstJsonObject(response.text) : undefined;
    const aiProfile = normalizeProfile(rawResponse);
    const validated = ProfileSchema.safeParse(aiProfile);
    const validAiProfile = validated.success ? validated.data : {};
    const validFields = [
      'state',
      'age',
      'annualIncomeInr',
      'category',
      'gender',
      'educationLevel',
      'marksPercent',
    ];
    const hasInvalidFields =
      typeof rawResponse === 'object' &&
      rawResponse !== null &&
      !Array.isArray(rawResponse) &&
      Object.entries(rawResponse).some(
        ([key, value]) =>
          !validFields.includes(key) ||
          (value !== null && validAiProfile[key as keyof UserProfile] === undefined)
      );
    const validAiOutput =
      typeof rawResponse === 'object' &&
      rawResponse !== null &&
      !Array.isArray(rawResponse) &&
      Object.keys(validAiProfile).length > 0 &&
      !hasInvalidFields;
    const fallbackProfile = fallbackExtractProfile(text);
    const profile: Partial<UserProfile> = { ...fallbackProfile, ...validAiProfile };
    const usedFallback = Object.keys(fallbackProfile).some(
      (key) => validAiProfile[key as keyof UserProfile] === undefined
    );

    return NextResponse.json({
      profile,
      source: !validAiOutput || usedFallback ? 'fallback' : 'gemini',
    });
  } catch (err) {
    console.error("[/api/parse error]:", err);
    return fallbackResponse(text);
  }
}
