import {rating, type Data, type Row} from "./model";

const families = {
  hr: {
    title: "Recruitment delivery",
    measures: ["Shortlists delivered within five working days", "Shortlisted candidates meeting essential criteria"],
    sources: ["Requisition tracker", "Candidate screening register"],
    evidence: ["18 of 20 approved requisitions received a shortlist within five working days.", "47 of 50 shortlisted candidates met all essential criteria."],
    actuals: [90,94], targets: [90,95],
    action: "Agree the shortlist criteria with the hiring manager before opening the next requisition.",
    blocker: "Two hiring teams revised their essential criteria after screening began.",
    outcome: "I logged the revised criteria and introduced a sign-off at intake."
  },
  finance: {
    title: "Month-end close",
    measures: ["Reconciliations submitted by close deadline", "Reconciliations accepted on first review"],
    sources: ["Month-end close checklist", "Controller review register"],
    evidence: ["19 of 20 assigned reconciliations were submitted by the close deadline.", "18 of 20 submissions were accepted on first review."],
    actuals: [95,90], targets: [100,95],
    action: "Review the outstanding intercompany item with Treasury and attach the confirmation.",
    blocker: "The intercompany balance confirmation arrived after the close cutoff.",
    outcome: "I completed the close pack and added an earlier reminder for outstanding confirmations."
  },
  sales: {
    title: "Commercial desk service",
    measures: ["Account proposals issued by agreed date", "Quotations accepted without pricing corrections"],
    sources: ["Commercial proposal register", "Pricing desk review log"],
    evidence: ["18 of 20 assigned account proposals reached the customer by the agreed date.", "38 of 40 quotations passed the pricing desk's first review."],
    actuals: [90,95], targets: [95,98],
    action: "Confirm the revised price list with Finance before the next quotation batch.",
    blocker: "Two quotations used different revisions of the approved price list.",
    outcome: "I checked the proposal register and introduced a price-list version check before issue."
  }
};

const stages = ["Draft","Awaiting Agreement","Active","Self Assessment","Manager Review","Department Calibration","HR Calibration","Finalized"];
const examples = [
  ["004","hr",0], ["008","hr",2], ["003","hr",4],
  ["013","finance",2], ["014","finance",6], ["016","finance",7],
  ["023","sales",1], ["024","sales",3], ["025","sales",5], ["023","sales",7]
] as const;

/** Seed only the supplied fictional workforce. Renamed or unrelated accounts are skipped. */
export function officeExamples(data:Data):Row[] {
  return examples.flatMap(([number,family,stage])=>{
    const employee=data.employees.find(e=>e.id==="NX-"+number);
    const month=stage===7?"10":"11", cycleId="C-2026-"+month;
    if(!employee || !String(employee.email).endsWith("@engro.example") || !data.cycles.some(c=>c.id===cycleId))return [];
    const manager=data.employees.find(e=>e.id===employee.managerId);
    const dept=data.departments.find(d=>d.id===employee.departmentId);
    const head=data.employees.find(e=>e.id===dept?.headId);
    if(!manager||!head)return [];
    const sample=families[family], day=(d:string)=>"2026-"+month+"-"+d;
    const id="OFF-"+number+"-"+month, missing=number==="008", disputed=number==="013";
    const scorecard=sample.measures.map((name,i)=>({
      name,weight:i===0?60:40,target:sample.targets[i],actual:stage<2||(missing&&i===1)?null:sample.actuals[i],
      unit:"%",direction:"Higher",source:sample.sources[i],ownerId:employee.id,frequency:"Monthly",type:i===0?"Individual":"Shared"
    }));
    const evidence=scorecard.flatMap((metric,i)=>metric.actual===null?[]:[{
      id:id+"-E"+i,metricIndex:i,name:metric.source,reference:sample.evidence[i],actual:metric.actual,date:day("12"),actor:employee.name,
      status:disputed&&i===0?"Exception":stage===7&&i===0?"Resolved":"Submitted",
      reason:(disputed||stage===7)&&i===0?"Please confirm the period cutoff against the original register.":"",
      resolution:stage===7&&i===0?"The line manager checked the signed register and confirmed the original count.":""
    }]);
    const checkIns=stage<2?[]:[{id:id+"-C1",date:day("12"),actor:manager.name,comment:sample.blocker+" "+sample.action,
      ownerId:manager.id,dueDate:day("20"),status:stage>=3?"Completed":"Open",
      completionComment:stage>=3?sample.action.replace(/\.$/,"")+" — confirmed with the team.":"",action:sample.action}];
    const history=[["01",head.name,"Created","Assigned the role scorecard for the cycle."],
      ["02",manager.name,"Activated","Sent the proposed targets for employee agreement."],
      ["03",employee.name,"Agreed","Reviewed the targets and the evidence sources."],
      ["21",manager.name,"Opened self-assessment","Cycle results ready for review."],
      ["22",employee.name,"Submitted self-assessment",sample.outcome],
      ["23",manager.name,"Recommended","Reviewed results and the quality register."],
      ["24",head.name,"Calibrated","Compared the supporting records across equivalent office roles."],
      ["25","Danish Ali","Finalized","Confirmed the calibrated rating and recorded the follow-up action."]
    ].slice(0,stage+1).map(([d,actor,action,comment])=>({date:day(String(d)),actor,action,comment}));
    const final=stage===7?93:null;
    const weightedScore=scorecard.some(m=>m.actual===null)?null:
      Math.round(scorecard.reduce((total,m)=>total+m.weight*Math.min(1,Number(m.actual)/m.target),0)*100)/100;
    return [{id,name:sample.title,employeeId:employee.id,departmentId:employee.departmentId,managerId:manager.id,
      cycleId,version:history.length,status:stages[stage],scorecard,evidence,checkIns,history,weightedScore,
      updatedAt:history[history.length-1].date,agreedAt:stage>=2?day("03"):null,
      agreementComment:stage>=2?"I have reviewed the measures, evidence sources and targets.":"",
      finalizedAt:stage===7?day("25"):null,
      selfAssessment:stage>=4?sample.outcome:"",managerRecommendation:stage>=5?"Strong delivery. The remaining quality exceptions were documented and addressed.":"",
      managerScore:stage>=5?95:null,departmentScore:stage>=6?93:null,departmentReason:stage>=6?"Adjusted for the two documented quality exceptions using the department's agreed standard.":"",
      hrScore:final,hrReason:stage===7?"The source records and calibration rationale support the final assessment.":"",
      score:final,rating:rating(final)} as unknown as Row];
  });
}
