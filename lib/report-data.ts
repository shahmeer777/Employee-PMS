import type { Data } from "./types";
import { analytics, bands, mean, numeric, percent, rating, type Filters } from "./analytics";

export const reportNames = ["Employee performance","Department performance","KPI achievement","KRA achievement","OKR completion","Annual appraisal","Employee ranking","Compensation","Performance distribution"] as const;
export type ReportName = typeof reportNames[number];
export type CellValue = string | number;
export type Report = { columns:string[]; rows:CellValue[][] };
export function createReport(data:Data, filters:Filters, name:ReportName):Report {
  const a=analytics(data,filters);
  const departmentNames=new Map((data.departments || []).map(r=>[r.id,String(r.name)]));
  const person=(id:string)=>String(a.byEmployee.get(id)?.name || id || "Unassigned");
  const dept=(id:string)=>departmentNames.get(id) || "Organization";
  if(name==="Employee performance" || name==="Employee ranking"){
    const list=a.employees.map(e=>({e,r:a.latest.get(e.id)}));
    if(name==="Employee ranking"){
      const ranked=list.filter(x=>x.r).sort((x,y)=>Number(y.r?.score)-Number(x.r?.score));
      let rank=0;
      return {columns:["Rank","Employee","Department","Score","Rating"],rows:ranked.map(({e,r},i)=>{
        if(!i || Number(ranked[i-1].r?.score)!==Number(r?.score)) rank=i+1;
        return [rank,e.name,dept(e.departmentId),percent(r?.score),rating(Number(r?.score))];
      })};
    }
    return {columns:["Employee ID","Employee","Department","Evaluation date","Score","Rating"],rows:list.map(({e,r})=>[e.id,e.name,dept(e.departmentId),r?.date || "—",percent(r?.score),r?rating(Number(r.score)):"Awaiting evaluation"])};
  }
  if(name==="Department performance")return {columns:["Department","Headcount","Performance","KPI achievement","OKR completion"],rows:a.departmentStats.map(d=>[d.name,d.headcount,percent(d.performance),percent(d.kpi),percent(d.okr)])};
  if(name==="KPI achievement")return {columns:["Indicator","Employee","Department","Target","Actual","Achievement"],rows:a.kpis.map(r=>[r.name,person(r.employeeId),dept(r.departmentId),numeric(r.target)??"—",numeric(r.actual)??"—",percent(r.achievement)])};
  if(name==="KRA achievement"){
    const kras=(data.kras || []).filter(a.inScope);
    return {columns:["Key result area","Employee","Department","Linked KPIs","Weighted achievement"],rows:kras.flatMap(r=>{
      const kpis=a.kpis.filter(k=>k.kraId===r.id);
      if(!kpis.length && (filters.from || filters.to))return [];
      const scored=kpis.filter(k=>numeric(k.achievement)!==null && Number(k.weight)>0);
      const weights=scored.reduce((sum,k)=>sum+Number(k.weight),0);
      const value=weights?scored.reduce((sum,k)=>sum+Number(k.achievement)*Number(k.weight),0)/weights:null;
      return [[r.name,person(r.employeeId),dept(r.departmentId),kpis.length,percent(value)]];
    })};
  }
  if(name==="OKR completion")return {columns:["Objective","Scope","Employee","Department","Due date","Completion","Status"],rows:a.okrs.map(r=>[r.name,r.scope || "Individual",person(r.employeeId),dept(r.departmentId),r.dueDate,percent(r.completion),r.status])};
  if(name==="Annual appraisal"){
    const periods=new Map<string,typeof a.finalized>();
    for(const r of a.finalized){const key=String(r.date).slice(0,4)+":"+r.employeeId;const group=periods.get(key) || [];group.push(r);periods.set(key,group)}
    return {columns:["Year","Employee","Department","Finalized reviews","KPI","OKR","Behavior","Mean score"],rows:[...periods.values()].map(group=>{const r=group[0];return [r.date.slice(0,4),person(r.employeeId),dept(r.departmentId),group.length,percent(mean(group.map(v=>v.kpiScore))),percent(mean(group.map(v=>v.okrScore))),percent(mean(group.map(v=>v.behaviorScore))),percent(mean(group.map(v=>v.score)))];})};
  }
  if(name==="Compensation")return {columns:["Effective date","Employee","Previous salary","Proposed salary","Increment","Bonus","Status"],rows:(data.compensation || []).filter(r=>a.inScope(r)&&a.inPeriod(r.date,r.date)).map(r=>[r.date,person(r.employeeId),numeric(r.previousSalary)??"—",numeric(r.proposedSalary)??"—",percent(r.increment),numeric(r.bonus)??"—",r.status])};
  const total=a.distribution.reduce((n,r)=>n+r.count,0);
  return {columns:["Rating","Score range","Employees","Share of evaluated"],rows:a.distribution.map((r,i)=>[bands[i],["90–100","80–89.99","70–79.99","60–69.99","Below 60"][i],r.count,percent(total?r.count*100/total:null)])};
}
