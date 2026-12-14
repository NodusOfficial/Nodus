"use client";
import {useEffect} from "react";
import * as Sentry from "@sentry/nextjs";
export default function GlobalError({error,reset}:{error:Error&{digest?:string};reset:()=>void}){useEffect(()=>{Sentry.captureException(error);},[error]);return <main className="shell"><section className="panel" style={{padding:28,maxWidth:680,margin:"10vh auto"}}><div className="eyebrow">NODUS · RECOVERY</div><h1 style={{fontSize:30}}>This view could not be loaded.</h1><p className="muted">The error has been recorded when monitoring is configured. Your business records remain separate from this page failure.</p><button className="button primary" onClick={()=>reset()}>Retry</button></section></main>}
