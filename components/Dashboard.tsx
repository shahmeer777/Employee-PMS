"use client";
import { useMemo, useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { analytics, initialFilters, mean, percent, type AnalyticsProps } from "../lib/analytics";
import type { Data, Row, User } from "../lib/types";
import "./analytics.css";
import "./office-queue.css";
import EmployeeScoreExplorer from "./EmployeeScoreExplorer";

const scoreSeries = [
  {key:"performance",label:"Performance",color:"var(--r1)",dash:undefined},
  {key:"kpi",label:"KPI",color:"#286986",dash:"7 4"},
  {key:"okr",label:"OKR",color:"var(--warn)",dash:"2 4"},
] as const;

type BreakdownPart = { label: string; count: number; tone: "positive" | "attention" | "neutral" };

function StatusBreakdown({parts, total}: {parts: BreakdownPart[]; total: number}) {
  return <>
    <div className="db-breakdown-track" aria-hidden="true">
      {parts.map(({label, count, tone})=><span key={label} data-tone={tone} style={{width: count / Math.max(total, 1) * 100 + "%"}}/>)}
    </div>
    <ul className="db-breakdown-legend">
      {parts.map(({label, count, tone})=><li key={label}><i data-tone={tone}/><span>{label}</span><b>{count}</b></li>)}
    </ul>
  </>;
}

const queueCategories = ["Goal agreement", "Evidence", "Overdue follow-up", "Calibration"] as const;
type QueueCategory = typeof queueCategories[number];
type QueueAction = {
  key: string; caseId: string; employee: string; category: QueueCategory; title: string;
  detail: string; owner: string; mine: boolean; due: string; target: string;
};

function officeActions(data: Data, user: User, department: string, today: string) {
  const actions: QueueAction[] = [];
  const employees = new Map(data.employees.map(e => [e.id, e]));
  const departments = new Map(data.departments.map(d => [d.id, d]));
  const cycles = new Map(data.cycles.map(c => [c.id, c]));
  for (const record of data.officeCases || []) {
    if (record.status === "Finalized" || (department && department !== record.departmentId)) continue;
    const employee = employees.get(record.employeeId);
    const employeeName = String(employee?.name || record.employeeId || "Unassigned");
    const caseDue = String(cycles.get(record.cycleId)?.endDate || "");
    const add = (category: QueueCategory, title: string, detail: string, ownerId: string, fallbackOwner: string, suffix = "", due = caseDue, roleOwner = false) => {
      actions.push({
        key: [record.id,category,title,suffix].join("|"), caseId: record.id, employee: employeeName,
        category, title, detail, owner: String(employees.get(ownerId)?.name || fallbackOwner || ownerId || "Unassigned"),
        mine: ownerId === user.employeeId || roleOwner, due,
        target: "office-cases/" + encodeURIComponent(record.id) + suffix,
      });
    };
    if (record.status === "Draft") {
      add("Goal agreement", "Review draft goals", record.name, record.managerId, record.managerName || record.managerId || "Line manager");
    } else if (record.status === "Awaiting Agreement") {
      add("Goal agreement", "Agree scorecard goals", record.name, record.employeeId, employeeName);
    }
    if (record.status === "Department Calibration" || record.status === "HR Calibration") {
      const isHR = record.status === "HR Calibration";
      const head = departments.get(record.departmentId)?.headId;
      add("Calibration", isHR ? "Complete HR calibration" : "Calibrate department rating", record.name,
        isHR ? "" : head, isHR ? "HR administrator" : record.departmentHeadName || head || "Department head", "?tab=calibration", caseDue, isHR && user.role === "HR Administrator");
    }
    for (const check of record.checkIns || []) {
      if (check.status === "Open" && check.dueDate && check.dueDate < today) {
        add("Overdue follow-up", "Complete overdue follow-up", check.action || check.comment, check.ownerId, check.ownerName || check.ownerId,
          "?checkIn=" + encodeURIComponent(check.id), check.dueDate);
      }
    }
    if (record.status === "Draft" || record.status === "Awaiting Agreement") continue;
    (record.scorecard || []).forEach((indicator: Row, index: number) => {
      const evidence = (record.evidence || []).filter((item: Row) => Number(item.metricIndex) === index);
      const flagged = evidence.find((item: Row) => item.status === "Exception");
      const measured = indicator.actual !== null && indicator.actual !== undefined;
      const supported = measured && evidence.some((item: Row) => item.status !== "Exception" && (item.actual === undefined || item.actual === indicator.actual));
      if (flagged || !supported) {
        const title = flagged ? "Resolve evidence exception" : measured ? "Provide missing evidence" : "Record result and evidence";
        const ownerId = flagged ? record.managerId : indicator.ownerId || record.employeeId;
        const ownerName = flagged ? record.managerName : indicator.ownerName;
        add("Evidence", title, indicator.name, ownerId, ownerName || ownerId || employeeName, "?metric=" + index);
      }
    });
  }
  return actions.sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999") || a.employee.localeCompare(b.employee) || a.key.localeCompare(b.key));
}

function OfficeActionQueue({ data, user, department, navigate }: AnalyticsProps & { department: string }) {
  const [category, setCategory] = useState("");
  const [mine, setMine] = useState(false);
  const [page, setPage] = useState(0);
  const now = new Date();
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
  const actions = useMemo(() => officeActions(data, user, department, today), [data,user,department,today]);
  const scoped = mine ? actions.filter(action => action.mine) : actions;
  const filtered = category ? scoped.filter(action => action.category === category) : scoped;
  const size = 5;
  const last = Math.max(0, Math.ceil(filtered.length / size) - 1);
  const current = Math.min(page, last);
  const shown = filtered.slice(current * size, (current + 1) * size);
  return <section className="db-card office-action-queue" aria-labelledby="office-action-title">
    <div className="db-card-head"><div><h2 id="office-action-title">HR action queue</h2><p>Open a task to see who needs to act and why.</p></div>
      <button className="db-link" onClick={() => navigate("office-cases")}>Office scorecards <ArrowRight size={14}/></button>
    </div>
    <div className="oq-tools"><label>Action type <select value={category} onChange={e => {setCategory(e.target.value);setPage(0);}}>
      <option value="">All actions ({scoped.length})</option>{queueCategories.map(c => <option key={c} value={c}>{c} ({scoped.filter(a => a.category === c).length})</option>)}
    </select></label><label><input type="checkbox" checked={mine} onChange={e => {setMine(e.target.checked);setPage(0);}}/> Assigned to me</label></div>
    {shown.length ? <><div className="oq-scroll"><table><thead><tr><th>Action</th><th>Employee</th><th>Responsible</th><th>Due date</th><th><span className="oq-sr">Open action</span></th></tr></thead><tbody>
      {shown.map(action => <tr key={action.key}><td><strong>{action.title}</strong><small>{action.detail}</small></td><td>{action.employee}</td><td>{action.owner}</td><td><time className={action.due && action.due < today ? "oq-late" : ""} dateTime={action.due}>{action.due || "—"}</time></td><td><a href={"#" + action.target} aria-label={action.title + " for " + action.employee}>Open <ArrowRight size={13}/></a></td></tr>)}
    </tbody></table></div><footer><small>{current * size + 1}–{current * size + shown.length} of {filtered.length} actions</small>{last > 0 && <div><button className="db-btn" disabled={!current} onClick={() => setPage(current - 1)}>Previous</button><button className="db-btn" disabled={current === last} onClick={() => setPage(current + 1)}>Next</button></div>}</footer></> :
      <p className="oq-empty">{actions.length ? "No actions match these filters." : "No outstanding scorecard actions in this department scope."}</p>}
  </section>;
}

export default function Dashboard({data,navigate,user}:AnalyticsProps) {
  const quartersByYear = useMemo(() => {
    const latestQuarters = new Map<string,number>();
    for(const review of data.reviews || []){
      const [year,month] = String(review.date).split("-");
      if(year) latestQuarters.set(year,Math.max(latestQuarters.get(year) ?? 1,Math.ceil((Number(month) || 1)/3)));
    }
    return new Map([...latestQuarters].sort(([first],[second])=>second.localeCompare(first)));
  },[data.reviews]);
  const [period,setPeriod] = useState(() => {
    const latestYear = quartersByYear.keys().next().value;
    return latestYear ? "year:"+latestYear : "";
  });
  const [mode,year=""] = period.split(":");
  const quarter = mode==="quarter";
  const quarterNumber = quartersByYear.get(year) ?? 1;
  const quarterStart=quarter ? quarterNumber*3-2 : 1;
  const [range,setRange] = useState({from:"",to:""});
  const [department,setDepartment] = useState("");
  const model = useMemo(() => analytics(data,{...initialFilters,department,...(mode === "custom" ? range : {from:year && year+"-"+String(quarterStart).padStart(2,"0")+"-01",to:quarter && year ? new Date(Date.UTC(Number(year),quarterStart+2,0)).toISOString().slice(0,10) : year && year+"-12-31"})}),[data,department,mode,year,range,quarter,quarterStart]);
  const {employees,departments,distribution,finalized,performance,reviews,kpis,okrs,months} = model;
  const pending = reviews.filter(r => r.status !== "Finalized");
  const active = employees.filter(r => r.status === "Active").length;
  const onLeave = employees.filter(r => r.status === "On Leave").length;
  const otherStatuses = employees.length - active - onLeave;
  const rated = distribution.reduce((n,r) => n+r.count,0);
  const kpiAchievement = mean(kpis.map(k => k.achievement));
  const reviewCompletion = reviews.length ? finalized.length / reviews.length * 100 : null;
  const scoreScale = Math.ceil(Math.max(100, kpiAchievement ?? 0) / 20) * 20;
  const scoreBars = [
    {label:"Average performance",score:performance,context:rated+" employees evaluated"},
    {label:"KPI achievement",score:kpiAchievement,context:kpis.length+" assigned KPIs"},
  ];
  const trendData = months.slice(-12);
  const latestMonth = trendData.at(-1);
  const trendValues = trendData.flatMap(month=>scoreSeries.map(({key})=>month[key])).filter((value):value is number=>value!=null);
  const trendFloor = Math.max(0,Math.min(70,Math.floor((Math.min(100,...trendValues)-3)/10)*10));
  const trendCeiling = Math.ceil(Math.max(100,...trendValues)/10)*10;
  const departmentRows = [...model.departmentStats].sort((a,b) => (b.performance ?? -1)-(a.performance ?? -1));
  const departmentScale = Math.max(100,...departmentRows.flatMap(row=>scoreSeries.map(({key})=>row[key] ?? 0)));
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
      ["Total employees",employees.length,active+" active employees"],
      ["Avg. performance",percent(performance),rated+" evaluated"],
      ["KPI achievement",percent(kpiAchievement),kpis.length+" assigned indicators"],
      ["Pending reviews",pending.length,finalized.length+" completed evaluations"],
      ["Review completion",percent(reviewCompletion),finalized.length+" of "+reviews.length+" reviews finalized"],
      ["On leave",onLeave,"Employee profiles marked “On Leave”"],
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
          <h1>Performance overview</h1>
          <p>Check team results and follow up on scorecards.</p>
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
          <span>Period</span><b>{mode==="custom"?"Custom dates":!year?"All time":quarter?`Q${quarterNumber} ${year}`:`Jan – Dec ${year}`}</b><ChevronDown aria-hidden="true"/>
          <select aria-label="Reporting period" value={period} onChange={e=>setPeriod(e.target.value)}>
            <option value="">All time</option>
            {Array.from(quartersByYear,([y,q])=><optgroup key={y} label={y}><option value={"year:"+y}>Jan – Dec {y}</option><option value={"quarter:"+y}>Q{q} {y}</option></optgroup>)}
            <option value="custom">Custom dates</option>
          </select>
        </label>
        {mode==="custom" && <><label>From <input type="date" value={range.from} max={range.to||undefined} onChange={e=>setRange({...range,from:e.target.value})}/></label><label>To <input type="date" value={range.to} min={range.from||undefined} onChange={e=>setRange({...range,to:e.target.value})}/></label></>}
      </div>

      <div className="db-grid db-g-main">
        <section className="db-card">
          <div className="db-card-head">
            <div><h2>Performance trend</h2><p>Monthly averages from finalized reviews{latestMonth ? " · latest scores for "+latestMonth.label : ""}</p></div>
          </div>
          <div className="db-card-body">
            {latestMonth ? <>
              <ul className="db-trend-legend" aria-label="Latest monthly scores">
                {scoreSeries.map(({key,label,color,dash})=><li key={key}><span><i aria-hidden="true" style={{borderColor:color,borderTopStyle:key==="okr"?"dotted":dash?"dashed":"solid"}}/>{label}</span><strong>{percent(latestMonth[key])}</strong></li>)}
              </ul>
              <div className="db-trend-chart">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <LineChart data={trendData} title="Monthly performance, KPI, and OKR scores" margin={{top:6,right:8,bottom:0,left:0}}>
                    <CartesianGrid vertical={false} stroke="var(--line)"/>
                    <XAxis dataKey="month" tickFormatter={month=>trendData.find(point=>point.month===month)?.label ?? month} minTickGap={12} tickLine={false} tick={{fontSize:11,fill:"var(--text-2)"}}/>
                    <YAxis width={40} domain={[trendFloor,trendCeiling]} tickCount={5} tickFormatter={percent} axisLine={false} tickLine={false} tick={{fontSize:11,fill:"var(--text-2)"}}/>
                    <Tooltip formatter={percent} isAnimationActive={false}/>
                    {scoreSeries.map(({key,label,color,dash})=><Line key={key} dataKey={key} name={label} stroke={color} strokeDasharray={dash} strokeWidth={2.5} dot={{r:3}} isAnimationActive={false}/>)}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </> : <p className="db-empty-chart">No finalized reviews in this period.</p>}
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

      <section className="db-grid db-g-summary" aria-label="Workforce metrics">
        <article className="db-card">
          <div className="db-card-head"><h2>Workforce status</h2></div>
          <div className="db-card-body db-summary-body">
            <div className="db-summary-total"><strong>{employees.length}</strong><span>total employees</span></div>
            <StatusBreakdown total={employees.length} parts={[
              {label:"Active",count:active,tone:"positive"},
              {label:"On leave",count:onLeave,tone:"attention"},
              {label:"Other statuses",count:otherStatuses,tone:"neutral"},
            ]}/>
          </div>
        </article>
        <article className="db-card">
          <div className="db-card-head"><h2>Performance and KPIs</h2></div>
          <div className="db-card-body db-summary-body">
            <div className="db-score-bars">
              {scoreBars.map(({label, score, context}, index)=><div className="db-score-bar" key={label}>
                <div><span>{label}</span><b>{percent(score)}</b></div>
                <div className="db-breakdown-track" aria-hidden="true"><span data-tone={index===0?"positive":"secondary"} style={{width: Math.max(0, score ?? 0) / scoreScale * 100 + "%"}}/></div>
                <small>{context}</small>
              </div>)}
            </div>
            <div className="db-score-scale"><span>0%</span><span>{scoreScale}%</span></div>
          </div>
        </article>
        <article className="db-card">
          <div className="db-card-head"><h2>Review completion</h2></div>
          <div className="db-card-body db-summary-body">
            <div className="db-summary-total"><strong>{percent(reviewCompletion)}</strong><span>finalized</span></div>
            <StatusBreakdown total={reviews.length} parts={[
              {label:"Finalized",count:finalized.length,tone:"positive"},
              {label:"Pending",count:pending.length,tone:"attention"},
            ]}/>
          </div>
        </article>
      </section>

      <section className="db-card db-section">
          <div className="db-card-head">
            <div><h2>Department comparison</h2><p>Staff and average scores, ordered by performance</p></div>
          </div>
          <div className="db-card-body">
            {departmentRows.length ? <table className="db-dept">
              <thead><tr><th scope="col">Department</th><th scope="col">Staff</th>{scoreSeries.map(({key,label})=><th scope="col" key={key}>{key==="performance" ? <><span className="db-dept-label">{label}</span><abbr className="db-dept-short" title={label}>Perf.</abbr></> : label}</th>)}</tr></thead>
              <tbody>{departmentRows.map(d=><tr key={d.id}>
                <th scope="row">{d.name}</th><td>{d.headcount}</td>
                {scoreSeries.map(({key,color})=><td className="db-dept-score" key={key}>
                  <span>{percent(d[key])}</span>
                  <div className="db-track" aria-hidden="true"><i style={{width:Math.max(0,d[key] ?? 0)/departmentScale*100+"%",background:color}}/></div>
                </td>)}
              </tr>)}</tbody>
            </table> : <p>No departments in this selection.</p>}
          </div>
      </section>

      <section className="db-card db-section">
        <div className="db-card-head">
          <div><h2>Goal attainment</h2><p>Progress against assigned objectives and expectations</p></div>
        </div>
        <div className="db-card-body">
          <div className="db-goals">
            {[["Avg. OKR completion",percent(mean(okrs.map(r=>r.completion))),okrs.length+" objectives"],["Exceeding expectations",distribution[0].count+distribution[1].count,"Rated employees"],["Meeting expectations",distribution[2].count,"Rated employees"],["Below expectations",distribution[3].count+distribution[4].count,"Rated employees"]].map(([label,value,note],i)=><div className="db-goal" key={label}><small><i style={{background:"var(--r"+[1,2,3,5][i]+")"}}/>{label}</small><strong>{value}</strong><span>{note}</span></div>)}</div></div></section>

      <OfficeActionQueue key={department} data={data} user={user} navigate={navigate} department={department}/>
      <section className="db-card db-section">
          <div className="db-card-head">
            <div><h2>Review queue</h2><p>Evaluations awaiting action</p></div>
            <button className="db-link" onClick={()=>navigate("reviews")}>View all {pending.length} →</button>
          </div>
          <div className="db-card-body">
            <ul className="db-queue">{pending.slice(0,5).map(r=>{const e=model.byEmployee.get(r.employeeId);return <li key={r.id}><span className="db-av">{e?.avatar}</span><span><b>{e?.name||r.name}</b><small>{departments.find(d=>d.id===r.departmentId)?.name} · {data.designations.find(d=>d.id===e?.designationId)?.name}</small></span><span className="db-status db-s-mgr">{r.status}</span><time>{String(r.date).slice(5)}</time></li>})}</ul>{!pending.length&&<p>No reviews awaiting action.</p>}
          </div>
      </section>

      <EmployeeScoreExplorer key={"scores-"+department} data={data} user={user} department={department}/>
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
