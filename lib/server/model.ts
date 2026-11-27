export type Result = {name:string;target:number;current:number};
export type History = {date:string;value:number};
export type OfficeItem = Record<string,string|number|boolean|null>;
export type Value = string | number | boolean | null | Result[] | History[] | OfficeItem[] | OfficeItem;
export type Row = { id:string; [field:string]:Value };
export type Data = Record<string,Row[]>;
export type User = {id:string;name:string;role:string;employeeId:string};
export const roles = ["Super Administrator","HR Administrator","Department Manager","Line Manager","Employee"] as const;
export const modules = ["employees","departments","designations","kras","kpis","okrs","reviews","assessments","pips","compensation","notifications","audit","settings","users","cycles","grades","officeCases"];
export const criteria = ["communication","teamwork","leadership","problemSolving","accountability","adaptability","timeManagement","professionalism"];
export const stages = ["Draft","Manager Review","Department Approval","HR Approval","Finalized"];
export class Failure extends Error {
  constructor(message:string, public status=400) { super(message); }
}
export const round = (value:number) => Math.round(value*100)/100;
export function numberOrNull(value:unknown) {
  return (typeof value === "number" || typeof value === "string" && value.trim() !== "") && Number.isFinite(Number(value)) ? Number(value) : null;
}
export function ratio(actual:unknown,target:unknown,direction:unknown="Higher",cap:unknown=null) {
  const a=numberOrNull(actual), t=numberOrNull(target), limit=numberOrNull(cap);
  if (a===null || t===null || t<=0 || a<0) return null;
  if(direction==="Lower" && a===0) return limit;
  const raw=direction==="Lower"?t/a*100:a/t*100;
  return round(limit===null?raw:Math.min(raw,limit));
}
export function rating(value:unknown) {
  const n=numberOrNull(value);
  return n===null?"Awaiting scores":n>=90?"Outstanding":n>=80?"Exceeds Expectations":n>=70?"Meets Expectations":n>=60?"Needs Improvement":"Unsatisfactory";
}
export function calculate(module:string,row:Row) {
  if(module==="kpis"){
    row.uncappedAchievement=ratio(row.actual,row.target,row.direction);
    row.achievement=ratio(row.actual,row.target,row.direction,row.cap);
  } else if(module==="okrs"){
    const list=row.keyResults as Result[];
    const scores=list.map(r=>ratio(r.current,r.target,"Higher",100));
    row.completion=scores.length && scores.every(s=>s!==null)?round(scores.reduce((a,b)=>a+(b??0),0)/scores.length):null;
  } else if(module==="reviews"){
    const parts=["kpi","okr","behavior"];
    row.score=parts.some(p=>Number(row[p+"Weight"])>0 && numberOrNull(row[p+"Score"])===null)?null:
      round(parts.reduce((a,p)=>a+Math.min(100,Number(row[p+"Score"]))*Number(row[p+"Weight"])/100,0));
    row.rating=rating(row.score);
  } else if(module==="compensation"){
    const old=Number(row.previousSalary);
    row.increment=old>0?round((Number(row.proposedSalary)-old)/old*100):null;
  }
  return row;
}
export function publicUser(row:Row):User {
  return {id:row.id,name:String(row.name),role:String(row.role),employeeId:String(row.employeeId)};
}
