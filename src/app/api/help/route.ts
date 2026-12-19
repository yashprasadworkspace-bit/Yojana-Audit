import { GoogleGenAI } from '@google/genai';
import { NextResponse } from 'next/server';
import { z } from 'zod';

const HelpRequestSchema = z.object({
  question: z.string().trim().min(1).max(2000),
  context: z
    .object({
      profile: z.record(z.string(), z.unknown()).optional(),
      activeTab: z.enum(['ELIGIBLE', 'NEEDS_CHECK', 'NOT_ELIGIBLE']).optional(),
      offlineMode: z.boolean().optional(),
      lang: z.enum(['en', 'hi']).optional(),
    })
    .optional(),
});

function fallbackReply(lang: 'en' | 'hi'): string {
  return lang === 'hi'
    ? 'Gemini सहायता अभी उपलब्ध नहीं है। ऑफ़लाइन मार्गदर्शन, प्रोफ़ाइल फ़िल्टर या डेमो प्रीसेट का उपयोग करें और आधिकारिक पोर्टल पर जानकारी सत्यापित करें।'
    : 'Gemini help is unavailable right now. Use Offline Mode, profile filters, or Demo Presets, and verify scheme details on the official portal.';
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { reply: 'Please send a valid help question.' },
      { status: 400 }
    );
  }

  const parsed = HelpRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { reply: 'Please enter a help question up to 2000 characters.' },
      { status: 400 }
    );
  }

  const { question, context } = parsed.data;
  const lang = context?.lang ?? 'en';
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({ reply: fallbackReply(lang) }, { status: 503 });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: `You are a concise support guide for the YojanaAudit scholarship eligibility interface.
Answer in ${lang === 'hi' ? 'Hindi' : 'English'}. Explain the interface and general scholarship eligibility concepts, but do not claim to make official decisions. Recommend checking the relevant official portal for final details. Never request Aadhaar, bank, or phone details.

Audit context: ${JSON.stringify(context ?? {})}

User question: ${question}`,
    });

    const reply = response.text?.trim();
    if (!reply) {
      return NextResponse.json({ reply: fallbackReply(lang) }, { status: 502 });
    }

    return NextResponse.json({ reply });
  } catch (error) {
    console.error('[/api/help error]:', error);
    return NextResponse.json({ reply: fallbackReply(lang) }, { status: 502 });
  }
}
