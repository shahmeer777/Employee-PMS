'use client';
import { useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, Bell, Check, ChevronLeft, ChevronRight, Download, Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { Data, Row, User } from '../lib/types';
import { config, format, label, permissions, titleOf, value } from './modules/config';
import Editor, { Modal } from './modules/Editor';
import Details, { Avatar, Measurement } from './modules/Details';
import './modules/modules.css';

type Props={module:string;data:Data;user:User;refresh:()=>Promise<void>;search?:string};
type Dialog={type:'edit'|'details'|'delete';module:string;row?:Row};
export default function Modules(props:Props){return <ModulePage key={props.module} {...props}/>}
function ModulePage({module:section,data,user,refresh,search=''}:Props){
 const [sub,setSub]=useState(section), [query,setQuery]=useState(''),[filters,setFilters]=useState<Record<string,string>>({}),[page,setPage]=useState(1),[size,setSize]=useState(10),[sort,setSort]=useState({key:'',ascending:true}),[dialog,setDialog]=useState<Dialog|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState<{text:string;error?:boolean}|null>(null),[failure,setFailure]=useState('');
 const moduleKey=sub, cfg=config[moduleKey];
 useEffect(()=>{if(message){const timer=setTimeout(()=>setMessage(null),5000);return()=>clearTimeout(timer)}},[message]);
 const cols=cfg?.cols.filter(k=>k!=='budget'||user.role.endsWith('Administrator'))||[];
 const rows=useMemo(()=>{
 let list=(data[moduleKey]||[]).filter(r=>Object.entries(filters).every(([key,val])=>!val||String(r[key])===val));
 const terms=[query,search].map(t=>t.trim().toLowerCase()).filter(Boolean);
 if(terms.length)list=list.filter(r=>{const content=['id',...new Set([...(cfg?.cols||[]),'email','employeeId','departmentId'])].map(k=>format(value(moduleKey,r,k,data),k)).join(' ').toLowerCase();return terms.every(term=>content.includes(term))});
 if(sort.key)list=[...list].sort((a,b)=>{const x=value(moduleKey,a,sort.key,data),y=value(moduleKey,b,sort.key,data);return (typeof x==='number'&&typeof y==='number'?x-y:String(x??'').localeCompare(String(y??''),undefined,{numeric:true}))*(sort.ascending?1:-1)});
 return list;
 },[cfg,data,filters,moduleKey,query,search,sort]);
 if(!cfg)return null;
 const max=Math.max(1,Math.ceil(rows.length/size)),current=Math.min(page,max),shown=rows.slice((current-1)*size,current*size),perms=permissions(moduleKey,user);
 const accessTabs=section==='settings'?['settings','cycles','grades',...(user.role==='Super Administrator'?['users']:[])]:section==='compensation'&&user.role.endsWith('Administrator')?['compensation','grades']:[];
 function selectSub(m:string){setSub(m);setQuery('');setFilters({});setPage(1);setSort({key:'',ascending:true})}
 function open(type:Dialog['type'],m:string,r?:Row){setFailure('');setDialog({type,module:m,row:r})}
 async function mutate(m:string,action:'create'|'update'|'delete',record:Record<string,unknown>){
 setBusy(true);
 try{const response=await fetch('/api/data',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({module:m,action,record})});
 const json=await response.json();if(!response.ok||json.error)throw new Error(json.error||'Could not save the change.');
 await refresh();
 }finally{setBusy(false)}
 }
 const filterKeys=moduleKey==='employees'?['departmentId','designationId','status']:moduleKey==='notifications'?['read']:moduleKey==='audit'?['action','entity']:['departmentId','employeeId','status','role','scope'].filter(key=>cfg.fields.some(f=>f.key===key)).slice(0,4);
 async function exportRows(){
 setBusy(true);
 try{const ExcelJS=await import('exceljs'),wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('Employee directory');
 const keys=['id',...cfg.fields.map(f=>f.key),'score','rating'].filter(key=>rows.some(row=>key in row));
 ws.columns=keys.map(key=>({header:label(moduleKey,key),key,width:key==='email'?35:22}));
 for(const row of rows)ws.addRow(Object.fromEntries(keys.map(k=>[k,value(moduleKey,row,k,data)??''])));
 ws.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};ws.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF173759'}};
 ws.views=[{state:'frozen',ySplit:1}];const bytes=await wb.xlsx.writeBuffer();const href=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const a=document.createElement('a');a.href=href;a.download='engro-employee-directory.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);setMessage({text:'Employee directory exported.'});
 }catch{setMessage({text:'Could not export employee records.',error:true})}finally{setBusy(false)}
 }
 function renderCell(row:Row,key:string,i:number){
 const text=format(value(moduleKey,row,key,data),key);
 if(i===0)return <button className="module-cell-link" onClick={()=>open('details',moduleKey,row)}>{moduleKey==='employees'?<span className="module-identity"><Avatar name={row.name}/><span>{text}<small>{row.id}</small></span></span>:<>{text}<small>{moduleKey==='audit'?row.name:row.id}</small></>}</button>;
 if(moduleKey==='kpis'&&(key==='target'||key==='actual'))return <Measurement text={text} unit={row.unit}/>;
 if(key==='status'||key==='read'||key==='priority'){const color=/active|completed|approved|finalized|on track/i.test(text)&&!/^inactive$/i.test(text)?'good':/risk|pending|approval|review|recommended|high/i.test(text)?'amber':/unread|progress|leave/i.test(text)?'blue':'';return <span className={'module-pill '+color}>{text}</span>}
 if(['completion','achievement','progress'].includes(key)&&row[key]!=null)return <span>{text}<span className="module-statusbar"><span style={{width:Math.max(0,Math.min(100,row[key]))+'%'}}/></span></span>;
 return <span title={text}>{text.length>80?text.slice(0,78)+'…':text}</span>
 }
 return <section className="module-page"><header className="module-heading"><div><h1>{cfg.title}</h1><p>{cfg.description}</p></div><div className="module-title-actions">
 {moduleKey==='kpis'&&<a className="module-btn" href="#attendance/punctuality">Attendance and punctuality</a>}
 {moduleKey==='employees'&&<button className="module-btn" disabled={busy||!rows.length} onClick={exportRows}><Download size={15}/>Export Excel</button>}
 {perms.create&&<button className="module-btn primary" onClick={()=>open('edit',moduleKey)}><Plus size={16}/>Add {cfg.single}</button>}
 </div></header>
 {accessTabs.length>0&&<div className="module-tabs module-settings-nav">{accessTabs.map(m=><button key={m} className={m===moduleKey?'active':''} onClick={()=>selectSub(m)}>{config[m].title}</button>)}</div>}
 <div className="module-panel"><div className="module-toolbar"><label className="module-search"><Search size={16}/><input aria-label={'Search '+cfg.title.toLowerCase()} placeholder={'Search '+cfg.title.toLowerCase()+'…'} value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/></label>
 {filterKeys.map(key=>{
 const raw=Array.from(new Set((data[moduleKey]||[]).map(r=>r[key]).filter(v=>v!==null&&v!==undefined&&v!=='')));
 const source=cfg.fields.find(f=>f.key===key)?.ref,items=raw.map(v=>({id:String(v),name:key==='read'?(v?'Read':'Unread'):source?titleOf(data[source]?.find(r=>r.id===v)):' '+v})).sort((a,b)=>a.name.localeCompare(b.name));
 return <select key={key} aria-label={'Filter by '+label(moduleKey,key)} value={filters[key]||''} onChange={e=>{setFilters({...filters,[key]:e.target.value});setPage(1)}}><option value="">{label(moduleKey,key)} · All</option>{items.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select>})}
 {Object.values(filters).some(Boolean)&&<button className="module-btn" onClick={()=>{setFilters({});setPage(1)}}>Clear filters</button>}
 </div><div className="module-scroll"><table className="module-table"><thead><tr>{cols.map(key=><th key={key} aria-sort={sort.key===key?(sort.ascending?'ascending':'descending'):'none'}><button onClick={()=>{setSort({key,ascending:sort.key===key?!sort.ascending:true});setPage(1)}}>{label(moduleKey,key)}<ArrowDownUp size={12}/></button></th>)}<th>Actions</th></tr></thead><tbody>{shown.map(row=><tr key={row.id}>{cols.map((key,i)=><td key={key}>{renderCell(row,key,i)}</td>)}<td><div className="module-actions"><button className="module-icon" title="View details" aria-label={'View '+(row.name||row.id)} onClick={()=>open('details',moduleKey,row)}><Eye size={15}/></button>
 {moduleKey==='notifications'?<button className="module-icon" disabled={busy} title={row.read?'Mark unread':'Mark read'} aria-label={row.read?'Mark unread':'Mark read'} onClick={async()=>{try{await mutate(moduleKey,'update',{id:row.id,read:!row.read});setMessage({text:row.read?'Marked as unread.':'Marked as read.'})}catch(e){setMessage({text:e instanceof Error?e.message:'Could not update notification.',error:true})}}}>{row.read?<Bell size={15}/>:<Check size={15}/>}</button>:permissions(moduleKey,user,row).edit&&<button className="module-icon" title={'Edit '+cfg.single} aria-label={'Edit '+(row.name||row.id)} onClick={()=>open('edit',moduleKey,row)}><Pencil size={15}/></button>}
 {permissions(moduleKey,user,row).del&&<button className="module-icon" title={'Delete '+cfg.single} aria-label={'Delete '+(row.name||row.id)} onClick={()=>open('delete',moduleKey,row)}><Trash2 size={15}/></button>}</div></td></tr>)}</tbody></table></div>
 {!shown.length&&<div className="module-empty">{query||search||Object.values(filters).some(Boolean)?'No records match your search or filters.':'No records available.'}</div>}
 <div className="module-pager"><span>{rows.length?(current-1)*size+1:0}–{Math.min(current*size,rows.length)} of {rows.length.toLocaleString()} records</span><div className="module-actions"><select aria-label="Rows per page" value={size} onChange={e=>{setSize(Number(e.target.value));setPage(1)}}>{[10,25,50].map(n=><option key={n} value={n}>{n} per page</option>)}</select><button className="module-icon" disabled={current<=1} aria-label="Previous page" onClick={()=>setPage(current-1)}><ChevronLeft size={16}/></button><span>{current} / {max}</span><button className="module-icon" disabled={current>=max} aria-label="Next page" onClick={()=>setPage(current+1)}><ChevronRight size={16}/></button></div></div></div>
 {dialog?.type==='edit'&&<Editor key={dialog.module+(dialog.row?.id||'new')} module={dialog.module} row={dialog.row} data={data} user={user} close={()=>setDialog(null)} save={async record=>{await mutate(dialog.module,dialog.row?'update':'create',record);setDialog(null);setMessage({text:config[dialog.module].single+' saved.'})}}/>}
 {dialog?.type==='details'&&dialog.row&&<Details initial={{module:dialog.module,id:dialog.row.id}} data={data} user={user} close={()=>setDialog(null)} edit={(m,r)=>open('edit',m,r)} busy={busy} advance={async(m,r,status)=>{await mutate(m,'update',{id:r.id,status});setMessage({text:'Evaluation moved to '+status.toLowerCase()+'.'})}}/>}
 {dialog?.type==='delete'&&dialog.row&&<Modal title={'Delete '+config[dialog.module].single+'?'} close={()=>{if(!busy)setDialog(null)}}><div className="module-dialog-body"><p>Delete <strong>{dialog.row.name||dialog.row.id}</strong> ({dialog.row.id})? {dialog.module==='employees'?'This removes linked goals, evaluations, compensation records, notifications, and the employee account.':'This permanently removes the record.'}</p>{failure&&<p role="alert" className="module-error">{failure}</p>}</div><div className="module-dialog-foot"><button className="module-btn" disabled={busy} onClick={()=>setDialog(null)}>Cancel</button><button className="module-btn danger" disabled={busy} onClick={async()=>{try{await mutate(dialog.module,'delete',{id:dialog.row!.id});setDialog(null);setMessage({text:'Record deleted.'})}catch(e){setFailure(e instanceof Error?e.message:'Could not delete the record.')}}}>{busy?'Deleting…':'Delete '+config[dialog.module].single}</button></div></Modal>}
 {message&&<div role="status" className={'module-toast'+(message.error?' error':'')}>{message.text}</div>}</section>
}
