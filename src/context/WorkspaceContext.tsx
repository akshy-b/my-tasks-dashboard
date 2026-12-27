"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { collection, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, doc, getDocs, writeBatch, serverTimestamp, type Unsubscribe } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth, friendlyError, type AuthMode } from "@/context/AuthContext";
import { cleanProject, cleanTask, completionTime, makeDemoWorkspace, normalizeProject, normalizeTask, type Project, type ProjectDraft, type Task, type TaskDraft, type WorkspaceData, type Status } from "@/lib/domain";

const DEMO_KEY = "taskflow-demo-workspace-v1";
const EMPTY: WorkspaceData = { projects: [], tasks: [] };
export type SyncStatus = "local" | "connecting" | "syncing" | "synced" | "cached" | "error";
type Workspace = WorkspaceData & {
  syncStatus: SyncStatus;
  loading: boolean; error: string; retry(): void;
  saveProject(draft: ProjectDraft, id?: string): Promise<void>;
  deleteProject(id: string): Promise<void>;
  saveTask(draft: TaskDraft, task?: Task): Promise<void>;
  deleteTask(task: Task): Promise<void>;
  changeStatus(task: Task, status: Status): Promise<void>;
  resetDemo(): void;
};
const WorkspaceContext = createContext<Workspace | undefined>(undefined);
function readDemo(): WorkspaceData {
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    if (raw) {
      const parsed: WorkspaceData = JSON.parse(raw);
      if (Array.isArray(parsed.projects) && Array.isArray(parsed.tasks)) {
        const projects = parsed.projects.map(p => normalizeProject(p.id, p));
        const ids = new Set(projects.map(p => p.id));
        const tasks = parsed.tasks.filter(t => ids.has(t.projectId)).map(t => normalizeTask(t.id, t.projectId, t));
        return { projects, tasks };
      }
    }
  } catch { /* Seed an isolated workspace if local storage is inaccessible or malformed. */ }
  return makeDemoWorkspace();
}
function randomId() { return globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36); }

function SessionWorkspace({ mode, uid, children }: { mode: AuthMode; uid: string; children: ReactNode }) {
  const [data, setData] = useState<WorkspaceData>(() => mode === "demo" ? readDemo() : EMPTY);
  const demoRef = useRef(data);
  const [loading, setLoading] = useState(mode === "cloud");
  const [error, setError] = useState("");
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(mode === "demo" ? "local" : "connecting");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (mode !== "cloud" || !uid) return;
    let active = true;
    let projects: Project[] = [];
    let projectsReady = false;
    let projectsFailed = false;
    let projectMetadata = { fromCache: true, hasPendingWrites: false };
    const metadata = new Map<string, { fromCache: boolean; hasPendingWrites: boolean }>();
    const taskMaps = new Map<string, Task[]>();
    const subscriptions = new Map<string, Unsubscribe>();
    const pending = new Set<string>();
    const failed = new Map<string, string>();
    function publish() {
      if (!active) return;
      const tasks = projects.flatMap(p => taskMaps.get(p.id) || []);
      setData({ projects, tasks });
      setLoading(!projectsReady || pending.size > 0);
      const snapshots = [projectMetadata, ...metadata.values()];
      setSyncStatus(projectsFailed || failed.size ? "error" : !projectsReady || pending.size ? "connecting" : snapshots.some(m => m.hasPendingWrites) ? "syncing" : snapshots.some(m => m.fromCache) ? "cached" : "synced");
      setError(projectsFailed ? "Unable to load projects. Check your connection or Firebase permissions." : Array.from(failed.values()).join(" "));
    }
    const stop = onSnapshot(query(collection(db, "projects"), where("userId", "==", uid)), { includeMetadataChanges: true }, snap => {
      if (!active) return;
      projectMetadata = snap.metadata;
      projects = snap.docs.map(d => normalizeProject(d.id, d.data())).sort((a, b) => b.createdAt - a.createdAt);
      projectsReady = true; projectsFailed = false;
      const wanted = new Set(projects.map(p => p.id));
      // Local optimistic project snapshots may arrive before the create is committed.
      // Child collection rules read the parent document on the server, so only start
      // a new child listener after its parent has no pending writes.
      const uncommitted = new Set(snap.docs.filter(d => d.metadata.hasPendingWrites).map(d => d.id));
      for (const [id, unsubscribe] of subscriptions) if (!wanted.has(id)) {
        unsubscribe(); subscriptions.delete(id); taskMaps.delete(id); pending.delete(id); failed.delete(id); metadata.delete(id);
      }
      for (const project of projects) {
        if (subscriptions.has(project.id) || uncommitted.has(project.id)) continue;
        const id = project.id;
        pending.add(id);
        subscriptions.set(id, onSnapshot(collection(db, "projects", id, "tasks"), { includeMetadataChanges: true }, tasksSnap => {
          if (!active || !subscriptions.has(id)) return;
          metadata.set(id, tasksSnap.metadata);
          taskMaps.set(id, tasksSnap.docs.map(d => normalizeTask(d.id, id, d.data())));
          pending.delete(id); failed.delete(id); publish();
        }, err => { if (!active) return; pending.delete(id); failed.set(id, "Some tasks could not be loaded: " + friendlyError(err)); publish(); }));
      }
      publish();
    }, () => { projectsReady = true; projectsFailed = true; pending.clear(); publish(); });
    return () => { active = false; stop(); subscriptions.forEach(unsubscribe => unsubscribe()); };
  }, [mode, uid, revision]);

  function updateDemo(next: WorkspaceData) {
    demoRef.current = next; setData(next);
    try { localStorage.setItem(DEMO_KEY, JSON.stringify(next)); setError(""); }
    catch { setError("Browser storage is unavailable. Demo changes will last only for this session."); }
  }
  const source = () => mode === "demo" ? demoRef.current : data;
  const requireProject = (id: string, allowDeleting = false) => {
    const project = source().projects.find(p => p.id === id);
    if (!project) throw new Error("Project not found or no longer available.");
    if (project.deleting && !allowDeleting) throw new Error("This project is being deleted. Retry deletion from Projects.");
    return project;
  };
  const requireMode = () => { if (mode === "signed-out") throw new Error("Sign in to manage tasks."); };

  async function saveProject(draft: ProjectDraft, id?: string) {
    requireMode(); const clean = cleanProject(draft); const now = Date.now();
    if (id) requireProject(id);
    if (mode === "demo") {
      const current = demoRef.current;
      updateDemo({ ...current, projects: id ? current.projects.map(p => p.id === id ? { ...p, ...clean, updatedAt: now } : p) : [...current.projects, { ...clean, id: randomId(), createdAt: now, updatedAt: now }] });
      return;
    }
    if (id) await updateDoc(doc(db, "projects", id), { ...clean, updatedAt: serverTimestamp() });
    else await addDoc(collection(db, "projects"), { ...clean, userId: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  }
  async function removeProject(id: string) {
    requireMode(); requireProject(id, true);
    if (mode === "demo") {
      const current = demoRef.current;
      updateDemo({ projects: current.projects.filter(p => p.id !== id), tasks: current.tasks.filter(t => t.projectId !== id) }); return;
    }
    const projectRef = doc(db, "projects", id);
    // Marking a project prevents new tasks under the provided rules while its subcollection is cleared.
    await updateDoc(projectRef, { deleting: true, updatedAt: serverTimestamp() });
    const tasks = await getDocs(collection(db, "projects", id, "tasks"));
    for (let i = 0; i < tasks.docs.length; i += 20) {
      const batch = writeBatch(db); tasks.docs.slice(i, i + 20).forEach(t => batch.delete(t.ref)); await batch.commit();
    }
    await deleteDoc(projectRef);
  }
  async function saveTask(draft: TaskDraft, task?: Task) {
    requireMode(); const clean = cleanTask(draft); requireProject(clean.projectId);
    const currentTask = task ? source().tasks.find(t => t.id === task.id && t.projectId === task.projectId) : undefined;
    if (task && !currentTask) throw new Error("This task no longer exists.");
    if (currentTask && currentTask.projectId !== clean.projectId) throw new Error("Editing does not move tasks between projects.");
    const now = Date.now(), completedAt = clean.status === "Done" && currentTask?.status === "Done" ? currentTask.completedAt : completionTime(clean.status, currentTask, now);
    if (mode === "demo") {
      const current = demoRef.current;
      const next: Task = { ...clean, id: currentTask?.id || randomId(), createdAt: currentTask?.createdAt || now, updatedAt: now, completedAt };
      updateDemo({ ...current, tasks: currentTask ? current.tasks.map(t => t.id === next.id && t.projectId === next.projectId ? next : t) : [...current.tasks, next] }); return;
    }
    const { projectId, ...fields } = clean;
    const firestoreCompletedAt = clean.status !== "Done" ? null : currentTask?.status === "Done" ? undefined : serverTimestamp();
    const payload = { ...fields, updatedAt: serverTimestamp(), ...(firestoreCompletedAt === undefined ? {} : { completedAt: firestoreCompletedAt }) };
    if (currentTask) await updateDoc(doc(db, "projects", projectId, "tasks", currentTask.id), payload);
    else await addDoc(collection(db, "projects", projectId, "tasks"), { ...payload, createdAt: serverTimestamp() });
  }
  async function removeTask(task: Task) {
    requireMode(); requireProject(task.projectId);
    if (mode === "demo") { const current = demoRef.current; updateDemo({ ...current, tasks: current.tasks.filter(t => t.id !== task.id || t.projectId !== task.projectId) }); return; }
    await deleteDoc(doc(db, "projects", task.projectId, "tasks", task.id));
  }
  async function changeStatus(task: Task, status: Status) {
    const current = source().tasks.find(t => t.id === task.id && t.projectId === task.projectId);
    if (!current) throw new Error("Task not found.");
    if (current.status === status) return;
    await saveTask({ projectId: current.projectId, title: current.title, description: current.description, priority: current.priority, dueDate: current.dueDate, checklist: current.checklist, status }, current);
  }
  function resetDemo() { if (mode === "demo") updateDemo(makeDemoWorkspace()); }
  return <WorkspaceContext.Provider value={{ ...data, loading, error, syncStatus, retry: () => { setError(""); if (mode === "cloud") setSyncStatus("connecting"); setLoading(mode === "cloud"); setRevision(r => r + 1); }, saveProject, deleteProject: removeProject, saveTask, deleteTask: removeTask, changeStatus, resetDemo }}>{children}</WorkspaceContext.Provider>;
}
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { mode, user } = useAuth();
  return <SessionWorkspace key={mode + (user?.uid || "")} mode={mode} uid={user?.uid || ""}>{children}</SessionWorkspace>;
}
export function useWorkspace() { const value = useContext(WorkspaceContext); if (!value) throw new Error("WorkspaceProvider required"); return value; }
