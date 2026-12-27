"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { FiArrowRight, FiCalendar, FiCheck, FiCheckCircle, FiEye, FiEyeOff, FiGrid, FiLock, FiMail, FiTrendingUp } from "react-icons/fi";
import { friendlyError, useAuth } from "@/context/AuthContext";

export default function AuthPage() {
  const { loading, mode, login, signup, enterDemo, resetPassword } = useAuth();
  const router = useRouter();
  const [view, setView] = useState<"login"|"signup"|"reset">("login");
  const [email, setEmail] = useState(""), [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false), [pending, setPending] = useState(false), [notice, setNotice] = useState(""), [error, setError] = useState("");
  useEffect(() => { if (!loading && mode !== "signed-out") router.replace("/dashboard"); }, [loading, mode, router]);
  function switchView(next: typeof view) { setView(next); setError(""); setNotice(""); setPassword(""); }
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(""); setNotice(""); setPending(true);
    try {
      if (view === "reset") { await resetPassword(email); setNotice("If this account exists, a reset email has been sent."); }
      else { await (view === "login" ? login(email, password) : signup(email, password)); router.replace("/dashboard"); }
    } catch (err) { setError(friendlyError(err)); }
    finally { setPending(false); }
  }
  return <main className="auth-layout">
    <section className="auth-art">
      <div className="auth-brand"><span className="logo-mark"><FiCheck size={26}/></span><span>TaskFlow</span></div>
      <div className="auth-story"><p className="auth-kicker">YOUR ORGANIZED WORKSPACE</p><h1>Less busywork.<br/>More progress.</h1><p>Organize your projects, stay on top of deadlines and bring clarity to your day.</p>
        <div className="auth-preview" aria-hidden="true"><div className="preview-top"><span>Project overview</span><span className="preview-dots">•••</span></div><div className="preview-stat"><span className="preview-icon"><FiTrendingUp/></span><div><small>Progress</small><strong>Work in focus</strong></div><span className="preview-bars"><i/><i/><i/><i/><i/></span></div><div className="preview-line"><span><FiCheckCircle/> Plan next milestone</span><span className="preview-pill">Done</span></div><div className="preview-line"><span><FiCalendar/> Review upcoming tasks</span><span className="preview-pill muted-pill">In progress</span></div><div className="preview-line"><span><FiGrid/> Organize project board</span><span className="preview-pill neutral-pill">To do</span></div></div>
      </div>
      <p className="auth-credit">Created by Akshy B · TaskFlow</p>
    </section>
    <section className="auth-form-side"><div className="auth-form-wrap">
      <div className="mobile-auth-brand"><span className="logo-mark"><FiCheck/></span>TaskFlow</div>
      <p className="auth-overline">PERSONAL PRODUCTIVITY</p><h2>{view === "login" ? "Welcome back" : view === "signup" ? "Create your account" : "Reset your password"}</h2>
      <p className="auth-description">{view === "login" ? "Sign in to your workspace and get back to work." : view === "signup" ? "Start a fresh workspace and keep your work in sync." : "Enter your email to request a password reset."}</p>
      {view !== "reset" && <div className="auth-tabs" aria-label="Authentication mode"><button className={view === "login" ? "selected" : ""} onClick={() => switchView("login")}>Sign in</button><button className={view === "signup" ? "selected" : ""} onClick={() => switchView("signup")}>Sign up</button></div>}
      <form onSubmit={submit} className="auth-form">
        <label>Email address<span className="input-icon"><FiMail/><input type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} required/></span></label>
        {view !== "reset" && <label>Password<span className="input-icon"><FiLock/><input type={visible ? "text" : "password"} autoComplete={view === "signup" ? "new-password" : "current-password"} placeholder={view === "signup" ? "At least 6 characters" : "Enter your password"} value={password} onChange={e => setPassword(e.target.value)} minLength={view === "signup" ? 6 : undefined} required/><button className="icon-button" type="button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(v => !v)}>{visible ? <FiEyeOff/> : <FiEye/>}</button></span></label>}
        {view === "login" && <button type="button" className="text-link forgot" onClick={() => switchView("reset")}>Forgot password?</button>}
        {notice && <p className="notice success" role="status">{notice}</p>}{error && <p className="notice error" role="alert">{error}</p>}
        <button className="button primary wide" disabled={pending || loading}>{pending ? "Please wait…" : view === "reset" ? "Send reset email" : view === "signup" ? "Create account" : "Sign in"} <FiArrowRight/></button>
        {view === "reset" && <button type="button" className="text-link" onClick={() => switchView("login")}>Back to sign in</button>}
      </form>
      <div className="auth-divider"><span/>or explore first<span/></div>
      <button className="button secondary wide" disabled={pending} onClick={() => { enterDemo(); router.replace("/dashboard"); }}>Try the interactive demo <FiArrowRight/></button>
      <p className="small-text">Demo mode uses sample data stored on this device. No account required.</p>
    </div></section>
  </main>;
}
