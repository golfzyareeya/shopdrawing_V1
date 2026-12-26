import { PreparationStatus, Priority, ProjectStatus, ReviewStatus } from '../types/models';

export const REVIEW_STATUS_META: Record<
  ReviewStatus,
  { labelTh: string; labelEn: string; textClass: string; barColor: string }
> = {
  [ReviewStatus.Approved]: {
    labelTh: 'อนุมัติแล้ว',
    labelEn: 'Approved',
    textClass: 'text-[#2F5D44]',
    barColor: '#2F5D44',
  },
  [ReviewStatus.UnderReview]: {
    labelTh: 'กำลังตรวจสอบ',
    labelEn: 'Under Review',
    textClass: 'text-[#3B586B]',
    barColor: '#3B586B',
  },
  [ReviewStatus.Submitted]: {
    labelTh: 'ส่งตรวจแล้ว',
    labelEn: 'Submitted',
    textClass: 'text-[#3B586B]',
    barColor: '#5B7485',
  },
  [ReviewStatus.ReviseResubmit]: {
    labelTh: 'แก้ไขและส่งใหม่',
    labelEn: 'Revise & Resubmit',
    textClass: 'text-[#9A6319]',
    barColor: '#9A6319',
  },
  [ReviewStatus.Rejected]: {
    labelTh: 'ไม่อนุมัติ',
    labelEn: 'Rejected',
    textClass: 'text-[#9B3028]',
    barColor: '#9B3028',
  },
  [ReviewStatus.NotSubmitted]: {
    labelTh: 'ยังไม่ส่งตรวจ',
    labelEn: 'Not Submitted',
    textClass: 'text-[#6E6C62]',
    barColor: '#A6A497',
  },
};

export const PREP_STATUS_META: Record<
  PreparationStatus,
  { labelTh: string; labelEn: string; textClass: string }
> = {
  [PreparationStatus.NotStarted]: {
    labelTh: 'ยังไม่เริ่ม',
    labelEn: 'Not Started',
    textClass: 'text-[#6E6C62]',
  },
  [PreparationStatus.InProgress]: {
    labelTh: 'กำลังจัดทำ',
    labelEn: 'In Progress',
    textClass: 'text-[#3B586B]',
  },
  [PreparationStatus.Completed]: {
    labelTh: 'จัดทำเสร็จแล้ว',
    labelEn: 'Completed',
    textClass: 'text-[#2F5D44]',
  },
};

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { labelTh: string; textClass: string }
> = {
  [ProjectStatus.Planning]: { labelTh: 'วางแผน', textClass: 'text-[#3B586B]' },
  [ProjectStatus.Active]: { labelTh: 'กำลังดำเนินการ', textClass: 'text-[#2F5D44]' },
  [ProjectStatus.OnHold]: { labelTh: 'ชะลอโครงการ', textClass: 'text-[#9A6319]' },
  [ProjectStatus.Completed]: { labelTh: 'เสร็จสมบูรณ์', textClass: 'text-[#141413]' },
  [ProjectStatus.Archived]: { labelTh: 'เก็บถาวร', textClass: 'text-[#6E6C62]' },
};

export const PRIORITY_META: Record<Priority, { labelTh: string; textClass: string }> = {
  [Priority.Critical]: { labelTh: 'เร่งด่วนมาก', textClass: 'text-[#9B3028] font-medium' },
  [Priority.High]: { labelTh: 'สำคัญสูง', textClass: 'text-[#9A6319] font-medium' },
  [Priority.Medium]: { labelTh: 'ปานกลาง', textClass: 'text-[#57554E]' },
  [Priority.Low]: { labelTh: 'ทั่วไป', textClass: 'text-[#6E6C62]' },
};

export function formatFileSize(kb: number): string {
  if (kb >= 1024) {
    return `${(kb / 1024).toFixed(2)} MB`;
  }
  return `${kb} KB`;
}
