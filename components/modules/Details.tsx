import { useState } from 'react';
import { ArrowLeft, ArrowRight, Pencil } from 'lucide-react';
import type { Data, Row, User } from '../../lib/types';
import { config, format, label, nextReview, permissions, titleOf, value } from './config';
import { Modal } from './Editor';

export function Avatar({name,big=false}:{name:string;big?:boolean}){return <span aria-hidden="true" className={'module-avatar'+(big?' big':'')}>{name.split(' ').filter(Boolean).slice(0,2).map(s=>s[0]).join('').toUpperCase()}</span>}
function Grid({module,row,keys,data}:{module:string;row:Row;keys:string[];data:Data}){
 return <div className="module-detail-grid">{keys.filter(k=>k in row||['performance','headcount'].includes(k)).map(key=><dl key={key}><dt>{label(module,key)}</dt><dd>{format(value(module,row,key,data),key)}</dd></dl>)}</div>
}
const employeeTabs=[['overview','Overview'],['personal','Personal details'],['employment','Job details'],['kras','Job duties'],['kpis','Targets (KPIs)'],['okrs','Goals'],['reviews','Performance reviews'],['officeCases','Goals and check-ins'],['compensation','Pay history']];
type Selection={module:string;id:string};
export default function Details({initial,data,user,close,edit,advance,busy}:{initial:Selection;data:Data;user:User;close:()=>void;edit:(m:string,r:Row)=>void;advance:(m:string,r:Row,status:string)=>Promise<void>;busy:boolean}){
 const [stack,setStack]=useState([initial]),[tab,setTab]=useState('overview'),[error,setError]=useState('');
 const {module,id}=stack[stack.length-1],row=data[module]?.find(r=>r.id===id);
 if(!row)return null;
 const cfg=config[module];
 const hasSalary=user.role.endsWith('Administrator')||(user.role==='Employee'&&row.id===user.employeeId);
 const tabs=module==='employees'?employeeTabs.filter(([key])=>key!=='compensation'||hasSalary):module==='departments'?[['overview','Overview'],['employees','Employees']]:[];
 const open=(m:string,r:Row)=>{setStack([...stack,{module:m,id:r.id}]);setTab('overview');setError('')};
 const related=(m:string)=>{
 const rows=(data[m]||[]).filter(r=>module==='departments'?r.departmentId===id:r.employeeId===id);
 if(m==='officeCases')return rows.length?<div>{rows.map(c=><a className="module-related" key={c.id} href={'#office-cases/'+encodeURIComponent(c.id)} onClick={close}><span><strong>{c.name}</strong><small>{[data.cycles?.find(cycle=>cycle.id===c.cycleId)?.name,c.status,c.status==='Finalized'?c.rating:null].filter(Boolean).join(' · ')}</small></span><ArrowRight size={15}/></a>)}</div>:<div className="module-empty">No office scorecards for this employee.</div>;
 return rows.length?<div>{rows.map(r=><button key={r.id} className="module-related" onClick={()=>open(m,r)}><span><strong>{r.name||(m==='compensation'?'Salary review · '+format(r.date):titleOf(r))}</strong><small>{[r.id,r.status,r.score!=null?'Score '+r.score:null,r.achievement!=null?r.achievement+'% achieved':null].filter(Boolean).join(' · ')}</small></span><ArrowRight size={15}/></button>)}</div>:<div className="module-empty">No {cfg.single==='department'?'employees':config[m].title.toLowerCase()} to display.</div>
 };
 const stage=module==='reviews'?nextReview(row,user):'';
 return <Modal wide title={module==='employees'?'Employee profile':row.name||cfg.single[0].toUpperCase()+cfg.single.slice(1)} close={close}>
 <div className="module-dialog-body">
 {stack.length>1&&<button className="module-btn back" onClick={()=>{setStack(stack.slice(0,-1));setTab('overview');setError('')}}><ArrowLeft size={14}/>Back</button>}
 {module==='employees'&&<div className="module-summary"><Avatar name={row.name} big/><div><strong>{row.name}</strong><small>{row.id} · {format(value(module,row,'designationId',data))}</small></div></div>}
 <div className={tabs.length?'detail-layout':'detail-content'}>
 {!!tabs.length&&<nav className="detail-navigation" aria-label="Profile sections">
   <label className="detail-picker">Section<select value={tab} onChange={e=>setTab(e.target.value)}>{tabs.map(([k,title])=><option key={k} value={k}>{title}</option>)}</select></label>
   {tabs.map(([k,title])=><button key={k} aria-current={k===tab?'true':undefined} onClick={()=>setTab(k)}>{title}</button>)}
 </nav>}
 <div className="detail-pane">{!!tabs.length&&<h3>{tabs.find(([key])=>key===tab)?.[1]}</h3>}
 {module==='employees'?tab==='overview'?<Grid module={module} row={row} data={data} keys={['id','departmentId','designationId','managerId','status','score','rating','location']}/>:tab==='personal'?<Grid module={module} row={row} data={data} keys={['name','email','phone','birthDate','gender','location']}/>:tab==='employment'?<Grid module={module} row={row} data={data} keys={['departmentId','designationId','employmentType','managerId','joiningDate','status','gradeId','salary']}/>:related(tab)
 :module==='departments'&&tab==='employees'?related('employees'):
 <><Grid module={module} row={row} data={data} keys={Array.from(new Set(['id',...cfg.fields.map(f=>f.key),...cfg.cols,...(module==='reviews'?['kpiWeight','okrWeight','behaviorWeight']:[]),...(module==='kpis'?['uncappedAchievement']:[]),...(module==='audit'?['changes']:[])])).filter(k=>!['keyResults','password','history'].includes(k))}/>
 {module==='reviews'&&row.breakdown&&<div className="module-message">At final approval, job targets scored {format(row.breakdown.jobScore)} and attendance scored {format(row.breakdown.attendanceScore)}. The KPI score was {format(row.kpiScore)} (90% job targets and 10% attendance).</div>}
 {module==='reviews'&&row.score==null&&<p className="module-message">Awaiting a score for each weighted component.</p>}
 {module==='reviews'&&<div className="module-subsection"><h3>Score calculation</h3><div className="module-scroll"><table className="module-table"><thead><tr><th>Component</th><th>Score</th><th>Weight</th><th>Weighted points</th></tr></thead><tbody>{[['kpi','KPI achievement'],['okr','OKR achievement'],['behavior','Behavioral competencies']].map(([k,title])=>{const score=row[k+'Score'],weight=row[k+'Weight'];return <tr key={k}><td>{title}</td><td>{score==null?'Awaiting score':format(score)}</td><td>{weight}%</td><td>{Number(weight)===0?'0':score==null?'—':format(Math.min(100,score)*weight/100)}</td></tr>})}</tbody></table></div></div>}
 {module==='kpis'&&<p className="module-message">{row.cap==null?'Uncapped achievement':('Achievement capped at '+row.cap+'%')}. {row.direction==='Lower'?'Lower values indicate better performance.':'Higher values indicate better performance.'}</p>}
 {module==='okrs'&&<div className="module-subsection"><h3>Key results</h3>{(row.keyResults||[]).map((r:{name:string;current:number;target:number},i:number)=><div className="module-item" key={i}><strong>{r.name}</strong><small>{r.current} of {r.target} · {r.target>0?Math.min(100,Math.round(100*r.current/r.target))+'%':'Awaiting target'}</small></div>)}</div>}
 {['kpis','okrs'].includes(module)&&<div className="module-subsection"><h3>Progress history</h3>{row.history?.length?row.history.slice().reverse().map((r:{date:string;value:number},i:number)=><div className="module-history" key={i}><time>{format(r.date,'date')}</time><strong>{format(r.value)}{module==='okrs'?'%':' '+(row.unit||'')}</strong></div>):<p className="module-note">No progress updates yet.</p>}</div>}
 </>}
 {error&&<p role="alert" className="module-error">{error}</p>}
 </div></div>
 </div><div className="module-dialog-foot"><button className="module-btn" disabled={busy} onClick={close}>Close</button>{module!=='notifications'&&permissions(module,user,row).edit&&<button className={stage?"module-btn":"module-btn primary"} disabled={busy} onClick={()=>edit(module,row)}><Pencil size={14}/>Edit {cfg.single}</button>}{stage&&<button className="module-btn primary" disabled={busy} onClick={async()=>{try{await advance(module,row,stage)}catch(e){setError(e instanceof Error?e.message:'Could not update review.')}}}>{stage==='Finalized'?'Finalize evaluation':'Submit for '+stage.toLowerCase()}</button>}</div></Modal>
}
