import { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import {
  CalendarDisplayMode,
  DisciplineItem,
  Drawing,
  Project,
  ReviewStatus,
  User,
} from '../types/models';
import { evaluateDrawingDeadline, formatDateDisplay } from '../lib/dateUtils';
import { REVIEW_STATUS_META } from '../lib/statusHelpers';
import { PageHeader, ReviewStatusText } from '../components/ui/Primitives';

type ReportType =
  | 'project-summary'
  | 'drawing-status'
  | 'overdue'
  | 'pending'
  | 'approval'
  | 'team'
  | 'history';

const REPORT_TABS: Array<{ id: ReportType; label: string }> = [
  { id: 'project-summary', label: 'สรุปโครงการ' },
  { id: 'drawing-status', label: 'สถานะแบบ' },
  { id: 'overdue', label: 'เกินกำหนด' },
  { id: 'pending', label: 'รอส่งตรวจ' },
  { id: 'approval', label: 'การอนุมัติ' },
  { id: 'team', label: 'ผลงานทีม' },
  { id: 'history', label: 'ประวัติการส่ง' },
];

interface Props {
  projects: Project[];
  drawings: Drawing[];
  users: User[];
  disciplines: DisciplineItem[];
  calendarMode: CalendarDisplayMode;
  onToast: (msg: string) => void;
}

export function ReportsPage({
  projects,
  drawings,
  users,
  disciplines,
  calendarMode,
  onToast,
}: Props) {
  const [reportType, setReportType] = useState<ReportType>('project-summary');
  const [projectFilter, setProjectFilter] = useState('all');
  const [disciplineFilter, setDisciplineFilter] = useState('all');
  const [userFilter, setUserFilter] = useState('all');

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const scoped = useMemo(() => {
    return drawings.filter((d) => {
      if (projectFilter !== 'all' && d.projectId !== projectFilter) return false;
      if (disciplineFilter !== 'all' && d.discipline !== disciplineFilter) return false;
      if (userFilter !== 'all' && d.assignedUserId !== userFilter) return false;
      return true;
    });
  }, [drawings, projectFilter, disciplineFilter, userFilter]);

  const projectSummaryRows = useMemo(() => {
    return projects
      .filter((p) => projectFilter === 'all' || p.id === projectFilter)
      .map((p) => {
        const list = scoped.filter((d) => d.projectId === p.id);
        const approved = list.filter((d) => d.reviewStatus === ReviewStatus.Approved).length;
        const pending = list.filter((d) => d.reviewStatus === ReviewStatus.NotSubmitted).length;
        const overdue = list.filter((d) => evaluateDrawingDeadline(d, p.constructionStartDate).isOverdueNow).length;
        const inReview = list.filter(
          (d) => d.reviewStatus === ReviewStatus.Submitted || d.reviewStatus === ReviewStatus.UnderReview
        ).length;
        return {
          project: p,
          total: list.length,
          approved,
          inReview,
          pending,
          overdue,
          pct: list.length ? Math.round((approved / list.length) * 100) : 0,
        };
      });
  }, [projects, projectFilter, scoped]);

  const teamRows = useMemo(() => {
    return users
      .filter((u) => userFilter === 'all' || u.id === userFilter)
      .map((u) => {
        const assigned = scoped.filter((d) => d.assignedUserId === u.id);
        const approved = assigned.filter((d) => d.reviewStatus === ReviewStatus.Approved).length;
        const overdue = assigned.filter((d) => {
          const p = projectMap.get(d.projectId);
          return p ? evaluateDrawingDeadline(d, p.constructionStartDate).isOverdueNow : false;
        }).length;
        return { user: u, assigned: assigned.length, approved, overdue };
      })
      .filter((r) => r.assigned > 0);
  }, [users, userFilter, scoped, projectMap]);

  const tableRows = useMemo(() => {
    const withDl = scoped.map((d) => {
      const p = projectMap.get(d.projectId);
      const dl = p ? evaluateDrawingDeadline(d, p.constructionStartDate) : null;
      return { drawing: d, project: p, deadline: dl };
    });
    if (reportType === 'overdue') return withDl.filter((r) => r.deadline?.isOverdueNow);
    if (reportType === 'pending') return withDl.filter((r) => r.drawing.reviewStatus === ReviewStatus.NotSubmitted);
    if (reportType === 'approval') return withDl.filter((r) => r.drawing.reviewStatus === ReviewStatus.Approved);
    return withDl;
  }, [scoped, projectMap, reportType]);

  const historyRows = useMemo(() => {
    const all: Array<{
      id: string;
      drawingNo: string;
      projectCode: string;
      revisionNo: string;
      fileName: string;
      submittedAt: string;
      uploader: string;
    }> = [];
    scoped.forEach((d) => {
      const p = projectMap.get(d.projectId);
      d.revisions.forEach((rev) => {
        all.push({
          id: rev.id,
          drawingNo: d.drawingNo,
          projectCode: p?.code ?? '',
          revisionNo: rev.revisionNo,
          fileName: rev.fileName,
          submittedAt: rev.submittedAt,
          uploader: userMap.get(rev.uploadedById)?.nameTh ?? '—',
        });
      });
    });
    return all.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }, [scoped, projectMap, userMap]);

  const handleExportCSV = () => {
    const headers = ['Project', 'Drawing No', 'Description', 'Discipline', 'Due Date (BE)', 'Status', 'Assignee'];
    const lines = tableRows.map(({ drawing, project, deadline }) => [
      project?.code ?? '',
      drawing.drawingNo,
      `"${drawing.description.replace(/"/g, '""')}"`,
      drawing.discipline,
      formatDateDisplay(deadline?.dueDateISO, calendarMode),
      REVIEW_STATUS_META[drawing.reviewStatus].labelTh,
      userMap.get(drawing.assignedUserId)?.nameTh ?? '',
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...lines.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ONEUP-Report-${reportType}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(`ส่งออกรายงาน ${reportType} เป็นไฟล์ CSV เรียบร้อย`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Executive Reports & Analytics"
        title="รายงานสรุปและวิเคราะห์ข้อมูล"
        description="ตัวเลขทั้งหมดคำนวณจากชุดข้อมูลทะเบียนแบบเดียวกับหน้า Dashboard และ Drawing Register"
        actions={
          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleExportCSV}
              className="h-10 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium bg-white hairline text-[#141413] hover:bg-[#EFECE5] rounded-sm whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-10 px-4 inline-flex items-center gap-1.5 text-xs font-medium bg-[#141413] text-white hover:bg-[#262623] rounded-sm whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              พิมพ์ / PDF
            </button>
          </div>
        }
      />

      {/* Report Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#EFECE5] rounded-sm overflow-x-auto no-print">
        {REPORT_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setReportType(t.id)}
            className={`px-3 py-2 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 transition-colors ${
              reportType === t.id ? 'bg-white text-[#141413]' : 'text-[#57554E] hover:text-[#141413]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 no-print">
        <select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="h-9 px-3 text-xs bg-white hairline rounded-sm">
          <option value="all">ทุกโครงการ</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.code} · {p.name}</option>
          ))}
        </select>
        <select value={disciplineFilter} onChange={(e) => setDisciplineFilter(e.target.value)} className="h-9 px-3 text-xs bg-white hairline rounded-sm">
          <option value="all">ทุกหมวดงาน</option>
          {disciplines.map((d) => (
            <option key={d.code} value={d.code}>{d.code} — {d.nameTh}</option>
          ))}
        </select>
        <select value={userFilter} onChange={(e) => setUserFilter(e.target.value)} className="h-9 px-3 text-xs bg-white hairline rounded-sm">
          <option value="all">ผู้รับผิดชอบทุกคน</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>{u.nameTh}</option>
          ))}
        </select>
      </div>

      {/* Report Body */}
      {reportType === 'project-summary' ? (
        <div className="space-y-6">
          <div className="bg-white hairline rounded-sm p-5 md:p-6">
            <h2 className="text-sm font-semibold text-[#141413] mb-4">เปรียบเทียบสถานะแบบรายโครงการ</h2>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={projectSummaryRows.map((r) => ({
                    name: r.project.code,
                    อนุมัติแล้ว: r.approved,
                    กำลังตรวจ: r.inReview,
                    รอส่งตรวจ: r.pending,
                    เกินกำหนด: r.overdue,
                  }))}
                  margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                >
                  <XAxis dataKey="name" tick={{ fill: '#57554E', fontSize: 12 }} axisLine={{ stroke: '#E1DDD4' }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#6E6C62', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#141413', border: 'none', color: '#fff', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="อนุมัติแล้ว" fill="#2F5D44" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="กำลังตรวจ" fill="#3B586B" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="รอส่งตรวจ" fill="#A6A497" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="เกินกำหนด" fill="#9B3028" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white hairline rounded-sm overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[700px]">
              <thead className="bg-[#F7F6F2] hairline-b text-[#6E6C62]">
                <tr>
                  <th className="py-3 px-4 font-medium">โครงการ</th>
                  <th className="py-3 px-4 font-medium text-right">ทั้งหมด</th>
                  <th className="py-3 px-4 font-medium text-right">อนุมัติแล้ว</th>
                  <th className="py-3 px-4 font-medium text-right">กำลังตรวจ</th>
                  <th className="py-3 px-4 font-medium text-right">ยังไม่ส่ง</th>
                  <th className="py-3 px-4 font-medium text-right">เกินกำหนด</th>
                  <th className="py-3 px-4 font-medium text-right">% อนุมัติ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1DDD4]">
                {projectSummaryRows.map((r) => (
                  <tr key={r.project.id}>
                    <td className="py-3.5 px-4">
                      <p className="font-mono font-semibold text-[#141413]">{r.project.code}</p>
                      <p className="text-[#57554E] mt-0.5">{r.project.name}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">{r.total}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#2F5D44] font-medium">{r.approved}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#3B586B]">{r.inReview}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#6E6C62]">{r.pending}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#9B3028] font-medium">{r.overdue}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#141413]">{r.pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : reportType === 'team' ? (
        <div className="bg-white hairline rounded-sm overflow-x-auto">
          <table className="w-full text-xs text-left min-w-[600px]">
            <thead className="bg-[#F7F6F2] hairline-b text-[#6E6C62]">
              <tr>
                <th className="py-3 px-4 font-medium">สมาชิกทีม</th>
                <th className="py-3 px-4 font-medium">บทบาท</th>
                <th className="py-3 px-4 font-medium text-right">รับผิดชอบทั้งหมด</th>
                <th className="py-3 px-4 font-medium text-right">อนุมัติแล้ว</th>
                <th className="py-3 px-4 font-medium text-right">เกินกำหนด</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1DDD4]">
              {teamRows.map((r) => (
                <tr key={r.user.id}>
                  <td className="py-3.5 px-4 font-medium text-[#141413]">{r.user.nameTh}</td>
                  <td className="py-3.5 px-4 text-[#57554E]">{r.user.role}</td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums">{r.assigned}</td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#2F5D44]">{r.approved}</td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#9B3028]">{r.overdue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : reportType === 'history' ? (
        <div className="bg-white hairline rounded-sm overflow-x-auto">
          <table className="w-full text-xs text-left min-w-[700px]">
            <thead className="bg-[#F7F6F2] hairline-b text-[#6E6C62]">
              <tr>
                <th className="py-3 px-4 font-medium">วันที่ส่ง</th>
                <th className="py-3 px-4 font-medium">โครงการ</th>
                <th className="py-3 px-4 font-medium">เลขที่แบบ / Rev</th>
                <th className="py-3 px-4 font-medium">ชื่อไฟล์</th>
                <th className="py-3 px-4 font-medium">ผู้อัปโหลด</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1DDD4]">
              {historyRows.map((h) => (
                <tr key={h.id}>
                  <td className="py-3.5 px-4 font-mono tabular-nums">{formatDateDisplay(h.submittedAt, calendarMode)}</td>
                  <td className="py-3.5 px-4 font-mono text-[#6E6C62]">{h.projectCode}</td>
                  <td className="py-3.5 px-4 font-mono font-medium text-[#141413]">{h.drawingNo} · {h.revisionNo}</td>
                  <td className="py-3.5 px-4 font-mono text-[#57554E]">{h.fileName}</td>
                  <td className="py-3.5 px-4 text-[#57554E]">{h.uploader}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white hairline rounded-sm overflow-x-auto">
          <table className="w-full text-xs text-left min-w-[760px]">
            <thead className="bg-[#F7F6F2] hairline-b text-[#6E6C62]">
              <tr>
                <th className="py-3 px-4 font-medium">เลขที่แบบ</th>
                <th className="py-3 px-4 font-medium">รายละเอียด</th>
                <th className="py-3 px-4 font-medium">หมวด</th>
                <th className="py-3 px-4 font-medium">กำหนดส่ง</th>
                <th className="py-3 px-4 font-medium">สถานะเวลา</th>
                <th className="py-3 px-4 font-medium">สถานะตรวจ</th>
                <th className="py-3 px-4 font-medium">ผู้รับผิดชอบ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1DDD4]">
              {tableRows.map(({ drawing, project, deadline }) => (
                <tr key={drawing.id}>
                  <td className="py-3.5 px-4 font-mono font-medium text-[#141413] whitespace-nowrap">
                    {drawing.drawingNo}
                    <span className="block text-[11px] text-[#6E6C62]">{project?.code}</span>
                  </td>
                  <td className="py-3.5 px-4 text-[#141413] max-w-[260px] truncate">{drawing.description}</td>
                  <td className="py-3.5 px-4 font-mono text-[#57554E]">{drawing.discipline}</td>
                  <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap">
                    {formatDateDisplay(deadline?.dueDateISO, calendarMode)}
                  </td>
                  <td className={`py-3.5 px-4 whitespace-nowrap tabular-nums ${deadline?.isOverdueNow ? 'text-[#9B3028] font-medium' : 'text-[#57554E]'}`}>
                    {deadline?.label}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <ReviewStatusText status={drawing.reviewStatus} />
                  </td>
                  <td className="py-3.5 px-4 text-[#57554E] whitespace-nowrap">
                    {userMap.get(drawing.assignedUserId)?.nameTh ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
