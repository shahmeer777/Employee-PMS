"use client";
import {useCallback,useRef,useState,useEffect,type FormEvent} from 'react';
import {LayoutDashboard,Users,Building2,Briefcase,Target,ChartColumn,Flag,ClipboardCheck,UserCheck,TrendingUp,Wallet,FileChartColumn,Bell,History,Settings,Menu,LogOut,Search,ChevronRight} from 'lucide-react';
import Login from "./Login";
import styles from "./WorkspaceLoader.module.css";
import Dashboard from './Dashboard';
import Reports from './Reports';
import Modules from './Modules';
import OfficeCases from './OfficeCases';
import Attendance from './Attendance';
import {CalendarDays} from 'lucide-react';
import type {Data,User} from '../lib/types';
const nav=[
 ['dashboard','Overview',LayoutDashboard],['employees','Employees',Users],['attendance','Attendance',CalendarDays],['office-cases','Goals and check-ins',Target],['reviews','Performance reviews',ClipboardCheck],['reports','Reports',FileChartColumn],['departments','Departments',Building2],['designations','Job titles',Briefcase],['kras','Job duties',Target],['kpis','Targets (KPIs)',ChartColumn],['okrs','Goals',Flag],['assessments','Work habits',UserCheck],['pips','Improvement plans',TrendingUp],['compensation','Pay reviews',Wallet],['notifications','Notifications',Bell],['audit','Activity log',History],['settings','Settings',Settings]
] as const;
function WorkspaceLoader() {
 return (
  <main className={styles.screen}>
   <div className={styles.lockup} role="status">
    <svg viewBox="0 0 206 70" width="206" height="70" aria-hidden="true">
     <defs>
      <mask id="engro-ink" maskUnits="userSpaceOnUse" x="0" y="0" width="67" height="47" style={{maskType:"alpha"}}>
       <image href="/engro-holdings.svg" width="206" height="70"/>
      </mask>
      <linearGradient id="engro-light">
       <stop stopColor="white" stopOpacity="0"/>
       <stop offset=".5" stopColor="white" stopOpacity=".56"/>
       <stop offset="1" stopColor="white" stopOpacity="0"/>
      </linearGradient>
     </defs>
     <image href="/engro-holdings.svg" width="206" height="70"/>
     <g mask="url(#engro-ink)">
      <path className={styles.light} d="M-38 0h22l-13 48h-22z" fill="url(#engro-light)"/>
     </g>
    </svg>
    <span>Opening Engro workspace…</span>
   </div>
  </main>
 );
}
export default function Workspace(){
 const [session,setSession]=useState<{user:User,data:Data}|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[busy,setBusy]=useState(false),[page,setPage]=useState('dashboard'),[search,setSearch]=useState(''),[drawer,setDrawer]=useState(false);
 const [collapsed,setCollapsed]=useState(false),[profile,setProfile]=useState(false);
 const [showMore,setShowMore]=useState(false);
 const [lookup,setLookup]=useState("");
 const nextSearch=useRef(""),searchInput=useRef<HTMLInputElement>(null);
 useEffect(()=>{const focus=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();searchInput.current?.focus()}};window.addEventListener("keydown",focus);return()=>window.removeEventListener("keydown",focus)},[]);
 const refresh=useCallback(async()=>{const r=await fetch('/api/data',{cache:'no-store'});if(r.status===401){setSession(null);return}if(!r.ok)throw Error('Workspace data could not be loaded');setSession(await r.json())},[]);
 useEffect(()=>{function sync(){setPage(location.hash.slice(1)||'dashboard');setSearch(nextSearch.current);nextSearch.current='';setLookup('');setDrawer(false)}const init=window.setTimeout(()=>{sync();refresh().catch(e=>setError(e.message)).finally(()=>setLoading(false))},0);window.addEventListener('hashchange',sync);return()=>{window.clearTimeout(init);window.removeEventListener('hashchange',sync)}},[refresh]);
 function navigate(id:string){location.hash=id;setDrawer(false)}
 async function login(event:FormEvent<HTMLFormElement>){event.preventDefault();const form=new FormData(event.currentTarget);setBusy(true);setError('');try{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:form.get('email'),password:form.get('password')})});if(!r.ok)throw Error((await r.json()).error||'Sign in failed');await refresh()}catch(err){setError(err instanceof Error?err.message:'Connection failed')}finally{setBusy(false)}}
 if(loading)return <WorkspaceLoader/>;
 if(!session)return <Login login={login} busy={busy} error={error}/>;
 const {user,data}=session,links=nav.filter(([id])=>!['settings','audit'].includes(id)||['Super Administrator','HR Administrator'].includes(user.role));
 const current=links.find(([id])=>id===page.split("/")[0])||links[0];
 const unread=data.notifications.filter(item=>!item.read).length;
 const noticeLabel=unread ? `Notifications, ${unread} unread` : "Notifications";
 const primaryIds=new Set(["dashboard","attendance","office-cases","reviews",...(user.role==="Employee"?[]:["employees","reports"])]);
 const mainLinks=links.filter(([id])=>primaryIds.has(id));
 const otherLinks=links.filter(([id])=>!primaryIds.has(id));
 const navLink=([id,label,Icon]:typeof nav[number])=><a key={id} href={"#"+id} onClick={()=>setDrawer(false)} aria-label={label} title={label} aria-current={id===current[0]?"page":undefined} className={id===current[0]?"db-active":""}><Icon/><span>{label}</span></a>;
 const overview=current[0]==="dashboard";
 const globalSearch=overview||current[0]==="reports";
 const query=lookup.trim().toLowerCase();
 const matches=query ? links.flatMap<{id:string; label:string; term:string}>(([id,label])=>{
   if(id==="office-cases"){
     const employees=new Map(data.employees.map(row=>[row.id,row.name]));
     const matches=(data.officeCases||[]).map(row=>({id:"office-cases/"+encodeURIComponent(row.id),label:label+" · "+(employees.get(row.employeeId)||row.name||row.id),term:"",text:[row.name,row.id,employees.get(row.employeeId)].join(" ").toLowerCase()})).filter(row=>row.text.includes(query)).slice(0,2);
     return [...(label.toLowerCase().includes(query)?[{id,label,term:""}]:[]),...matches];
   }
   const rows=(data[id]||[]).filter(row=>String(row.name??row.id).toLowerCase().includes(query)).slice(0,2);
   return [...(label.toLowerCase().includes(query)?[{id,label,term:""}]:[]),...rows.map(row=>({id,label:label+" · "+String(row.name??row.id),term:String(row.name??row.id)}))];
 }).slice(0,8):[];
 const go=(id:string,term="")=>{nextSearch.current=term;setLookup("");setSearch(term);navigate(id);};
 return <div className={"db-screen db-app "+(collapsed?"db-collapsed ":"")+(drawer?"db-drawer":"")}>
 {drawer&&<button className="db-scrim" aria-label="Close navigation" onClick={()=>setDrawer(false)}/>}
 <aside className="db-sidebar">
   <button className="db-logo" aria-label="Go to overview" onClick={()=>go("dashboard")}><img src="/engro-holdings-reverse.svg" alt="Engro Holdings" width="140" height="48"/></button>
   <div className="db-org"><span className="db-org-icon"><Building2 size={15}/></span><div><b>{data.settings?.[0]?.name||"Engro Holdings"}</b><small>People Operations</small></div></div>
   <nav className="db-nav" aria-label="Main navigation">{mainLinks.map(navLink)}
     <button className="db-more-tools" aria-label="More tools" title="More tools" aria-controls="more-workspace-tools" aria-expanded={showMore} onClick={()=>setShowMore(!showMore)}><ChevronRight size={16}/><span>More tools</span></button>
     <div id="more-workspace-tools" hidden={!showMore}>{otherLinks.map(navLink)}</div>
   </nav>
   <div className="db-me"><button className="db-av" onClick={()=>setProfile(!profile)} aria-label="Account menu" aria-expanded={profile}>{user.name.split(" ").slice(0,2).map(s=>s[0]).join("")}</button><button onClick={()=>setProfile(!profile)} className="db-identity"><b>{user.name}</b><small>{user.role}</small></button>{profile&&<button className="db-signout db-btn" onClick={async()=>{if((await fetch("/api/logout",{method:"POST"})).ok){setSession(null);setProfile(false);go("dashboard")}}}><LogOut size={14}/>Sign out</button>}</div>
 </aside>
 <div className="db-main"><header className="db-topbar">
   <button className="db-icon-btn db-toggle" aria-label="Toggle navigation" onClick={()=>matchMedia("(max-width:880px)").matches?setDrawer(!drawer):setCollapsed(!collapsed)}><Menu size={15}/></button>
   <div className="db-crumbs">Workspace / <b>{current[1]}</b></div>
   <div className="db-find"><label className="db-search"><Search size={15}/><input ref={searchInput} aria-label={globalSearch?"Search workspace":"Search current module"} placeholder={globalSearch?"Search employees, reviews, goals…":"Search records…"} value={globalSearch?lookup:search} onKeyDown={e=>{if(e.key==="Escape")setLookup("");if(e.key==="Enter"&&globalSearch&&matches[0])go(matches[0].id,matches[0].term)}} onChange={e=>globalSearch?setLookup(e.target.value):setSearch(e.target.value)}/><kbd>Ctrl K</kbd></label>
   {globalSearch&&query&&<div className="db-results">{matches.map((m,i)=><button key={i} onClick={()=>go(m.id,m.term)}>{m.label}</button>)}{!matches.length&&<p>No matching records</p>}</div>}</div>
   <button className="db-icon-btn" aria-label={noticeLabel} title={noticeLabel} onClick={()=>go("notifications")}><Bell size={16}/>{unread>0&&<span className="db-dot"/>}</button>
 </header><main className="db-content">{overview?<Dashboard data={data} user={user} navigate={go}/>:current[0]==="attendance"?<Attendance key={page} data={data} user={user}/>:current[0]==="reports"?<Reports data={data} user={user} navigate={go}/>:current[0]==="office-cases"?<OfficeCases key={page} data={data} user={user} refresh={refresh} search={search}/>:<Modules key={current[0]} module={current[0]} data={data} user={user} refresh={refresh} search={search}/>}</main></div></div>
}
