import { useMemo, useState } from 'react';
import { Upload } from 'lucide-react';
import {
  CalendarDisplayMode,
  Drawing,
  PreparationStatus,
  Project,
  ReviewStatus,
  User,
} from '../types/models';
import { evaluateDrawingDeadline, formatDateDisplay } from '../lib/dateUtils';
import { EmptyState, PageHeader, ReviewStatusText } from '../components/ui/Primitives';

interface Props {
  currentUser: User;
  projects: Project[];
  drawings: Drawing[];
  calendarMode: CalendarDisplayMode;
  onUpdatePrepStatus: (drawingId: string, status: PreparationStatus) => void;
  onOpenDrawing: (drawingId: string) => void;
  onGoToSubmission: (drawingId: string) => void;
}

export function TasksPage({
  currentUser,
  projects,
  drawings,
  calendarMode,
  onUpdatePrepStatus,
  onOpenDrawing,
  onGoToSubmission,
}: Props) {
  const [scope, setScope] = useState<'mine' | 'all'>(() =>
    drawings.some((d) => d.assignedUserId === currentUser.id) ? 'mine' : 'all'
  );

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const rows = useMemo(() => {
    const base = scope === 'mine' ? drawings.filter((d) => d.assignedUserId === currentUser.id) : drawings;
    return base
      .map((d) => {
        const project = projectMap.get(d.projectId);
        const deadline = project ? evaluateDrawingDeadline(d, project.constructionStartDate) : null;
        return { drawing: d, project, deadline };
      })
      .sort((a, b) => (a.deadline?.dueDateISO ?? '').localeCompare(b.deadline?.dueDateISO ?? ''));
  }, [drawings, currentUser.id, scope, projectMap]);

  const overdueGroup = rows.filter((r) => r.deadline?.isOverdueNow);
  const soonGroup = rows.filter(
    (r) =>
      !r.deadline?.isOverdueNow &&
      r.drawing.reviewStatus !== ReviewStatus.Approved &&
      (r.deadline?.state === 'due_today' || (r.deadline?.state === 'remaining' && r.deadline.days <= 7))
  );
  const activeGroup = rows.filter(
    (r) =>
      !r.deadline?.isOverdueNow &&
      r.drawing.reviewStatus !== ReviewStatus.Approved &&
      !(r.deadline?.state === 'due_today' || (r.deadline?.state === 'remaining' && r.deadline.days <= 7))
  );
  const completedGroup = rows.filter((r) => r.drawing.reviewStatus === ReviewStatus.Approved);

  const renderGroup = (title: string, tone: string, items: typeof rows) => {
    if (items.length === 0) return null;
    return (
      <section className="bg-white hairline rounded-sm overflow-hidden">
        <div className="px-5 py-3.5 bg-[#F7F6F2] hairline-b flex items-center justify-between">
          <h2 className={`text-xs font-semibold ${tone}`}>{title}</h2>
          <span className="font-mono text-xs text-[#6E6C62] tabular-nums">{items.length}</span>
        </div>
        <div className="divide-y divide-[#E1DDD4]">
          {items.map(({ drawing, project, deadline }) => (
            <div
              key={drawing.id}
              className="p-4 md:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#F7F6F2]/60 transition-colors"
            >
              <button
                type="button"
                onClick={() => onOpenDrawing(drawing.id)}
                className="text-left min-w-0 flex-1"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span className="font-mono font-semibold text-[#141413] tabular-nums hover:underline">
                    {drawing.drawingNo}
                  </span>
                  <span className="text-[#A6A497]">·</span>
                  <span className="text-[#6E6C62]">{project?.code}</span>
                  <span className="text-[#A6A497]">·</span>
                  <span className="font-mono text-[#6E6C62]">{drawing.currentRevision}</span>
                </div>
                <p className="text-sm text-[#141413] mt-0.5">{drawing.description}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-[11px]">
                  <ReviewStatusText status={drawing.reviewStatus} />
                  <span className="text-[#A6A497]">·</span>
                  <span className={`font-mono tabular-nums ${deadline?.isOverdueNow ? 'text-[#9B3028] font-medium' : 'text-[#6E6C62]'}`}>
                    {deadline?.label} ({formatDateDisplay(deadline?.dueDateISO, calendarMode)})
                  </span>
                </div>
              </button>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  aria-label={`เปลี่ยนสถานะจัดทำของ ${drawing.drawingNo}`}
                  value={drawing.preparationStatus}
                  onChange={(e) => onUpdatePrepStatus(drawing.id, e.target.value as PreparationStatus)}
                  className="h-9 px-2.5 text-xs bg-[#F7F6F2] hairline rounded-sm text-[#141413]"
                >
                  {Object.values(PreparationStatus).map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
                {drawing.reviewStatus !== ReviewStatus.Approved && (
                  <button
                    type="button"
                    onClick={() => onGoToSubmission(drawing.id)}
                    className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium bg-[#141413] text-white hover:bg-[#262623] rounded-sm whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    ส่งแบบ
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Task Assignment & Due Date"
        title="งานของฉัน"
        description={`ติดตามรายการแบบที่ต้องจัดทำเรียงตามความเร่งด่วนสำหรับ ${currentUser.nameTh}`}
        actions={
          <div className="flex items-center gap-1 p-1 bg-[#EFECE5] rounded-sm">
            <button
              type="button"
              onClick={() => setScope('mine')}
              className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap ${
                scope === 'mine' ? 'bg-white text-[#141413]' : 'text-[#57554E]'
              }`}
            >
              งานที่ฉันรับผิดชอบ
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap ${
                scope === 'all' ? 'bg-white text-[#141413]' : 'text-[#57554E]'
              }`}
            >
              ทุกงานในทีม
            </button>
          </div>
        }
      />

      {rows.length === 0 ? (
        <EmptyState
          title="ไม่มีงานที่ได้รับมอบหมายโดยตรง"
          description="สลับไปดูแท็บ “ทุกงานในทีม” เพื่อตรวจสอบรายการแบบที่กำลังดำเนินการทั้งหมด"
          action={
            <button
              type="button"
              onClick={() => setScope('all')}
              className="h-9 px-4 text-xs font-medium bg-[#141413] text-white rounded-sm"
            >
              ดูทุกงานในทีม
            </button>
          }
        />
      ) : (
        <div className="space-y-5">
          {renderGroup('เกินกำหนดส่ง (Overdue)', 'text-[#9B3028]', overdueGroup)}
          {renderGroup('ครบกำหนดวันนี้ / ภายใน 7 วัน', 'text-[#9A6319]', soonGroup)}
          {renderGroup('กำลังดำเนินการ / ยังไม่ถึงกำหนด', 'text-[#3B586B]', activeGroup)}
          {renderGroup('อนุมัติแล้ว (Approved)', 'text-[#2F5D44]', completedGroup)}
        </div>
      )}
    </div>
  );
}
