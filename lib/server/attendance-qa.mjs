// node --experimental-transform-types lib/server/attendance-qa.mjs
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({resolve(id, context, next) {
  if (id.startsWith(".") && !id.endsWith(".ts") && context.parentURL?.includes("/lib/server/"))
    return next(id + ".ts", context);
  return next(id, context);
}});
const { attendanceSummary, attendanceToday, punctuality, isAttendanceWorkday } = await import("../attendance.ts");
const { checkLeaveLimit, validateAttendanceEdit, visibleAttendanceIds } = await import("./attendance-domain.ts");
const { roles, modules } = await import("./model.ts");

const employee = (id,departmentId,managerId,status="Active") => ({id,departmentId,managerId,status,joiningDate:"2026-01-05"});
const data = {employees: [employee("head","A",null),employee("manager","A","head"),employee("staff","A","manager","On Leave"),employee("other","B",null),employee("former","B","other","Inactive")]};
const identities = ["other","other","head","manager","staff"].map((employeeId,i) => ({id:"u"+i,name:"User "+i,role:roles[i],employeeId}));
const [admin,hr,head,manager,staff] = identities;
assert.deepEqual([...visibleAttendanceIds(head,data)], ["head","manager","staff"]);
assert.deepEqual([...visibleAttendanceIds(manager,data)], ["manager","staff"]);
assert.deepEqual([...visibleAttendanceIds(staff,data)], ["staff"]);
assert.equal(visibleAttendanceIds(hr,data).size,5);
assert.equal(visibleAttendanceIds(admin,data).size,5);
assert.equal(visibleAttendanceIds({...manager,employeeId:"missing"},data).size,0);
assert.equal(visibleAttendanceIds({...staff,role:"unknown"},data).size,0);
assert(!modules.includes("attendance"));

const base = {employeeId:"staff",date:"2026-11-27",status:"Present",checkIn:"09:10"};
const edit = (fields,actor=hr) => validateAttendanceEdit({...base,...fields},actor,data,"2026-11-27");
for (const actor of [head,manager,staff]) assert.throws(() => edit({},actor),e=>e.status===403);
assert.deepEqual(edit({ignored:"not persisted"},admin),base);
for (const fields of [{date:"2026-11-28"},{date:"2026-11-30"},{date:"2026-11-22"},{date:"2026-02-30"},{date:"2026-1-05"},
  {date:"2026-01-02"},{employeeId:"former"},{employeeId:"unknown"},{status:"Remote"},{status:"Absent"},{status:"Half day",checkIn:null},
  {checkIn:"9:10"},{checkIn:"25:00"},{checkIn:"09:60"}]) assert.throws(() => edit(fields),e=>e.status===400);
for(const status of ["Sick leave","Casual leave","Absent"]) assert.equal(edit({status,checkIn:""}).checkIn,null);
assert.equal(attendanceToday(new Date("2026-11-26T19:00:00Z")),"2026-11-27");
assert(isAttendanceWorkday("2024-02-29"));
assert.equal(punctuality("09:10"),"On time");
assert.equal(punctuality("09:11"),"Late");
assert.equal(punctuality(null),"Missing");
const day = (date,status,checkIn=null) => ({...base,date,status,checkIn});
const rows=[day("2026-11-16","Present","09:10"),day("2026-11-17","Half day","09:11"),day("2026-11-18","Present"),
  day("2026-11-19","Absent"),day("2026-11-20","Sick leave"),day("2026-11-23","Casual leave"),day("2025-11-24","Sick leave")];
assert.deepEqual(attendanceSummary(rows,2026),{workedDays:2.5,presentDays:2,halfDays:1,absentDays:1,sickUsed:1,casualUsed:1,onTime:1,late:1,
  missingCheckIns:1,eligibleCheckIns:2,punctualityPercent:50,sickRemaining:9,casualRemaining:9});
assert.equal(attendanceSummary([day("2026-11-16","Present")],2026).punctualityPercent,null);
const used=["02","03","04","05","06","09","10","11","12","13"].map(d=>day("2026-11-"+d,"Sick leave"));
assert.throws(()=>checkLeaveLimit(day("2026-11-16","Sick leave"),used),e=>e.status===409);
assert.doesNotThrow(()=>checkLeaveLimit(used[0],used));
assert.doesNotThrow(()=>checkLeaveLimit(day("2027-11-16","Sick leave"),used));
assert.doesNotThrow(()=>checkLeaveLimit(day("2026-11-16","Casual leave"),used));
assert.doesNotThrow(()=>checkLeaveLimit({...used[0],employeeId:"other"},used));
console.log("PASS: attendance roles, team visibility, dates, employment, check-ins, annual balances, replacement at allowance limit and standalone punctuality KPI.");
