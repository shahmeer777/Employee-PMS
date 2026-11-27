import type {AttendanceRecord} from "../attendance";
import {monthlyPerformance} from "../performance-score";
import {Failure,type Data,type Row} from "./model";

export function applyReviewAttendance(data:Data,review:Row,entries:AttendanceRecord[]){
  const month=String(review.date).slice(0,7);
  const cycle=data.cycles.find(c=>c.id===review.cycleId);
  if(cycle?.frequency!=="Monthly"||month<"2026-06"||Number(review.kpiWeight)===0)return;
  const employee=data.employees.find(e=>e.id===review.employeeId);
  if(!employee)throw new Failure("Employee unavailable.",404);
  const score=monthlyPerformance(employee,[review],entries,month);
  if(score.combinedKpiScore===null)throw new Failure("Add the job target score and attendance for this review month before final approval.",409);
  review.breakdown={...score,month,jobPercent:90,attendancePercent:10};
  review.kpiScore=score.combinedKpiScore;
}
