import {NextRequest} from "next/server";
import {cloudMode,failure,jsonBody,reply,tokenOf} from "@/lib/server/http";
import {localRead,localWrite} from "@/lib/server/local";
import {Failure} from "@/lib/server/model";
export const runtime="nodejs";
export const dynamic="force-dynamic";
function sessionToken(request:NextRequest){
  const token=tokenOf(request);
  if(!token)throw new Failure("Sign in to access the workspace.",401);
  return token;
}
export async function GET(request:NextRequest){
  try{
    const token=sessionToken(request);
    return reply(cloudMode()?await (await import("@/lib/server/cloud")).cloudRead(token):localRead(token));
  }catch(error){return failure(error);}
}
export async function POST(request:NextRequest){
  try{
    const token=sessionToken(request),body=await jsonBody(request);
    if(cloudMode()){
      const result=await (await import("@/lib/server/cloud")).cloudWrite(token,body);
      return reply(result??{ok:true});
    }
    return reply(localWrite(token,body));
  }catch(error){return failure(error);}
}
