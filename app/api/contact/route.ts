import { NextResponse } from "next/server";
import { createElement } from "react";
import { sendManualCustomerEmail } from "@/app/lib/email";
import { checkRateLimitShared,getClientIP } from "@/app/lib/rate-limit";
export async function POST(request:Request){
 const limit=await checkRateLimitShared("contact:"+getClientIP(request));
 if(!limit.allowed)return NextResponse.json({error:"rate_limit"},{status:429});
 try{
 const body=await request.json();
 const name=typeof body.name==="string"?body.name.trim():"";
 const email=typeof body.email==="string"?body.email.trim():"";
 const message=typeof body.message==="string"?body.message.trim():"";
 if(!name||name.length>120||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||!message||message.length>4000)return NextResponse.json({error:"invalid_input"},{status:400});
 if(!process.env.PLUNK_SECRET_KEY)return NextResponse.json({error:"email_unavailable"},{status:503});
 const result=await sendManualCustomerEmail({to:process.env.ADMIN_EMAIL||"operaciones@nomadafantasma.com",subject:"Nueva consulta · Nómada Fantasma",label:"contact_inquiry",react:createElement("div",null,createElement("p",null,name),createElement("p",null,email),createElement("p",{style:{whiteSpace:"pre-wrap"}},message))});
 if(!result.success)return NextResponse.json({error:"email_failed"},{status:502});
 return NextResponse.json({success:true});
 }catch{return NextResponse.json({error:"contact_failed"},{status:500});}
}
