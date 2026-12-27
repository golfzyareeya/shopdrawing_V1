import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Send, Trash2, Lock, Loader2, AlertCircle, MessageSquare } from 'lucide-react';
import {
  CalendarDisplayMode,
  ChatMessage,
  DisciplineItem,
  Drawing,
  NotificationItem,
  Project,
  User,
} from '../types/models';
import { buildProjectRoomContext } from '../lib/projectContext';
import { formatDateDisplay, formatDateTimeDisplay } from '../lib/dateUtils';
import { PageHeader } from '../components/ui/Primitives';

const STORAGE_KEY = 'oneup_project_chat_rooms_v1';

const STARTER_QUESTIONS = [
  'สรุปภาพรวมสถานะแบบทั้งหมดในโครงการนี้',
  'มีแบบไหนที่เกินกำหนดส่งบ้าง และใครรับผิดชอบ',
  'มีแบบไหนถูกสั่งแก้ไขหรือไม่อนุมัติ พร้อมเหตุผล',
  'รายชื่อทีมงานและผู้จัดการโครงการนี้มีใครบ้าง',
];

function renderInlineFormatted(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#141413]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="font-mono text-[12px] bg-[#EFECE5] px-1 py-0.5 rounded-sm">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedMessage({ text }: { text: string }) {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: Array<{ text: string; nested: boolean }> = [];

  const flushList = (keySuffix: number) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`ul-${keySuffix}`} className="list-disc pl-5 space-y-1 my-1.5">
        {listItems.map((item, i) => (
          <li key={i} className={`leading-relaxed ${item.nested ? 'ml-4 list-[circle]' : ''}`}>
            {renderInlineFormatted(item.text)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (/^---+$/.test(trimmed)) {
      flushList(idx);
      blocks.push(<hr key={`hr-${idx}`} className="my-2.5 border-0 border-t border-[#E1DDD4]" />);
      return;
    }
    const bulletMatch = rawLine.match(/^(\s*)[-*]\s+(.*)$/);
    if (bulletMatch) {
      listItems.push({ text: bulletMatch[2].trim(), nested: bulletMatch[1].length >= 2 });
      return;
    }
    flushList(idx);
    if (!trimmed) {
      return;
    }
    blocks.push(
      <p key={`p-${idx}`} className="leading-relaxed">
        {renderInlineFormatted(trimmed)}
      </p>
    );
  });
  flushList(lines.length);

  return <div className="space-y-1.5">{blocks}</div>;
}

function loadSavedMessages(): Record<string, ChatMessage[]> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, ChatMessage[]>) : {};
  } catch {
    return {};
  }
}

interface Props {
  projects: Project[];
  drawings: Drawing[];
  users: User[];
  notifications: NotificationItem[];
  disciplines: DisciplineItem[];
  calendarMode: CalendarDisplayMode;
  initialProjectId?: string;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export function ChatRoomsPage({
  projects,
  drawings,
  users,
  notifications,
  disciplines,
  calendarMode,
  initialProjectId,
  onToast,
}: Props) {
  const [activeProjectId, setActiveProjectId] = useState<string>(
    initialProjectId && projects.some((p) => p.id === initialProjectId)
      ? initialProjectId
      : projects[0]?.id ?? ''
  );
  const [messagesByProject, setMessagesByProject] = useState<Record<string, ChatMessage[]>>(() =>
    loadSavedMessages()
  );
  const [input, setInput] = useState('');
  const [loadingProjectId, setLoadingProjectId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(messagesByProject));
    } catch {
      // Ignore storage quota errors
    }
  }, [messagesByProject]);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];
  const activeMessages = activeProject ? messagesByProject[activeProject.id] ?? [] : [];
  const isSending = loadingProjectId === activeProject?.id;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeProjectId, activeMessages.length, isSending]);

  const roomStats = useMemo(() => {
    const map = new Map<
      string,
      { drawings: number; revisions: number; logs: number; team: number }
    >();
    projects.forEach((p) => {
      const pDrawings = drawings.filter((d) => d.projectId === p.id);
      const revisions = pDrawings.reduce((acc, d) => acc + d.revisions.length, 0);
      const logs = pDrawings.reduce((acc, d) => acc + d.reviewLogs.length, 0);
      map.set(p.id, {
        drawings: pDrawings.length,
        revisions,
        logs,
        team: p.teamIds.length,
      });
    });
    return map;
  }, [projects, drawings]);

  const activeStats = activeProject ? roomStats.get(activeProject.id) : undefined;

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || !activeProject || loadingProjectId) return;

    const targetProject = activeProject;
    const priorHistory = (messagesByProject[targetProject.id] ?? [])
      .filter((m) => !m.isError)
      .slice(-12)
      .map((m) => ({ role: m.role, text: m.text }));

    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      projectId: targetProject.id,
      role: 'user',
      text: question,
      createdAt: new Date().toISOString(),
    };

    setInput('');
    setMessagesByProject((prev) => ({
      ...prev,
      [targetProject.id]: [...(prev[targetProject.id] ?? []), userMsg],
    }));
    setLoadingProjectId(targetProject.id);

    try {
      const projectContext = buildProjectRoomContext({
        project: targetProject,
        drawings,
        users,
        notifications,
        disciplines,
        calendarMode,
      });

      const apiBase = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/$/, '') || '';
      const response = await fetch(`${apiBase}/api/project-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectCode: targetProject.code,
          projectName: targetProject.name,
          projectContext,
          question,
          history: priorHistory,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        answer?: string;
        error?: string;
      };

      if (!response.ok || !payload.answer) {
        const errMsg: ChatMessage = {
          id: `msg-e-${Date.now()}`,
          projectId: targetProject.id,
          role: 'assistant',
          text:
            payload.error ||
            'ไม่สามารถดึงคำตอบได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
          createdAt: new Date().toISOString(),
          isError: true,
        };
        setMessagesByProject((prev) => ({
          ...prev,
          [targetProject.id]: [...(prev[targetProject.id] ?? []), errMsg],
        }));
        return;
      }

      const botMsg: ChatMessage = {
        id: `msg-a-${Date.now()}`,
        projectId: targetProject.id,
        role: 'assistant',
        text: payload.answer,
        createdAt: new Date().toISOString(),
      };
      setMessagesByProject((prev) => ({
        ...prev,
        [targetProject.id]: [...(prev[targetProject.id] ?? []), botMsg],
      }));
    } catch {
      const errMsg: ChatMessage = {
        id: `msg-e-${Date.now()}`,
        projectId: targetProject.id,
        role: 'assistant',
        text: 'เกิดปัญหาการเชื่อมต่อกับเซิร์ฟเวอร์ กรุณาลองส่งคำถามใหม่อีกครั้ง',
        createdAt: new Date().toISOString(),
        isError: true,
      };
      setMessagesByProject((prev) => ({
        ...prev,
        [targetProject.id]: [...(prev[targetProject.id] ?? []), errMsg],
      }));
    } finally {
      setLoadingProjectId((curr) => (curr === targetProject.id ? null : curr));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleClearRoom = () => {
    if (!activeProject) return;
    setMessagesByProject((prev) => ({
      ...prev,
      [activeProject.id]: [],
    }));
    onToast(`ล้างประวัติแชทห้อง ${activeProject.code} แล้ว`);
  };

  if (!activeProject) {
    return (
      <div className="py-16 text-center text-sm text-[#6E6C62]">
        ยังไม่มีโครงการในระบบ กรุณาสร้างโครงการก่อนเปิดใช้งานห้องแชทข้อมูล
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Isolated Project Data Rooms"
        title="ห้องแชทถาม–ตอบข้อมูลโครงการ"
        description="แยกห้องข้อมูลอิสระตามแต่ละโครงการ ตอบเฉพาะข้อเท็จจริงที่มีอยู่ในโครงการนั้นเท่านั้น ไม่ดึงข้อมูลภายนอกหรือข้ามโครงการ"
      />

      {/* Mobile & Tablet Horizontal Room Switcher */}
      <div className="lg:hidden flex items-center gap-2 overflow-x-auto pb-1">
        {projects.map((p) => {
          const isActive = p.id === activeProject.id;
          const st = roomStats.get(p.id);
          const count = (messagesByProject[p.id] ?? []).length;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setActiveProjectId(p.id)}
              className={`px-3.5 py-2.5 text-left rounded-sm hairline shrink-0 transition-colors min-w-[190px] ${
                isActive
                  ? 'bg-[#141413] text-white border-[#141413]'
                  : 'bg-white text-[#141413] hover:bg-[#EFECE5]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                <span className={isActive ? 'text-[#E1DDD4]' : 'text-[#6E6C62]'}>{p.code}</span>
                {count > 0 && (
                  <span className={isActive ? 'text-[#E1DDD4]' : 'text-[#6E6C62]'}>{count}</span>
                )}
              </div>
              <p className="text-xs font-medium mt-0.5 truncate">{p.name}</p>
              <p className={`text-[10px] mt-0.5 tabular-nums ${isActive ? 'text-[#E1DDD4]' : 'text-[#6E6C62]'}`}>
                {st?.drawings ?? 0} แบบ · {st?.revisions ?? 0} Rev
              </p>
            </button>
          );
        })}
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Desktop Project Rooms List */}
        <aside className="hidden lg:flex lg:col-span-4 xl:col-span-3 flex-col bg-white hairline rounded-sm overflow-hidden">
          <div className="px-4 py-3.5 bg-[#F7F6F2] hairline-b flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#141413]">ห้องข้อมูลโครงการ</h2>
            <span className="font-mono text-[11px] text-[#6E6C62] tabular-nums">{projects.length} ห้อง</span>
          </div>
          <div className="divide-y divide-[#E1DDD4] flex-1 overflow-y-auto">
            {projects.map((p) => {
              const isActive = p.id === activeProject.id;
              const st = roomStats.get(p.id);
              const msgCount = (messagesByProject[p.id] ?? []).length;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveProjectId(p.id)}
                  className={`w-full text-left px-4 py-4 transition-colors ${
                    isActive ? 'bg-[#EFECE5]' : 'bg-white hover:bg-[#F7F6F2]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-semibold text-[#141413] tabular-nums">{p.code}</span>
                    {msgCount > 0 && (
                      <span className="font-mono text-[#6E6C62] tabular-nums">{msgCount} ข้อความ</span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-[#141413] mt-1 leading-snug">{p.name}</p>
                  <p className="text-[11px] text-[#6E6C62] mt-1.5 tabular-nums">
                    {st?.drawings ?? 0} แบบ · {st?.revisions ?? 0} Rev · {st?.team ?? 0} คน
                  </p>
                </button>
              );
            })}
          </div>
          <div className="px-4 py-3 bg-[#F7F6F2] hairline-t text-[11px] text-[#6E6C62] leading-relaxed">
            แต่ละห้องแยกประวัติการสนทนาและชุดข้อมูลออกจากกันโดยสมบูรณ์
          </div>
        </aside>

        {/* Active Project Chat Panel */}
        <section className="lg:col-span-8 xl:col-span-9 bg-white hairline rounded-sm flex flex-col min-h-[560px] lg:h-[calc(100vh-250px)] lg:min-h-[580px] lg:max-h-[760px] overflow-hidden">
          {/* Room Header */}
          <div className="px-4 sm:px-6 py-4 hairline-b shrink-0 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6E6C62]">
                <span className="font-mono font-semibold text-[#141413] tabular-nums">{activeProject.code}</span>
                <span>·</span>
                <span>Day 0: {formatDateDisplay(activeProject.constructionStartDate, calendarMode)}</span>
              </div>
              <h2 className="text-base font-semibold text-[#141413] mt-0.5 truncate">{activeProject.name}</h2>
              <p className="text-[11px] text-[#6E6C62] mt-1 tabular-nums flex items-center gap-1.5 flex-wrap">
                <Lock className="w-3 h-3 shrink-0" />
                <span>
                  ตอบเฉพาะข้อมูลห้องนี้เท่านั้น ({activeStats?.drawings ?? 0} แบบ · {activeStats?.revisions ?? 0} Revision · {activeStats?.logs ?? 0} บันทึกอนุมัติ · {activeStats?.team ?? 0} สมาชิก)
                </span>
              </p>
            </div>
            {activeMessages.length > 0 && (
              <button
                type="button"
                onClick={handleClearRoom}
                aria-label="ล้างประวัติแชทห้องนี้"
                className="h-9 px-3 inline-flex items-center gap-1.5 text-xs text-[#57554E] hover:text-[#9B3028] hover:bg-[#F7F6F2] rounded-sm shrink-0 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">ล้างแชทห้องนี้</span>
              </button>
            )}
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5 bg-[#FAF9F6]">
            {activeMessages.length === 0 ? (
              <div className="h-full flex flex-col justify-center max-w-xl mx-auto text-center py-8">
                <MessageSquare className="w-7 h-7 text-[#A6A497] mx-auto mb-3" strokeWidth={1.5} />
                <h3 className="text-sm font-semibold text-[#141413]">
                  ห้องข้อมูล {activeProject.code} พร้อมตอบคำถาม
                </h3>
                <p className="text-xs text-[#6E6C62] mt-1.5 leading-relaxed">
                  สอบถามได้ทุกเรื่องที่อยู่ในทะเบียนแบบ กำหนดส่ง Revision คอมเมนต์ตรวจอนุมัติ หรือทีมงานของ{' '}
                  <strong className="text-[#141413] font-medium">{activeProject.name}</strong> หากถามเรื่องนอกเหนือจากข้อมูลในห้องนี้ ระบบจะปฏิเสธการตอบทันที
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-6 text-left">
                  {STARTER_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendQuestion(q)}
                      disabled={isSending}
                      className="px-3.5 py-2.5 text-xs text-[#141413] bg-white hairline rounded-sm hover:border-[#141413] transition-colors leading-snug"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] sm:max-w-[78%] rounded-sm px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                      msg.role === 'user'
                        ? 'bg-[#141413] text-white'
                        : msg.isError
                        ? 'bg-white hairline border-[#9B3028] text-[#9B3028]'
                        : 'bg-white hairline text-[#141413]'
                    }`}
                  >
                    {msg.isError && (
                      <div className="flex items-center gap-1.5 text-xs font-medium mb-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>เกิดข้อผิดพลาด</span>
                      </div>
                    )}
                    {msg.role === 'assistant' && !msg.isError ? (
                      <FormattedMessage text={msg.text} />
                    ) : (
                      msg.text
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-[#6E6C62] mt-1 px-0.5 tabular-nums">
                    {msg.role === 'user' ? 'คุณ' : `ห้อง ${activeProject.code}`} ·{' '}
                    {formatDateTimeDisplay(msg.createdAt, calendarMode)}
                  </span>
                </div>
              ))
            )}

            {isSending && (
              <div className="flex items-start">
                <div className="bg-white hairline rounded-sm px-4 py-3 text-xs text-[#57554E] inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  กำลังค้นหาคำตอบจากข้อมูลโครงการ {activeProject.code}...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Composer */}
          <form onSubmit={handleSubmit} className="p-3 sm:p-4 bg-white hairline-t shrink-0">
            <div className="flex items-end gap-2">
              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendQuestion(input);
                  }
                }}
                placeholder={`ถามเฉพาะข้อมูลในโครงการ ${activeProject.code}...`}
                className="flex-1 min-h-[44px] max-h-32 px-3.5 py-2.5 text-sm bg-[#F7F6F2] hairline rounded-sm text-[#141413] focus:bg-white focus:border-[#141413] resize-none transition-colors"
                disabled={isSending}
              />
              <button
                type="submit"
                disabled={isSending || !input.trim()}
                aria-label="ส่งคำถาม"
                className="h-[44px] px-4 inline-flex items-center justify-center gap-1.5 bg-[#141413] hover:bg-[#262623] disabled:opacity-40 text-white text-xs font-medium rounded-sm shrink-0 transition-colors"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">ส่ง</span>
              </button>
            </div>
            <p className="text-[10px] text-[#6E6C62] mt-2">
              กด Enter เพื่อส่ง · Shift + Enter ขึ้นบรรทัดใหม่ · ห้องนี้เห็นข้อมูลเฉพาะโครงการ {activeProject.code} เท่านั้น
            </p>
          </form>
        </section>
      </div>
    </div>
  );
}
