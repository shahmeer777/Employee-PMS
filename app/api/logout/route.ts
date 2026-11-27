import {NextRequest} from "next/server";
import {cloudMode,cookieName,failure,originating,reply,tokenOf} from "@/lib/server/http";
import {localLogout} from "@/lib/server/local";
export const runtime="nodejs";
export async function POST(request:NextRequest){
  try{
    originating(request);
    const token=tokenOf(request);
    if(token){if(cloudMode())await (await import("@/lib/server/cloud")).cloudLogout(token);else localLogout(token);}
    const response=reply({ok:true});
    response.cookies.delete(cookieName);
    return response;
  }catch(error){return failure(error);}
}
