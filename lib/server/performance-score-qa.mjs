// node --experimental-transform-types lib/server/performance-score-qa.mjs
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
registerHooks({resolve(id, context, next) {
  if (id.startsWith("./") && !id.endsWith(".ts") && context.parentURL?.endsWith("/lib/performance-score.ts")) return next(id + ".ts",context);
  return next(id,context);
}});
const {monthlyPerformance} = await import("../performance-score.ts");
const employee = {id:"E01",joiningDate:"2026-11-02"};
const review = {id:"last",employeeId:"E01",date:"2026-11-13",kpiScore:80,okrScore:75,behaviorScore:90,kpiWeight:50,okrWeight:30,behaviorWeight:20};
const records = [
  ["02","Present","09:10"],["03","Present","09:11"],["04","Half day","09:00"],["05","Half day","09:11"],
  ["06","Absent",null],["09","Sick leave",null],["10","Casual leave",null],["11","Present",null],
  ["14","Present","09:00"],["16","Absent",null],
].map(([day,status,checkIn])=>({employeeId:"E01",date:"2026-11-"+day,status,checkIn}));
const calculate=(reviews,rows=records,person=employee,cutoff="2026-11-13")=>monthlyPerformance(person,reviews,rows,"2026-11",cutoff);
const selection=[{...review,id:"previous",date:"2026-11-05",kpiScore:4},{...review,id:"wrong-person",employeeId:"E02"},review,
  {...review,date:"2026-11-30",kpiScore:0},{...review,date:"2026-10-30"}];
const data=calculate(selection,[...records,{employeeId:"E02",date:"2026-11-12",status:"Absent",checkIn:null}]);
assert.deepEqual(data,{reviewId:"last",jobScore:80,attendanceScore:57,combinedKpiScore:77.7,goalScore:75,behaviorScore:90,
  kpiWeight:50,okrWeight:30,behaviorWeight:20,estimatedOverallScore:79.35,expectedDays:10,recordedDays:8,unrecordedDays:2,
  leaveDays:2,missingCheckIns:1,scoredDays:5,attendancePoints:2.85,coveragePercent:80});
assert.equal(calculate([{...review,kpiScore:77.7,breakdown:{jobScore:80}}]).combinedKpiScore,77.7);
assert.equal(calculate([{...review,kpiScore:77.7,breakdown:{jobScore:null}}]).combinedKpiScore,null);
assert.equal(calculate([{...review,kpiScore:null}]).estimatedOverallScore,null);
assert.equal(calculate([{...review,kpiWeight:0,okrWeight:80,behaviorWeight:20,kpiScore:null}]).estimatedOverallScore,78);
assert.equal(calculate([{...review,okrWeight:90}]).estimatedOverallScore,null);
assert.equal(calculate([],records).combinedKpiScore,null);
assert.equal(calculate([review],[]).attendanceScore,null);
assert.equal(calculate([review],records.filter(r=>r.status==="Absent")).attendanceScore,0);
assert.equal(calculate([review],records.filter(r=>r.status==="Sick leave")).attendanceScore,null);
assert.equal(calculate([review],records,{...employee,joiningDate:"2026-12-01"}).coveragePercent,null);
assert.equal(calculate([review],records,{...employee,joiningDate:"2026-11-09"}).expectedDays,5);
assert.deepEqual(selection[2],review);
console.log("PASS: monthly attendance/job KPI, weighted review total, all attendance outcomes, coverage, join date, raw score preservation, missing components and zero-weight behavior.");
