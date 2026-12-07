'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, List, Pencil, Plus, UserRound } from 'lucide-react';
import { attendanceStatuses, attendanceSummary, attendanceToday, isAttendanceWorkday, isWorkedStatus, punctuality, type AttendanceRecord, type AttendanceStatus } from '../lib/attendance';
import { monthlyPerformance } from '../lib/performance-score';
import type { Data, Row, User } from '../lib/types';
import { Modal } from './modules/Editor';
import './modules/modules.css';
import './attendance.css';

type RecordWithVersion = AttendanceRecord & {version:number};
type Summary = ReturnType<typeof attendanceSummary>;
type MonthData = { records:RecordWithVersion[]; summaries:Record<string,Summary>; today:string };
type Selection = {employee:Row; date:string; existing?:RecordWithVersion};
type RequestState = {key:string;data?:MonthData;error?:string};
const activeEmployee=(employee:Row)=>['Active','On Leave'].includes(employee.status);
const getKey=(id:string,date:string)=>id+'|'+date;

function readLink(){
 const [path,query]=(typeof window==='undefined'?'':window.location.hash).split('?');
 const params=new URLSearchParams(query),part=path.startsWith('#attendance/')?path.slice('#attendance/'.length):'';
 let employee='';
 try{employee=part==='punctuality'?params.get('employee')||'':decodeURIComponent(part)}catch{}
 const month=params.get('month')||'';
 return {employee,month:/^\d{4}-(0[1-9]|1[0-2])$/.test(month)?month:'',punctuality:!!part};
}
function formatDate(date:string,options:Intl.DateTimeFormatOptions){
 return new Intl.DateTimeFormat('en-GB',{...options,timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
}
function monthDays(month:string){
 const [year,m]=month.split('-').map(Number);
 return Array.from({length:new Date(Date.UTC(year,m,0)).getUTCDate()},(_,i)=>month+'-'+String(i+1).padStart(2,'0')).filter(isAttendanceWorkday);
}
function displayTime(value:string|null){
 if(!value)return '—';
 const [hour,minute]=value.split(':').map(Number);
 return String(hour%12||12)+':'+String(minute).padStart(2,'0')+(hour>=12?' pm':' am');
}
function Badge({value}:{value:string}){
 const tone=['On time','Present'].includes(value)?'green':['Late','Half day','Missing'].includes(value)?'amber':value==='Absent'?'red':['Casual leave','Sick leave'].includes(value)?'blue':'neutral';
 return <span className={'at-badge '+tone}>{value==='Missing'?'Time missing':value}</span>;
}
function SummaryCard({name,value,detail}:{name:string;value:string|number;detail:string}){
 return <div className="at-summary-card"><span>{name}</span><strong>{value}</strong><small>{detail}</small></div>;
}
function Editor({selection,close,save}:{selection:Selection;close:()=>void;save:(status:AttendanceStatus,time:string|null)=>Promise<void>}){
 const {employee,date,existing}=selection;
 const [status,setStatus]=useState<AttendanceStatus>(existing?.status||'Present');
 const [time,setTime]=useState(existing?.checkIn?.slice(0,5)||'');
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function submit(event:FormEvent<HTMLFormElement>){
 event.preventDefault();if(busy)return;
 if(isWorkedStatus(status)&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)){setError('Enter the time the employee checked in.');return}
 setError('');setBusy(true);
 try{await save(status,isWorkedStatus(status)?time:null)}catch(e){setError(e instanceof Error?e.message:'Attendance could not be saved.')}finally{setBusy(false)}
 }
 return <Modal title={existing?'Edit attendance':'Record attendance'} close={()=>{if(!busy)close()}}>
 <form onSubmit={submit}><div className="module-dialog-body at-edit"><div className="at-person"><UserRound size={18}/><div><strong>{employee.name}</strong><small>{employee.id} · {formatDate(date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</small></div></div>
 <label className="at-field">Attendance status<select value={status} onChange={e=>setStatus(e.target.value as AttendanceStatus)}>{attendanceStatuses.map(s=><option key={s}>{s}</option>)}</select></label>
 {isWorkedStatus(status)&&<label className="at-field">Check-in time (Pakistan time)<input type="time" required value={time} onChange={e=>setTime(e.target.value)}/><small>Check-ins through 9:10 am count as on time.</small></label>}
 {error&&<p className="at-error" role="alert">{error}</p>}</div><div className="module-dialog-foot"><button type="button" className="at-btn" disabled={busy} onClick={close}>Cancel</button><button className="at-btn at-primary" disabled={busy} type="submit"><Check size={15}/>{busy?'Saving…':'Save attendance'}</button></div></form></Modal>
}

export default function Attendance({data,user,initialView}:{data:Data;user:User;initialView?:'punctuality'}){
 const [now]=useState(attendanceToday),[link]=useState(readLink),[date,setDate]=useState(link.month?link.month+'-01':now),[view,setView]=useState<'day'|'month'|'punctuality'>(initialView==='punctuality'||link.punctuality?'punctuality':user.role==='Employee'?'month':'day');
 const month=date.slice(0,7),year=Number(month.slice(0,4));
 const [person,setPerson]=useState(link.employee),[filter,setFilter]=useState(''),[page,setPage]=useState(1),[reload,setReload]=useState(0);
 const [request,setRequest]=useState<RequestState>({key:''}),[selection,setSelection]=useState<Selection|null>(null),[notice,setNotice]=useState('');
 useEffect(()=>{
 const sync=()=>{const next=readLink();if(!next.punctuality)return;setView('punctuality');setPerson(next.employee);if(next.month)setDate(next.month+'-01');setFilter('');setPage(1);setNotice('')};
 window.addEventListener('hashchange',sync);return()=>window.removeEventListener('hashchange',sync);
 },[]);
 const requestKey=[user.id,month,reload].join(':'),result=request.key===requestKey?request.data:undefined,error=request.key===requestKey?request.error:'';
 useEffect(()=>{
 const controller=new AbortController();
 async function load(){
 try{
 const resp=await fetch('/api/attendance?month='+encodeURIComponent(month),{cache:'no-store',signal:controller.signal});
 const body=await resp.json();
 if(!resp.ok)throw Error(body.error||'Could not load attendance.');
 if(!controller.signal.aborted)setRequest({key:requestKey,data:body});
 }catch(e){if(!controller.signal.aborted)setRequest({key:requestKey,error:e instanceof Error?e.message:'Could not load attendance.'})}
 }
 void load();return()=>controller.abort();
 },[requestKey,month]);
 const employees=useMemo(()=>[...(data.employees||[])].sort((a,b)=>String(a.name).localeCompare(String(b.name))),[data.employees]);
 const selected=employees.find(e=>e.id===person);
 const canEdit=['Super Administrator','HR Administrator'].includes(user.role);
 const byDay=useMemo(()=>new Map((result?.records||[]).map(r=>[getKey(r.employeeId,r.date),r])),[result]);
 const today=result?.today||now;
 const recordable=(e:Row,d:string)=>activeEmployee(e)&&isAttendanceWorkday(d)&&d<=today&&(!e.joiningDate||d>=e.joiningDate);
 const rows:Selection[]=view==='day'?employees.filter(e=>(!selected||e.id===selected.id)&&(recordable(e,date)||byDay.has(getKey(e.id,date)))).map(employee=>({employee,date,existing:byDay.get(getKey(employee.id,date))})):selected?monthDays(month).filter(d=>recordable(selected,d)||byDay.has(getKey(selected.id,d))).map(d=>({employee:selected,date:d,existing:byDay.get(getKey(selected.id,d))})).reverse():[];
 const filtered=rows.filter(r=>!filter||(filter==='Late arrivals'?r.existing&&isWorkedStatus(r.existing.status)&&punctuality(r.existing.checkIn)==='Late':(r.existing?.status||'Not recorded')===filter));
 const pages=Math.max(1,Math.ceil(filtered.length/15)),current=Math.min(page,pages);
 const visible=filtered.slice((current-1)*15,current*15);
 const records=rows.flatMap(r=>r.existing?[r.existing]:[]);
 const summary=attendanceSummary(records,year);
 const performance=selected&&view==='punctuality'?monthlyPerformance(selected,data.reviews||[],records,month,today):null;
 const annual=selected?(result?.summaries[selected.id]||attendanceSummary([],year)):null;
 const monthly=view!=='day';
 function switchView(next:'day'|'month'|'punctuality'){setView(next);setFilter('');setPage(1);setNotice('')}
 function selectDate(next:string){if(/^\d{4}-\d{2}-\d{2}$/.test(next)){setDate(next);setPage(1);setNotice('')}}
 async function save(status:AttendanceStatus,time:string|null){
 if(!selection)return;
 const resp=await fetch('/api/attendance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({employeeId:selection.employee.id,date:selection.date,status,checkIn:time,expectedVersion:selection.existing?.version??0})});
 const body=await resp.json();
 if(!resp.ok){
 if(resp.status===409&&/changed|conflict/i.test(body.error||'')){setReload(r=>r+1);setSelection(null);setNotice(body.error||'The record changed. Review it before saving again.');return}
 throw Error(body.error||'Could not save attendance.');
 }
 setSelection(null);setNotice('Attendance saved for '+selection.employee.name+'.');setReload(r=>r+1);
 }
 return <section className="at-page"><header className="at-heading"><div><h1>Attendance</h1><p>Check daily attendance, leave balances, and arrival times.</p></div></header>
 <div className="at-tabs" aria-label="Attendance views"><button aria-pressed={!monthly} onClick={()=>switchView('day')}><List size={16}/>Daily register</button><button aria-pressed={view==='month'} onClick={()=>switchView('month')}><CalendarDays size={16}/>Monthly record</button><button aria-pressed={view==='punctuality'} onClick={()=>switchView('punctuality')}><Clock3 size={16}/>Attendance KPI</button></div>
 <div className="at-filters">
 <label className="at-field">{monthly?'Month':'Date'}{monthly?<input type="month" value={month} onChange={e=>{if(/^\d{4}-\d{2}$/.test(e.target.value))selectDate(e.target.value+(e.target.value===now.slice(0,7)?now.slice(7):'-01'))}}/>:<input type="date" value={date} onChange={e=>selectDate(e.target.value)}/>}</label>
 <label className="at-field">Employee<select value={selected?.id||''} onChange={e=>{setPerson(e.target.value);setPage(1);setNotice('')}}><option value="">{monthly?'Select an employee':'All employees in view'}</option>{employees.map(e=><option key={e.id} value={e.id}>{e.name} · {e.id}</option>)}</select></label>
 <label className="at-field">Status<select disabled={monthly&&!selected} value={filter} onChange={e=>{setFilter(e.target.value);setPage(1)}}><option value="">All statuses</option>{[...attendanceStatuses,'Not recorded','Late arrivals'].map(s=><option key={s}>{s}</option>)}</select></label></div>
 {notice&&<p role="status" className="at-notice">{notice}</p>}
 {monthly&&!selected?<div role="status" className="at-card at-empty">{employees.length?'Select an employee to see their attendance for this month.':'No employees are available in your view.'}</div>:error?<div role="alert" className="at-error">{error} <button className="at-link" onClick={()=>setReload(r=>r+1)}>Try again</button></div>:!result?<div role="status" className="at-empty">Loading attendance…</div>:<>
 {view==='punctuality'&&selected&&annual&&performance?<><h2 className="at-section-title">{selected.name} · monthly attendance score</h2><div className="at-summaries"><SummaryCard name="On time this month" value={summary.punctualityPercent==null?'—':summary.punctualityPercent+'%'} detail={summary.onTime+' on time / '+summary.eligibleCheckIns+' recorded arrivals'}/><SummaryCard name="Late this month" value={summary.late} detail="Arrivals after 9:10 am"/><SummaryCard name="Attendance score" value={performance.attendanceScore==null?'—':performance.attendanceScore+'%'} detail={performance.attendancePoints+' points / '+performance.scoredDays+' scored days'}/><SummaryCard name="Missing times this month" value={summary.missingCheckIns} detail="Excluded from both scores"/></div><div className="at-score-note"><strong>Attendance counts for 10% of your KPI score. Work targets count for 90%.</strong><p>A full day earns 1 point on time or 0.9 if late. A half day earns 0.5 on time or 0.45 if late. An absence earns 0. Approved leave, missing times, and days without a record are left out.</p><p>{performance.recordedDays} of {performance.expectedDays} working days recorded · {performance.leaveDays} days on leave · {performance.unrecordedDays} days without a record</p><a href="#dashboard">See overall score</a></div><button className="at-btn at-punctuality-filter" aria-pressed={filter==='Late arrivals'} onClick={()=>{setFilter(filter==='Late arrivals'?'':'Late arrivals');setPage(1)}}>{filter==='Late arrivals'?'Show all days':'Show late arrivals'}</button></>:monthly&&selected&&annual?<><h2 className="at-section-title">{selected.name} · {year} leave balance</h2><div className="at-summaries"><SummaryCard name="Sick leave left" value={annual.sickRemaining+' days'} detail={annual.sickUsed+' used of 10 days this year'}/><SummaryCard name="Casual leave left" value={annual.casualRemaining+' days'} detail={annual.casualUsed+' used of 10 days this year'}/><SummaryCard name="Days worked this month" value={summary.workedDays} detail={summary.presentDays+' full days · '+summary.halfDays+' half days'}/><SummaryCard name="On time this month" value={summary.punctualityPercent==null?'—':summary.punctualityPercent+'%'} detail={summary.onTime+' of '+summary.eligibleCheckIns+' recorded arrivals'}/></div></>:<div className="at-summaries"><SummaryCard name="Present" value={summary.presentDays} detail={summary.halfDays+' additional half days'}/><SummaryCard name="Absent" value={summary.absentDays} detail={(rows.length-records.length)+' not recorded'}/><SummaryCard name="On leave" value={summary.sickUsed+summary.casualUsed} detail={summary.sickUsed+' sick · '+summary.casualUsed+' casual'}/><SummaryCard name="On time" value={summary.onTime} detail={summary.late+' late arrivals'}/></div>}
 <div className="at-card"><div className="at-table-heading"><h2>{monthly?'Monthly attendance':'Daily attendance'}</h2><span>{formatDate(monthly?month+'-01':date,monthly?{year:'numeric',month:'long'}:{weekday:'short',day:'numeric',month:'long',year:'numeric'})}</span></div>
 <div className="at-table-scroll"><table><thead><tr><th>{monthly?'Date':'Employee'}</th><th>Status</th><th>Check-in</th><th>Arrival</th>{canEdit&&<th>Action</th>}</tr></thead><tbody>{visible.map(r=><tr key={getKey(r.employee.id,r.date)}><td>{monthly?formatDate(r.date,{weekday:'short',day:'numeric',month:'short'}):<button className="at-person-link" onClick={()=>{setPerson(r.employee.id);switchView('month')}}>{r.employee.name}<small>{r.employee.id}</small></button>}</td><td><Badge value={r.existing?.status||'Not recorded'}/></td><td>{displayTime(r.existing?.checkIn||null)}</td><td>{r.existing&&isWorkedStatus(r.existing.status)?<Badge value={punctuality(r.existing.checkIn)}/>:<span aria-label="Not applicable">—</span>}</td>{canEdit&&<td>{activeEmployee(r.employee)?<button className="at-btn at-row-action" onClick={()=>{setNotice('');setSelection(r)}}>{r.existing?<Pencil size={13}/>:<Plus size={13}/>} {r.existing?'Edit':'Record'}</button>:<small>Read only</small>}</td>}</tr>)}</tbody></table></div>
 {!filtered.length&&<p className="at-empty">{!monthly&&!isAttendanceWorkday(date)?'Attendance is recorded Monday to Friday.':!monthly&&date>today?'This date is in the future.':filter?'No attendance matches this status.':'No working days to display for this selection.'}</p>}
 <div className="at-pager"><small>{filtered.length} {filtered.length===1?'entry':'entries'}</small><div><button className="at-btn" aria-label="Previous attendance page" disabled={current<=1} onClick={()=>setPage(current-1)}><ChevronLeft size={15}/></button><span>{current} / {pages}</span><button className="at-btn" aria-label="Next attendance page" disabled={current>=pages} onClick={()=>setPage(current+1)}><ChevronRight size={15}/></button></div></div></div>
 <aside className="at-explainer"><Clock3 size={18}/><div><h2>How punctuality is calculated</h2><p>The workday starts at 9:00 am Pakistan time. A check-in at 9:10 am is on time. From 9:11 am it is late. Divide on-time arrivals by all recorded arrivals and multiply by 100. A half day counts as half a day worked and one arrival. Leave, absences, and missing times are excluded.{summary.missingCheckIns>0?' Missing check-in times excluded: '+summary.missingCheckIns+'.':''}</p></div></aside>
 </>}
 {selection&&<Editor selection={selection} close={()=>setSelection(null)} save={save}/>}</section>
}

