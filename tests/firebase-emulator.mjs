/* Integration tests run only against the LOCAL Firebase Emulator Suite.
 * Use: firebase emulators:exec --only auth,firestore --project demo-taskflow "node tests/firebase-emulator.mjs"
 */
import assert from "node:assert/strict";
import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile, deleteUser } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, getDocs, collection, query, where, updateDoc, deleteDoc, onSnapshot, terminate, serverTimestamp } from "firebase/firestore";

const projectId = "demo-taskflow";
const config = { apiKey:"demo-key", projectId, authDomain:projectId + ".firebaseapp.com", appId:"1:123456789:web:demo" };
function client(name) {
  const app = initializeApp(config, name);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", {disableWarnings:true});
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  return {app, auth, db};
}
const uid = Date.now().toString(36);
const a = client("qa-a-" + uid), b = client("qa-b-" + uid), viewer = client("qa-viewer-" + uid);
const emailA = "qa-a-" + uid + "@example.com", emailB = "qa-b-" + uid + "@example.com";
const password = "DemoOnlyPass123!";
const projectPath = "qa-" + uid;
let stop;
async function denied(promise) { await assert.rejects(promise, err => err?.code === "permission-denied"); }
try {
  const userA = (await createUserWithEmailAndPassword(a.auth, emailA, password)).user;
  await updateProfile(userA,{displayName:"QA A"});
  const userB = (await createUserWithEmailAndPassword(b.auth,emailB,password)).user;
  await signOut(a.auth);
  await signInWithEmailAndPassword(a.auth,emailA,password);
  assert.equal(a.auth.currentUser.uid,userA.uid);
  assert.equal(a.auth.currentUser.displayName,"QA A");
  console.log("PASS: account signup, name update, sign-out and login");
  const project = doc(a.db,"projects",projectPath);
  const task = doc(a.db,"projects",projectPath,"tasks","task-1");
  await setDoc(project,{name:"QA Workspace", userId:userA.uid, description:"",color:"violet",createdAt:serverTimestamp()});
  await setDoc(task,{title:"QA Task",description:"",status:"Todo",priority:"High",dueDate:"2026-12-31",checklist:[{id:"one",text:"Verify",done:false}],createdAt:serverTimestamp()});
  assert.equal((await getDoc(task)).data().title,"QA Task");
  assert.equal((await getDocs(query(collection(b.db,"projects"),where("userId","==",userB.uid)))).size,0);
  await denied(getDoc(doc(b.db,"projects",projectPath)));
  await denied(getDoc(doc(b.db,"projects",projectPath,"tasks","task-1")));
  await denied(getDocs(collection(b.db,"projects",projectPath,"tasks")));
  await denied(setDoc(doc(b.db,"projects","forged-"+uid),{name:"Forbidden",userId:userA.uid}));
  await denied(updateDoc(doc(b.db,"projects",projectPath,"tasks","task-1"),{status:"Done"}));
  await denied(updateDoc(project,{userId:userB.uid}));
  await denied(updateDoc(task,{checklist:[{id:"bad",text:"",done:true}]}));
  console.log("PASS: owner-only projects/tasks, forged ownership and malformed checklist rejected");
  await signInWithEmailAndPassword(viewer.auth,emailA,password);
  const updateSeen = new Promise((resolve,reject) => {
    const timeout = setTimeout(()=>reject(new Error("Realtime update not received")),10000);
    stop = onSnapshot(doc(viewer.db,"projects",projectPath,"tasks","task-1"),snap => {
      if(snap.data()?.status === "Done"){clearTimeout(timeout);resolve();}
    }, err=>{clearTimeout(timeout);reject(err);});
  });
  await updateDoc(task,{status:"Done",checklist:[{id:"one",text:"Verify",done:true}],completedAt:serverTimestamp()});
  await updateSeen;
  console.log("PASS: realtime synchronization to second signed-in client");
  stop?.(); stop=undefined;
  await deleteDoc(task); await deleteDoc(project);
  await signOut(viewer.auth);
  await deleteUser(a.auth.currentUser); await deleteUser(b.auth.currentUser);
  console.log("PASS: QA data and accounts removed");
} finally {
  stop?.();
  for(const c of [a,b,viewer]){await terminate(c.db); await deleteApp(c.app);}
}
