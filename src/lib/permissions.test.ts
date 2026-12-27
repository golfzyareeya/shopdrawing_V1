import { describe, expect, it } from 'vitest';
import { User, UserRole } from '../types/models';
import { canAccessPage, canAccessProject, getRoleCapabilities } from './permissions';

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'u-test',
    name: 'Test User',
    nameTh: 'ผู้ใช้ทดสอบ',
    email: 'test@oneup.co.th',
    role: UserRole.Engineer,
    department: 'Engineering',
    assignedProjectIds: ['proj-1'],
    active: true,
    initials: 'TU',
    ...overrides,
  };
}

describe('permissions — ONEUP Role-Based Access Control', () => {
  it('grants full administrative capabilities only to Administrator', () => {
    const admin = getRoleCapabilities(UserRole.Admin);
    expect(admin.canManageUsers).toBe(true);
    expect(admin.canEditSettings).toBe(true);
    expect(admin.canViewAllProjects).toBe(true);

    const pm = getRoleCapabilities(UserRole.PM);
    expect(pm.canManageUsers).toBe(false);
    expect(pm.canEditSettings).toBe(false);
    expect(pm.canCreateProject).toBe(true);
    expect(pm.canReviewDrawing).toBe(true);

    const eng = getRoleCapabilities(UserRole.Engineer);
    expect(eng.canCreateProject).toBe(false);
    expect(eng.canCreateDrawing).toBe(false);
    expect(eng.canReviewDrawing).toBe(false);
    expect(eng.canSubmitDrawing).toBe(true);
  });

  it('restricts restricted pages by role', () => {
    expect(canAccessPage(UserRole.Admin, 'users')).toBe(true);
    expect(canAccessPage(UserRole.Admin, 'settings')).toBe(true);
    expect(canAccessPage(UserRole.PM, 'users')).toBe(false);
    expect(canAccessPage(UserRole.PM, 'settings')).toBe(false);
    expect(canAccessPage(UserRole.PM, 'review')).toBe(true);
    expect(canAccessPage(UserRole.Engineer, 'review')).toBe(false);
    expect(canAccessPage(UserRole.Engineer, 'submission')).toBe(true);
  });

  it('scopes project visibility to assignedProjectIds for non-admin users', () => {
    const admin = makeUser({ role: UserRole.Admin, assignedProjectIds: [] });
    expect(canAccessProject(admin, 'proj-any')).toBe(true);

    const engineer = makeUser({ role: UserRole.Engineer, assignedProjectIds: ['proj-1'] });
    expect(canAccessProject(engineer, 'proj-1')).toBe(true);
    expect(canAccessProject(engineer, 'proj-2')).toBe(false);

    const inactive = makeUser({ role: UserRole.Admin, active: false });
    expect(canAccessProject(inactive, 'proj-1')).toBe(false);
  });
});
