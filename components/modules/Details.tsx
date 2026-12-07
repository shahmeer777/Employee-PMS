import { useState } from 'react';
import { ArrowLeft, ArrowRight, Pencil } from 'lucide-react';
import type { Data, Row, User } from '../../lib/types';
import { numberOrNull, ratio, type History, type Result } from '../../lib/server/model';
import { config, format, label, nextReview, permissions, titleOf, value } from './config';
import { Modal } from './Editor';

export function Avatar({name,big=false}:{name:string;big?:boolean}){return <span aria-hidden="true" className={'module-avatar'+(big?' big':'')}>{name.split(' ').filter(Boolean).slice(0,2).map(s=>s[0]).join('').toUpperCase()}</span>}

export function Measurement({text,unit}: {text:string; unit?:string}) {
 const label = unit?.trim();
 return <span className="module-measurement">{text}{label && text!=='—' && <>{label==='%'?'':' '}<small className="module-unit">{label}</small></>}</span>;
}

function Grid({module,row,keys,data}:{module:string;row:Row;keys:string[];data:Data}){
 return <div className="module-detail-grid">{keys.filter(k=>k in row||['performance','headcount'].includes(k)).map(key=><dl key={key}><dt>{label(module,key)}</dt><dd>{format(value(module,row,key,data),key)}</dd></dl>)}</div>
}

type ScoreTone = 'green' | 'blue' | 'gold';
type ScoreSegment = { amount: number | null; tone: ScoreTone };
const scoreText = (score: number | null) => format(score, 'achievement');
const pointFormat = new Intl.NumberFormat('en-US',{maximumFractionDigits:3});

function ScoreTrack({segments, max = 100}: {segments: ScoreSegment[]; max?: number}) {
 return <div className="module-score-track" aria-hidden="true">
   {segments.map(({amount,tone})=><span key={tone} data-tone={tone} style={{width: Math.max(0, Math.min(max, amount ?? 0)) / max * 100 + '%'}}/>)}
 </div>;
}

function ScoreHeading({title,score,note}: {title:string; score:number|null; note:string}) {
 return <div className="module-score-heading">
   <div><h3>{title}</h3><p>{note}</p></div>
   <strong>{scoreText(score)}</strong>
 </div>;
}

function ObjectiveScore({row}: {row:Row}) {
 const completion = numberOrNull(row.completion);
 const results: Result[] = row.keyResults || [];
 return <section className="module-score-visual" aria-label="Objective progress">
   <ScoreHeading title="Objective completion" score={completion} note="The average of the key result percentages."/>
   <ScoreTrack segments={[{amount:completion,tone:'green'}]}/>
   <h4>Key results</h4>
   {results.length ? <ul className="module-score-list">
     {results.map(({name,current,target},i)=>{
       const score = ratio(current,target,'Higher',100);
       return <li key={i}>
         <div className="module-score-line"><span>{name}<small>{format(current)} of {format(target)}</small></span><b>{scoreText(score)}</b></div>
         <ScoreTrack segments={[{amount:score,tone:'green'}]}/>
       </li>;
     })}
   </ul> : <p className="module-note">No key results yet.</p>}
 </section>;
}

function IndicatorScore({row}: {row:Row}) {
 const achievement = numberOrNull(row.achievement);
 const maximum = Math.ceil(Math.max(100, achievement ?? 0) / 20) * 20;
 const lower = row.direction === 'Lower';
 const explanation = lower && numberOrNull(row.actual) === 0
   ? row.cap == null ? 'A zero result needs an achievement cap before it can be scored.' : 'A zero result earns the configured maximum.'
   : lower ? 'Lower is better. Target ÷ actual result × 100.' : 'Higher is better. Actual result ÷ target × 100.';
 return <section className="module-score-visual" aria-label="KPI result">
   <ScoreHeading title="KPI achievement" score={achievement} note={explanation}/>
   <ScoreTrack segments={[{amount:achievement,tone:'blue'}]} max={maximum}/>
   <div className="module-score-scale"><span>0%</span><span>{maximum}%</span></div>
   <dl className="module-score-facts">
     <div><dt>Target</dt><dd><Measurement text={format(row.target)} unit={row.unit}/></dd></div>
     <div><dt>Actual result</dt><dd><Measurement text={format(row.actual)} unit={row.unit}/></dd></div>
   </dl>
   {row.cap!=null&&<p className="module-note">Achievement is capped at {row.cap}%.</p>}
 </section>;
}

const reviewComponents: {key:string; label:string; tone:ScoreTone}[] = [
 {key:'kpi',label:'KPI',tone:'green'},
 {key:'okr',label:'OKR',tone:'blue'},
 {key:'behavior',label:'Work habits',tone:'gold'},
];

function ReviewScore({row}: {row:Row}) {
 const total = numberOrNull(row.score);
 const contributions = reviewComponents.map(({key,label,tone})=>{
   const score = numberOrNull(row[key+'Score']);
   const weight = numberOrNull(row[key+'Weight']);
   const points = weight===0 ? 0 : score===null || weight===null ? null : Math.min(100,score)*weight/100;
   return {label,tone,score,weight,points};
 });
 return <section className="module-score-visual" aria-label="Performance review score">
   <ScoreHeading title="Overall review score" score={total} note={total===null?'Waiting for all required scores.':row.rating || 'Points from KPI, OKR, and work habits.'}/>
   <ScoreTrack segments={contributions.map(({points,tone})=>({amount:points,tone}))}/>
   <div className="module-score-scale"><span>0 points</span><span>100 points</span></div>
   <ul className="module-score-list module-score-contributions">
     {contributions.map(({label,tone,score,weight,points})=><li key={label} className="module-score-line">
       <span><i data-tone={tone} aria-hidden="true"/>{label}<small>{scoreText(score)} score × {scoreText(weight)} weight</small></span>
       <b>{points===null ? 'Pending' : pointFormat.format(points)+' pts'}</b>
     </li>)}
   </ul>
   <p className="module-note">Add the points, then round the total to two decimal places.</p>
   {row.breakdown&&<p className="module-note">At approval, the KPI score used 90% job targets ({scoreText(numberOrNull(row.breakdown.jobScore))}) and 10% attendance ({scoreText(numberOrNull(row.breakdown.attendanceScore))}).</p>}
 </section>;
}

function ProgressHistory({module,row}: {module:string; row:Row}) {
 const history: History[] = row.history ?? [];
 const objective = module==='okrs';
 return <section className="module-subsection">
   <h3>Progress history</h3>
   {history.length ? <ul className="module-score-list">{history.slice().reverse().map(({date,value},i)=><li key={i}>
     <div className="module-score-line"><time dateTime={date}>{format(date,'date')}</time><b>{objective ? scoreText(value) : format(value)+' '+(row.unit||'')}</b></div>
     {objective&&<ScoreTrack segments={[{amount:value,tone:'green'}]}/>}
   </li>)}</ul> : <p className="module-note">No progress updates yet.</p>}
 </section>;
}

const visualFields: Record<string,string[]> = {
 okrs:['completion'],
 kpis:['achievement','target','actual','unit','cap'],
 reviews:['score','rating','kpiScore','okrScore','behaviorScore'],
};

const employeeTabs=[['overview','Overview'],['personal','Personal details'],['employment','Job details'],['kras',config.kras.title],['kpis',config.kpis.title],['okrs',config.okrs.title],['reviews','Performance reviews'],['officeCases','Goals and check-ins'],['compensation','Pay history']];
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
 <>
 {module==='okrs'&&<ObjectiveScore row={row}/>}
 {module==='kpis'&&<IndicatorScore row={row}/>}
 {module==='reviews'&&<ReviewScore row={row}/>}
 {module==='okrs'&&<ProgressHistory module={module} row={row}/>}
 <div className={visualFields[module] ? 'module-subsection' : undefined}>
   {visualFields[module]&&<h3>Record details</h3>}
   <Grid module={module} row={row} data={data} keys={Array.from(new Set(['id',...cfg.fields.map(f=>f.key),...cfg.cols,...(module==='kpis'?['uncappedAchievement']:[]),...(module==='audit'?['changes']:[])])).filter(k=>!['keyResults','password','history',...(visualFields[module]||[])].includes(k))}/>
 </div>
 {module==='kpis'&&<ProgressHistory module={module} row={row}/>}
 </>}
 {error&&<p role="alert" className="module-error">{error}</p>}
 </div></div>
 </div><div className="module-dialog-foot"><button className="module-btn" disabled={busy} onClick={close}>Close</button>{module!=='notifications'&&permissions(module,user,row).edit&&<button className={stage?"module-btn":"module-btn primary"} disabled={busy} onClick={()=>edit(module,row)}><Pencil size={14}/>Edit {cfg.single}</button>}{stage&&<button className="module-btn primary" disabled={busy} onClick={async()=>{try{await advance(module,row,stage)}catch(e){setError(e instanceof Error?e.message:'Could not update review.')}}}>{stage==='Finalized'?'Finalize evaluation':'Submit for '+stage.toLowerCase()}</button>}</div></Modal>
}
