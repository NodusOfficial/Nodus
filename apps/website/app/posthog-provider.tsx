"use client";
import {useEffect,useRef} from "react";
import {usePathname} from "next/navigation";
import posthog from "posthog-js";
import * as Sentry from "@sentry/nextjs";
let sentryInitialized=false;
export function ObservabilityProvider({children}:{children:React.ReactNode}){
 const pathname=usePathname();const initialized=useRef(false);
 useEffect(()=>{
  if(initialized.current)return;initialized.current=true;
  let active=true;
  fetch("/api/public-config",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(config=>{
   if(!active||!config)return;
   if(config.posthogKey&&!posthog.__loaded){posthog.init(config.posthogKey,{api_host:config.posthogHost??"https://us.i.posthog.com",autocapture:false,capture_pageview:false,capture_pageleave:false,disable_session_recording:true,person_profiles:"identified_only",respect_dnt:true});posthog.capture("$pageview",{path:window.location.pathname});}
   if(config.sentryDsn&&!sentryInitialized){Sentry.init({dsn:config.sentryDsn,tracesSampleRate:.05,replaysSessionSampleRate:0,replaysOnErrorSampleRate:0});sentryInitialized=true;}
  }).catch(()=>{});
  return()=>{active=false;};
 },[]);
 useEffect(()=>{if(posthog.__loaded)posthog.capture("$pageview",{path:pathname});},[pathname]);
 return <>{children}</>;
}
