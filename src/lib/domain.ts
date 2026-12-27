export const STATUSES = ["Todo", "In Progress", "Done"] as const;
export const PRIORITIES = ["Low", "Medium", "High"] as const;
export const PROJECT_COLORS = ["violet", "teal", "blue", "orange", "rose"] as const;
export type Status = (typeof STATUSES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type ProjectColor = (typeof PROJECT_COLORS)[number];
export type ProjectDraft = { name: string; description: string; color: ProjectColor };
export type ChecklistItem = { id: string; text: string; done: boolean };
export const MAX_CHECKLIST_ITEMS = 10;
export type TaskDraft = { projectId: string; title: string; description: string; status: Status; priority: Priority; dueDate: string; checklist: ChecklistItem[] };
export type Project = ProjectDraft & { id: string; createdAt: number; updatedAt: number; deleting?: boolean };
export type Task = TaskDraft & { id: string; createdAt: number; updatedAt: number; completedAt: number | null };
export type WorkspaceData = { projects: Project[]; tasks: Task[] };
export type TaskFilter = { search?: string; project?: string; status?: string; priority?: string; due?: string; sort?: string };

export function localDate(date = new Date()): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}
export function addDays(date: Date, days: number): Date { const result = new Date(date); result.setDate(result.getDate() + days); return result; }
export function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T12:00:00"); return Number.isFinite(date.getTime()) && localDate(date) === value;
}
export function dateLabel(date: string): string {
  return validDate(date) ? new Date(date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "No due date";
}
export function isOverdue(task: Task, today = localDate()): boolean { return task.status !== "Done" && !!task.dueDate && task.dueDate < today; }
export function getStats(tasks: Task[], today = localDate()) {
  const done = tasks.filter(t => t.status === "Done").length;
  return { total: tasks.length, done, todo: tasks.filter(t => t.status === "Todo").length, inProgress: tasks.filter(t => t.status === "In Progress").length, overdue: tasks.filter(t => isOverdue(t, today)).length, dueToday: tasks.filter(t => t.status !== "Done" && t.dueDate === today).length, completion: tasks.length ? Math.round(done / tasks.length * 100) : 0 };
}
export function weekActivity(tasks: Task[], now = new Date()) {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(now, i - 6), key = localDate(date);
    return { date: key, day: date.toLocaleDateString("en-US", { weekday: "short" }), completed: tasks.filter(t => t.status === "Done" && t.completedAt !== null && localDate(new Date(t.completedAt)) === key).length };
  });
}
const priorityOrder: Record<Priority, number> = { High: 0, Medium: 1, Low: 2 };
export function filterTasks(tasks: Task[], projects: Project[], filter: TaskFilter = {}, today = localDate()) {
  const search = (filter.search || "").trim().toLowerCase(), projectNames = new Map(projects.map(p => [p.id, p.name.toLowerCase()]));
  return tasks.filter(t => {
    if (search && ![t.title.toLowerCase(), t.description.toLowerCase(), ...(t.checklist || []).map(item => item.text.toLowerCase()), projectNames.get(t.projectId) || ""].some(s => s.includes(search))) return false;
    if (filter.project && filter.project !== "All" && t.projectId !== filter.project) return false;
    if (filter.status && filter.status !== "All" && t.status !== filter.status) return false;
    if (filter.priority && filter.priority !== "All" && t.priority !== filter.priority) return false;
    if (filter.due === "Overdue" && !isOverdue(t, today)) return false;
    if (filter.due === "Today" && (t.status === "Done" || t.dueDate !== today)) return false;
    if (filter.due === "Upcoming" && (t.status === "Done" || !t.dueDate || t.dueDate < today)) return false;
    if (filter.due === "No date" && t.dueDate) return false;
    return true;
  }).sort((a, b) => {
    if (filter.sort === "Priority") return priorityOrder[a.priority] - priorityOrder[b.priority] || a.title.localeCompare(b.title);
    if (filter.sort === "Newest") return b.createdAt - a.createdAt;
    if (filter.sort === "Title") return a.title.localeCompare(b.title);
    return (a.dueDate || "9999-99-99").localeCompare(b.dueDate || "9999-99-99") || priorityOrder[a.priority] - priorityOrder[b.priority] || a.title.localeCompare(b.title);
  });
}
export function cleanProject(draft: ProjectDraft): ProjectDraft {
  const name = draft.name.trim(), description = draft.description.trim();
  if (!name || name.length > 80) throw new Error("Enter a project name between 1 and 80 characters.");
  if (description.length > 500) throw new Error("Project description must be 500 characters or fewer.");
  if (!PROJECT_COLORS.includes(draft.color)) throw new Error("Choose a valid project color.");
  return { name, description, color: draft.color };
}
export function cleanChecklist(items: ChecklistItem[] = []): ChecklistItem[] {
  if (!Array.isArray(items) || items.length > MAX_CHECKLIST_ITEMS) throw new Error("A task can have up to 10 checklist items.");
  const seen = new Set<string>();
  return items.map(item => {
    if (!item || typeof item.id !== "string" || !item.id || item.id.length > 80 || seen.has(item.id) ||
      typeof item.text !== "string" || !item.text.trim() || item.text.trim().length > 150 || typeof item.done !== "boolean") throw new Error("Each checklist item needs a unique ID and 1–150 characters.");
    seen.add(item.id);
    return { id: item.id, text: item.text.trim(), done: item.done };
  });
}
export function normalizeChecklist(value: unknown): ChecklistItem[] {
  if (!Array.isArray(value)) return [];
  const result: ChecklistItem[] = [];
  for (const item of value.slice(0, MAX_CHECKLIST_ITEMS)) {
    try { result.push(...cleanChecklist([item]).filter(valid => !result.some(existing => existing.id === valid.id))); } catch { /* Ignore malformed legacy items. */ }
  }
  return result;
}
export function checklistStats(items: ChecklistItem[] = []) {
  const total = items.length, done = items.filter(item => item.done).length;
  return { total, done, percent: total ? Math.round(done / total * 100) : 0 };
}
export function cleanTask(draft: TaskDraft): TaskDraft {
  const title = draft.title.trim(), description = draft.description.trim();
  if (!draft.projectId) throw new Error("Choose a project.");
  if (!title || title.length > 120) throw new Error("Enter a task title between 1 and 120 characters.");
  if (description.length > 1000) throw new Error("Task description must be 1,000 characters or fewer.");
  if (!STATUSES.includes(draft.status) || !PRIORITIES.includes(draft.priority)) throw new Error("Select a valid status and priority.");
  if (draft.dueDate && !validDate(draft.dueDate)) throw new Error("Enter a valid due date.");
  return { projectId: draft.projectId, title, description, status: draft.status, priority: draft.priority, dueDate: draft.dueDate, checklist: cleanChecklist(draft.checklist) };
}
export function completionTime(nextStatus: Status, previous: Task | undefined, now: number): number | null {
  return nextStatus === "Done" ? (previous?.status === "Done" && previous.completedAt !== null ? previous.completedAt : now) : null;
}
export function timestamp(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value && typeof value === "object" && "toMillis" in value && typeof value.toMillis === "function") return value.toMillis() as number;
  return 0;
}
export function normalizeProject(id: string, data: Record<string, unknown>): Project {
  return { id, name: typeof data.name === "string" ? data.name : "Untitled project", description: typeof data.description === "string" ? data.description : "", color: PROJECT_COLORS.includes(data.color as ProjectColor) ? data.color as ProjectColor : "violet", createdAt: timestamp(data.createdAt), updatedAt: timestamp(data.updatedAt), deleting: data.deleting === true };
}
export function normalizeTask(id: string, projectId: string, data: Record<string, unknown>): Task {
  return { id, projectId, title: typeof data.title === "string" ? data.title : "Untitled task", description: typeof data.description === "string" ? data.description : "", status: STATUSES.includes(data.status as Status) ? data.status as Status : "Todo", priority: PRIORITIES.includes(data.priority as Priority) ? data.priority as Priority : "Medium", dueDate: validDate(data.dueDate) ? data.dueDate : "", checklist: normalizeChecklist(data.checklist), createdAt: timestamp(data.createdAt), updatedAt: timestamp(data.updatedAt), completedAt: data.completedAt === null || data.completedAt === undefined ? null : timestamp(data.completedAt) || null };
}
export function makeDemoWorkspace(now = new Date()): WorkspaceData {
  const at = now.getTime(), due = (n: number) => localDate(addDays(now, n));
  const projects: Project[] = [
    { id: "website", name: "Website redesign", description: "Refresh the landing page and improve the user experience.", color: "violet", createdAt: at, updatedAt: at },
    { id: "release", name: "Product release", description: "Prepare the next version for a polished launch.", color: "teal", createdAt: at, updatedAt: at },
    { id: "learning", name: "Learning & growth", description: "Build practical skills through hands-on milestones.", color: "blue", createdAt: at, updatedAt: at },
  ];
  const sample: [string, string, Status, Priority, number, number?][] = [
    ["website", "Create design system", "Done", "High", -4, -4], ["website", "Audit mobile layout", "Done", "Medium", -2, -2], ["website", "Build responsive hero section", "In Progress", "High", 0], ["website", "Review accessibility", "Todo", "Medium", 3], ["release", "Write release checklist", "Done", "Low", -5, -5], ["release", "Test authentication flow", "In Progress", "High", -2], ["release", "Prepare launch notes", "Todo", "Medium", 1], ["release", "Update onboarding screens", "Todo", "High", 4], ["learning", "Complete React exercises", "Done", "Medium", -1, -1], ["learning", "Practice Firestore queries", "In Progress", "Medium", 2], ["learning", "Read TypeScript handbook", "Todo", "Low", 6], ["learning", "Document portfolio case study", "Done", "Medium", -3, -3],
  ];
  const tasks: Task[] = sample.map(([projectId, title, status, priority, delta, completed], i) => ({ id: "demo-" + (i + 1), projectId, title, description: "", status, priority, dueDate: due(delta), checklist: i === 2 ? [{ id: "hero-1", text: "Build desktop layout", done: true }, { id: "hero-2", text: "Optimize mobile layout", done: false }, { id: "hero-3", text: "Run accessibility checks", done: false }] : i === 5 ? [{ id: "auth-1", text: "Check invalid login", done: true }, { id: "auth-2", text: "Validate password reset", done: false }] : [], createdAt: at - (8 - i % 4) * 86400000, updatedAt: at, completedAt: completed === undefined ? null : addDays(now, completed).getTime() }));
  return { projects, tasks };
}
export function exportCsv(tasks: Task[], projects: Project[]): string {
  const names = new Map(projects.map(p => [p.id, p.name]));
  const quote = (raw: string) => { const safe = /^[\s]*[=+@-]|^[\t\r]/.test(raw) ? "'" + raw : raw; return '"' + safe.replace(/"/g, '""') + '"'; };
  return [["Title", "Project", "Description", "Status", "Priority", "Due date", "Checklist completed", "Checklist total"], ...tasks.map(t => { const stats = checklistStats(t.checklist); return [t.title, names.get(t.projectId) || "", t.description, t.status, t.priority, t.dueDate, String(stats.done), String(stats.total)]; })].map(row => row.map(quote).join(",")).join("\r\n");
}
