import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { isFirebaseConfigured } from './lib/firebase';
import { canAccessPage, canAccessProject, getRoleCapabilities } from './lib/permissions';
import { logoutFromFirebase, subscribeAuthSession } from './services/authService';
import {
  bulkUpdateDrawingsInFirestore,
  createDrawingInFirestore,
  createProjectInFirestore,
  importDrawingsInFirestore,
  loadWorkspaceDataFromFirestore,
  markAllNotificationsReadInFirestore,
  markNotificationReadInFirestore,
  saveSettingsInFirestore,
  submitReviewDecisionInFirestore,
  submitRevisionInFirestore,
  toggleUserActiveInFirestore,
  updateDrawingPrepStatusInFirestore,
  updateProjectInFirestore,
  updateUserRoleInFirestore,
} from './services/firestoreService';
import {
  Drawing,
  DrawingRevision,
  NotificationItem,
  PageId,
  PreparationStatus,
  Project,
  ReviewStatus,
  SystemSettings,
  User,
  UserRole,
} from './types/models';
import {
  DEFAULT_SETTINGS,
  MOCK_DRAWINGS,
  MOCK_NOTIFICATIONS,
  MOCK_PROJECTS,
  MOCK_USERS,
} from './data/mockData';
import { AppShell } from './components/layout/AppShell';
import { Toast } from './components/ui/Primitives';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';

const ProjectsPage = lazy(() =>
  import('./pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage }))
);
const ProjectDetailPage = lazy(() =>
  import('./pages/ProjectDetailPage').then((m) => ({ default: m.ProjectDetailPage }))
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const DrawingDetailPage = lazy(() =>
  import('./pages/DrawingDetailPage').then((m) => ({ default: m.DrawingDetailPage }))
);
const TasksPage = lazy(() =>
  import('./pages/TasksPage').then((m) => ({ default: m.TasksPage }))
);
const SubmissionPage = lazy(() =>
  import('./pages/SubmissionPage').then((m) => ({ default: m.SubmissionPage }))
);
const ReviewPage = lazy(() =>
  import('./pages/ReviewPage').then((m) => ({ default: m.ReviewPage }))
);
const ChatRoomsPage = lazy(() =>
  import('./pages/ChatRoomsPage').then((m) => ({ default: m.ChatRoomsPage }))
);
const ReportsPage = lazy(() =>
  import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const UsersPage = lazy(() =>
  import('./pages/UsersPage').then((m) => ({ default: m.UsersPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isFirebaseConfigured);
  const [authError, setAuthError] = useState<string>('');
  const [activePage, setActivePage] = useState<PageId>('dashboard');

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const unsubscribe = subscribeAuthSession((user, error) => {
      setCurrentUser(user);
      setAuthError(error ?? '');
      setAuthLoading(false);
    });
    return unsubscribe;
  }, []);

  const [users, setUsers] = useState<User[]>(isFirebaseConfigured ? [] : MOCK_USERS);
  const [projects, setProjects] = useState<Project[]>(isFirebaseConfigured ? [] : MOCK_PROJECTS);
  const [drawings, setDrawings] = useState<Drawing[]>(isFirebaseConfigured ? [] : MOCK_DRAWINGS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    isFirebaseConfigured ? [] : MOCK_NOTIFICATIONS
  );
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [dataLoading, setDataLoading] = useState<boolean>(false);

  // Navigation context
  const [selectedProjectId, setSelectedProjectId] = useState<string>(MOCK_PROJECTS[0].id);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string>(MOCK_DRAWINGS[0].id);
  const [registerProjectId, setRegisterProjectId] = useState<string>('all');
  const [registerPreset, setRegisterPreset] = useState<string | undefined>(undefined);
  const [submissionDrawingId, setSubmissionDrawingId] = useState<string | undefined>(undefined);
  const [reviewDrawingId, setReviewDrawingId] = useState<string | undefined>(undefined);
  const [chatProjectId, setChatProjectId] = useState<string | undefined>(undefined);

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !currentUser) return;
    let active = true;
    setDataLoading(true);
    loadWorkspaceDataFromFirestore(currentUser)
      .then((snap) => {
        if (!active) return;
        setUsers(snap.users);
        setProjects(snap.projects);
        setDrawings(snap.drawings);
        setNotifications(snap.notifications);
        if (snap.settings) setSettings(snap.settings);
        if (snap.projects[0]) setSelectedProjectId(snap.projects[0].id);
        if (snap.drawings[0]) setSelectedDrawingId(snap.drawings[0].id);
      })
      .catch((err: unknown) => {
        if (!active) return;
        showToast(
          err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลจาก Firestore ได้',
          'error'
        );
      })
      .finally(() => {
        if (active) setDataLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentUser, showToast]);

  const persistRemote = useCallback(
    (task: () => Promise<void>) => {
      if (!isFirebaseConfigured) return;
      void task().catch((err: unknown) => {
        showToast(
          err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกลงฐานข้อมูล',
          'error'
        );
      });
    },
    [showToast]
  );

  const navigate = useCallback(
    (page: PageId) => {
      if (currentUser && !canAccessPage(currentUser.role, page)) {
        showToast('บทบาทของคุณไม่มีสิทธิ์เข้าถึงหน้านี้', 'error');
        return;
      }
      if (page === 'register') {
        setRegisterPreset(undefined);
      }
      setActivePage(page);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [currentUser, showToast]
  );

  const openProject = useCallback((projectId: string) => {
    setSelectedProjectId(projectId);
    setActivePage('project-detail');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const openDrawing = useCallback((drawingId: string) => {
    setSelectedDrawingId(drawingId);
    setActivePage('drawing-detail');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const scopedProjects = useMemo(
    () =>
      currentUser
        ? projects.filter((p) => canAccessProject(currentUser, p.id))
        : projects,
    [currentUser, projects]
  );

  const scopedDrawings = useMemo(() => {
    const allowedIds = new Set(scopedProjects.map((p) => p.id));
    return drawings.filter((d) => allowedIds.has(d.projectId));
  }, [drawings, scopedProjects]);

  const scopedNotifications = useMemo(() => {
    const allowedIds = new Set(scopedProjects.map((p) => p.id));
    return notifications.filter(
      (n) =>
        allowedIds.has(n.projectId) &&
        (!currentUser ||
          currentUser.role === UserRole.Admin ||
          n.recipientId === currentUser.id)
    );
  }, [currentUser, notifications, scopedProjects]);

  const pendingReviewCount = useMemo(
    () =>
      scopedDrawings.filter(
        (d) => d.reviewStatus === ReviewStatus.Submitted || d.reviewStatus === ReviewStatus.UnderReview
      ).length,
    [scopedDrawings]
  );

  const requireCap = (
    check: (caps: ReturnType<typeof getRoleCapabilities>) => boolean,
    deniedMessage = 'คุณไม่มีสิทธิ์ดำเนินการนี้'
  ): boolean => {
    if (!currentUser) return false;
    const caps = getRoleCapabilities(currentUser.role);
    if (!check(caps)) {
      showToast(deniedMessage, 'error');
      return false;
    }
    return true;
  };

  // Mutations (sync to Firestore when Firebase is configured; client state in Prototype mode)
  const handleCreateProject = (project: Project) => {
    if (!requireCap((c) => c.canCreateProject, 'เฉพาะ Administrator หรือ Project Manager เท่านั้นที่สร้างโครงการได้')) return;
    setProjects((prev) => [project, ...prev]);
    persistRemote(() => createProjectInFirestore(project));
    showToast(`สร้างโครงการ ${project.code} เรียบร้อยแล้ว`);
  };

  const handleUpdateProject = (updated: Project) => {
    if (!requireCap((c) => c.canEditProject, 'คุณไม่มีสิทธิ์แก้ไขข้อมูลโครงการ')) return;
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    persistRemote(() => updateProjectInFirestore(updated));
    showToast(`อัปเดตข้อมูลโครงการ ${updated.code} เรียบร้อยแล้ว`);
  };

  const handleCreateDrawing = (drawing: Drawing) => {
    if (!requireCap((c) => c.canCreateDrawing, 'คุณไม่มีสิทธิ์เพิ่มรายการแบบในทะเบียน')) return;
    setDrawings((prev) => [drawing, ...prev]);
    persistRemote(() => createDrawingInFirestore(drawing));
    showToast(`เพิ่มรายการแบบ ${drawing.drawingNo} ในทะเบียนแล้ว`);
  };

  const handleBulkUpdateDrawings = (
    ids: string[],
    patch: Partial<Pick<Drawing, 'assignedUserId' | 'preparationStatus' | 'priority'>>
  ) => {
    if (!requireCap((c) => c.canEditDrawingRegister, 'คุณไม่มีสิทธิ์แก้ไขทะเบียนแบบแบบกลุ่ม')) return;
    const idSet = new Set(ids);
    setDrawings((prev) => prev.map((d) => (idSet.has(d.id) ? { ...d, ...patch } : d)));
    persistRemote(() => bulkUpdateDrawingsInFirestore(ids, patch));
    showToast(`อัปเดตแบบจำนวน ${ids.length} รายการเรียบร้อยแล้ว`);
  };

  const handleImportDrawings = (newItems: Drawing[]) => {
    if (!requireCap((c) => c.canImportExcel, 'คุณไม่มีสิทธิ์นำเข้าทะเบียนแบบ')) return;
    setDrawings((prev) => [...newItems, ...prev]);
    persistRemote(() => importDrawingsInFirestore(newItems));
    showToast(`นำเข้าทะเบียนแบบใหม่ ${newItems.length} รายการเรียบร้อยแล้ว`);
  };

  const handleUpdatePrepStatus = (drawingId: string, status: PreparationStatus) => {
    setDrawings((prev) =>
      prev.map((d) => (d.id === drawingId ? { ...d, preparationStatus: status } : d))
    );
    persistRemote(() => updateDrawingPrepStatusInFirestore(drawingId, status));
    showToast(`เปลี่ยนสถานะการจัดทำเป็น ${status}`);
  };

  const handleSubmitRevision = (drawingId: string, revision: DrawingRevision) => {
    const target = drawings.find((d) => d.id === drawingId);
    setDrawings((prev) =>
      prev.map((d) =>
        d.id === drawingId
          ? {
              ...d,
              currentRevision: revision.revisionNo,
              latestSubmittedAt: revision.submittedAt,
              preparationStatus: PreparationStatus.Completed,
              reviewStatus: ReviewStatus.Submitted,
              revisions: [...d.revisions, revision],
            }
          : d
      )
    );
    const notif: NotificationItem | undefined = target
      ? {
          id: `n-${Date.now()}`,
          recipientId: target.reviewerId,
          projectId: target.projectId,
          drawingId: target.id,
          type: 'submitted',
          title: 'มีการส่งเอกสารใหม่',
          message: `${target.drawingNo} ${revision.revisionNo} ถูกส่งเข้าคิวรอตรวจอนุมัติแล้ว`,
          createdAt: new Date().toISOString(),
          read: false,
        }
      : undefined;
    if (notif) {
      setNotifications((prev) => [notif, ...prev]);
    }
    persistRemote(() => submitRevisionInFirestore(drawingId, revision, notif));
    if (target) {
      showToast(`ส่งเอกสาร ${target.drawingNo} (${revision.revisionNo}) เรียบร้อยแล้ว`);
    }
  };

  const handleReviewDecision = (drawingId: string, result: ReviewStatus, comment: string) => {
    if (!requireCap((c) => c.canReviewDrawing, 'คุณไม่มีสิทธิ์ตรวจและอนุมัติแบบ')) return;
    const target = drawings.find((d) => d.id === drawingId);
    if (!target || !currentUser) return;
    const latestRev = target.revisions[target.revisions.length - 1];
    const log = {
      id: `rl-${Date.now()}`,
      drawingId,
      revisionId: latestRev?.id ?? 'manual',
      revisionNo: target.currentRevision,
      reviewerId: currentUser.id,
      result,
      comment,
      actionAt: new Date().toISOString(),
    };
    setDrawings((prev) =>
      prev.map((d) =>
        d.id === drawingId
          ? {
              ...d,
              reviewStatus: result,
              reviewLogs: [...d.reviewLogs, log],
            }
          : d
      )
    );
    const notif: NotificationItem = {
      id: `n-${Date.now()}`,
      recipientId: target.assignedUserId,
      projectId: target.projectId,
      drawingId: target.id,
      type: result === ReviewStatus.Approved ? 'approved' : 'revise_requested',
      title:
        result === ReviewStatus.Approved
          ? 'อนุมัติแบบเรียบร้อย'
          : result === ReviewStatus.ReviseResubmit
          ? 'แจ้งแก้ไขแบบ (Revise & Resubmit)'
          : 'ไม่อนุมัติแบบ (Rejected)',
      message: `${target.drawingNo} (${target.currentRevision}): ${comment}`,
      createdAt: new Date().toISOString(),
      read: false,
    };
    setNotifications((prev) => [notif, ...prev]);
    persistRemote(() => submitReviewDecisionInFirestore(drawingId, log, result, notif));
    showToast(`บันทึกผลการตรวจ ${target.drawingNo} เรียบร้อยแล้ว`);
  };

  const handleInviteUser = (user: User) => {
    if (!requireCap((c) => c.canManageUsers, 'เฉพาะ Administrator เท่านั้นที่จัดการผู้ใช้ได้')) return;
    setUsers((prev) => [...prev, user]);
    showToast(`เพิ่มผู้ใช้งาน ${user.nameTh} แล้ว`);
  };

  const handleUpdateUserRole = (userId: string, role: UserRole) => {
    if (!requireCap((c) => c.canManageUsers, 'เฉพาะ Administrator เท่านั้นที่เปลี่ยนบทบาทผู้ใช้ได้')) return;
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role } : u)));
    persistRemote(() => updateUserRoleInFirestore(userId, role));
    showToast(`เปลี่ยนบทบาทเป็น ${role}`);
  };

  const handleToggleUserActive = (userId: string) => {
    if (!requireCap((c) => c.canManageUsers, 'เฉพาะ Administrator เท่านั้นที่ระงับหรือเปิดใช้งานบัญชีได้')) return;
    const target = users.find((u) => u.id === userId);
    const nextActive = target ? !target.active : true;
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, active: nextActive } : u)));
    persistRemote(() => toggleUserActiveInFirestore(userId, nextActive));
    showToast('อัปเดตสถานะบัญชีผู้ใช้เรียบร้อยแล้ว');
  };

  const handleMarkRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    persistRemote(() => markNotificationReadInFirestore(id));
  };

  const handleMarkAllRead = () => {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (unreadIds.length > 0) {
      persistRemote(() => markAllNotificationsReadInFirestore(unreadIds));
    }
  };

  const handleUpdateSettings = (nextSettings: SystemSettings) => {
    if (!requireCap((c) => c.canEditSettings, 'เฉพาะ Administrator เท่านั้นที่แก้ไขการตั้งค่าระบบได้')) return;
    setSettings(nextSettings);
    persistRemote(() => saveSettingsInFirestore(nextSettings));
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F6F2] text-xs tracking-wide text-[#6E6C62]">
        กำลังตรวจสอบสิทธิ์การเข้าใช้งาน...
      </div>
    );
  }

  if (!currentUser || activePage === 'login') {
    return (
      <LoginPage
        users={users}
        initialError={authError}
        onLogin={(user) => {
          setAuthError('');
          setCurrentUser(user);
          setActivePage('dashboard');
          showToast(`ยินดีต้อนรับ ${user.nameTh} (${user.role})`);
        }}
      />
    );
  }

  const caps = getRoleCapabilities(currentUser.role);
  const safePage: PageId = canAccessPage(currentUser.role, activePage) ? activePage : 'dashboard';
  const activeProject = scopedProjects.find((p) => p.id === selectedProjectId) ?? scopedProjects[0];
  const activeDrawing = scopedDrawings.find((d) => d.id === selectedDrawingId) ?? scopedDrawings[0];
  const activeDrawingProject = activeDrawing
    ? scopedProjects.find((p) => p.id === activeDrawing.projectId) ?? scopedProjects[0]
    : scopedProjects[0];

  return (
    <AppShell
      activePage={safePage}
      onNavigate={navigate}
      currentUser={currentUser}
      onLogout={() => {
        if (isFirebaseConfigured) {
          void logoutFromFirebase();
        }
        setCurrentUser(null);
        setActivePage('login');
      }}
      notifications={scopedNotifications}
      onMarkRead={handleMarkRead}
      onMarkAllRead={handleMarkAllRead}
      onOpenDrawingFromNotif={openDrawing}
      calendarMode={settings.calendarMode}
      pendingReviewCount={pendingReviewCount}
    >
      {dataLoading ? (
        <div className="py-16 text-center text-xs tracking-wide text-[#6E6C62]">
          กำลังโหลดข้อมูลโครงการจากฐานข้อมูล...
        </div>
      ) : (
      <Suspense
        fallback={
          <div className="py-16 text-center text-xs tracking-wide text-[#6E6C62]">
            กำลังโหลดหน้าจอ...
          </div>
        }
      >
      {safePage === 'dashboard' && (
        <DashboardPage
          projects={scopedProjects}
          drawings={scopedDrawings}
          users={users}
          calendarMode={settings.calendarMode}
          onOpenDrawing={openDrawing}
          onOpenProject={openProject}
          onNavigateRegister={(preset) => {
            setRegisterProjectId('all');
            setRegisterPreset(preset === 'all' ? undefined : preset);
            setActivePage('register');
          }}
          onNavigateSubmission={() => {
            setSubmissionDrawingId(undefined);
            navigate('submission');
          }}
          onNavigateProjects={() => navigate('projects')}
        />
      )}

      {safePage === 'projects' && (
        <ProjectsPage
          projects={scopedProjects}
          drawings={scopedDrawings}
          users={users}
          calendarMode={settings.calendarMode}
          canCreateProject={caps.canCreateProject}
          onOpenProject={openProject}
          onCreateProject={handleCreateProject}
        />
      )}

      {safePage === 'project-detail' && activeProject && (
        <ProjectDetailPage
          project={activeProject}
          drawings={scopedDrawings}
          users={users}
          calendarMode={settings.calendarMode}
          onBack={() => navigate('projects')}
          onOpenRegisterForProject={(projectId) => {
            setRegisterProjectId(projectId);
            setRegisterPreset(undefined);
            setActivePage('register');
          }}
          onOpenDrawing={openDrawing}
          onOpenProjectChat={(projectId) => {
            setChatProjectId(projectId);
            setActivePage('chat');
            window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
          }}
          onUpdateProject={handleUpdateProject}
        />
      )}

      {safePage === 'register' && (
        <RegisterPage
          key={`${registerProjectId}-${registerPreset ?? 'none'}`}
          projects={scopedProjects}
          drawings={scopedDrawings}
          users={users}
          disciplines={settings.disciplines}
          calendarMode={settings.calendarMode}
          initialProjectId={registerProjectId}
          initialFilterPreset={registerPreset}
          canCreateDrawing={caps.canCreateDrawing}
          canImportExcel={caps.canImportExcel}
          onOpenDrawing={openDrawing}
          onCreateDrawing={handleCreateDrawing}
          onBulkUpdateDrawings={handleBulkUpdateDrawings}
          onImportDrawings={handleImportDrawings}
          onToast={showToast}
        />
      )}

      {safePage === 'drawing-detail' && activeDrawing && activeDrawingProject && (
        <DrawingDetailPage
          drawing={activeDrawing}
          project={activeDrawingProject}
          users={users}
          calendarMode={settings.calendarMode}
          onBack={() => navigate('register')}
          onUpdatePrepStatus={handleUpdatePrepStatus}
          onGoToSubmission={(id) => {
            setSubmissionDrawingId(id);
            navigate('submission');
          }}
          onGoToReview={(id) => {
            setReviewDrawingId(id);
            navigate('review');
          }}
          onToast={showToast}
        />
      )}

      {safePage === 'tasks' && (
        <TasksPage
          currentUser={currentUser}
          projects={scopedProjects}
          drawings={scopedDrawings}
          calendarMode={settings.calendarMode}
          onUpdatePrepStatus={handleUpdatePrepStatus}
          onOpenDrawing={openDrawing}
          onGoToSubmission={(id) => {
            setSubmissionDrawingId(id);
            navigate('submission');
          }}
        />
      )}

      {safePage === 'submission' && (
        <SubmissionPage
          key={submissionDrawingId ?? 'default'}
          currentUser={currentUser}
          projects={scopedProjects}
          drawings={scopedDrawings}
          calendarMode={settings.calendarMode}
          initialDrawingId={submissionDrawingId}
          onSubmitRevision={handleSubmitRevision}
          onOpenDrawing={openDrawing}
        />
      )}

      {safePage === 'review' && caps.canReviewDrawing && (
        <ReviewPage
          key={reviewDrawingId ?? 'default'}
          currentUser={currentUser}
          projects={scopedProjects}
          drawings={scopedDrawings}
          users={users}
          calendarMode={settings.calendarMode}
          initialDrawingId={reviewDrawingId}
          onReviewDecision={handleReviewDecision}
          onToast={showToast}
        />
      )}

      {safePage === 'chat' && (
        <ChatRoomsPage
          key={chatProjectId ?? 'default'}
          projects={scopedProjects}
          drawings={scopedDrawings}
          users={users}
          notifications={scopedNotifications}
          disciplines={settings.disciplines}
          calendarMode={settings.calendarMode}
          initialProjectId={chatProjectId}
          onToast={showToast}
        />
      )}

      {safePage === 'reports' && (
        <ReportsPage
          projects={scopedProjects}
          drawings={scopedDrawings}
          users={users}
          disciplines={settings.disciplines}
          calendarMode={settings.calendarMode}
          onToast={showToast}
        />
      )}

      {safePage === 'users' && caps.canManageUsers && (
        <UsersPage
          users={users}
          projects={projects}
          onInviteUser={handleInviteUser}
          onUpdateUserRole={handleUpdateUserRole}
          onToggleUserActive={handleToggleUserActive}
        />
      )}

      {safePage === 'settings' && caps.canEditSettings && (
        <SettingsPage
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onToast={showToast}
        />
      )}
      </Suspense>
      )}

      <Toast
        message={toast?.message ?? null}
        type={toast?.type}
        onDismiss={() => setToast(null)}
      />
    </AppShell>
  );
}
