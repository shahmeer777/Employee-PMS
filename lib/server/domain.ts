import {randomUUID} from "node:crypto";
import {officeMutation} from "./office-domain";
import {calculate,criteria,Failure,modules,numberOrNull,rating,roles,round,stages,type Data,type Result,type Row,type User,type Value} from "./model";

const fields:Record<string,string> = {
  employees:"name email phone avatar gender birthDate departmentId designationId employmentType managerId joiningDate status salary gradeId location",
  departments:"name headId objectives description budget",
  designations:"name departmentId description",
  kras:"name description departmentId designationId employeeId weight criteria outcome period status",
  kpis:"name description employeeId departmentId kraId unit target actual direction cap weight startDate endDate frequency status",
  okrs:"name description employeeId departmentId scope keyResults startDate dueDate status priority managerComments",
  reviews:"name employeeId departmentId cycleId date kpiScore okrScore behaviorScore status managerFeedback employeeComments",
  assessments:"employeeId departmentId date "+criteria.join(" ")+" comments evidence",
  pips:"employeeId departmentId managerId concerns objectives outcomes actionPlan startDate reviewDate progress status",
  compensation:"employeeId departmentId date previousSalary proposedSalary increment bonus status",
  notifications:"employeeId departmentId name description date read",
  settings:"name kpiWeight okrWeight behaviorWeight scaleMax",
  users:"name email role employeeId",
  cycles:"name startDate endDate frequency status",
  grades:"name minimum maximum"
};
const required:Record<string,string> = {
  employees:"name email departmentId designationId status", departments:"name",designations:"name departmentId",
  kras:"name departmentId employeeId",kpis:"name departmentId employeeId kraId target direction",okrs:"name scope keyResults",
  reviews:"name employeeId cycleId date status",assessments:"employeeId date",pips:"employeeId concerns objectives startDate reviewDate",
  compensation:"employeeId date previousSalary proposedSalary status",notifications:"name",settings:"name kpiWeight okrWeight behaviorWeight scaleMax",
  users:"name email role employeeId",cycles:"name startDate endDate frequency",grades:"name minimum maximum"
};
const refs:Record<string,string>={employeeId:"employees",managerId:"employees",headId:"employees",departmentId:"departments",designationId:"designations",gradeId:"grades",kraId:"kras",cycleId:"cycles"};
const numberFields=new Set(("salary budget weight target actual cap kpiScore okrScore behaviorScore progress previousSalary proposedSalary bonus minimum maximum kpiWeight okrWeight behaviorWeight scaleMax "+criteria.join(" ")).split(" "));
const admin=(u:User)=>u.role===roles[0]||u.role===roles[1];
const assert=(condition:unknown,message:string,status=400)=>{if(!condition)throw new Failure(message,status);};
const denied=()=>{throw new Failure("You do not have permission for this action.",403);};
const day=()=>new Date().toISOString();

export function team(data:Data,u:User) {
  const self=data.employees.find(e=>e.id===u.employeeId);
  return new Set(data.employees.filter(e=>e.id===u.employeeId || u.role===roles[2]&&e.departmentId===self?.departmentId || u.role===roles[3]&&e.managerId===u.employeeId).map(e=>e.id));
}
export function visibleData(data:Data,user:User):Data {
  const allowed=team(data,user), departments=new Set(data.employees.filter(e=>allowed.has(e.id)).map(e=>e.departmentId));
  const all=admin(user), manager=user.role===roles[2]||user.role===roles[3];
  return Object.fromEntries(modules.map(module=>{
    let rows=data[module]??[];
    if(module==="users" && user.role!==roles[0] || module==="audit"&&!all) rows=[];
    else if(!all) {
      if(module==="employees") rows=rows.filter(e=>allowed.has(e.id));
      else if(module==="departments") rows=rows.filter(e=>departments.has(e.id));
      else if(module==="designations") rows=rows.filter(e=>departments.has(e.departmentId));
      else if(module==="compensation") rows=manager?[]:rows.filter(e=>e.employeeId===user.employeeId);
      else if(module==="grades") rows=[];
      else if(!["cycles","settings"].includes(module)) rows=rows.filter(e=>allowed.has(String(e.employeeId)) || module==="okrs" && (e.scope==="Organization"||e.scope==="Department" && departments.has(e.departmentId)));
    }
    return [module,rows.map(source=>{
      const r={...source};
      if(module==="officeCases"){
        const employeeName=(id:unknown)=>String(data.employees.find(e=>e.id===id)?.name??id??"");
        r.managerName=employeeName(r.managerId);
        r.departmentHeadName=employeeName(data.departments.find(d=>d.id===r.departmentId)?.headId);
        for(const key of ["scorecard","checkIns"]) r[key]=((r[key]??[]) as import("./model").OfficeItem[]).map(item=>({...item,ownerName:employeeName(item.ownerId)}));
      }
      if(module==="employees"&&!all && (manager||r.id!==user.employeeId)){delete r.salary;delete r.gradeId;}
      if(module==="departments"&&!all)delete r.budget;
      delete r.password;
      return r;
    })];
  }));
}
function allow(data:Data,user:User,module:string,action:string,row:Row,old:Row|undefined,keys:string[]) {
  if(module==="audit" || module==="settings"&&action!=="update") denied();
  if(module==="users" && (user.role!==roles[0] || old?.id===user.id&&(action==="delete"||row.role!==user.role)))denied();
  if(["departments","designations"].includes(module)&&user.role!==roles[0]) denied();
  if(user.role===roles[1]&&module==="settings"&&keys.includes("name"))denied();
  if(module==="reviews"){
    const current=String(old?.status??stages[0]), next=String(row.status);
    if(action==="create")assert(next===stages[0],"Create the evaluation as a draft.");
    if(old && current==="Finalized")throw new Failure("A finalized evaluation is locked.",409);
    if(old && next!==current){
      assert(stages.indexOf(next)===stages.indexOf(current)+1,"Move the evaluation forward one stage at a time.");
      const permitted=current==="Draft"?row.employeeId===user.employeeId:
        current==="Manager Review"?user.role===roles[3]:
        current==="Department Approval"?user.role===roles[2]:user.role===roles[1];
      if(!permitted)denied();
    }
  }
  if(module==="compensation" && old?.status==="Approved")throw new Failure("Approved compensation is locked. Record a new adjustment.",409);
  if(admin(user)){
    if(user.role===roles[1]&&["kras","kpis","okrs"].includes(module))denied();
    return;
  }
  const mine=team(data,user);
  const myDept=data.employees.find(e=>e.id===user.employeeId)?.departmentId;
  const inScope=(item:Row)=>mine.has(String(item.employeeId)) || module==="okrs"&&user.role===roles[2]&&item.scope==="Department"&&item.departmentId===myDept;
  if(!inScope(row)||old&&!inScope(old))denied();
  if(module==="notifications" && action==="update" && keys.every(k=>k==="read"))return;
  if(module==="reviews"&&old?.status==="Draft"&&old.employeeId===user.employeeId&&row.employeeId===user.employeeId&&action==="update"&&keys.every(k=>k==="status"||k==="employeeComments"))return;
  if(user.role===roles[4]){
    if(action!=="update")denied();
    const editable:Record<string,string[]>={kpis:["actual"],okrs:["keyResults"],reviews:["status","employeeComments"]};
    if(!editable[module] || keys.some(k=>!editable[module].includes(k)))denied();
    if(module==="reviews"&&old?.status!=="Draft")denied();
    if(module==="okrs"&&(old?.scope!=="Individual"||!progressOnly(old,row)))denied();
    return;
  }
  if((row.employeeId===user.employeeId||old?.employeeId===user.employeeId) && ["assessments","reviews","pips"].includes(module))denied();
  if(module==="okrs"&&(row.scope==="Organization" || user.role===roles[3]&&row.scope!=="Individual"))denied();
  if(!["kras","kpis","okrs","assessments","reviews","pips"].includes(module))denied();
  if(user.role===roles[3]&&["kras","kpis"].includes(module)){
    const editable=module==="kpis"?["actual"]:module==="okrs"?["managerComments","keyResults"]:[];
    if(action!=="update"||keys.some(k=>!editable.includes(k)))denied();
  }
  if(module==="reviews" && (action==="delete" || keys.includes("employeeComments")))denied();
  if(module==="reviews" && old && (old.status==="HR Approval" || old.status==="Department Approval" && user.role!==roles[2]))denied();
}

function progressOnly(old:Row,next:Row){
  const before=old.keyResults as Result[], after=next.keyResults as Result[];
  return Array.isArray(after)&&after.length===before.length && after.every((r,i)=>r && r.name===before[i].name&&r.target===before[i].target);
}

function validate(data:Data,module:string,r:Row,old?:Row) {
  for(const field of required[module].split(" ")) assert(r[field]!==undefined&&r[field]!==null&&r[field]!=="",field+" is required.");
  for(const field of Object.keys(r)){
    const v=r[field];
    if(v===null||v==="")continue;
    if(refs[field])assert(data[refs[field]].some(item=>item.id===v),"Choose a valid "+field.replace(/Id$/,"")+".");
    if(numberFields.has(field)) assert(numberOrNull(v)!==null&&Number(v)>=0,field+" must be a nonnegative number.");
    if(field.toLowerCase().endsWith("date")) assert(/^\d{4}-\d{2}-\d{2}$/.test(String(v)) && !Number.isNaN(Date.parse(String(v))) && new Date(String(v)).toISOString().slice(0,10)===v,"Enter a valid "+field+".");
  }
  for(const [a,b] of [["startDate","endDate"],["startDate","dueDate"],["startDate","reviewDate"],["minimum","maximum"]])if(r[a]!=null&&r[b]!=null)assert(r[a]!<=r[b]!,b+" must be on or after "+a+".");
  if(r.email){
    assert(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(r.email)),"Enter a valid email address.");
    assert(!data[module].some(x=>x.id!==r.id && String(x.email).toLowerCase()===String(r.email).toLowerCase()),"This email address is already in use.",409);
  }
  if(r.employeeId && r.departmentId && (!old||r.employeeId!==old.employeeId||r.departmentId!==old.departmentId)){const employee=data.employees.find(e=>e.id===r.employeeId);assert(employee?.departmentId===r.departmentId,"Employee and department must match.");}
  if(r.designationId&&r.departmentId)assert(data.designations.find(d=>d.id===r.designationId)?.departmentId===r.departmentId,"Designation and department must match.");
  if(module==="departments"&&r.headId)assert(data.employees.find(e=>e.id===r.headId)?.departmentId===r.id,"Choose a department head from this department.");
  if(module==="employees"){
    const visited=new Set([r.id]);let next=r.managerId;
    while(next){assert(!visited.has(String(next)),"Reporting relationships cannot form a cycle.");visited.add(String(next));next=data.employees.find(e=>e.id===next)?.managerId??null;}
  }
  if(module==="users")assert(roles.includes(r.role as typeof roles[number]),"Choose a valid role.");
  if(module==="kpis"){
    assert(["Higher","Lower"].includes(String(r.direction)),"Choose Higher or Lower for calculation direction.");
    assert(data.kras.find(k=>k.id===r.kraId)?.employeeId===r.employeeId,"The KRA must be assigned to the same employee.");
    assert(Number(r.target)>0,"Target must be greater than zero.");
  }
  if(r.weight!=null)assert(Number(r.weight)<=100,"Weight cannot exceed 100.");
  if(module==="okrs"){
    assert(["Individual","Department","Organization"].includes(String(r.scope)),"Choose an objective scope.");
    assert(r.scope!=="Individual"||r.employeeId,"Assign the individual objective to an employee.");
    assert(r.scope==="Organization"||r.departmentId,"Select the responsible department.");
    const list=r.keyResults as Result[];
    assert(Array.isArray(list)&&list.length>0&&list.length<=100&&list.every(x=>x&&typeof x.name==="string"&&x.name.trim()&&numberOrNull(x.target)!==null&&Number(x.target)>0&&numberOrNull(x.current)!==null&&Number(x.current)>=0),"Each key result needs a title, a positive target and nonnegative progress.");
    r.keyResults=list.map(x=>({name:x.name.trim(),target:Number(x.target),current:Number(x.current)}));
  }
  if(module==="reviews")assert(stages.includes(String(r.status)),"Invalid evaluation stage.");
  if(module==="settings"){
    assert(round(Number(r.kpiWeight)+Number(r.okrWeight)+Number(r.behaviorWeight))===100,"Evaluation weights must total 100%.");
    assert(Number.isInteger(r.scaleMax)&&Number(r.scaleMax)>=2&&Number(r.scaleMax)<=10,"Use a competency scale between 2 and 10.");
  }
  if(module==="reviews"||module==="pips")for(const k of ["progress","kpiScore","okrScore","behaviorScore"])if(r[k]!=null)assert(Number(r[k])<=100,k+" cannot exceed 100.");
  if(module==="assessments")for(const k of criteria)if(r[k]!=null)assert(Number.isInteger(r[k])&&Number(r[k])>=1&&Number(r[k])<=Number(old?.scaleMax??data.settings[0].scaleMax),"Each competency score must fit the configured rating scale.");
  if(module==="compensation")assert(["Recommended","Approved"].includes(String(r.status)),"Choose Recommended or Approved.");
}

function defaults(data:Data,module:string,r:Row){
  if(r.employeeId && !r.departmentId && !["users","notifications"].includes(module))r.departmentId=data.employees.find(e=>e.id===r.employeeId)?.departmentId??null;
  if(module==="reviews"){
    const cfg=data.settings[0];
    for(const p of ["kpi","okr","behavior"])r[p+"Weight"]=cfg[p+"Weight"];
    r.status??="Draft";
    const cycle=data.cycles.find(c=>c.id===r.cycleId);
    const overlaps=(x:Row,end:string)=>!cycle||String(x.startDate)<=String(cycle.endDate)&&String(x[end])>=String(cycle.startDate);
    const kpis=data.kpis.filter(k=>k.employeeId===r.employeeId&&overlaps(k,"endDate"));
    const okrs=data.okrs.filter(o=>o.employeeId===r.employeeId&&o.scope==="Individual"&&overlaps(o,"dueDate"));
    const ass=data.assessments.filter(a=>a.employeeId===r.employeeId&&(!cycle||String(a.date)>=String(cycle.startDate)&&String(a.date)<=String(cycle.endDate))).sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
    const weight=kpis.reduce((a,k)=>a+Number(k.weight??1),0);
    if(r.kpiScore===undefined)r.kpiScore=weight&&kpis.every(k=>k.achievement!=null)?round(kpis.reduce((a,k)=>a+Math.min(100,Number(k.achievement))*Number(k.weight??1),0)/weight):null;
    if(r.okrScore===undefined)r.okrScore=okrs.length&&okrs.every(o=>o.completion!=null)?round(okrs.reduce((a,o)=>a+Number(o.completion),0)/okrs.length):null;
    if(r.behaviorScore===undefined)r.behaviorScore=ass&&criteria.every(k=>ass[k]!=null)?round(criteria.reduce((a,k)=>a+Number(ass[k]),0)/criteria.length/Number(ass.scaleMax)*100):null;
  }
  if(module==="employees"){r.score=null;r.rating=rating(null);r.avatar=String(r.name??"").split(/\s+/).slice(0,2).map(s=>s[0]).join("");}
  if(module==="assessments")r.scaleMax=data.settings[0].scaleMax;
}
function erase(data:Data,module:string,r:Row){
  if(module==="employees"){
    if((data.officeCases??[]).some(c=>c.employeeId===r.id || c.managerId===r.id || (c.scorecard as {ownerId?:string}[]).some(k=>k.ownerId===r.id) || (c.checkIns as {ownerId?:string}[]).some(k=>k.ownerId===r.id)))throw new Failure("This employee is linked to an office scorecard. Set employment status to Inactive to retain its review history.",409);
    for(const m of ["kras","kpis","okrs","reviews","assessments","pips","compensation","notifications","users"])data[m]=data[m].filter(x=>x.employeeId!==r.id);
    for(const x of [...data.employees,...data.pips])if(x.managerId===r.id)x.managerId=null;
    for(const x of data.departments)if(x.headId===r.id)x.headId=null;
  } else {
    for(const [field,table] of Object.entries(refs))if(table===module){
      assert(!Object.entries(data).some(([m,list])=>m!=="audit"&&list.some(x=>x.id!==r.id && x[field]===r.id)),"Reassign linked records before deleting this item.",409);
    }
  }
  data[module]=data[module].filter(x=>x.id!==r.id);
}
export function mutate(data:Data,user:User,body:unknown,finalizeReview?:(review:Row)=>void):{ok:true;record:Row} {
  assert(body&&typeof body==="object","Invalid request.");
  const {module,action,record}=body as {module:string;action:string;record:Record<string,unknown>};
  assert(modules.includes(module)&&module!=="audit","This module cannot be modified.",403);
  assert(["create","update","delete"].includes(action)&&record&&typeof record==="object"&&!Array.isArray(record),"Invalid record action.");
  if(module==="officeCases")return officeMutation(data,user,action,record);
  const old=action==="create"?undefined:data[module].find(x=>x.id===record.id);
  if(action!=="create")assert(old,"Record unavailable.",404);
  const id=old?.id??(module==="employees"?"NX-":"")+randomUUID().slice(0,12);
  const row:Row=old?{...old}:{id};
  const changed:string[]=[];
  if(action!=="delete")for(const key of fields[module].split(" ")){
    if(!Object.hasOwn(record,key))continue;
    let v=record[key];
    if(typeof v==="string"){v=v.trim();assert((v as string).length<=10000,key+" is too long.");}
    if(v==="")v=null;
    if(v!==null){
      if(numberFields.has(key)){assert(numberOrNull(v)!==null,key+" must be numeric.");v=Number(v);}
      else if(key==="read")assert(typeof v==="boolean","Read must be true or false.");
      else if(key!=="keyResults")assert(typeof v==="string",key+" must be text.");
    }
    if(JSON.stringify(old?.[key]??null)!==JSON.stringify(v))changed.push(key);
    row[key]=v as Value;
  }
  if(action==="create")defaults(data,module,row);
  allow(data,user,module,action,row,old,changed);
  if(action==="delete"){
    if(module==="employees"&&row.id===user.employeeId)denied();
    if(module==="employees"&&user.role!==roles[0]&&data.users.some(u=>u.employeeId===row.id))denied();
    erase(data,module,row);
  } else {
    validate(data,module,row,old);
    if(module==="reviews"&&row.status==="Finalized")finalizeReview?.(row);
    calculate(module,row);
    if(module==="reviews"&&row.status==="Finalized")assert(row.score!=null,"Complete every weighted component before finalizing.");
    if((module==="kpis"&&row.actual!=null&&(action==="create"||changed.includes("actual")))||(module==="okrs"&&row.completion!=null&&(action==="create"||changed.includes("keyResults")))){
      const history=(old?.history??[]) as {date:string;value:number}[];
      row.history=[...history,{date:day(),value:Number(module==="kpis"?row.actual:row.completion)}];
    }
    if(old)data[module][data[module].indexOf(old)]=row;else data[module].unshift(row);
    if(module==="employees" && old && changed.includes("name")){
      row.avatar=String(row.name).trim().split(/\s+/).slice(0,2).map(part=>part[0]).join("");
      for(const account of data.users.filter(account=>account.employeeId===row.id)) account.name=row.name;
    }
    const emp=data.employees.find(e=>e.id===row.employeeId);
    if(emp&&module==="compensation"&&row.status==="Approved"){
      const latest=data.compensation.filter(c=>c.employeeId===emp.id&&c.status==="Approved"&&String(c.date)<=day()).sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];if(latest)emp.salary=latest.proposedSalary;
    }
    if(emp&&module==="reviews"&&row.status==="Finalized"){
      const latest=data.reviews.filter(rv=>rv.employeeId===emp.id&&rv.status==="Finalized").sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];emp.score=latest.score;emp.rating=latest.rating;
    }
    if(module==="reviews"&&changed.includes("status")) data.notifications.unshift({id:randomUUID(),employeeId:row.employeeId,departmentId:row.departmentId,name:"Evaluation "+String(row.status).toLowerCase(),description:String(row.name),date:day().slice(0,10),read:false});
  }
  data.audit.unshift({id:randomUUID(),name:action+" "+module,actor:user.name,action,entity:module,entityId:row.id,date:day(),changes:action==="update"?changed.map(k=>k+": "+JSON.stringify(old?.[k]??null)+" → "+JSON.stringify(row[k])).join(", "):String(row.name??row.employeeId??row.id)});
  return {ok:true,record:row};
}
