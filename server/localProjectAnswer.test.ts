import { describe, expect, it } from 'vitest';
import { answerFromProjectContext } from './localProjectAnswer';

const SAMPLE_CONTEXT = `
วันที่อ้างอิงปัจจุบัน (Asia/Bangkok): 2026-12-27 (27 ธ.ค. 2569)
รูปแบบวันที่แสดงผล: พ.ศ. (Buddhist Era)

--- ข้อมูลโครงการ ---
รหัสโครงการ: OU-2569-01
ชื่อโครงการ: Sathorn Limestone Tower
เจ้าของโครงการ / ลูกค้า: ONEUP Development
สถานะโครงการ: กำลังดำเนินการ (Active)
วันเริ่มก่อสร้าง (Day 0): 2027-01-24 (24 ม.ค. 2570 / 24 Jan 2027)
ผู้จัดการโครงการ (PM): อารียา พงษ์พัฒน์ (Areeya Pongpat, areeya@oneup.co.th)

--- ทีมงานโครงการ (2 คน) ---
- อารียา พงษ์พัฒน์ (Areeya Pongpat) | บทบาท: Project Manager | แผนก: Management | อีเมล: areeya@oneup.co.th | สถานะบัญชี: เปิดใช้งาน
- ธนากร วัฒนะ (Thanakorn Wattana) | บทบาท: Engineer / Draftsman | แผนก: Structural | อีเมล: thanakorn@oneup.co.th | สถานะบัญชี: เปิดใช้งาน

--- สรุปตัวเลขภาพรวมของโครงการนี้ ---
แบบทั้งหมด: 2 รายการ
อนุมัติแล้ว (Approved): 1 รายการ (50%)
เกินกำหนดส่ง ณ วันนี้ (Overdue): 1 รายการ

--- รายการแบบ Shop Drawing ในโครงการ (2 รายการ) ---
1. เลขที่แบบ: OU1-ST-SD-014 (Rev.00)
   รายละเอียด: เสาเข็มเจาะและฐานราก
   หมวดงาน: ST (โครงสร้าง / Structural) | โซน: Zone A
   ความสำคัญ: สูง (High)
   Lead Time: Day -45 | กำหนดส่ง (Due Date): 2026-12-10 (10 ธ.ค. 2569 / 10 Dec 2026) | สถานะเวลา: เกินกำหนด 17 วัน
   สถานะการจัดทำ (Preparation): กำลังจัดทำ (In Progress)
   สถานะการตรวจอนุมัติ (Review): ยังไม่ส่ง (Not Submitted)
   ผู้จัดทำ: ธนากร วัฒนะ | ผู้ตรวจ: อารียา พงษ์พัฒน์

2. เลขที่แบบ: OU1-AR-SD-008 (Rev.01)
   รายละเอียด: ผนังม่านกระจกชั้น 1-3
   หมวดงาน: AR (สถาปัตยกรรม / Architectural) | โซน: Facade
   ความสำคัญ: สูง (High)
   Lead Time: Day -30 | กำหนดส่ง (Due Date): 2026-12-25 (25 ธ.ค. 2569 / 25 Dec 2026) | สถานะเวลา: ส่งช้า 2 วัน
   สถานะการจัดทำ (Preparation): จัดทำเสร็จ (Completed)
   สถานะการตรวจอนุมัติ (Review): แก้ไขและส่งใหม่ (Revise & Resubmit)
   ผู้จัดทำ: ธนากร วัฒนะ | ผู้ตรวจ: อารียา พงษ์พัฒน์
   บันทึกการตรวจ [Rev.01]: ระบุรายละเอียดรอยต่ออลูมิเนียมเพิ่ม
`;

describe('localProjectAnswer — Isolated Project Room Fallback', () => {
  it('summarizes project overview from context', () => {
    const ans = answerFromProjectContext({
      projectCode: 'OU-2569-01',
      projectName: 'Sathorn Limestone Tower',
      projectContext: SAMPLE_CONTEXT,
      question: 'สรุปภาพรวมสถานะแบบทั้งหมดในโครงการนี้',
    });
    expect(ans).toContain('OU-2569-01');
    expect(ans).toContain('แบบทั้งหมด: 2 รายการ');
    expect(ans).toContain('อนุมัติแล้ว (Approved): 1 รายการ');
  });

  it('lists overdue drawings with assignee and due date', () => {
    const ans = answerFromProjectContext({
      projectCode: 'OU-2569-01',
      projectName: 'Sathorn Limestone Tower',
      projectContext: SAMPLE_CONTEXT,
      question: 'มีแบบไหนที่เกินกำหนดส่งบ้าง และใครรับผิดชอบ',
    });
    expect(ans).toContain('OU1-ST-SD-014');
    expect(ans).toContain('เกินกำหนด 17 วัน');
    expect(ans).toContain('ธนากร วัฒนะ');
  });

  it('lists revise/rejected drawings with review comments', () => {
    const ans = answerFromProjectContext({
      projectCode: 'OU-2569-01',
      projectName: 'Sathorn Limestone Tower',
      projectContext: SAMPLE_CONTEXT,
      question: 'มีแบบไหนถูกสั่งแก้ไขหรือไม่อนุมัติ พร้อมเหตุผล',
    });
    expect(ans).toContain('OU1-AR-SD-008');
    expect(ans).toContain('ระบุรายละเอียดรอยต่ออลูมิเนียมเพิ่ม');
  });

  it('lists team members and PM', () => {
    const ans = answerFromProjectContext({
      projectCode: 'OU-2569-01',
      projectName: 'Sathorn Limestone Tower',
      projectContext: SAMPLE_CONTEXT,
      question: 'รายชื่อทีมงานและผู้จัดการโครงการนี้มีใครบ้าง',
    });
    expect(ans).toContain('อารียา พงษ์พัฒน์');
    expect(ans).toContain('ธนากร วัฒนะ');
  });

  it('declines out-of-scope questions strictly', () => {
    const ans = answerFromProjectContext({
      projectCode: 'OU-2569-01',
      projectName: 'Sathorn Limestone Tower',
      projectContext: SAMPLE_CONTEXT,
      question: 'วันนี้อากาศเป็นอย่างไร และงบประมาณโครงการกี่บาท',
    });
    expect(ans).toContain('ไม่พบข้อมูลนี้ในห้องข้อมูลโครงการ OU-2569-01');
  });
});
