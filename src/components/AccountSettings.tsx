"use client";
import { useState, type FormEvent } from "react";
import { FiCheckCircle, FiMail, FiRefreshCw, FiShield, FiUser } from "react-icons/fi";
import { friendlyError, useAuth } from "@/context/AuthContext";

export default function AccountSettings() {
  const auth = useAuth();
  const [name, setName] = useState(auth.user?.displayName || "");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState<{text:string; error:boolean} | null>(null);
  if (!auth.user) return null;
  const email = auth.user.email || "";
  async function perform(action: string, fn: () => Promise<string>) {
    setBusy(action); setNotice(null);
    try { setNotice({text: await fn(), error:false}); }
    catch (err) { setNotice({text: friendlyError(err), error:true}); }
    finally { setBusy(""); }
  }
  function save(e: FormEvent) { e.preventDefault(); void perform("name", async () => { await auth.updateName(name); return "Profile updated."; }); }
  return <section className="panel account-panel">
    <div className="panel-heading"><div><h2>Account & security</h2><p>Manage your personal Firebase account.</p></div><FiShield/></div>
    <form className="profile-form" onSubmit={save}>
      <label className="field-label">Display name<span className="input-icon"><FiUser/><input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" required maxLength={60} autoComplete="name"/></span></label>
      <button className="button primary small" disabled={!!busy || !name.trim() || name.trim() === auth.user.displayName}>{busy === "name" ? "Saving…" : "Save profile"}</button>
    </form>
    <div className="setting-row"><div><strong>Email address</strong><p>{email}</p></div><span className={"state-chip " + (!auth.user.emailVerified ? "unverified-chip" : "")}>{auth.user.emailVerified ? <FiCheckCircle/> : <FiMail/>}{auth.user.emailVerified ? "Verified" : "Not verified"}</span></div>
    {!auth.user.emailVerified && <div className="verification-actions"><p>Verify your email address to confirm ownership.</p><div><button className="button secondary small" disabled={!!busy} onClick={() => void perform("verify", async () => {await auth.sendVerification(); return "Verification email sent. Open it, then select Refresh status.";})}><FiMail/> {busy === "verify" ? "Sending…" : "Send verification email"}</button><button className="button secondary small" disabled={!!busy} onClick={() => void perform("refresh", async () => (await auth.refreshProfile()) ? "Your email is verified." : "Email is not verified yet. Open the verification link first.")}><FiRefreshCw/> Refresh status</button></div></div>}
    <div className="setting-row"><div><strong>Password</strong><p>Send a secure reset link to your registered email.</p></div><button className="button secondary small" disabled={!!busy || !email} onClick={() => void perform("reset", async () => { await auth.resetPassword(email); return "Password reset email sent."; })}>{busy === "reset" ? "Sending…" : "Reset password"}</button></div>
    {notice && <p className={"notice " + (notice.error ? "error" : "success")} role={notice.error ? "alert" : "status"}>{notice.text}</p>}
  </section>;
}
