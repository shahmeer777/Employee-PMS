'use client';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, BriefcaseBusiness, Check, CheckCircle2, ClipboardList, FileText, Flag, History, MessageSquare, Pencil, Plus, Search, Target, Trash2 } from 'lucide-react';
import { z } from 'zod';
import type { Data, Row, User } from '../lib/types';
import { Modal } from './modules/Editor';
import './modules/modules.css';
import './office-cases.css';

type Props = { data: Data; user: User; refresh: () => Promise<void>; search?: string };
type Metric = {name:string; weight:number|string; target:number|string; actual:number|null; unit:string; direction:string; source:string; ownerId:string; frequency:string; type:string; ownerName?:string};
type Payload=Record<string,unknown>;
type FormKind='create'|'edit'|'activate'|'agreeGoals'|'evidence'|'flagEvidence'|'resolveEvidence'|'checkIn'|'completeCheckIn'|'openSelf'|'submitSelf'|'recommend'|'calibrateDepartment'|'finalize'|'delete';
type OpenForm={kind:FormKind;index?:number;entryId?:string;version?:number};
const stages=['Draft','Awaiting Agreement','Active','Self Assessment','Manager Review','Department Calibration','HR Calibration','Finalized'];
const stageLabels:Record<string,string>={
 Draft:'Draft goals','Awaiting Agreement':'Employee confirms goals',Active:'Goals in progress',
 'Self Assessment':'Employee review','Manager Review':'Manager review',
 'Department Calibration':'Department score review','HR Calibration':'HR final review',Finalized:'Review complete'
};
const displayStatus=(value:string)=>stageLabels[value]||(value==='Exception'?'Needs checking':value);
const tabs=['Scorecard','Evidence','Check-ins','Calibration','History'] as const;
const tabIcons=[Target,FileText,MessageSquare,ClipboardList,History];
const actionLabels:Record<FormKind,string>={delete:'Delete draft',create:'Create scorecard',edit:'Edit scorecard',activate:'Send goals to employee',agreeGoals:'Confirm my goals',checkIn:'Record check-in',completeCheckIn:'Complete action',evidence:'Add evidence',flagEvidence:'Report a problem',resolveEvidence:'Mark problem as fixed',openSelf:'Ask employee to review results',submitSelf:'Send my review',recommend:'Send manager’s score',calibrateDepartment:'Send department’s score',finalize:'Confirm final score'};
const blankMetric=(ownerId=''):Metric=>({name:'',weight:100,target:100,actual:null,unit:'%',direction:'Higher',source:'',ownerId,frequency:'Monthly',type:'Individual'});
const moneyless=(val:unknown)=>val==null||val===''?'—':typeof val==='number'?val.toLocaleString(undefined,{maximumFractionDigits:2}):String(val);
const metricSchema=z.object({name:z.string().trim().min(1),weight:z.coerce.number().positive().max(100),target:z.coerce.number().positive(),unit:z.string().trim().min(1),direction:z.enum(['Higher','Lower']),source:z.string().trim().min(1),ownerId:z.string().min(1),frequency:z.string().min(1),type:z.enum(['Individual','Shared']),actual:z.number().nullable()});
const list=(row:Row|undefined,key:string):Row[]=>Array.isArray(row?.[key])?row[key]:[];
const who=(data:Data,key:string,value:unknown)=>data[key]?.find(r=>r.id===value)?.name||String(value||'—');
const stamp=(s:unknown)=>s?new Date(String(s).length===10?s+'T12:00:00':String(s)).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}):'—';
function readRoute(){
 if(typeof window==='undefined')return {id:'',metric:'',checkIn:'',tab:''};
 const [path,query]=window.location.hash.slice(1).split('?'),hash=path.split('/'),params=new URLSearchParams(query);
 try{return {id:hash[0]==='office-cases'?decodeURIComponent(hash[1]||''):'',metric:params.get('metric')??'',checkIn:params.get('checkIn')||'',tab:params.get('tab')||''}}catch{return {id:'',metric:'',checkIn:'',tab:''}}
}
function caseUrl(id=''){return '#office-cases'+(id?'/'+encodeURIComponent(id):'')}
function Label({title,children,wide=false}:{title:string;children:ReactNode;wide?:boolean}){return <label className={'oc-field'+(wide?' oc-wide':'')}><span>{title}</span>{children}</label>}
function Button({children,onClick,primary=false,disabled=false}:{children:ReactNode;onClick:()=>void;primary?:boolean;disabled?:boolean}){return <button type="button" disabled={disabled} className={'oc-btn'+(primary?' oc-primary':'')} onClick={onClick}>{children}</button>}
function Status({value}:{value:string}){return <span className={'oc-badge '+(value==='Finalized'||value==='Resolved'||value==='Completed'?'oc-green':value==='Exception'||value==='Awaiting Agreement'?'oc-amber':'')}>{displayStatus(value)}</span>}
function permissions(row:Row,user:User,data:Data){
 const mine=user.employeeId===row.employeeId;
 const superAdmin=user.role==='Super Administrator', hr=user.role==='HR Administrator';
 const department=data.departments?.find(e=>e.id===row.departmentId);
 const dept=user.role==='Department Manager'&&department?.headId===user.employeeId&&!mine;
 const line=['Line Manager','Department Manager'].includes(user.role)&&row.managerId===user.employeeId&&!mine;
 return {mine,manager:superAdmin||line||dept,admin:superAdmin||hr,dept:dept||superAdmin};
}
function templatesFor(ownerId:string){
 const metric=(name:string,weight:number,target:number,unit:string,source:string,type='Individual',direction='Higher'):Metric=>({...blankMetric(ownerId),name,weight,target,unit,source,type,direction});
 return [
 {name:'HR recruitment',metrics:[metric('Shortlists delivered on time',60,95,'%','Recruitment requisition tracker'),metric('Shortlists meeting agreed criteria',40,95,'%','Hiring-panel acceptance log','Shared')]},
 {name:'Finance operations',metrics:[metric('Reconciliations completed on time',60,98,'%','Period-close checklist'),metric('Reconciliations accepted first pass',40,95,'%','Controller sign-off register','Shared')]},
 {name:'Sales accounts',metrics:[metric('Account proposals delivered on time',60,95,'%','CRM proposal tracker'),metric('Quote accuracy',40,98,'%','Team quote audit register','Shared')]},
 {name:'Custom scorecard',metrics:[blankMetric(ownerId)]}
 ];
}

function CaseForm({form,row,data,user,close,save}:{form:OpenForm;row?:Row;data:Data;user:User;close:()=>void;save:(record:Payload)=>Promise<void>}){
 const kind=form.kind, scorecardForm=kind==='create'||kind==='edit',staff=data.employees||[];
 const subjects=staff.filter(e=>user.role.endsWith('Administrator')||e.id!==user.employeeId&&(e.managerId===user.employeeId||user.role==='Department Manager'&&data.departments?.some(d=>d.id===e.departmentId&&d.headId===user.employeeId)));
 const [subject,setSubject]=useState(row?.employeeId||subjects[0]?.id||'');
 const family=who(data,'departments',staff.find(e=>e.id===subject)?.departmentId);
 const defaultTemplate=family==='Finance'?1:family==='Sales'?2:0;
 const eligibleOwners=staff.filter(e=>e.departmentId===staff.find(p=>p.id===subject)?.departmentId);
 const availableCycles=(data.cycles||[]).filter(c=>!(data.officeCases||[]).some(item=>item.employeeId===subject&&item.cycleId===c.id));
 const [template,setTemplate]=useState(kind==='edit'?'Custom scorecard':templatesFor(subject)[defaultTemplate].name);
 const [metrics,setMetrics]=useState<Metric[]>(()=>kind==='edit'?(row?.scorecard||[]).map((m:Metric)=>({...blankMetric(subject),...m})):templatesFor(subject)[defaultTemplate].metrics);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [metricIndex,setMetricIndex]=useState(form.index??0);
 const total=metrics.reduce((sum,m)=>sum+Number(m.weight||0),0);
 const organizationScore=row?.weightedScore==null?'Awaiting complete evidence':moneyless(row.weightedScore)+' / 100';
 const currentEvidence=list(row,'evidence').find(e=>e.id===form.entryId);
 const actionItem=list(row,'checkIns').find(e=>e.id===form.entryId);
 function update(i:number,key:keyof Metric,val:string){setMetrics(prev=>prev.map((m,n)=>i===n?{...m,[key]:val}:m))}
 async function submit(e:FormEvent<HTMLFormElement>){
 e.preventDefault();if(busy)return;setError('');
 const values=Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>;
 let payload:Payload={};
 try{
 if(scorecardForm){
 const parsed=z.array(metricSchema).min(1).safeParse(metrics);
 if(!parsed.success)throw Error('Complete the name, source, owner, frequency, unit, positive target, and weight for every metric.');
 if(Math.abs(total-100)>0.001)throw Error('Metric weights must total 100%. The current total is '+total+'%.');
 payload={name:values.name.trim(),scorecard:parsed.data,...(kind==='create'?{employeeId:subject,cycleId:values.cycleId}:{})};
 }else{
 payload={...values};
 if(['flagEvidence','resolveEvidence'].includes(kind))payload.evidenceId=form.entryId;
 if(kind==='completeCheckIn')payload.checkInId=form.entryId;
 if(kind==='evidence'){payload.metricIndex=metricIndex;payload.actual=values.actual?.trim()?Number(values.actual):null}
 for(const key of ['managerScore','departmentScore','hrScore'])if(key in values)payload[key]=Number(values[key]);
 }
 if(kind!=='create')payload={...payload,id:row?.id,version:form.version,intent:kind};
 setBusy(true);await save(payload);
 }catch(err){setError(err instanceof Error?err.message:'The change could not be saved.')}finally{setBusy(false)}
 }
 const text=(key:string,label:string,initial='',required=true)=><Label title={label} wide><textarea name={key} required={required} defaultValue={initial} rows={3} maxLength={3000}/></Label>;
 const score=(key:string,label:string,initial?:number)=><Label title={label}><input name={key} type="number" min="0" max="100" step=".01" defaultValue={initial??''} required/></Label>;
 return <Modal wide={scorecardForm} title={actionLabels[kind]} close={()=>{if(!busy)close()}}><form className="oc-form" onSubmit={submit}><div className="module-dialog-body oc-form-grid">
 {scorecardForm&&<>
 <Label title="Scorecard name" wide><input name="name" required maxLength={160} defaultValue={row?.name||''} placeholder="e.g. Quarterly operations scorecard"/></Label>
 {kind==='create'&&<><Label title="Employee"><select required value={subject} onChange={e=>{const id=e.target.value;setMetrics(metrics.map(m=>({...m,ownerId:staff.find(p=>p.id===m.ownerId)?.departmentId===staff.find(p=>p.id===id)?.departmentId&&m.ownerId!==subject?m.ownerId:id})));setSubject(id)}}>{subjects.map(r=><option key={r.id} value={r.id}>{r.name} · {r.id}</option>)}</select></Label>
 <Label title="Performance cycle"><select key={subject} name="cycleId" required defaultValue={availableCycles.find(c=>['Open','Active'].includes(c.status))?.id||''}><option value="">Select a cycle</option>{availableCycles.map(r=><option key={r.id} value={r.id}>{r.name} · {r.status}</option>)}</select></Label>
 <Label title="Scorecard template" wide><select value={template} onChange={e=>{setTemplate(e.target.value);setMetrics(templatesFor(subject).find(t=>t.name===e.target.value)!.metrics)}}>{templatesFor(subject).map(t=><option key={t.name}>{t.name}</option>)}</select></Label></>}
 <div className="oc-wide oc-metric-heading"><h3>Performance metrics</h3><span className={total===100?'oc-total':'oc-total oc-over'}>{moneyless(total)}% assigned</span></div>
 {metrics.map((m,i)=><fieldset key={i} className="oc-metric-editor"><legend>Metric {i+1}</legend><div className="oc-metric-fields">
 <Label title="Metric name" wide><input required value={m.name} onChange={e=>update(i,'name',e.target.value)}/></Label>
 {(['weight','target','unit'] as const).map(k=><Label key={k} title={k==='weight'?'Weight (%)':k==='target'?'Target':'Unit'}><input required type={k==='unit'?'text':'number'} step="any" min={k==='unit'?undefined:0.000001} max={k==='weight'?100:undefined} value={m[k]} onChange={e=>update(i,k,e.target.value)}/></Label>)}
 <Label title="Direction"><select value={m.direction} onChange={e=>update(i,'direction',e.target.value)}><option value="Higher">Higher is better</option><option value="Lower">Lower is better</option></select></Label>
 <Label title="Measure type"><select value={m.type} onChange={e=>update(i,'type',e.target.value)}><option>Individual</option><option>Shared</option></select></Label>
 <Label title="Update frequency"><select value={m.frequency} onChange={e=>update(i,'frequency',e.target.value)}>{Array.from(new Set(['Weekly','Monthly','Quarterly','Annual',m.frequency])).map(v=><option key={v}>{v}</option>)}</select></Label>
 <Label title="Metric owner"><select value={m.ownerId} required onChange={e=>update(i,'ownerId',e.target.value)}><option value="">Choose an owner</option>{eligibleOwners.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></Label>
 <Label title="Where results come from" wide><input required value={m.source} onChange={e=>update(i,'source',e.target.value)}/></Label>
 </div><Button disabled={metrics.length===1} onClick={()=>setMetrics(metrics.filter((_,n)=>i!==n))}><Trash2 size={14}/>Remove metric</Button></fieldset>)}
 <div className="oc-wide"><Button onClick={()=>setMetrics([...metrics,{...blankMetric(subject),weight:Math.max(0,100-total)}])}><Plus size={15}/>Add metric</Button></div></>}
 {kind==='delete'&&<p className="oc-wide">Permanently delete the draft scorecard “{row?.name}” for {who(data,'employees',row?.employeeId)}?</p>}
 {kind==='activate'&&<p className="oc-wide">Send this scorecard to {who(data,'employees',row?.employeeId)} to confirm the measures, targets, and weights.</p>}
 {kind==='agreeGoals'&&text('comment','Note for your manager (optional)','',false)}
 {kind==='evidence'&&<><Label title="Metric" wide><select value={metricIndex} onChange={e=>setMetricIndex(Number(e.target.value))}>{(row?.scorecard||[]).map((m:Metric,i:number)=><option value={i} key={i}>{m.name}</option>)}</select></Label>
 <Label title="Evidence title" wide><input name="name" required maxLength={160}/></Label><Label title="Where to find the evidence" wide><input name="reference" required maxLength={1000} placeholder="Report ID, document link, or record reference"/></Label>
 <Label title={'Actual result ('+(row?.scorecard?.[metricIndex]?.unit||'units')+')'}><input name="actual" type="number" min="0" step="any" placeholder="Leave blank if unavailable"/></Label></>}
 {kind==='flagEvidence'&&<><p className="oc-wide">{currentEvidence?.name}</p>{text('reason','What needs checking?')}</>}
 {kind==='resolveEvidence'&&<><p className="oc-wide">{currentEvidence?.name} · {currentEvidence?.reason}</p>{text('resolution','How did you fix the problem? Include the record you checked.')}</>}
 {kind==='checkIn'&&<>{text('comment','What did you discuss, and what will happen next?')}<Label title="Who will do it?"><select required name="ownerId" defaultValue={subject}>{eligibleOwners.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></Label><Label title="Due date"><input name="dueDate" type="date" required/></Label></>}
 {kind==='completeCheckIn'&&<><p className="oc-wide">{actionItem?.comment}</p>{text('comment','What did you finish?')}</>}
 {kind==='openSelf'&&<p className="oc-wide">Ask {who(data,'employees',row?.employeeId)} to describe what went well and what they could improve.</p>}
 {kind==='submitSelf'&&text('selfAssessment','How did you do against your goals?',row?.selfAssessment)}
 {['recommend','calibrateDepartment','finalize'].includes(kind)&&<div className="oc-basis oc-wide"><div><span className="oc-kicker">Score from recorded results</span><strong>{organizationScore}</strong></div><p>{kind==='recommend'?row?.selfAssessment:kind==='calibrateDepartment'?row?.managerRecommendation:row?.departmentReason}</p></div>}
 {kind==='recommend'&&<>{score('managerScore','Manager’s proposed score (0–100)',row?.managerScore??row?.weightedScore)}{text('managerRecommendation','Which results support your score?',row?.managerRecommendation)}</>}
 {kind==='calibrateDepartment'&&<>{score('departmentScore','Department score (0–100)',row?.managerScore)}{text('departmentReason','Why did the department keep or change the manager’s score?',row?.departmentReason)}</>}
 {kind==='finalize'&&<>{score('hrScore','Final score (0–100)',row?.departmentScore)}{text('hrReason','Why did HR choose this final score?',row?.hrReason)}<p className="oc-wide oc-muted">After you confirm, the final rating is saved and the scorecard is locked.</p></>}
 {error&&<p role="alert" className="oc-error oc-wide">{error}</p>}</div>
 <div className="module-dialog-foot"><Button disabled={busy} onClick={close}>Cancel</Button><button className="oc-btn oc-primary" type="submit" disabled={busy}>{busy?'Saving…':actionLabels[kind]}</button></div></form></Modal>
}

function StagePanel({row,user,data,launch}:{row:Row;user:User;data:Data;launch:(kind:FormKind)=>void}){
 const rights=permissions(row,user,data),current=stages.indexOf(row.status);
 const next:([FormKind,boolean]|null)[]=[['activate',rights.manager||rights.admin],['agreeGoals',rights.mine],['openSelf',rights.manager||rights.admin],['submitSelf',rights.mine],['recommend',rights.manager&&!rights.mine],['calibrateDepartment',rights.dept&&!rights.mine],['finalize',rights.admin&&!rights.mine],null];
 const pending=next[current];
 return <aside className="oc-card oc-stage"><h2>Review steps</h2><ol>{stages.map((stage,i)=><li key={stage} className={i===current?'current':i<current?'done':''}><span>{i<current?<Check size={12}/>:i+1}</span><div>{stageLabels[stage]}{i===current&&<small>Current stage</small>}</div></li>)}</ol>
 {pending?.[1]&&<Button primary onClick={()=>launch(pending[0])}>{actionLabels[pending[0]]}<ArrowRight size={14}/></Button>}
 {pending&&!pending[1]&&<p className="oc-muted">{['The manager is preparing the goals.','The employee needs to confirm the goals.','The employee and manager can add results and check-in notes.','The employee is reviewing their results.','The manager needs to propose a score.','The department head needs to review the manager’s score.','HR needs to confirm the final score.'][current]}</p>}
 </aside>
}
function CaseDetail({row,data,user,route,launch}:{row:Row;data:Data;user:User;route:ReturnType<typeof readRoute>;launch:(kind:FormKind,index?:number,entryId?:string)=>void}){
 const [tab,setTab]=useState<typeof tabs[number]>(route.checkIn?'Check-ins':route.metric!==''?'Evidence':route.tab==='calibration'?'Calibration':'Scorecard');
 const [evidenceFilter,setEvidenceFilter]=useState(route.metric),[checkInFilter,setCheckInFilter]=useState(route.checkIn);
 const metrics:Metric[]=row.scorecard||[],evidence=list(row,'evidence'),checks=list(row,'checkIns'),events=list(row,'history');
 const rights=permissions(row,user,data),progressStage=['Active','Self Assessment','Manager Review'].includes(row.status),unlocked=row.status!=='Finalized',exceptions=evidence.filter(r=>r.status==='Exception').length;
 const canEvidence=progressStage&&(rights.mine||rights.manager||rights.admin),canManageEvidence=unlocked&&(rights.manager||rights.admin);
 const employee=who(data,'employees',row.employeeId),cycle=who(data,'cycles',row.cycleId);
 const changeTab=(value:typeof tabs[number])=>{setTab(value);setEvidenceFilter('');setCheckInFilter('')};
 const details=(key:string,title:string)=> <div key={key}><dt>{title}</dt><dd>{moneyless(row[key])}</dd></div>;
 return <><a href={caseUrl()} className="oc-back"><ArrowLeft size={15}/>All performance cases</a>
 <header className="oc-detail-heading"><div className="oc-kicker">{cycle}</div><h1>{row.name}</h1><div className="oc-detail-meta"><span>{employee}</span><i/> <span>{who(data,'departments',row.departmentId)}</span><i/><span>Manager · {row.managerName||who(data,'employees',row.managerId)}</span></div></header>
 <div className="oc-case-layout"><div className="oc-card oc-main-card"><div className="oc-tabs" role="tablist" aria-label="Case details">{tabs.map((name,i)=>{const Icon=tabIcons[i];return <button key={name} role="tab" aria-selected={tab===name} onClick={()=>changeTab(name)}><Icon size={15}/>{name==='Calibration'?'Scores & feedback':name}{name==='Evidence'&&exceptions>0&&<b>{exceptions}</b>}</button>})}</div>
 <div className="oc-card-body" role="tabpanel" aria-label={tab}>
 {tab==='Scorecard'&&<><div className="oc-section-heading"><div><h2>Goals and targets</h2><p>{metrics.length} goals · {moneyless(metrics.reduce((v,m)=>v+Number(m.weight),0))}% total weight</p></div>{row.status==='Draft'&&(rights.manager||rights.admin)&&<div className="oc-actions"><Button onClick={()=>launch('edit')}><Pencil size={14}/>Edit scorecard</Button><Button onClick={()=>launch('delete')}><Trash2 size={14}/>Delete draft</Button></div>}</div>
 <div className="oc-basis"><div><span className="oc-kicker">Score from recorded results</span><strong>{row.weightedScore==null?'Waiting for results':moneyless(row.weightedScore)+' / 100'}</strong></div><p>A goal worth 40% can add up to 40 points. Meeting or beating its target earns all 40.</p></div>
 {row.agreedAt&&<p className="oc-agreement"><CheckCircle2 size={15}/>Goals agreed {stamp(row.agreedAt)}{row.agreementComment?' · '+row.agreementComment:''}</p>}
 {metrics.map((m,i)=><article className="oc-metric" key={i}><div className="oc-section-heading"><div><span className="oc-kicker">{m.type||'Individual'} indicator</span><h3>{m.name}</h3></div><span className="oc-weight">{m.weight}% weight</span></div>
 <div className="oc-numbers"><div><small>Target</small><strong>{moneyless(m.target)} <em>{m.unit}</em></strong></div><div><small>Actual</small><strong>{m.actual==null?'Awaiting evidence':moneyless(m.actual)} <em>{m.actual!=null?m.unit:''}</em></strong></div><div><small>Direction</small><strong>{m.direction==='Lower'?'Lower is better':'Higher is better'}</strong></div></div>
 <dl className="oc-facts"><div><dt>Where results come from</dt><dd>{m.source||'—'}</dd></div><div><dt>Owner</dt><dd>{m.ownerName||who(data,'employees',m.ownerId)}</dd></div><div><dt>Frequency</dt><dd>{m.frequency||'—'}</dd></div></dl>
 <button className="oc-text" onClick={()=>{setTab('Evidence');setEvidenceFilter(String(i))}}>View evidence ({evidence.filter(r=>Number(r.metricIndex)===i).length})<ArrowRight size={13}/></button></article>)}</>}
 {tab==='Evidence'&&<><div className="oc-section-heading"><div><h2>Evidence for each goal</h2><p>{evidence.length} records · {exceptions} problems to check</p></div>{canEvidence&&<Button onClick={()=>launch('evidence',Number(evidenceFilter||0))}><Plus size={15}/>Add evidence</Button>}</div>
 <Label title="Filter by goal"><select value={evidenceFilter} onChange={e=>setEvidenceFilter(e.target.value)}><option value="">All goals</option>{metrics.map((m,i)=><option key={i} value={i}>{m.name}</option>)}</select></Label>
 {evidence.filter(r=>evidenceFilter===''||Number(r.metricIndex)===Number(evidenceFilter)).length===0&&<p className="oc-empty">No evidence for these goals yet.</p>}
 {evidence.filter(r=>evidenceFilter===''||Number(r.metricIndex)===Number(evidenceFilter)).slice().reverse().map(r=><article className="oc-record" key={r.id}><div className="oc-section-heading"><div><span className="oc-kicker">{metrics[r.metricIndex]?.name||'Scorecard'}</span><h3>{r.name}</h3></div><Status value={r.status}/></div><dl className="oc-facts"><div><dt>Reference</dt><dd>{/^https?:\/\//i.test(r.reference||'')?<a href={r.reference} target="_blank" rel="noreferrer">{r.reference}</a>:r.reference}</dd></div>{'actual' in r&&<div><dt>Reported result</dt><dd>{moneyless(r.actual)}</dd></div>}{r.reason&&<div><dt>Problem reported</dt><dd>{r.reason}</dd></div>}{r.resolution&&<div><dt>Resolution</dt><dd>{r.resolution}</dd></div>}</dl>
 {(canManageEvidence||unlocked&&rights.mine)&&r.status!=='Exception'&&<Button onClick={()=>launch('flagEvidence',undefined,r.id)}><Flag size={14}/>Report a problem</Button>}{canManageEvidence&&r.status==='Exception'&&<Button onClick={()=>launch('resolveEvidence',undefined,r.id)}><CheckCircle2 size={14}/>Mark problem as fixed</Button>}</article>)}</>}
 {tab==='Check-ins'&&<><div className="oc-section-heading"><div><h2>Check-ins & actions</h2><p>{checks.filter(r=>r.status!=='Completed').length} open actions</p></div>{progressStage&&(rights.manager||rights.admin||rights.mine)&&<Button onClick={()=>launch('checkIn')}><Plus size={14}/>Record check-in</Button>}</div>
 {checkInFilter&&<Button onClick={()=>setCheckInFilter('')}>Show all check-ins</Button>}{checks.filter(r=>!checkInFilter||r.id===checkInFilter).length===0&&<p className="oc-empty">No check-ins to display.</p>}
 {checks.filter(r=>!checkInFilter||r.id===checkInFilter).slice().reverse().map(r=><article className="oc-record" key={r.id}><div className="oc-section-heading"><div><span className="oc-kicker">{stamp(r.date)} · {r.actor}</span><h3>{r.comment}</h3></div><Status value={r.status||'Open'}/></div><dl className="oc-facts"><div><dt>Who will do it?</dt><dd>{r.ownerName||who(data,'employees',r.ownerId)}</dd></div><div><dt>Due date</dt><dd>{stamp(r.dueDate)}</dd></div>{r.completionComment&&<div><dt>Completion</dt><dd>{r.completionComment}</dd></div>}</dl>{unlocked&&r.status!=='Completed'&&rights.manager&&<Button onClick={()=>launch('completeCheckIn',undefined,r.id)}><Check size={14}/>Complete action</Button>}</article>)}</>}
 {tab==='Calibration'&&<><div className="oc-section-heading"><div><h2>Scores and feedback</h2><p>Follow the employee’s comments and see who chose each score.</p></div></div>
 <dl className="oc-summary-score">{details('weightedScore','Score from recorded results')}</dl><div className="oc-evaluation"><h3>Employee’s review</h3><p>{row.selfAssessment||'Awaiting submission.'}</p></div>
 {([['Manager’s proposed score','managerScore','managerRecommendation'],['Department’s score','departmentScore','departmentReason'],['HR’s final score','hrScore','hrReason']] as const).map(([title,sk,rk])=><div className="oc-evaluation" key={sk}><div className="oc-section-heading"><h3>{title}</h3><strong>{row[sk]==null?'Pending':moneyless(row[sk])+' / 100'}</strong></div>{row[rk]&&<p>{row[rk]}</p>}</div>)}
 {row.status==='Finalized'&&<dl className="oc-summary-score">{details('score','Final score')}{details('rating','Final rating')}</dl>}</>}
 {tab==='History'&&<><div className="oc-section-heading"><div><h2>Case history</h2><p>The latest update appears first.</p></div></div>{events.length?events.slice().reverse().map((r,i)=><article className="oc-history" key={i}><span className="oc-dot"/><div><h3>{actionLabels[r.action as FormKind]||r.action}</h3><small>{r.actor} · {stamp(r.date)}</small>{r.comment&&<p>{r.comment}</p>}</div></article>):<p className="oc-empty">No case events yet.</p>}</>}
 </div></div><StagePanel row={row} user={user} data={data} launch={launch}/></div></>
}

export default function OfficeCases({data,user,refresh,search=''}:Props){
 const [route,setRoute]=useState(readRoute),[form,setForm]=useState<OpenForm|null>(null),[query,setQuery]=useState(''),[stage,setStage]=useState(''),[message,setMessage]=useState('');
 useEffect(()=>{const change=()=>{setRoute(readRoute());setForm(null);setMessage('')};window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change)},[]);
 const records=data.officeCases||[],row=records.find(r=>r.id===route.id);
 const filtered=records.filter(r=>{const text=[r.id,r.name,r.status,displayStatus(r.status),who(data,'employees',r.employeeId),who(data,'departments',r.departmentId),who(data,'cycles',r.cycleId)].join(' ').toLowerCase();return (!stage||stage===r.status)&&[query,search].every(v=>text.includes(v.trim().toLowerCase()))});
 function launch(kind:FormKind,index?:number,entryId?:string){setMessage('');setForm({kind,index,entryId,version:row?.version})}
 async function save(payload:Payload){
 const create=form?.kind==='create';
 const response=await fetch('/api/data',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({module:'officeCases',action:create?'create':form?.kind==='delete'?'delete':'update',record:payload})});
 const result=await response.json();
 if(!response.ok){if(response.status===409){await refresh();if(String(result.error).includes('has changed'))throw Error('Another person updated this case. Close this form and reopen it to use the latest version.')}throw Error(result.error||'Could not save the scorecard.')}
 await refresh();setForm(null);if(create&&result.record?.id)window.location.hash=caseUrl(result.record.id);if(form?.kind==='delete')window.location.hash=caseUrl();
 setMessage(create?'Scorecard created.':'Case updated.');
 }
 return <section className="oc-page">{row?<CaseDetail key={JSON.stringify(route)} route={route} row={row} user={user} data={data} launch={launch}/>:route.id?<><a className="oc-back" href={caseUrl()}><ArrowLeft size={15}/>All performance cases</a><h1>Case unavailable</h1><p>This case is outside your current workspace or has been removed.</p></>:<>
 <header className="oc-heading"><div><h1>Office performance cases</h1><p>Set goals, record results, and follow each employee’s review.</p></div>{user.role!=='Employee'&&<Button primary onClick={()=>launch('create')}><Plus size={15}/>Create scorecard</Button>}</header>
 <div className="oc-card"><div className="oc-list-tools"><label className="oc-search"><Search size={16}/><input aria-label="Search performance cases" placeholder="Search cases or employees" value={query} onChange={e=>setQuery(e.target.value)}/></label><select aria-label="Filter by stage" value={stage} onChange={e=>setStage(e.target.value)}><option value="">All review steps</option>{stages.map(s=><option key={s} value={s}>{stageLabels[s]}</option>)}</select><small>{filtered.length} {filtered.length===1?'case':'cases'}</small></div><div className="oc-table-scroll"><table><thead><tr><th>Performance case</th><th>Employee</th><th>Cycle</th><th>Stage</th><th>Problems to check</th><th><span className="oc-sr">View</span></th></tr></thead><tbody>{filtered.map(r=><tr key={r.id}><td><a className="oc-case-name" href={caseUrl(r.id)}><span className="oc-file"><BriefcaseBusiness size={17}/></span><span>{r.name}<small>{who(data,'departments',r.departmentId)}</small></span></a></td><td>{who(data,'employees',r.employeeId)}</td><td>{who(data,'cycles',r.cycleId)}</td><td><Status value={r.status}/></td><td>{list(r,'evidence').filter(e=>e.status==='Exception').length}</td><td><a className="oc-text" aria-label={'Open '+r.name} href={caseUrl(r.id)}><ArrowRight size={16}/></a></td></tr>)}</tbody></table></div>{!filtered.length&&<p className="oc-empty">No performance cases match this selection.</p>}</div></>}
 {message&&<p className="oc-feedback" role="status">{message}</p>}
 {form&&<CaseForm key={[form.kind,form.entryId,form.index,form.version].join(':')} form={form} row={row} data={data} user={user} close={()=>setForm(null)} save={save}/>}</section>
}

