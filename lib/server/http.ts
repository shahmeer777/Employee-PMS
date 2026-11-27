import {NextRequest,NextResponse} from "next/server";
import {Failure} from "./model";
export const cookieName="nexora_session";
export function cloudMode(){
  const hosted=process.env.VERCEL==="1"||process.env.NETLIFY==="true";
  if(hosted||process.env.PMS_STORAGE==="supabase"){
    if(!process.env.SUPABASE_URL||!process.env.SUPABASE_SERVICE_ROLE_KEY){
      throw new Failure("The workspace database is not configured.",503);
    }
    return true;
  }
  return false;
}
export const tokenOf=(request:NextRequest)=>request.cookies.get(cookieName)?.value??"";
export function reply(body:unknown,status=200){return NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}});}
export function failure(error:unknown){
  if(error instanceof Failure)return reply({error:error.message},error.status);
  console.error("Workspace request failed",error instanceof Error?error.name:"UnknownError");
  return reply({error:"The workspace could not complete the request."},500);
}
export function originating(request:NextRequest){
  const origin=request.headers.get("origin");
  if(origin && origin!==request.nextUrl.origin && (()=>{try{return new URL(origin).host!==request.headers.get("host");}catch{return true;}})())throw new Failure("Cross-origin requests are unavailable.",403);
}
export async function jsonBody(request:NextRequest){
  originating(request);
  if(!request.headers.get("content-type")?.includes("application/json"))throw new Failure("Send JSON with this request.",415);
  const input=await request.text();
  if(input.length>150000)throw new Failure("Record is too large.",413);
  try{return JSON.parse(input);}catch{throw new Failure("Invalid JSON.");}
}
