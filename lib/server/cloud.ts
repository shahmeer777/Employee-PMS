import {createClient} from '@supabase/supabase-js';
import {Failure,modules,publicUser,type Data} from './model';
import {visibleData,mutate} from './domain';
function client(){return createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}})}
async function snapshot(db:ReturnType<typeof client>){const {data,error}=await db.rpc('pms_snapshot_v2');if(error||!data)throw new Failure('Workspace database unavailable.',503);for(const key of modules)data.data[key]??=[];return {data:data.data as Data,version:Number(data.version)}}
async function identity(token:string){const db=client();const auth=await db.auth.getUser(token);if(auth.error||!auth.data.user)throw new Failure('Sign in again.',401);const state=await snapshot(db);const row=state.data.users.find(r=>r.id===auth.data.user.app_metadata.nexora_id&&r.email===auth.data.user.email);if(!row)throw new Failure('Workspace access unavailable.',403);return {db,...state,user:publicUser(row)}}
export async function cloudLogin(email:string,password:string){const {data,error}=await client().auth.signInWithPassword({email,password});if(error||!data.session)throw new Failure('Invalid email or password.',401);await identity(data.session.access_token);return data.session.access_token}
export async function cloudLogout(token:string){await client().auth.admin.signOut(token,'local')}
export async function cloudRead(token:string){const {user,data}=await identity(token);return {user,data:visibleData(data,user)}}
export async function cloudWrite(token:string,body:unknown){
 const {db,data,user,version}=await identity(token),before=structuredClone(data);
 const result=mutate(data,user,body);
 const input=body as {module:string;action:string;record:Record<string,unknown>};
 let createdId:string|undefined;
 if(input.module==='users'&&input.action==='create'){
   const password=input.record.password;
   if(typeof password!=='string'||password.length<12)throw new Failure('Use a password of at least 12 characters.');
   const provision=await db.auth.admin.createUser({email:String(result.record.email),password,email_confirm:true,app_metadata:{nexora_id:result.record.id}});
   if(provision.error)throw new Failure('Unable to create the authentication account. Check the email address.');
   createdId=provision.data.user.id;result.record.authId=createdId;
 }
 if(input.module==='users'&&input.action==='update'&&(input.record.password||result.record.email!==before.users.find(r=>r.id===result.record.id)?.email)){
   throw new Failure('Change cloud sign-in credentials in Supabase Auth. Workspace email changes require administrator synchronization.');
 }
 const changes=[],removals=[];
 for(const key of modules){const old=new Map(before[key].map((r,i)=>[r.id,{r,i}]));for(const [position,payload] of data[key].entries()){const previous=old.get(payload.id);if(!previous||previous.i!==position||JSON.stringify(previous.r)!==JSON.stringify(payload))changes.push({module:key,id:payload.id,payload,position});old.delete(payload.id)}for(const id of old.keys())removals.push({module:key,id})}
 const saved=await db.rpc('pms_commit_v2',{expected:version,changes,removals});if(saved.error)throw new Failure('Could not confirm this change. Check the workspace before retrying.',503);if(!saved.data){if(createdId)await db.auth.admin.deleteUser(createdId);throw new Failure('Another change was saved. Refresh and retry.',409)}return result
}
