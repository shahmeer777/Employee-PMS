import type { Data, Row, User } from '../../lib/types';

export type Field = { key:string; label:string; type?:string; options?:string[]; ref?:string; optional?:boolean; min?:number; max?:number };
export type Config = { title:string; single:string; description:string; fields:Field[]; cols:string[] };
const f=(key:string,label:string,type='text',optional=false):Field=>({key,label,type,optional});
const num=(key:string,label:string,max?:number,optional=false,min=0):Field=>({key,label,type:'number',min,max,optional});
const pick=(key:string,label:string,options:string[]):Field=>({key,label,type:'select',options});
const ref=(key:string,label:string,source:string,optional=false):Field=>({key,label,ref:source,optional});
const name=f('name','Name'), description=f('description','Description','textarea',true), dep=ref('departmentId','Department','departments'), emp=ref('employeeId','Employee','employees'), des=ref('designationId','Job title','designations'), manager=ref('managerId','Manager','employees',true), weight=num('weight','Weight (%)',100);
const date=(key:string,label:string)=>f(key,label,'date');
const start=date('startDate','Start date'), end=date('endDate','End date'), dateField=date('date','Date');
const status=(...values:string[])=>pick('status','Status',values), freq=pick('frequency','Review frequency',['Monthly','Quarterly','Half-yearly','Annual']);
const cfg=(title:string,single:string,description:string,cols:string[],fields:Field[]):Config=>({title,single,description,cols,fields});
export const competencies=[['communication','Communication'],['teamwork','Teamwork'],['leadership','Leadership'],['problemSolving','Problem solving'],['accountability','Accountability'],['adaptability','Adaptability'],['timeManagement','Time management'],['professionalism','Professionalism']];
export const roles=['Super Administrator','HR Administrator','Department Manager','Line Manager','Employee'];
export const workflow=['Draft','Manager Review','Department Approval','HR Approval','Finalized'];
export const config:Record<string,Config>={
employees:cfg('Employees','employee','Find an employee’s contact details, job title, and manager.',['name','departmentId','designationId','location','status'],[f('name','Full name'),f('email','Work email','email'),f('phone','Phone number','tel'),pick('gender','Gender',['Female','Male','Non-binary','Prefer not to say']),date('birthDate','Date of birth'),dep,des,pick('employmentType','Employment type',['Full-time','Part-time','Contract','Internship']),manager,date('joiningDate','Date joined'),status('Active','On Leave','Inactive'),num('salary','Annual salary'),ref('gradeId','Pay grade','grades'),f('location','Location')]),
departments:cfg('Departments','department','See who leads each department, how many people work there, and its budget.',['name','headId','headcount','performance','budget'],[name,ref('headId','Department head','employees',true),f('objectives','Department goals','textarea',true),description,num('budget','Annual budget')]),
designations:cfg('Job titles','job title','See which job titles belong to each department.',['name','departmentId','description'],[name,dep,description]),
kras:cfg('KRAs','KRA','Key Result Areas define the outcomes an employee is responsible for.',['name','departmentId','employeeId','weight','status'],[name,description,dep,des,emp,weight,f('criteria','How to measure the work','textarea'),f('outcome','Expected result','textarea'),f('period','Review period'),status('Active','Draft','Completed','Inactive')]),
kpis:cfg('KPIs','KPI','Key Performance Indicators measure performance against defined targets.',['name','employeeId','departmentId','target','actual','achievement','status'],[name,description,dep,emp,ref('kraId','Related KRA','kras'),f('unit','Unit'),num('target','Target value'),num('actual','Actual result',undefined,true),pick('direction','Which result is better?',['Higher','Lower']),num('cap','Maximum achievement (%)',undefined,true),weight,start,end,freq,status('Active','On Track','At Risk','Completed','Draft')]),
okrs:cfg('OKRs','OKR','Objectives and Key Results pair each objective with measurable results that track progress.',['name','scope','employeeId','completion','dueDate','status'],[f('name','Objective name'),description,pick('scope','Who the objective is for',['Individual','Department','Organization']),{...dep,optional:true},{...emp,optional:true},start,date('dueDate','Due date'),pick('priority','Priority',['Medium','High','Low']),status('Draft','Pending Approval','Approved','Active','Completed','At Risk'),f('managerComments','Manager comments','textarea',true),f('keyResults','Key results','results')]),
reviews:cfg('Performance reviews','review','Check the scores, read feedback, and see who needs to approve each review.',['name','employeeId','date','score','rating','status'],[f('name','Review name'),dep,emp,ref('cycleId','Review period','cycles'),dateField,num('kpiScore','Target achievement (%)',100,true),num('okrScore','Goal completion (%)',100,true),num('behaviorScore','Work habits score (%)',100,true),f('managerFeedback','Manager feedback','textarea',true),f('employeeComments','Employee comments','textarea',true)]),
assessments:cfg('Work habits','work habits review','Rate everyday skills such as teamwork and communication, and give examples.',['employeeId','departmentId','date','communication','teamwork'],[dep,emp,dateField,...competencies.map(([key,label])=>num(key,label,undefined,false,1)),f('comments','Manager comments','textarea',true),f('evidence','Supporting evidence','textarea',true)]),
pips:cfg('Improvement plans','plan','Agree on what needs to improve, who will help, and when to review progress.',['employeeId','managerId','reviewDate','progress','status'],[dep,emp,{...manager,optional:false},f('concerns','Performance concerns','textarea'),f('objectives','What needs to improve','textarea'),f('outcomes','Expected results','textarea'),f('actionPlan','Action plan','textarea'),start,date('reviewDate','Review date'),num('progress','Progress (%)',100),status('Active','In Progress','Completed','Closed')]),
compensation:cfg('Pay reviews','pay review','Compare current pay with proposed changes and see which changes HR has approved.',['employeeId','previousSalary','proposedSalary','increment','bonus','status'],[dep,emp,dateField,num('previousSalary','Previous salary'),num('proposedSalary','Proposed salary'),num('bonus','Performance bonus'),status('Recommended','Approved')]),
grades:cfg('Pay grades','pay grade','Set the minimum and maximum annual salary for each grade.',['name','minimum','maximum'],[name,num('minimum','Minimum salary'),num('maximum','Maximum salary')]),
cycles:cfg('Review periods','review period','Set the dates for each round of performance reviews.',['name','frequency','startDate','endDate','status'],[name,start,end,freq,status('Active','Upcoming','Closed')]),
notifications:cfg('Notifications','notification','Review reminders, deadlines, and approval requests.',['name','description','date','read'],[name,description,dateField]),
audit:cfg('Audit log','audit entry','See who changed a record or approved a review, and when.',['date','actor','action','entity','entityId'],[]),
settings:cfg('Organization settings','configuration','Choose how much each part of a review counts and how work habits are rated.',['name','kpiWeight','okrWeight','behaviorWeight','scaleMax'],[f('name','Organization name'),num('kpiWeight','Target weight (%)',100),num('okrWeight','Goal weight (%)',100),num('behaviorWeight','Work habits weight (%)',100),num('scaleMax','Highest work habits rating',10,false,2)]),
users:cfg('User access','user','Link each account to an employee and choose what they can access.',['name','email','role','employeeId'],[name,f('email','Email','email'),pick('role','Role',roles),emp,f('password','New password','password',true)])
};
export const labels:Record<string,string>={headcount:'Employees',performance:'Average score',achievement:'Achievement',completion:'Completion',score:'Final score',rating:'Rating',increment:'Pay change',read:'Read status',date:'Date',actor:'Changed by',action:'Action',entity:'Record type',entityId:'Record ID',changes:'Changes',id:'Record ID',status:'Status',uncappedAchievement:'Achievement before the cap',kpiWeight:'Target weight (%)',okrWeight:'Goal weight (%)',behaviorWeight:'Work habits weight (%)'};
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
