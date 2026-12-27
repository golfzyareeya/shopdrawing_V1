import { SystemSettings } from '../types/models';
import { formatDateDisplay, getTodayBangkokISO } from '../lib/dateUtils';
import { OneupLogo, PageHeader } from '../components/ui/Primitives';

interface Props {
  settings: SystemSettings;
  onUpdateSettings: (next: SystemSettings) => void;
  onToast: (msg: string) => void;
}

const BRAND_SWATCHES = [
  { name: 'Charcoal Black', hex: '#141413', role: 'ตัวอักษรหลัก / ปุ่มคำสั่ง / โลโก้' },
  { name: 'Warm Grey', hex: '#57554E', role: 'ตัวอักษรรอง / ข้อมูลกำกับ' },
  { name: 'Muted Olive Grey', hex: '#6E6C62', role: 'Metadata / ป้ายกำกับที่อ่านชัดเจน' },
  { name: 'Greige (Logo)', hex: '#A6A497', role: 'สีลูกศรและคำรองจากโลโก้ ONEUP' },
  { name: 'Warm Border', hex: '#E1DDD4', role: 'เส้น Hairline แบ่งสัดส่วน' },
  { name: 'Off White', hex: '#F7F6F2', role: 'พื้นหลังหลักของระบบ' },
];

export function SettingsPage({ settings, onUpdateSettings, onToast }: Props) {
  const todayISO = getTodayBangkokISO();

  const updateLeadTime = (code: string, days: number) => {
    const next = {
      ...settings,
      disciplines: settings.disciplines.map((d) =>
        d.code === code ? { ...d, defaultLeadTimeDays: Math.max(0, days) } : d
      ),
    };
    onUpdateSettings(next);
  };

  const toggleSetting = (key: keyof Pick<SystemSettings, 'notifyBefore7d' | 'notifyBefore3d' | 'notifyOnDue' | 'notifyOnOverdue' | 'notifyOnReviewAction'>) => {
    onUpdateSettings({ ...settings, [key]: !settings[key] });
    onToast('บันทึกการตั้งค่าการแจ้งเตือนแล้ว');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System Settings & Brand Standards"
        title="ตั้งค่าระบบ"
        description="กำหนดรูปแบบการแสดงวันที่ เวลาประเทศไทย (Asia/Bangkok) ค่า Lead Time มาตรฐาน และการแจ้งเตือน"
      />

      {/* Date & Timezone Configuration */}
      <section className="bg-white hairline rounded-sm p-5 md:p-6 space-y-4">
        <div className="pb-3 hairline-b">
          <h2 className="text-sm font-semibold text-[#141413]">มาตรฐานวันที่และเขตเวลา</h2>
          <p className="text-xs text-[#6E6C62] mt-0.5">จัดเก็บข้อมูลจริงแบบ ISO 8601 และแปลงการแสดงผลตามต้องการ</p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#141413]">รูปแบบปีปฏิทินที่แสดงผลทั้งระบบ</p>
            <p className="text-xs text-[#6E6C62] mt-0.5 font-mono tabular-nums">
              ตัวอย่างวันนี้ ({todayISO}): {formatDateDisplay(todayISO, settings.calendarMode)} · {settings.timezone}
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#EFECE5] rounded-sm w-fit">
            <button
              type="button"
              onClick={() => {
                onUpdateSettings({ ...settings, calendarMode: 'BE' });
                onToast('เปลี่ยนการแสดงผลเป็น พ.ศ. (Buddhist Era)');
              }}
              className={`px-3.5 py-2 text-xs font-medium rounded-sm whitespace-nowrap ${
                settings.calendarMode === 'BE' ? 'bg-white text-[#141413]' : 'text-[#57554E]'
              }`}
            >
              พ.ศ. (Thai BE)
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdateSettings({ ...settings, calendarMode: 'CE' });
                onToast('เปลี่ยนการแสดงผลเป็น ค.ศ. (Gregorian)');
              }}
              className={`px-3.5 py-2 text-xs font-medium rounded-sm whitespace-nowrap ${
                settings.calendarMode === 'CE' ? 'bg-white text-[#141413]' : 'text-[#57554E]'
              }`}
            >
              ค.ศ. (Gregorian)
            </button>
          </div>
        </div>
      </section>

      {/* Notification Preferences */}
      <section className="bg-white hairline rounded-sm p-5 md:p-6">
        <div className="pb-3 mb-2 hairline-b">
          <h2 className="text-sm font-semibold text-[#141413]">กติกาการแจ้งเตือนกำหนดส่งและผลตรวจ</h2>
          <p className="text-xs text-[#6E6C62] mt-0.5">
            ระบบจะใช้ scheduled backend job ใน Phase 7 พร้อม deduplication key กันส่งซ้ำ
          </p>
        </div>

        <div className="divide-y divide-[#E1DDD4]">
          {[
            { key: 'notifyBefore7d' as const, label: 'แจ้งเตือนล่วงหน้า 7 วันก่อน Due Date' },
            { key: 'notifyBefore3d' as const, label: 'แจ้งเตือนล่วงหน้า 3 วันก่อน Due Date' },
            { key: 'notifyOnDue' as const, label: 'แจ้งเตือนเมื่อถึงวันครบกำหนด (On Due Date)' },
            { key: 'notifyOnOverdue' as const, label: 'แจ้งเตือนเมื่อแบบเกินกำหนดส่ง (Overdue)' },
            { key: 'notifyOnReviewAction' as const, label: 'แจ้งเตือนเมื่อมีการส่งตรวจ สั่งแก้ไข หรืออนุมัติ' },
          ].map((item) => (
            <label key={item.key} className="py-3.5 flex items-center justify-between gap-4 cursor-pointer">
              <span className="text-sm text-[#141413]">{item.label}</span>
              <input
                type="checkbox"
                checked={settings[item.key]}
                onChange={() => toggleSetting(item.key)}
                className="w-4 h-4 accent-[#141413] shrink-0"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Discipline Default Lead Time Table */}
      <section className="bg-white hairline rounded-sm p-5 md:p-6">
        <div className="pb-3 mb-4 hairline-b">
          <h2 className="text-sm font-semibold text-[#141413]">ค่าเริ่มต้น Reference Lead Time แยกตามหมวดงาน</h2>
          <p className="text-xs text-[#6E6C62] mt-0.5">ใช้เป็นค่าเริ่มต้นอัตโนมัติเมื่อเพิ่มรายการแบบใหม่</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {settings.disciplines.map((d) => (
            <div key={d.code} className="flex items-center justify-between gap-3 py-2.5 px-3.5 bg-[#F7F6F2] hairline rounded-sm">
              <div className="min-w-0">
                <p className="text-xs font-mono font-semibold text-[#141413]">{d.code}</p>
                <p className="text-xs text-[#57554E] truncate">{d.nameTh}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[11px] text-[#6E6C62]">Day -</span>
                <input
                  type="number"
                  min={0}
                  value={d.defaultLeadTimeDays}
                  onChange={(e) => updateLeadTime(d.code, Number(e.target.value))}
                  className="w-16 h-8 px-2 text-xs font-mono text-right bg-white hairline rounded-sm tabular-nums"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Official Brand Identity Reference */}
      <section className="bg-white hairline rounded-sm p-5 md:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 hairline-b">
          <div>
            <h2 className="text-sm font-semibold text-[#141413]">อัตลักษณ์แบรนด์ ONEUP (ตามไฟล์แนบ)</h2>
            <p className="text-xs text-[#6E6C62] mt-0.5">โลโก้และโทนสีหลักที่ใช้ควบคุมงานออกแบบทั้งระบบ</p>
          </div>
          <OneupLogo className="h-12" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {BRAND_SWATCHES.map((sw) => (
            <div key={sw.hex} className="space-y-2">
              <div className="h-14 w-full rounded-sm hairline" style={{ backgroundColor: sw.hex }} />
              <div>
                <p className="text-xs font-semibold text-[#141413]">{sw.name}</p>
                <p className="text-[11px] font-mono text-[#6E6C62]">{sw.hex}</p>
                <p className="text-[11px] text-[#57554E] mt-0.5 leading-snug">{sw.role}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
