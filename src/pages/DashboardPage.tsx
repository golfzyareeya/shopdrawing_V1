import { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { ArrowUpRight, Plus, Upload } from 'lucide-react';
import {
  CalendarDisplayMode,
  Drawing,
  PreparationStatus,
  Priority,
  Project,
  ReviewStatus,
  User,
} from '../types/models';
import { evaluateDrawingDeadline, formatDateDisplay, formatDateTimeDisplay } from '../lib/dateUtils';
import { REVIEW_STATUS_META } from '../lib/statusHelpers';
import { PageHeader, PrepStatusText, ReviewStatusText } from '../components/ui/Primitives';

interface Props {
  projects: Project[];
  drawings: Drawing[];
  users: User[];
  calendarMode: CalendarDisplayMode;
  onOpenDrawing: (drawingId: string) => void;
  onOpenProject: (projectId: string) => void;
  onNavigateRegister: (filterPreset?: string) => void;
  onNavigateSubmission: () => void;
  onNavigateProjects: () => void;
}

export function DashboardPage({
  projects,
  drawings,
  users,
  calendarMode,
  onOpenDrawing,
  onOpenProject,
  onNavigateRegister,
  onNavigateSubmission,
  onNavigateProjects,
}: Props) {
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const scopedDrawings = useMemo(() => {
    if (selectedProjectId === 'all') return drawings;
    return drawings.filter((d) => d.projectId === selectedProjectId);
  }, [drawings, selectedProjectId]);

  const stats = useMemo(() => {
    let approved = 0;
    let inProgress = 0;
    let underReview = 0;
    let reviseResubmit = 0;
    let overdue = 0;
    let notStarted = 0;
    let submitted = 0;
    let rejected = 0;

    scopedDrawings.forEach((d) => {
      const p = projectMap.get(d.projectId);
      const deadline = p ? evaluateDrawingDeadline(d, p.constructionStartDate) : null;
      if (deadline?.isOverdueNow) overdue += 1;

      if (d.preparationStatus === PreparationStatus.InProgress) inProgress += 1;
      if (d.preparationStatus === PreparationStatus.NotStarted) notStarted += 1;

      if (d.reviewStatus === ReviewStatus.Approved) approved += 1;
      else if (d.reviewStatus === ReviewStatus.UnderReview) underReview += 1;
      else if (d.reviewStatus === ReviewStatus.Submitted) submitted += 1;
      else if (d.reviewStatus === ReviewStatus.ReviseResubmit) reviseResubmit += 1;
      else if (d.reviewStatus === ReviewStatus.Rejected) rejected += 1;
    });

    const total = scopedDrawings.length;
    const approvalPct = total > 0 ? Math.round((approved / total) * 100) : 0;

    return {
      total,
      approved,
      inProgress,
      underReview,
      submitted,
      reviseResubmit,
      rejected,
      overdue,
      notStarted,
      approvalPct,
    };
  }, [scopedDrawings, projectMap]);

  const statusChartData = [
    { name: 'อนุมัติแล้ว', value: stats.approved, color: '#2F5D44' },
    { name: 'กำลังตรวจ', value: stats.underReview + stats.submitted, color: '#3B586B' },
    { name: 'แก้ไขส่งใหม่', value: stats.reviseResubmit, color: '#9A6319' },
    { name: 'ไม่อนุมัติ', value: stats.rejected, color: '#9B3028' },
    { name: 'ยังไม่ส่ง', value: scopedDrawings.filter((d) => d.reviewStatus === ReviewStatus.NotSubmitted).length, color: '#A6A497' },
  ];

  const disciplineData = useMemo(() => {
    const map = new Map<string, { code: string; total: number; approved: number }>();
    scopedDrawings.forEach((d) => {
      const curr = map.get(d.discipline) ?? { code: d.discipline, total: 0, approved: 0 };
      curr.total += 1;
      if (d.reviewStatus === ReviewStatus.Approved) curr.approved += 1;
      map.set(d.discipline, curr);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [scopedDrawings]);

  const criticalDrawings = useMemo(() => {
    return scopedDrawings
      .map((d) => {
        const p = projectMap.get(d.projectId);
        const deadline = p ? evaluateDrawingDeadline(d, p.constructionStartDate) : null;
        return { drawing: d, project: p, deadline };
      })
      .filter(
        ({ drawing, deadline }) =>
          deadline?.isOverdueNow ||
          drawing.reviewStatus === ReviewStatus.ReviseResubmit ||
          drawing.priority === Priority.Critical
      )
      .sort((a, b) => {
        const aOver = a.deadline?.isOverdueNow ? 0 : 1;
        const bOver = b.deadline?.isOverdueNow ? 0 : 1;
        if (aOver !== bOver) return aOver - bOver;
        return (a.deadline?.dueDateISO ?? '').localeCompare(b.deadline?.dueDateISO ?? '');
      })
      .slice(0, 6);
  }, [scopedDrawings, projectMap]);

  const recentActivities = useMemo(() => {
    const items: Array<{
      id: string;
      drawingId: string;
      drawingNo: string;
      action: string;
      actor: string;
      at: string;
      tone: string;
    }> = [];

    scopedDrawings.forEach((d) => {
      d.reviewLogs.forEach((log) => {
        const actor = userMap.get(log.reviewerId);
        items.push({
          id: log.id,
          drawingId: d.id,
          drawingNo: d.drawingNo,
          action: `${REVIEW_STATUS_META[log.result].labelTh} (${log.revisionNo})`,
          actor: actor?.nameTh ?? '—',
          at: log.actionAt,
          tone: REVIEW_STATUS_META[log.result].textClass,
        });
      });
      d.revisions.forEach((rev) => {
        const actor = userMap.get(rev.uploadedById);
        items.push({
          id: rev.id,
          drawingId: d.id,
          drawingNo: d.drawingNo,
          action: `อัปโหลดเอกสาร ${rev.revisionNo}`,
          actor: actor?.nameTh ?? '—',
          at: rev.uploadedAt,
          tone: 'text-[#3B586B]',
        });
      });
    });

    return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  }, [scopedDrawings, userMap]);

  const kpiItems = [
    { label: 'แบบทั้งหมด', sub: 'Total Drawings', value: stats.total, tone: 'text-[#141413]', filter: 'all' },
    { label: 'อนุมัติแล้ว', sub: 'Approved', value: stats.approved, tone: 'text-[#2F5D44]', filter: 'Approved' },
    { label: 'กำลังจัดทำ', sub: 'In Progress', value: stats.inProgress, tone: 'text-[#3B586B]', filter: 'InProgress' },
    { label: 'กำลังตรวจสอบ', sub: 'Under Review', value: stats.underReview + stats.submitted, tone: 'text-[#3B586B]', filter: 'UnderReview' },
    { label: 'เกินกำหนด', sub: 'Overdue', value: stats.overdue, tone: 'text-[#9B3028]', filter: 'Overdue' },
    { label: 'ยังไม่เริ่ม', sub: 'Not Started', value: stats.notStarted, tone: 'text-[#6E6C62]', filter: 'NotStarted' },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="ONEUP · ภาพรวมผู้บริหารและทีมวิศวกรรม"
        title="สรุปสถานะ Shop Drawing"
        description="ติดตามความคืบหน้าการอนุมัติ รายการเกินกำหนด และเอกสารเร่งด่วนข้ามทุกโครงการแบบเรียลไทม์"
        actions={
          <>
            <select
              aria-label="กรองตามโครงการ"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="h-10 px-3 text-xs font-medium bg-white hairline rounded-sm text-[#141413] min-w-[180px]"
            >
              <option value="all">ทุกโครงการ ({projects.length})</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onNavigateSubmission}
              className="h-10 px-4 inline-flex items-center gap-2 text-xs font-medium bg-[#141413] text-white hover:bg-[#262623] rounded-sm transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              ส่งเอกสารใหม่
            </button>
          </>
        }
      />

      {/* Editorial KPI Ledger Row (single elevation, hairline grid) */}
      <section aria-label="ตัวชี้วัดหลัก" className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 bg-white hairline rounded-sm divide-y sm:divide-y-0 sm:divide-x divide-[#E1DDD4]">
        {kpiItems.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onNavigateRegister(item.filter)}
            className="text-left p-5 hover:bg-[#F7F6F2] transition-colors flex flex-col justify-between min-h-[112px]"
          >
            <div>
              <p className="text-xs font-medium text-[#141413]">{item.label}</p>
              <p className="text-[11px] text-[#6E6C62] mt-0.5">{item.sub}</p>
            </div>
            <p className={`font-mono text-3xl font-semibold tabular-nums mt-4 ${item.tone}`}>
              {item.value}
            </p>
          </button>
        ))}
      </section>

      {/* Overall Approval Progress Strip */}
      <section className="bg-white hairline rounded-sm p-5 md:p-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-4">
          <div>
            <p className="text-xs text-[#6E6C62] mb-1">Overall Approval Progress</p>
            <h2 className="text-lg font-semibold text-[#141413]">ความคืบหน้าการอนุมัติภาพรวม</h2>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-4xl font-semibold text-[#141413] tabular-nums">
              {stats.approvalPct}%
            </span>
            <span className="text-xs text-[#6E6C62] font-mono tabular-nums">
              ({stats.approved} / {stats.total} แบบ)
            </span>
          </div>
        </div>
        <div className="h-2.5 w-full bg-[#EFECE5] rounded-sm overflow-hidden flex">
          <div
            style={{ width: `${stats.total ? (stats.approved / stats.total) * 100 : 0}%` }}
            className="h-full bg-[#2F5D44] transition-all duration-300"
          />
          <div
            style={{ width: `${stats.total ? ((stats.underReview + stats.submitted) / stats.total) * 100 : 0}%` }}
            className="h-full bg-[#3B586B] transition-all duration-300"
          />
          <div
            style={{ width: `${stats.total ? (stats.reviseResubmit / stats.total) * 100 : 0}%` }}
            className="h-full bg-[#9A6319] transition-all duration-300"
          />
          <div
            style={{ width: `${stats.total ? (stats.rejected / stats.total) * 100 : 0}%` }}
            className="h-full bg-[#9B3028] transition-all duration-300"
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-4 text-xs text-[#57554E]">
          <span>อนุมัติแล้ว: <strong className="font-mono text-[#2F5D44] tabular-nums">{stats.approved}</strong></span>
          <span>รอตรวจ / กำลังตรวจ: <strong className="font-mono text-[#3B586B] tabular-nums">{stats.underReview + stats.submitted}</strong></span>
          <span>แก้ไขและส่งใหม่: <strong className="font-mono text-[#9A6319] tabular-nums">{stats.reviseResubmit}</strong></span>
          <span>ไม่อนุมัติ: <strong className="font-mono text-[#9B3028] tabular-nums">{stats.rejected}</strong></span>
        </div>
      </section>

      {/* Analytics Row: Status Distribution + Discipline Progress */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white hairline rounded-sm p-5 md:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-sm font-semibold text-[#141413]">สัดส่วนตามสถานะการตรวจสอบ</h2>
              <p className="text-xs text-[#6E6C62] mt-0.5">แยกจากสถานะการจัดทำแบบ (Preparation Status)</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateRegister()}
              className="text-xs text-[#57554E] hover:text-[#141413] inline-flex items-center gap-1 whitespace-nowrap"
            >
              ดูทะเบียนแบบ
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-[240px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <XAxis
                  dataKey="name"
                  axisLine={{ stroke: '#E1DDD4' }}
                  tickLine={false}
                  tick={{ fill: '#57554E', fontSize: 12 }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#6E6C62', fontSize: 11 }}
                />
                <Tooltip
                  cursor={{ fill: '#F7F6F2' }}
                  contentStyle={{
                    backgroundColor: '#141413',
                    border: 'none',
                    borderRadius: 2,
                    color: '#FFFFFF',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="value" radius={[2, 2, 0, 0]} maxBarSize={48}>
                  {statusChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white hairline rounded-sm p-5 md:p-6 flex flex-col">
          <div className="mb-5">
            <h2 className="text-sm font-semibold text-[#141413]">ความคืบหน้าแยกตามหมวดงาน</h2>
            <p className="text-xs text-[#6E6C62] mt-0.5">จำนวนแบบที่อนุมัติแล้วเทียบกับแบบทั้งหมด</p>
          </div>
          <div className="space-y-4 flex-1">
            {disciplineData.map((disc) => {
              const pct = disc.total ? Math.round((disc.approved / disc.total) * 100) : 0;
              return (
                <div key={disc.code}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-mono font-medium text-[#141413]">{disc.code}</span>
                    <span className="font-mono text-[#6E6C62] tabular-nums">
                      {disc.approved}/{disc.total} · {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#EFECE5] rounded-sm overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full bg-[#141413] transition-all duration-300"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Critical Drawings + Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white hairline rounded-sm p-5 md:p-6">
          <div className="flex items-center justify-between mb-4 pb-3 hairline-b">
            <div>
              <h2 className="text-sm font-semibold text-[#141413]">รายการแบบเร่งด่วน / เกินกำหนด</h2>
              <p className="text-xs text-[#6E6C62] mt-0.5">Critical Drawings & Overdue Watchlist</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateRegister('Overdue')}
              className="text-xs text-[#57554E] hover:text-[#141413] whitespace-nowrap"
            >
              ดูทั้งหมด
            </button>
          </div>

          {criticalDrawings.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#6E6C62]">ไม่มีแบบเร่งด่วนหรือเกินกำหนดในขณะนี้</p>
          ) : (
            <div className="divide-y divide-[#E1DDD4]">
              {criticalDrawings.map(({ drawing, project, deadline }) => (
                <button
                  key={drawing.id}
                  type="button"
                  onClick={() => onOpenDrawing(drawing.id)}
                  className="w-full text-left py-3.5 hover:bg-[#F7F6F2] -mx-2 px-2 rounded-sm transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-mono font-semibold text-[#141413] tabular-nums">
                        {drawing.drawingNo}
                      </span>
                      <span className="text-[#A6A497]">·</span>
                      <span className="text-[#6E6C62]">{project?.code}</span>
                      <span className="text-[#A6A497]">·</span>
                      <span className="text-[#6E6C62]">{drawing.discipline}</span>
                    </div>
                    <p className="text-sm text-[#141413] mt-0.5 truncate">{drawing.description}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[11px]">
                      <PrepStatusText status={drawing.preparationStatus} />
                      <span className="text-[#A6A497]">/</span>
                      <ReviewStatusText status={drawing.reviewStatus} />
                    </div>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <p
                      className={`text-xs font-medium tabular-nums ${
                        deadline?.isOverdueNow
                          ? 'text-[#9B3028]'
                          : deadline?.state === 'due_today'
                          ? 'text-[#9A6319]'
                          : 'text-[#57554E]'
                      }`}
                    >
                      {deadline?.label}
                    </p>
                    <p className="text-[11px] font-mono text-[#6E6C62] mt-0.5 tabular-nums">
                      ครบกำหนด {formatDateDisplay(deadline?.dueDateISO, calendarMode)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white hairline rounded-sm p-5 md:p-6">
          <div className="flex items-center justify-between mb-4 pb-3 hairline-b">
            <div>
              <h2 className="text-sm font-semibold text-[#141413]">ความเคลื่อนไหวล่าสุด</h2>
              <p className="text-xs text-[#6E6C62] mt-0.5">Recent Activities</p>
            </div>
          </div>
          <div className="divide-y divide-[#E1DDD4]">
            {recentActivities.map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => onOpenDrawing(act.drawingId)}
                className="w-full text-left py-3 hover:bg-[#F7F6F2] -mx-2 px-2 rounded-sm transition-colors"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-medium text-[#141413] tabular-nums">{act.drawingNo}</span>
                  <span className={`font-medium whitespace-nowrap ${act.tone}`}>{act.action}</span>
                </div>
                <p className="text-[11px] text-[#6E6C62] mt-1 tabular-nums">
                  {act.actor} · {formatDateTimeDisplay(act.at, calendarMode)}
                </p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Active Projects Quick Strip */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-[#141413]">โครงการที่กำลังดูแล</h2>
          <button
            type="button"
            onClick={onNavigateProjects}
            className="text-xs text-[#57554E] hover:text-[#141413] inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            จัดการโครงการ
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {projects.map((project) => {
            const pDrawings = drawings.filter((d) => d.projectId === project.id);
            const pApproved = pDrawings.filter((d) => d.reviewStatus === ReviewStatus.Approved).length;
            const pPct = pDrawings.length ? Math.round((pApproved / pDrawings.length) * 100) : 0;
            return (
              <button
                key={project.id}
                type="button"
                onClick={() => onOpenProject(project.id)}
                className="text-left bg-white hairline rounded-sm overflow-hidden hover:border-[#141413] transition-colors flex flex-col"
              >
                <div className="aspect-[16/9] bg-[#EFECE5] overflow-hidden">
                  <img
                    src={project.imageUrl}
                    alt={project.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-[11px] font-mono text-[#6E6C62] tabular-nums">
                      {project.code} · Day 0: {formatDateDisplay(project.constructionStartDate, calendarMode)}
                    </p>
                    <h3 className="text-sm font-semibold text-[#141413] mt-1">{project.name}</h3>
                    <p className="text-xs text-[#57554E] mt-0.5 truncate">{project.client}</p>
                  </div>
                  <div className="mt-4 pt-3 hairline-t flex items-center justify-between text-xs">
                    <span className="text-[#6E6C62] font-mono tabular-nums">
                      {pApproved}/{pDrawings.length} อนุมัติ
                    </span>
                    <span className="font-mono font-semibold text-[#141413] tabular-nums">{pPct}%</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
