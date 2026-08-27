import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  LayoutDashboard, CheckSquare, FileText, FolderKanban, Calendar as CalendarIcon,
  Sparkles, Search, Plus, X, Trash2, Pencil, Star, Pin, Clock, Flag,
  ChevronLeft, ChevronRight, Check, Menu, Send, Loader2, ArrowRight,
  CircleDot, Archive
} from "lucide-react";

/* ============================== DESIGN TOKENS ==============================
   Palette   : near-black charcoal ground, brass/gold accent (not terracotta,
               not acid-green), desaturated sage/rust for state colors.
   Type      : "Fraunces" (display, used sparingly) + "Inter" (body/UI) +
               "IBM Plex Mono" (numerals, timestamps, counts).
   Signature : the "Focus Thread" — a thin brass line that runs down the
               sidebar and pulses at the current hour-of-day position; the
               same thread motif reappears as progress indicators app-wide.
============================================================================ */

const T = {
  bg: "#0A0A0A",
  bgSurface: "#131315",
  bgElevated: "#19191C",
  bgHover: "#1F1F22",
  border: "#242426",
  borderSoft: "#1A1A1C",
  borderGold: "#5C4F35",
  text: "#F4F1EA",
  textSoft: "#ACA9A1",
  textMute: "#68655E",
  accent: "#D6B685",
  accentDim: "#B99968",
  accentSoft: "#8F7752",
  accentGlow: "rgba(214,182,133,0.12)",
  accentGlowStrong: "rgba(214,182,133,0.22)",
  sage: "#8AA085",
  rust: "#AD6656",
  slate: "#7C8A9C",
};

const FONT_IMPORT = `@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap');`;

const GLOBAL_CSS = `
  ${FONT_IMPORT}
  * { box-sizing: border-box; }
  .fj-root { font-family: 'Inter', sans-serif; background: ${T.bg}; color: ${T.text}; min-height: 100vh; position: relative; }
  .fj-display { font-family: 'Fraunces', serif; }
  .fj-mono { font-family: 'IBM Plex Mono', monospace; }
  .fj-scroll::-webkit-scrollbar { width: 6px; height: 6px; }
  .fj-scroll::-webkit-scrollbar-thumb { background: ${T.border}; border-radius: 4px; }
  .fj-scroll::-webkit-scrollbar-track { background: transparent; }
  .fj-btn { transition: all .15s ease; cursor: pointer; }
  .fj-btn:active { transform: scale(0.97); }
  .fj-card { transition: border-color .22s ease, background .22s ease, transform .22s ease, box-shadow .22s ease; }
  .fj-card:hover { transform: translateY(-2px); border-color: ${T.borderGold} !important; box-shadow: 0 10px 28px rgba(0,0,0,0.35); }
  .fj-glass { background: linear-gradient(155deg, rgba(255,255,255,0.035), rgba(255,255,255,0.005)); backdrop-filter: blur(6px); }
  .fj-nav-item { transition: background .2s ease, color .2s ease, padding-left .2s ease; position: relative; }
  .fj-nav-item:hover { background: ${T.bgHover}; }
  .fj-nav-item.active::before { content: ''; position: absolute; left: -14px; top: 50%; transform: translateY(-50%); width: 3px; height: 14px; border-radius: 3px; background: ${T.accent}; }
  .fj-quiet-btn { transition: border-color .2s ease, color .2s ease, background .2s ease; }
  .fj-quiet-btn:hover { border-color: ${T.borderGold} !important; color: ${T.accent} !important; }
  .fj-fade-in { animation: fjFadeIn .35s ease both; }
  @keyframes fjFadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes fjPulse { 0%,100% { opacity: .55; } 50% { opacity: 1; } }
  .fj-pulse { animation: fjPulse 2.4s ease-in-out infinite; }
  @keyframes fjSpin { to { transform: rotate(360deg); } }
  .fj-spin { animation: fjSpin 0.9s linear infinite; }
  input, textarea, select { font-family: inherit; outline: none; }
  ::placeholder { color: ${T.textMute}; }
  .fj-checkbox { appearance: none; width: 18px; height: 18px; border-radius: 5px; border: 1.5px solid ${T.border}; cursor: pointer; flex-shrink: 0; position: relative; transition: all .15s ease; background: transparent; }
  .fj-checkbox:checked { background: ${T.accent}; border-color: ${T.accent}; }
  .fj-checkbox:checked::after { content: ''; position: absolute; left: 5px; top: 1px; width: 4px; height: 9px; border: solid ${T.bg}; border-width: 0 2px 2px 0; transform: rotate(45deg); }
  @media (prefers-reduced-motion: reduce) { .fj-fade-in, .fj-pulse, .fj-spin { animation: none !important; } }
`;

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const todayISO = () => new Date().toISOString().slice(0, 10);
const fmtDate = (iso) => {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};
const fmtDateLong = (iso) => {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
};
const daysUntil = (iso) => {
  if (!iso) return null;
  const a = new Date(todayISO() + "T00:00:00");
  const b = new Date(iso + "T00:00:00");
  return Math.round((b - a) / 86400000);
};

const PRIORITY_META = {
  high: { label: "High", color: T.rust },
  medium: { label: "Medium", color: T.accent },
  low: { label: "Low", color: T.slate },
};

function timeOfDayLine(openCount) {
  const h = new Date().getHours();
  if (h < 5) return "Quiet hours. Rest well.";
  if (h < 8) return openCount > 0 ? "Early start. First things first." : "Early start. Clear runway ahead.";
  if (h < 12) return openCount > 0 ? "Clear day. Build something meaningful." : "Clear day. A rare open morning.";
  if (h < 17) return openCount > 0 ? "Steady pace. Keep the momentum." : "Steady pace. Afternoon is yours.";
  if (h < 21) return openCount > 0 ? "Evening focus. Finish with intent." : "Evening calm. Wind down well.";
  return "Late hours. Rest is productive too.";
}

/* ============================== FJ AI SHARED HELPER ============================== */

async function fjAiAsk({ tasks, notes, projects, events }, messages) {
  const snapshot = {
    today: todayISO(),
    tasks: tasks.map(t => ({ title: t.title, status: t.status, priority: t.priority, dueDate: t.dueDate, category: t.category, projectId: t.projectId })),
    notes: notes.map(n => ({ title: n.title, content: (n.content || "").slice(0, 300), category: n.category, pinned: n.pinned, updatedAt: n.updatedAt })),
    projects: projects.map(p => ({ name: p.name, status: p.status, progress: p.progress, deadline: p.deadline })),
    events: events.map(e => ({ title: e.title, date: e.date, type: e.type })),
  };
  const systemPrompt = `You are FJ AI, a private personal assistant embedded inside Furqan's own productivity app. You answer ONLY using the JSON data provided below about his tasks, notes, projects and calendar events — never invent details. Be concise, warm, and direct, like a sharp chief-of-staff. Use short paragraphs or bullet points. If the data doesn't contain the answer, say so plainly rather than guessing.\n\nAPP DATA:\n${JSON.stringify(snapshot)}`;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      system: systemPrompt,
      messages: messages.map(m => ({ role: m.role, content: m.content })),
    }),
  });
  const data = await res.json();
  return (data?.content || []).map(b => b.type === "text" ? b.text : "").join("\n").trim() || "I couldn't generate a response just now.";
}

/* ============================== STORAGE HOOK ============================== */

function useCollection(key, initial = []) {
  const [items, setItems] = useState(initial);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await window.storage.get(key, false);
        if (!cancelled) {
          setItems(res && res.value ? JSON.parse(res.value) : []);
          setLoaded(true);
        }
      } catch (e) {
        if (!cancelled) { setItems([]); setLoaded(true); }
      }
    })();
    return () => { cancelled = true; };
  }, [key]);

  const persist = useCallback(async (next) => {
    setItems(next);
    try {
      const res = await window.storage.set(key, JSON.stringify(next), false);
      if (!res) setError(true);
    } catch (e) {
      setError(true);
    }
  }, [key]);

  return [items, persist, loaded, error];
}

/* ============================== SMALL UI PRIMITIVES ============================== */

function Toast({ toast, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 3200);
    return () => clearTimeout(t);
  }, [onClose]);
  return (
    <div className="fj-fade-in" style={{
      background: T.bgElevated, border: `1px solid ${T.border}`, borderRadius: 10,
      padding: "10px 14px", color: T.text, fontSize: 13.5, boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
      display: "flex", alignItems: "center", gap: 8, minWidth: 220,
    }}>
      <div style={{ width: 6, height: 6, borderRadius: "50%", background: toast.type === "error" ? T.rust : T.accent, flexShrink: 0 }} />
      <span>{toast.message}</span>
    </div>
  );
}

function ConfirmDialog({ dialog, onCancel, onConfirm }) {
  if (!dialog) return null;
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(6,6,7,0.65)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }} onClick={onCancel}>
      <div className="fj-fade-in" style={{ background: T.bgElevated, border: `1px solid ${T.border}`, borderRadius: 14, padding: 24, width: 360, maxWidth: "100%" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 8 }}>{dialog.title}</div>
        <div style={{ fontSize: 13.5, color: T.textSoft, lineHeight: 1.5, marginBottom: 20 }}>{dialog.message}</div>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button className="fj-btn" onClick={onCancel} style={{ background: "transparent", border: `1px solid ${T.border}`, color: T.textSoft, borderRadius: 8, padding: "8px 16px", fontSize: 13 }}>Cancel</button>
          <button className="fj-btn" onClick={onConfirm} style={{ background: T.rust, border: "none", color: "#fff", borderRadius: 8, padding: "8px 16px", fontSize: 13, fontWeight: 600 }}>{dialog.confirmLabel || "Delete"}</button>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ icon: Icon, title, subtitle, actionLabel, onAction }) {
  return (
    <div className="fj-fade-in" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "64px 20px", textAlign: "center" }}>
      <div style={{ width: 44, height: 44, borderRadius: 12, background: T.bgSurface, border: `1px solid ${T.border}`, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
        <Icon size={19} color={T.textMute} />
      </div>
      <div style={{ fontSize: 14.5, fontWeight: 600, marginBottom: 4 }}>{title}</div>
      <div style={{ fontSize: 13, color: T.textMute, marginBottom: onAction ? 18 : 0, maxWidth: 280 }}>{subtitle}</div>
      {onAction && (
        <button className="fj-btn" onClick={onAction} style={{ background: T.accent, color: "#161310", border: "none", borderRadius: 9, padding: "9px 18px", fontSize: 13, fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
          <Plus size={14} /> {actionLabel}
        </button>
      )}
    </div>
  );
}

function Skeleton({ h = 60 }) {
  return <div style={{ height: h, borderRadius: 12, background: `linear-gradient(90deg, ${T.bgSurface}, ${T.bgElevated}, ${T.bgSurface})`, backgroundSize: "200% 100%", animation: "fjPulse 1.6s ease-in-out infinite" }} />;
}

function Field({ label, children }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 11.5, color: T.textMute, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</div>
      {children}
    </div>
  );
}

const inputStyle = {
  width: "100%", background: T.bg, border: `1px solid ${T.border}`, borderRadius: 9,
  padding: "9px 11px", color: T.text, fontSize: 13.5,
};

function SegButtons({ options, value, onChange }) {
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      {options.map((o) => (
        <button key={o.value} type="button" className="fj-btn" onClick={() => onChange(o.value)}
          style={{
            padding: "6px 12px", borderRadius: 8, fontSize: 12.5, border: `1px solid ${value === o.value ? T.accent : T.border}`,
            background: value === o.value ? T.accentGlow : "transparent", color: value === o.value ? T.accent : T.textSoft,
          }}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Modal({ title, onClose, children, wide }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(6,6,7,0.65)", zIndex: 150, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "6vh 16px", overflowY: "auto" }} onClick={onClose}>
      <div className="fj-fade-in fj-scroll" style={{ background: T.bgElevated, border: `1px solid ${T.border}`, borderRadius: 16, padding: 24, width: wide ? 560 : 440, maxWidth: "100%", maxHeight: "88vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <div className="fj-display" style={{ fontSize: 18, fontWeight: 500 }}>{title}</div>
          <button className="fj-btn" onClick={onClose} style={{ background: "transparent", border: "none", color: T.textMute, padding: 4 }}><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ============================== NAV CONFIG ============================== */

const NAV_ITEMS = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "tasks", label: "Tasks", icon: CheckSquare },
  { key: "notes", label: "Notes", icon: FileText },
  { key: "projects", label: "Projects", icon: FolderKanban },
  { key: "calendar", label: "Calendar", icon: CalendarIcon },
  { key: "ai", label: "FJ AI", icon: Sparkles },
];

/* ============================== ROOT APP ============================== */

export default function App() {
  const [view, setView] = useState("dashboard");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [quickCaptureOpen, setQuickCaptureOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(typeof window !== "undefined" ? window.innerWidth < 860 : false);

  const [tasks, persistTasks, tasksLoaded] = useCollection("core:tasks");
  const [notes, persistNotes, notesLoaded] = useCollection("core:notes");
  const [projects, persistProjects, projectsLoaded] = useCollection("core:projects");
  const [events, persistEvents, eventsLoaded] = useCollection("core:events");

  const [editingTask, setEditingTask] = useState(undefined); // undefined=closed, null=new, obj=edit
  const [editingNote, setEditingNote] = useState(undefined);
  const [editingProject, setEditingProject] = useState(undefined);
  const [editingEvent, setEditingEvent] = useState(undefined);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 860);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const addToast = useCallback((message, type = "ok") => {
    const id = uid();
    setToasts((t) => [...t, { id, message, type }]);
  }, []);
  const removeToast = (id) => setToasts((t) => t.filter((x) => x.id !== id));

  const askConfirm = (opts) => setConfirmDialog({ ...opts });
  const closeConfirm = () => setConfirmDialog(null);

  // keyboard shortcut for quick capture
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuickCaptureOpen(true);
      }
      if (e.key === "Escape") setQuickCaptureOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* ---------- Task ops ---------- */
  const saveTask = async (task) => {
    const exists = tasks.some((t) => t.id === task.id);
    const next = exists ? tasks.map((t) => (t.id === task.id ? task : t)) : [{ ...task, id: task.id || uid(), createdAt: new Date().toISOString() }, ...tasks];
    await persistTasks(next);
    addToast(exists ? "Task updated" : "Task created");
    setEditingTask(undefined);
  };
  const toggleTaskDone = async (id) => {
    const next = tasks.map((t) => t.id === id ? { ...t, status: t.status === "done" ? "todo" : "done", updatedAt: new Date().toISOString() } : t);
    await persistTasks(next);
  };
  const deleteTask = (id) => askConfirm({
    title: "Delete task", message: "This can't be undone.",
    onConfirmKey: "task", id,
  });

  /* ---------- Note ops ---------- */
  const saveNote = async (note) => {
    const exists = notes.some((n) => n.id === note.id);
    const next = exists ? notes.map((n) => (n.id === note.id ? { ...note, updatedAt: new Date().toISOString() } : n)) : [{ ...note, id: note.id || uid(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, ...notes];
    await persistNotes(next);
    addToast(exists ? "Note updated" : "Note created");
    setEditingNote(undefined);
  };
  const toggleNoteField = async (id, field) => {
    await persistNotes(notes.map((n) => n.id === id ? { ...n, [field]: !n[field] } : n));
  };

  /* ---------- Project ops ---------- */
  const saveProject = async (project) => {
    const exists = projects.some((p) => p.id === project.id);
    const next = exists ? projects.map((p) => (p.id === project.id ? project : p)) : [{ ...project, id: project.id || uid(), createdAt: new Date().toISOString() }, ...projects];
    await persistProjects(next);
    addToast(exists ? "Project updated" : "Project created");
    setEditingProject(undefined);
  };

  /* ---------- Event ops ---------- */
  const saveEvent = async (ev) => {
    const exists = events.some((e) => e.id === ev.id);
    const next = exists ? events.map((e) => (e.id === ev.id ? ev : e)) : [{ ...ev, id: ev.id || uid(), createdAt: new Date().toISOString() }, ...events];
    await persistEvents(next);
    addToast(exists ? "Event updated" : "Event added");
    setEditingEvent(undefined);
  };

  const performDelete = async () => {
    if (!confirmDialog) return;
    const { onConfirmKey, id } = confirmDialog;
    if (onConfirmKey === "task") { await persistTasks(tasks.filter((t) => t.id !== id)); addToast("Task deleted"); }
    if (onConfirmKey === "note") { await persistNotes(notes.filter((n) => n.id !== id)); addToast("Note deleted"); }
    if (onConfirmKey === "project") { await persistProjects(projects.filter((p) => p.id !== id)); addToast("Project deleted"); }
    if (onConfirmKey === "event") { await persistEvents(events.filter((e) => e.id !== id)); addToast("Event removed"); }
    closeConfirm();
  };

  const dataReady = tasksLoaded && notesLoaded && projectsLoaded && eventsLoaded;

  const ctx = {
    tasks, notes, projects, events,
    saveTask, toggleTaskDone, deleteTask: (id) => askConfirm({ title: "Delete task", message: "This can't be undone.", onConfirmKey: "task", id }),
    saveNote, toggleNoteField, deleteNote: (id) => askConfirm({ title: "Delete note", message: "This can't be undone.", onConfirmKey: "note", id }),
    saveProject, deleteProject: (id) => askConfirm({ title: "Delete project", message: "Tasks and notes will stay, but the project card will be removed.", onConfirmKey: "project", id }),
    saveEvent, deleteEvent: (id) => askConfirm({ title: "Remove event", message: "This can't be undone.", onConfirmKey: "event", id }),
    editingTask, setEditingTask, editingNote, setEditingNote, editingProject, setEditingProject, editingEvent, setEditingEvent,
    addToast, setView,
  };

  return (
    <div className="fj-root" style={{ display: "flex" }}>
      <style>{GLOBAL_CSS}</style>

      {!isMobile && <Sidebar view={view} setView={setView} onCapture={() => setQuickCaptureOpen(true)} />}

      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", height: "100vh" }}>
        <TopBar isMobile={isMobile} onMenu={() => setMobileNavOpen(true)} onCapture={() => setQuickCaptureOpen(true)} view={view} />

        <div className="fj-scroll" style={{ flex: 1, overflowY: "auto", padding: isMobile ? "16px 16px 90px" : "28px 36px 40px" }}>
          {!dataReady ? (
            <div style={{ display: "grid", gap: 14, maxWidth: 900 }}>
              <Skeleton h={90} /><Skeleton h={200} /><Skeleton h={140} />
            </div>
          ) : (
            <>
              {view === "dashboard" && <Dashboard {...ctx} />}
              {view === "tasks" && <TasksView {...ctx} />}
              {view === "notes" && <NotesView {...ctx} />}
              {view === "projects" && <ProjectsView {...ctx} />}
              {view === "calendar" && <CalendarView {...ctx} />}
              {view === "ai" && <FjAiView {...ctx} />}
            </>
          )}
        </div>
      </div>

      {isMobile && <MobileNav view={view} setView={setView} open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} onCapture={() => setQuickCaptureOpen(true)} />}

      {quickCaptureOpen && <QuickCapture {...ctx} onClose={() => setQuickCaptureOpen(false)} />}

      {editingTask !== undefined && <TaskModal task={editingTask} onSave={saveTask} onClose={() => setEditingTask(undefined)} projects={projects} />}
      {editingNote !== undefined && <NoteModal note={editingNote} onSave={saveNote} onClose={() => setEditingNote(undefined)} />}
      {editingProject !== undefined && <ProjectModal project={editingProject} onSave={saveProject} onClose={() => setEditingProject(undefined)} />}
      {editingEvent !== undefined && <EventModal event={editingEvent} onSave={saveEvent} onClose={() => setEditingEvent(undefined)} />}

      <ConfirmDialog dialog={confirmDialog} onCancel={closeConfirm} onConfirm={performDelete} />

      <div style={{ position: "fixed", bottom: isMobile ? 78 : 20, right: 20, zIndex: 300, display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-end" }}>
        {toasts.map((t) => <Toast key={t.id} toast={t} onClose={() => removeToast(t.id)} />)}
      </div>
    </div>
  );
}

/* ============================== SIDEBAR / TOPBAR / MOBILE NAV ============================== */

function FocusThread() {
  // signature element: brass thread with a marker at current hour position
  const pct = useMemo(() => {
    const now = new Date();
    return ((now.getHours() * 60 + now.getMinutes()) / 1440) * 100;
  }, []);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 2, background: T.borderSoft }}>
      <div style={{ position: "absolute", top: `${pct}%`, left: -3, width: 8, height: 8, borderRadius: "50%", background: T.accent, boxShadow: `0 0 10px ${T.accent}` }} className="fj-pulse" />
    </div>
  );
}

function Sidebar({ view, setView, onCapture }) {
  return (
    <div style={{ width: 224, flexShrink: 0, borderRight: `1px solid ${T.borderSoft}`, height: "100vh", position: "relative", display: "flex", flexDirection: "column", padding: "22px 14px" }}>
      <FocusThread />
      <div style={{ display: "flex", alignItems: "center", gap: 11, padding: "0 8px", marginBottom: 30 }}>
        <div style={{ width: 32, height: 32, borderRadius: "50%", border: `1px solid ${T.borderGold}`, background: `radial-gradient(circle at 30% 30%, ${T.accentGlowStrong}, ${T.bgSurface})`, display: "flex", alignItems: "center", justifyContent: "center", color: T.accent, fontWeight: 600, fontSize: 12, letterSpacing: "0.03em" }}>FJ</div>
        <div>
          <div className="fj-display" style={{ fontSize: 15.5, letterSpacing: "0.01em", lineHeight: 1.1 }}>FJ</div>
          <div style={{ fontSize: 10, color: T.textMute, textTransform: "uppercase", letterSpacing: "0.09em", marginTop: 1 }}>Command Center</div>
        </div>
      </div>

      <button className="fj-btn" onClick={onCapture} style={{
        display: "flex", alignItems: "center", justifyContent: "space-between", background: T.bgSurface, border: `1px solid ${T.border}`,
        borderRadius: 10, padding: "9px 11px", color: T.textSoft, fontSize: 12.5, marginBottom: 22,
      }}>
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}><Search size={13} /> Quick capture</span>
        <span className="fj-mono" style={{ fontSize: 10.5, color: T.textMute, border: `1px solid ${T.border}`, borderRadius: 5, padding: "1px 5px" }}>⌘K</span>
      </button>

      <div style={{ display: "flex", flexDirection: "column", gap: 2, paddingLeft: 4 }}>
        {NAV_ITEMS.map((item) => {
          const active = view === item.key;
          const Icon = item.icon;
          return (
            <button key={item.key} className={`fj-btn fj-nav-item${active ? " active" : ""}`} onClick={() => setView(item.key)} style={{
              display: "flex", alignItems: "center", gap: 10, padding: "9px 10px", borderRadius: 9, border: "none",
              background: active ? T.accentGlow : "transparent", color: active ? T.accent : T.textSoft,
              fontSize: 13.5, textAlign: "left", fontWeight: active ? 600 : 500,
            }}>
              <Icon size={16} />{item.label}
            </button>
          );
        })}
      </div>

      <div style={{ flex: 1 }} />
      <div style={{ borderTop: `1px solid ${T.borderSoft}`, paddingTop: 14, fontSize: 10.5, color: T.textMute, textTransform: "uppercase", letterSpacing: "0.08em" }}>
        Private workspace
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 7, marginTop: 8, fontSize: 11.5, color: T.textSoft }}>
        <span style={{ width: 6, height: 6, borderRadius: "50%", background: T.sage, boxShadow: `0 0 6px ${T.sage}` }} className="fj-pulse" />
        All systems ready
      </div>
    </div>
  );
}

function MobileNav({ view, setView, open, onClose, onCapture }) {
  return (
    <>
      <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, height: 62, background: T.bgSurface, borderTop: `1px solid ${T.borderSoft}`, display: "flex", zIndex: 120 }}>
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon; const active = view === item.key;
          return (
            <button key={item.key} className="fj-btn" onClick={() => setView(item.key)} style={{ flex: 1, background: "none", border: "none", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, color: active ? T.accent : T.textMute }}>
              <Icon size={17} /><span style={{ fontSize: 9.5 }}>{item.label}</span>
            </button>
          );
        })}
      </div>
      <button className="fj-btn" onClick={onCapture} style={{ position: "fixed", bottom: 74, right: 16, width: 48, height: 48, borderRadius: "50%", background: T.accent, border: "none", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 130, boxShadow: "0 8px 20px rgba(0,0,0,0.5)" }}>
        <Plus size={20} color="#171310" />
      </button>
      {view === "ai" ? null : null}
    </>
  );
}

function TopBar({ isMobile, onMenu, onCapture, view }) {
  const label = NAV_ITEMS.find((n) => n.key === view)?.label || "";
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: isMobile ? "16px 16px 0" : "22px 36px 0" }}>
      {isMobile ? (
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 26, height: 26, borderRadius: 7, background: `linear-gradient(155deg, ${T.accent}, ${T.accentSoft})`, display: "flex", alignItems: "center", justifyContent: "center", color: "#171310", fontWeight: 700, fontSize: 11 }}>FJ</div>
          <div className="fj-display" style={{ fontSize: 16 }}>{label}</div>
        </div>
      ) : <div />}
      {!isMobile && (
        <button className="fj-btn" onClick={onCapture} style={{ display: "flex", alignItems: "center", gap: 8, background: T.bgSurface, border: `1px solid ${T.border}`, borderRadius: 9, padding: "7px 12px", color: T.textMute, fontSize: 12.5 }}>
          <Search size={13} /> Search or create… <span className="fj-mono" style={{ fontSize: 10, border: `1px solid ${T.border}`, borderRadius: 5, padding: "1px 5px" }}>⌘K</span>
        </button>
      )}
    </div>
  );
}

/* ============================== DASHBOARD ============================== */

function Dashboard(ctx) {
  const { tasks, notes, projects, events, setView, toggleTaskDone, setEditingTask, setEditingNote, setEditingEvent } = ctx;
  const hour = new Date().getHours();
  const greeting = hour < 5 ? "GOOD NIGHT" : hour < 12 ? "GOOD MORNING" : hour < 18 ? "GOOD AFTERNOON" : "GOOD EVENING";

  const todo = tasks.filter((t) => t.status !== "done");
  const dueToday = todo.filter((t) => t.dueDate === todayISO());
  const highPriority = todo.filter((t) => t.priority === "high").slice(0, 5);
  const upcomingEvents = events.filter((e) => daysUntil(e.date) >= 0).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
  const activeProjects = projects.filter((p) => p.status !== "completed").slice(0, 3);
  const recentNotes = [...notes].sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || "")).slice(0, 3);
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const dueTodayDone = tasks.filter((t) => t.dueDate === todayISO() && t.status === "done").length;
  const dueTodayTotal = dueTodayDone + dueToday.length;
  const dailyProgressPct = dueTodayTotal ? Math.round((dueTodayDone / dueTodayTotal) * 100) : (tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0);
  const focusMinutes = dueToday.length * 30;
  const avgProjectProgress = activeProjects.length ? Math.round(activeProjects.reduce((s, p) => s + (p.progress || 0), 0) / activeProjects.length) : 0;

  const priorityItems = [...new Map([...dueToday, ...highPriority].map(t => [t.id, t])).values()].slice(0, 6);

  const focusPool = [...dueToday, ...highPriority.filter(t=>!dueToday.includes(t))].slice(0, 3);
  const focusItems = focusPool.length ? focusPool.map(t => ({ label: (t.category || t.priority || "focus").toUpperCase(), title: t.title }))
    : [{ label: "BUILD", title: "Open a project and log progress" }, { label: "PLAN", title: "Set today's top task" }, { label: "REVIEW", title: "Check tomorrow's calendar" }];

  return (
    <div className="fj-fade-in" style={{ display: "grid", gap: 18, maxWidth: 1120 }}>
      {/* Cinematic hero */}
      <div className="fj-glass" style={{ position: "relative", borderRadius: 20, border: `1px solid ${T.borderSoft}`, padding: "30px 32px", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, background: `radial-gradient(60% 100% at 0% 0%, ${T.accentGlow}, transparent 65%)`, pointerEvents: "none" }} />
        <div style={{ position: "relative" }}>
          <div style={{ fontSize: 11, letterSpacing: "0.18em", color: T.textMute, marginBottom: 10 }}>{greeting}, <span style={{ color: T.accent }}>FURQAN.</span></div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 16, flexWrap: "wrap", marginBottom: 14 }}>
            <div className="fj-display" style={{ fontSize: 15.5, color: T.textSoft, fontWeight: 400 }}>{fmtDateLong(todayISO())}</div>
            <div className="fj-mono" style={{ fontSize: 15.5, color: T.textMute }}>{new Date().toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</div>
          </div>
          <div className="fj-display" style={{ fontSize: 22, color: T.text, fontStyle: "italic", fontWeight: 400 }}>{timeOfDayLine(todo.length)}</div>

          <div style={{ marginTop: 22, paddingTop: 18, borderTop: `1px solid ${T.borderSoft}` }}>
            <div style={{ fontSize: 10.5, letterSpacing: "0.14em", color: T.textMute, marginBottom: 12 }}>TODAY'S FOCUS</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px,1fr))", gap: 14 }}>
              {focusItems.map((f, i) => (
                <div key={i} style={{ borderLeft: `2px solid ${T.borderGold}`, paddingLeft: 12 }}>
                  <div className="fj-mono" style={{ fontSize: 10, color: T.accent, letterSpacing: "0.08em", marginBottom: 3 }}>{f.label}</div>
                  <div style={{ fontSize: 13, color: T.textSoft }}>{f.title}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Intelligent summary modules */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px,1fr))", gap: 14 }}>
        <ModuleCard label="Open Tasks" value={todo.length} sub={`${dueToday.length} due today`}>
          <MiniBar value={dueTodayTotal ? Math.round((dueTodayDone / dueTodayTotal) * 100) : 0} />
        </ModuleCard>
        <ModuleCard label="Today's Progress" ring value={`${dailyProgressPct}%`} sub="Daily progress" ringValue={dailyProgressPct} />
        <ModuleCard label="Focus Time" value={focusMinutes ? `${Math.floor(focusMinutes/60)}h ${focusMinutes%60}m` : "0m"} sub={focusMinutes ? "Planned today" : "Nothing planned"}>
          <MiniBar value={Math.min(100, (focusMinutes/240)*100)} />
        </ModuleCard>
        <ModuleCard label="Active Projects" ring value={activeProjects.length} sub={`${avgProjectProgress}% avg. progress`} ringValue={avgProjectProgress} />
      </div>

      {/* Quick actions */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <QuickActionBtn icon={Plus} label="New Task" onClick={() => setEditingTask(null)} />
        <QuickActionBtn icon={FileText} label="New Note" onClick={() => setEditingNote(null)} />
        <QuickActionBtn icon={Sparkles} label="Start Focus" onClick={() => setView("tasks")} />
        <QuickActionBtn icon={CalendarIcon} label="New Event" onClick={() => setEditingEvent(null)} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 16 }}>
        <Panel title="Today's priorities" action={{ label: "View tasks", onClick: () => setView("tasks") }}>
          {priorityItems.length === 0 ? (
            <div style={{ padding: "6px 0" }}>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>Your day is clear.</div>
              <div style={{ fontSize: 12.5, color: T.textMute, marginBottom: 14 }}>Nothing urgent is on the board. Start by planning your most important task.</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <QuickActionBtn compact icon={Plus} label="Add task" onClick={() => setEditingTask(null)} />
                <QuickActionBtn compact icon={Sparkles} label="Start focus" onClick={() => setView("tasks")} />
                <QuickActionBtn compact icon={CalendarIcon} label="Plan my day" onClick={() => setView("calendar")} />
              </div>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 9 }}>
              {priorityItems.map((t) => (
                <MiniTaskRow key={t.id} task={t} onToggle={() => toggleTaskDone(t.id)} />
              ))}
            </div>
          )}
        </Panel>

        <Panel title="Upcoming" action={{ label: "Calendar", onClick: () => setView("calendar") }}>
          {upcomingEvents.length === 0 ? (
            <EmptyState icon={CalendarIcon} title="Clear ahead" subtitle="No events scheduled yet." actionLabel="Add event" onAction={() => setEditingEvent(null)} />
          ) : (
            <Timeline items={upcomingEvents} />
          )}
        </Panel>
      </div>

      <AskFjWidget ctx={ctx} />

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <Panel title="Active projects" action={{ label: "View all", onClick: () => setView("projects") }}>
          {activeProjects.length === 0 ? (
            <EmptyState icon={FolderKanban} title="No active projects" subtitle="Start one to track tasks, notes and deadlines together." actionLabel="New project" onAction={() => ctx.setEditingProject(null)} />
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {activeProjects.map((p) => <MiniProjectRow key={p.id} project={p} />)}
            </div>
          )}
        </Panel>

        <Panel title="Recent notes" action={{ label: "View all", onClick: () => setView("notes") }}>
          {recentNotes.length === 0 ? (
            <EmptyState icon={FileText} title="No notes yet" subtitle="Capture a thought and it'll show up here." actionLabel="New note" onAction={() => setEditingNote(null)} />
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {recentNotes.map((n) => (
                <div key={n.id} style={{ fontSize: 13 }}>
                  <div style={{ color: T.text, fontWeight: 500, marginBottom: 2 }}>{n.title || "Untitled"}</div>
                  <div style={{ color: T.textMute, fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{(n.content || "").slice(0, 80)}</div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

function Ring({ value = 0, size = 40, stroke = 3.5 }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, Math.max(0, value)) / 100) * c;
  return (
    <svg width={size} height={size} style={{ transform: "rotate(-90deg)", flexShrink: 0 }}>
      <circle cx={size/2} cy={size/2} r={r} stroke={T.borderSoft} strokeWidth={stroke} fill="none" />
      <circle cx={size/2} cy={size/2} r={r} stroke={T.accent} strokeWidth={stroke} fill="none"
        strokeDasharray={c} strokeDashoffset={offset} strokeLinecap="round"
        style={{ transition: "stroke-dashoffset .6s ease" }} />
    </svg>
  );
}

function MiniBar({ value = 0 }) {
  return (
    <div style={{ height: 3, background: T.borderSoft, borderRadius: 3, overflow: "hidden", marginTop: 10 }}>
      <div style={{ height: "100%", width: `${Math.min(100, value)}%`, background: `linear-gradient(90deg, ${T.accentSoft}, ${T.accent})`, borderRadius: 3, transition: "width .5s ease" }} />
    </div>
  );
}

function ModuleCard({ label, value, sub, ring, ringValue, children }) {
  return (
    <div className="fj-card" style={{ background: T.bgSurface, border: `1px solid ${T.borderSoft}`, borderRadius: 14, padding: "16px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 11, color: T.textMute, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 8 }}>{label}</div>
        <div className="fj-mono" style={{ fontSize: 22, fontWeight: 500, color: T.text }}>{value}</div>
        <div style={{ fontSize: 11.5, color: T.textMute, marginTop: 3 }}>{sub}</div>
        {children}
      </div>
      {ring && (
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Ring value={ringValue} />
        </div>
      )}
    </div>
  );
}

function QuickActionBtn({ icon: Icon, label, onClick, compact }) {
  return (
    <button className="fj-btn fj-quiet-btn" onClick={onClick} style={{
      display: "flex", alignItems: "center", gap: 7, background: T.bgSurface, border: `1px solid ${T.border}`,
      borderRadius: 9, padding: compact ? "7px 12px" : "9px 15px", fontSize: compact ? 12 : 12.5, color: T.textSoft,
    }}>
      <Icon size={13} /> {label}
    </button>
  );
}

function Timeline({ items }) {
  return (
    <div style={{ position: "relative", paddingLeft: 4 }}>
      <div style={{ position: "absolute", left: 4, top: 4, bottom: 4, width: 1, background: T.borderSoft }} />
      <div style={{ display: "grid", gap: 15 }}>
        {items.map((e) => (
          <div key={e.id} style={{ display: "flex", gap: 12, position: "relative", paddingLeft: 14 }}>
            <div style={{ position: "absolute", left: -1, top: 4, width: 6, height: 6, borderRadius: "50%", background: T.accent, boxShadow: `0 0 6px ${T.accent}` }} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 13, color: T.text, marginBottom: 3 }}>{e.title}</div>
              <div style={{ display: "flex", gap: 8, fontSize: 11, color: T.textMute, flexWrap: "wrap" }}>
                <span className="fj-mono">{fmtDate(e.date)}</span>
                {e.time && <span className="fj-mono">{e.time}</span>}
                <span style={{ color: T.accentDim }}>{e.type}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AskFjWidget({ ctx }) {
  const { tasks, notes, projects, events } = ctx;
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);

  const ask = async (question) => {
    const text = (question ?? q).trim();
    if (!text || loading) return;
    setLoading(true);
    setAnswer("");
    setQ("");
    try {
      const reply = await fjAiAsk({ tasks, notes, projects, events }, [{ role: "user", content: text }]);
      setAnswer(reply);
    } catch (e) {
      setAnswer("FJ AI couldn't respond just now — try again shortly.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fj-card" style={{ background: T.bgSurface, border: `1px solid ${T.borderSoft}`, borderRadius: 14, padding: 18 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <Sparkles size={14} color={T.accent} />
        <div style={{ fontSize: 11, letterSpacing: "0.1em", color: T.textMute }}>ASK FJ</div>
      </div>
      {!answer && !loading && (
        <div style={{ fontSize: 13.5, color: T.textSoft, fontStyle: "italic", marginBottom: 12 }}>"What should I focus on today?"</div>
      )}
      {loading && <div style={{ display: "flex", alignItems: "center", gap: 8, color: T.textMute, fontSize: 12.5, marginBottom: 12 }}><Loader2 size={13} className="fj-spin" /> Thinking…</div>}
      {answer && <div style={{ fontSize: 13, color: T.text, lineHeight: 1.55, marginBottom: 14, whiteSpace: "pre-wrap" }}>{answer}</div>}
      <div style={{ display: "flex", gap: 8 }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") ask(); }}
          style={{ ...inputStyle, flex: 1 }} placeholder="Ask FJ about your day…" />
        <button className="fj-btn" onClick={() => ask()} disabled={loading || !q.trim()} style={{ background: T.accent, border: "none", borderRadius: 9, padding: "0 14px", color: "#171310" }}>
          <Send size={14} />
        </button>
      </div>
    </div>
  );
}

function Panel({ title, action, children }) {
  return (
    <div style={{ background: T.bgSurface, border: `1px solid ${T.borderSoft}`, borderRadius: 14, padding: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{title}</div>
        {action && <button className="fj-btn" onClick={action.onClick} style={{ background: "none", border: "none", color: T.textMute, fontSize: 12, display: "flex", alignItems: "center", gap: 4 }}>{action.label} <ArrowRight size={12} /></button>}
      </div>
      {children}
    </div>
  );
}

function MiniTaskRow({ task, onToggle }) {
  const isToday = task.dueDate === todayISO();
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "3px 0" }}>
      <input type="checkbox" className="fj-checkbox" checked={task.status === "done"} onChange={onToggle} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, color: task.status === "done" ? T.textMute : T.text, textDecoration: task.status === "done" ? "line-through" : "none" }}>{task.title}</div>
        <div style={{ display: "flex", gap: 8, marginTop: 2, fontSize: 10.5, color: T.textMute }}>
          {task.category && <span>{task.category}</span>}
          {task.dueDate && <span className="fj-mono" style={{ color: isToday ? T.accent : T.textMute }}>{isToday ? "Today" : fmtDate(task.dueDate)}</span>}
        </div>
      </div>
      <div style={{ width: 6, height: 6, borderRadius: "50%", background: PRIORITY_META[task.priority || "low"].color, flexShrink: 0 }} />
    </div>
  );
}

function MiniProjectRow({ project }) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 6 }}>
        <span style={{ color: T.text }}>{project.name}</span>
        <span className="fj-mono" style={{ color: T.textMute, fontSize: 11.5 }}>{project.progress || 0}%</span>
      </div>
      <ProgressBar value={project.progress || 0} />
    </div>
  );
}

function ProgressBar({ value }) {
  return (
    <div style={{ height: 4, background: T.borderSoft, borderRadius: 4, overflow: "hidden" }}>
      <div style={{ height: "100%", width: `${Math.min(100, value)}%`, background: `linear-gradient(90deg, ${T.accentSoft}, ${T.accent})`, borderRadius: 4, transition: "width .3s ease" }} />
    </div>
  );
}

/* ============================== TASKS VIEW ============================== */

function TasksView(ctx) {
  const { tasks, setEditingTask, toggleTaskDone, deleteTask } = ctx;
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("open"); // open | done | all
  const [filterPriority, setFilterPriority] = useState("all");
  const [sortBy, setSortBy] = useState("due");

  const filtered = tasks
    .filter((t) => filterStatus === "all" || (filterStatus === "open" ? t.status !== "done" : t.status === "done"))
    .filter((t) => filterPriority === "all" || t.priority === filterPriority)
    .filter((t) => !search || (t.title || "").toLowerCase().includes(search.toLowerCase()) || (t.category || "").toLowerCase().includes(search.toLowerCase()) || (t.tags || []).some(tag => tag.toLowerCase().includes(search.toLowerCase())))
    .sort((a, b) => {
      if (sortBy === "due") return (a.dueDate || "9999").localeCompare(b.dueDate || "9999");
      if (sortBy === "priority") { const order = { high: 0, medium: 1, low: 2 }; return (order[a.priority] ?? 3) - (order[b.priority] ?? 3); }
      return (b.createdAt || "").localeCompare(a.createdAt || "");
    });

  return (
    <div className="fj-fade-in" style={{ maxWidth: 900 }}>
      <ViewHeader title="Tasks" subtitle={`${tasks.filter(t=>t.status!=="done").length} open`} actionLabel="New task" onAction={() => setEditingTask(null)} />

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 18 }}>
        <SearchInput value={search} onChange={setSearch} placeholder="Search tasks…" />
        <SegButtons options={[{ value: "open", label: "Open" }, { value: "done", label: "Done" }, { value: "all", label: "All" }]} value={filterStatus} onChange={setFilterStatus} />
        <SegButtons options={[{ value: "all", label: "Any priority" }, { value: "high", label: "High" }, { value: "medium", label: "Medium" }, { value: "low", label: "Low" }]} value={filterPriority} onChange={setFilterPriority} />
        <SegButtons options={[{ value: "due", label: "Due date" }, { value: "priority", label: "Priority" }, { value: "created", label: "Newest" }]} value={sortBy} onChange={setSortBy} />
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={CheckSquare} title="No tasks match" subtitle="Try clearing filters, or create your first task." actionLabel="New task" onAction={() => setEditingTask(null)} />
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {filtered.map((t) => (
            <TaskCard key={t.id} task={t} onToggle={() => toggleTaskDone(t.id)} onEdit={() => setEditingTask(t)} onDelete={() => deleteTask(t.id)} />
          ))}
        </div>
      )}
    </div>
  );
}

function TaskCard({ task, onToggle, onEdit, onDelete }) {
  const overdue = task.dueDate && task.status !== "done" && daysUntil(task.dueDate) < 0;
  const pm = PRIORITY_META[task.priority || "low"];
  return (
    <div className="fj-card" style={{ background: T.bgSurface, border: `1px solid ${T.borderSoft}`, borderRadius: 12, padding: "13px 16px", display: "flex", alignItems: "flex-start", gap: 12 }}
      onMouseEnter={(e)=>e.currentTarget.style.borderColor=T.border} onMouseLeave={(e)=>e.currentTarget.style.borderColor=T.borderSoft}>
      <input type="checkbox" className="fj-checkbox" checked={task.status === "done"} onChange={onToggle} style={{ marginTop: 2 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, color: task.status === "done" ? T.textMute : T.text, textDecoration: task.status === "done" ? "line-through" : "none", marginBottom: 4 }}>{task.title}</div>
        {task.description && <div style={{ fontSize: 12.5, color: T.textMute, marginBottom: 6 }}>{task.description}</div>}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ fontSize: 11, color: pm.color, background: `${pm.color}22`, borderRadius: 6, padding: "2px 7px", display: "flex", alignItems: "center", gap: 4 }}><Flag size={10} />{pm.label}</span>
          {task.dueDate && <span className="fj-mono" style={{ fontSize: 11, color: overdue ? T.rust : T.textMute }}>{overdue ? "Overdue · " : ""}{fmtDate(task.dueDate)}</span>}
          {task.category && <span style={{ fontSize: 11, color: T.slate, background: `${T.slate}1f`, borderRadius: 6, padding: "2px 7px" }}>{task.category}</span>}
          {task.recurring && task.recurring !== "none" && <span style={{ fontSize: 11, color: T.textMute }}>↻ {task.recurring}</span>}
          {(task.tags || []).map((tag) => <span key={tag} style={{ fontSize: 11, color: T.textMute }}>#{tag}</span>)}
        </div>
      </div>
      <div style={{ display: "flex", gap: 4 }}>
        <button className="fj-btn" onClick={onEdit} style={{ background: "none", border: "none", color: T.textMute, padding: 5 }}><Pencil size={14} /></button>
        <button className="fj-btn" onClick={onDelete} style={{ background: "none", border: "none", color: T.textMute, padding: 5 }}><Trash2 size={14} /></button>
      </div>
    </div>
  );
}

function TaskModal({ task, onSave, onClose }) {
  const isNew = !task;
  const [form, setForm] = useState(task || { title: "", description: "", priority: "medium", dueDate: "", category: "", tags: [], recurring: "none", status: "todo" });
  const [tagInput, setTagInput] = useState("");
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <Modal title={isNew ? "New task" : "Edit task"} onClose={onClose}>
      <Field label="Title"><input style={inputStyle} autoFocus value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="What needs doing?" /></Field>
      <Field label="Description"><textarea style={{ ...inputStyle, minHeight: 64, resize: "vertical" }} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Optional details…" /></Field>
      <Field label="Priority"><SegButtons options={[{ value: "high", label: "High" }, { value: "medium", label: "Medium" }, { value: "low", label: "Low" }]} value={form.priority} onChange={(v) => set("priority", v)} /></Field>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Field label="Due date"><input type="date" style={inputStyle} value={form.dueDate} onChange={(e) => set("dueDate", e.target.value)} /></Field>
        <Field label="Category"><input style={inputStyle} value={form.category} onChange={(e) => set("category", e.target.value)} placeholder="e.g. Work" /></Field>
      </div>
      <Field label="Recurring"><SegButtons options={[{ value: "none", label: "None" }, { value: "daily", label: "Daily" }, { value: "weekly", label: "Weekly" }, { value: "monthly", label: "Monthly" }]} value={form.recurring} onChange={(v) => set("recurring", v)} /></Field>
      <Field label="Tags">
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
          {(form.tags || []).map((t) => (
            <span key={t} style={{ fontSize: 11.5, background: T.bg, border: `1px solid ${T.border}`, borderRadius: 6, padding: "3px 8px", display: "flex", alignItems: "center", gap: 5 }}>
              #{t} <X size={11} style={{ cursor: "pointer" }} onClick={() => set("tags", form.tags.filter((x) => x !== t))} />
            </span>
          ))}
        </div>
        <input style={inputStyle} value={tagInput} onChange={(e) => setTagInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && tagInput.trim()) { e.preventDefault(); set("tags", [...(form.tags || []), tagInput.trim()]); setTagInput(""); } }}
          placeholder="Type a tag and press Enter" />
      </Field>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
        <button className="fj-btn" onClick={onClose} style={{ background: "transparent", border: `1px solid ${T.border}`, color: T.textSoft, borderRadius: 8, padding: "9px 16px", fontSize: 13 }}>Cancel</button>
        <button className="fj-btn" disabled={!form.title.trim()} onClick={() => onSave(form)} style={{ background: form.title.trim() ? T.accent : T.border, color: form.title.trim() ? "#171310" : T.textMute, border: "none", borderRadius: 8, padding: "9px 18px", fontSize: 13, fontWeight: 600 }}>{isNew ? "Create task" : "Save changes"}</button>
      </div>
    </Modal>
  );
}

/* ============================== NOTES VIEW ============================== */

function NotesView(ctx) {
  const { notes, setEditingNote, toggleNoteField, deleteNote } = ctx;
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("all"); // all | pinned | favorites | archived

  const filtered = notes
    .filter((n) => tab === "all" ? !n.archived : tab === "archived" ? n.archived : tab === "pinned" ? n.pinned && !n.archived : n.favorite && !n.archived)
    .filter((n) => !search || (n.title || "").toLowerCase().includes(search.toLowerCase()) || (n.content || "").toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => (b.pinned === a.pinned ? (b.updatedAt || "").localeCompare(a.updatedAt || "") : b.pinned ? 1 : -1));

  return (
    <div className="fj-fade-in" style={{ maxWidth: 1000 }}>
      <ViewHeader title="Notes" subtitle={`${notes.filter(n=>!n.archived).length} notes`} actionLabel="New note" onAction={() => setEditingNote(null)} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 18 }}>
        <SearchInput value={search} onChange={setSearch} placeholder="Search notes…" />
        <SegButtons options={[{ value: "all", label: "All" }, { value: "pinned", label: "Pinned" }, { value: "favorites", label: "Favorites" }, { value: "archived", label: "Archived" }]} value={tab} onChange={setTab} />
      </div>
      {filtered.length === 0 ? (
        <EmptyState icon={FileText} title="No notes here" subtitle="Capture ideas, references, and things worth remembering." actionLabel="New note" onAction={() => setEditingNote(null)} />
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 12 }}>
          {filtered.map((n) => (
            <NoteCard key={n.id} note={n} onEdit={() => setEditingNote(n)} onDelete={() => deleteNote(n.id)} onPin={() => toggleNoteField(n.id, "pinned")} onFav={() => toggleNoteField(n.id, "favorite")} onArchive={() => toggleNoteField(n.id, "archived")} />
          ))}
        </div>
      )}
    </div>
  );
}

function NoteCard({ note, onEdit, onDelete, onPin, onFav, onArchive }) {
  return (
    <div className="fj-card" style={{ background: T.bgSurface, border: `1px solid ${note.pinned ? T.accentSoft : T.borderSoft}`, borderRadius: 12, padding: 15, display: "flex", flexDirection: "column", minHeight: 140, cursor: "pointer" }}
      onClick={onEdit}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: T.text }}>{note.title || "Untitled"}</div>
        <div style={{ display: "flex", gap: 4 }} onClick={(e) => e.stopPropagation()}>
          <button className="fj-btn" onClick={onPin} style={{ background: "none", border: "none", padding: 3, color: note.pinned ? T.accent : T.textMute }}><Pin size={13} /></button>
          <button className="fj-btn" onClick={onFav} style={{ background: "none", border: "none", padding: 3, color: note.favorite ? T.accent : T.textMute }}><Star size={13} /></button>
        </div>
      </div>
      <div style={{ fontSize: 12.5, color: T.textSoft, flex: 1, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical" }}>{note.content}</div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10 }}>
        <span style={{ fontSize: 10.5, color: T.textMute }}>{note.category || "General"}</span>
        <div style={{ display: "flex", gap: 4 }} onClick={(e) => e.stopPropagation()}>
          <button className="fj-btn" onClick={onArchive} style={{ background: "none", border: "none", padding: 3, color: T.textMute }}><Archive size={13} /></button>
          <button className="fj-btn" onClick={onDelete} style={{ background: "none", border: "none", padding: 3, color: T.textMute }}><Trash2 size={13} /></button>
        </div>
      </div>
    </div>
  );
}

function NoteModal({ note, onSave, onClose }) {
  const isNew = !note;
  const [form, setForm] = useState(note || { title: "", content: "", category: "", tags: [], pinned: false, favorite: false, archived: false });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <Modal title={isNew ? "New note" : "Edit note"} onClose={onClose} wide>
      <Field label="Title"><input style={inputStyle} autoFocus value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Note title" /></Field>
      <Field label="Content"><textarea style={{ ...inputStyle, minHeight: 220, resize: "vertical", lineHeight: 1.6 }} value={form.content} onChange={(e) => set("content", e.target.value)} placeholder="Write freely…" /></Field>
      <Field label="Category"><input style={inputStyle} value={form.category} onChange={(e) => set("category", e.target.value)} placeholder="e.g. Ideas, Reference" /></Field>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
        <button className="fj-btn" onClick={onClose} style={{ background: "transparent", border: `1px solid ${T.border}`, color: T.textSoft, borderRadius: 8, padding: "9px 16px", fontSize: 13 }}>Cancel</button>
        <button className="fj-btn" disabled={!form.title.trim() && !form.content.trim()} onClick={() => onSave(form)} style={{ background: T.accent, color: "#171310", border: "none", borderRadius: 8, padding: "9px 18px", fontSize: 13, fontWeight: 600 }}>{isNew ? "Save note" : "Save changes"}</button>
      </div>
    </Modal>
  );
}

/* ============================== PROJECTS VIEW ============================== */

function ProjectsView(ctx) {
  const { projects, tasks, setEditingProject, deleteProject } = ctx;
  return (
    <div className="fj-fade-in" style={{ maxWidth: 1000 }}>
      <ViewHeader title="Projects" subtitle={`${projects.length} total`} actionLabel="New project" onAction={() => setEditingProject(null)} />
      {projects.length === 0 ? (
        <EmptyState icon={FolderKanban} title="No projects yet" subtitle="Group related tasks, notes and deadlines under one roof." actionLabel="New project" onAction={() => setEditingProject(null)} />
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 14 }}>
          {projects.map((p) => {
            const linkedTasks = tasks.filter((t) => t.projectId === p.id);
            const doneLinked = linkedTasks.filter((t) => t.status === "done").length;
            return (
              <div key={p.id} className="fj-card" style={{ background: T.bgSurface, border: `1px solid ${T.borderSoft}`, borderRadius: 14, padding: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>{p.name}</div>
                  <StatusPill status={p.status} />
                </div>
                <div style={{ fontSize: 12.5, color: T.textMute, marginBottom: 14, minHeight: 32 }}>{p.description}</div>
                <ProgressBar value={p.progress || 0} />
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 11.5, color: T.textMute }}>
                  <span className="fj-mono">{p.progress || 0}% complete</span>
                  <span>{linkedTasks.length ? `${doneLinked}/${linkedTasks.length} tasks` : "No linked tasks"}</span>
                </div>
                {p.deadline && <div style={{ fontSize: 11.5, color: T.textMute, marginTop: 8 }}>Due {fmtDate(p.deadline)}</div>}
                <div style={{ display: "flex", gap: 6, marginTop: 14 }}>
                  <button className="fj-btn" onClick={() => setEditingProject(p)} style={{ flex: 1, background: T.bgElevated, border: `1px solid ${T.border}`, color: T.textSoft, borderRadius: 8, padding: "7px 0", fontSize: 12.5, display: "flex", alignItems: "center", justifyContent: "center", gap: 5 }}><Pencil size={12} /> Edit</button>
                  <button className="fj-btn" onClick={() => deleteProject(p.id)} style={{ background: T.bgElevated, border: `1px solid ${T.border}`, color: T.textMute, borderRadius: 8, padding: "7px 10px" }}><Trash2 size={12} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StatusPill({ status }) {
  const meta = { active: { c: T.sage, l: "Active" }, paused: { c: T.slate, l: "Paused" }, completed: { c: T.accent, l: "Completed" } }[status] || { c: T.slate, l: status };
  return <span style={{ fontSize: 10.5, color: meta.c, background: `${meta.c}22`, borderRadius: 6, padding: "3px 8px", flexShrink: 0 }}>{meta.l}</span>;
}

function ProjectModal({ project, onSave, onClose }) {
  const isNew = !project;
  const [form, setForm] = useState(project || { name: "", description: "", status: "active", progress: 0, deadline: "" });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <Modal title={isNew ? "New project" : "Edit project"} onClose={onClose}>
      <Field label="Name"><input style={inputStyle} autoFocus value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Project name" /></Field>
      <Field label="Description"><textarea style={{ ...inputStyle, minHeight: 64 }} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="What's this about?" /></Field>
      <Field label="Status"><SegButtons options={[{ value: "active", label: "Active" }, { value: "paused", label: "Paused" }, { value: "completed", label: "Completed" }]} value={form.status} onChange={(v) => set("status", v)} /></Field>
      <Field label={`Progress — ${form.progress || 0}%`}><input type="range" min="0" max="100" value={form.progress || 0} onChange={(e) => set("progress", Number(e.target.value))} style={{ width: "100%", accentColor: T.accent }} /></Field>
      <Field label="Deadline"><input type="date" style={inputStyle} value={form.deadline} onChange={(e) => set("deadline", e.target.value)} /></Field>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
        <button className="fj-btn" onClick={onClose} style={{ background: "transparent", border: `1px solid ${T.border}`, color: T.textSoft, borderRadius: 8, padding: "9px 16px", fontSize: 13 }}>Cancel</button>
        <button className="fj-btn" disabled={!form.name.trim()} onClick={() => onSave(form)} style={{ background: form.name.trim() ? T.accent : T.border, color: "#171310", border: "none", borderRadius: 8, padding: "9px 18px", fontSize: 13, fontWeight: 600 }}>{isNew ? "Create project" : "Save changes"}</button>
      </div>
    </Modal>
  );
}

/* ============================== CALENDAR VIEW ============================== */

function CalendarView(ctx) {
  const { events, tasks, setEditingEvent, deleteEvent } = ctx;
  const [cursor, setCursor] = useState(() => { const d = new Date(); d.setDate(1); return d; });

  const year = cursor.getFullYear(), month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const isoFor = (d) => `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const itemsForDay = (iso) => [
    ...events.filter((e) => e.date === iso).map((e) => ({ ...e, kind: "event" })),
    ...tasks.filter((t) => t.dueDate === iso).map((t) => ({ ...t, kind: "task", title: t.title })),
  ];

  return (
    <div className="fj-fade-in" style={{ maxWidth: 1000 }}>
      <ViewHeader title="Calendar" subtitle={cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" })} actionLabel="New event" onAction={() => setEditingEvent(null)} />

      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <button className="fj-btn" onClick={() => setCursor(new Date(year, month - 1, 1))} style={{ background: T.bgSurface, border: `1px solid ${T.border}`, borderRadius: 8, padding: 6, color: T.textSoft }}><ChevronLeft size={15} /></button>
        <button className="fj-btn" onClick={() => setCursor(new Date())} style={{ background: T.bgSurface, border: `1px solid ${T.border}`, borderRadius: 8, padding: "6px 12px", color: T.textSoft, fontSize: 12.5 }}>Today</button>
        <button className="fj-btn" onClick={() => setCursor(new Date(year, month + 1, 1))} style={{ background: T.bgSurface, border: `1px solid ${T.border}`, borderRadius: 8, padding: 6, color: T.textSoft }}><ChevronRight size={15} /></button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 6, marginBottom: 6 }}>
        {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((d) => <div key={d} style={{ fontSize: 11, color: T.textMute, textAlign: "center", padding: "4px 0" }}>{d}</div>)}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 6 }}>
        {cells.map((d, i) => {
          if (d === null) return <div key={i} />;
          const iso = isoFor(d);
          const items = itemsForDay(iso);
          const isToday = iso === todayISO();
          return (
            <div key={i} style={{ minHeight: 82, background: T.bgSurface, border: `1px solid ${isToday ? T.accentSoft : T.borderSoft}`, borderRadius: 10, padding: 7, display: "flex", flexDirection: "column", gap: 3 }}>
              <div className="fj-mono" style={{ fontSize: 11, color: isToday ? T.accent : T.textMute, marginBottom: 2 }}>{d}</div>
              {items.slice(0, 3).map((it) => (
                <div key={it.id} onClick={() => it.kind === "event" && setEditingEvent(it)} style={{
                  fontSize: 10.5, borderRadius: 5, padding: "2px 5px", cursor: it.kind === "event" ? "pointer" : "default",
                  background: it.kind === "task" ? `${PRIORITY_META[it.priority||"low"].color}22` : T.accentGlow,
                  color: it.kind === "task" ? PRIORITY_META[it.priority||"low"].color : T.accent,
                  overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                }}>{it.title}</div>
              ))}
              {items.length > 3 && <div style={{ fontSize: 9.5, color: T.textMute }}>+{items.length - 3} more</div>}
            </div>
          );
        })}
      </div>

      {events.length > 0 && (
        <div style={{ marginTop: 26 }}>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>All events</div>
          <div style={{ display: "grid", gap: 8 }}>
            {[...events].sort((a,b)=>a.date.localeCompare(b.date)).map((e) => (
              <div key={e.id} style={{ display: "flex", alignItems: "center", gap: 12, background: T.bgSurface, border: `1px solid ${T.borderSoft}`, borderRadius: 10, padding: "10px 14px" }}>
                <span className="fj-mono" style={{ fontSize: 11.5, color: T.accent, minWidth: 50 }}>{fmtDate(e.date)}</span>
                <span style={{ flex: 1, fontSize: 13 }}>{e.title}</span>
                <span style={{ fontSize: 10.5, color: T.textMute }}>{e.type}</span>
                <button className="fj-btn" onClick={() => setEditingEvent(e)} style={{ background: "none", border: "none", color: T.textMute, padding: 4 }}><Pencil size={13} /></button>
                <button className="fj-btn" onClick={() => deleteEvent(e.id)} style={{ background: "none", border: "none", color: T.textMute, padding: 4 }}><Trash2 size={13} /></button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function EventModal({ event, onSave, onClose }) {
  const isNew = !event;
  const [form, setForm] = useState(event || { title: "", date: todayISO(), time: "", type: "event" });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <Modal title={isNew ? "New event" : "Edit event"} onClose={onClose}>
      <Field label="Title"><input style={inputStyle} autoFocus value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Event title" /></Field>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Field label="Date"><input type="date" style={inputStyle} value={form.date} onChange={(e) => set("date", e.target.value)} /></Field>
        <Field label="Time"><input type="time" style={inputStyle} value={form.time} onChange={(e) => set("time", e.target.value)} /></Field>
      </div>
      <Field label="Type"><SegButtons options={[{ value: "event", label: "Event" }, { value: "deadline", label: "Deadline" }, { value: "reminder", label: "Reminder" }]} value={form.type} onChange={(v) => set("type", v)} /></Field>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
        <button className="fj-btn" onClick={onClose} style={{ background: "transparent", border: `1px solid ${T.border}`, color: T.textSoft, borderRadius: 8, padding: "9px 16px", fontSize: 13 }}>Cancel</button>
        <button className="fj-btn" disabled={!form.title.trim()} onClick={() => onSave(form)} style={{ background: T.accent, color: "#171310", border: "none", borderRadius: 8, padding: "9px 18px", fontSize: 13, fontWeight: 600 }}>{isNew ? "Add event" : "Save changes"}</button>
      </div>
    </Modal>
  );
}

/* ============================== SHARED: HEADER / SEARCH ============================== */

function ViewHeader({ title, subtitle, actionLabel, onAction }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18, flexWrap: "wrap", gap: 10 }}>
      <div>
        <div className="fj-display" style={{ fontSize: 22, fontWeight: 500 }}>{title}</div>
        {subtitle && <div style={{ fontSize: 12.5, color: T.textMute, marginTop: 2 }}>{subtitle}</div>}
      </div>
      {onAction && (
        <button className="fj-btn" onClick={onAction} style={{ background: T.accent, color: "#171310", border: "none", borderRadius: 9, padding: "9px 16px", fontSize: 13, fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
          <Plus size={14} /> {actionLabel}
        </button>
      )}
    </div>
  );
}

function SearchInput({ value, onChange, placeholder }) {
  return (
    <div style={{ position: "relative", flex: "1 1 200px", minWidth: 160 }}>
      <Search size={13} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: T.textMute }} />
      <input style={{ ...inputStyle, paddingLeft: 30 }} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );
}

/* ============================== QUICK CAPTURE ============================== */

function QuickCapture(ctx) {
  const { onClose, saveTask, saveNote, saveEvent, setEditingProject, addToast } = ctx;
  const [type, setType] = useState("task");
  const [text, setText] = useState("");
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus(); }, [type]);

  const submit = async () => {
    if (!text.trim()) return;
    if (type === "task") await saveTask({ title: text.trim(), description: "", priority: "medium", dueDate: "", category: "", tags: [], recurring: "none", status: "todo" });
    if (type === "note") await saveNote({ title: text.trim().slice(0, 60), content: text.trim(), category: "", tags: [], pinned: false, favorite: false, archived: false });
    if (type === "event") await saveEvent({ title: text.trim(), date: todayISO(), time: "", type: "event" });
    if (type === "project") { onClose(); setEditingProject({ name: text.trim(), description: "", status: "active", progress: 0, deadline: "" }); return; }
    onClose();
  };

  const types = [
    { key: "task", label: "Task", icon: CheckSquare },
    { key: "note", label: "Note", icon: FileText },
    { key: "event", label: "Reminder", icon: CalendarIcon },
    { key: "project", label: "Project", icon: FolderKanban },
  ];

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(6,6,7,0.65)", zIndex: 250, display: "flex", alignItems: "flex-start", justifyContent: "center", paddingTop: "12vh" }} onClick={onClose}>
      <div className="fj-fade-in" style={{ background: T.bgElevated, border: `1px solid ${T.border}`, borderRadius: 16, width: 480, maxWidth: "90vw", padding: 18, boxShadow: "0 24px 60px rgba(0,0,0,0.5)" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
          {types.map((t) => {
            const Icon = t.icon; const active = type === t.key;
            return (
              <button key={t.key} className="fj-btn" onClick={() => setType(t.key)} style={{
                flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 5, padding: "9px 4px",
                borderRadius: 9, border: `1px solid ${active ? T.accent : T.border}`, background: active ? T.accentGlow : "transparent", color: active ? T.accent : T.textMute,
              }}>
                <Icon size={15} /><span style={{ fontSize: 11 }}>{t.label}</span>
              </button>
            );
          })}
        </div>
        <input ref={ref} value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
          style={{ ...inputStyle, fontSize: 15, padding: "12px 14px" }}
          placeholder={type === "task" ? "Add a task…" : type === "note" ? "Write a quick note…" : type === "event" ? "Add a reminder for today…" : "Name the new project…"} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
          <span style={{ fontSize: 11, color: T.textMute }}>Enter to save · Esc to close</span>
          <button className="fj-btn" onClick={submit} disabled={!text.trim()} style={{ background: text.trim() ? T.accent : T.border, color: "#171310", border: "none", borderRadius: 8, padding: "8px 16px", fontSize: 12.5, fontWeight: 600 }}>Save</button>
        </div>
      </div>
    </div>
  );
}

/* ============================== FJ AI ============================== */

function FjAiView(ctx) {
  const { tasks, notes, projects, events } = ctx;
  const [messages, setMessages] = useState([
    { role: "assistant", content: "I'm FJ AI. I can see your tasks, notes, projects and calendar. Ask me things like \"what's important today\" or \"which goals are falling behind\"." },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const scrollRef = useRef(null);

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }); }, [messages, loading]);

  const suggestions = ["What's important today?", "Show me my unfinished tasks", "What projects am I working on?", "Which project is furthest behind?"];

  const send = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;
    const nextMessages = [...messages, { role: "user", content: text }];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);
    setErrorMsg(null);

    try {
      const reply = await fjAiAsk({ tasks, notes, projects, events }, nextMessages);
      setMessages(m => [...m, { role: "assistant", content: reply }]);
    } catch (e) {
      setErrorMsg("FJ AI couldn't reach the assistant service just now.");
      setMessages(m => [...m, { role: "assistant", content: "I'm having trouble responding right now — please try again in a moment." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fj-fade-in" style={{ maxWidth: 760, display: "flex", flexDirection: "column", height: "calc(100vh - 140px)" }}>
      <ViewHeader title="FJ AI" subtitle="Grounded in your own data — nothing leaves this conversation" />

      <div ref={scrollRef} className="fj-scroll" style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 12, paddingBottom: 12 }}>
        {messages.map((m, i) => (
          <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
            <div style={{
              maxWidth: "78%", padding: "10px 14px", borderRadius: 14, fontSize: 13.5, lineHeight: 1.55, whiteSpace: "pre-wrap",
              background: m.role === "user" ? T.accentGlow : T.bgSurface,
              border: `1px solid ${m.role === "user" ? T.accentSoft : T.borderSoft}`,
              color: T.text,
            }}>{m.content}</div>
          </div>
        ))}
        {loading && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: T.textMute, fontSize: 12.5 }}>
            <Loader2 size={13} className="fj-spin" /> FJ AI is thinking…
          </div>
        )}
      </div>

      {messages.length <= 1 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          {suggestions.map((s) => (
            <button key={s} className="fj-btn" onClick={() => send(s)} style={{ background: T.bgSurface, border: `1px solid ${T.border}`, borderRadius: 20, padding: "7px 13px", fontSize: 12, color: T.textSoft }}>{s}</button>
          ))}
        </div>
      )}

      <div style={{ display: "flex", gap: 8 }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") send(); }}
          style={{ ...inputStyle, flex: 1, padding: "11px 14px" }} placeholder="Ask FJ AI about your day…" />
        <button className="fj-btn" onClick={() => send()} disabled={loading || !input.trim()} style={{ background: T.accent, border: "none", borderRadius: 9, padding: "0 16px", color: "#171310" }}>
          <Send size={15} />
        </button>
      </div>
    </div>
  );
}
