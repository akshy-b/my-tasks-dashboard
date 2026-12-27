"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiAlertCircle, FiArrowRight, FiBarChart2, FiCalendar, FiCheckCircle, FiCheckSquare, FiChevronRight, FiCloud, FiDownload, FiEdit2, FiFolder, FiGrid, FiLogOut, FiMenu, FiMoon, FiPlus, FiRefreshCw, FiSettings, FiSun, FiTrash2, FiX } from "react-icons/fi";
import { friendlyError, useAuth } from "@/context/AuthContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { exportCsv, type Project, type Status, type Task } from "@/lib/domain";
import { AnalyticsView, CalendarView, DashboardView, ProjectBack, ProjectsView, TasksView } from "./WorkspaceViews";
import AccountSettings from "./AccountSettings";
import { Brand, Confirm, Empty, ProjectEditor, TaskEditor, type TaskActions } from "./WorkspaceUI";

export type Screen = "dashboard" | "projects" | "project" | "tasks" | "calendar" | "analytics" | "settings";
type Modal = { type: "project"; project?: Project } | { type: "task"; task?: Task; projectId?: string; status?: Status } | { type: "deleteProject"; project: Project } | { type: "deleteTask"; task: Task } | { type: "reset" } | null;
const navigation = [
  { route: "/dashboard", screen: "dashboard", label: "Overview", icon: FiGrid },
  { route: "/projects", screen: "projects", label: "Projects", icon: FiFolder },
  { route: "/tasks", screen: "tasks", label: "All tasks", icon: FiCheckSquare },
  { route: "/calendar", screen: "calendar", label: "Calendar", icon: FiCalendar },
  { route: "/analytics", screen: "analytics", label: "Analytics", icon: FiBarChart2 },
  { route: "/settings", screen: "settings", label: "Settings", icon: FiSettings },
] as const;
const titles: Record<Screen, [string, string]> = {
  dashboard: ["Overview", "A clear view of your work and priorities."],
  projects: ["Projects", "Organize your work into focused projects."],
  project: ["Project", "Manage the tasks and milestones in this project."],
  tasks: ["All tasks", "Search, organize, and track everything on your plate."],
  calendar: ["Calendar", "Keep your deadlines and upcoming work in view."],
  analytics: ["Analytics", "Understand your progress and identify what needs attention."],
  settings: ["Settings", "Manage your workspace preferences and data."],
};
function getTheme(): "light"|"dark" { try { return localStorage.getItem("taskflow-theme") === "dark" ? "dark" : "light"; } catch { return "light"; } }
function downloadCsv(tasks: Task[], projects: Project[]) {
  const blob = new Blob(["\uFEFF" + exportCsv(tasks, projects)], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = "taskflow-tasks.csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function WorkspaceApp({ screen, projectId }: { screen: Screen; projectId?: string }) {
  const auth = useAuth(), workspace = useWorkspace(), router = useRouter();
  const [modal, setModal] = useState<Modal>(null);
  const [toast, setToast] = useState<{ message: string; type: "success"|"error" } | null>(null);
  const [sidebar, setSidebar] = useState(false);
  const [theme, setTheme] = useState<"light"|"dark">(getTheme);
  const [signingOut, setSigningOut] = useState(false);
  const isDemo = auth.mode === "demo";
  const syncLabels = { local: "Demo mode", connecting: "Connecting…", syncing: "Syncing…", synced: "Live sync", cached: "Cached data", error: "Sync error" };
  const syncLabel = syncLabels[workspace.syncStatus];
  const project = projectId ? workspace.projects.find(p => p.id === projectId) : undefined;
  const displayName = isDemo ? "Demo workspace" : auth.user?.displayName || auth.user?.email?.split("@")[0] || "My workspace";
  const initial = isDemo ? "D" : displayName.slice(0,1).toUpperCase();
  const notify = (message: string, type: "success"|"error" = "success") => setToast({ message, type });
  useEffect(() => { if (!auth.loading && auth.mode === "signed-out") router.replace("/"); }, [auth.loading, auth.mode, router]);
  useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem("taskflow-theme", theme); } catch {} }, [theme]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(null), 4500); return () => clearTimeout(timer); }, [toast]);
  const close = () => setModal(null);
  const addProject = () => setModal({ type: "project" });
  const addTask = (status?: Status) => { if (!workspace.projects.some(p => !p.deleting)) { addProject(); return; } setModal({ type: "task", projectId: projectId && !project?.deleting ? projectId : undefined, status }); };
  const editTask = (task: Task) => setModal({ type: "task", task });
  const actions: TaskActions = { edit: editTask, remove: task => setModal({ type: "deleteTask", task }), status: async (task, status) => { try { await workspace.changeStatus(task, status); notify("Task updated"); } catch (err) { notify(friendlyError(err), "error"); } } };
  async function logout() { setSigningOut(true); try { await auth.logout(); router.replace("/"); } catch (err) { notify(friendlyError(err), "error"); } finally { setSigningOut(false); } }
  function toggleTheme() { setTheme(t => t === "light" ? "dark" : "light"); }
  if (auth.loading || auth.mode === "signed-out") return <div className="full-loader"><Brand/><span className="spinner"/><p>Opening your workspace…</p></div>;

  let heading = titles[screen][0], subheading = titles[screen][1];
  if (screen === "project" && project) { heading = project.name; subheading = project.description || "Manage tasks and track progress in this project."; }
  let content: ReactNode;
  if (workspace.loading) content = <div className="loading-panel"><span className="spinner"/><p>Loading your projects and tasks…</p></div>;
  else if (screen === "dashboard") content = <DashboardView projects={workspace.projects} tasks={workspace.tasks} openTask={editTask} newProject={addProject}/>;
  else if (screen === "projects") content = <ProjectsView projects={workspace.projects} tasks={workspace.tasks} edit={p => setModal({ type: "project", project: p })} remove={p => setModal({ type: "deleteProject", project: p })} create={addProject}/>;
  else if (screen === "project" && !project) content = <section className="panel"><Empty title="Project not found" description="It may have been deleted or you may not have access." action={<Link className="button secondary" href="/projects">Back to projects</Link>}/></section>;
  else if (screen === "tasks" || screen === "project") content = <TasksView key={projectId || "all"} projects={workspace.projects} tasks={workspace.tasks} actions={actions} projectId={projectId} create={addTask}/>;
  else if (screen === "calendar") content = <CalendarView projects={workspace.projects} tasks={workspace.tasks} openTask={editTask}/>;
  else if (screen === "analytics") content = <AnalyticsView projects={workspace.projects} tasks={workspace.tasks}/>;
  else content = <div className="settings-grid"><section className="panel"><div className="panel-heading"><div><h2>Workspace</h2><p>Your current connection</p></div></div><div className="setting-row"><div><strong>{isDemo ? "Local demo" : "Firebase account"}</strong><p>{isDemo ? "Sample data stays on this device. Nothing is written to Firebase." : auth.user?.email}</p></div><span className={"state-chip sync-" + workspace.syncStatus}><span/>{syncLabel}</span></div><div className="setting-row"><div><strong>Appearance</strong><p>Choose light or dark mode.</p></div><button className="button secondary small" onClick={toggleTheme}>{theme === "light" ? <FiMoon/> : <FiSun/>}{theme === "light" ? "Dark mode" : "Light mode"}</button></div></section><section className="panel"><div className="panel-heading"><div><h2>Data</h2><p>Manage and export your task list.</p></div></div><div className="setting-row"><div><strong>Export tasks</strong><p>Download all tasks as a CSV spreadsheet.</p></div><button className="button secondary small" onClick={() => { downloadCsv(workspace.tasks, workspace.projects); notify("CSV export started"); }}><FiDownload/> Export CSV</button></div>{isDemo && <div className="setting-row"><div><strong>Reset demo workspace</strong><p>Restore the sample projects and remove demo changes.</p></div><button className="button danger-outline small" onClick={() => setModal({ type: "reset" })}><FiRefreshCw/> Reset</button></div>}<div className="setting-row"><div><strong>{isDemo ? "Exit demo" : "Sign out"}</strong><p>{isDemo ? "Return to the sign-in screen." : "End this session on this device."}</p></div><button className="button secondary small" onClick={logout} disabled={signingOut}><FiLogOut/>{signingOut ? "Leaving…" : "Sign out"}</button></div></section>{!isDemo && <AccountSettings key={auth.user?.uid}/>}</div>;

  return <div className="workspace-layout">
    {sidebar && <button className="sidebar-overlay" aria-label="Close navigation" onClick={() => setSidebar(false)}/>}
    <aside className={"sidebar" + (sidebar ? " sidebar-open" : "")}>
      <Link href="/dashboard" className="sidebar-brand" onClick={() => setSidebar(false)}><Brand/></Link>
      <div className="workspace-switch"><span className="workspace-avatar">{initial}</span><div><strong>{displayName}</strong><small>{isDemo ? "Personal demo" : "Personal workspace"}</small></div></div>
      <p className="sidebar-label">WORKSPACE</p><nav aria-label="Workspace navigation">{navigation.slice(0,5).map(item => <Link key={item.screen} href={item.route} onClick={() => setSidebar(false)} aria-current={screen === item.screen || (screen === "project" && item.screen === "projects") ? "page" : undefined} className={(screen === item.screen || (screen === "project" && item.screen === "projects")) ? "nav-link active" : "nav-link"}><item.icon size={18}/><span>{item.label}</span>{(screen === item.screen || (screen === "project" && item.screen === "projects")) && <span className="nav-active-mark"/>}</Link>)}</nav>
      <p className="sidebar-label project-label">PROJECTS <button className="sidebar-icon" aria-label="Create project" onClick={addProject}><FiPlus/></button></p><div className="sidebar-projects">{workspace.projects.slice(0,5).map(p => <Link href={"/projects/" + encodeURIComponent(p.id)} key={p.id} onClick={() => setSidebar(false)} className={"sidebar-project" + (projectId === p.id ? " selected" : "")}><span className={"project-dot color-" + p.color}/><span>{p.name}</span></Link>)}{!workspace.projects.length && <button className="sidebar-project" onClick={addProject}><FiPlus/> New project</button>}</div>
      <div className="sidebar-bottom"><Link className={"nav-link" + (screen === "settings" ? " active" : "")} href="/settings" onClick={() => setSidebar(false)}><FiSettings size={18}/> Settings</Link><button className="nav-link" onClick={toggleTheme}>{theme === "light" ? <FiMoon size={18}/> : <FiSun size={18}/>} {theme === "light" ? "Dark mode" : "Light mode"}</button><div className="sidebar-divider"/><button className="nav-link" onClick={logout} disabled={signingOut}><FiLogOut size={18}/> {signingOut ? "Leaving…" : isDemo ? "Exit demo" : "Sign out"}</button><div className="sidebar-caption">TaskFlow · by Akshy B</div></div>
    </aside>
    <main className="workspace-main">
      <header className="topbar"><div className="breadcrumb"><button className="icon-button menu-button" onClick={() => setSidebar(true)} aria-label="Open navigation"><FiMenu/></button><span className="breadcrumb-root">Workspace</span><FiChevronRight className="breadcrumb-chevron"/><strong>{screen === "project" ? "Projects" : heading}</strong></div><div className="topbar-actions"><span role="status" aria-label={"Workspace connection: " + syncLabel} className={"connection-badge sync-" + workspace.syncStatus + (isDemo ? " demo" : "")}>{isDemo ? <span className="connection-dot"/> : <FiCloud/>}{syncLabel}</span><button className="icon-button theme-icon" aria-label="Toggle appearance" onClick={toggleTheme}>{theme === "light" ? <FiMoon/> : <FiSun/>}</button><span className="user-avatar" aria-label={displayName}>{initial}</span></div></header>
      <div className="page-content">
        {screen === "project" && <ProjectBack/>}
        <div className="page-heading"><div><p className="date-kicker">{screen === "dashboard" ? new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) : screen === "project" ? "PROJECT WORKSPACE" : ""}</p><h1>{heading}</h1><p>{subheading}</p></div><div className="heading-actions">{screen === "project" && project && <><button className="icon-button bordered" aria-label="Edit project" onClick={() => setModal({ type: "project", project })} disabled={project.deleting}><FiEdit2/></button><button className="icon-button bordered delete-icon" aria-label="Delete project" onClick={() => setModal({ type: "deleteProject", project })}><FiTrash2/></button></>}{screen === "projects" ? <button className="button primary" onClick={addProject}><FiPlus/> New project</button> : screen !== "settings" && <button className="button primary" onClick={() => addTask()} disabled={!!project?.deleting}><FiPlus/> New task</button>}</div></div>
        {isDemo && screen === "dashboard" && <div className="demo-banner"><span className="demo-banner-icon"><FiGrid/></span><div><strong>You are exploring a demo workspace</strong><p>Try creating, editing, and organizing these sample tasks. Everything stays on this device.</p></div><Link href="/settings" className="text-link">Demo settings <FiArrowRight/></Link></div>}
        {workspace.error && <div className="notice error workspace-error" role="alert"><FiAlertCircle/><span>{workspace.error}</span><button className="text-link" onClick={workspace.retry}>Retry</button></div>}
        {content}
      </div>
    </main>
    {modal?.type === "project" && <ProjectEditor initial={modal.project} close={close} onSave={async draft => { await workspace.saveProject(draft, modal.project?.id); notify(modal.project ? "Project updated" : "Project created"); }}/>}
    {modal?.type === "task" && <TaskEditor initial={modal.task} preferredProject={modal.projectId} preferredStatus={modal.status} projects={workspace.projects} close={close} onSave={async draft => { await workspace.saveTask(draft, modal.task); notify(modal.task ? "Task updated" : "Task created"); }}/>}
    {modal?.type === "deleteTask" && <Confirm title="Delete task?" description={'"' + modal.task.title + '" will be permanently removed from this project.'} close={close} onConfirm={async () => { await workspace.deleteTask(modal.task); notify("Task deleted"); }}/>}
    {modal?.type === "deleteProject" && <Confirm title="Delete project?" description={'"' + modal.project.name + '" and every task inside it will be permanently removed.'} close={close} onConfirm={async () => { await workspace.deleteProject(modal.project.id); notify("Project deleted"); if (screen === "project") router.replace("/projects"); }}/>}
    {modal?.type === "reset" && <Confirm title="Reset the demo?" description="Your demo changes will be replaced by the original sample workspace. Cloud data is not affected." label="Reset demo" close={close} onConfirm={() => { workspace.resetDemo(); notify("Demo reset"); }}/>}
    {toast && <div className={"toast toast-" + toast.type} role={toast.type === "error" ? "alert" : "status"}>{toast.type === "success" ? <FiCheckCircle/> : <FiAlertCircle/>}<span>{toast.message}</span><button className="icon-button" aria-label="Dismiss notification" onClick={() => setToast(null)}><FiX/></button></div>}
  </div>;
}
