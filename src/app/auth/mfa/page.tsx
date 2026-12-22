import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { logoutAction } from "@/app/auth/actions";
import { Challenge } from "./Challenge";
async function Content({params}:{params:Promise<{next?:string}>}) {
 await connection();
 const api=await createClient();
 const {data}=await api.auth.mfa.listFactors();
 if(!data?.totp.length)redirect("/login");
 return <main className="mx-auto my-12 grid max-w-sm gap-4 rounded-2xl border border-border bg-card p-6">
  <h1 className="text-2xl font-semibold">Verify your sign-in</h1>
  <p className="text-sm text-muted-foreground">Enter the current code from your authenticator app.</p>
  <Challenge factors={data.totp} next={(await params).next??""}/>
  <form action={logoutAction}><button className="text-sm underline">Cancel and sign out</button></form>
 </main>;
}
export default function Page({searchParams}:{searchParams:Promise<{next?:string}>}){
 return <Suspense fallback={<p role="status">Loading verification…</p>}><Content params={searchParams}/></Suspense>;
}
