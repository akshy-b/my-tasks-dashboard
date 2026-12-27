"use client";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { FiAlertCircle, FiCalendar, FiCheck, FiCheckCircle, FiEdit2, FiFolder, FiPlus, FiTrash2, FiX } from "react-icons/fi";
import { friendlyError } from "@/context/AuthContext";
import { checklistStats, dateLabel, getStats, isOverdue, MAX_CHECKLIST_ITEMS, PRIORITIES, PROJECT_COLORS, STATUSES, type Project, type ProjectDraft, type Task, type TaskDraft, type Status } from "@/lib/domain";

export function Brand() { return <span className="brand"><span className="logo-mark"><FiCheck size={22}/></span><strong>TaskFlow</strong></span>; }
export function Empty({ title, description, action }: { title: string; description: string; action?: ReactNode }) { return <div className="empty"><div className="empty-icon"><FiFolder/></div><h3>{title}</h3><p>{description}</p>{action}</div>; }
export function Progress({ value, color = "violet" }: { value: number; color?: string }) { return <div className="progress-track" role="progressbar" aria-label="Completion" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}><div className={"progress-fill color-" + color} style={{ width: value + "%" }}/></div>; }
export function PriorityBadge({ value }: { value: Task["priority"] }) { return <span className={"priority-badge priority-" + value.toLowerCase()}><span/>{value}</span>; }
export function StatusBadge({ value }: { value: Status }) { return <span className={"status-badge status-" + value.replace(" ", "-").toLowerCase()}><span/>{value === "Todo" ? "To do" : value}</span>; }
export function DueBadge({ task }: { task: Task }) { return <span className={"due-label" + (isOverdue(task) ? " overdue" : "")}><FiCalendar size={13}/>{task.dueDate ? dateLabel(task.dueDate) : "No date"}{isOverdue(task) && <span className="sr-only"> (overdue)</span>}</span>; }
export function ProjectGlyph({ color }: { color: string }) { return <span className={"project-glyph color-" + color}><FiFolder size={19}/></span>; }

export function Dialog({ title, description, close, children }: { title: string; description?: string; close(): void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = ref.current; if (dialog && !dialog.open) dialog.showModal(); return () => { if (dialog?.open) dialog.close(); }; }, []);
  return <dialog className="dialog" ref={ref} onCancel={e => { e.preventDefault(); close(); }} onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="dialog-inner"><div className="dialog-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div><button className="icon-button" aria-label="Close dialog" type="button" onClick={close}><FiX/></button></div>{children}</div>
  </dialog>;
}
export function ProjectEditor({ initial, onSave, close }: { initial?: Project; onSave(draft: ProjectDraft): Promise<void>; close(): void }) {
  const [draft, setDraft] = useState<ProjectDraft>({ name: initial?.name || "", description: initial?.description || "", color: initial?.color || "violet" });
  const [pending, setPending] = useState(false), [error, setError] = useState("");
  async function save(e: FormEvent) { e.preventDefault(); setPending(true); setError(""); try { await onSave(draft); close(); } catch (err) { setError(friendlyError(err)); } finally { setPending(false); } }
  return <Dialog title={initial ? "Edit project" : "New project"} description="Organize related tasks into a dedicated workspace." close={() => !pending && close()}><form className="editor-form" onSubmit={save}>
    <label>Project name<input autoFocus required maxLength={80} value={draft.name} onChange={e => setDraft(d => ({ ...d, name: e.target.value }))} placeholder="e.g. Website redesign"/></label>
    <label>Description <span className="optional">(optional)</span><textarea rows={3} maxLength={500} value={draft.description} onChange={e => setDraft(d => ({ ...d, description: e.target.value }))} placeholder="What is this project about?"/></label>
    <div className="field-label">Project color<div className="swatches">{PROJECT_COLORS.map(color => <button key={color} type="button" className={"swatch color-" + color + (draft.color === color ? " chosen" : "")} aria-label={color} aria-pressed={draft.color === color} onClick={() => setDraft(d => ({ ...d, color }))}>{draft.color === color && <FiCheck/>}</button>)}</div></div>
    {error && <p className="notice error" role="alert">{error}</p>}<div className="dialog-actions"><button type="button" className="button secondary" onClick={close} disabled={pending}>Cancel</button><button className="button primary" disabled={pending}>{pending ? "Saving…" : initial ? "Save changes" : "Create project"}</button></div>
  </form></Dialog>;
}
export function TaskEditor({ initial, preferredProject, preferredStatus, projects, onSave, close }: { initial?: Task; preferredProject?: string; preferredStatus?: Status; projects: Project[]; onSave(draft: TaskDraft): Promise<void>; close(): void }) {
  const options = projects.filter(p => !p.deleting);
  const [draft, setDraft] = useState<TaskDraft>({ projectId: initial?.projectId || preferredProject || options[0]?.id || "", title: initial?.title || "", description: initial?.description || "", status: initial?.status || preferredStatus || "Todo", priority: initial?.priority || "Medium", dueDate: initial?.dueDate || "", checklist: initial?.checklist || [] });
  const [step, setStep] = useState("");
  const steps = checklistStats(draft.checklist);
  function addStep() { const text = step.trim(); if (!text || draft.checklist.length >= MAX_CHECKLIST_ITEMS) return; setDraft(d => ({ ...d, checklist: [...d.checklist, { id: globalThis.crypto.randomUUID(), text, done: false }] })); setStep(""); }
  const [pending, setPending] = useState(false), [error, setError] = useState("");
  async function save(e: FormEvent) { e.preventDefault(); setPending(true); setError(""); try { await onSave(draft); close(); } catch (err) { setError(friendlyError(err)); } finally { setPending(false); } }
  return <Dialog title={initial ? "Edit task" : "New task"} description="Give your task a clear title, priority and deadline." close={() => !pending && close()}><form className="editor-form" onSubmit={save}>
    <label>Task title<input autoFocus required maxLength={120} value={draft.title} onChange={e => setDraft(d => ({ ...d, title: e.target.value }))} placeholder="What needs to be done?"/></label>
    <label>Project<select required disabled={!!initial} value={draft.projectId} onChange={e => setDraft(d => ({ ...d, projectId: e.target.value }))}>{options.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
    <label>Description <span className="optional">(optional)</span><textarea rows={3} maxLength={1000} value={draft.description} onChange={e => setDraft(d => ({ ...d, description: e.target.value }))} placeholder="Add context or details…"/></label>
    <div className="form-grid"><label>Status<select value={draft.status} onChange={e => setDraft(d => ({ ...d, status: e.target.value as Status }))}>{STATUSES.map(status => <option key={status}>{status}</option>)}</select></label><label>Priority<select value={draft.priority} onChange={e => setDraft(d => ({ ...d, priority: e.target.value as TaskDraft["priority"] }))}>{PRIORITIES.map(priority => <option key={priority}>{priority}</option>)}</select></label></div>
    <label>Due date <span className="optional">(optional)</span><input type="date" value={draft.dueDate} onChange={e => setDraft(d => ({ ...d, dueDate: e.target.value }))}/></label>
    <section className="checklist-editor" aria-label="Task checklist">
      <div className="checklist-heading"><strong>Checklist</strong><span>{steps.done}/{steps.total} complete</span></div>
      {steps.total > 0 && <Progress value={steps.percent}/>}
      <div className="checklist-items">{draft.checklist.map(item => <div className="checklist-item" key={item.id}><input type="checkbox" aria-label={"Complete checklist item " + item.text} checked={item.done} onChange={e => setDraft(d => ({ ...d, checklist: d.checklist.map(current => current.id === item.id ? { ...current, done: e.target.checked } : current) }))}/><input aria-label={"Edit checklist item " + item.text} className={item.done ? "checked-step" : ""} maxLength={150} value={item.text} onChange={e => setDraft(d => ({ ...d, checklist: d.checklist.map(current => current.id === item.id ? { ...current, text: e.target.value } : current) }))}/><button type="button" className="icon-button delete-icon" aria-label={"Remove checklist item " + item.text} onClick={() => setDraft(d => ({ ...d, checklist: d.checklist.filter(current => current.id !== item.id) }))}><FiTrash2/></button></div>)}</div>
      {steps.total < MAX_CHECKLIST_ITEMS && <div className="checklist-add"><input aria-label="New checklist item" placeholder="Add a step…" maxLength={150} value={step} onChange={e => setStep(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addStep(); } }}/><button type="button" className="button secondary small" onClick={addStep} disabled={!step.trim()}><FiPlus/> Add step</button></div>}
    </section>
    {error && <p className="notice error" role="alert">{error}</p>}<div className="dialog-actions"><button type="button" className="button secondary" onClick={close} disabled={pending}>Cancel</button><button className="button primary" disabled={pending || !options.length}>{pending ? "Saving…" : initial ? "Save changes" : "Create task"}</button></div>
  </form></Dialog>;
}
export function Confirm({ title, description, label = "Delete", onConfirm, close }: { title: string; description: string; label?: string; onConfirm(): Promise<void> | void; close(): void }) {
  const [pending, setPending] = useState(false), [error, setError] = useState("");
  async function confirm() { setPending(true); setError(""); try { await onConfirm(); close(); } catch (err) { setError(friendlyError(err)); } finally { setPending(false); } }
  return <Dialog title={title} description={description} close={() => !pending && close()}><div className="confirm-warning"><FiAlertCircle/> This action changes the current workspace.</div>{error && <p className="notice error" role="alert">{error}</p>}<div className="dialog-actions"><button className="button secondary" onClick={close} disabled={pending}>Cancel</button><button className="button danger" onClick={confirm} disabled={pending}>{pending ? "Please wait…" : label}</button></div></Dialog>;
}
export type TaskActions = { edit(task: Task): void; remove(task: Task): void; status(task: Task, status: Status): Promise<void> };
function StatusSelect({ task, actions }: { task: Task; actions: TaskActions }) {
  const [pending, setPending] = useState(false);
  return <select className={"status-select status-" + task.status.replace(" ", "-").toLowerCase()} aria-label={"Change status for " + task.title} value={task.status} disabled={pending} onChange={async e => { setPending(true); try { await actions.status(task, e.target.value as Status); } finally { setPending(false); } }}>{STATUSES.map(status => <option key={status}>{status}</option>)}</select>;
}
function ChecklistSummary({task}: {task: Task}) {
  const stats = checklistStats(task.checklist);
  return stats.total ? <span className="checklist-summary" title={stats.done + " of " + stats.total + " steps complete"}><FiCheckCircle size={12}/> {stats.done}/{stats.total} steps</span> : null;
}
export function TaskTable({ tasks, projects, actions, showProject = true }: { tasks: Task[]; projects: Project[]; actions: TaskActions; showProject?: boolean }) {
  const projectNames = new Map(projects.map(p => [p.id, p]));
  return <div className="table-scroll"><table className="task-table"><thead><tr><th scope="col">Task</th>{showProject && <th scope="col">Project</th>}<th scope="col">Priority</th><th scope="col">Due date</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead><tbody>{tasks.map(task => <tr key={task.projectId + ":" + task.id}><td data-label="Task"><div className="task-title"><button className={"complete-button" + (task.status === "Done" ? " checked" : "")} aria-label={(task.status === "Done" ? "Reopen " : "Complete ") + task.title} onClick={() => void actions.status(task, task.status === "Done" ? "Todo" : "Done")}>{task.status === "Done" && <FiCheck size={13}/>}</button><div><button className={"task-name" + (task.status === "Done" ? " finished" : "")} onClick={() => actions.edit(task)}>{task.title}</button>{task.description && <p className="task-desc">{task.description}</p>}<ChecklistSummary task={task}/></div></div></td>{showProject && <td data-label="Project"><span className="project-name-inline"><span className={"project-dot color-" + (projectNames.get(task.projectId)?.color || "violet")}/>{projectNames.get(task.projectId)?.name || "Project"}</span></td>}<td data-label="Priority"><PriorityBadge value={task.priority}/></td><td data-label="Due date"><DueBadge task={task}/></td><td data-label="Status"><StatusSelect task={task} actions={actions}/></td><td className="row-actions"><button className="icon-button" title="Edit task" aria-label={"Edit " + task.title} onClick={() => actions.edit(task)}><FiEdit2/></button><button className="icon-button delete-icon" title="Delete task" aria-label={"Delete " + task.title} onClick={() => actions.remove(task)}><FiTrash2/></button></td></tr>)}</tbody></table></div>;
}
export function Board({ tasks, projects, actions, onAdd }: { tasks: Task[]; projects: Project[]; actions: TaskActions; onAdd(status: Status): void }) {
  const name = new Map(projects.map(p => [p.id, p.name]));
  const [over, setOver] = useState<Status | null>(null);
  return <div className="board">{STATUSES.map(status => <section key={status} className={"board-column" + (over === status ? " drag-over" : "")} onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; setOver(status); }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }} onDrop={e => { e.preventDefault(); setOver(null); try { const item = JSON.parse(e.dataTransfer.getData("application/taskflow") || "{}"); const task = tasks.find(t => t.id === item.id && t.projectId === item.projectId); if (task) void actions.status(task, status); } catch { /* Ignore a drop from outside TaskFlow. */ } }}>
    <div className="board-heading"><StatusBadge value={status}/><span className="count-badge">{tasks.filter(t => t.status === status).length}</span><button className="icon-button" aria-label={"Add " + status + " task"} onClick={() => onAdd(status)}><FiPlus/></button></div>
    <div className="board-cards">{tasks.filter(t => t.status === status).map(task => <article key={task.projectId + ":" + task.id} className="board-card" draggable onDragStart={e => { e.dataTransfer.setData("application/taskflow", JSON.stringify({ id: task.id, projectId: task.projectId })); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => setOver(null)}><p className="board-project">{name.get(task.projectId)}</p><button className="task-name" onClick={() => actions.edit(task)}>{task.title}</button>{task.description && <p className="board-description">{task.description}</p>}<ChecklistSummary task={task}/><div className="board-meta"><PriorityBadge value={task.priority}/><DueBadge task={task}/></div><div className="board-action"><StatusSelect task={task} actions={actions}/><button className="icon-button" aria-label={"Edit " + task.title} onClick={() => actions.edit(task)}><FiEdit2/></button><button className="icon-button delete-icon" aria-label={"Delete " + task.title} onClick={() => actions.remove(task)}><FiTrash2/></button></div></article>)}</div>
    <button className="board-add" onClick={() => onAdd(status)}><FiPlus/> Add task</button>
  </section>)}</div>;
}
export function CompactTask({ task, project, onClick }: { task: Task; project?: Project; onClick(): void }) { return <button className="compact-task" onClick={onClick}><span className={"compact-task-icon " + (task.status === "Done" ? "complete" : isOverdue(task) ? "late" : "")}>{task.status === "Done" ? <FiCheckCircle/> : <FiCalendar/>}</span><span className="compact-text"><strong>{task.title}</strong><small>{project?.name || "Project"}</small></span><DueBadge task={task}/></button>; }
export function ProjectProgress({ project, tasks }: { project: Project; tasks: Task[] }) { const stats = getStats(tasks.filter(t => t.projectId === project.id)); return <div className="project-progress"><div><span>Progress</span><strong>{stats.completion}%</strong></div><Progress value={stats.completion} color={project.color}/><small>{stats.done} of {stats.total} tasks completed</small></div>; }
