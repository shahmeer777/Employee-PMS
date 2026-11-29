import {createHash,randomBytes,scryptSync,timingSafeEqual} from "node:crypto";
import {mkdirSync} from "node:fs";
import path from "node:path";
import {DatabaseSync} from "node:sqlite";
import {mutate,visibleData} from "./domain";
import {Failure,publicUser,type Data} from "./model";
import {seedData} from "./seed";
import {migrateEngroIdentity} from "./engro-migration";
import {diversifyWorkforce} from "./workforce-titles";
import {officeExamples} from "./office-examples";
import {prepareLocal} from "./attendance-sqlite";
import {applyReviewAttendance} from "./review-attendance";
import type {AttendanceRecord} from "../attendance";

let connection:DatabaseSync|undefined;
export function closeLocalDatabase(){connection?.close();connection=undefined;}
export const demoPassword=()=>process.env.PMS_DEMO_PASSWORD||randomBytes(32).toString("base64url");
const digest=(s:string)=>createHash("sha256").update(s).digest("hex");
function hashPassword(password:string){
  const salt=randomBytes(16).toString("hex");
  return salt+"."+scryptSync(password,salt,64).toString("hex");
}
export function transaction<T>(db:DatabaseSync,run:()=>T):T {
  db.exec("BEGIN IMMEDIATE");
  try{const result=run();db.exec("COMMIT");return result;}catch(error){db.exec("ROLLBACK");throw error;}
}
function database(){
  if(connection)return connection;
  const folder=path.resolve(process.env.PMS_DATA_DIR||".data");
  mkdirSync(folder,{recursive:true});
  const db=new DatabaseSync(path.join(folder,"nexora.sqlite"));
  db.exec(`PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS credentials(id TEXT PRIMARY KEY, password_hash TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(digest TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
    CREATE TABLE IF NOT EXISTS attempts(identity TEXT PRIMARY KEY, failures INTEGER NOT NULL, expires INTEGER NOT NULL);`);
  transaction(db,()=>{
    const existing=db.prepare("SELECT data FROM workspace WHERE id=1").get();
    if(existing){
      const data:Data=JSON.parse(String(existing.data));
      const renamed=migrateEngroIdentity(data);
      const needsTitles=db.prepare("PRAGMA user_version").get()?.user_version===0;
      if(needsTitles)diversifyWorkforce(data);
      const needsOffice=!Array.isArray(data.officeCases);
      if(needsOffice)data.officeCases=officeExamples(data);
      if(renamed||needsTitles||needsOffice)db.prepare("UPDATE workspace SET data=? WHERE id=1").run(JSON.stringify(data));
      if(needsTitles)db.exec("PRAGMA user_version=1");
      return;
    }
    const data=seedData();
    db.exec("PRAGMA user_version=1");
    db.prepare("INSERT INTO workspace VALUES(1,?)").run(JSON.stringify(data));
    const add=db.prepare("INSERT INTO credentials VALUES(?,?)");
    for(const u of data.users)add.run(u.id,hashPassword(demoPassword()));
  });
  connection=db;
  return db;
}
function snapshot(db:DatabaseSync):Data {
  return JSON.parse(String(db.prepare("SELECT data FROM workspace WHERE id=1").get()!.data));
}
function session(db:DatabaseSync,data:Data,token:string){
  const item=token && db.prepare("SELECT user_id FROM sessions WHERE digest=? AND expires>?").get(digest(token),Date.now());
  const user=item&&data.users.find(u=>u.id===item.user_id);
  if(!user)throw new Failure("Sign in to access the workspace.",401);
  return publicUser(user);
}
export function localLogin(email:string,password:string) {
  const db=database(), now=Date.now(),identity=digest(email.toLowerCase());
  const token=transaction(db,()=>{
    db.prepare("DELETE FROM attempts WHERE expires<=?").run(now);
    db.prepare("DELETE FROM sessions WHERE expires<=?").run(now);
    const attempt=db.prepare("SELECT failures FROM attempts WHERE identity=?").get(identity);
    if(attempt&&Number(attempt.failures)>=12)throw new Failure("Too many attempts. Try again in 15 minutes.",429);
    const user=snapshot(db).users.find(u=>String(u.email).toLowerCase()===email.toLowerCase());
    const creds=user&&db.prepare("SELECT password_hash FROM credentials WHERE id=?").get(user.id);
    const [salt,hash]=String(creds?.password_hash??("0".repeat(32)+"."+"0".repeat(128))).split(".");
    const match=timingSafeEqual(scryptSync(password,salt,64),Buffer.from(hash,"hex"));
    if(!match||!user){
      db.prepare("INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(identity) DO UPDATE SET failures=failures+1").run(identity,now+900000);
      return null;
    }
    db.prepare("DELETE FROM attempts WHERE identity=?").run(identity);
    const secret=randomBytes(32).toString("base64url");
    db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(digest(secret),user.id,now+8*3600000);
    return secret;
  });
  if(!token)throw new Failure("Email or password is incorrect.",401);
  return token;
}
export function localLogout(token:string){database().prepare("DELETE FROM sessions WHERE digest=?").run(digest(token));}
export function localIdentity(token:string){
  const db=database(),data=snapshot(db);
  return {db,data,user:session(db,data,token)};
}
export function localRead(token:string){
  const db=database(),data=snapshot(db),user=session(db,data,token);
  return {user,data:visibleData(data,user)};
}
export function localWrite(token:string,body:unknown){
  const db=database();
  return transaction(db,()=>{
    const data=snapshot(db),user=session(db,data,token);
    const result=mutate(data,user,body,review=>{
      prepareLocal(db,data);
      const entries=db.prepare("select employeeId,date,status,checkIn from office_attendance where employeeId=? and date like ?").all(String(review.employeeId),String(review.date).slice(0,7)+"-%");
      applyReviewAttendance(data,review,entries as unknown as AttendanceRecord[]);
    });
    const {module,record,action}=body as {module:string;record:{password?:unknown};action:string};
    if(module==="users"&&action!=="delete"&&(action==="create"||record.password)){
      if(typeof record.password!=="string"||record.password.length<12||record.password.length>256)throw new Failure("Use a password with 12 to 256 characters.");
      db.prepare("INSERT OR REPLACE INTO credentials VALUES(?,?)").run(result.record.id,hashPassword(record.password));
      db.prepare("DELETE FROM sessions WHERE user_id=?").run(result.record.id);
    }
    if(action==="delete"&&(module==="users"||module==="employees")){
      const live=new Set(data.users.map(u=>u.id));
      for(const u of db.prepare("SELECT id FROM credentials").all())if(!live.has(String(u.id))){
        db.prepare("DELETE FROM credentials WHERE id=?").run(u.id);
        db.prepare("DELETE FROM sessions WHERE user_id=?").run(u.id);
      }
    }
    db.prepare("UPDATE workspace SET data=? WHERE id=1").run(JSON.stringify(data));
    return result;
  });
}
