import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, RotateCcw, XCircle } from 'lucide-react';
import {
  CalendarDisplayMode,
  Drawing,
  Project,
  ReviewStatus,
  User,
} from '../types/models';
import { evaluateDrawingDeadline, formatDateDisplay, formatDateTimeDisplay } from '../lib/dateUtils';
import { EmptyState, PageHeader, ReviewStatusText } from '../components/ui/Primitives';
import { DrawingPreviewModal } from '../components/ui/DrawingPreviewModal';

interface Props {
  currentUser: User;
  projects: Project[];
  drawings: Drawing[];
  users: User[];
  calendarMode: CalendarDisplayMode;
  initialDrawingId?: string;
  onReviewDecision: (
    drawingId: string,
    result: ReviewStatus,
    comment: string
  ) => void;
  onToast: (msg: string) => void;
}

export function ReviewPage({
  projects,
  drawings,
  users,
  calendarMode,
  initialDrawingId,
  onReviewDecision,
  onToast,
}: Props) {
  const [tab, setTab] = useState<'queue' | 'revise' | 'approved'>('queue');
  const [selectedId, setSelectedId] = useState<string>(initialDrawingId ?? '');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const queueItems = useMemo(
    () =>
      drawings.filter(
        (d) => d.reviewStatus === ReviewStatus.Submitted || d.reviewStatus === ReviewStatus.UnderReview
      ),
    [drawings]
  );
  const reviseItems = useMemo(
    () =>
      drawings.filter(
        (d) => d.reviewStatus === ReviewStatus.ReviseResubmit || d.reviewStatus === ReviewStatus.Rejected
      ),
    [drawings]
  );
  const approvedItems = useMemo(
    () => drawings.filter((d) => d.reviewStatus === ReviewStatus.Approved),
    [drawings]
  );

  const visibleList = tab === 'queue' ? queueItems : tab === 'revise' ? reviseItems : approvedItems;
  const activeDrawing =
    visibleList.find((d) => d.id === selectedId) ?? visibleList[0] ?? null;
  const activeProject = activeDrawing ? projectMap.get(activeDrawing.projectId) : undefined;
  const latestRev = activeDrawing?.revisions[activeDrawing.revisions.length - 1] ?? null;
  const deadline =
    activeDrawing && activeProject
      ? evaluateDrawingDeadline(activeDrawing, activeProject.constructionStartDate)
      : null;

  const handleDecision = (result: ReviewStatus) => {
    if (!activeDrawing) return;
    if ((result === ReviewStatus.ReviseResubmit || result === ReviewStatus.Rejected) && !comment.trim()) {
      setError('กรุณาระบุความเห็นหรือเหตุผลประกอบการสั่งแก้ไข / ไม่อนุมัติ');
      return;
    }
    setError('');
    onReviewDecision(
      activeDrawing.id,
      result,
      comment.trim() || 'อนุมัติเพื่อดำเนินการก่อสร้าง (Approved for Construction)'
    );
    setComment('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Review & Approval Workflow"
        title="ตรวจและอนุมัติแบบ"
        description="พิจารณาเอกสารที่ส่งตรวจ บันทึกความเห็น และเก็บประวัติการตัดสินใจทุกครั้งลงใน Approval History"
      />

      <div className="flex items-center gap-1 p-1 bg-[#EFECE5] rounded-sm w-fit overflow-x-auto max-w-full">
        <button
          type="button"
          onClick={() => setTab('queue')}
          className={`px-3.5 py-2 text-xs font-medium rounded-sm whitespace-nowrap ${
            tab === 'queue' ? 'bg-white text-[#141413]' : 'text-[#57554E]'
          }`}
        >
          รอตรวจสอบ ({queueItems.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('revise')}
          className={`px-3.5 py-2 text-xs font-medium rounded-sm whitespace-nowrap ${
            tab === 'revise' ? 'bg-white text-[#141413]' : 'text-[#57554E]'
          }`}
        >
          ส่งกลับแก้ไข ({reviseItems.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('approved')}
          className={`px-3.5 py-2 text-xs font-medium rounded-sm whitespace-nowrap ${
            tab === 'approved' ? 'bg-white text-[#141413]' : 'text-[#57554E]'
          }`}
        >
          อนุมัติแล้ว ({approvedItems.length})
        </button>
      </div>

      {visibleList.length === 0 ? (
        <EmptyState
          title="ไม่มีรายการแบบในหมวดนี้"
          description="รายการที่ส่งตรวจเข้ามาใหม่จะปรากฏที่นี่เพื่อให้ผู้มีสิทธิ์พิจารณาอนุมัติ"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Queue */}
          <div className="lg:col-span-5 bg-white hairline rounded-sm divide-y divide-[#E1DDD4] overflow-hidden">
            {visibleList.map((d) => {
              const p = projectMap.get(d.projectId);
              const isSelected = activeDrawing?.id === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(d.id);
                    setComment('');
                    setError('');
                  }}
                  className={`w-full text-left p-4 transition-colors ${
                    isSelected ? 'bg-[#EFECE5]' : 'bg-white hover:bg-[#F7F6F2]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-[#141413] tabular-nums">
                      {d.drawingNo} · {d.currentRevision}
                    </span>
                    <ReviewStatusText status={d.reviewStatus} />
                  </div>
                  <p className="text-sm text-[#141413] mt-1 line-clamp-2">{d.description}</p>
                  <p className="text-[11px] text-[#6E6C62] mt-1.5">
                    {p?.code} · {d.discipline} · ส่งโดย {userMap.get(d.assignedUserId)?.nameTh ?? '—'}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right Decision Panel */}
          {activeDrawing && activeProject && (
            <div className="lg:col-span-7 bg-white hairline rounded-sm p-5 md:p-7 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 hairline-b">
                <div className="min-w-0">
                  <p className="text-xs font-mono text-[#6E6C62] tabular-nums">
                    {activeProject.code} · {activeDrawing.discipline} · {activeDrawing.zone}
                  </p>
                  <h2 className="font-mono text-xl font-semibold text-[#141413] mt-1 tabular-nums">
                    {activeDrawing.drawingNo} ({activeDrawing.currentRevision})
                  </h2>
                  <p className="text-sm text-[#57554E] mt-1">{activeDrawing.description}</p>
                </div>
                {latestRev && (
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(true)}
                    className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium hairline text-[#141413] hover:bg-[#EFECE5] rounded-sm shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    เปิดดูไฟล์ {latestRev.fileType}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <p className="text-[#6E6C62]">สถานะปัจจุบัน</p>
                  <div className="mt-1">
                    <ReviewStatusText status={activeDrawing.reviewStatus} />
                  </div>
                </div>
                <div>
                  <p className="text-[#6E6C62]">วันที่ส่งเอกสาร</p>
                  <p className="font-mono text-[#141413] mt-1 tabular-nums">
                    {formatDateDisplay(activeDrawing.latestSubmittedAt, calendarMode)}
                  </p>
                </div>
                <div>
                  <p className="text-[#6E6C62]">สรุปเวลาเทียบกำหนดส่ง</p>
                  <p className="text-[#141413] mt-1 tabular-nums">{deadline?.label}</p>
                </div>
              </div>

              {/* Decision Controls */}
              <div className="pt-4 hairline-t space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1.5">
                    ความเห็นผู้ตรวจสอบ / เหตุผล (จำเป็นสำหรับการสั่งแก้ไขหรือไม่อนุมัติ)
                  </label>
                  <textarea
                    rows={3}
                    value={comment}
                    onChange={(e) => {
                      setComment(e.target.value);
                      setError('');
                    }}
                    placeholder="ระบุรายละเอียดข้อสังเกตหรือเงื่อนไขการอนุมัติ..."
                    className="w-full p-3 text-sm bg-[#F7F6F2] hairline rounded-sm resize-none"
                  />
                </div>

                {error && (
                  <div className="flex items-center gap-2 text-xs text-[#9B3028]">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleDecision(ReviewStatus.Approved)}
                    className="h-11 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-medium bg-[#2F5D44] hover:bg-[#244A35] text-white rounded-sm transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    อนุมัติ (Approve)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(ReviewStatus.ReviseResubmit)}
                    className="h-11 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-medium bg-[#9A6319] hover:bg-[#7F5013] text-white rounded-sm transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    สั่งแก้ไข (Revise)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(ReviewStatus.Rejected)}
                    className="h-11 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-medium bg-white hairline border-[#9B3028] text-[#9B3028] hover:bg-[#9B3028]/5 rounded-sm transition-colors"
                  >
                    <XCircle className="w-4 h-4" />
                    ไม่อนุมัติ (Reject)
                  </button>
                </div>
              </div>

              {/* Approval History */}
              {activeDrawing.reviewLogs.length > 0 && (
                <div className="pt-4 hairline-t">
                  <h3 className="text-xs font-semibold text-[#141413] mb-3">ประวัติการพิจารณาก่อนหน้า</h3>
                  <div className="divide-y divide-[#E1DDD4]">
                    {[...activeDrawing.reviewLogs].reverse().map((log) => (
                      <div key={log.id} className="py-3 text-xs">
                        <div className="flex items-center justify-between">
                          <ReviewStatusText status={log.result} />
                          <span className="font-mono text-[#6E6C62] tabular-nums">
                            {log.revisionNo} · {formatDateTimeDisplay(log.actionAt, calendarMode)}
                          </span>
                        </div>
                        <p className="text-[#57554E] mt-1">{log.comment}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <DrawingPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        drawing={activeDrawing}
        revision={latestRev}
        project={activeProject}
        uploader={latestRev ? userMap.get(latestRev.uploadedById) : undefined}
        calendarMode={calendarMode}
        onDownload={(fn) => onToast(`เริ่มดาวน์โหลด ${fn} (ตัวอย่าง Phase 1)`)}
      />
    </div>
  );
}
