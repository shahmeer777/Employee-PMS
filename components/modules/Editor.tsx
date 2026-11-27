'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { Plus, Trash2, X } from 'lucide-react';
import type { Data, Row, User } from '../../lib/types';
import { competencies, config, roles, titleOf, type Field } from './config';

export function Modal({title,children,close,wide=false}:{title:string;children:ReactNode;close:()=>void;wide?:boolean}){
 const box=useRef<HTMLDivElement>(null), dismiss=useRef(close);
 useEffect(()=>{dismiss.current=close},[close]);
 useEffect(()=>{
 const previous=document.activeElement as HTMLElement|null;
 const el=box.current; el?.focus();
 const handler=(ev:KeyboardEvent)=>{
 if(ev.key==='Escape'){ev.preventDefault();dismiss.current();return}
 if(ev.key!=='Tab'||!el)return;
 const controls=Array.from(el.querySelectorAll<HTMLElement>('button:not(:disabled),[href],input:not(:disabled),textarea:not(:disabled),select:not(:disabled),[tabindex="0"]'));
 const first=controls[0],last=controls.at(-1);
 if(ev.shiftKey&&(document.activeElement===first||document.activeElement===el)){ev.preventDefault();last?.focus()}
 else if(!ev.shiftKey&&document.activeElement===last){ev.preventDefault();first?.focus()}
 };
 document.addEventListener('keydown',handler);return()=>{document.removeEventListener('keydown',handler);previous?.focus()}
 },[]);
 return <div className="module-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><div className={'module-dialog'+(wide?' wide':'')} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}><div className="module-dialog-head"><h2>{title}</h2><button type="button" className="module-icon" aria-label="Close dialog" onClick={close}><X size={18}/></button></div>{children}</div></div>
}
type Inputs=Record<string,string>;
type Result={name:string;target:string|number;current:string|number;id?:string};
export default function Editor({module,row,data,user,save,close}:{module:string;row?:Row;data:Data;user:User;save:(record:Record<string,unknown>)=>Promise<void>;close:()=>void}){
 const cfg=config[module],staff=user.role===roles[4],line=user.role===roles[3],manager=line||user.role===roles[2],maxScale=Number(row?.scaleMax||data.settings?.[0]?.scaleMax||5);
 const fields=cfg.fields.filter(f=>{
 if(module==='departments'&&!row&&f.key==='headId')return false;
 if(manager&&module==='reviews'&&f.key==='employeeComments')return false;
 if(user.role===roles[1]&&module==='settings'&&f.key==='name')return false;
 if(line&&module==='kpis')return f.key==='actual';
 if(!row)return !(module==='okrs'&&f.key==='managerComments'&&staff);
 if(staff)return (module==='kpis'&&f.key==='actual')||(module==='okrs'&&f.key==='keyResults')||(module==='reviews'&&f.key==='employeeComments');
 return true;
 });
 const defaults=Object.fromEntries(fields.map(f=>[f.key,row?.[f.key]??(f.type==='select'?f.options?.[0]:f.type==='date'&&f.key==='date'?new Date().toISOString().slice(0,10):f.key==='bonus'||f.key==='progress'?0:'')]));
 const {register,handleSubmit,formState:{errors,isSubmitting},setError,control,setValue}=useForm<Inputs>({defaultValues:defaults});
 const [results,setResults]=useState<Result[]>(()=>row?.keyResults?.map((r:Result)=>({...r}))||[{name:'',target:'',current:0}]);
 const [failure,setFailure]=useState('');
 const [dept,employee,selectedScope]=useWatch({control,name:['departmentId','employeeId','scope']});
 const scope=selectedScope||row?.scope;
 function options(f:Field){
 let items=data[f.ref!]||[];
 if(f.key==='headId')items=items.filter(item=>item.departmentId===row?.id);
 if(manager&&f.key==='employeeId'&&['reviews','pips','assessments'].includes(module))items=items.filter(item=>item.id!==user.employeeId);
 if(f.key==='managerId')items=items.filter(item=>item.id!==row?.id);
 if(dept&&['designationId','employeeId','kraId'].includes(f.key))items=items.filter(item=>!item.departmentId||item.departmentId===dept);
 if(employee&&f.key==='kraId')items=items.filter(item=>!item.employeeId||item.employeeId===employee);
 return items;
 }
 const submit=handleSubmit(async values=>{
 setFailure('');
 const out:Record<string,unknown>=row?{id:row.id}:{};
 let invalid=false;
 const fail=(k:string,msg:string)=>{setError(k,{type:'validate',message:msg});invalid=true};
 for(const field of fields){
 const {key,type,label}=field; if(type==='results')continue;
 const raw=String(values[key]??'').trim();
 if(!raw){if(!field.optional||(module==='users'&&!row&&key==='password'))fail(key,'Enter '+label.toLowerCase()+'.');else if(key!=='password'&&!(module==='reviews'&&!row&&key.endsWith('Score')))out[key]=type==='number'||field.ref?null:'';continue}
 if(type==='number'){
 const n=Number(raw),max=module==='assessments'&&competencies.some(([k])=>k===key)?maxScale:field.max;
 if(module==='kpis'&&key==='target'&&n<=0)fail(key,'Enter a target greater than zero.');
 if(!Number.isFinite(n)||n<(field.min??0)||(max!==undefined&&n>max))fail(key,'Enter a value from '+(field.min??0)+(max===undefined?' or greater':' to '+max)+'.');
 else if((key==='scaleMax'||(module==='assessments'&&competencies.some(([k])=>k===key)))&&!Number.isInteger(n))fail(key,'Enter a whole number.');
 out[key]=n;
 }else{
 if(type==='email'&&!z.string().email().safeParse(raw).success)fail(key,'Enter a valid email address.');
 if(type==='password'&&raw.length<12)fail(key,'Use at least 12 characters.');
 if(type==='date'&&!/^\d{4}-\d{2}-\d{2}$/.test(raw))fail(key,'Choose a valid date.');
 if(field.ref&&!options(field).some(r=>r.id===raw))fail(key,'Choose a valid '+label.toLowerCase()+'.');
 out[key]=raw;
 }
 }
 for(const key of ['endDate','dueDate','reviewDate'])if(out.startDate&&out[key]&&String(out[key])<String(out.startDate))fail(key,'Choose a date on or after the start date.');
 if(module==='employees'&&String(out.birthDate)>=String(out.joiningDate))fail('birthDate','Birth date must precede joining date.');
 if(module==='grades'&&Number(out.minimum)>Number(out.maximum))fail('maximum','Maximum salary must cover the minimum.');
 if(module==='settings'&&Number(out.kpiWeight)+Number(out.okrWeight)+Number(out.behaviorWeight)!==100)fail('behaviorWeight','Evaluation weights must total 100%.');
 if(module==='okrs'){
 if(!staff&&!line&&(scope==='Individual'||manager)&&!out.employeeId)fail('employeeId','Choose the employee responsible for this objective.');
 if(!staff&&!line&&scope==='Department'&&!out.departmentId)fail('departmentId','Choose the department for this objective.');
 const parsed=z.array(z.object({name:z.string().trim().min(1),target:z.coerce.number().positive(),current:z.coerce.number().nonnegative(),id:z.string().optional()})).min(1).safeParse(results);
 if(!parsed.success){setFailure('Each key result needs a name, a positive target, and a nonnegative current value.');invalid=true}
 else out.keyResults=parsed.data;
 }
 if(invalid)return;
 try{await save(out)}catch(err){setFailure(err instanceof Error?err.message:'Could not save the record.')}
 });
 function updateResult(i:number,key:keyof Result,v:string){setResults(results.map((r,n)=>n===i?{...r,[key]:v}:r))}
 return <Modal title={(row?'Edit ':'Add ')+cfg.single} close={()=>{if(!isSubmitting)close()}}><form onSubmit={submit} noValidate><div className="module-dialog-body module-form-grid">
 {fields.map(field=>{
 const {key,type,label}=field;
 if(type==='results')return <div key={key} className="module-subsection"><h3>Key results</h3>{results.map((r,i)=><div className="module-key-line" key={i}>
 {(['name','target','current'] as const).map(k=><label key={k} className="module-field">{k==='name'?'Key result':k==='target'?'Target':'Current'}<input value={r[k]} disabled={staff&&k!=='current'} type={k==='name'?'text':'number'} onChange={e=>updateResult(i,k,e.target.value)}/></label>)}
 {!staff&&<button className="module-icon" aria-label={'Remove key result '+(i+1)} disabled={results.length===1} type="button" onClick={()=>setResults(results.filter((_,n)=>i!==n))}><Trash2 size={15}/></button>}</div>)}{!staff&&<button className="module-btn" type="button" onClick={()=>setResults([...results,{name:'',target:'',current:0}])}><Plus size={15}/>Add key result</button>}</div>;
 const registered=register(key);
 return <label className={'module-field'+(type==='textarea'?' wide':'')} key={key}><span>{label}{!field.optional&&<b aria-hidden="true"> *</b>}</span>
 {field.ref||type==='select'?<select {...registered} onChange={e=>{registered.onChange(e);if(key==='departmentId'){for(const k of ['employeeId','designationId','kraId'])if(fields.some(f=>f.key===k))setValue(k,'')}if(key==='employeeId'&&module==='compensation'){const member=data.employees.find(r=>r.id===e.target.value);if(member?.salary!=null)setValue('previousSalary',String(member.salary))}}}><option value="">{field.optional?'None':'Select '+label.toLowerCase()}</option>{field.ref?options(field).map(v=><option key={v.id} value={v.id}>{titleOf(v)}</option>):Array.from(new Set([...(field.options||[]).filter(v=>!(manager&&module==='okrs'&&key==='scope'&&(v==='Organization'||line&&v==='Department'))),...(row?.[key]?[row[key]]:[])])).map(v=><option key={v} value={v}>{v}</option>)}</select>
 :type==='textarea'?<textarea {...registered}/>:<input type={type} {...registered} step={type==='number'?'any':undefined} autoComplete={type==='password'?'new-password':'off'} placeholder={key==='cap'?'Leave blank for uncapped':undefined}/>}
 {errors[key]?.message&&<em role="alert">{String(errors[key]?.message)}</em>}</label>
 })}
 {module==='reviews'&&<p className="module-note">{row?'Every weighted component requires a score to finalize this evaluation.':'Leave component scores blank to use this cycle’s KPI, OKR, and behavioral results. Missing results remain unscored.'}</p>}
 {failure&&<div role="alert" className="module-error wide">{failure}</div>}
 </div><div className="module-dialog-foot"><button type="button" className="module-btn" onClick={close} disabled={isSubmitting}>Cancel</button><button type="submit" className="module-btn primary" disabled={isSubmitting}>{isSubmitting?'Saving…':'Save '+cfg.single}</button></div></form></Modal>
}
