"use client";
import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Building2, CalendarDays, ChartNoAxesCombined, ChevronDown, ClipboardCheck, Download, Target, UsersRound } from "lucide-react";
import { analytics, initialFilters, mean, percent, type AnalyticsProps } from "../lib/analytics";
import "./analytics.css";

const trendKeys = { Performance:"performance", KPI:"kpi", OKR:"okr" } as const;
const departmentKeys = { Performance:"performance", Headcount:"headcount", KPI:"kpi", OKR:"okr" } as const;
type Trend = keyof typeof trendKeys;
type DepartmentMetric = keyof typeof departmentKeys;

export default function Dashboard({data,navigate,user}:AnalyticsProps) {
  const years = [...new Set((data.reviews || []).map(r => String(r.date).slice(0,4)).filter(Boolean))].sort().reverse();
  const [year,setYear] = useState(years[0] || "");
  const [quarter,setQuarter] = useState(false);
  const lastMonth = Math.max(1,...data.reviews.filter(r=>String(r.date).startsWith(year+"-")).map(r=>Number(String(r.date).slice(5,7))||1));
  const quarterStart=1+3*Math.floor((lastMonth-1)/3);
  const [range,setRange] = useState({from:"",to:""});
  const [department,setDepartment] = useState("");
  const [trend,setTrend] = useState<Trend>("Performance");
  const [metric,setMetric] = useState<DepartmentMetric>("Performance");
  const model = useMemo(() => analytics(data,{...initialFilters,department,...(year === "custom" ? range : {from:year && year+"-"+String(quarter?quarterStart:1).padStart(2,"0")+"-01",to:quarter && year ? new Date(Date.UTC(Number(year),quarterStart+2,0)).toISOString().slice(0,10) : year && year+"-12-31"})}),[data,department,year,range,quarter,quarterStart]);
  const {employees,departments,distribution,finalized,performance,reviews,kpis,okrs,months} = model;
  const pending = reviews.filter(r => r.status !== "Finalized");
  const active = employees.filter(r => r.status === "Active").length;
  const rated = distribution.reduce((n,r) => n+r.count,0);
  const trendData = months.slice(-12);
  const end = trendData.at(-1)?.[trendKeys[trend]], start = trendData.at(0)?.[trendKeys[trend]];
  const diff = start != null && end != null && trendData.length > 1 ? end-start : null;
  const currentMetric = departmentKeys[metric];
  const departmentRows = [...model.departmentStats].sort((a,b) => (b[currentMetric] ?? -1)-(a[currentMetric] ?? -1));
  const maximum = Math.max(currentMetric === "headcount" ? 1 : 100,...departmentRows.map(d => d[currentMetric] ?? 0));
  const cards = [
    {label:"Total employees",value:employees.length,sub:active+" active employees",Icon:UsersRound},
    {label:"Avg. performance",value:percent(performance),sub:rated+" evaluated",Icon:ChartNoAxesCombined},
    {label:"KPI achievement",value:percent(mean(kpis.map(k=>k.achievement))),sub:kpis.length+" assigned indicators",Icon:Target},
    {label:"Pending reviews",value:pending.length,sub:finalized.length+" completed evaluations",Icon:ClipboardCheck},
    {label:"Review completion",value:percent(reviews.length ? finalized.length / reviews.length * 100 : null),sub:finalized.length+" of "+reviews.length+" reviews finalized",Icon:ClipboardCheck},
    {label:"On leave",value:employees.filter(e=>e.status==="On Leave").length,sub:employees.filter(e=>e.status==="Inactive").length+" inactive",Icon:CalendarDays},
  ];
  const responsibilities = [
    { role: "HR Department", work: "PMS design, policy and guidelines", destination: "settings" },
    { role: "Department Heads", work: "Department objectives and KPIs", destination: "kpis" },
    { role: "Line Managers", work: "Individual goals and performance monitoring", destination: "okrs" },
    { role: "Employees", work: "Execution and self-assessment", destination: "reviews" },
    { role: "HR + Department Heads", work: "Final review, calibration and performance reports", destination: "reports" },
  ];
  function exportOverview(){
    const rows=[
      ["Metric","Value","Context"],
      ...cards.map(card=>[card.label,card.value,card.sub]),
      [],
      ["Department","Staff","Average performance","KPI achievement","OKR completion"],
      ...departmentRows.map(d=>[d.name,d.headcount,percent(d.performance),percent(d.kpi),percent(d.okr)]),
    ];
    const quote=(value:unknown)=>{
      const raw=String(value??"");
      const safe=/^[=+@\-\t\r]/.test(raw)?"'"+raw:raw;
      return '"'+safe.replaceAll('"','""')+'"';
    };
    const file=new Blob(["\uFEFF"+rows.map(row=>row.map(quote).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"});
    const url=URL.createObjectURL(file), link=document.createElement("a");
    link.href=url;link.download="engro-performance-overview.csv";link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  let cumulative=0;
  const donutFill=rated?"conic-gradient("+distribution.map((r,i)=>{const start=cumulative;cumulative+=r.count*100/rated;return "var(--r"+(i+1)+") "+start+"% "+cumulative+"%"}).join(",")+")":"var(--line)";
  return <div className="db-overview">

      
      <div className="db-page-head">
        <div>
          <div className="db-eyebrow">{year==="custom"?"Custom reporting period":year ? "FY "+year+" · Performance cycle":"All reporting periods"}</div>
          <h1>Performance overview</h1>
          <p>Workforce performance, goals and review activity across the organization.</p>
        </div>
        <div className="db-actions">
          <button className="db-btn" onClick={exportOverview}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>Export</button>
          <button className="db-btn db-btn-primary" onClick={()=>navigate("reports")}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5Z"/><path d="M14 2v6h6"/></svg>View reports</button>
        </div>
      </div>

      
      <div className="db-filters">
        <label className="db-chip-select db-department-filter">
          <span>Department</span><b>{data.departments.find(d=>d.id===department)?.name||"All departments"}</b><ChevronDown aria-hidden="true"/>
          <select aria-label="Dashboard department" value={department} onChange={e=>setDepartment(e.target.value)}>
            <option value="">All departments</option>{data.departments.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
        <label className="db-chip-select db-period-filter">
          <span>Period</span><b>{year==="custom"?"Custom dates":!year?"All time":quarter?`Q${Math.ceil(lastMonth/3)} ${year}`:`Jan – Dec ${year}`}</b><ChevronDown aria-hidden="true"/>
          <select aria-label="Reporting period" value={year} onChange={e=>{setYear(e.target.value);setQuarter(false)}}>
            <option value="">All time</option>{years.map(y=><option key={y} value={y}>Jan – Dec {y}</option>)}<option value="custom">Custom dates</option>
          </select>
        </label>
{year==="custom" && <><label>From <input type="date" value={range.from} max={range.to||undefined} onChange={e=>setRange({...range,from:e.target.value})}/></label><label>To <input type="date" value={range.to} min={range.from||undefined} onChange={e=>setRange({...range,to:e.target.value})}/></label></>}
<div className="db-seg">{["Quarter","Year","Custom"].map(mode=><button key={mode} className={(year==="custom"?mode==="Custom":quarter?mode==="Quarter":mode==="Year")?"db-on":""} onClick={()=>{setQuarter(mode==="Quarter");setYear(mode==="Custom"?"custom":year&&year!=="custom"?year:years[0]||"")}}>{mode}</button>)}</div></div>

      
      <section className="db-kpis" aria-label="Workforce metrics">
        {cards.map(({label,value,sub,Icon})=><article className="db-kpi" key={label}><div className="db-kpi-label"><Icon/>{label}</div><div className="db-kpi-value"><strong>{String(value).replace("%","")}{String(value).includes("%")&&<em>%</em>}</strong>{label==="Total employees"&&employees.length>0&&<span className="db-delta db-up">{Math.round(active*100/employees.length)}% active</span>}{label==="Pending reviews"&&pending.length>0&&<span className="db-delta db-warn">In progress</span>}</div><small>{sub}</small>{label==="Review completion"&&<div className="db-meter"><i style={{width:reviews.length?(100*finalized.length/reviews.length)+"%":"0%"}}/></div>}</article>)}</section>

      
      <div className="db-grid db-g-main">
        <section className="db-card">
          <div className="db-card-head">
            <div><h2>Performance trend</h2><p>Monthly average across finalized evaluations</p></div>
            <div className="db-tabs">{(Object.keys(trendKeys) as Trend[]).map(k=><button key={k} className={trend===k?"db-on":""} onClick={()=>setTrend(k)}>{k}</button>)}</div>
          </div>
          <div className="db-card-body">
            <div className="db-headline"><strong>{percent(end)}</strong>{diff!=null&&<><span className={"db-delta "+(diff>=0?"db-up":"db-down")}>{diff>0?"+":""}{diff.toFixed(1)} pts</span><small>since {trendData[0].month}</small></>}</div>
            <div className="db-chart" role="img" aria-label={trend+" by month"}>
              <div className="db-y-axis"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div>
              <div className="db-plot">
                <div className="db-bars">
                  {trendData.map((m,i)=><div key={m.month} className={"db-bar "+(i===trendData.length-1?"db-current":"")}><i style={{height:(m[trendKeys[trend]]??0)+"%"}}/><span className="db-tip" style={{bottom:(m[trendKeys[trend]]??0)+"%"}}>{percent(m[trendKeys[trend]])}</span></div>)}{!trendData.length&&<p>No finalized evaluations in this period.</p>}</div>
                <div className="db-x-axis">{trendData.map(m=><span key={m.month}>{m.label}</span>)}</div>
              </div>
            </div>
          </div>
        </section>

        <section className="db-card">
          <div className="db-card-head">
            <div><h2>Rating distribution</h2><p>Latest finalized rating per employee</p></div>
          </div>
          <div className="db-card-body db-donut-wrap">
            <div className="db-donut" role="img" aria-label={"Rating distribution of "+rated+" employees"} style={{background:donutFill}}>
              <div className="db-donut-center"><strong>{rated}</strong><small>rated employees</small></div>
            </div>
            <ul className="db-legend">{distribution.map((r,i)=><li key={r.name}><i style={{background:"var(--r"+(i+1)+")"}}/><span>{r.name}</span><b>{r.count}</b><em>{rated?Math.round(r.count*100/rated):0}%</em></li>)}</ul>
          </div>
        </section>
      </div>

      
      <div className="db-grid db-g-half">
        <section className="db-card">
          <div className="db-card-head">
            <div><h2>Department comparison</h2><p>{departments.length} departments · sorted by {metric.toLowerCase()}</p></div>
            <div className="db-tabs">{(Object.keys(departmentKeys) as DepartmentMetric[]).map(k=><button key={k} className={metric===k?"db-on":""} onClick={()=>setMetric(k)}>{k}</button>)}</div>
          </div>
          <div className="db-card-body">
            <table className="db-dept">
              <thead><tr><th>Department</th><th>Staff</th><th></th><th>Score</th></tr></thead>
              <tbody>{departmentRows.map(d=><tr key={d.id}><td>{d.name}</td><td className="db-hc">{d.headcount}</td><td><div className="db-track"><i style={{width:((d[currentMetric]??0)/maximum*100)+"%"}}/></div></td><td className="db-score">{currentMetric==="headcount"?d.headcount:percent(d[currentMetric])}</td></tr>)}</tbody>
            </table>
          </div>
        </section>

        <section className="db-card">
          <div className="db-card-head">
            <div><h2>Review queue</h2><p>Evaluations awaiting action</p></div>
            <button className="db-link" onClick={()=>navigate("reviews")}>View all {pending.length} →</button>
          </div>
          <div className="db-card-body">
            <ul className="db-queue">{pending.slice(0,5).map(r=>{const e=model.byEmployee.get(r.employeeId);return <li key={r.id}><span className="db-av">{e?.avatar}</span><span><b>{e?.name||r.name}</b><small>{departments.find(d=>d.id===r.departmentId)?.name} · {data.designations.find(d=>d.id===e?.designationId)?.name}</small></span><span className="db-status db-s-mgr">{r.status}</span><time>{String(r.date).slice(5)}</time></li>})}</ul>{!pending.length&&<p>No reviews awaiting action.</p>}
          </div>
        </section>
      </div>

      
      <section className="db-card" style={{marginBottom:20}}>
        <div className="db-card-head">
          <div><h2>Goal attainment</h2><p>Progress against assigned objectives and expectations</p></div>
        </div>
        <div className="db-card-body">
          <div className="db-goals">
            {[["Avg. OKR completion",percent(mean(okrs.map(r=>r.completion))),okrs.length+" objectives"],["Exceeding expectations",distribution[0].count+distribution[1].count,"Rated employees"],["Meeting expectations",distribution[2].count,"Rated employees"],["Below expectations",distribution[3].count+distribution[4].count,"Rated employees"]].map(([label,value,note],i)=><div className="db-goal" key={label}><small><i style={{background:"var(--r"+[1,2,3,5][i]+")"}}/>{label}</small><strong>{value}</strong><span>{note}</span></div>)}</div></div></section>

      
      <section className="db-card">
        <div className="db-card-head">
          <div><h2>Performance workflow</h2><p>Who owns each stage of the cycle</p></div>
          
        </div>
        <div className="db-card-body">
          <ol className="db-flow">{responsibilities.map(r=><li key={r.role}><b>{r.role}</b><span>{r.work}</span><button className="db-link" onClick={()=>navigate(r.destination==="settings"&&!user.role.endsWith("Administrator")?"reviews":r.destination)}>Open →</button></li>)}</ol>
        </div>
      </section>

    </div>;
}
export { Dashboard };
