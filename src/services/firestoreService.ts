import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  Drawing,
  DrawingRevision,
  NotificationItem,
  PreparationStatus,
  Project,
  ReviewLog,
  ReviewStatus,
  SystemSettings,
  User,
  UserRole,
} from '../types/models';

export interface WorkspaceSnapshot {
  users: User[];
  projects: Project[];
  drawings: Drawing[];
  notifications: NotificationItem[];
  settings: SystemSettings | null;
}

function requireDb() {
  if (!db) {
    throw new Error('Firestore is not initialized');
  }
  return db;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIdx = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx]);
    }
  });
  await Promise.all(runners);
  return results;
}

/**
 * Load all authorized workspace data for the signed-in user from Cloud Firestore.
 */
export async function loadWorkspaceDataFromFirestore(
  currentUser: User
): Promise<WorkspaceSnapshot> {
  const firestore = requireDb();

  const projectsQuery =
    currentUser.role === UserRole.Admin
      ? collection(firestore, 'projects')
      : currentUser.assignedProjectIds.length > 0
      ? query(
          collection(firestore, 'projects'),
          where('__name__', 'in', currentUser.assignedProjectIds.slice(0, 30))
        )
      : null;

  const [usersSnap, projectsSnap, notifSnap, settingsSnap] = await Promise.all([
    getDocs(collection(firestore, 'users')),
    projectsQuery ? getDocs(projectsQuery) : Promise.resolve(null),
    getDocs(
      query(
        collection(firestore, 'notifications'),
        where('recipientId', '==', currentUser.id)
      )
    ),
    getDoc(doc(firestore, 'settings', 'system')),
  ]);

  const users: User[] = usersSnap.docs.map((d) => ({
    ...(d.data() as Omit<User, 'id'>),
    id: d.id,
  }));

  const projects: Project[] = projectsSnap
    ? projectsSnap.docs.map((d) => ({
        ...(d.data() as Omit<Project, 'id'>),
        id: d.id,
      }))
    : [];

  const projectIds = projects.map((p) => p.id);
  const drawingDocs =
    currentUser.role === UserRole.Admin
      ? (await getDocs(collection(firestore, 'drawings'))).docs
      : (
          await Promise.all(
            Array.from({ length: Math.ceil(projectIds.length / 30) }, (_, i) =>
              getDocs(
                query(
                  collection(firestore, 'drawings'),
                  where('projectId', 'in', projectIds.slice(i * 30, (i + 1) * 30))
                )
              )
            )
          )
        ).flatMap((snap) => snap.docs);

  const drawings: Drawing[] = await mapWithConcurrency(drawingDocs, 10, async (d) => {
    const base = d.data() as Omit<Drawing, 'id' | 'revisions' | 'reviewLogs'>;
    const [revSnap, logSnap] = await Promise.all([
      getDocs(
        query(
          collection(firestore, 'drawings', d.id, 'revisions'),
          orderBy('uploadedAt', 'asc')
        )
      ),
      getDocs(
        query(
          collection(firestore, 'drawings', d.id, 'reviewLogs'),
          orderBy('actionAt', 'asc')
        )
      ),
    ]);

    return {
      ...base,
      id: d.id,
      revisions: revSnap.docs.map((r) => ({
        ...(r.data() as Omit<DrawingRevision, 'id'>),
        id: r.id,
      })),
      reviewLogs: logSnap.docs.map((l) => ({
        ...(l.data() as Omit<ReviewLog, 'id'>),
        id: l.id,
      })),
    };
  });

  const notifications: NotificationItem[] = notifSnap.docs.map((n) => ({
    ...(n.data() as Omit<NotificationItem, 'id'>),
    id: n.id,
  }));

  const settings = settingsSnap.exists() ? (settingsSnap.data() as SystemSettings) : null;

  return { users, projects, drawings, notifications, settings };
}

export async function createProjectInFirestore(project: Project): Promise<void> {
  const firestore = requireDb();
  const dup = await getDocs(
    query(collection(firestore, 'projects'), where('code', '==', project.code))
  );
  if (!dup.empty) {
    throw new Error(`รหัสโครงการ ${project.code} มีอยู่ในระบบแล้ว`);
  }
  const { id, ...data } = project;
  await setDoc(doc(firestore, 'projects', id), data);
}

export async function updateProjectInFirestore(project: Project): Promise<void> {
  const firestore = requireDb();
  const { id, ...data } = project;
  await setDoc(doc(firestore, 'projects', id), data, { merge: true });
}

export async function createDrawingInFirestore(drawing: Drawing): Promise<void> {
  const firestore = requireDb();
  const { id, revisions: _r, reviewLogs: _l, ...data } = drawing;
  await setDoc(doc(firestore, 'drawings', id), data);
}

export async function bulkUpdateDrawingsInFirestore(
  ids: string[],
  patch: Partial<Pick<Drawing, 'assignedUserId' | 'preparationStatus' | 'priority'>>
): Promise<void> {
  const firestore = requireDb();
  const batch = writeBatch(firestore);
  for (const id of ids) {
    batch.update(doc(firestore, 'drawings', id), patch);
  }
  await batch.commit();
}

export async function importDrawingsInFirestore(newDrawings: Drawing[]): Promise<void> {
  const firestore = requireDb();
  const CHUNK_SIZE = 450;
  for (let i = 0; i < newDrawings.length; i += CHUNK_SIZE) {
    const chunk = newDrawings.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(firestore);
    for (const drawing of chunk) {
      const { id, revisions: _r, reviewLogs: _l, ...data } = drawing;
      batch.set(doc(firestore, 'drawings', id), data);
    }
    await batch.commit();
  }
}

export async function updateDrawingPrepStatusInFirestore(
  drawingId: string,
  status: PreparationStatus
): Promise<void> {
  const firestore = requireDb();
  await updateDoc(doc(firestore, 'drawings', drawingId), { preparationStatus: status });
}

export async function submitRevisionInFirestore(
  drawingId: string,
  revision: DrawingRevision,
  notification?: NotificationItem
): Promise<void> {
  const firestore = requireDb();
  const batch = writeBatch(firestore);

  const { id: revId, ...revData } = revision;
  batch.set(doc(firestore, 'drawings', drawingId, 'revisions', revId), revData);
  batch.update(doc(firestore, 'drawings', drawingId), {
    currentRevision: revision.revisionNo,
    latestSubmittedAt: revision.submittedAt,
    preparationStatus: PreparationStatus.Completed,
    reviewStatus: ReviewStatus.Submitted,
  });

  if (notification) {
    const { id: notifId, ...notifData } = notification;
    batch.set(doc(firestore, 'notifications', notifId), notifData);
  }

  await batch.commit();
}

export async function submitReviewDecisionInFirestore(
  drawingId: string,
  log: ReviewLog,
  result: ReviewStatus,
  notification?: NotificationItem
): Promise<void> {
  const firestore = requireDb();
  const batch = writeBatch(firestore);

  const { id: logId, ...logData } = log;
  batch.set(doc(firestore, 'drawings', drawingId, 'reviewLogs', logId), logData);
  batch.update(doc(firestore, 'drawings', drawingId), {
    reviewStatus: result,
  });

  if (notification) {
    const { id: notifId, ...notifData } = notification;
    batch.set(doc(firestore, 'notifications', notifId), notifData);
  }

  await batch.commit();
}

export async function updateUserRoleInFirestore(
  userId: string,
  role: UserRole
): Promise<void> {
  const firestore = requireDb();
  await updateDoc(doc(firestore, 'users', userId), { role });
}

export async function toggleUserActiveInFirestore(
  userId: string,
  active: boolean
): Promise<void> {
  const firestore = requireDb();
  await updateDoc(doc(firestore, 'users', userId), { active });
}

export async function markNotificationReadInFirestore(id: string): Promise<void> {
  const firestore = requireDb();
  await updateDoc(doc(firestore, 'notifications', id), { read: true });
}

export async function markAllNotificationsReadInFirestore(ids: string[]): Promise<void> {
  const firestore = requireDb();
  const batch = writeBatch(firestore);
  for (const id of ids) {
    batch.update(doc(firestore, 'notifications', id), { read: true });
  }
  await batch.commit();
}

export async function saveSettingsInFirestore(settings: SystemSettings): Promise<void> {
  const firestore = requireDb();
  await setDoc(doc(firestore, 'settings', 'system'), settings, { merge: true });
}
