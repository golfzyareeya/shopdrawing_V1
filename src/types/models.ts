export enum UserRole {
  Admin = 'Administrator',
  PM = 'Project Manager',
  DocController = 'Document Controller',
  Engineer = 'Engineer / Draftsman',
}

export enum ProjectStatus {
  Planning = 'Planning',
  Active = 'Active',
  OnHold = 'On Hold',
  Completed = 'Completed',
  Archived = 'Archived',
}

export enum PreparationStatus {
  NotStarted = 'Not Started',
  InProgress = 'In Progress',
  Completed = 'Completed',
}

export enum ReviewStatus {
  NotSubmitted = 'Not Submitted',
  Submitted = 'Submitted',
  UnderReview = 'Under Review',
  ReviseResubmit = 'Revise & Resubmit',
  Approved = 'Approved',
  Rejected = 'Rejected',
}

export enum Priority {
  Critical = 'Critical',
  High = 'High',
  Medium = 'Medium',
  Low = 'Low',
}

export type DisciplineCode = 'AR' | 'ST' | 'EE' | 'SN' | 'AC' | 'ID' | 'LA';

export interface DisciplineItem {
  code: DisciplineCode;
  nameEn: string;
  nameTh: string;
  defaultLeadTimeDays: number;
}

export interface User {
  id: string;
  name: string;
  nameTh: string;
  email: string;
  role: UserRole;
  department: string;
  assignedProjectIds: string[];
  active: boolean;
  initials: string;
}

export interface Project {
  id: string;
  code: string;
  name: string;
  client: string;
  location: string;
  pmId: string;
  teamIds: string[];
  constructionStartDate: string; // ISO YYYY-MM-DD (Day 0)
  status: ProjectStatus;
  description: string;
  imageUrl: string;
  areaSqm: number;
  updatedAt: string;
}

export interface DrawingRevision {
  id: string;
  drawingId: string;
  revisionNo: string; // e.g., Rev.00, Rev.01
  fileName: string;
  fileType: 'PDF' | 'DWG' | 'XLSX';
  fileSizeKb: number;
  uploadedById: string;
  uploadedAt: string; // ISO datetime
  submittedAt: string; // ISO YYYY-MM-DD
  note: string;
}

export interface ReviewLog {
  id: string;
  drawingId: string;
  revisionId: string;
  revisionNo: string;
  reviewerId: string;
  result: ReviewStatus;
  comment: string;
  actionAt: string; // ISO datetime
}

export interface Drawing {
  id: string;
  projectId: string;
  drawingNo: string;
  description: string;
  discipline: DisciplineCode;
  zone: string;
  leadTimeDays: number; // Reference Lead Time (Day -)
  assignedUserId: string;
  reviewerId: string;
  priority: Priority;
  preparationStatus: PreparationStatus;
  reviewStatus: ReviewStatus;
  currentRevision: string;
  latestSubmittedAt?: string; // ISO YYYY-MM-DD
  revisions: DrawingRevision[];
  reviewLogs: ReviewLog[];
}

export type NotificationType =
  | 'due_7d'
  | 'due_3d'
  | 'due_today'
  | 'overdue'
  | 'submitted'
  | 'revise_requested'
  | 'approved';

export interface NotificationItem {
  id: string;
  recipientId: string;
  projectId: string;
  drawingId: string;
  type: NotificationType;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export type PageId =
  | 'login'
  | 'dashboard'
  | 'projects'
  | 'project-detail'
  | 'register'
  | 'drawing-detail'
  | 'tasks'
  | 'submission'
  | 'review'
  | 'chat'
  | 'reports'
  | 'users'
  | 'settings';

export interface ChatMessage {
  id: string;
  projectId: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  isError?: boolean;
}

export type CalendarDisplayMode = 'BE' | 'CE';

export interface SystemSettings {
  calendarMode: CalendarDisplayMode;
  timezone: 'Asia/Bangkok';
  notifyBefore7d: boolean;
  notifyBefore3d: boolean;
  notifyOnDue: boolean;
  notifyOnOverdue: boolean;
  notifyOnReviewAction: boolean;
  disciplines: DisciplineItem[];
}
