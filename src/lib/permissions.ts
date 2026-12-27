import { PageId, User, UserRole } from '../types/models';

export interface RoleCapabilities {
  canViewAllProjects: boolean;
  canCreateProject: boolean;
  canEditProject: boolean;
  canCreateDrawing: boolean;
  canEditDrawingRegister: boolean;
  canImportExcel: boolean;
  canReviewDrawing: boolean;
  canSubmitDrawing: boolean;
  canManageUsers: boolean;
  canEditSettings: boolean;
}

const ROLE_CAPABILITIES: Record<UserRole, RoleCapabilities> = {
  [UserRole.Admin]: {
    canViewAllProjects: true,
    canCreateProject: true,
    canEditProject: true,
    canCreateDrawing: true,
    canEditDrawingRegister: true,
    canImportExcel: true,
    canReviewDrawing: true,
    canSubmitDrawing: true,
    canManageUsers: true,
    canEditSettings: true,
  },
  [UserRole.PM]: {
    canViewAllProjects: false,
    canCreateProject: true,
    canEditProject: true,
    canCreateDrawing: true,
    canEditDrawingRegister: true,
    canImportExcel: true,
    canReviewDrawing: true,
    canSubmitDrawing: true,
    canManageUsers: false,
    canEditSettings: false,
  },
  [UserRole.DocController]: {
    canViewAllProjects: false,
    canCreateProject: false,
    canEditProject: false,
    canCreateDrawing: true,
    canEditDrawingRegister: true,
    canImportExcel: true,
    canReviewDrawing: true,
    canSubmitDrawing: true,
    canManageUsers: false,
    canEditSettings: false,
  },
  [UserRole.Engineer]: {
    canViewAllProjects: false,
    canCreateProject: false,
    canEditProject: false,
    canCreateDrawing: false,
    canEditDrawingRegister: false,
    canImportExcel: false,
    canReviewDrawing: false,
    canSubmitDrawing: true,
    canManageUsers: false,
    canEditSettings: false,
  },
};

export function getRoleCapabilities(role: UserRole): RoleCapabilities {
  return ROLE_CAPABILITIES[role] ?? ROLE_CAPABILITIES[UserRole.Engineer];
}

export function canAccessPage(role: UserRole, page: PageId): boolean {
  const caps = getRoleCapabilities(role);
  switch (page) {
    case 'users':
      return caps.canManageUsers;
    case 'settings':
      return caps.canEditSettings;
    case 'review':
      return caps.canReviewDrawing;
    default:
      return true;
  }
}

export function canAccessProject(user: User, projectId: string): boolean {
  if (!user.active) return false;
  if (user.role === UserRole.Admin) return true;
  return user.assignedProjectIds.includes(projectId);
}
