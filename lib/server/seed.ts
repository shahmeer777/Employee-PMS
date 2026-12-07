import {calculate,criteria,modules,rating,roles,round,type Data,type Row} from "./model";

// Keep the original starting employee numbers for demo accounts and classroom examples.
const departmentSeeds = [
  ["Human Resources",1,8,"People Operations Specialist","Recruitment Efficiency","Time to Hire","Employee Retention","Training Completion Rate"],
  ["Finance",11,6,"Financial Analyst","Financial Reporting Accuracy","Reporting Accuracy","Cost Optimization","Invoice Processing Time"],
  ["Sales",21,9,"Account Executive","Revenue Generation","Monthly Revenue","Customer Acquisition","New Client Acquisition"],
  ["Marketing",41,5,"Campaign Strategist","Lead Generation","Marketing Qualified Leads","Campaign Performance","Campaign Conversion Rate"],
  ["Information Technology",53,8,"Systems Engineer","System Availability","System Uptime","Technical Support Efficiency","Ticket Resolution Time"],
  ["Operations",71,6,"Operations Analyst","Operational Efficiency","On-time Delivery Rate","Quality Control","Process Error Rate"],
  ["Customer Support",86,5,"Customer Success Specialist","Customer Experience","Customer Satisfaction Score","Service Responsiveness","Case Resolution Time"],
  ["Administration",96,3,"Administrative Coordinator","Facilities Management","Service Delivery Rate","Resource Planning","Purchase Order Processing Time"]
] as const;
import {employeeIdentity} from "./employee-identity";
import {diversifyWorkforce} from "./workforce-titles";
import {officeExamples} from "./office-examples";

const pad=(n:number)=>String(n).padStart(3,"0");
export function seedData():Data {
  const data=Object.fromEntries(modules.map(m=>[m,[] as Row[]]));
  data.settings.push({id:"organization",name:"Engro Holdings",kpiWeight:50,okrWeight:30,behaviorWeight:20,scaleMax:5});
  for(let i=0;i<5;i++) data.grades.push({id:"G"+(i+1),name:["Associate","Professional","Senior","Lead","Director"][i],minimum:40000+i*22000,maximum:68000+i*22000});
  for(let month=0;month<=11;month++){
    const period=month===0?"2025-12":"2026-"+String(month).padStart(2,"0");
    data.cycles.push({id:"C-"+period,name:new Date(period+"-15T12:00:00Z").toLocaleDateString("en-US",{month:"long",year:"numeric",timeZone:"UTC"}),frequency:"Monthly",startDate:period+"-01",endDate:period+"-"+new Date(Date.UTC(Number(period.slice(0,4)),Number(period.slice(5)),0)).getUTCDate(),status:month===11?"Open":"Closed"});
  }
  for (const [d,definition] of departmentSeeds.entries()) {
    const [dept,firstEmployee,num,title,kra1,kpi1,kra2,kpi2]=definition, departmentId="DEP-"+pad(d+1), headId="NX-"+pad(firstEmployee),lineId="NX-"+pad(firstEmployee+1);
    data.departments.push({id:departmentId,name:dept,headId,objectives:"Improve service delivery and execution across "+dept.toLowerCase()+".",description:"Owns the organization's "+dept.toLowerCase()+" programs and operational standards.",budget:num*(86000+d*2400)});
    ["Department Head","Team Lead",title].forEach((name,j)=>data.designations.push({id:departmentId+"-J"+j,name,departmentId,description:name+" within "+dept+"."}));
    for(let k=0;k<num;k++){
      const count=firstEmployee+k;
      const employeeId="NX-"+pad(count),designationId=departmentId+"-J"+Math.min(k,2),managerId=k===0?null:k===1?headId:lineId;
      const identity=employeeIdentity(count), name=identity.name;
      const base= count%16===0?56+(count%7): count%9===0?65+(count%6):count%5===0?91+(count%6):73+((count*13)%20);
      const grade=k===0?4:k===1?3:count%3,salary=44500+grade*22000+(count*371)%12500;
      const employee:Row={id:employeeId,...identity,phone:"",gender:["Woman","Man","Non-binary","Undisclosed"][count%4],birthDate:(1977+count%23)+"-06-14",departmentId,designationId,employmentType:count%12===0?"Contract":"Full-time",managerId,joiningDate:(2016+count%9)+"-03-12",status:count%37===0?"Inactive":count%23===0?"On Leave":"Active",salary,gradeId:"G"+(grade+1),location:["Karachi","Lahore","Islamabad","Daharki","Multan"][count%5],score:base,rating:rating(base)};
      data.employees.push(employee);
      for(let j=0;j<2;j++){
        const name=j?kra2:kra1,kpiName=j?kpi2:kpi1,kraId="KRA-"+pad(count)+"-"+j;
        data.kras.push({id:kraId,name,description:"Deliver measurable gains in "+name.toLowerCase()+".",departmentId,designationId,employeeId,weight:j?40:60,criteria:"Monthly scorecard and verified delivery records",outcome:"Meet the agreed department benchmark",period:"Monthly",status:"Active"});
        const lower=/Time|Error/.test(kpiName),target=lower?12:/Revenue/.test(kpiName)?60000:/Rate|Accuracy|Uptime|Score/.test(kpiName)?95:40;
        const actual=round(lower?target*100/(base+j*4):target*(base+j*4)/100);
        data.kpis.push(calculate("kpis",{id:"KPI-"+pad(count)+"-"+j,name:kpiName,description:"Track "+kpiName.toLowerCase()+" against the agreed benchmark.",employeeId,departmentId,kraId,target,actual,direction:lower?"Lower":"Higher",cap:120,unit:lower?"hours":/Revenue/.test(kpiName)?"USD":target===95?"%":"count",weight:j?40:60,startDate:"2026-01-01",endDate:"2026-12-31",frequency:"Monthly",status:"Active",history:[{date:"2026-10-15",value:round(actual*.94)},{date:"2026-11-20",value:actual}]}));
      }
      for(const scope of (k===0?["Individual","Department"]:["Individual"])){
        const okr=calculate("okrs",{id:"OBJ-"+pad(count)+"-"+scope[0],name:scope==="Department"?"Improve "+dept+" delivery":"Strengthen "+kra1.toLowerCase(),scope,employeeId,departmentId,description:"Deliver agreed milestones and raise quality standards.",keyResults:[{name:"Complete planned milestones",target:100,current:base-5},{name:"Meet service quality benchmark",target:100,current:Math.min(100,base+3)}],startDate:"2026-01-01",dueDate:"2026-12-15",status:"Approved",priority:count%3===0?"High":"Medium",managerComments:"Updates reviewed at the monthly check-in.",history:[{date:"2026-10-12",value:base-10},{date:"2026-11-20",value:base-1}]});
        data.okrs.push(okr);
      }
      const assessment:Row={id:"BA-"+pad(count),employeeId,departmentId,date:"2026-11-18",comments:"Assessment based on project delivery and peer feedback.",evidence:"Monthly team check-in and delivery review",scaleMax:5};
      criteria.forEach((c,i)=>assessment[c]=Math.max(1,Math.min(5,Math.round((base+(i%3-1)*8)/20))));
      data.assessments.push(assessment);
      for(const [idx,cycle] of data.cycles.entries()){
        const current=idx===11, delta=idx===0?-7:Math.sin(idx+count%3)*2+(idx-11)*.5;
        const numeric=(n:number)=>Math.max(0,Math.min(100,round(n+delta)));
        const status=current && count===23?"Draft":current && count%4===0?["Manager Review","Department Approval","HR Approval","Draft"][Math.floor(count/4)%4]:"Finalized";
        const rev=calculate("reviews",{id:"REV-"+pad(count)+"-"+idx,name:cycle.name+" review",employeeId,departmentId,cycleId:cycle.id,date:String(cycle.startDate).slice(0,7)+"-22",kpiScore:numeric(base+1.6),okrScore:numeric(base-1),behaviorScore:numeric(criteria.reduce((a,c)=>a+Number(assessment[c]),0)*20/8),kpiWeight:50,okrWeight:30,behaviorWeight:20,status,managerFeedback:"Reviewed performance against assigned objectives.",employeeComments:"Monthly progress and supporting evidence submitted."});
        data.reviews.push(rev);
        if(status==="Finalized") {employee.score=rev.score; employee.rating=rev.rating;}
      }
      data.compensation.push(calculate("compensation",{id:"PAY-"+pad(count),employeeId,departmentId,date:"2026-01-01",previousSalary:Math.round(salary/1.04),proposedSalary:salary,bonus:Math.round(salary*.035),status:"Approved"}));
      if(count%7===0)data.compensation.push(calculate("compensation",{id:"PAY-NEXT-"+pad(count),employeeId,departmentId,date:"2027-01-01",previousSalary:salary,proposedSalary:Math.round(salary*(base>=90?1.075:1.035)),bonus:Math.round(salary*(base>=90?.065:.025)),status:"Recommended"}));
      if(base<65) data.pips.push({id:"PIP-"+pad(count),employeeId,departmentId,managerId:managerId??headId,concerns:"Recent results below agreed performance targets",objectives:"Reach at least 70% achievement",outcomes:"Sustain results for two consecutive months",actionPlan:"Weekly coaching and delivery checkpoints",startDate:"2026-10-01",reviewDate:"2026-12-01",progress:45,status:"In Progress"});
      if(count%8===0||count===23){
        const notices=[["Performance review pending","Your monthly evaluation is ready for the next approval."],["KPI target approaching","Update your latest actual result before the upcoming KPI deadline."],["OKR deadline approaching","Review your objective progress before the December check-in."],["Manager approval required","A performance submission is waiting for manager feedback."],["Evaluation completed","The finalized evaluation is available in Performance reviews."],["PIP review approaching","Review the improvement plan before your coaching meeting."]];
        const [title,text]=count===23?notices[0]:notices[Math.floor(count/8)%notices.length];
        data.notifications.push({id:"NT-"+pad(count),employeeId,departmentId,name:title,description:text,date:"2026-11-22",read:count%3===0});
      }
    }
  }
  data.okrs.push(calculate("okrs",{...data.okrs[0],id:"OBJ-ORG-1",scope:"Organization",name:"Improve company-wide service quality",departmentId:null,employeeId:null}));
  ["admin","hr","department","manager","employee"].forEach((account,i)=>{
    const employeeId=["NX-001","NX-002","NX-021","NX-022","NX-023"][i], employee=data.employees.find(e=>e.id===employeeId)!;
    data.users.push({id:"U-"+account,name:employee.name,email:employee.email,role:roles[i],employeeId});
  });
  data.audit.push({id:"AUD-1",name:"Workspace initialized",actor:"System",action:"Seed",entity:"employees",entityId:"",date:"2026-11-01T08:30:00Z",changes:"Initialized "+data.employees.length+" fictional employees and their linked records."});
  diversifyWorkforce(data);
  data.officeCases=officeExamples(data);
  return data;
}
