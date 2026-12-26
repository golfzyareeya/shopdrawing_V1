import React, { useState } from 'react';
import { Plus, AlertCircle } from 'lucide-react';
import { Project, User, UserRole } from '../types/models';
import { Modal, PageHeader } from '../components/ui/Primitives';

interface Props {
  users: User[];
  projects: Project[];
  onInviteUser: (user: User) => void;
  onUpdateUserRole: (userId: string, role: UserRole) => void;
  onToggleUserActive: (userId: string) => void;
}

const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  [UserRole.Admin]: 'สิทธิ์เต็มทุกโครงการ จัดการผู้ใช้และตั้งค่าระบบ',
  [UserRole.PM]: 'สร้าง/แก้ไขโครงการ มอบหมายงาน และอนุมัติแบบ',
  [UserRole.DocController]: 'ควบคุมทะเบียนแบบ นำเข้า Excel และติดตามกำหนดส่ง',
  [UserRole.Engineer]: 'จัดทำแบบ อัปโหลดเอกสาร Revision และอัปเดตงานของตน',
};

export function UsersPage({
  users,
  projects,
  onInviteUser,
  onUpdateUserRole,
  onToggleUserActive,
}: Props) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const [nameTh, setNameTh] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('Architectural Engineering');
  const [role, setRole] = useState<UserRole>(UserRole.Engineer);
  const [error, setError] = useState('');

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameTh.trim() || !email.trim() || !email.includes('@')) {
      setError('กรุณากรอกชื่อ-นามสกุล และอีเมลองค์กรให้ครบถ้วน');
      return;
    }
    if (users.some((u) => u.email.toLowerCase() === email.trim().toLowerCase())) {
      setError('อีเมลนี้มีอยู่ในระบบแล้ว');
      return;
    }
    const initials = nameTh
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join('');
    onInviteUser({
      id: `u-${Date.now()}`,
      name: nameTh.trim(),
      nameTh: nameTh.trim(),
      email: email.trim().toLowerCase(),
      role,
      department: department.trim(),
      assignedProjectIds: projects[0] ? [projects[0].id] : [],
      active: true,
      initials: initials || 'OU',
    });
    setInviteOpen(false);
    setNameTh('');
    setEmail('');
    setError('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="User Management & RBAC"
        title="จัดการผู้ใช้งานและสิทธิ์การเข้าถึง"
        description="กำหนดบทบาทผู้ใช้ทั้ง 4 ระดับ (ใน Phase 2 จะบังคับสิทธิ์ใน Firestore Security Rules และ Storage Rules ฝั่งเซิร์ฟเวอร์จริง)"
        actions={
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="h-10 px-4 inline-flex items-center gap-1.5 text-xs font-medium bg-[#141413] text-white hover:bg-[#262623] rounded-sm whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            เพิ่มผู้ใช้งาน
          </button>
        }
      />

      {/* Role Summary Reference */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white hairline rounded-sm divide-y sm:divide-y-0 sm:divide-x divide-[#E1DDD4]">
        {Object.values(UserRole).map((r) => {
          const count = users.filter((u) => u.role === r && u.active).length;
          return (
            <div key={r} className="p-4 md:p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#141413]">{r}</p>
                <span className="font-mono text-sm font-semibold text-[#141413] tabular-nums">{count}</span>
              </div>
              <p className="text-[11px] text-[#6E6C62] mt-1.5 leading-relaxed">{ROLE_DESCRIPTIONS[r]}</p>
            </div>
          );
        })}
      </section>

      {/* Users Table (Desktop/Tablet) & Cards (Mobile) */}
      <div className="hidden md:block bg-white hairline rounded-sm overflow-x-auto">
        <table className="w-full text-xs text-left min-w-[760px]">
          <thead className="bg-[#F7F6F2] hairline-b text-[#6E6C62]">
            <tr>
              <th className="py-3 px-4 font-medium">ผู้ใช้งาน</th>
              <th className="py-3 px-4 font-medium">แผนก</th>
              <th className="py-3 px-4 font-medium">บทบาท (Role)</th>
              <th className="py-3 px-4 font-medium text-right">โครงการที่ดูแล</th>
              <th className="py-3 px-4 font-medium">สถานะบัญชี</th>
              <th className="py-3 px-4 font-medium text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E1DDD4]">
            {users.map((u) => (
              <tr key={u.id} className={!u.active ? 'opacity-65' : ''}>
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-[#EFECE5] text-[#141413] font-semibold flex items-center justify-center rounded-sm shrink-0">
                      {u.initials}
                    </div>
                    <div>
                      <p className="font-semibold text-[#141413]">{u.nameTh}</p>
                      <p className="text-[11px] font-mono text-[#6E6C62]">{u.email}</p>
                    </div>
                  </div>
                </td>
                <td className="py-3.5 px-4 text-[#57554E]">{u.department}</td>
                <td className="py-3.5 px-4">
                  <select
                    aria-label={`เปลี่ยนบทบาทของ ${u.nameTh}`}
                    value={u.role}
                    onChange={(e) => onUpdateUserRole(u.id, e.target.value as UserRole)}
                    className="h-8 px-2 text-xs bg-[#F7F6F2] hairline rounded-sm text-[#141413]"
                  >
                    {Object.values(UserRole).map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums">{u.assignedProjectIds.length}</td>
                <td className="py-3.5 px-4">
                  <span className={u.active ? 'text-[#2F5D44] font-medium' : 'text-[#6E6C62]'}>
                    {u.active ? 'เปิดใช้งาน' : 'ระงับชั่วคราว'}
                  </span>
                </td>
                <td className="py-3.5 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => onToggleUserActive(u.id)}
                    className="text-xs text-[#57554E] hover:text-[#141413] underline"
                  >
                    {u.active ? 'ระงับบัญชี' : 'เปิดใช้งาน'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-3">
        {users.map((u) => (
          <div key={u.id} className="bg-white hairline rounded-sm p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 bg-[#EFECE5] text-[#141413] text-xs font-semibold flex items-center justify-center rounded-sm shrink-0">
                  {u.initials}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#141413] truncate">{u.nameTh}</p>
                  <p className="text-[11px] font-mono text-[#6E6C62] truncate">{u.email}</p>
                </div>
              </div>
              <span className={`text-xs font-medium shrink-0 ${u.active ? 'text-[#2F5D44]' : 'text-[#6E6C62]'}`}>
                {u.active ? 'Active' : 'Inactive'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 pt-3 hairline-t">
              <select
                value={u.role}
                onChange={(e) => onUpdateUserRole(u.id, e.target.value as UserRole)}
                className="h-9 px-2.5 text-xs bg-[#F7F6F2] hairline rounded-sm flex-1"
              >
                {Object.values(UserRole).map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onToggleUserActive(u.id)}
                className="h-9 px-3 text-xs hairline rounded-sm text-[#57554E] shrink-0"
              >
                {u.active ? 'ระงับ' : 'เปิด'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Invite User Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => {
          setInviteOpen(false);
          setError('');
        }}
        title="เพิ่มผู้ใช้งานใหม่"
        size="sm"
      >
        <form onSubmit={handleInvite} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#141413] mb-1">ชื่อ - นามสกุล *</label>
            <input type="text" value={nameTh} onChange={(e) => setNameTh(e.target.value)} className="w-full h-10 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#141413] mb-1">อีเมลองค์กร *</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="user@oneup.co.th" className="w-full h-10 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#141413] mb-1">แผนก</label>
            <input type="text" value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full h-10 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#141413] mb-1">บทบาท (RBAC)</label>
            <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="w-full h-10 px-3 text-sm bg-[#F7F6F2] hairline rounded-sm">
              {Object.values(UserRole).map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
          {error && (
            <div className="flex items-center gap-2 text-xs text-[#9B3028]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-3 hairline-t">
            <button type="button" onClick={() => setInviteOpen(false)} className="h-9 px-4 text-xs text-[#57554E] hover:bg-[#EFECE5] rounded-sm">
              ยกเลิก
            </button>
            <button type="submit" className="h-9 px-4 text-xs font-medium bg-[#141413] text-white rounded-sm">
              เพิ่มสมาชิก
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
