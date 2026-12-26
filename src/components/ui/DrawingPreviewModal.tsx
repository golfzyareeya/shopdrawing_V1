import { Download, FileText } from 'lucide-react';
import { CalendarDisplayMode, Drawing, DrawingRevision, Project, User } from '../../types/models';
import { calculateDueDate, formatDateDisplay } from '../../lib/dateUtils';
import { formatFileSize } from '../../lib/statusHelpers';
import { Modal, OneupLogo, ReviewStatusText } from './Primitives';

interface Props {
  open: boolean;
  onClose: () => void;
  drawing: Drawing | null;
  revision: DrawingRevision | null;
  project: Project | undefined;
  uploader: User | undefined;
  calendarMode: CalendarDisplayMode;
  onDownload: (fileName: string) => void;
}

export function DrawingPreviewModal({
  open,
  onClose,
  drawing,
  revision,
  project,
  uploader,
  calendarMode,
  onDownload,
}: Props) {
  if (!drawing || !revision || !project) return null;

  const isPdf = revision.fileType === 'PDF';
  const dueDateISO = calculateDueDate(project.constructionStartDate, drawing.leadTimeDays);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${drawing.drawingNo} — ${revision.revisionNo}`}
      subtitle={`${revision.fileName} · ${formatFileSize(revision.fileSizeKb)}`}
      size="xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 hairline-b">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#57554E]">
            <span>{project.code}</span>
            <span aria-hidden="true">·</span>
            <span>{drawing.discipline}</span>
            <span aria-hidden="true">·</span>
            <span>{drawing.zone}</span>
            <span aria-hidden="true">·</span>
            <ReviewStatusText status={drawing.reviewStatus} />
          </div>
          <button
            type="button"
            onClick={() => onDownload(revision.fileName)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#141413] text-white hover:bg-[#262623] rounded-sm transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            ดาวน์โหลด {revision.fileType}
          </button>
        </div>

        {isPdf ? (
          <div className="bg-[#EFECE5] p-4 md:p-6 rounded-sm">
            {/* Architectural Sheet Preview (Prototype Representation) */}
            <div className="bg-white aspect-[16/10] w-full hairline p-4 md:p-6 flex flex-col justify-between relative overflow-hidden">
              <div className="flex-1 relative hairline border-[#D5D1C7] p-4 flex items-center justify-center">
                {/* Clean geometric architectural elevation SVG */}
                <svg viewBox="0 0 800 380" className="w-full h-full text-[#141413]" fill="none" stroke="currentColor">
                  {/* Grid lines */}
                  {[100, 260, 420, 580, 700].map((x, idx) => (
                    <g key={x}>
                      <line x1={x} y1={24} x2={x} y2={340} stroke="#D5D1C7" strokeWidth="0.75" strokeDasharray="6 4" />
                      <circle cx={x} cy={18} r={10} stroke="#A6A497" strokeWidth="0.8" />
                      <text x={x} y={22} textAnchor="middle" fill="#6E6C62" stroke="none" fontSize="9" fontFamily="IBM Plex Mono">
                        {String.fromCharCode(65 + idx)}
                      </text>
                    </g>
                  ))}
                  {/* Structural datum levels */}
                  {[80, 160, 240, 320].map((y, idx) => (
                    <g key={y}>
                      <line x1={30} y1={y} x2={770} y2={y} stroke="#E1DDD4" strokeWidth="0.75" />
                      <text x={34} y={y - 5} fill="#6E6C62" stroke="none" fontSize="9" fontFamily="IBM Plex Mono">
                        {idx === 3 ? 'EL +0.000' : `EL +${(3 - idx) * 3.6}.00`}
                      </text>
                    </g>
                  ))}
                  {/* Elevation massing */}
                  <rect x={100} y={80} width={480} height={240} stroke="#141413" strokeWidth="1.8" />
                  <rect x={100} y={160} width={600} height={160} stroke="#141413" strokeWidth="1.4" />
                  <rect x={100} y={80} width={160} height={240} fill="#F7F6F2" stroke="#141413" strokeWidth="1.2" />
                  {/* Vertical facade fins */}
                  {Array.from({ length: 16 }).map((_, i) => (
                    <line
                      key={i}
                      x1={275 + i * 19}
                      y1={84}
                      x2={275 + i * 19}
                      y2={316}
                      stroke="#6E6C62"
                      strokeWidth="1"
                    />
                  ))}
                  {/* Cantilever glass bridge */}
                  <rect x={580} y={168} width={120} height={72} fill="#EFECE5" stroke="#141413" strokeWidth="1.2" />
                  <line x1={580} y1={168} x2={700} y2={240} stroke="#A6A497" strokeWidth="0.75" />
                  <line x1={700} y1={168} x2={580} y2={240} stroke="#A6A497" strokeWidth="0.75" />
                  {/* Dimension arrow */}
                  <line x1={100} y1={352} x2={700} y2={352} stroke="#57554E" strokeWidth="0.8" />
                  <text x={400} y={366} textAnchor="middle" fill="#141413" stroke="none" fontSize="10" fontFamily="IBM Plex Mono">
                    {drawing.drawingNo} · {drawing.zone} · SCALE 1:100
                  </text>
                </svg>
              </div>

              {/* Architectural Title Block */}
              <div className="mt-3 pt-3 hairline-t grid grid-cols-2 md:grid-cols-5 gap-3 text-[11px] items-center">
                <div className="flex items-center">
                  <OneupLogo className="h-6" />
                </div>
                <div>
                  <p className="text-[#6E6C62]">โครงการ</p>
                  <p className="font-medium text-[#141413] truncate">{project.name}</p>
                </div>
                <div>
                  <p className="text-[#6E6C62]">เลขที่แบบ / Revision</p>
                  <p className="font-mono font-medium text-[#141413] tabular-nums">
                    {drawing.drawingNo} · {revision.revisionNo}
                  </p>
                </div>
                <div>
                  <p className="text-[#6E6C62]">กำหนดส่ง (Due Date)</p>
                  <p className="font-mono text-[#141413] tabular-nums">
                    {formatDateDisplay(dueDateISO, calendarMode)}
                  </p>
                </div>
                <div className="hidden md:block">
                  <p className="text-[#6E6C62]">ผู้อัปโหลด</p>
                  <p className="text-[#141413] truncate">{uploader?.nameTh ?? '—'}</p>
                </div>
              </div>
            </div>
            <p className="text-[11px] text-[#6E6C62] mt-2.5 text-center">
              ตัวอย่างหน้าจอพรีวิวเอกสาร PDF สำหรับต้นแบบ Phase 1 — ระบบจริงจะเชื่อมไฟล์จาก Cloud Storage ใน Phase 6
            </p>
          </div>
        ) : (
          <div className="bg-[#EFECE5] py-16 px-6 text-center rounded-sm">
            <FileText className="w-10 h-10 text-[#6E6C62] mx-auto mb-3" strokeWidth={1.4} />
            <h3 className="text-sm font-semibold text-[#141413]">
              ไฟล์ {revision.fileType} ไม่สามารถพรีวิวผ่านเบราว์เซอร์ได้โดยตรง
            </h3>
            <p className="text-xs text-[#57554E] mt-1 max-w-md mx-auto">
              กรุณาดาวน์โหลดไฟล์ <span className="font-mono">{revision.fileName}</span> เพื่อเปิดดูด้วยโปรแกรม CAD หรือ Spreadsheet ที่เหมาะสม
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}
