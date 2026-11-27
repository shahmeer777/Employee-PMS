import {NextRequest} from "next/server";
import {cloudMode,cookieName,failure,jsonBody,reply} from "@/lib/server/http";
import {localLogin} from "@/lib/server/local";
import {Failure} from "@/lib/server/model";
export const runtime="nodejs";
export async function POST(request:NextRequest){
  try{
    const body=await jsonBody(request);
    if(typeof body?.email!=="string"||typeof body.password!=="string"||body.email.length>320||body.password.length>256||!body.password)throw new Failure("Enter your email and password.");
    const email=body.email.trim().toLowerCase();
    const token=cloudMode()?await (await import("@/lib/server/cloud")).cloudLogin(email,body.password):localLogin(email,body.password);
    const response=reply({ok:true});
    response.cookies.set(cookieName,token,{httpOnly:true,secure:request.nextUrl.protocol==="https:"||request.headers.get("x-forwarded-proto")==="https",sameSite:"lax",path:"/",maxAge:8*3600});
    return response;
  }catch(error){return failure(error);}
}
