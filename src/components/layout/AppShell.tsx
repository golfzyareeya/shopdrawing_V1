import React, { useState } from 'react';
import {
  LayoutDashboard,
  Building2,
  FileSpreadsheet,
  CheckSquare,
  Upload,
  ClipboardCheck,
  BarChart3,
  Users,
  Settings,
  Bell,
  LogOut,
  MoreHorizontal,
  ChevronRight,
  X,
  Check,
  MessageSquare,
} from 'lucide-react';
import {
  CalendarDisplayMode,
  NotificationItem,
  PageId,
  User,
} from '../../types/models';
import { OneupLogo, SlideDrawer } from '../ui/Primitives';
import { formatDateTimeDisplay } from '../../lib/dateUtils';
import { canAccessPage } from '../../lib/permissions';

interface NavItem {
  id: PageId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  group: 'main' | 'workflow' | 'admin';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'ภาพรวมระบบ', shortLabel: 'ภาพรวม', icon: LayoutDashboard, group: 'main' },
  { id: 'projects', label: 'โครงการ', shortLabel: 'โครงการ', icon: Building2, group: 'main' },
  { id: 'register', label: 'ทะเบียนแบบ', shortLabel: 'ทะเบียน', icon: FileSpreadsheet, group: 'main' },
  { id: 'tasks', label: 'งานของฉัน', shortLabel: 'งานฉัน', icon: CheckSquare, group: 'workflow' },
  { id: 'submission', label: 'ส่งเอกสารแบบ', shortLabel: 'ส่งแบบ', icon: Upload, group: 'workflow' },
  { id: 'review', label: 'ตรวจและอนุมัติ', shortLabel: 'อนุมัติ', icon: ClipboardCheck, group: 'workflow' },
  { id: 'chat', label: 'แชทห้องข้อมูล', shortLabel: 'แชท', icon: MessageSquare, group: 'workflow' },
  { id: 'reports', label: 'รายงานสรุป', shortLabel: 'รายงาน', icon: BarChart3, group: 'admin' },
  { id: 'users', label: 'จัดการผู้ใช้งาน', shortLabel: 'ผู้ใช้', icon: Users, group: 'admin' },
  { id: 'settings', label: 'ตั้งค่าระบบ', shortLabel: 'ตั้งค่า', icon: Settings, group: 'admin' },
];

const MOBILE_PRIMARY_IDS: PageId[] = ['dashboard', 'projects', 'register', 'tasks'];

const PAGE_TITLES: Record<PageId, string> = {
  login: 'เข้าสู่ระบบ',
  dashboard: 'ภาพรวมระบบ',
  projects: 'โครงการ',
  'project-detail': 'รายละเอียดโครงการ',
  register: 'ทะเบียนแบบ Shop Drawing',
  'drawing-detail': 'รายละเอียดแบบ',
  tasks: 'งานของฉัน',
  submission: 'ส่งเอกสารแบบ',
  review: 'ตรวจและอนุมัติ',
  chat: 'แชทห้องข้อมูลโครงการ',
  reports: 'รายงานสรุป',
  users: 'จัดการผู้ใช้งาน',
  settings: 'ตั้งค่าระบบ',
};

interface Props {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  currentUser: User;
  onLogout: () => void;
  notifications: NotificationItem[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpenDrawingFromNotif: (drawingId: string) => void;
  calendarMode: CalendarDisplayMode;
  pendingReviewCount: number;
  children: React.ReactNode;
}

export function AppShell({
  activePage,
  onNavigate,
  currentUser,
  onLogout,
  notifications,
  onMarkRead,
  onMarkAllRead,
  onOpenDrawingFromNotif,
  calendarMode,
  pendingReviewCount,
  children,
}: Props) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const isNavActive = (itemId: PageId) => {
    if (activePage === itemId) return true;
    if (itemId === 'projects' && activePage === 'project-detail') return true;
    if (itemId === 'register' && activePage === 'drawing-detail') return true;
    return false;
  };

  const handleSelectNav = (page: PageId) => {
    onNavigate(page);
    setMoreOpen(false);
  };

  const allowedNavItems = NAV_ITEMS.filter((item) =>
    canAccessPage(currentUser.role, item.id)
  );
  const secondaryItems = allowedNavItems.filter(
    (i) => !MOBILE_PRIMARY_IDS.includes(i.id)
  );

  return (
    <div className="min-h-screen flex bg-[#F7F6F2] text-[#141413]">
      {/* Desktop Sidebar (≥ 1024px) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white hairline-r z-30 no-print">
        <div className="h-20 px-6 flex items-center hairline-b shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="flex items-center focus-visible:outline-2 focus-visible:outline-offset-4"
            aria-label="ONEUP หน้าแรก"
          >
            <OneupLogo className="h-12" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6" aria-label="เมนูหลัก">
          {(['main', 'workflow', 'admin'] as const).map((group) => {
            const groupItems = allowedNavItems.filter((item) => item.group === group);
            if (groupItems.length === 0) return null;
            const groupLabel =
              group === 'main' ? 'พื้นที่ทำงานหลัก' : group === 'workflow' ? 'กระบวนการเอกสาร' : 'การกำกับดูแล';
            return (
              <div key={group}>
                <p className="px-3 mb-2 text-[11px] font-medium text-[#6E6C62] tracking-wide">
                  {groupLabel}
                </p>
                <div className="space-y-0.5">
                  {groupItems.map((item) => {
                    const Icon = item.icon;
                    const active = isNavActive(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectNav(item.id)}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-sm rounded-sm transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#141413] text-white font-medium'
                            : 'text-[#57554E] hover:bg-[#EFECE5] hover:text-[#141413]'
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Icon className="w-4 h-4 shrink-0" strokeWidth={active ? 2 : 1.7} />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.id === 'review' && pendingReviewCount > 0 && (
                          <span
                            className={`font-mono text-[11px] tabular-nums ${
                              active ? 'text-[#E1DDD4]' : 'text-[#9A6319]'
                            }`}
                          >
                            {pendingReviewCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="p-4 hairline-t shrink-0">
          <div className="flex items-center gap-3 mb-3 px-1">
            <div className="w-9 h-9 bg-[#EFECE5] text-[#141413] text-xs font-semibold flex items-center justify-center rounded-sm shrink-0">
              {currentUser.initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#141413] truncate">{currentUser.nameTh}</p>
              <p className="text-[11px] text-[#6E6C62] truncate">{currentUser.role}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 text-xs font-medium text-[#57554E] hover:text-[#141413] hover:bg-[#EFECE5] rounded-sm transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            ออกจากระบบ
          </button>
        </div>
      </aside>

      {/* Tablet Icon Rail (768px – 1023px) */}
      <aside className="hidden md:flex lg:hidden md:w-[76px] md:flex-col md:fixed md:inset-y-0 bg-white hairline-r z-30 no-print">
        <div className="h-16 flex items-center justify-center hairline-b shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            aria-label="ONEUP หน้าแรก"
            className="p-1"
          >
            <OneupLogo className="h-8 max-w-[60px]" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1" aria-label="เมนูหลัก">
          {allowedNavItems.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                title={item.label}
                aria-label={item.label}
                className={`w-full min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-sm transition-colors ${
                  active
                    ? 'bg-[#141413] text-white'
                    : 'text-[#57554E] hover:bg-[#EFECE5] hover:text-[#141413]'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={active ? 2 : 1.7} />
                <span className="text-[10px] leading-none whitespace-nowrap">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-2 hairline-t shrink-0 flex flex-col items-center gap-2">
          <div
            title={`${currentUser.nameTh} (${currentUser.role})`}
            className="w-9 h-9 bg-[#EFECE5] text-[#141413] text-[11px] font-semibold flex items-center justify-center rounded-sm"
          >
            {currentUser.initials}
          </div>
          <button
            type="button"
            onClick={onLogout}
            aria-label="ออกจากระบบ"
            title="ออกจากระบบ"
            className="w-10 h-10 flex items-center justify-center text-[#57554E] hover:text-[#141413] hover:bg-[#EFECE5] rounded-sm"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 md:pl-[76px] lg:pl-64">
        {/* Top Bar (Compact 56px mobile, 64px desktop/tablet) */}
        <header className="sticky top-0 z-20 h-14 md:h-16 bg-white/95 backdrop-blur-sm hairline-b px-4 md:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <div className="md:hidden shrink-0">
              <OneupLogo className="h-9" />
            </div>
            <span className="hidden md:inline-flex items-center gap-2 text-xs text-[#6E6C62] whitespace-nowrap shrink-0">
              <span>ONEUP</span>
              <span aria-hidden="true">/</span>
              <span className="text-[#141413] font-medium">{PAGE_TITLES[activePage]}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('submission')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#141413] text-white hover:bg-[#262623] rounded-sm transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              ส่งเอกสาร
            </button>
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label="ศูนย์การแจ้งเตือน"
              className="relative min-h-[40px] min-w-[40px] flex items-center justify-center text-[#57554E] hover:text-[#141413] hover:bg-[#EFECE5] rounded-sm transition-colors"
            >
              <Bell className="w-[18px] h-[18px]" strokeWidth={1.75} />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 bg-[#9B3028] text-white text-[10px] font-mono font-medium rounded-full flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Viewport */}
        <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10 py-5 md:py-8 pb-24 md:pb-12 print-full">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation (< 768px, 60px + safe-area) */}
      <nav
        aria-label="เมนูหลักมือถือ"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md hairline-t pb-safe no-print"
      >
        <div className="grid grid-cols-5 h-[56px]">
          {MOBILE_PRIMARY_IDS.map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)!;
            const Icon = item.icon;
            const active = isNavActive(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectNav(id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                  active ? 'text-[#141413] font-semibold' : 'text-[#6E6C62]'
                }`}
              >
                <Icon className="w-[19px] h-[19px]" strokeWidth={active ? 2.2 : 1.65} />
                <span className="text-[10px] leading-tight whitespace-nowrap">{item.shortLabel}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
              secondaryItems.some((s) => isNavActive(s.id)) || moreOpen
                ? 'text-[#141413] font-semibold'
                : 'text-[#6E6C62]'
            }`}
          >
            <MoreHorizontal className="w-[19px] h-[19px]" strokeWidth={1.75} />
            <span className="text-[10px] leading-tight whitespace-nowrap">เพิ่มเติม</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Slide-up Sheet */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-[#141413]/45 flex items-end"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-xl overflow-hidden pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 hairline-b">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#141413]">{currentUser.nameTh}</p>
                <p className="text-xs text-[#6E6C62]">{currentUser.role}</p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="ปิดเมนู"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#6E6C62]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="py-2">
              {secondaryItems.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full min-h-[52px] px-5 flex items-center justify-between text-sm ${
                      active ? 'bg-[#EFECE5] text-[#141413] font-medium' : 'text-[#57554E]'
                    }`}
                  >
                    <span className="flex items-center gap-3.5">
                      <Icon className="w-[18px] h-[18px]" strokeWidth={1.7} />
                      <span>{item.label}</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#A6A497]" />
                  </button>
                );
              })}
              <button
                type="button"
                onClick={onLogout}
                className="w-full min-h-[52px] px-5 flex items-center gap-3.5 text-sm text-[#9B3028] hairline-t mt-2"
              >
                <LogOut className="w-[18px] h-[18px]" />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-App Notification Center Drawer */}
      <SlideDrawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="ศูนย์การแจ้งเตือน"
        subtitle={`ยังไม่ได้อ่าน ${unreadCount} รายการ · เวลา Asia/Bangkok`}
      >
        <div className="space-y-4">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#141413] hover:text-[#6E6C62] transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              ทำเครื่องหมายว่าอ่านแล้วทั้งหมด
            </button>
          )}

          <div className="divide-y divide-[#E1DDD4] hairline-t hairline-b">
            {notifications.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#6E6C62]">ไม่มีการแจ้งเตือนในขณะนี้</p>
            ) : (
              notifications.map((n) => {
                const typeColor =
                  n.type === 'overdue'
                    ? 'text-[#9B3028]'
                    : n.type === 'due_today' || n.type === 'due_3d' || n.type === 'revise_requested'
                    ? 'text-[#9A6319]'
                    : n.type === 'approved'
                    ? 'text-[#2F5D44]'
                    : 'text-[#3B586B]';

                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      onMarkRead(n.id);
                      setNotifOpen(false);
                      onOpenDrawingFromNotif(n.drawingId);
                    }}
                    className={`w-full text-left py-4 px-2 -mx-2 transition-colors hover:bg-[#F7F6F2] ${
                      n.read ? 'opacity-70' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className={`text-xs font-semibold ${typeColor}`}>{n.title}</span>
                      {!n.read && <span className="text-[11px] text-[#141413] font-medium">ใหม่</span>}
                    </div>
                    <p className="text-xs text-[#57554E] leading-relaxed">{n.message}</p>
                    <p className="text-[11px] font-mono text-[#6E6C62] mt-1.5 tabular-nums">
                      {formatDateTimeDisplay(n.createdAt, calendarMode)}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </SlideDrawer>
    </div>
  );
}
