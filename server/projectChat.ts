import { GoogleGenAI } from '@google/genai';
import { answerFromProjectContext } from './localProjectAnswer.js';

interface ChatTurnInput {
  role: 'user' | 'assistant';
  text: string;
}

export interface ProjectChatResult {
  status: number;
  body: Record<string, unknown>;
}

const MAX_QUESTION_LEN = 2000;
const MAX_CONTEXT_LEN = 120000;
const MAX_HISTORY_TURNS = 12;

function getGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const isVertexKey =
    apiKey.startsWith('AQ.') || process.env.GOOGLE_GENAI_USE_VERTEXAI === 'true';
  return new GoogleGenAI({
    apiKey,
    ...(isVertexKey ? { vertexai: true } : {}),
  });
}

async function callOpenAICompatibleChat(params: {
  systemInstruction: string;
  history: ChatTurnInput[];
  question: string;
}): Promise<string | null> {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const openrouterKey = process.env.OPENROUTER_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  const endpoint = groqKey
    ? 'https://api.groq.com/openai/v1/chat/completions'
    : openrouterKey
    ? 'https://openrouter.ai/api/v1/chat/completions'
    : openaiKey
    ? 'https://api.openai.com/v1/chat/completions'
    : '';

  const apiKey = groqKey || openrouterKey || openaiKey;
  if (!endpoint || !apiKey) return null;

  const model =
    process.env.AI_MODEL?.trim() ||
    (groqKey
      ? 'llama-3.3-70b-versatile'
      : openrouterKey
      ? 'google/gemini-2.5-flash'
      : 'gpt-4o-mini');

  const messages = [
    { role: 'system', content: params.systemInstruction },
    ...params.history.map((turn) => ({
      role: turn.role,
      content: turn.text,
    })),
    { role: 'user', content: params.question },
  ];

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.2,
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`OpenAI-compatible upstream ${resp.status}: ${errText.slice(0, 200)}`);
  }

  const data = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() || null;
}

function buildSystemInstruction(
  projectCode: string,
  projectName: string,
  projectContext: string
): string {
  return [
    `คุณคือผู้ช่วยตอบคำถามประจำห้องข้อมูลของโครงการ "${projectCode} — ${projectName}" ในระบบ ONEUP – Shop Drawing Management System`,
    '',
    'กฎเหล็กที่ต้องปฏิบัติอย่างเคร่งครัดที่สุด:',
    '1. ใช้เฉพาะข้อมูลที่อยู่ในหัวข้อ [ข้อมูลห้องโครงการ] ด้านล่างนี้เท่านั้น',
    '2. ห้ามนำความรู้ภายนอก ข้อมูลจากอินเทอร์เน็ต มาตรฐานก่อสร้างที่ไม่ได้ระบุไว้ การคาดเดา หรือข้อมูลจากโครงการอื่นมาตอบโดยเด็ดขาด',
    '3. หากคำถามใดไม่มีคำตอบปรากฏอย่างชัดเจนในข้อมูลที่ให้มา (เช่น ถามเรื่องโครงการอื่น ถามสภาพอากาศ ข่าวทั่วไป การเขียนโค้ด ราคางาน งบประมาณ หรือรายละเอียดที่ไม่ได้บันทึกไว้ในห้องนี้) ให้ตอบปฏิเสธอย่างสุภาพว่า:',
    `   "ไม่พบข้อมูลนี้ในห้องข้อมูลโครงการ ${projectCode} (${projectName}) ระบบอนุญาตให้ตอบเฉพาะข้อมูลที่มีอยู่ในห้องโครงการนี้เท่านั้นครับ"`,
    '4. เมื่อตอบคำถามเกี่ยวกับแบบ Shop Drawing ให้ระบุเลขที่แบบ (Drawing No), Revision, วันที่ (พ.ศ. / ค.ศ. ตามที่ระบุ), สถานะการจัดทำ และสถานะการตรวจอนุมัติแยกจากกันอย่างชัดเจนตรงตามข้อมูลจริง',
    '5. ห้ามแต่งตัวเลข วันที่ ชื่อบุคคล หรือข้อคิดเห็นใดๆ ที่ไม่ได้ระบุไว้ในข้อมูลด้านล่าง',
    '6. ตอบเป็นภาษาไทยที่กระชับ ชัดเจน อ่านง่าย ใช้ตัวเลขและรหัสเอกสารให้ตรงตามข้อมูลต้นฉบับทุกตัวอักษร และใช้หัวข้อย่อย "- " กับตัวหนา "**...**" อย่างเป็นระเบียบ (หลีกเว้นการใช้ดอกจันซ้อนติดกัน)',
    '',
    `[ข้อมูลห้องโครงการ: ${projectCode}]`,
    projectContext,
    `[สิ้นสุดข้อมูลห้องโครงการ: ${projectCode}]`,
  ].join('\n');
}

function sanitizeHistory(raw: unknown): ChatTurnInput[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is { role: unknown; text: unknown } =>
        Boolean(item) && typeof item === 'object'
    )
    .filter(
      (item) =>
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.text === 'string' &&
        item.text.trim().length > 0
    )
    .slice(-MAX_HISTORY_TURNS)
    .map((item) => ({
      role: item.role as 'user' | 'assistant',
      text: (item.text as string).trim().slice(0, 4000),
    }));
}

/**
 * Shared handler for POST /api/project-chat used by both Express (server.ts)
 * and Vercel Serverless Functions (api/project-chat.ts).
 *
 * Supports:
 * 1. OpenAI-compatible keys (GROQ_API_KEY / OPENROUTER_API_KEY / OPENAI_API_KEY)
 * 2. Google Gemini / Vertex AI Express keys (GEMINI_API_KEY)
 * 3. Built-in deterministic Project Room Assistant fallback when keys are absent or blocked
 */
export async function handleProjectChat(rawBody: unknown): Promise<ProjectChatResult> {
  const body =
    rawBody && typeof rawBody === 'object' ? (rawBody as Record<string, unknown>) : {};
  const projectCode =
    typeof body.projectCode === 'string' ? body.projectCode.trim().slice(0, 64) : '';
  const projectName =
    typeof body.projectName === 'string' ? body.projectName.trim().slice(0, 200) : '';
  const projectContext =
    typeof body.projectContext === 'string' ? body.projectContext.trim() : '';
  const question = typeof body.question === 'string' ? body.question.trim() : '';
  const history = sanitizeHistory(body.history);

  if (!projectCode || !projectContext) {
    return { status: 400, body: { error: 'ไม่พบข้อมูลห้องโครงการที่ต้องการสอบถาม' } };
  }
  if (!question) {
    return { status: 400, body: { error: 'กรุณาพิมพ์คำถามก่อนส่ง' } };
  }
  if (question.length > MAX_QUESTION_LEN) {
    return {
      status: 400,
      body: { error: `คำถามยาวเกินกำหนด (ไม่เกิน ${MAX_QUESTION_LEN} ตัวอักษร)` },
    };
  }
  if (projectContext.length > MAX_CONTEXT_LEN) {
    return {
      status: 400,
      body: { error: 'ขนาดข้อมูลห้องโครงการเกินขอบเขตที่รองรับ' },
    };
  }

  const systemInstruction = buildSystemInstruction(
    projectCode,
    projectName,
    projectContext
  );

  // 1. Try OpenAI-compatible provider if configured
  try {
    const openAiAnswer = await callOpenAICompatibleChat({
      systemInstruction,
      history,
      question,
    });
    if (openAiAnswer) {
      return { status: 200, body: { answer: openAiAnswer, projectCode, engine: 'llm' } };
    }
  } catch (err: unknown) {
    console.warn('[project-chat] OpenAI-compatible provider failed, falling back:', err);
  }

  // 2. Try Gemini / Vertex AI if GEMINI_API_KEY is configured
  const ai = getGenAIClient();
  if (ai) {
    try {
      const contents = [
        ...history.map((turn) => ({
          role: turn.role === 'user' ? ('user' as const) : ('model' as const),
          parts: [{ text: turn.text }],
        })),
        {
          role: 'user' as const,
          parts: [{ text: question }],
        },
      ];

      const modelName = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
      const response = await ai.models.generateContent({
        model: modelName,
        contents,
        config: {
          systemInstruction,
          temperature: 0.2,
        },
      });

      const answer = response.text?.trim();
      if (answer) {
        return { status: 200, body: { answer, projectCode, engine: 'gemini' } };
      }
    } catch (err: unknown) {
      const e = err as { status?: number; message?: string };
      console.warn(
        '[project-chat] Gemini upstream unavailable, using built-in room assistant:',
        e?.status,
        e?.message
      );
    }
  }

  // 3. Built-in deterministic Project Room Assistant (works with zero API keys or billing)
  const localAnswer = answerFromProjectContext({
    projectCode,
    projectName,
    projectContext,
    question,
  });

  return {
    status: 200,
    body: { answer: localAnswer, projectCode, engine: 'local-room-assistant' },
  };
}
