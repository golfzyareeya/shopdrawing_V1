import {
  GoogleAuthProvider,
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../lib/firebase';
import { User, UserRole } from '../types/models';

function buildInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'OU';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function mapFirebaseErrorMessage(code?: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
    case 'auth/invalid-email':
      return 'รูปแบบอีเมลไม่ถูกต้อง';
    case 'auth/user-disabled':
      return 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ';
    case 'auth/too-many-requests':
      return 'มีการพยายามเข้าสู่ระบบหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่';
    case 'auth/popup-closed-by-user':
      return 'ยกเลิกการเข้าสู่ระบบด้วย Google';
    case 'auth/popup-blocked':
      return 'เบราว์เซอร์บล็อกหน้าต่าง Google Sign-In กรุณาอนุญาต Pop-up แล้วลองใหม่';
    default:
      return 'ไม่สามารถเข้าสู่ระบบได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง';
  }
}

/**
 * Load user profile from Firestore `users/{uid}` and enforce `active` status.
 */
export async function fetchUserProfile(fbUser: FirebaseUser): Promise<User> {
  if (!db) {
    throw new Error('Firestore is not initialized');
  }

  let snap = await getDoc(doc(db, 'users', fbUser.uid));
  let matchedId = fbUser.uid;
  if (!snap.exists() && fbUser.email) {
    const byEmail = await getDocs(
      query(collection(db, 'users'), where('email', '==', fbUser.email.toLowerCase()))
    );
    if (!byEmail.empty) {
      snap = byEmail.docs[0];
      matchedId = snap.id;
    }
  }
  if (!snap.exists()) {
    throw new Error(
      `บัญชี ${fbUser.email || fbUser.uid} ยังไม่ได้รับสิทธิ์เข้าใช้งาน กรุณาติดต่อผู้ดูแลระบบ (Administrator)`
    );
  }

  const data = snap.data() as Partial<User>;
  if (data.active === false) {
    throw new Error('บัญชีผู้ใช้งานนี้ถูกปิดการใช้งานแล้ว');
  }

  const displayName = data.name || fbUser.displayName || fbUser.email || 'ONEUP User';
  return {
    id: matchedId,
    name: displayName,
    nameTh: data.nameTh || displayName,
    email: data.email || fbUser.email || '',
    role: (data.role as UserRole) || UserRole.Engineer,
    department: data.department || 'General',
    assignedProjectIds: Array.isArray(data.assignedProjectIds) ? data.assignedProjectIds : [],
    active: data.active ?? true,
    initials: data.initials || buildInitials(displayName),
  };
}

/**
 * Sign in with Firebase Authentication and validate active Firestore profile.
 */
export async function loginWithFirebase(email: string, password: string): Promise<User> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error('ยังไม่ได้ตั้งค่า Firebase ในระบบ');
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    return await fetchUserProfile(cred.user);
  } catch (err: unknown) {
    const fbErr = err as { code?: string; message?: string };
    if (fbErr?.code) {
      throw new Error(mapFirebaseErrorMessage(fbErr.code));
    }
    throw err;
  }
}

/**
 * Sign in with Google account (Firebase GoogleAuthProvider) and validate authorized profile.
 */
export async function loginWithGoogle(): Promise<User> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error('ยังไม่ได้ตั้งค่า Firebase ในระบบ');
  }

  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    return await fetchUserProfile(cred.user);
  } catch (err: unknown) {
    const fbErr = err as { code?: string; message?: string };
    if (fbErr?.code) {
      throw new Error(mapFirebaseErrorMessage(fbErr.code));
    }
    throw err;
  }
}

/**
 * Sign out current Firebase session.
 */
export async function logoutFromFirebase(): Promise<void> {
  if (auth) {
    await signOut(auth);
  }
}

/**
 * Subscribe to Firebase auth state and resolve the matching Firestore user profile.
 */
export function subscribeAuthSession(
  onUser: (user: User | null, error?: string) => void
): () => void {
  if (!isFirebaseConfigured || !auth) {
    onUser(null);
    return () => {};
  }

  const firebaseAuth = auth;
  return onAuthStateChanged(firebaseAuth, async (fbUser) => {
    if (!fbUser) {
      onUser(null);
      return;
    }
    try {
      const profile = await fetchUserProfile(fbUser);
      onUser(profile);
    } catch (err: unknown) {
      await signOut(firebaseAuth);
      const msg = err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลผู้ใช้ได้';
      onUser(null, msg);
    }
  });
}
