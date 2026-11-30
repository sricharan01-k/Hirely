import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { llmFailed } from '../middleware/errors.js';

const SYSTEM_PROMPT =
  'You extract one field from a short spoken answer in Telugu, Hindi, English or a mix. Return only JSON {"value": ..., "confidence": 0-1}. If unsure, return {"value": null, "confidence": 0}. Do not guess.';

const ALLOWED_VALUES: Record<string, string | string[]> = {
  work: ['security', 'driver', 'cook', 'helper', 'delivery'],
  years: 'integer 0-60',
  area: ['Gachibowli', 'Madhapur', 'Kukatpally', 'Ameerpet', 'Secunderabad', 'LB Nagar', 'Uppal', 'Hitech City'],
  yesno: ['yes', 'no', 'next', 'stop'],
};

const responseSchema = z.object({
  value: z.union([z.string(), z.number(), z.null()]),
  confidence: z.number().min(0).max(1),
});

export interface ExtractResult {
  value: string | number | null;
  confidence: number;
}

export async function extractField(
  language: string,
  step: string,
  transcript: string,
  apiKey: string | undefined,
  model: string,
  timeoutMs: number,
): Promise<ExtractResult> {
  if (!apiKey) {
    throw llmFailed();
  }

  const ai = new GoogleGenAI({ apiKey });

  const userContent = JSON.stringify({
    language,
    step,
    allowed_values: ALLOWED_VALUES[step] ?? [],
    transcript,
  });

  const abortController = new AbortController();
  const timeoutHandle = setTimeout(() => abortController.abort(), timeoutMs);

  try {
    const response = await ai.models.generateContent({
      model,
      systemInstruction: SYSTEM_PROMPT,
      contents: [{ role: 'user', parts: [{ text: userContent }] }],
      config: {
        temperature: 0,
        maxOutputTokens: 100,
      },
    });

    clearTimeout(timeoutHandle);

    const text = response.text?.trim() ?? '';

    // Strip markdown code fences if present
    const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();

    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      return { value: null, confidence: 0 };
    }

    const validated = responseSchema.safeParse(parsed);
    if (!validated.success) {
      return { value: null, confidence: 0 };
    }

    return { value: validated.data.value, confidence: validated.data.confidence };
  } catch (err: unknown) {
    clearTimeout(timeoutHandle);
    if (err instanceof Error && err.name === 'AbortError') {
      throw llmFailed();
    }
    // Re-throw AppError (llmFailed) as-is
    if (err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === 'LLM_FAILED') {
      throw err;
    }
    throw llmFailed();
  }
}
