import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  SlidersHorizontal,
  Download,
  Upload,
  ArrowUpDown,
  AlertCircle,
  Check,
  X,
} from 'lucide-react';
import {
  CalendarDisplayMode,
  DisciplineCode,
  DisciplineItem,
  Drawing,
  PreparationStatus,
  Priority,
  Project,
  ReviewStatus,
  User,
} from '../types/models';
import { calculateDueDate, evaluateDrawingDeadline, formatDateDisplay } from '../lib/dateUtils';
import { PREP_STATUS_META, PRIORITY_META, REVIEW_STATUS_META } from '../lib/statusHelpers';
import { EmptyState, Modal, PageHeader, PrepStatusText, ReviewStatusText } from '../components/ui/Primitives';

interface Props {
  projects: Project[];
  drawings: Drawing[];
  users: User[];
  disciplines: DisciplineItem[];
  calendarMode: CalendarDisplayMode;
  initialProjectId?: string;
  initialFilterPreset?: string;
  canCreateDrawing?: boolean;
  canImportExcel?: boolean;
  onOpenDrawing: (drawingId: string) => void;
  onCreateDrawing: (drawing: Drawing) => void;
  onBulkUpdateDrawings: (ids: string[], patch: Partial<Pick<Drawing, 'assignedUserId' | 'preparationStatus' | 'priority'>>) => void;
  onImportDrawings: (newDrawings: Drawing[]) => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export function RegisterPage({
  projects,
  drawings,
  users,
  disciplines,
  calendarMode,
  initialProjectId = 'all',
  initialFilterPreset,
  canCreateDrawing = true,
  canImportExcel = true,
  onOpenDrawing,
  onCreateDrawing,
  onBulkUpdateDrawings,
  onImportDrawings,
  onToast,
}: Props) {
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState(initialProjectId);
  const [disciplineFilter, setDisciplineFilter] = useState('all');
  const [prepFilter, setPrepFilter] = useState(() =>
    initialFilterPreset === 'InProgress'
      ? PreparationStatus.InProgress
      : initialFilterPreset === 'NotStarted'
      ? PreparationStatus.NotStarted
      : 'all'
  );
  const [reviewFilter, setReviewFilter] = useState(() =>
    initialFilterPreset === 'Approved'
      ? ReviewStatus.Approved
      : initialFilterPreset === 'UnderReview'
      ? ReviewStatus.UnderReview
      : 'all'
  );
  const [onlyOverdue, setOnlyOverdue] = useState(initialFilterPreset === 'Overdue');
  const [assigneeFilter, setAssigneeFilter] = useState('all');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkAssignee, setBulkAssignee] = useState('');
  const [bulkPrep, setBulkPrep] = useState('');

  // Create Drawing form state
  const [fProjectId, setFProjectId] = useState(
    initialProjectId !== 'all' ? initialProjectId : projects[0]?.id ?? ''
  );
  const [fDrawingNo, setFDrawingNo] = useState('');
  const [fDesc, setFDesc] = useState('');
  const [fDisc, setFDisc] = useState<DisciplineCode>('AR');
  const [fZone, setFZone] = useState('');
  const [fLeadTime, setFLeadTime] = useState(30);
  const [fAssignee, setFAssignee] = useState(users[3]?.id ?? users[0].id);
  const [fReviewer, setFReviewer] = useState(users[1]?.id ?? users[0].id);
  const [fPriority, setFPriority] = useState<Priority>(Priority.Medium);
  const [fError, setFError] = useState('');

  // Import Excel prototype state
  const [importFileName, setImportFileName] = useState<string | null>(null);
  const [importRows, setImportRows] = useState<
    Array<{ drawingNo: string; description: string; discipline: DisciplineCode; leadTimeDays: number; zone: string; duplicate: boolean }>
  >([]);

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return drawings
      .map((d) => {
        const project = projectMap.get(d.projectId);
        const deadline = project ? evaluateDrawingDeadline(d, project.constructionStartDate) : null;
        return { drawing: d, project, deadline };
      })
      .filter(({ drawing, deadline }) => {
        if (projectFilter !== 'all' && drawing.projectId !== projectFilter) return false;
        if (disciplineFilter !== 'all' && drawing.discipline !== disciplineFilter) return false;
        if (prepFilter !== 'all' && drawing.preparationStatus !== prepFilter) return false;
        if (reviewFilter !== 'all' && drawing.reviewStatus !== reviewFilter) return false;
        if (assigneeFilter !== 'all' && drawing.assignedUserId !== assigneeFilter) return false;
        if (onlyOverdue && !deadline?.isOverdueNow) return false;
        if (!q) return true;
        return (
          drawing.drawingNo.toLowerCase().includes(q) ||
          drawing.description.toLowerCase().includes(q) ||
          drawing.zone.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const da = a.deadline?.dueDateISO ?? '';
        const db = b.deadline?.dueDateISO ?? '';
        return sortDir === 'asc' ? da.localeCompare(db) : db.localeCompare(da);
      });
  }, [
    drawings,
    projectMap,
    search,
    projectFilter,
    disciplineFilter,
    prepFilter,
    reviewFilter,
    assigneeFilter,
    onlyOverdue,
    sortDir,
  ]);

  const activeFilterCount =
    (projectFilter !== 'all' ? 1 : 0) +
    (disciplineFilter !== 'all' ? 1 : 0) +
    (prepFilter !== 'all' ? 1 : 0) +
    (reviewFilter !== 'all' ? 1 : 0) +
    (assigneeFilter !== 'all' ? 1 : 0) +
    (onlyOverdue ? 1 : 0);

  const resetFilters = () => {
    setProjectFilter('all');
    setDisciplineFilter('all');
    setPrepFilter('all');
    setReviewFilter('all');
    setAssigneeFilter('all');
    setOnlyOverdue(false);
    setSearch('');
  };

  const selectedProjectForForm = projectMap.get(fProjectId);
  const calculatedPreviewDue = selectedProjectForForm
    ? calculateDueDate(selectedProjectForForm.constructionStartDate, Number(fLeadTime) || 0)
    : null;

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normNo = fDrawingNo.trim().toUpperCase();
    if (!fProjectId || !normNo || !fDesc.trim()) {
      setFError('กรุณากรอกโครงการ เลขที่แบบ และรายละเอียดแบบ');
      return;
    }
    const isDuplicate = drawings.some(
      (d) => d.projectId === fProjectId && d.drawingNo.toUpperCase() === normNo
    );
    if (isDuplicate) {
      setFError(`เลขที่แบบ ${normNo} ซ้ำในโครงการนี้`);
      return;
    }
    const created: Drawing = {
      id: `d-${Date.now()}`,
      projectId: fProjectId,
      drawingNo: normNo,
      description: fDesc.trim(),
      discipline: fDisc,
      zone: fZone.trim() || 'General',
      leadTimeDays: Math.max(0, Number(fLeadTime) || 0),
      assignedUserId: fAssignee,
      reviewerId: fReviewer,
      priority: fPriority,
      preparationStatus: PreparationStatus.NotStarted,
      reviewStatus: ReviewStatus.NotSubmitted,
      currentRevision: 'Rev.00',
      revisions: [],
      reviewLogs: [],
    };
    onCreateDrawing(created);
    setCreateOpen(false);
    setFDrawingNo('');
    setFDesc('');
    setFZone('');
    setFError('');
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filtered.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((f) => f.drawing.id));
    }
  };

  const handleApplyBulk = () => {
    const patch: Partial<Pick<Drawing, 'assignedUserId' | 'preparationStatus'>> = {};
    if (bulkAssignee) patch.assignedUserId = bulkAssignee;
    if (bulkPrep) patch.preparationStatus = bulkPrep as PreparationStatus;
    if (Object.keys(patch).length === 0) return;
    onBulkUpdateDrawings(selectedIds, patch);
    setSelectedIds([]);
    setBulkAssignee('');
    setBulkPrep('');
  };

  const handleExportCSV = () => {
    const headers = [
      'Project Code',
      'Drawing No',
      'Description',
      'Discipline',
      'Zone',
      'Lead Time (Day -)',
      'Due Date (ISO)',
      'Due Date (BE)',
      'Assignee',
      'Preparation Status',
      'Review Status',
      'Revision',
    ];
    const rows = filtered.map(({ drawing, project, deadline }) => [
      project?.code ?? '',
      drawing.drawingNo,
      `"${drawing.description.replace(/"/g, '""')}"`,
      drawing.discipline,
      drawing.zone,
      drawing.leadTimeDays,
      deadline?.dueDateISO ?? '',
      formatDateDisplay(deadline?.dueDateISO, 'BE'),
      userMap.get(drawing.assignedUserId)?.nameTh ?? '',
      drawing.preparationStatus,
      drawing.reviewStatus,
      drawing.currentRevision,
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ONEUP-ShopDrawing-Register.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(`ส่งออกทะเบียนแบบ ${filtered.length} รายการเป็นไฟล์ CSV แล้ว`);
  };

  const handleSimulateExcelPick = (fileName: string) => {
    setImportFileName(fileName);
    const targetProjectId = projectFilter !== 'all' ? projectFilter : projects[0]?.id ?? 'p-01';
    const existingNos = new Set(
      drawings.filter((d) => d.projectId === targetProjectId).map((d) => d.drawingNo.toUpperCase())
    );
    const sample = [
      { drawingNo: 'OU1-AR-SD-031', description: 'แบบขยายห้องน้ำสาธารณะ ชั้น 2', discipline: 'AR' as DisciplineCode, leadTimeDays: 25, zone: 'Podium L2' },
      { drawingNo: 'OU1-AR-SD-001', description: 'แบบขยายโถงต้อนรับ (ทดสอบตรวจจับซ้ำ)', discipline: 'AR' as DisciplineCode, leadTimeDays: 30, zone: 'Podium L1' },
      { drawingNo: 'OU1-EE-SD-019', description: 'แบบขยายระบบโคมไฟฉุกเฉิน บันไดหนีไฟ', discipline: 'EE' as DisciplineCode, leadTimeDays: 18, zone: 'Fire Stair' },
    ];
    setImportRows(
      sample.map((row) => ({ ...row, duplicate: existingNos.has(row.drawingNo.toUpperCase()) }))
    );
  };

  const handleConfirmImport = () => {
    const targetProjectId = projectFilter !== 'all' ? projectFilter : projects[0]?.id ?? 'p-01';
    const valid = importRows.filter((r) => !r.duplicate);
    const newItems: Drawing[] = valid.map((r, i) => ({
      id: `d-imp-${Date.now()}-${i}`,
      projectId: targetProjectId,
      drawingNo: r.drawingNo,
      description: r.description,
      discipline: r.discipline,
      zone: r.zone,
      leadTimeDays: r.leadTimeDays,
      assignedUserId: users[3]?.id ?? users[0].id,
      reviewerId: users[1]?.id ?? users[0].id,
      priority: Priority.Medium,
      preparationStatus: PreparationStatus.NotStarted,
      reviewStatus: ReviewStatus.NotSubmitted,
      currentRevision: 'Rev.00',
      revisions: [],
      reviewLogs: [],
    }));
    onImportDrawings(newItems);
    setImportOpen(false);
    setImportFileName(null);
    setImportRows([]);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Drawing Register"
        title="ทะเบียนแบบ Shop Drawing"
        description={`แสดงผล ${filtered.length} จาก ${drawings.length} รายการ · คำนวณกำหนดส่งจาก Day 0 − Lead Time`}
        actions={
          <>
            {canImportExcel && (
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="h-10 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium bg-white hairline text-[#141413] hover:bg-[#EFECE5] rounded-sm whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                นำเข้า Excel
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCSV}
              className="h-10 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium bg-white hairline text-[#141413] hover:bg-[#EFECE5] rounded-sm whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              ส่งออก CSV
            </button>
            {canCreateDrawing && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="h-10 px-4 inline-flex items-center gap-1.5 text-xs font-medium bg-[#141413] text-white hover:bg-[#262623] rounded-sm whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                เพิ่มรายการแบบ
              </button>
            )}
          </>
        }
      />

      {/* Search & Desktop Filter Bar */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6E6C62] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาเลขที่แบบ (เช่น OU1-AR-SD-001), รายละเอียด หรือโซน"
              className="w-full h-10 pl-9 pr-3 text-xs bg-white hairline rounded-sm text-[#141413]"
            />
          </div>
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="md:hidden h-10 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium bg-white hairline rounded-sm text-[#141413] shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            กรอง {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
          </button>
          <button
            type="button"
            onClick={() => setSortDir((s) => (s === 'asc' ? 'desc' : 'asc'))}
            className="h-10 px-3 inline-flex items-center gap-1.5 text-xs font-medium bg-white hairline rounded-sm text-[#57554E] hover:text-[#141413] shrink-0 whitespace-nowrap"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">เรียงตามกำหนดส่ง ({sortDir === 'asc' ? 'ใกล้สุด' : 'ไกลสุด'})</span>
          </button>
        </div>

        {/* Desktop & Tablet inline filters */}
        <div className="hidden md:flex flex-wrap items-center gap-2">
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            aria-label="กรองโครงการ"
            className="h-9 px-3 text-xs bg-white hairline rounded-sm text-[#141413]"
          >
            <option value="all">ทุกโครงการ</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.code} · {p.name}</option>
            ))}
          </select>
          <select
            value={disciplineFilter}
            onChange={(e) => setDisciplineFilter(e.target.value)}
            aria-label="กรองหมวดงาน"
            className="h-9 px-3 text-xs bg-white hairline rounded-sm text-[#141413]"
          >
            <option value="all">ทุกหมวดงาน (Discipline)</option>
            {disciplines.map((disc) => (
              <option key={disc.code} value={disc.code}>{disc.code} — {disc.nameTh}</option>
            ))}
          </select>
          <select
            value={prepFilter}
            onChange={(e) => setPrepFilter(e.target.value)}
            aria-label="กรองสถานะจัดทำ"
            className="h-9 px-3 text-xs bg-white hairline rounded-sm text-[#141413]"
          >
            <option value="all">สถานะจัดทำ: ทั้งหมด</option>
            {Object.values(PreparationStatus).map((st) => (
              <option key={st} value={st}>{PREP_STATUS_META[st].labelTh}</option>
            ))}
          </select>
          <select
            value={reviewFilter}
            onChange={(e) => setReviewFilter(e.target.value)}
            aria-label="กรองสถานะตรวจสอบ"
            className="h-9 px-3 text-xs bg-white hairline rounded-sm text-[#141413]"
          >
            <option value="all">สถานะตรวจ: ทั้งหมด</option>
            {Object.values(ReviewStatus).map((st) => (
              <option key={st} value={st}>{REVIEW_STATUS_META[st].labelTh}</option>
            ))}
          </select>
          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            aria-label="กรองผู้รับผิดชอบ"
            className="h-9 px-3 text-xs bg-white hairline rounded-sm text-[#141413]"
          >
            <option value="all">ผู้รับผิดชอบ: ทุกคน</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.nameTh}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setOnlyOverdue((v) => !v)}
            className={`h-9 px-3 text-xs font-medium rounded-sm hairline transition-colors ${
              onlyOverdue ? 'bg-[#9B3028] text-white border-[#9B3028]' : 'bg-white text-[#57554E] hover:text-[#141413]'
            }`}
          >
            เฉพาะเกินกำหนด
          </button>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="h-9 px-2.5 text-xs text-[#6E6C62] hover:text-[#141413] underline"
            >
              ล้างตัวกรอง
            </button>
          )}
        </div>
      </div>

      {/* Bulk Edit Toolbar */}
      {selectedIds.length > 0 && (
        <div className="bg-[#141413] text-white px-4 py-3 rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs font-medium">
            เลือกไว้ <span className="font-mono tabular-nums">{selectedIds.length}</span> รายการ (Bulk Edit)
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkAssignee}
              onChange={(e) => setBulkAssignee(e.target.value)}
              className="h-8 px-2.5 text-xs bg-[#262623] text-white border border-white/20 rounded-sm"
            >
              <option value="">เปลี่ยนผู้รับผิดชอบ...</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.nameTh}</option>
              ))}
            </select>
            <select
              value={bulkPrep}
              onChange={(e) => setBulkPrep(e.target.value)}
              className="h-8 px-2.5 text-xs bg-[#262623] text-white border border-white/20 rounded-sm"
            >
              <option value="">เปลี่ยนสถานะจัดทำ...</option>
              {Object.values(PreparationStatus).map((st) => (
                <option key={st} value={st}>{PREP_STATUS_META[st].labelTh}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleApplyBulk}
              className="h-8 px-3 text-xs font-medium bg-white text-[#141413] rounded-sm"
            >
              นำไปใช้
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="h-8 px-2 text-xs text-[#E1DDD4] hover:text-white"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      )}

      {/* Results: Empty / Desktop Table / Mobile Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          title="ไม่พบรายการแบบที่ตรงกับเงื่อนไข"
          description="ลองล้างตัวกรองหรือเพิ่มรายการแบบ Shop Drawing ใหม่"
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="h-9 px-4 text-xs font-medium bg-[#141413] text-white rounded-sm"
            >
              ล้างตัวกรองทั้งหมด
            </button>
          }
        />
      ) : (
        <>
          {/* Desktop & Tablet Table */}
          <div className="hidden md:block bg-white hairline rounded-sm overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[1020px]">
              <thead className="bg-[#F7F6F2] hairline-b text-[#6E6C62]">
                <tr>
                  <th className="py-3 px-4 w-10">
                    <input
                      type="checkbox"
                      checked={selectedIds.length === filtered.length && filtered.length > 0}
                      onChange={toggleSelectAll}
                      aria-label="เลือกทั้งหมด"
                      className="accent-[#141413]"
                    />
                  </th>
                  <th className="py-3 px-3 font-medium sticky left-0 bg-[#F7F6F2]">เลขที่แบบ</th>
                  <th className="py-3 px-3 font-medium">รายละเอียด / โซน</th>
                  <th className="py-3 px-3 font-medium">หมวด</th>
                  <th className="py-3 px-3 font-medium text-right">Lead Time</th>
                  <th className="py-3 px-3 font-medium">กำหนดส่ง (Due)</th>
                  <th className="py-3 px-3 font-medium">สถานะจัดทำ</th>
                  <th className="py-3 px-3 font-medium">สถานะตรวจอนุมัติ</th>
                  <th className="py-3 px-3 font-medium">ผู้รับผิดชอบ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1DDD4]">
                {filtered.map(({ drawing, project, deadline }) => {
                  const assignee = userMap.get(drawing.assignedUserId);
                  const isChecked = selectedIds.includes(drawing.id);
                  return (
                    <tr
                      key={drawing.id}
                      className={`hover:bg-[#F7F6F2] transition-colors ${isChecked ? 'bg-[#EFECE5]/60' : 'bg-white'}`}
                    >
                      <td className="py-3.5 px-4">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelect(drawing.id)}
                          aria-label={`เลือก ${drawing.drawingNo}`}
                          className="accent-[#141413]"
                        />
                      </td>
                      <td
                        onClick={() => onOpenDrawing(drawing.id)}
                        className="py-3.5 px-3 sticky left-0 bg-inherit cursor-pointer whitespace-nowrap"
                      >
                        <p className="font-mono font-semibold text-[#141413] tabular-nums hover:underline">
                          {drawing.drawingNo}
                        </p>
                        <p className="text-[11px] font-mono text-[#6E6C62] tabular-nums">
                          {project?.code} · {drawing.currentRevision}
                        </p>
                      </td>
                      <td
                        onClick={() => onOpenDrawing(drawing.id)}
                        className="py-3.5 px-3 cursor-pointer max-w-[290px]"
                      >
                        <p className="text-[#141413] font-medium truncate">{drawing.description}</p>
                        <p className="text-[11px] text-[#6E6C62] mt-0.5">
                          {drawing.zone} · <span className={PRIORITY_META[drawing.priority].textClass}>{PRIORITY_META[drawing.priority].labelTh}</span>
                        </p>
                      </td>
                      <td className="py-3.5 px-3 font-mono text-[#57554E] whitespace-nowrap">
                        {drawing.discipline}
                      </td>
                      <td className="py-3.5 px-3 font-mono text-right text-[#57554E] tabular-nums whitespace-nowrap">
                        Day -{drawing.leadTimeDays}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <p className="font-mono text-[#141413] tabular-nums">
                          {formatDateDisplay(deadline?.dueDateISO, calendarMode)}
                        </p>
                        <p
                          className={`text-[11px] tabular-nums mt-0.5 ${
                            deadline?.isOverdueNow
                              ? 'text-[#9B3028] font-medium'
                              : deadline?.state === 'due_today'
                              ? 'text-[#9A6319] font-medium'
                              : 'text-[#6E6C62]'
                          }`}
                        >
                          {deadline?.label}
                        </p>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <PrepStatusText status={drawing.preparationStatus} />
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <ReviewStatusText status={drawing.reviewStatus} />
                      </td>
                      <td className="py-3.5 px-3 text-[#57554E] whitespace-nowrap">
                        {assignee?.nameTh ?? '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Dedicated Mobile Card Register (< 768px) */}
          <div className="md:hidden space-y-3">
            {filtered.map(({ drawing, project, deadline }) => {
              const assignee = userMap.get(drawing.assignedUserId);
              return (
                <button
                  key={drawing.id}
                  type="button"
                  onClick={() => onOpenDrawing(drawing.id)}
                  className="w-full text-left bg-white hairline rounded-sm p-4 space-y-2.5 active:bg-[#EFECE5] transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-[#141413] tabular-nums">
                        {drawing.drawingNo} · {drawing.currentRevision}
                      </p>
                      <p className="text-[11px] text-[#6E6C62] mt-0.5">
                        {project?.code} · {drawing.discipline} · {drawing.zone}
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-medium whitespace-nowrap tabular-nums ${
                        deadline?.isOverdueNow
                          ? 'text-[#9B3028]'
                          : deadline?.state === 'due_today'
                          ? 'text-[#9A6319]'
                          : 'text-[#6E6C62]'
                      }`}
                    >
                      {deadline?.label}
                    </span>
                  </div>

                  <p className="text-sm text-[#141413] leading-snug">{drawing.description}</p>

                  <div className="pt-2.5 hairline-t flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2">
                      <PrepStatusText status={drawing.preparationStatus} />
                      <span className="text-[#A6A497]">/</span>
                      <ReviewStatusText status={drawing.reviewStatus} />
                    </div>
                    <span className="font-mono text-[#6E6C62] tabular-nums shrink-0">
                      {formatDateDisplay(deadline?.dueDateISO, calendarMode)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6E6C62]">ผู้รับผิดชอบ: {assignee?.nameTh ?? '—'}</p>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* Mobile Filter Bottom Sheet */}
      {mobileFiltersOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-[#141413]/45 flex items-end"
          onClick={() => setMobileFiltersOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-xl max-h-[85vh] flex flex-col overflow-hidden pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 hairline-b flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#141413]">กรองรายการแบบ</h3>
              <button type="button" onClick={() => setMobileFiltersOpen(false)} aria-label="ปิด">
                <X className="w-5 h-5 text-[#6E6C62]" />
              </button>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">โครงการ</label>
                <select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="w-full h-11 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm">
                  <option value="all">ทุกโครงการ</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.code} · {p.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">หมวดงาน (Discipline)</label>
                <select value={disciplineFilter} onChange={(e) => setDisciplineFilter(e.target.value)} className="w-full h-11 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm">
                  <option value="all">ทุกหมวดงาน</option>
                  {disciplines.map((d) => (
                    <option key={d.code} value={d.code}>{d.code} — {d.nameTh}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">สถานะการจัดทำ</label>
                <select value={prepFilter} onChange={(e) => setPrepFilter(e.target.value)} className="w-full h-11 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm">
                  <option value="all">ทั้งหมด</option>
                  {Object.values(PreparationStatus).map((st) => (
                    <option key={st} value={st}>{PREP_STATUS_META[st].labelTh}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">สถานะการตรวจอนุมัติ</label>
                <select value={reviewFilter} onChange={(e) => setReviewFilter(e.target.value)} className="w-full h-11 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm">
                  <option value="all">ทั้งหมด</option>
                  {Object.values(ReviewStatus).map((st) => (
                    <option key={st} value={st}>{REVIEW_STATUS_META[st].labelTh}</option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-3 py-2 text-sm text-[#141413]">
                <input
                  type="checkbox"
                  checked={onlyOverdue}
                  onChange={(e) => setOnlyOverdue(e.target.checked)}
                  className="w-4 h-4 accent-[#9B3028]"
                />
                แสดงเฉพาะแบบที่เกินกำหนดส่ง
              </label>
            </div>
            <div className="p-4 hairline-t grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={resetFilters}
                className="h-11 text-xs font-medium hairline text-[#57554E] rounded-sm"
              >
                ล้างตัวกรอง
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="h-11 text-xs font-medium bg-[#141413] text-white rounded-sm"
              >
                ดูผลลัพธ์ ({filtered.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Drawing Modal */}
      <Modal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setFError('');
        }}
        title="เพิ่มรายการแบบ Shop Drawing"
        subtitle="ระบบจะคำนวณวันครบกำหนดส่งจาก Day 0 − Lead Time อัตโนมัติ"
        size="md"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">โครงการ *</label>
              <select value={fProjectId} onChange={(e) => setFProjectId(e.target.value)} className="w-full h-10 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm">
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.code} · {p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">หมวดงาน (Discipline)</label>
              <select
                value={fDisc}
                onChange={(e) => {
                  const code = e.target.value as DisciplineCode;
                  setFDisc(code);
                  const found = disciplines.find((d) => d.code === code);
                  if (found) setFLeadTime(found.defaultLeadTimeDays);
                }}
                className="w-full h-10 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm"
              >
                {disciplines.map((d) => (
                  <option key={d.code} value={d.code}>{d.code} — {d.nameTh}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">เลขที่แบบ *</label>
              <input
                type="text"
                value={fDrawingNo}
                onChange={(e) => setFDrawingNo(e.target.value)}
                placeholder="OU1-AR-SD-040"
                className="w-full h-10 px-3 text-sm font-mono bg-[#F7F6F2] hairline rounded-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">โซน / พื้นที่</label>
              <input
                type="text"
                value={fZone}
                onChange={(e) => setFZone(e.target.value)}
                placeholder="เช่น Podium L2"
                className="w-full h-10 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#141413] mb-1">รายละเอียดแบบ *</label>
            <input
              type="text"
              value={fDesc}
              onChange={(e) => setFDesc(e.target.value)}
              placeholder="เช่น แบบขยายราวจับบันไดหลัก โถงล็อบบี้"
              className="w-full h-10 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">Lead Time (Day -)</label>
              <input
                type="number"
                min={0}
                value={fLeadTime}
                onChange={(e) => setFLeadTime(Number(e.target.value))}
                className="w-full h-10 px-3 text-sm font-mono bg-[#F7F6F2] hairline rounded-sm tabular-nums"
              />
            </div>
            <div className="sm:col-span-2 bg-[#EFECE5] px-3.5 py-2 rounded-sm flex flex-col justify-center">
              <p className="text-[11px] text-[#6E6C62]">
                Day 0: {formatDateDisplay(selectedProjectForForm?.constructionStartDate, calendarMode)}
              </p>
              <p className="text-xs font-mono font-semibold text-[#141413] tabular-nums">
                กำหนดส่งคำนวณอัตโนมัติ: {formatDateDisplay(calculatedPreviewDue ?? undefined, calendarMode)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">ผู้จัดทำแบบ</label>
              <select value={fAssignee} onChange={(e) => setFAssignee(e.target.value)} className="w-full h-10 px-3 text-xs bg-[#F7F6F2] hairline rounded-sm">
                {users.map((u) => (
                  <option key={u.id} value={u.id}>{u.nameTh}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">ผู้ตรวจอนุมัติ</label>
              <select value={fReviewer} onChange={(e) => setFReviewer(e.target.value)} className="w-full h-10 px-3 text-xs bg-[#F7F6F2] hairline rounded-sm">
                {users.map((u) => (
                  <option key={u.id} value={u.id}>{u.nameTh}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">ความสำคัญ</label>
              <select value={fPriority} onChange={(e) => setFPriority(e.target.value as Priority)} className="w-full h-10 px-3 text-xs bg-[#F7F6F2] hairline rounded-sm">
                {Object.values(Priority).map((pr) => (
                  <option key={pr} value={pr}>{PRIORITY_META[pr].labelTh}</option>
                ))}
              </select>
            </div>
          </div>

          {fError && (
            <div className="flex items-center gap-2 text-xs text-[#9B3028]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{fError}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 hairline-t">
            <button type="button" onClick={() => setCreateOpen(false)} className="h-10 px-4 text-xs text-[#57554E] hover:bg-[#EFECE5] rounded-sm">
              ยกเลิก
            </button>
            <button type="submit" className="h-10 px-5 text-xs font-medium bg-[#141413] text-white rounded-sm">
              บันทึกรายการแบบ
            </button>
          </div>
        </form>
      </Modal>

      {/* Import Excel Preview & Duplicate Detection Modal */}
      <Modal
        open={importOpen}
        onClose={() => {
          setImportOpen(false);
          setImportFileName(null);
          setImportRows([]);
        }}
        title="นำเข้าทะเบียนแบบจาก Excel (.xlsx / .xls)"
        subtitle="ตรวจสอบการจับคู่คอลัมน์และตรวจจับเลขที่แบบซ้ำก่อนบันทึกจริง"
        size="lg"
      >
        <div className="space-y-4">
          {!importFileName ? (
            <div className="border border-dashed border-[#A6A497] bg-[#F7F6F2] rounded-sm p-10 text-center space-y-3">
              <Upload className="w-7 h-7 text-[#6E6C62] mx-auto" strokeWidth={1.5} />
              <p className="text-sm font-medium text-[#141413]">เลือกไฟล์ทะเบียนแบบ Excel (.xlsx / .xls)</p>
              <p className="text-xs text-[#6E6C62]">
                ระบบจะไม่เขียนทับข้อมูลเดิมโดยอัตโนมัติ และจะแสดงสรุปข้อผิดพลาดรายแถว
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <label className="h-9 px-4 inline-flex items-center text-xs font-medium bg-[#141413] text-white rounded-sm cursor-pointer">
                  เลือกไฟล์จากเครื่อง
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleSimulateExcelPick(f.name);
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => handleSimulateExcelPick('ONEUP_Register_Batch_Sample.xlsx')}
                  className="h-9 px-4 text-xs font-medium bg-white hairline text-[#141413] rounded-sm"
                >
                  ทดลองไฟล์ตัวอย่าง
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-3 hairline-b">
                <span>ไฟล์: <strong className="font-mono">{importFileName}</strong></span>
                <span className="text-[#6E6C62]">
                  พร้อมนำเข้า {importRows.filter((r) => !r.duplicate).length} · ซ้ำ {importRows.filter((r) => r.duplicate).length}
                </span>
              </div>

              <div className="overflow-x-auto hairline rounded-sm">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F7F6F2] hairline-b text-[#6E6C62]">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">เลขที่แบบ</th>
                      <th className="py-2.5 px-3 font-medium">รายละเอียด</th>
                      <th className="py-2.5 px-3 font-medium">หมวด</th>
                      <th className="py-2.5 px-3 font-medium">Lead Time</th>
                      <th className="py-2.5 px-3 font-medium">ผลการตรวจ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E1DDD4]">
                    {importRows.map((row) => (
                      <tr key={row.drawingNo} className={row.duplicate ? 'bg-[#9B3028]/5' : ''}>
                        <td className="py-2.5 px-3 font-mono font-medium">{row.drawingNo}</td>
                        <td className="py-2.5 px-3">{row.description}</td>
                        <td className="py-2.5 px-3 font-mono">{row.discipline}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums">Day -{row.leadTimeDays}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {row.duplicate ? (
                            <span className="text-[#9B3028] font-medium">ซ้ำในโครงการ (ข้าม)</span>
                          ) : (
                            <span className="text-[#2F5D44] inline-flex items-center gap-1 font-medium">
                              <Check className="w-3.5 h-3.5" /> ถูกต้อง
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setImportFileName(null);
                    setImportRows([]);
                  }}
                  className="h-9 px-4 text-xs text-[#57554E] hover:bg-[#EFECE5] rounded-sm"
                >
                  เปลี่ยนไฟล์
                </button>
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  className="h-9 px-5 text-xs font-medium bg-[#141413] text-white rounded-sm"
                >
                  ยืนยันนำเข้า ({importRows.filter((r) => !r.duplicate).length} รายการ)
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
