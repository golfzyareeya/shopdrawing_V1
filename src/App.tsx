import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { isFirebaseConfigured } from './lib/firebase';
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
  const [currentUser, setCurrentUser] = useState<User | null>(
    isFirebaseConfigured ? null : MOCK_USERS[1]
  );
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

  const navigate = useCallback((page: PageId) => {
    if (page === 'register') {
      setRegisterPreset(undefined);
    }
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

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

  const pendingReviewCount = useMemo(
    () =>
      drawings.filter(
        (d) => d.reviewStatus === ReviewStatus.Submitted || d.reviewStatus === ReviewStatus.UnderReview
      ).length,
    [drawings]
  );

  // Mutations (sync to Firestore when Firebase is configured; client state in Prototype mode)
  const handleCreateProject = (project: Project) => {
    setProjects((prev) => [project, ...prev]);
    persistRemote(() => createProjectInFirestore(project));
    showToast(`สร้างโครงการ ${project.code} เรียบร้อยแล้ว`);
  };

  const handleUpdateProject = (updated: Project) => {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    persistRemote(() => updateProjectInFirestore(updated));
    showToast(`อัปเดตข้อมูลโครงการ ${updated.code} เรียบร้อยแล้ว`);
  };

  const handleCreateDrawing = (drawing: Drawing) => {
    setDrawings((prev) => [drawing, ...prev]);
    persistRemote(() => createDrawingInFirestore(drawing));
    showToast(`เพิ่มรายการแบบ ${drawing.drawingNo} ในทะเบียนแล้ว`);
  };

  const handleBulkUpdateDrawings = (
    ids: string[],
    patch: Partial<Pick<Drawing, 'assignedUserId' | 'preparationStatus' | 'priority'>>
  ) => {
    const idSet = new Set(ids);
    setDrawings((prev) => prev.map((d) => (idSet.has(d.id) ? { ...d, ...patch } : d)));
    persistRemote(() => bulkUpdateDrawingsInFirestore(ids, patch));
    showToast(`อัปเดตแบบจำนวน ${ids.length} รายการเรียบร้อยแล้ว`);
  };

  const handleImportDrawings = (newItems: Drawing[]) => {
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
    setUsers((prev) => [...prev, user]);
    showToast(`เพิ่มผู้ใช้งาน ${user.nameTh} แล้ว`);
  };

  const handleUpdateUserRole = (userId: string, role: UserRole) => {
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role } : u)));
    persistRemote(() => updateUserRoleInFirestore(userId, role));
    showToast(`เปลี่ยนบทบาทเป็น ${role}`);
  };

  const handleToggleUserActive = (userId: string) => {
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

  const activeProject = projects.find((p) => p.id === selectedProjectId) ?? projects[0];
  const activeDrawing = drawings.find((d) => d.id === selectedDrawingId) ?? drawings[0];
  const activeDrawingProject = activeDrawing
    ? projects.find((p) => p.id === activeDrawing.projectId) ?? projects[0]
    : projects[0];

  return (
    <AppShell
      activePage={activePage}
      onNavigate={navigate}
      currentUser={currentUser}
      onLogout={() => {
        if (isFirebaseConfigured) {
          void logoutFromFirebase();
        }
        setCurrentUser(null);
        setActivePage('login');
      }}
      notifications={notifications}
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
      {activePage === 'dashboard' && (
        <DashboardPage
          projects={projects}
          drawings={drawings}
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

      {activePage === 'projects' && (
        <ProjectsPage
          projects={projects}
          drawings={drawings}
          users={users}
          calendarMode={settings.calendarMode}
          onOpenProject={openProject}
          onCreateProject={handleCreateProject}
        />
      )}

      {activePage === 'project-detail' && activeProject && (
        <ProjectDetailPage
          project={activeProject}
          drawings={drawings}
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

      {activePage === 'register' && (
        <RegisterPage
          key={`${registerProjectId}-${registerPreset ?? 'none'}`}
          projects={projects}
          drawings={drawings}
          users={users}
          disciplines={settings.disciplines}
          calendarMode={settings.calendarMode}
          initialProjectId={registerProjectId}
          initialFilterPreset={registerPreset}
          onOpenDrawing={openDrawing}
          onCreateDrawing={handleCreateDrawing}
          onBulkUpdateDrawings={handleBulkUpdateDrawings}
          onImportDrawings={handleImportDrawings}
          onToast={showToast}
        />
      )}

      {activePage === 'drawing-detail' && activeDrawing && activeDrawingProject && (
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

      {activePage === 'tasks' && (
        <TasksPage
          currentUser={currentUser}
          projects={projects}
          drawings={drawings}
          calendarMode={settings.calendarMode}
          onUpdatePrepStatus={handleUpdatePrepStatus}
          onOpenDrawing={openDrawing}
          onGoToSubmission={(id) => {
            setSubmissionDrawingId(id);
            navigate('submission');
          }}
        />
      )}

      {activePage === 'submission' && (
        <SubmissionPage
          key={submissionDrawingId ?? 'default'}
          currentUser={currentUser}
          projects={projects}
          drawings={drawings}
          calendarMode={settings.calendarMode}
          initialDrawingId={submissionDrawingId}
          onSubmitRevision={handleSubmitRevision}
          onOpenDrawing={openDrawing}
        />
      )}

      {activePage === 'review' && (
        <ReviewPage
          key={reviewDrawingId ?? 'default'}
          currentUser={currentUser}
          projects={projects}
          drawings={drawings}
          users={users}
          calendarMode={settings.calendarMode}
          initialDrawingId={reviewDrawingId}
          onReviewDecision={handleReviewDecision}
          onToast={showToast}
        />
      )}

      {activePage === 'chat' && (
        <ChatRoomsPage
          key={chatProjectId ?? 'default'}
          projects={projects}
          drawings={drawings}
          users={users}
          notifications={notifications}
          disciplines={settings.disciplines}
          calendarMode={settings.calendarMode}
          initialProjectId={chatProjectId}
          onToast={showToast}
        />
      )}

      {activePage === 'reports' && (
        <ReportsPage
          projects={projects}
          drawings={drawings}
          users={users}
          disciplines={settings.disciplines}
          calendarMode={settings.calendarMode}
          onToast={showToast}
        />
      )}

      {activePage === 'users' && (
        <UsersPage
          users={users}
          projects={projects}
          onInviteUser={handleInviteUser}
          onUpdateUserRole={handleUpdateUserRole}
          onToggleUserActive={handleToggleUserActive}
        />
      )}

      {activePage === 'settings' && (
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
