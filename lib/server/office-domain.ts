import { randomUUID } from "node:crypto";
import { Failure, numberOrNull, rating, ratio, roles, round, type Data, type OfficeItem, type Row, type User } from "./model";

type Input = Record<string,unknown>;
const items=(row:Row,key:string)=>(row[key]??[]) as OfficeItem[];
function requireValue(test:unknown,message:string,status=400):asserts test {
  if(!test)throw new Failure(message,status);
}
function text(value:unknown,label:string,limit=3000) {
  requireValue(typeof value==="string"&&value.trim().length>0&&value.trim().length<=limit,`Enter ${label} (up to ${limit} characters).`);
  return value.trim();
}
function numeric(value:unknown,label:string,min=0,max=Number.MAX_SAFE_INTEGER) {
  const n=numberOrNull(value);
  requireValue(n!==null&&n>=min&&n<=max,`Enter a valid ${label} between ${min} and ${max}.`);
  return n;
}
function permit(test:unknown){requireValue(test,"Your role or reporting assignment does not allow this action.",403);}
function stage(row:Row,...allowed:string[]){
  requireValue(allowed.includes(String(row.status)),`This action is available during ${allowed.join(" or ")}.`,409);
}
function dateOnly(value:unknown) {
  requireValue(typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value,"Enter a valid due date.");
  return value;
}
function deptOwner(data:Data,dept:unknown,id:unknown) {
  const person=data.employees.find(e=>e.id===id&&e.departmentId===dept);
  requireValue(person,"Choose an owner from the employee's department.");
  return person.id;
}
function scorecard(data:Data,person:Row,value:unknown):OfficeItem[]{
  requireValue(Array.isArray(value)&&value.length>0&&value.length<=30,"Add between 1 and 30 scorecard measures.");
  const list=value.map((raw:unknown)=>{
    requireValue(raw&&typeof raw==="object"&&!Array.isArray(raw),"Enter a valid measure.");
    const k=raw as Input;
    requireValue(k.type==="Individual"||k.type==="Shared","Choose Individual or Shared ownership.");
    requireValue(k.direction==="Higher"||k.direction==="Lower","Choose the measure's calculation direction.");
    requireValue(k.actual===undefined||k.actual===null||k.actual==="","Record actuals with supporting evidence after goal agreement.");
    return {name:text(k.name,"a measure name",200),weight:numeric(k.weight,"weight",0.01,100),target:numeric(k.target,"target",Number.EPSILON),
      actual:null,unit:text(k.unit,"a measurement unit",80),direction:k.direction,source:text(k.source,"the evidence source",500),
      ownerId:deptOwner(data,person.departmentId,k.ownerId),frequency:text(k.frequency,"a reporting frequency",80),type:k.type};
  });
  requireValue(Math.abs(list.reduce((sum,k)=>sum+k.weight,0)-100)<0.000001,"Scorecard weights must total 100%.");
  return list;
}
function performance(row:Row) {
  const metrics=items(row,"scorecard");
  if(!metrics.length||metrics.some(k=>k.actual==null))return null;
  return round(metrics.reduce((n,k)=>n+Number(ratio(k.actual,k.target,k.direction,100))*Number(k.weight)/100,0));
}
function reviewable(row:Row){
  const metrics=items(row,"scorecard"),evidence=items(row,"evidence");
  requireValue(!evidence.some(e=>e.status==="Exception"),"Resolve the outstanding evidence exceptions before approval.",409);
  requireValue(metrics.length>0&&metrics.every((m,i)=>m.actual!==null&&m.actual!==undefined&&evidence.some(e=>e.metricIndex===i&&e.status!=="Exception"&&(e.actual===undefined||e.actual===m.actual))),"Each measure needs an actual and supporting evidence before approval.",409);
}
const labels:Record<string,string>={
  create:"Scorecard drafted",edit:"Draft updated",activate:"Goals sent for agreement",agreeGoals:"Goals agreed",
  evidence:"Evidence recorded",flagEvidence:"Evidence exception raised",resolveEvidence:"Evidence exception resolved",
  checkIn:"Check-in recorded",completeCheckIn:"Check-in completed",openSelf:"Self-assessment requested",
  submitSelf:"Self-assessment submitted",recommend:"Manager recommendation submitted",calibrateDepartment:"Department calibration recorded",
  finalize:"HR decision finalized",delete:"Draft deleted"
};
export function officeMutation(data:Data,user:User,action:string,input:Input):{ok:true;record:Row} {
  const rows=data.officeCases??[];
  const old=action==="create"?undefined:rows.find(c=>c.id===input.id);
  if(action!=="create")requireValue(old,"Scorecard unavailable.",404);
  const employee=data.employees.find(e=>e.id===(old?.employeeId??input.employeeId));
  requireValue(employee,"Choose an employee.");
  const isSelf=employee.id===user.employeeId;
  const isSuper=user.role===roles[0],isHR=user.role===roles[1];
  const dept=data.departments.find(d=>d.id===employee.departmentId);
  const isHead=!isSelf&&user.role===roles[2]&&dept?.headId===user.employeeId;
  const isManager=!isSelf&&[String(roles[2]),String(roles[3])].includes(user.role)&&employee.managerId===user.employeeId;
  const staff=isSuper||isHR, manager=isSuper||isHead||isManager;
  permit(staff||isHead||isManager||isSelf);
  const intent=action==="update"?text(input.intent,"a workflow action",40):action;
  requireValue(Object.hasOwn(labels,intent),"Unknown scorecard action.");
  requireValue(action!=="update"||!["create","delete"].includes(intent),"Invalid scorecard operation.");
  if(old){
    requireValue(Number.isInteger(input.version)&&Number(input.version)===old.version,"This scorecard has changed. Refresh it before continuing.",409);
    requireValue(old.status!=="Finalized","The finalized scorecard is locked.",409);
  }
  const row:Row=old?structuredClone(old):{id:"OC-"+randomUUID(),employeeId:employee.id,departmentId:employee.departmentId,managerId:employee.managerId??dept?.headId??null,
    version:0,status:"Draft",evidence:[],history:[],checkIns:[],weightedScore:null,score:null,rating:rating(null),managerScore:null,departmentScore:null,hrScore:null};
  const date=new Date().toISOString();
  let comment="";
  switch(intent){
    case "create":
    case "edit":{
      permit(manager||staff);
      stage(row,"Draft");
      if(intent==="create"){
        requireValue(data.cycles.some(c=>c.id===input.cycleId),"Choose a performance cycle.");
        requireValue(!rows.some(c=>c.employeeId===employee.id&&c.cycleId===input.cycleId),"This employee already has an office scorecard for this cycle.",409);
        row.cycleId=String(input.cycleId);
      }
      row.name=text(input.name??row.name,"a scorecard title",200);
      row.scorecard=scorecard(data,employee,input.scorecard??row.scorecard);
      break;
    }
    case "delete":permit(manager||staff);stage(row,"Draft");break;
    case "activate":permit(manager||staff);stage(row,"Draft");row.status="Awaiting Agreement";break;
    case "agreeGoals":
      permit(isSelf);stage(row,"Awaiting Agreement");
      comment=input.comment?text(input.comment,"an agreement note"):"I agree to the assigned goals.";
      row.agreedBy=user.id;row.agreedAt=date;row.agreementComment=comment;row.status="Active";break;
    case "checkIn":{
      permit(manager||isSelf||isHR);stage(row,"Active","Self Assessment","Manager Review");
      comment=text(input.comment,"a check-in action");
      const ownerId=deptOwner(data,employee.departmentId,input.ownerId);
      items(row,"checkIns").push({id:randomUUID(),date,actor:user.name,comment,ownerId,dueDate:dateOnly(input.dueDate),status:"Open",completionComment:""});
      break;
    }
    case "completeCheckIn":{
      permit(manager);stage(row,"Active","Self Assessment","Manager Review","Department Calibration","HR Calibration");
      const check=items(row,"checkIns").find(c=>c.id===input.checkInId);
      requireValue(check&&check.status==="Open","Select an open check-in.",409);
      comment=text(input.comment,"a completion note");
      Object.assign(check,{status:"Completed",completedAt:date,completedBy:user.name,completionComment:comment});
      break;
    }
    case "evidence":{
      permit(isSelf||manager||isHR);stage(row,"Active","Self Assessment","Manager Review");
      const list=items(row,"scorecard"),i=numeric(input.metricIndex,"measure index",0,list.length-1);
      requireValue(Number.isInteger(i),"Choose a scorecard measure.");
      const metric=list[i],name=text(input.name,"an evidence title",200),reference=text(input.reference,"a source reference",1000);
      const actual=input.actual===undefined?metric.actual:input.actual===null||input.actual===""?null:numeric(input.actual,"actual result");
      metric.actual=actual??null;
      items(row,"evidence").push({id:randomUUID(),metricIndex:i,name,reference,actual:metric.actual,status:"Submitted",reason:"",resolution:"",date,actor:user.name});
      comment=`${metric.name}: ${name} · ${reference}`;
      row.weightedScore=performance(row);break;
    }
    case "flagEvidence":
    case "resolveEvidence":{
      permit(manager||isHR||(intent==="flagEvidence"&&isSelf));stage(row,"Active","Self Assessment","Manager Review","Department Calibration","HR Calibration");
      const evidence=items(row,"evidence").find(e=>e.id===input.evidenceId);
      requireValue(evidence,"Select an evidence item.");
      if(intent==="flagEvidence"){
        requireValue(evidence.status!=="Exception","This evidence already has an open exception.",409);
        comment=text(input.reason,"the exception reason");Object.assign(evidence,{status:"Exception",reason:comment,resolution:"",flaggedAt:date,flaggedBy:user.name});
      }else{
        requireValue(evidence.status==="Exception","Only open exceptions can be resolved.",409);
        comment=text(input.resolution,"the resolution and supporting reference");Object.assign(evidence,{status:"Resolved",resolution:comment,resolvedAt:date,resolvedBy:user.name});
      }
      break;
    }
    case "openSelf":permit(manager||isHR);stage(row,"Active");row.status="Self Assessment";break;
    case "submitSelf":
      permit(isSelf);stage(row,"Self Assessment");
      comment=text(input.selfAssessment,"the employee's self-assessment");
      row.selfAssessment=comment;row.status="Manager Review";break;
    case "recommend":
      permit(manager&&!isSelf);stage(row,"Manager Review");reviewable(row);
      comment=text(input.managerRecommendation,"the manager's recommendation and rationale");
      row.managerRecommendation=comment;row.managerScore=numeric(input.managerScore,"recommended score",0,100);row.weightedScore=performance(row);row.status="Department Calibration";break;
    case "calibrateDepartment":
      permit((isHead||isSuper)&&!isSelf);stage(row,"Department Calibration");reviewable(row);
      comment=text(input.departmentReason,"the department calibration rationale");
      row.departmentScore=numeric(input.departmentScore,"department score",0,100);row.departmentReason=comment;row.status="HR Calibration";break;
    case "finalize":
      permit((isHR||isSuper)&&!isSelf);stage(row,"HR Calibration");reviewable(row);
      comment=text(input.hrReason,"the final HR rationale");
      row.hrScore=numeric(input.hrScore,"final HR score",0,100);row.hrReason=comment;row.score=row.hrScore;row.rating=rating(row.score);row.status="Finalized";row.finalizedAt=date;break;
  }
  row.version=Number(row.version)+1;
  row.updatedAt=date;
  row.history=[...items(row,"history"),{date,actor:user.name,actorId:user.id,role:user.role,action:labels[intent],comment,fromStage:old?.status as string??"",toStage:String(row.status),score:typeof row.hrScore==="number"?row.hrScore:typeof row.departmentScore==="number"?row.departmentScore:typeof row.managerScore==="number"?row.managerScore:null}];
  if(action==="delete")data.officeCases=rows.filter(c=>c.id!==row.id);
  else if(old)rows[rows.indexOf(old)]=row;
  else data.officeCases=[row,...rows];
  data.audit.unshift({id:randomUUID(),name:labels[intent],actor:user.name,action:intent,entity:"officeCases",entityId:row.id,date,changes:`${row.name}: ${old?.status??"New"} → ${row.status}. ${comment}`});
  return {ok:true,record:row};
}
