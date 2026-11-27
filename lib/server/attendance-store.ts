import { attendanceToday, attendanceSummary, type AttendanceRecord } from "../attendance";
import { visibleAttendanceIds, validateAttendanceEdit } from "./attendance-domain";
import { prepareLocal } from "./attendance-sqlite";
import { localIdentity, transaction } from "./local";
import { Failure, type Data, type User } from "./model";

type Entry = AttendanceRecord & {version:number};
type Context = {user:User;data:Data};
export async function readAttendance(token:string,month:string|null,cloud:boolean){
  const today=attendanceToday();
  const period=month??today.slice(0,7);
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)||Number(period.slice(0,4))<1900||Number(period.slice(0,4))>9998)throw new Failure("Choose a valid month.");
  const year=Number(period.slice(0,4)),start=year+"-01-01";
  let rows:Entry[], ids:Set<string>;
  if(cloud){
    const {db,user,data}=await (await import("./cloud")).cloudIdentity(token);
    ids=visibleAttendanceIds(user,data);
    const result=await db.rpc("attendance_year",{people:[...ids],start_day:start});
    if(result.error)throw new Failure("Attendance could not be loaded.",503);
    rows=result.data as Entry[];
  }else{
    const {db,user,data}=localIdentity(token);
    prepareLocal(db,data);
    ids=visibleAttendanceIds(user,data);
    rows=(db.prepare("select employeeId,date,status,checkIn,version from office_attendance where date>=? and date<? order by date,employeeId").all(start,(year+1)+"-01-01") as unknown as Entry[]).filter(r=>ids.has(r.employeeId));
  }
  const people=new Map([...ids].map(id=>[id,[] as Entry[]]));
  for(const row of rows)people.get(row.employeeId)?.push(row);
  return {today,records:rows.filter(r=>r.date.startsWith(period)),summaries:Object.fromEntries([...people].map(([id,entries])=>[id,attendanceSummary(entries,year)]))};
}

function edit(input:unknown,{user,data}:Context){
  const row=validateAttendanceEdit(input,user,data,attendanceToday());
  const expected=(input as {expectedVersion?:unknown}).expectedVersion;
  if(typeof expected!=="number"||!Number.isSafeInteger(expected)||expected<0)throw new Failure("Reload this attendance entry before editing.");
  return {row,expected};
}
const conflict=()=>new Failure("This entry was changed. Reload attendance and try again.",409);
const allowance=()=>new Failure("All 10 days of this leave type are already used for this year.",409);
export async function writeAttendance(token:string,input:unknown,cloud:boolean){
  if(cloud){
    const context=await (await import("./cloud")).cloudIdentity(token);
    const {row,expected}=edit(input,context);
    const result=await context.db.rpc("save_attendance",{person:row.employeeId,day:row.date,mark:row.status,arrival:row.checkIn,expected,actor:context.user.id});
    if(result.error)throw new Failure("The attendance entry could not be saved.",503);
    if(result.data==="conflict")throw conflict();
    if(result.data==="allowance")throw allowance();
    if(result.data!=="saved")throw new Failure("Employee unavailable.",404);
  }else{
    const context=localIdentity(token),{db,data}=context;
    const {row,expected}=edit(input,context);
    prepareLocal(db,data);
    transaction(db,()=>{
      const current=db.prepare("select version from office_attendance where employeeId=? and date=?").get(row.employeeId,row.date);
      if(Number(current?.version??0)!==expected)throw conflict();
      if(row.status==="Sick leave"||row.status==="Casual leave"){
        const count=db.prepare("select count(*) as n from office_attendance where employeeId=? and substr(date,1,4)=? and status=? and date<>?").get(row.employeeId,row.date.slice(0,4),row.status,row.date);
        if(Number(count?.n)>=10)throw allowance();
      }
      db.prepare(`insert into office_attendance(employeeId,date,status,checkIn,updatedBy) values(?,?,?,?,?)
       on conflict(employeeId,date) do update set status=excluded.status,checkIn=excluded.checkIn,updatedBy=excluded.updatedBy,version=office_attendance.version+1`)
       .run(row.employeeId,row.date,row.status,row.checkIn,context.user.id);
    });
  }
  return {ok:true};
}
