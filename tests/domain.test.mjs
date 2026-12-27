import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, checklistStats, cleanChecklist, cleanProject, cleanTask, completionTime, exportCsv, filterTasks, getStats, isOverdue, localDate, makeDemoWorkspace, normalizeChecklist, normalizeProject, normalizeTask, validDate, weekActivity } from "../src/lib/domain.ts";

const now = new Date(2026, 11, 27, 12);
const today = localDate(now);
const demo = makeDemoWorkspace(now);
const base = { id: "t", projectId: "p", title: "Release", description: "", status: "Todo", priority: "Medium", dueDate: today, createdAt: 1, updatedAt: 1, completedAt: null };
test("date-only deadline is not overdue until the following local day", () => {
  assert.equal(isOverdue(base, today), false);
  assert.equal(isOverdue({ ...base, dueDate: localDate(addDays(now,-1)) }, today), true);
  assert.equal(isOverdue({ ...base, status: "Done", dueDate: localDate(addDays(now,-1)) }, today), false);
  assert.equal(isOverdue({ ...base, dueDate: "" }, today), false);
});
test("date validation rejects impossible calendar dates", () => { assert.equal(validDate("2024-02-29"), true); assert.equal(validDate("2026-02-29"), false); assert.equal(validDate("2026-13-01"), false); assert.equal(validDate("not-a-date"), false); });
test("demo has consistent projects, totals, completion and overdue counts", () => {
  assert.equal(demo.projects.length, 3); assert.equal(demo.tasks.length, 12);
  const stats = getStats(demo.tasks, today);
  assert.equal(stats.done, 5); assert.equal(stats.inProgress, 3); assert.equal(stats.todo, 4); assert.equal(stats.overdue, 1); assert.equal(stats.dueToday, 1); assert.equal(stats.completion, 42);
  assert.equal(weekActivity(demo.tasks, now).reduce((s, d) => s + d.completed, 0), 5);
  assert.ok(demo.tasks.every(t => demo.projects.some(p => p.id === t.projectId)));
});
test("filter combines project, search, status, priority and overdue", () => {
  const results = filterTasks(demo.tasks, demo.projects, { search: "product", status: "In Progress", priority: "High", due: "Overdue" }, today);
  assert.equal(results.length, 1); assert.equal(results[0].title, "Test authentication flow");
  assert.equal(filterTasks(demo.tasks,demo.projects,{project:"website"}).length, 4);
  assert.equal(filterTasks(demo.tasks,demo.projects,{search:"does-not-exist"}).length,0);
});
test("priority and due-date sorting is deterministic", () => {
  const list = filterTasks([{...base,id:"lo",priority:"Low",dueDate:""},{...base,id:"hi",priority:"High",dueDate:"2026-12-30"}], [], {sort:"Priority"});
  assert.equal(list[0].id,"hi"); assert.equal(filterTasks(list,[],{sort:"Due date"})[0].id,"hi");
});
test("completion timestamps clear when reopened and preserve original completion", () => {
  assert.equal(completionTime("Done",base,100),100);
  assert.equal(completionTime("Done",{...base,status:"Done",completedAt:42},100),42);
  assert.equal(completionTime("Todo",{...base,status:"Done",completedAt:42},100),null);
});
test("legacy data normalizes without requiring a schema migration", () => {
  const project = normalizeProject("p",{name:"Legacy",createdAt:{toMillis:()=>101}});
  assert.equal(project.description,""); assert.equal(project.color,"violet"); assert.equal(project.createdAt,101);
  const task = normalizeTask("t","p",{title:"Old",status:"Done",priority:"High",dueDate:"2026-12-27"});
  assert.equal(task.projectId,"p"); assert.equal(task.completedAt,null); assert.equal(task.description,"");
});
test("invalid task and project inputs are rejected and whitespace trimmed", () => {
  assert.throws(()=>cleanProject({name:"  ",description:"",color:"blue"}),/project name/);
  assert.equal(cleanProject({name:"  Roadmap ",description:" ",color:"blue"}).name,"Roadmap");
  assert.throws(()=>cleanTask({...base,title:" "}),/task title/);
  assert.throws(()=>cleanTask({...base,dueDate:"bad"}),/valid due date/);
  assert.equal(cleanTask({...base,title:"  Release  "}).title,"Release");
});
test("CSV escapes quotes, newlines and spreadsheet formula prefixes", () => {
 const csv=exportCsv([{...base,title:'=HYPERLINK("x")',description:'hello, world\nnext'}],[{id:"p",name:"A",description:"",color:"teal",createdAt:1,updatedAt:1}]);
 assert.ok(csv.includes('"\'=HYPERLINK(""x"")"'));assert.ok(csv.includes('"hello, world\nnext"'));assert.ok(csv.includes('"A"'));
});

test("checklist normalization preserves legacy compatibility and ignores malformed items", () => {
  assert.deepEqual(normalizeChecklist(undefined), []);
  assert.deepEqual(normalizeChecklist([{id:"a",text:" Test ",done:true},{id:"a",text:"Duplicate",done:false},{id:"b",text:" ",done:false}]),[{id:"a",text:"Test",done:true}]);
});
test("checklist validates IDs, length, completion type and maximum count", () => {
  assert.throws(()=>cleanChecklist([{id:"a",text:"",done:false}]),/checklist item/);
  assert.throws(()=>cleanChecklist([{id:"a",text:"One",done:false},{id:"a",text:"Two",done:true}]),/checklist item/);
  assert.throws(()=>cleanChecklist(Array.from({length:11},(_,i)=>({id:String(i),text:"Step",done:false}))),/up to 10/);
  assert.throws(()=>cleanChecklist([{id:"a",text:"a",done:"true"}]),/checklist item/);
  assert.deepEqual(checklistStats([{id:"a",text:"One",done:true},{id:"b",text:"Two",done:false}]),{total:2,done:1,percent:50});
  assert.deepEqual(cleanTask({...base,checklist:[{id:"x",text:" QA ",done:true}]}).checklist,[{id:"x",text:"QA",done:true}]);
});
test("task search includes checklist steps and CSV exports checklist progress", () => {
  const task = {...base, checklist:[{id:"x",text:"Confirm release notes",done:true}]};
  assert.equal(filterTasks([task],[],{search:"release notes"}).length,1);
  const csv = exportCsv([task],[]);
  assert.ok(csv.includes('"Checklist completed","Checklist total"'));
  assert.ok(csv.endsWith('"1","1"'));
});
