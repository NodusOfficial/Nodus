"use client";
import {useEffect} from "react";
import * as Sentry from "@sentry/nextjs";
export default function GlobalError({error,reset}:{error:Error&{digest?:string};reset:()=>void}){useEffect(()=>{Sentry.captureException(error);},[error]);return <main className="wrap" style={{paddingTop:100,paddingBottom:100}}><section className="panel" style={{padding:28,maxWidth:680}}><div className="eyebrow">NODUS · RECOVERY</div><h1 style={{fontSize:32}}>This page could not be loaded.</h1><p className="muted">The failure is recorded when monitoring is configured.</p><button className="cta" onClick={()=>reset()}>Retry</button></section></main>}
