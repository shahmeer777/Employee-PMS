"use client";
import {useMemo,useState} from "react";
import {ChevronLeft,ChevronRight,FileSpreadsheet,FileText,Printer,RotateCcw} from "lucide-react";
import {initialFilters,percent,type AnalyticsProps,type Filters} from "../lib/analytics";
import {createReport,reportNames,type ReportName} from "../lib/report-data";
import "./analytics.css";
import "./office-outcomes.css";
import type {Data,Row} from "../lib/types";

const pageSize=20;
const reportTitles:Partial<Record<ReportName,string>>={
  "KPI achievement":"Targets (KPIs)","KRA achievement":"Job duties","OKR completion":"Goals",
  "Annual appraisal":"Annual performance reviews","Compensation":"Pay reviews","Performance distribution":"Employees by rating"
};
const columnTitles:Record<string,string>={
  "Headcount":"Employees","KPI achievement":"Target achievement","OKR completion":"Goal completion",
  "Indicator":"Target name","Key result area":"Job duty","Linked KPIs":"Related targets","Objective":"Goal",
  "KPI":"Targets","OKR":"Goals","Behavior":"Work habits","Mean score":"Average score","Increment":"Pay change",
  "Evaluation date":"Review date","Share of evaluated":"Share of employees reviewed"
};

function officeOutcomes(data:Data, filters:Filters, search:string) {
  const employees=new Map(data.employees.map(e=>[e.id,e.name]));
  const departments=new Map(data.departments.map(d=>[d.id,d.name]));
  const cycles=new Map(data.cycles.map(c=>[c.id,c.name]));
  const term=search.trim().toLowerCase();
  return (data.officeCases||[]).filter(c=>{
    if(c.status!=="Finalized" || (filters.department && c.departmentId!==filters.department) || (filters.employee && c.employeeId!==filters.employee)) return false;
    const date=String(c.finalizedAt || "").slice(0,10);
    return (!filters.from || date>=filters.from) && (!filters.to || !!date && date<=filters.to);
  }).map(c=>{
    const indicators:Row[]=c.scorecard||[];
    const supported=indicators.filter((metric,index)=>metric.actual!=null && (c.evidence||[]).some((e:Row)=>Number(e.metricIndex)===index && e.status!=="Exception" && (e.actual===undefined || e.actual===metric.actual))).length;
    const row=[String(c.name),String(employees.get(c.employeeId)||c.employeeId),String(departments.get(c.departmentId)||c.departmentId),String(cycles.get(c.cycleId)||c.cycleId),
      String(c.finalizedAt||"").slice(0,10),supported+" / "+indicators.length,percent(indicators.length && supported===indicators.length?c.weightedScore:null),percent(c.hrScore),String(c.rating||"Awaiting rating")];
    return {id:c.id,row};
  }).filter(item=>!term || [item.id,...item.row].some(v=>v.toLowerCase().includes(term))).sort((a,b)=>b.row[4].localeCompare(a.row[4]) || a.row[1].localeCompare(b.row[1]));
}
const outcomeTitles:Record<string,string>={Scorecard:"Review name",Finalized:"Approval date","Evidenced measures":"Targets with evidence","Calibrated rating":"Final rating"};
const outcomeColumns=["Scorecard","Employee","Department","Cycle","Finalized","Evidenced measures","Weighted result","HR score","Calibrated rating"];
export default function Reports({data,user}:AnalyticsProps){
  const [name,setName]=useState<ReportName>("Employee performance");
  const [filters,setFilters]=useState<Filters>(initialFilters);
  const [search,setSearch]=useState("");
  const [page,setPage]=useState(0);
  const [working,setWorking]=useState("");
  const [error,setError]=useState("");
  const canSeePay=["Super Administrator","HR Administrator","Employee"].includes(user.role);
  const types=reportNames.filter(n=>n!=="Compensation" || canSeePay);
  const invalidDates=!!filters.from && !!filters.to && filters.from>filters.to;
  const report=useMemo(()=>createReport(data,filters,name),[data,filters,name]);
  const result=useMemo(()=>({...report,rows:invalidDates?[]:report.rows.filter(row=>row.some(v=>String(v??"").toLowerCase().includes(search.trim().toLowerCase())))}),[report,search,invalidDates]);
  const outcomes=useMemo(()=>invalidDates?[]:officeOutcomes(data,filters,search),[data,filters,search,invalidDates]);
  const pages=Math.max(1,Math.ceil(result.rows.length/pageSize));
  const current=Math.min(page,pages-1);
  const department=(data.departments || []).find(d=>d.id===filters.department);
  const employee=(data.employees || []).find(e=>e.id===filters.employee);
  const scope=[department?.name || "All departments", employee?.name, (filters.from||filters.to)?(filters.from||"Beginning")+" to "+(filters.to||"present"):"All dates",search && "Search: "+search].filter(Boolean).join(" · ");
  function update(key:keyof Filters,value:string){setFilters(prev=>({...prev,[key]:value,...key==="department"?{employee:""}:{}}));setPage(0)}
  async function download(format:string,office=false){
    setError("");setWorking((office?"office":"")+format);
    const exportData=office?{columns:outcomeColumns,rows:outcomes.map(i=>i.row)}:result;
    try{const {exportExcel,exportPdf}=await import("../lib/report-export");await (format==="Excel"?exportExcel:exportPdf)(office?"Office scorecard outcomes":name+" report",exportData,scope);}
    catch{setError("The report could not be exported. Please try again.")}finally{setWorking("")}
  }
  const reset=()=>{setFilters(initialFilters);setSearch("");setPage(0)};
  const columns=result.columns;
  const rowMarkup=(row:typeof result.rows[number],i:number)=><tr key={i}>{row.map((cell,j)=><td key={j} className={typeof cell==="number" || String(cell).endsWith("%")?"nx-number":""}>{cell??"—"}</td>)}</tr>;
  return <div className="nx-analytics nx-report">
    <header className="nx-pagehead"><div><h1>Reports</h1><p>View, print, or download performance and pay reports.</p></div></header>
    <section className="nx-panel nx-filterpanel" aria-label="Report filters"><h2>Report filters</h2><div className="nx-reportfilters">
      <label>Report type<select className="nx-input" value={name} onChange={e=>{setName(e.target.value as ReportName);setPage(0)}}>{types.map(n=><option key={n} value={n}>{reportTitles[n]??n}</option>)}</select></label>
      <label>Department<select className="nx-input" value={filters.department} onChange={e=>update("department",e.target.value)}><option value="">All departments</option>{(data.departments||[]).map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      <label>Employee<select className="nx-input" value={filters.employee} onChange={e=>update("employee",e.target.value)}><option value="">All employees</option>{(data.employees||[]).filter(r=>!filters.department || filters.department===r.departmentId).map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      <label>From<input className="nx-input" type="date" value={filters.from} max={filters.to||undefined} onChange={e=>update("from",e.target.value)}/></label>
      <label>To<input className="nx-input" type="date" value={filters.to} min={filters.from||undefined} onChange={e=>update("to",e.target.value)}/></label>
      <label>Search report<input className="nx-input" type="search" placeholder="Find in results…" value={search} onChange={e=>{setSearch(e.target.value);setPage(0)}}/></label>
      {(search||Object.values(filters).some(Boolean))&&<button className="nx-btn" onClick={reset}><RotateCcw size={14}/>Reset</button>}
    </div>{invalidDates&&<div className="nx-analyticserror" role="alert">Choose an end date on or after the start date.</div>}</section>
    <section className="nx-panel office-outcomes"><div className="nx-panelhead"><div><h2>Goals and check-ins</h2><p>{outcomes.length} completed review{outcomes.length===1?"":"s"} · Filter by the date HR approved the review.</p></div><div className="nx-reportactions">
      {["Excel","PDF"].map(format=><button key={format} className="nx-btn" aria-label={"Download goals and check-ins results as "+format} disabled={!!working||!outcomes.length} onClick={()=>download(format,true)}>{format==="Excel"?<FileSpreadsheet size={15}/>:<FileText size={15}/>} {working==="office"+format?"Exporting…":format}</button>)}
    </div></div>{outcomes.length?<div className="nx-reporttable"><table><thead><tr>{outcomeColumns.map(c=><th scope="col" key={c}>{outcomeTitles[c]??c}</th>)}</tr></thead><tbody>{outcomes.map(({id,row})=><tr key={id}>{row.map((v,i)=><td key={i} className={i>=5&&i<=7?"nx-number":""}>{i===0?<a href={"#office-cases/"+encodeURIComponent(id)+"?tab=calibration"}>{v}</a>:v}</td>)}</tr>)}</tbody></table></div>:<p className="nx-empty">No completed goal reviews match these filters.</p>}</section>
    <section className="nx-panel"><div className="nx-panelhead"><div><h2>{reportTitles[name]??name}</h2><p>{scope} · {result.rows.length} rows</p></div><div className="nx-reportactions"><button className="nx-btn" disabled={!!working||invalidDates||!result.rows.length} onClick={()=>download("Excel")}><FileSpreadsheet size={15}/>{working==="Excel"?"Exporting…":"Excel"}</button><button className="nx-btn" disabled={!!working||invalidDates||!result.rows.length} onClick={()=>download("PDF")}><FileText size={15}/>{working==="PDF"?"Exporting…":"PDF"}</button><button className="nx-btn" disabled={invalidDates||!result.rows.length} onClick={()=>window.print()}><Printer size={15}/>Print</button></div></div>
    {error&&<p className="nx-analyticserror" role="alert">{error}</p>}
    <div className="nx-reporttable"><table><thead><tr>{columns.map(c=><th key={c} scope="col">{columnTitles[c]??c}</th>)}</tr></thead><tbody className="nx-screenrows">{result.rows.slice(current*pageSize,(current+1)*pageSize).map(rowMarkup)}</tbody><tbody className="nx-printrows">{result.rows.map(rowMarkup)}</tbody></table>{!result.rows.length&&<div className="nx-empty">No results match these filters.</div>}</div>
    <div className="nx-reportfoot"><small>Page {current+1} of {pages}</small><div className="nx-reportactions"><button className="nx-btn" disabled={current===0} onClick={()=>setPage(current-1)}><ChevronLeft size={14}/>Previous</button><button className="nx-btn" disabled={current+1>=pages} onClick={()=>setPage(current+1)}>Next<ChevronRight size={14}/></button></div></div></section>
  </div>;
}
export {Reports};
