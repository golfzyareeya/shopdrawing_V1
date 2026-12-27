import React, { useMemo, useState } from 'react';
import { Plus, LayoutGrid, List, Search, AlertCircle } from 'lucide-react';
import {
  CalendarDisplayMode,
  Drawing,
  Project,
  ProjectStatus,
  ReviewStatus,
  User,
} from '../types/models';
import { formatDateDisplay, offsetTodayISO } from '../lib/dateUtils';
import { PROJECT_STATUS_META } from '../lib/statusHelpers';
import { EmptyState, Modal, PageHeader } from '../components/ui/Primitives';

interface Props {
  projects: Project[];
  drawings: Drawing[];
  users: User[];
  calendarMode: CalendarDisplayMode;
  canCreateProject?: boolean;
  onOpenProject: (projectId: string) => void;
  onCreateProject: (project: Project) => void;
}

const DEFAULT_PROJECT_IMAGE = '/src/assets/images/oneup_project_tower_1798265447160.jpg';

export function ProjectsPage({
  projects,
  drawings,
  users,
  calendarMode,
  canCreateProject = true,
  onOpenProject,
  onCreateProject,
}: Props) {
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  // Form state
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [client, setClient] = useState('');
  const [location, setLocation] = useState('');
  const [pmId, setPmId] = useState(users[1]?.id ?? users[0].id);
  const [startDate, setStartDate] = useState(offsetTodayISO(45));
  const [status, setStatus] = useState<ProjectStatus>(ProjectStatus.Planning);
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.code.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.client.toLowerCase().includes(q)
      );
    });
  }, [projects, statusFilter, search]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const normCode = code.trim().toUpperCase();
    if (!normCode || !name.trim() || !client.trim() || !startDate) {
      setFormError('กรุณากรอกรหัสโครงการ ชื่อโครงการ เจ้าของโครงการ และวันเริ่มก่อสร้าง (Day 0)');
      return;
    }
    if (projects.some((p) => p.code.toUpperCase() === normCode)) {
      setFormError(`รหัสโครงการ ${normCode} ถูกใช้งานแล้ว กรุณาใช้รหัสที่ไม่ซ้ำ`);
      return;
    }
    const newProject: Project = {
      id: `p-${Date.now()}`,
      code: normCode,
      name: name.trim(),
      client: client.trim(),
      location: location.trim() || 'กรุงเทพมหานคร',
      pmId,
      teamIds: [pmId, users[0].id],
      constructionStartDate: startDate,
      status,
      description: description.trim(),
      imageUrl: DEFAULT_PROJECT_IMAGE,
      areaSqm: 0,
      updatedAt: new Date().toISOString(),
    };
    onCreateProject(newProject);
    setCreateOpen(false);
    setCode('');
    setName('');
    setClient('');
    setLocation('');
    setDescription('');
    setFormError('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Project Management"
        title="โครงการทั้งหมด"
        description="จัดการข้อมูลโครงการ กำหนดวันเริ่มก่อสร้าง (Day 0) และสิทธิ์ทีมงาน พร้อมป้องกันการลบรหัสโครงการที่เก็บถาวร"
        actions={
          canCreateProject ? (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="h-10 px-4 inline-flex items-center gap-2 text-xs font-medium bg-[#141413] text-white hover:bg-[#262623] rounded-sm transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              สร้างโครงการใหม่
            </button>
          ) : undefined
        }
      />

      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#EFECE5] rounded-sm overflow-x-auto">
          {['all', ...Object.values(ProjectStatus)].map((st) => {
            const active = statusFilter === st;
            const label = st === 'all' ? 'ทั้งหมด' : PROJECT_STATUS_META[st as ProjectStatus].labelTh;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'bg-white text-[#141413]' : 'text-[#57554E] hover:text-[#141413]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 lg:w-72">
            <Search className="w-4 h-4 text-[#6E6C62] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหารหัส, ชื่อโครงการ, ลูกค้า"
              className="w-full h-10 pl-9 pr-3 text-xs bg-white hairline rounded-sm text-[#141413]"
            />
          </div>
          <div className="hidden sm:flex items-center bg-[#EFECE5] p-1 rounded-sm shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="มุมมองการ์ด"
              className={`p-1.5 rounded-sm ${viewMode === 'grid' ? 'bg-white text-[#141413]' : 'text-[#6E6C62]'}`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="มุมมองตาราง"
              className={`p-1.5 rounded-sm ${viewMode === 'table' ? 'bg-white text-[#141413]' : 'text-[#6E6C62]'}`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <EmptyState
          title="ไม่พบโครงการที่ตรงกับเงื่อนไข"
          description="ลองปรับตัวกรองสถานะ หรือสร้างโครงการใหม่เพื่อเริ่มต้นจัดการ Shop Drawing"
          action={
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="h-9 px-4 text-xs font-medium bg-[#141413] text-white rounded-sm"
            >
              สร้างโครงการใหม่
            </button>
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map((project) => {
            const pDrawings = drawings.filter((d) => d.projectId === project.id);
            const approved = pDrawings.filter((d) => d.reviewStatus === ReviewStatus.Approved).length;
            const pct = pDrawings.length ? Math.round((approved / pDrawings.length) * 100) : 0;
            const pm = userMap.get(project.pmId);
            const statusMeta = PROJECT_STATUS_META[project.status];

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
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-medium text-[#6E6C62] tabular-nums">{project.code}</span>
                      <span className={`font-medium ${statusMeta.textClass}`}>{statusMeta.labelTh}</span>
                    </div>
                    <h2 className="text-base font-semibold text-[#141413] mt-2 leading-snug">
                      {project.name}
                    </h2>
                    <p className="text-xs text-[#57554E] mt-1">{project.client}</p>
                    <p className="text-xs text-[#6E6C62] mt-1">{project.location}</p>
                  </div>

                  <div className="mt-5 pt-4 hairline-t space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[#6E6C62]">เริ่มก่อสร้าง (Day 0)</span>
                      <span className="font-mono text-[#141413] tabular-nums">
                        {formatDateDisplay(project.constructionStartDate, calendarMode)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#6E6C62]">ผู้จัดการโครงการ</span>
                      <span className="text-[#141413]">{pm?.nameTh ?? '—'}</span>
                    </div>
                    <div className="pt-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[#6E6C62]">อนุมัติแล้ว {approved}/{pDrawings.length}</span>
                        <span className="font-mono font-semibold text-[#141413] tabular-nums">{pct}%</span>
                      </div>
                      <div className="h-1.5 bg-[#EFECE5] rounded-sm overflow-hidden">
                        <div style={{ width: `${pct}%` }} className="h-full bg-[#141413]" />
                      </div>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="bg-white hairline rounded-sm overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[780px]">
            <thead className="bg-[#F7F6F2] hairline-b text-[#6E6C62]">
              <tr>
                <th className="py-3 px-4 font-medium">รหัส</th>
                <th className="py-3 px-4 font-medium">ชื่อโครงการ / เจ้าของ</th>
                <th className="py-3 px-4 font-medium">ผู้จัดการโครงการ</th>
                <th className="py-3 px-4 font-medium">Day 0</th>
                <th className="py-3 px-4 font-medium">สถานะ</th>
                <th className="py-3 px-4 font-medium text-right">ความคืบหน้า</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1DDD4]">
              {filtered.map((project) => {
                const pDrawings = drawings.filter((d) => d.projectId === project.id);
                const approved = pDrawings.filter((d) => d.reviewStatus === ReviewStatus.Approved).length;
                const pct = pDrawings.length ? Math.round((approved / pDrawings.length) * 100) : 0;
                const pm = userMap.get(project.pmId);
                const statusMeta = PROJECT_STATUS_META[project.status];

                return (
                  <tr
                    key={project.id}
                    onClick={() => onOpenProject(project.id)}
                    className="hover:bg-[#F7F6F2] cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono font-medium text-[#141413] tabular-nums whitespace-nowrap">
                      {project.code}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#141413]">{project.name}</p>
                      <p className="text-[#6E6C62] mt-0.5">{project.client}</p>
                    </td>
                    <td className="py-3.5 px-4 text-[#57554E] whitespace-nowrap">{pm?.nameTh ?? '—'}</td>
                    <td className="py-3.5 px-4 font-mono text-[#141413] tabular-nums whitespace-nowrap">
                      {formatDateDisplay(project.constructionStartDate, calendarMode)}
                    </td>
                    <td className={`py-3.5 px-4 font-medium whitespace-nowrap ${statusMeta.textClass}`}>
                      {statusMeta.labelTh}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {approved}/{pDrawings.length} · <strong className="text-[#141413]">{pct}%</strong>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Project Modal */}
      <Modal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setFormError('');
        }}
        title="สร้างโครงการใหม่"
        subtitle="รหัสโครงการ (Project Code) ต้องไม่ซ้ำกับโครงการที่มีอยู่"
        size="md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">รหัสโครงการ *</label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="OU-2569-04"
                className="w-full h-10 px-3 text-sm font-mono bg-[#F7F6F2] hairline rounded-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">สถานะโครงการ</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="w-full h-10 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm"
              >
                {Object.values(ProjectStatus).map((st) => (
                  <option key={st} value={st}>
                    {PROJECT_STATUS_META[st].labelTh} ({st})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#141413] mb-1">ชื่อโครงการ *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น Sukhumvit Cultural Center"
              className="w-full h-10 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">เจ้าของโครงการ / ลูกค้า *</label>
              <input
                type="text"
                value={client}
                onChange={(e) => setClient(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">ที่ตั้งโครงการ</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="เช่น วัฒนา, กรุงเทพมหานคร"
                className="w-full h-10 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">วันเริ่มก่อสร้าง (Day 0) *</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono bg-[#F7F6F2] hairline rounded-sm"
              />
              <p className="text-[11px] text-[#6E6C62] mt-1">
                แสดงผล พ.ศ.: {formatDateDisplay(startDate, calendarMode)}
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">ผู้จัดการโครงการ</label>
              <select
                value={pmId}
                onChange={(e) => setPmId(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nameTh} ({u.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#141413] mb-1">รายละเอียดโครงการ</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3 text-sm bg-[#F7F6F2] hairline rounded-sm resize-none"
            />
          </div>

          {formError && (
            <div className="flex items-center gap-2 text-xs text-[#9B3028]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 hairline-t">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="h-10 px-4 text-xs font-medium text-[#57554E] hover:bg-[#EFECE5] rounded-sm"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="h-10 px-5 text-xs font-medium bg-[#141413] text-white hover:bg-[#262623] rounded-sm"
            >
              บันทึกโครงการ
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
