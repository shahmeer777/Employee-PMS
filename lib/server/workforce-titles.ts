import type {Data} from "./model";

// Additional individual-contributor roles for the supplied workforce.
const teams = [
  [10, "Recruitment Officer", "HR Operations Associate", "Learning Coordinator"],
  [10, "Accounts Payable Officer", "Treasury Associate", "Cost Accountant"],
  [20, "Territory Sales Officer", "Sales Coordinator", "Channel Development Officer"],
  [12, "Brand Executive", "Market Research Analyst", "Digital Marketing Associate"],
  [18, "Service Desk Analyst", "Network Administrator", "Application Support Analyst"],
  [15, "Plant Operator", "Maintenance Technician", "Production Planner"],
  [10, "Customer Service Officer", "Complaints Coordinator", "Client Support Associate"],
  [5, "Facilities Assistant", "Office Services Officer"],
] as const;

export function diversifyWorkforce(data:Data) {
  let offset=0;
  for(const [i,[size,...titles]] of teams.entries()){
    const departmentId="DEP-"+String(i+1).padStart(3,"0");
    const baseId=departmentId+"-J2";
    if(data.designations.some(d=>d.id===baseId)){
      const ids=[baseId];
      for(const [j,name] of titles.entries()){
        let title=data.designations.find(d=>d.departmentId===departmentId&&d.name===name);
        if(!title){
          title={id:departmentId+"-staff-"+j,departmentId,name,description:name+" within "+data.departments.find(d=>d.id===departmentId)?.name+"."};
          data.designations.push(title);
        }
        ids.push(title.id);
      }
      for(let k=2;k<size;k++){
        const number=String(offset+k+1).padStart(3,"0");
        const employee=data.employees.find(e=>e.id==="NX-"+number&&e.departmentId===departmentId&&e.designationId===baseId);
        if(!employee)continue;
        employee.designationId=ids[(k-2)%ids.length];
        for(const kra of data.kras.filter(r=>r.employeeId===employee.id&&r.designationId===baseId&&[0,1].some(j=>r.id==="KRA-"+number+"-"+j)))kra.designationId=employee.designationId;
      }
    }
    offset+=size;
  }
}
