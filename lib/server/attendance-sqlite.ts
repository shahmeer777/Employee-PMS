import type {DatabaseSync} from "node:sqlite";
import type {Data} from "./model";
import {attendanceExamples} from "./attendance-examples";
export function prepareLocal(db:DatabaseSync,data:Data){
  if(db.prepare("select name from sqlite_master where type='table' and name='office_attendance'").get())return;
  db.exec('SAVEPOINT setup_attendance');
  try{
    if(!db.prepare("select name from sqlite_master where type='table' and name='office_attendance'").get()){
    db.exec(`create table office_attendance(employeeId text not null,date text not null,status text not null,
      checkIn text,version integer not null default 1,updatedBy text,primary key(employeeId,date))`);
    const add=db.prepare("insert into office_attendance(employeeId,date,status,checkIn) values(?,?,?,?)");
    for(const r of attendanceExamples(data))add.run(r.employeeId,r.date,r.status,r.checkIn);
  }
    db.exec("RELEASE setup_attendance");
  }catch(error){db.exec("ROLLBACK TO setup_attendance; RELEASE setup_attendance");throw error;}
}


