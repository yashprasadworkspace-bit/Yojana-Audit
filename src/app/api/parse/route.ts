import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import type { UserProfile } from '@/lib/types';

const ProfileSchema = z.object({
  state: z.string().default('Delhi'),
  age: z.number().min(5).max(100).default(16),
  annualIncomeInr: z.number().min(0).default(200000),
  category: z.enum(['General', 'OBC', 'SC', 'ST', 'EWS', 'Minority']).default('General'),
  gender: z.enum(['Any', 'Male', 'Female', 'Other']).default('Any'),
  educationLevel: z
    .enum(['Class 9-10', 'Class 11-12', 'Undergraduate', 'Postgraduate', 'Diploma/ITI'])
    .default('Class 11-12'),
  marksPercent: z.number().min(0).max(100).optional(),
});

function stripMarkdownCodeFence(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced?.[1].trim() ?? trimmed;
}

export async function POST(req: Request) {
  try {
    const { text } = await req.json();
    if (!text || typeof text !== 'string' || !text.trim()) {
      return NextResponse.json({ error: 'Input text is required' }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY not configured. Use Quick Form or Demo Presets.' },
        { status: 503 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: `Extract a student/citizen profile from this English or Hindi sentence for Indian scholarship eligibility matching.
Return ONLY valid JSON matching these exact keys:
- state (string, e.g. "Delhi", "Maharashtra", "Jharkhand", "Uttar Pradesh")
- age (number)
- annualIncomeInr (number, in INR per year; e.g. "2 lakh" = 200000)
- category ("General" | "OBC" | "SC" | "ST" | "EWS" | "Minority")
- gender ("Any" | "Male" | "Female" | "Other")
- educationLevel ("Class 9-10" | "Class 11-12" | "Undergraduate" | "Postgraduate" | "Diploma/ITI")
- marksPercent (number, optional; omit if not mentioned)

User text: "${text}"`,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const responseText = response.text?.trim();
    if (!responseText) {
      throw new Error('Gemini returned an empty profile response');
    }

    const raw = JSON.parse(stripMarkdownCodeFence(responseText));
    const validated = ProfileSchema.safeParse(raw);

    if (!validated.success) {
      return NextResponse.json(
        { error: 'Could not extract valid profile fields', details: validated.error.flatten() },
        { status: 422 }
      );
    }

    const profile: UserProfile = validated.data;
    return NextResponse.json({ profile });
  } catch (err) {
    console.error("[/api/parse error]:", err);
    return NextResponse.json(
      { error: 'AI parsing failed. Please use the Quick Form or Demo Presets.' },
      { status: 500 }
    );
  }
}
