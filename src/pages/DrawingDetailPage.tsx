import { useState } from 'react';
import { ArrowLeft, Download, Eye, Upload } from 'lucide-react';
import {
  CalendarDisplayMode,
  Drawing,
  DrawingRevision,
  PreparationStatus,
  Project,
  User,
} from '../types/models';
import { evaluateDrawingDeadline, formatDateDisplay, formatDateTimeDisplay } from '../lib/dateUtils';
import { formatFileSize, PRIORITY_META } from '../lib/statusHelpers';
import { PrepStatusText, ReviewStatusText } from '../components/ui/Primitives';
import { DrawingPreviewModal } from '../components/ui/DrawingPreviewModal';

interface Props {
  drawing: Drawing;
  project: Project;
  users: User[];
  calendarMode: CalendarDisplayMode;
  onBack: () => void;
  onUpdatePrepStatus: (drawingId: string, status: PreparationStatus) => void;
  onGoToSubmission: (drawingId: string) => void;
  onGoToReview: (drawingId: string) => void;
  onToast: (msg: string) => void;
}

export function DrawingDetailPage({
  drawing,
  project,
  users,
  calendarMode,
  onBack,
  onUpdatePrepStatus,
  onGoToSubmission,
  onGoToReview,
  onToast,
}: Props) {
  const [previewRev, setPreviewRev] = useState<DrawingRevision | null>(null);

  const userMap = new Map(users.map((u) => [u.id, u]));
  const assignee = userMap.get(drawing.assignedUserId);
  const reviewer = userMap.get(drawing.reviewerId);
  const deadline = evaluateDrawingDeadline(drawing, project.constructionStartDate);

  const handleDownload = (fileName: string) => {
    onToast(`เริ่มดาวน์โหลด ${fileName} (ตัวอย่าง Phase 1)`);
  };

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57554E] hover:text-[#141413]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        กลับหน้าทะเบียนแบบ
      </button>

      {/* Editorial Header */}
      <section className="bg-white hairline rounded-sm p-5 md:p-7">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6E6C62]">
              <span className="font-mono font-semibold text-[#141413] tabular-nums">{project.code}</span>
              <span>·</span>
              <span>{project.name}</span>
              <span>·</span>
              <span className="font-mono">{drawing.discipline}</span>
              <span>·</span>
              <span>{drawing.zone}</span>
            </div>
            <h1 className="font-mono text-2xl md:text-3xl font-semibold text-[#141413] mt-2 tabular-nums">
              {drawing.drawingNo}
            </h1>
            <p className="text-base text-[#141413] mt-1 leading-relaxed">{drawing.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onGoToSubmission(drawing.id)}
              className="h-10 px-4 inline-flex items-center gap-1.5 text-xs font-medium bg-[#141413] text-white hover:bg-[#262623] rounded-sm whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              อัปโหลด Revision ใหม่
            </button>
            <button
              type="button"
              onClick={() => onGoToReview(drawing.id)}
              className="h-10 px-4 text-xs font-medium hairline text-[#141413] hover:bg-[#EFECE5] rounded-sm whitespace-nowrap"
            >
              ตรวจอนุมัติ
            </button>
          </div>
        </div>

        {/* Specification Grid (Separate Preparation vs Review Statuses) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5 mt-6 pt-6 hairline-t text-xs">
          <div>
            <p className="text-[#6E6C62]">Revision ล่าสุด</p>
            <p className="font-mono text-sm font-semibold text-[#141413] mt-1 tabular-nums">{drawing.currentRevision}</p>
          </div>
          <div>
            <p className="text-[#6E6C62]">Day 0 / Lead Time</p>
            <p className="font-mono text-[#141413] mt-1 tabular-nums">
              {formatDateDisplay(project.constructionStartDate, calendarMode)} · −{drawing.leadTimeDays} วัน
            </p>
          </div>
          <div>
            <p className="text-[#6E6C62]">กำหนดส่ง (Due Date)</p>
            <p className="font-mono font-semibold text-[#141413] mt-1 tabular-nums">
              {formatDateDisplay(deadline.dueDateISO, calendarMode)}
            </p>
            <p className={`text-[11px] mt-0.5 tabular-nums ${deadline.isOverdueNow ? 'text-[#9B3028] font-medium' : 'text-[#6E6C62]'}`}>
              {deadline.label}
            </p>
          </div>
          <div>
            <p className="text-[#6E6C62] mb-1">สถานะการจัดทำ</p>
            <PrepStatusText status={drawing.preparationStatus} />
          </div>
          <div>
            <p className="text-[#6E6C62] mb-1">สถานะการตรวจอนุมัติ</p>
            <ReviewStatusText status={drawing.reviewStatus} />
          </div>
          <div>
            <p className="text-[#6E6C62]">ความสำคัญ</p>
            <p className={`mt-1 ${PRIORITY_META[drawing.priority].textClass}`}>
              {PRIORITY_META[drawing.priority].labelTh}
            </p>
          </div>
        </div>

        {/* Quick Preparation Status Toggle */}
        <div className="mt-6 pt-5 hairline-t flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-[#57554E]">
            ผู้จัดทำ: <strong className="text-[#141413]">{assignee?.nameTh ?? '—'}</strong> · ผู้ตรวจ:{' '}
            <strong className="text-[#141413]">{reviewer?.nameTh ?? '—'}</strong>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#EFECE5] rounded-sm overflow-x-auto">
            {Object.values(PreparationStatus).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => onUpdatePrepStatus(drawing.id, st)}
                className={`px-3 py-1.5 text-[11px] font-medium rounded-sm transition-colors whitespace-nowrap ${
                  drawing.preparationStatus === st
                    ? 'bg-white text-[#141413]'
                    : 'text-[#57554E] hover:text-[#141413]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Immutable Revision History & Approval Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white hairline rounded-sm p-5 md:p-6">
          <div className="pb-3 mb-4 hairline-b">
            <h2 className="text-sm font-semibold text-[#141413]">
              ประวัติไฟล์และ Revision ({drawing.revisions.length})
            </h2>
            <p className="text-xs text-[#6E6C62] mt-0.5">
              ระบบเก็บบันทึกทุก Revision แยกกันโดยไม่เขียนทับไฟล์เดิม
            </p>
          </div>

          {drawing.revisions.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#6E6C62]">
              ยังไม่มีการอัปโหลดเอกสารสำหรับแบบนี้ กด “อัปโหลด Revision ใหม่” เพื่อเริ่มส่งตรวจ
            </p>
          ) : (
            <div className="divide-y divide-[#E1DDD4]">
              {[...drawing.revisions].reverse().map((rev) => {
                const uploader = userMap.get(rev.uploadedById);
                return (
                  <div key={rev.id} className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-[#141413]">{rev.revisionNo}</span>
                        <span className="text-[#A6A497]">·</span>
                        <span className="font-mono text-[#57554E]">{rev.fileType}</span>
                        <span className="text-[#A6A497]">·</span>
                        <span className="font-mono text-[#6E6C62] tabular-nums">{formatFileSize(rev.fileSizeKb)}</span>
                      </div>
                      <p className="text-xs font-mono text-[#141413] mt-1 truncate">{rev.fileName}</p>
                      <p className="text-xs text-[#57554E] mt-1">{rev.note}</p>
                      <p className="text-[11px] text-[#6E6C62] mt-1.5 tabular-nums">
                        อัปโหลดโดย {uploader?.nameTh ?? '—'} · {formatDateTimeDisplay(rev.uploadedAt, calendarMode)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewRev(rev)}
                        className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium hairline text-[#141413] hover:bg-[#EFECE5] rounded-sm"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        พรีวิว
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(rev.fileName)}
                        className="h-8 px-2.5 inline-flex items-center text-xs text-[#57554E] hover:text-[#141413] hover:bg-[#EFECE5] rounded-sm"
                        aria-label={`ดาวน์โหลด ${rev.fileName}`}
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white hairline rounded-sm p-5 md:p-6">
          <div className="pb-3 mb-4 hairline-b">
            <h2 className="text-sm font-semibold text-[#141413]">
              ประวัติการตรวจอนุมัติ ({drawing.reviewLogs.length})
            </h2>
            <p className="text-xs text-[#6E6C62] mt-0.5">Approval & Comment Timeline</p>
          </div>

          {drawing.reviewLogs.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#6E6C62]">ยังไม่มีผลการตรวจอนุมัติสำหรับแบบนี้</p>
          ) : (
            <div className="divide-y divide-[#E1DDD4]">
              {[...drawing.reviewLogs].reverse().map((log) => {
                const logReviewer = userMap.get(log.reviewerId);
                return (
                  <div key={log.id} className="py-4">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <ReviewStatusText status={log.result} />
                      <span className="font-mono text-[#6E6C62] tabular-nums">{log.revisionNo}</span>
                    </div>
                    <p className="text-xs text-[#141413] mt-1.5 leading-relaxed">{log.comment}</p>
                    <p className="text-[11px] text-[#6E6C62] mt-1.5 tabular-nums">
                      โดย {logReviewer?.nameTh ?? '—'} · {formatDateTimeDisplay(log.actionAt, calendarMode)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Preview Modal */}
      <DrawingPreviewModal
        open={Boolean(previewRev)}
        onClose={() => setPreviewRev(null)}
        drawing={drawing}
        revision={previewRev}
        project={project}
        uploader={previewRev ? userMap.get(previewRev.uploadedById) : undefined}
        calendarMode={calendarMode}
        onDownload={handleDownload}
      />
    </div>
  );
}
