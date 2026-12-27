import { GoogleGenAI } from '@google/genai';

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
 */
export async function handleProjectChat(rawBody: unknown): Promise<ProjectChatResult> {
  try {
    const ai = getGenAIClient();
    if (!ai) {
      return {
        status: 503,
        body: {
          error:
            'ระบบยังไม่ได้ตั้งค่า GEMINI_API_KEY กรุณาเพิ่มคีย์ใน Railway Variables หรือ Vercel Environment Variables ก่อนใช้งานช่องแชทครับ',
        },
      };
    }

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
    if (!answer) {
      return {
        status: 502,
        body: { error: 'ไม่ได้รับคำตอบจากระบบในขณะนี้ กรุณาลองส่งคำถามอีกครั้ง' },
      };
    }

    return { status: 200, body: { answer, projectCode } };
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    const status = typeof e?.status === 'number' ? e.status : 500;
    console.error('[project-chat] upstream error:', status, e?.message);

    if (status === 400 || status === 401 || status === 403) {
      const safeDetail = typeof e?.message === 'string' ? e.message.slice(0, 300) : '';
      return {
        status,
        body: {
          error:
            'ไม่สามารถยืนยันการเชื่อมต่อบริการตอบคำถามได้ กรุณาตรวจสอบ GEMINI_API_KEY ใน Railway / Vercel Variables (ต้องเป็นคีย์ที่เปิดสิทธิ์ Gemini / Vertex AI API แล้ว)',
          ...(safeDetail ? { detail: safeDetail } : {}),
        },
      };
    }
    if (status === 429) {
      return {
        status: 429,
        body: {
          error: 'มีการใช้งานเกินโควตาชั่วคราว กรุณารอสักครู่แล้วลองใหม่อีกครั้ง',
        },
      };
    }
    return {
      status: 500,
      body: { error: 'เกิดข้อผิดพลาดระหว่างประมวลผลคำตอบ กรุณาลองใหม่อีกครั้ง' },
    };
  }
}
