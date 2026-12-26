import React, { useMemo, useState } from 'react';
import { Upload, FileText, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  CalendarDisplayMode,
  Drawing,
  DrawingRevision,
  Project,
  User,
} from '../types/models';
import { evaluateDrawingDeadline, formatDateDisplay, getTodayBangkokISO } from '../lib/dateUtils';
import { formatFileSize } from '../lib/statusHelpers';
import { PageHeader, ReviewStatusText } from '../components/ui/Primitives';

interface Props {
  currentUser: User;
  projects: Project[];
  drawings: Drawing[];
  calendarMode: CalendarDisplayMode;
  initialDrawingId?: string;
  onSubmitRevision: (drawingId: string, revision: DrawingRevision) => void;
  onOpenDrawing: (drawingId: string) => void;
}

const ACCEPTED_EXTENSIONS = ['pdf', 'dwg', 'xlsx', 'xls'];
const MAX_FILE_SIZE_KB = 50 * 1024; // 50 MB

function getNextRevisionLabel(currentRev: string, hasRevisions: boolean): string {
  if (!hasRevisions) return 'Rev.00';
  const match = currentRev.match(/(\d+)/);
  const next = match ? Number(match[1]) + 1 : 1;
  return `Rev.${String(next).padStart(2, '0')}`;
}

export function SubmissionPage({
  currentUser,
  projects,
  drawings,
  calendarMode,
  initialDrawingId,
  onSubmitRevision,
  onOpenDrawing,
}: Props) {
  const initialDrawing = drawings.find((d) => d.id === initialDrawingId) ?? drawings[0];
  const [projectId, setProjectId] = useState(initialDrawing?.projectId ?? projects[0]?.id ?? '');
  const [drawingId, setDrawingId] = useState(initialDrawing?.id ?? '');
  const [submittedDate, setSubmittedDate] = useState(getTodayBangkokISO());
  const [note, setNote] = useState('');
  const [pickedFile, setPickedFile] = useState<{ name: string; type: 'PDF' | 'DWG' | 'XLSX'; sizeKb: number } | null>(
    null
  );
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [submittedOk, setSubmittedOk] = useState<string | null>(null);

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const projectDrawings = useMemo(
    () => drawings.filter((d) => d.projectId === projectId),
    [drawings, projectId]
  );

  const selectedDrawing = drawings.find((d) => d.id === drawingId) ?? projectDrawings[0];
  const selectedProject = selectedDrawing ? projectMap.get(selectedDrawing.projectId) : undefined;
  const deadline =
    selectedDrawing && selectedProject
      ? evaluateDrawingDeadline(selectedDrawing, selectedProject.constructionStartDate)
      : null;

  const nextRevisionNo = selectedDrawing
    ? getNextRevisionLabel(selectedDrawing.currentRevision, selectedDrawing.revisions.length > 0)
    : 'Rev.00';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!ACCEPTED_EXTENSIONS.includes(ext)) {
      setError('รองรับเฉพาะไฟล์ PDF, DWG และ Excel (.xlsx / .xls) เท่านั้น');
      return;
    }
    const sizeKb = Math.max(12, Math.round(file.size / 1024));
    if (sizeKb > MAX_FILE_SIZE_KB) {
      setError('ขนาดไฟล์เกินขีดจำกัดสูงสุด 50 MB');
      return;
    }
    const fileType: 'PDF' | 'DWG' | 'XLSX' =
      ext === 'dwg' ? 'DWG' : ext === 'pdf' ? 'PDF' : 'XLSX';
    setPickedFile({ name: file.name, type: fileType, sizeKb });
  };

  const handleUseSampleFile = (type: 'PDF' | 'DWG') => {
    if (!selectedDrawing) return;
    const revClean = nextRevisionNo.replace('.', '');
    setPickedFile({
      name: `${selectedDrawing.drawingNo}_${revClean}.${type.toLowerCase()}`,
      type,
      sizeKb: type === 'PDF' ? 3840 : 7120,
    });
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDrawing) {
      setError('กรุณาเลือกรายการแบบที่ต้องการส่ง');
      return;
    }
    if (!pickedFile) {
      setError('กรุณาแนบไฟล์เอกสาร (PDF, DWG หรือ Excel)');
      return;
    }
    if (!submittedDate) {
      setError('กรุณาระบุวันที่ส่งเอกสาร');
      return;
    }

    setError('');
    setSubmittedOk(null);
    setProgress(25);

    setTimeout(() => setProgress(72), 180);
    setTimeout(() => {
      const revision: DrawingRevision = {
        id: `rev-${Date.now()}`,
        drawingId: selectedDrawing.id,
        revisionNo: nextRevisionNo,
        fileName: pickedFile.name,
        fileType: pickedFile.type,
        fileSizeKb: pickedFile.sizeKb,
        uploadedById: currentUser.id,
        uploadedAt: new Date().toISOString(),
        submittedAt: submittedDate,
        note: note.trim() || `ส่งเอกสาร ${nextRevisionNo} เพื่อพิจารณาอนุมัติ`,
      };
      onSubmitRevision(selectedDrawing.id, revision);
      setProgress(null);
      setSubmittedOk(`${selectedDrawing.drawingNo} · ${nextRevisionNo}`);
      setPickedFile(null);
      setNote('');
    }, 450);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Document Submission & Revision Control"
        title="ส่งเอกสารแบบ Shop Drawing"
        description="อัปโหลดไฟล์ PDF, DWG หรือ Excel เพื่อสร้าง Revision ใหม่โดยไม่เขียนทับไฟล์เดิม และหยุดนับวันเกินกำหนดเมื่อส่งจริง"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-8 bg-white hairline rounded-sm p-5 md:p-7 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1.5">โครงการ</label>
              <select
                value={projectId}
                onChange={(e) => {
                  const pid = e.target.value;
                  setProjectId(pid);
                  const first = drawings.find((d) => d.projectId === pid);
                  setDrawingId(first?.id ?? '');
                  setSubmittedOk(null);
                }}
                className="w-full h-11 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.code} · {p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1.5">เลขที่แบบ Shop Drawing</label>
              <select
                value={selectedDrawing?.id ?? ''}
                onChange={(e) => {
                  setDrawingId(e.target.value);
                  setSubmittedOk(null);
                }}
                className="w-full h-11 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm"
              >
                {projectDrawings.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.drawingNo} ({d.currentRevision}) — {d.description}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1.5">Revision ที่จะบันทึกอัตโนมัติ</label>
              <div className="h-11 px-3.5 bg-[#EFECE5] rounded-sm flex items-center justify-between text-sm">
                <span className="font-mono font-semibold text-[#141413]">{nextRevisionNo}</span>
                <span className="text-[11px] text-[#6E6C62]">ไม่เขียนทับไฟล์เดิม</span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1.5">วันที่ส่งเอกสารจริง</label>
              <input
                type="date"
                value={submittedDate}
                onChange={(e) => setSubmittedDate(e.target.value)}
                className="w-full h-11 px-3 text-sm font-mono bg-[#F7F6F2] hairline rounded-sm"
              />
              <p className="text-[11px] text-[#6E6C62] mt-1">
                แสดงผล: {formatDateDisplay(submittedDate, calendarMode)}
              </p>
            </div>
          </div>

          {/* Mobile-friendly File Dropzone */}
          <div>
            <label className="block text-xs font-medium text-[#141413] mb-1.5">ไฟล์เอกสาร (PDF / DWG / Excel ไม่เกิน 50 MB)</label>
            <div className="border border-dashed border-[#A6A497] bg-[#F7F6F2] rounded-sm p-6 md:p-8 text-center">
              {pickedFile ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white hairline p-4 rounded-sm text-left">
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText className="w-5 h-5 text-[#141413] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-mono font-semibold text-[#141413] truncate">{pickedFile.name}</p>
                      <p className="text-[11px] text-[#6E6C62] tabular-nums">
                        {pickedFile.type} · {formatFileSize(pickedFile.sizeKb)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPickedFile(null)}
                    className="text-xs text-[#9B3028] hover:underline shrink-0"
                  >
                    เปลี่ยนไฟล์
                  </button>
                </div>
              ) : (
                <>
                  <Upload className="w-7 h-7 text-[#6E6C62] mx-auto mb-2" strokeWidth={1.5} />
                  <p className="text-sm font-medium text-[#141413]">แตะเพื่อเลือกไฟล์จากมือถือหรือคอมพิวเตอร์</p>
                  <p className="text-xs text-[#6E6C62] mt-1">รองรับ .pdf, .dwg, .xlsx, .xls</p>
                  <div className="flex flex-wrap justify-center gap-2 mt-4">
                    <label className="h-10 px-4 inline-flex items-center text-xs font-medium bg-[#141413] text-white rounded-sm cursor-pointer">
                      เลือกไฟล์เอกสาร
                      <input type="file" accept=".pdf,.dwg,.xlsx,.xls" onChange={handleFileChange} className="hidden" />
                    </label>
                    <button
                      type="button"
                      onClick={() => handleUseSampleFile('PDF')}
                      className="h-10 px-3.5 text-xs font-medium bg-white hairline text-[#141413] rounded-sm"
                    >
                      ใช้ PDF ตัวอย่าง
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUseSampleFile('DWG')}
                      className="h-10 px-3.5 text-xs font-medium bg-white hairline text-[#141413] rounded-sm"
                    >
                      ใช้ DWG ตัวอย่าง
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#141413] mb-1.5">หมายเหตุการส่งตรวจ / สรุปการแก้ไข</label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="อธิบายรายละเอียดการแก้ไขหรือจุดที่ต้องการให้ผู้ตรวจพิจารณา"
              className="w-full p-3 text-sm bg-[#F7F6F2] hairline rounded-sm resize-none"
            />
          </div>

          {progress !== null && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-[#57554E]">
                <span>กำลังบันทึกเอกสารและสร้างประวัติ Revision...</span>
                <span className="font-mono tabular-nums">{progress}%</span>
              </div>
              <div className="h-1.5 bg-[#EFECE5] rounded-sm overflow-hidden">
                <div style={{ width: `${progress}%` }} className="h-full bg-[#141413] transition-all duration-200" />
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 text-xs text-[#9B3028]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {submittedOk && (
            <div className="bg-[#2F5D44]/8 text-[#2F5D44] px-4 py-3 rounded-sm flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4" />
                ส่งเอกสาร {submittedOk} เรียบร้อยแล้ว
              </span>
              {selectedDrawing && (
                <button
                  type="button"
                  onClick={() => onOpenDrawing(selectedDrawing.id)}
                  className="underline font-medium"
                >
                  เปิดดูประวัติ Revision
                </button>
              )}
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={progress !== null}
              className="w-full sm:w-auto h-11 px-6 bg-[#141413] hover:bg-[#262623] disabled:opacity-50 text-white text-xs font-medium rounded-sm transition-colors"
            >
              ยืนยันการส่งเอกสาร ({nextRevisionNo})
            </button>
          </div>
        </form>

        {/* Contextual Selected Drawing Summary */}
        <aside className="lg:col-span-4 bg-white hairline rounded-sm p-5 md:p-6 space-y-4">
          <h2 className="text-sm font-semibold text-[#141413] pb-3 hairline-b">ข้อมูลแบบที่เลือก</h2>
          {selectedDrawing && selectedProject ? (
            <div className="space-y-3 text-xs">
              <div>
                <p className="text-[#6E6C62]">เลขที่แบบ</p>
                <p className="font-mono text-sm font-semibold text-[#141413] mt-0.5 tabular-nums">
                  {selectedDrawing.drawingNo}
                </p>
              </div>
              <div>
                <p className="text-[#6E6C62]">รายละเอียด</p>
                <p className="text-[#141413] mt-0.5 leading-relaxed">{selectedDrawing.description}</p>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-3 hairline-t">
                <div>
                  <p className="text-[#6E6C62]">กำหนดส่ง</p>
                  <p className="font-mono text-[#141413] mt-0.5 tabular-nums">
                    {formatDateDisplay(deadline?.dueDateISO, calendarMode)}
                  </p>
                </div>
                <div>
                  <p className="text-[#6E6C62]">สถานะเวลา</p>
                  <p className={`mt-0.5 font-medium tabular-nums ${deadline?.isOverdueNow ? 'text-[#9B3028]' : 'text-[#57554E]'}`}>
                    {deadline?.label}
                  </p>
                </div>
              </div>
              <div className="pt-3 hairline-t">
                <p className="text-[#6E6C62] mb-1">สถานะตรวจปัจจุบัน</p>
                <ReviewStatusText status={selectedDrawing.reviewStatus} showEn />
              </div>
              <div className="pt-3 hairline-t">
                <p className="text-[#6E6C62] mb-1">จำนวน Revision เดิม</p>
                <p className="font-mono text-[#141413] tabular-nums">{selectedDrawing.revisions.length} รายการ</p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#6E6C62]">กรุณาเลือกรายการแบบทางด้านซ้าย</p>
          )}
        </aside>
      </div>
    </div>
  );
}
