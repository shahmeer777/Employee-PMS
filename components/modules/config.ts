import type { Data, Row, User } from '../../lib/types';

export type Field = { key:string; label:string; type?:string; options?:string[]; ref?:string; optional?:boolean; min?:number; max?:number };
export type Config = { title:string; single:string; description:string; fields:Field[]; cols:string[] };
const f=(key:string,label:string,type='text',optional=false):Field=>({key,label,type,optional});
const num=(key:string,label:string,max?:number,optional=false,min=0):Field=>({key,label,type:'number',min,max,optional});
const pick=(key:string,label:string,options:string[]):Field=>({key,label,type:'select',options});
const ref=(key:string,label:string,source:string,optional=false):Field=>({key,label,ref:source,optional});
const name=f('name','Name'), description=f('description','Description','textarea',true), dep=ref('departmentId','Department','departments'), emp=ref('employeeId','Employee','employees'), des=ref('designationId','Designation','designations'), manager=ref('managerId','Reporting manager','employees',true), weight=num('weight','Weight (%)',100);
const date=(key:string,label:string)=>f(key,label,'date');
const start=date('startDate','Start date'), end=date('endDate','End date'), dateField=date('date','Date');
const status=(...values:string[])=>pick('status','Status',values), freq=pick('frequency','Review frequency',['Monthly','Quarterly','Half-yearly','Annual']);
const cfg=(title:string,single:string,description:string,cols:string[],fields:Field[]):Config=>({title,single,description,cols,fields});
export const competencies=[['communication','Communication'],['teamwork','Teamwork'],['leadership','Leadership'],['problemSolving','Problem solving'],['accountability','Accountability'],['adaptability','Adaptability'],['timeManagement','Time management'],['professionalism','Professionalism']];
export const roles=['Super Administrator','HR Administrator','Department Manager','Line Manager','Employee'];
export const workflow=['Draft','Manager Review','Department Approval','HR Approval','Finalized'];
export const config:Record<string,Config>={
employees:cfg('Employee directory','employee','Manage employee profiles, assignments, and employment records.',['name','departmentId','designationId','location','status'],[f('name','Full name'),f('email','Work email','email'),f('phone','Phone number','tel'),pick('gender','Gender',['Female','Male','Non-binary','Prefer not to say']),date('birthDate','Date of birth'),dep,des,pick('employmentType','Employment type',['Full-time','Part-time','Contract','Internship']),manager,date('joiningDate','Joining date'),status('Active','On Leave','Inactive'),num('salary','Annual salary'),ref('gradeId','Compensation grade','grades'),f('location','Location')]),
departments:cfg('Departments','department','Manage department leadership, objectives, and headcount.',['name','headId','headcount','performance','budget'],[name,ref('headId','Department head','employees',true),f('objectives','Department objectives','textarea',true),description,num('budget','Annual budget')]),
designations:cfg('Designations','designation','Manage job titles and department assignments.',['name','departmentId','description'],[name,dep,description]),
kras:cfg('Key result areas','KRA','Assign responsibilities and define how outcomes are measured.',['name','departmentId','employeeId','weight','status'],[name,description,dep,des,emp,weight,f('criteria','Measurement criteria','textarea'),f('outcome','Expected outcome','textarea'),f('period','Review period'),status('Active','Draft','Completed','Inactive')]),
kpis:cfg('Key performance indicators','KPI','Track targets, actual results, and achievement over time.',['name','employeeId','target','actual','achievement','status'],[name,description,dep,emp,ref('kraId','Associated KRA','kras'),f('unit','Measurement unit'),num('target','Target value'),num('actual','Actual value',undefined,true),pick('direction','Calculation direction',['Higher','Lower']),num('cap','Achievement cap (%)',undefined,true),weight,start,end,freq,status('Active','On Track','At Risk','Completed','Draft')]),
okrs:cfg('Objectives & key results','objective','Monitor progress across individual, department, and organization objectives.',['name','scope','employeeId','completion','dueDate','status'],[f('name','Objective title'),description,pick('scope','Scope',['Individual','Department','Organization']),{...dep,optional:true},{...emp,optional:true},start,date('dueDate','Due date'),pick('priority','Priority',['Medium','High','Low']),status('Draft','Pending Approval','Approved','Active','Completed','At Risk'),f('managerComments','Manager comments','textarea',true),f('keyResults','Key results','results')]),
reviews:cfg('Performance reviews','review','Review component scores and move evaluations through approval.',['name','employeeId','date','score','rating','status'],[f('name','Review name'),dep,emp,ref('cycleId','Performance cycle','cycles'),dateField,num('kpiScore','KPI achievement (%)',100,true),num('okrScore','OKR achievement (%)',100,true),num('behaviorScore','Behavioral score (%)',100,true),f('managerFeedback','Manager feedback','textarea',true),f('employeeComments','Employee comments','textarea',true)]),
assessments:cfg('Behavioral assessments','assessment','Evaluate competencies and record feedback and supporting evidence.',['employeeId','departmentId','date','communication','teamwork'],[dep,emp,dateField,...competencies.map(([key,label])=>num(key,label,undefined,false,1)),f('comments','Manager comments','textarea',true),f('evidence','Supporting evidence','textarea',true)]),
pips:cfg('Performance improvement plans','plan','Track improvement objectives, action plans, and review milestones.',['employeeId','managerId','reviewDate','progress','status'],[dep,emp,{...manager,optional:false},f('concerns','Performance concerns','textarea'),f('objectives','Improvement objectives','textarea'),f('outcomes','Expected outcomes','textarea'),f('actionPlan','Action plan','textarea'),start,date('reviewDate','Review date'),num('progress','Progress (%)',100),status('Active','In Progress','Completed','Closed')]),
compensation:cfg('Compensation management','salary review','Review annual compensation, proposed increments, and approvals.',['employeeId','previousSalary','proposedSalary','increment','bonus','status'],[dep,emp,dateField,num('previousSalary','Previous salary'),num('proposedSalary','Proposed salary'),num('bonus','Performance bonus'),status('Recommended','Approved')]),
grades:cfg('Salary grades','salary grade','Configure compensation grades and annual salary bands.',['name','minimum','maximum'],[name,num('minimum','Minimum salary'),num('maximum','Maximum salary')]),
cycles:cfg('Performance cycles','cycle','Define the periods used for performance evaluations.',['name','frequency','startDate','endDate','status'],[name,start,end,freq,status('Active','Upcoming','Closed')]),
notifications:cfg('Notifications','notification','Review reminders, deadlines, and approval requests.',['name','description','date','read'],[name,description,dateField]),
audit:cfg('Audit log','audit entry','Inspect recorded changes and approvals.',['date','actor','action','entity','entityId'],[]),
settings:cfg('Organization settings','configuration','Configure the weights and rating scale used in performance evaluations.',['name','kpiWeight','okrWeight','behaviorWeight','scaleMax'],[f('name','Organization name'),num('kpiWeight','KPI weight (%)',100),num('okrWeight','OKR weight (%)',100),num('behaviorWeight','Behavioral weight (%)',100),num('scaleMax','Competency scale maximum',10,false,2)]),
users:cfg('User access','user','Manage user accounts, employee links, and access roles.',['name','email','role','employeeId'],[name,f('email','Email','email'),pick('role','Role',roles),emp,f('password','New password','password',true)])
};
export const labels:Record<string,string>={headcount:'Employees',performance:'Avg. score',achievement:'Achievement',completion:'Completion',score:'Final score',rating:'Rating',increment:'Increment',read:'Read status',date:'Date',actor:'Changed by',action:'Action',entity:'Entity',entityId:'Record ID',changes:'Changes',id:'Record ID',status:'Status',uncappedAchievement:'Uncapped achievement',kpiWeight:'KPI weight (%)',okrWeight:'OKR weight (%)',behaviorWeight:'Behavioral weight (%)'};
export function label(module:string,key:string){return config[module]?.fields.find(v=>v.key===key)?.label||labels[key]||key}
export const titleOf=(row:Row|undefined)=>row?.name||row?.id||'—';
export function value(module:string,row:Row,key:string,data:Data):unknown{
 const val=row[key]; const field=config[module]?.fields.find(v=>v.key===key);
 if(module==='departments'&&['headcount','performance'].includes(key)){
 const members=(data.employees||[]).filter(e=>e.departmentId===row.id);
 if(key==='headcount')return members.length;
 const scores=members.filter(e=>typeof e.score==='number');return scores.length?Math.round(scores.reduce((acc,e)=>acc+e.score,0)/scores.length*10)/10:null;
 }
 if(key==='read')return val?'Read':'Unread';
 if(field?.ref&&val)return data[field.ref]?.find(r=>r.id===val)?.name||val;
 return val;
}
export function format(val:unknown,key=''){
 if(val==null||val==='')return '—';
 if(typeof val==='object')return JSON.stringify(val,null,2);
 if(['date','createdAt','updatedAt'].includes(key)&&typeof val==='string'&&val.includes('T'))return new Date(val).toLocaleString();
 if(typeof val==='number'){
 if(['budget','salary','minimum','maximum','previousSalary','proposedSalary','bonus'].includes(key))return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(val);
 if(['achievement','completion','weight','uncappedAchievement','increment','progress','kpiWeight','okrWeight','behaviorWeight'].includes(key))return Number(val.toFixed(2))+'%';
 return Number(val.toFixed(2)).toLocaleString();
 }return String(val);
}
export function permissions(module:string,user:User,row?:Row){
 const superAdmin=user.role===roles[0],hr=superAdmin||user.role===roles[1],man=user.role===roles[2]||user.role===roles[3], goals=['kras','kpis','okrs','reviews','assessments','pips'].includes(module);
 const own=row?.employeeId===user.employeeId;
 const adminOnly=['users','departments','designations'].includes(module);
 const locked=module==='reviews'&&row?.status==='Finalized'||module==='compensation'&&row?.status==='Approved';
 const line=user.role===roles[3],lineGoal=line&&['kras','kpis'].includes(module);
 const ownPersonnel=man&&own&&['reviews','pips','assessments'].includes(module);
 const teamObjective=module==='okrs'&&row&&(row.scope==='Organization'||line&&row.scope!=='Individual');
 const managerEdit=man&&goals&&!ownPersonnel&&!teamObjective&&!(line&&module==='kras');
 const staffEdit=own&&user.role===roles[4]&&(module==='kpis'||module==='okrs'&&row?.scope==='Individual'||module==='reviews'&&row?.status==='Draft');
 const editable=module==='audit'?false:module==='notifications'?true:adminOnly?superAdmin:(hr&&(superAdmin||!['kras','kpis','okrs'].includes(module)))||managerEdit||staffEdit;
 const protectedSelf=module==='users'&&row?.id===user.id||module==='employees'&&row?.id===user.employeeId;
 return {create:editable&&!['audit','settings','notifications'].includes(module)&&(hr||man&&!lineGoal),edit:editable&&!locked,del:editable&&!locked&&!protectedSelf&&!['settings','notifications','audit'].includes(module)&&(hr||managerEdit&&!lineGoal&&module!=='reviews')};
}
export function nextReview(row:Row,user:User){
 const stage=workflow.indexOf(row.status);
 if(stage<0||stage>=4)return '';
 const allowed=(stage===3&&user.role===roles[1])||(stage===0&&row.employeeId===user.employeeId)||(row.employeeId!==user.employeeId&&((stage===1&&user.role===roles[3])||(stage===2&&user.role===roles[2])));
 return allowed?workflow[stage+1]:'';
}
