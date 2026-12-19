import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { NextResponse } from 'next/server';
import { z } from 'zod';

const HelpContextSchema = z
  .object({
    profile: z.record(z.string(), z.unknown()).optional(),
    activeTab: z.enum(['ELIGIBLE', 'NEEDS_CHECK', 'NOT_ELIGIBLE']).optional(),
    offlineMode: z.boolean().optional(),
    lang: z.enum(['en', 'hi']).optional(),
  })
  .partial();

const HelpRequestSchema = z.object({
  question: z.string().trim().min(1).max(2000),
  context: z.unknown().optional(),
});

function fallbackReply(lang: 'en' | 'hi'): string {
  return lang === 'hi'
    ? 'Gemini सहायता अभी उपलब्ध नहीं है। ऑफ़लाइन मार्गदर्शन, प्रोफ़ाइल फ़िल्टर या डेमो प्रीसेट का उपयोग करें और आधिकारिक पोर्टल पर जानकारी सत्यापित करें।'
    : 'Gemini help is unavailable right now. Use Offline Mode, profile filters, or Demo Presets, and verify scheme details on the official portal.';
}

function errorResponse(
  lang: 'en' | 'hi',
  status: number,
  code: string,
  message: string,
  details?: unknown
) {
  return NextResponse.json(
    {
      reply: fallbackReply(lang),
      error: {
        code,
        message,
        ...(process.env.NODE_ENV === 'development' && details !== undefined ? { details } : {}),
      },
    },
    { status }
  );
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  const logError = (statusOrErr: unknown) => {
    console.error("[/api/help]:", statusOrErr, { latencyMs: Date.now() - startedAt });
  };

  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    logError({ status: 400, message: 'Invalid JSON request body', error });
    return errorResponse('en', 400, 'INVALID_JSON', 'Please send a valid help question.', error);
  }

  const parsed = HelpRequestSchema.safeParse(body);
  if (!parsed.success) {
    const details = parsed.error.flatten();
    logError({ status: 400, message: 'Invalid help question', details });
    return errorResponse(
      'en',
      400,
      'INVALID_QUESTION',
      'Please enter a help question up to 2000 characters.',
      details
    );
  }

  const contextResult =
    parsed.data.context === undefined ? undefined : HelpContextSchema.safeParse(parsed.data.context);
  const context = contextResult?.success ? contextResult.data : undefined;
  if (contextResult && !contextResult.success) {
    console.warn("[/api/help]:", {
      message: 'Ignoring invalid optional audit context',
      details: contextResult.error.flatten(),
      latencyMs: Date.now() - startedAt,
    });
  }

  const { question } = parsed.data;
  const lang = context?.lang ?? 'en';
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const message = 'GEMINI_API_KEY is not configured.';
    logError({ status: 503, message });
    return errorResponse(lang, 503, 'GEMINI_API_KEY_MISSING', message);
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: `You are a concise support guide for the YojanaAudit scholarship eligibility interface.
Answer in ${lang === 'hi' ? 'Hindi' : 'English'}. Explain the interface and general scholarship eligibility concepts, but do not claim to make official decisions. Recommend checking the relevant official portal for final details. Never request Aadhaar, bank, or phone details.

Audit context: ${JSON.stringify(context ?? {})}

User question: ${question}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      const message = 'Gemini returned an empty reply.';
      logError({ status: 502, message });
      return errorResponse(lang, 502, 'EMPTY_GEMINI_REPLY', message);
    }

    return NextResponse.json({ reply });
  } catch (error) {
    logError(error);
    const message = error instanceof Error ? error.message : 'Gemini request failed.';
    return errorResponse(lang, 502, 'GEMINI_REQUEST_FAILED', message, error);
  }
}
