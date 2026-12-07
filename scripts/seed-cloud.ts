import {createClient} from '@supabase/supabase-js';
import {seedData} from '../lib/server/seed';
async function main(){
 const email=process.env.NEXORA_ADMIN_EMAIL,password=process.env.NEXORA_ADMIN_PASSWORD;
 if(!email||!password||password.length<12)throw Error('Set an administrator email and password of at least 12 characters.');
 const db=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false}});
 const state=await db.rpc('pms_snapshot_v2');if(state.error)throw state.error;
 if(state.data.version!==0)throw Error('Setup requires an empty workspace.');
 const data=seedData();data.users=[{...data.users[0],email:email.trim().toLowerCase()}];
 const auth=await db.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{nexora_id:data.users[0].id}});if(auth.error)throw auth.error;
 data.users[0].authId=auth.data.user.id;
 const changes=Object.entries(data).flatMap(([module,rows])=>rows.map((payload,position)=>({module,id:payload.id,payload,position})));
 const result=await db.rpc('pms_commit_v2',{expected:0,changes,removals:[]});if(result.error||!result.data){throw Error('Seed did not finish. Inspect the administrator in Supabase Auth before retrying.')}
 console.log('Workspace initialized with '+data.employees.length+' fictional employees and one administrator.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1});
