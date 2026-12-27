interface ParsedDrawingBlock {
  drawingNo: string;
  revision: string;
  description: string;
  disciplineLine: string;
  priorityLine: string;
  dueLine: string;
  prepLine: string;
  reviewLine: string;
  peopleLine: string;
  extraLines: string[];
  raw: string;
}

interface ParsedContext {
  referenceDate: string;
  projectInfoLines: string[];
  teamLines: string[];
  summaryLines: string[];
  drawings: ParsedDrawingBlock[];
}

function parseProjectContext(context: string): ParsedContext {
  const lines = context.split(/\r?\n/);
  let section: 'header' | 'project' | 'team' | 'summary' | 'drawings' | 'other' = 'header';
  let referenceDate = '';
  const projectInfoLines: string[] = [];
  const teamLines: string[] = [];
  const summaryLines: string[] = [];
  const drawingRawBlocks: string[][] = [];
  let currentDrawing: string[] | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (trimmed.startsWith('วันที่อ้างอิงปัจจุบัน')) {
      referenceDate = trimmed;
      continue;
    }
    if (trimmed === '--- ข้อมูลโครงการ ---') {
      section = 'project';
      continue;
    }
    if (trimmed.startsWith('--- ทีมงานโครงการ')) {
      section = 'team';
      continue;
    }
    if (trimmed === '--- สรุปตัวเลขภาพรวมของโครงการนี้ ---') {
      section = 'summary';
      continue;
    }
    if (trimmed.startsWith('--- รายการแบบ Shop Drawing ในโครงการ')) {
      section = 'drawings';
      continue;
    }
    if (trimmed.startsWith('--- ')) {
      if (currentDrawing) {
        drawingRawBlocks.push(currentDrawing);
        currentDrawing = null;
      }
      section = 'other';
      continue;
    }

    if (!trimmed) continue;

    if (section === 'project') {
      projectInfoLines.push(trimmed);
    } else if (section === 'team') {
      teamLines.push(trimmed);
    } else if (section === 'summary') {
      summaryLines.push(trimmed);
    } else if (section === 'drawings') {
      if (/^\d+\.\s+เลขที่แบบ:/.test(trimmed)) {
        if (currentDrawing) drawingRawBlocks.push(currentDrawing);
        currentDrawing = [trimmed];
      } else if (currentDrawing) {
        currentDrawing.push(trimmed);
      }
    }
  }

  if (currentDrawing) {
    drawingRawBlocks.push(currentDrawing);
  }

  const drawings: ParsedDrawingBlock[] = drawingRawBlocks.map((block) => {
    const header = block[0] || '';
    const headerMatch = header.match(/^\d+\.\s+เลขที่แบบ:\s*([^\s(]+)\s*(?:\(([^)]+)\))?/);
    const drawingNo = headerMatch?.[1] ?? header;
    const revision = headerMatch?.[2] ?? '';

    const findLine = (prefix: string) =>
      block.find((l) => l.startsWith(prefix)) ?? '';

    const knownPrefixes = [
      'รายละเอียด:',
      'หมวดงาน:',
      'ความสำคัญ:',
      'Lead Time:',
      'สถานะการจัดทำ',
      'สถานะการตรวจอนุมัติ',
      'ผู้จัดทำ:',
    ];

    const extraLines = block
      .slice(1)
      .filter((l) => !knownPrefixes.some((p) => l.startsWith(p)));

    return {
      drawingNo,
      revision,
      description: findLine('รายละเอียด:').replace(/^รายละเอียด:\s*/, ''),
      disciplineLine: findLine('หมวดงาน:'),
      priorityLine: findLine('ความสำคัญ:'),
      dueLine: findLine('Lead Time:'),
      prepLine: findLine('สถานะการจัดทำ'),
      reviewLine: findLine('สถานะการตรวจอนุมัติ'),
      peopleLine: findLine('ผู้จัดทำ:'),
      extraLines,
      raw: block.join('\n'),
    };
  });

  return {
    referenceDate,
    projectInfoLines,
    teamLines,
    summaryLines,
    drawings,
  };
}

function formatDrawingBullet(d: ParsedDrawingBlock, includeExtras = false): string {
  const parts = [
    `- **${d.drawingNo}** (${d.revision || '—'}) — ${d.description || 'ไม่มีรายละเอียด'}`,
    d.dueLine ? `  - ${d.dueLine}` : '',
    d.prepLine ? `  - ${d.prepLine}` : '',
    d.reviewLine ? `  - ${d.reviewLine}` : '',
    d.peopleLine ? `  - ${d.peopleLine}` : '',
  ].filter(Boolean);

  if (includeExtras && d.extraLines.length > 0) {
    for (const extra of d.extraLines) {
      parts.push(`  - ${extra}`);
    }
  }
  return parts.join('\n');
}

function declineOutOfScope(projectCode: string, projectName: string): string {
  return `ไม่พบข้อมูลนี้ในห้องข้อมูลโครงการ ${projectCode} (${projectName}) ระบบอนุญาตให้ตอบเฉพาะข้อมูลที่มีอยู่ในห้องโครงการนี้เท่านั้นครับ`;
}

/**
 * Deterministic fallback responder that answers strictly from the isolated project
 * context when external LLM API keys are unavailable or blocked.
 */
export function answerFromProjectContext(params: {
  projectCode: string;
  projectName: string;
  projectContext: string;
  question: string;
}): string {
  const { projectCode, projectName, projectContext, question } = params;
  const parsed = parseProjectContext(projectContext);
  const q = question.trim().toLowerCase();

  // 1. Explicit out-of-scope keywords
  const outOfScopePatterns = [
    'สภาพอากาศ',
    'อากาศวันนี้',
    'ข่าว',
    'ราคา',
    'งบประมาณ',
    'ค่าใช้จ่าย',
    'เขียนโค้ด',
    'python',
    'javascript',
    'โครงการอื่น',
    'หุ้น',
    'ผลบอล',
  ];
  if (outOfScopePatterns.some((kw) => q.includes(kw))) {
    return declineOutOfScope(projectCode, projectName);
  }

  // 2. Specific Drawing No match
  const matchedDrawingsByNo = parsed.drawings.filter((d) =>
    q.includes(d.drawingNo.toLowerCase())
  );
  if (matchedDrawingsByNo.length > 0) {
    return [
      `ข้อมูลแบบในโครงการ **${projectCode} — ${projectName}**:`,
      ...matchedDrawingsByNo.map((d) => formatDrawingBullet(d, true)),
    ].join('\n');
  }

  // 3. Overdue / Late / Urgent
  if (
    /เกินกำหนด|ล่าช้า|ค้างส่ง|overdue|เร่งด่วน|กำหนดส่ง|due/.test(q)
  ) {
    const overdue = parsed.drawings.filter(
      (d) =>
        d.dueLine.includes('เกินกำหนด') ||
        d.dueLine.includes('ครบกำหนดวันนี้') ||
        d.dueLine.includes('ส่งช้า')
    );
    if (overdue.length === 0) {
      return `ไม่พบแบบที่เกินกำหนดส่งหรือส่งล่าช้าในห้องข้อมูลโครงการ **${projectCode} (${projectName})** ครับ`;
    }
    return [
      `รายการแบบที่เกินกำหนดส่ง / ล่าช้าในโครงการ **${projectCode} — ${projectName}** (${overdue.length} รายการ):`,
      parsed.referenceDate ? `- ${parsed.referenceDate}` : '',
      ...overdue.map((d) => formatDrawingBullet(d, false)),
    ]
      .filter(Boolean)
      .join('\n');
  }

  // 4. Revise & Resubmit / Rejected
  if (
    /แก้ไข|ไม่อนุมัติ|revise|reject|เหตุผล|ตีกลับ|คอมเมนต์/.test(q)
  ) {
    const returned = parsed.drawings.filter(
      (d) =>
        d.reviewLine.includes('Revise & Resubmit') ||
        d.reviewLine.includes('Rejected') ||
        d.reviewLine.includes('แก้ไข') ||
        d.reviewLine.includes('ไม่อนุมัติ')
    );
    if (returned.length === 0) {
      return `ไม่พบแบบที่ถูกสั่งแก้ไขหรือไม่อนุมัติในโครงการ **${projectCode} (${projectName})** ครับ`;
    }
    return [
      `รายการแบบที่ถูกสั่งแก้ไขหรือไม่อนุมัติในโครงการ **${projectCode} — ${projectName}** (${returned.length} รายการ):`,
      ...returned.map((d) => formatDrawingBullet(d, true)),
    ].join('\n');
  }

  // 5. Team & PM
  if (/ทีมงาน|สมาชิก|ผู้จัดการ|pm|ใครบ้าง|รายชื่อ|อีเมล|รับผิดชอบ/.test(q)) {
    const pmLine = parsed.projectInfoLines.find((l) => l.startsWith('ผู้จัดการโครงการ'));
    return [
      `รายชื่อผู้จัดการและทีมงานในโครงการ **${projectCode} — ${projectName}**:`,
      pmLine ? `- **${pmLine}**` : '',
      ...parsed.teamLines,
    ]
      .filter(Boolean)
      .join('\n');
  }

  // 6. Approved / Pending / Under Review
  if (/อนุมัติแล้ว|approved/.test(q) && !/ภาพรวม|สรุป|ทั้งหมด/.test(q)) {
    const approved = parsed.drawings.filter((d) => d.reviewLine.includes('Approved'));
    if (approved.length === 0) {
      return `ยังไม่มีแบบที่อนุมัติแล้วในโครงการ **${projectCode} (${projectName})** ครับ`;
    }
    return [
      `รายการแบบที่อนุมัติแล้วในโครงการ **${projectCode} — ${projectName}** (${approved.length} รายการ):`,
      ...approved.map((d) => formatDrawingBullet(d, false)),
    ].join('\n');
  }

  if (/รอตรวจ|กำลังตรวจ|submitted|under review|ยังไม่ส่ง/.test(q)) {
    const pending = parsed.drawings.filter(
      (d) =>
        d.reviewLine.includes('Submitted') ||
        d.reviewLine.includes('Under Review') ||
        d.reviewLine.includes('Not Submitted')
    );
    if (pending.length === 0) {
      return `ไม่พบแบบที่รอตรวจหรือยังไม่ส่งในโครงการ **${projectCode} (${projectName})** ครับ`;
    }
    return [
      `รายการแบบที่รอตรวจ / ยังไม่ส่งในโครงการ **${projectCode} — ${projectName}** (${pending.length} รายการ):`,
      ...pending.map((d) => formatDrawingBullet(d, false)),
    ].join('\n');
  }

  // 7. Discipline query
  const disciplineMap: Array<[RegExp, string]> = [
    [/\bar\b|สถาปัตย/, 'AR'],
    [/\bst\b|โครงสร้าง/, 'ST'],
    [/\bee\b|ไฟฟ้า/, 'EE'],
    [/\bsn\b|สุขาภิบาล/, 'SN'],
    [/\bac\b|ปรับอากาศ/, 'AC'],
    [/\bid\b|ตกแต่งภายใน/, 'ID'],
    [/\bla\b|ภูมิทัศน์/, 'LA'],
  ];
  for (const [pattern, code] of disciplineMap) {
    if (pattern.test(q)) {
      const byDisc = parsed.drawings.filter((d) =>
        d.disciplineLine.includes(`หมวดงาน: ${code}`)
      );
      if (byDisc.length === 0) {
        return `ไม่พบแบบหมวดงาน **${code}** ในโครงการ **${projectCode} (${projectName})** ครับ`;
      }
      return [
        `รายการแบบหมวดงาน **${code}** ในโครงการ **${projectCode} — ${projectName}** (${byDisc.length} รายการ):`,
        ...byDisc.map((d) => formatDrawingBullet(d, false)),
      ].join('\n');
    }
  }

  // 8. Overview / Project Summary
  if (
    /สรุป|ภาพรวม|สถานะ|ทั้งหมด|โครงการ|day 0|เริ่มก่อสร้าง|รายละเอียด|แบบ/.test(q)
  ) {
    const startLine = parsed.projectInfoLines.find((l) => l.startsWith('วันเริ่มก่อสร้าง'));
    const statusLine = parsed.projectInfoLines.find((l) => l.startsWith('สถานะโครงการ'));
    const clientLine = parsed.projectInfoLines.find((l) => l.startsWith('เจ้าของโครงการ'));
    return [
      `สรุปภาพรวมโครงการ **${projectCode} — ${projectName}**:`,
      parsed.referenceDate ? `- ${parsed.referenceDate}` : '',
      clientLine ? `- ${clientLine}` : '',
      statusLine ? `- ${statusLine}` : '',
      startLine ? `- ${startLine}` : '',
      ...parsed.summaryLines.map((l) => `- ${l}`),
    ]
      .filter(Boolean)
      .join('\n');
  }

  return declineOutOfScope(projectCode, projectName);
}
