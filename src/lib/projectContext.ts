import {
  CalendarDisplayMode,
  DisciplineItem,
  Drawing,
  NotificationItem,
  Project,
  User,
} from '../types/models';
import {
  evaluateDrawingDeadline,
  formatDateDisplay,
  formatDateTimeDisplay,
  getTodayBangkokISO,
} from './dateUtils';
import { formatFileSize, PREP_STATUS_META, PRIORITY_META, PROJECT_STATUS_META, REVIEW_STATUS_META } from './statusHelpers';

/**
 * Serialize STRICTLY ONE project's complete data snapshot for its isolated chat room.
 * No records from any other project are included here.
 */
export function buildProjectRoomContext(params: {
  project: Project;
  drawings: Drawing[];
  users: User[];
  notifications: NotificationItem[];
  disciplines: DisciplineItem[];
  calendarMode: CalendarDisplayMode;
}): string {
  const { project, drawings, users, notifications, disciplines, calendarMode } = params;
  const todayISO = getTodayBangkokISO();
  const userMap = new Map(users.map((u) => [u.id, u]));
  const discMap = new Map(disciplines.map((d) => [d.code, d]));

  const roomDrawings = drawings.filter((d) => d.projectId === project.id);
  const roomNotifs = notifications.filter((n) => n.projectId === project.id);
  const teamMembers = project.teamIds
    .map((id) => userMap.get(id))
    .filter((u): u is User => Boolean(u));
  const pm = userMap.get(project.pmId);

  const lines: string[] = [];

  lines.push(`วันที่อ้างอิงปัจจุบัน (Asia/Bangkok): ${todayISO} (${formatDateDisplay(todayISO, calendarMode)})`);
  lines.push(`รูปแบบวันที่แสดงผล: ${calendarMode === 'BE' ? 'พ.ศ. (Buddhist Era)' : 'ค.ศ. (Gregorian)'}`);
  lines.push('');

  lines.push('--- ข้อมูลโครงการ ---');
  lines.push(`รหัสโครงการ: ${project.code}`);
  lines.push(`ชื่อโครงการ: ${project.name}`);
  lines.push(`เจ้าของโครงการ / ลูกค้า: ${project.client}`);
  lines.push(`ที่ตั้ง: ${project.location}`);
  lines.push(`สถานะโครงการ: ${PROJECT_STATUS_META[project.status].labelTh} (${project.status})`);
  lines.push(`พื้นที่โครงการ: ${project.areaSqm > 0 ? `${project.areaSqm.toLocaleString()} ตร.ม.` : 'ไม่ได้ระบุ'}`);
  lines.push(
    `วันเริ่มก่อสร้าง (Day 0): ${project.constructionStartDate} (${formatDateDisplay(project.constructionStartDate, 'BE')} / ${formatDateDisplay(project.constructionStartDate, 'CE')})`
  );
  lines.push(`ผู้จัดการโครงการ (PM): ${pm ? `${pm.nameTh} (${pm.name}, ${pm.email})` : 'ไม่ได้ระบุ'}`);
  lines.push(`รายละเอียดโครงการ: ${project.description || 'ไม่ได้ระบุ'}`);
  lines.push(`อัปเดตล่าสุด: ${formatDateTimeDisplay(project.updatedAt, calendarMode)}`);
  lines.push('');

  lines.push(`--- ทีมงานโครงการ (${teamMembers.length} คน) ---`);
  if (teamMembers.length === 0) {
    lines.push('ยังไม่มีข้อมูลทีมงาน');
  } else {
    teamMembers.forEach((m) => {
      lines.push(
        `- ${m.nameTh} (${m.name}) | บทบาท: ${m.role} | แผนก: ${m.department} | อีเมล: ${m.email} | สถานะบัญชี: ${m.active ? 'เปิดใช้งาน' : 'ระงับชั่วคราว'}`
      );
    });
  }
  lines.push('');

  // Quick computed summary for accuracy
  const approvedCount = roomDrawings.filter((d) => d.reviewStatus === 'Approved').length;
  const overdueCount = roomDrawings.filter(
    (d) => evaluateDrawingDeadline(d, project.constructionStartDate, todayISO).isOverdueNow
  ).length;
  const inReviewCount = roomDrawings.filter(
    (d) => d.reviewStatus === 'Submitted' || d.reviewStatus === 'Under Review'
  ).length;
  const reviseCount = roomDrawings.filter((d) => d.reviewStatus === 'Revise & Resubmit').length;
  const rejectedCount = roomDrawings.filter((d) => d.reviewStatus === 'Rejected').length;
  const notSubmittedCount = roomDrawings.filter((d) => d.reviewStatus === 'Not Submitted').length;
  const pct = roomDrawings.length ? Math.round((approvedCount / roomDrawings.length) * 100) : 0;

  lines.push('--- สรุปตัวเลขภาพรวมของโครงการนี้ ---');
  lines.push(`แบบทั้งหมด: ${roomDrawings.length} รายการ`);
  lines.push(`อนุมัติแล้ว (Approved): ${approvedCount} รายการ (${pct}%)`);
  lines.push(`รอตรวจ/กำลังตรวจ (Submitted / Under Review): ${inReviewCount} รายการ`);
  lines.push(`แก้ไขและส่งใหม่ (Revise & Resubmit): ${reviseCount} รายการ`);
  lines.push(`ไม่อนุมัติ (Rejected): ${rejectedCount} รายการ`);
  lines.push(`ยังไม่ส่งตรวจ (Not Submitted): ${notSubmittedCount} รายการ`);
  lines.push(`เกินกำหนดส่ง ณ วันนี้ (Overdue): ${overdueCount} รายการ`);
  lines.push('');

  lines.push(`--- รายการแบบ Shop Drawing ในโครงการ (${roomDrawings.length} รายการ) ---`);
  if (roomDrawings.length === 0) {
    lines.push('ยังไม่มีรายการแบบในโครงการนี้');
  } else {
    roomDrawings.forEach((d, idx) => {
      const dl = evaluateDrawingDeadline(d, project.constructionStartDate, todayISO);
      const assignee = userMap.get(d.assignedUserId);
      const reviewer = userMap.get(d.reviewerId);
      const disc = discMap.get(d.discipline);
      lines.push(`${idx + 1}. เลขที่แบบ: ${d.drawingNo} (${d.currentRevision})`);
      lines.push(`   รายละเอียด: ${d.description}`);
      lines.push(`   หมวดงาน: ${d.discipline}${disc ? ` (${disc.nameTh} / ${disc.nameEn})` : ''} | โซน: ${d.zone}`);
      lines.push(`   ความสำคัญ: ${PRIORITY_META[d.priority].labelTh} (${d.priority})`);
      lines.push(
        `   Lead Time: Day -${d.leadTimeDays} | กำหนดส่ง (Due Date): ${dl.dueDateISO} (${formatDateDisplay(dl.dueDateISO, 'BE')} / ${formatDateDisplay(dl.dueDateISO, 'CE')}) | สถานะเวลา: ${dl.label}`
      );
      lines.push(
        `   สถานะการจัดทำ (Preparation): ${PREP_STATUS_META[d.preparationStatus].labelTh} (${d.preparationStatus})`
      );
      lines.push(
        `   สถานะการตรวจอนุมัติ (Review): ${REVIEW_STATUS_META[d.reviewStatus].labelTh} (${d.reviewStatus})`
      );
      lines.push(
        `   ผู้จัดทำ: ${assignee?.nameTh ?? 'ไม่ได้ระบุ'} | ผู้ตรวจ: ${reviewer?.nameTh ?? 'ไม่ได้ระบุ'}`
      );
      if (d.latestSubmittedAt) {
        lines.push(
          `   วันที่ส่งเอกสารล่าสุด: ${d.latestSubmittedAt} (${formatDateDisplay(d.latestSubmittedAt, 'BE')})`
        );
      } else {
        lines.push('   วันที่ส่งเอกสารล่าสุด: ยังไม่เคยส่ง');
      }

      if (d.revisions.length > 0) {
        lines.push(`   ประวัติไฟล์และ Revision (${d.revisions.length} รายการ):`);
        d.revisions.forEach((rev) => {
          const uploader = userMap.get(rev.uploadedById);
          lines.push(
            `     * ${rev.revisionNo} | ไฟล์: ${rev.fileName} (${rev.fileType}, ${formatFileSize(rev.fileSizeKb)}) | ส่งวันที่: ${rev.submittedAt} (${formatDateDisplay(rev.submittedAt, 'BE')}) | อัปโหลดโดย: ${uploader?.nameTh ?? '—'} | หมายเหตุ: ${rev.note}`
          );
        });
      }

      if (d.reviewLogs.length > 0) {
        lines.push(`   ประวัติการตรวจอนุมัติและคอมเมนต์ (${d.reviewLogs.length} รายการ):`);
        d.reviewLogs.forEach((log) => {
          const revUser = userMap.get(log.reviewerId);
          lines.push(
            `     * ${log.revisionNo} | ผลตรวจ: ${REVIEW_STATUS_META[log.result].labelTh} (${log.result}) | ผู้ตรวจ: ${revUser?.nameTh ?? '—'} | เวลา: ${formatDateTimeDisplay(log.actionAt, calendarMode)} | ความเห็น: ${log.comment}`
          );
        });
      }
      lines.push('');
    });
  }

  lines.push(`--- การแจ้งเตือนเฉพาะโครงการนี้ (${roomNotifs.length} รายการ) ---`);
  if (roomNotifs.length === 0) {
    lines.push('ไม่มีการแจ้งเตือนในโครงการนี้');
  } else {
    roomNotifs.forEach((n) => {
      lines.push(
        `- [${n.read ? 'อ่านแล้ว' : 'ยังไม่อ่าน'}] ${n.title}: ${n.message} (${formatDateTimeDisplay(n.createdAt, calendarMode)})`
      );
    });
  }

  return lines.join('\n');
}
