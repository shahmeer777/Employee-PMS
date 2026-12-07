"use client";

import {useEffect, useMemo, useState} from "react";
import {ArrowRight} from "lucide-react";
import {attendanceSummary, attendanceToday, type AttendanceRecord} from "../lib/attendance";
import {attendanceKpiWeight, jobKpiWeight, monthlyPerformance} from "../lib/performance-score";
import {percent} from "../lib/analytics";
import type {Data, User} from "../lib/types";
import "./employee-score-explorer.css";

type AttendanceLoad = { key:string; records?:AttendanceRecord[]; today?:string; error?:string };
type ExplorerProps = {data:Data; user:User; department:string};

export default function EmployeeScoreExplorer({data,user,department}:ExplorerProps) {
  const [month,setMonth]=useState(()=>{
    const today=attendanceToday();
    const monthlyCycles=new Set((data.cycles||[]).filter(c=>String(c.frequency).toLowerCase()==="monthly").map(c=>c.id));
    const latest=data.reviews.reduce((date,review)=>monthlyCycles.has(review.cycleId) && review.date<=today && review.date>date ? String(review.date) : date,"");
    return (latest || today).slice(0,7);
  });
  const [chosen,setChosen]=useState("");
  const [retry,setRetry]=useState(0);
  const [load,setLoad]=useState<AttendanceLoad>({key:""});
  const employees=data.employees.filter(e=>!department || e.departmentId===department);
  const preferred=user.role==="HR Administrator" || user.role==="Super Administrator" ? "NX-023" : user.employeeId;
  const employee=employees.find(e=>e.id===chosen) || employees.find(e=>e.id===preferred) || employees[0];
  const key=month+"|"+retry;
  useEffect(()=>{
    if(!month)return;
    const controller=new AbortController();
    async function readMonth(){
      try {
        const response=await fetch("/api/attendance?month="+encodeURIComponent(month),{cache:"no-store",signal:controller.signal});
        if(!response.ok)throw new Error("Attendance could not be loaded.");
        const payload=await response.json();
        if(!Array.isArray(payload.records))throw new Error("Attendance records are unavailable.");
        if(!controller.signal.aborted)setLoad({key,records:payload.records,today:payload.today});
      } catch(err) {
        if(!controller.signal.aborted)setLoad({key,error:err instanceof Error?err.message:"Attendance could not be loaded."});
      }
    }
    void readMonth();
    return ()=>controller.abort();
  },[key,month]);

  const monthlyReviews=useMemo(()=>{
    const cycleIds=new Set((data.cycles||[]).filter(c=>String(c.frequency).toLowerCase()==="monthly").map(c=>c.id));
    return (data.reviews||[]).filter(r=>cycleIds.has(r.cycleId)).map(r=>({
      id:r.id, employeeId:String(r.employeeId), date:String(r.date), kpiScore:r.kpiScore, okrScore:r.okrScore,
      behaviorScore:r.behaviorScore,kpiWeight:r.kpiWeight,okrWeight:r.okrWeight,behaviorWeight:r.behaviorWeight,
      status:String(r.status),score:r.score,rating:r.rating,breakdown:r.breakdown,
    }));
  },[data.cycles,data.reviews]);
  const records=load.key===key?load.records:undefined;
  const asOf=load.today || attendanceToday();
  const score=employee && records && month ? monthlyPerformance({id:employee.id,joiningDate:employee.joiningDate},monthlyReviews,records,month,asOf) : null;
  const observations=records && employee ? records.filter(r=>r.employeeId===employee.id && r.date.startsWith(month+"-") && r.date<=asOf && (!employee.joiningDate || r.date>=employee.joiningDate)) : [];
  const attendance=attendanceSummary(observations,Number(month.slice(0,4)));
  const finalized=monthlyReviews.filter(r=>r.employeeId===employee?.id && r.date.startsWith(month+"-") && r.date.slice(0,10)<=asOf && r.status==="Finalized").sort((a,b)=>b.date.localeCompare(a.date))[0];
  const employeeMonth=employee?"#attendance/"+encodeURIComponent(employee.id)+"?month="+encodeURIComponent(month):"";
  return <section className="db-card score-explorer" aria-labelledby="score-explorer-title">
    <div className="db-card-head"><div><h2 id="score-explorer-title">Employee score explorer</h2><p>See how work results and attendance contribute to one employee’s monthly performance.</p></div></div>
    <div className="se-body">
      <div className="se-controls">
        <label>Employee<select value={employee?.id||""} onChange={e=>setChosen(e.target.value)}>{!employees.length&&<option value="">No employees</option>}{employees.map(e=><option value={e.id} key={e.id}>{e.name} · {e.id}</option>)}</select></label>
        <label>Review month<input type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label>
      </div>
      {!employee?<p>No employees are visible in this department.</p>:!month?<p>Select a review month.</p>:load.key===key && load.error?<p role="alert">{load.error} <button className="db-link" onClick={()=>setRetry(n=>n+1)}>Retry</button></p>:!score?<p role="status">Loading monthly scores…</p>:<>
        <dl className="se-scores">{[
          ["Work targets",score.jobScore],["Attendance",score.attendanceScore],["Combined KPI",score.combinedKpiScore],["Estimated overall",score.estimatedOverallScore],
        ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{percent(value)}</dd></div>)}</dl>
        <p>{attendance.absentDays} absent · {attendance.late} late arrivals · {score.leaveDays} approved leave days · {score.recordedDays} of {score.expectedDays} workdays recorded</p>
        <p><b>Finalized monthly review</b> {finalized ? [percent(finalized.score),finalized.rating].filter(Boolean).join(" · ") : "Awaiting a finalized rating."}</p>
        <div className="se-calculation"><h3>How this estimate is calculated</h3>
          <ol>
            <li><b>Work and attendance.</b> Managers review work targets. HR records attendance. A full day earns 1 point on time or 0.9 late. A half day earns 0.5 on time or 0.45 late. An absence earns 0.</li>
            <li><b>Attendance score.</b> {Number(score.attendancePoints.toFixed(2))} points across {score.scoredDays} scored days. Approved leave, unrecorded days and missing check-ins are excluded. Arrival after 09:10 is late.</li>
            <li><b>Combined KPI.</b> Work targets ({percent(score.jobScore)}) count for {jobKpiWeight}% and attendance ({percent(score.attendanceScore)}) counts for {attendanceKpiWeight}%.</li>
            <li><b>Overall estimate.</b> {score.reviewId ? <>This review gives the combined KPI {percent(score.kpiWeight)} weight, goal achievement ({percent(score.goalScore)}) {percent(score.okrWeight)}, and work habits ({percent(score.behaviorScore)}) {percent(score.behaviorWeight)}.</> : "A monthly review supplies the weights for the estimate."} A dash means a required input is missing.</li>
          </ol>
          <p>Employees submit their progress, managers assess the results, department heads calibrate ratings and HR finalizes the review. Attendance corrections update the estimate while the approved rating stays on record.</p>
        </div>
        <a className="se-link" href={employeeMonth}>{user.role.endsWith("Administrator")?"Review or correct attendance":"View attendance records"} <ArrowRight size={14}/></a>
      </>}
    </div>
  </section>;
}
