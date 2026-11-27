import {NextRequest} from "next/server";
import {cloudMode,failure,jsonBody,reply,tokenOf} from "@/lib/server/http";
import {readAttendance,writeAttendance} from "@/lib/server/attendance-store";
import {Failure} from "@/lib/server/model";
export const runtime="nodejs";
export const dynamic="force-dynamic";
function session(request:NextRequest){
  const token=tokenOf(request);
  if(!token)throw new Failure("Sign in to view attendance.",401);
  return token;
}
export async function GET(request:NextRequest){
  try{return reply(await readAttendance(session(request),request.nextUrl.searchParams.get("month"),cloudMode()));}
  catch(error){return failure(error);}
}
export async function POST(request:NextRequest){
  try{return reply(await writeAttendance(session(request),await jsonBody(request),cloudMode()));}
  catch(error){return failure(error);}
}
