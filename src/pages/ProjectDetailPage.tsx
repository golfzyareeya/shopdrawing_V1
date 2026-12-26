import { useMemo, useState } from 'react';
import { ArrowLeft, Archive, ArrowUpRight, Calendar, MessageSquare } from 'lucide-react';
import {
  CalendarDisplayMode,
  Drawing,
  Project,
  ProjectStatus,
  ReviewStatus,
  User,
} from '../types/models';
import { evaluateDrawingDeadline, formatDateDisplay } from '../lib/dateUtils';
import { PROJECT_STATUS_META } from '../lib/statusHelpers';
import { Modal, ReviewStatusText } from '../components/ui/Primitives';

interface Props {
  project: Project;
  drawings: Drawing[];
  users: User[];
  calendarMode: CalendarDisplayMode;
  onBack: () => void;
  onOpenRegisterForProject: (projectId: string) => void;
  onOpenDrawing: (drawingId: string) => void;
  onOpenProjectChat: (projectId: string) => void;
  onUpdateProject: (updated: Project) => void;
}

export function ProjectDetailPage({
  project,
  drawings,
  users,
  calendarMode,
  onBack,
  onOpenRegisterForProject,
  onOpenDrawing,
  onOpenProjectChat,
  onUpdateProject,
}: Props) {
  const [editDay0Open, setEditDay0Open] = useState(false);
  const [draftStartDate, setDraftStartDate] = useState(project.constructionStartDate);
  const [archiveConfirm, setArchiveConfirm] = useState(false);

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const projectDrawings = useMemo(
    () => drawings.filter((d) => d.projectId === project.id),
    [drawings, project.id]
  );

  const metrics = useMemo(() => {
    const total = projectDrawings.length;
    const approved = projectDrawings.filter((d) => d.reviewStatus === ReviewStatus.Approved).length;
    const overdue = projectDrawings.filter(
      (d) => evaluateDrawingDeadline(d, project.constructionStartDate).isOverdueNow
    ).length;
    const inReview = projectDrawings.filter(
      (d) => d.reviewStatus === ReviewStatus.Submitted || d.reviewStatus === ReviewStatus.UnderReview
    ).length;
    const revise = projectDrawings.filter((d) => d.reviewStatus === ReviewStatus.ReviseResubmit).length;
    return {
      total,
      approved,
      overdue,
      inReview,
      revise,
      pct: total ? Math.round((approved / total) * 100) : 0,
    };
  }, [projectDrawings, project.constructionStartDate]);

  const pm = userMap.get(project.pmId);
  const team = project.teamIds.map((id) => userMap.get(id)).filter((u): u is User => Boolean(u));
  const statusMeta = PROJECT_STATUS_META[project.status];

  const handleSaveDay0 = () => {
    if (!draftStartDate) return;
    onUpdateProject({
      ...project,
      constructionStartDate: draftStartDate,
      updatedAt: new Date().toISOString(),
    });
    setEditDay0Open(false);
  };

  const handleArchiveToggle = () => {
    onUpdateProject({
      ...project,
      status: project.status === ProjectStatus.Archived ? ProjectStatus.Active : ProjectStatus.Archived,
      updatedAt: new Date().toISOString(),
    });
    setArchiveConfirm(false);
  };

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57554E] hover:text-[#141413]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        กลับหน้ารายการโครงการ
      </button>

      {/* Architectural Project Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 bg-white hairline rounded-sm overflow-hidden items-stretch">
        <div className="lg:col-span-5 aspect-[16/10] lg:aspect-auto bg-[#EFECE5]">
          <img
            src={project.imageUrl}
            alt={project.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="lg:col-span-7 p-6 md:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className="font-mono font-semibold text-[#141413] tabular-nums">{project.code}</span>
              <span className="text-[#A6A497]">·</span>
              <span className={`font-medium ${statusMeta.textClass}`}>{statusMeta.labelTh}</span>
              <span className="text-[#A6A497]">·</span>
              <span className="text-[#6E6C62]">{project.location}</span>
            </div>
            <h1 className="font-[var(--font-display)] text-2xl md:text-3xl font-semibold text-[#141413] mt-2 text-balance">
              {project.name}
            </h1>
            <p className="text-sm text-[#57554E] mt-1">{project.client}</p>
            <p className="text-sm text-[#57554E] mt-4 leading-relaxed max-w-2xl">
              {project.description || 'ยังไม่มีรายละเอียดเพิ่มเติมของโครงการนี้'}
            </p>
          </div>

          <div className="mt-6 pt-5 hairline-t flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-6 text-xs">
              <div>
                <p className="text-[#6E6C62]">วันเริ่มก่อสร้าง (Day 0)</p>
                <p className="font-mono font-semibold text-[#141413] mt-0.5 tabular-nums">
                  {formatDateDisplay(project.constructionStartDate, calendarMode)}
                </p>
              </div>
              <div>
                <p className="text-[#6E6C62]">ผู้จัดการโครงการ</p>
                <p className="font-medium text-[#141413] mt-0.5">{pm?.nameTh ?? '—'}</p>
              </div>
              {project.areaSqm > 0 && (
                <div>
                  <p className="text-[#6E6C62]">พื้นที่โครงการ</p>
                  <p className="font-mono font-medium text-[#141413] mt-0.5 tabular-nums">
                    {project.areaSqm.toLocaleString()} ตร.ม.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraftStartDate(project.constructionStartDate);
                  setEditDay0Open(true);
                }}
                className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium hairline text-[#141413] hover:bg-[#EFECE5] rounded-sm"
              >
                <Calendar className="w-3.5 h-3.5" />
                ปรับ Day 0
              </button>
              <button
                type="button"
                onClick={() => setArchiveConfirm(true)}
                className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium hairline text-[#57554E] hover:text-[#141413] hover:bg-[#EFECE5] rounded-sm"
              >
                <Archive className="w-3.5 h-3.5" />
                {project.status === ProjectStatus.Archived ? 'เปิดใช้งานอีกครั้ง' : 'เก็บถาวร'}
              </button>
              <button
                type="button"
                onClick={() => onOpenProjectChat(project.id)}
                className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium hairline text-[#141413] hover:bg-[#EFECE5] rounded-sm"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                แชทห้องนี้
              </button>
              <button
                type="button"
                onClick={() => onOpenRegisterForProject(project.id)}
                className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-medium bg-[#141413] text-white hover:bg-[#262623] rounded-sm"
              >
                เปิดทะเบียนแบบ
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Project KPI Row */}
      <section className="grid grid-cols-2 sm:grid-cols-5 bg-white hairline rounded-sm divide-y sm:divide-y-0 sm:divide-x divide-[#E1DDD4]">
        <div className="p-4 md:p-5">
          <p className="text-xs text-[#6E6C62]">แบบทั้งหมด</p>
          <p className="font-mono text-2xl font-semibold text-[#141413] mt-2 tabular-nums">{metrics.total}</p>
        </div>
        <div className="p-4 md:p-5">
          <p className="text-xs text-[#6E6C62]">อนุมัติแล้ว</p>
          <p className="font-mono text-2xl font-semibold text-[#2F5D44] mt-2 tabular-nums">{metrics.approved}</p>
        </div>
        <div className="p-4 md:p-5">
          <p className="text-xs text-[#6E6C62]">รอตรวจ / กำลังตรวจ</p>
          <p className="font-mono text-2xl font-semibold text-[#3B586B] mt-2 tabular-nums">{metrics.inReview}</p>
        </div>
        <div className="p-4 md:p-5">
          <p className="text-xs text-[#6E6C62]">เกินกำหนด</p>
          <p className="font-mono text-2xl font-semibold text-[#9B3028] mt-2 tabular-nums">{metrics.overdue}</p>
        </div>
        <div className="p-4 md:p-5 col-span-2 sm:col-span-1">
          <p className="text-xs text-[#6E6C62]">ความคืบหน้า</p>
          <p className="font-mono text-2xl font-semibold text-[#141413] mt-2 tabular-nums">{metrics.pct}%</p>
        </div>
      </section>

      {/* Team + Project Drawing Register Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white hairline rounded-sm p-5 md:p-6">
          <div className="flex items-center justify-between mb-4 pb-3 hairline-b">
            <h2 className="text-sm font-semibold text-[#141413]">รายการแบบในโครงการ</h2>
            <button
              type="button"
              onClick={() => onOpenRegisterForProject(project.id)}
              className="text-xs text-[#57554E] hover:text-[#141413]"
            >
              จัดการทั้งหมด
            </button>
          </div>
          <div className="divide-y divide-[#E1DDD4]">
            {projectDrawings.map((d) => {
              const dl = evaluateDrawingDeadline(d, project.constructionStartDate);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onOpenDrawing(d.id)}
                  className="w-full text-left py-3.5 hover:bg-[#F7F6F2] -mx-2 px-2 rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#141413] tabular-nums">{d.drawingNo}</span>
                      <span className="text-[#A6A497]">·</span>
                      <span className="text-[#6E6C62]">{d.discipline}</span>
                      <span className="text-[#A6A497]">·</span>
                      <span className="font-mono text-[#6E6C62]">{d.currentRevision}</span>
                    </div>
                    <p className="text-sm text-[#141413] mt-0.5 truncate">{d.description}</p>
                  </div>
                  <div className="sm:text-right shrink-0 space-y-0.5">
                    <ReviewStatusText status={d.reviewStatus} />
                    <p className={`text-[11px] tabular-nums ${dl.isOverdueNow ? 'text-[#9B3028]' : 'text-[#6E6C62]'}`}>
                      {dl.label} · {formatDateDisplay(dl.dueDateISO, calendarMode)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white hairline rounded-sm p-5 md:p-6">
          <h2 className="text-sm font-semibold text-[#141413] mb-4 pb-3 hairline-b">ทีมงานโครงการ ({team.length})</h2>
          <div className="divide-y divide-[#E1DDD4]">
            {team.map((member) => (
              <div key={member.id} className="py-3 flex items-center gap-3">
                <div className="w-9 h-9 bg-[#EFECE5] text-[#141413] text-xs font-semibold flex items-center justify-center rounded-sm shrink-0">
                  {member.initials}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#141413] truncate">{member.nameTh}</p>
                  <p className="text-[11px] text-[#6E6C62] truncate">{member.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Adjust Day 0 Modal */}
      <Modal
        open={editDay0Open}
        onClose={() => setEditDay0Open(false)}
        title="ปรับวันเริ่มก่อสร้าง (Day 0)"
        subtitle="วันครบกำหนด (Due Date) ของแบบทั้งหมดในโครงการจะคำนวณใหม่อัตโนมัติ"
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#141413] mb-1.5">วันเริ่มก่อสร้างใหม่ (ISO / ค.ศ.)</label>
            <input
              type="date"
              value={draftStartDate}
              onChange={(e) => setDraftStartDate(e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono bg-[#F7F6F2] hairline rounded-sm"
            />
            <p className="text-xs text-[#6E6C62] mt-1.5">
              แสดงผลแบบไทย: {formatDateDisplay(draftStartDate, 'BE')}
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-3 hairline-t">
            <button
              type="button"
              onClick={() => setEditDay0Open(false)}
              className="h-9 px-4 text-xs text-[#57554E] hover:bg-[#EFECE5] rounded-sm"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={handleSaveDay0}
              className="h-9 px-4 text-xs font-medium bg-[#141413] text-white rounded-sm"
            >
              บันทึกและคำนวณใหม่
            </button>
          </div>
        </div>
      </Modal>

      {/* Archive Protection Modal */}
      <Modal
        open={archiveConfirm}
        onClose={() => setArchiveConfirm(false)}
        title={project.status === ProjectStatus.Archived ? 'เปิดใช้งานโครงการอีกครั้ง' : 'ยืนยันการเก็บถาวรโครงการ'}
        size="sm"
      >
        <p className="text-sm text-[#57554E] leading-relaxed">
          {project.status === ProjectStatus.Archived
            ? `โครงการ ${project.code} จะถูกเปลี่ยนสถานะเป็นกำลังดำเนินการ`
            : `เพื่อความปลอดภัยของประวัติเอกสาร โครงการ ${project.code} จะไม่ถูกลบออกจากฐานข้อมูล แต่จะถูกย้ายเป็นสถานะเก็บถาวร (Archived)`}
        </p>
        <div className="flex justify-end gap-2 pt-5 mt-5 hairline-t">
          <button
            type="button"
            onClick={() => setArchiveConfirm(false)}
            className="h-9 px-4 text-xs text-[#57554E] hover:bg-[#EFECE5] rounded-sm"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={handleArchiveToggle}
            className="h-9 px-4 text-xs font-medium bg-[#141413] text-white rounded-sm"
          >
            ยืนยัน
          </button>
        </div>
      </Modal>
    </div>
  );
}
