"use client";
import {useEffect} from "react";
import {usePathname} from "next/navigation";
import posthog from "posthog-js";
import * as Sentry from "@sentry/nextjs";
import {useRef} from "react";
let sentryInitialized=false;
export function ObservabilityProvider({children}:{children:React.ReactNode}){
 const pathname=usePathname();const initialized=useRef(false);
 useEffect(()=>{
  if(!initialized.current){const key=process.env.NEXT_PUBLIC_POSTHOG_KEY;if(key&&!posthog.__loaded){posthog.init(key,{api_host:process.env.NEXT_PUBLIC_POSTHOG_HOST??"https://us.i.posthog.com",autocapture:false,capture_pageview:false,capture_pageleave:false,disable_session_recording:true,person_profiles:"identified_only",respect_dnt:true});}
   const dsn=process.env.NEXT_PUBLIC_SENTRY_DSN;if(dsn&&!sentryInitialized){Sentry.init({dsn,tracesSampleRate:.05,sendDefaultPii:false,replaysSessionSampleRate:0,replaysOnErrorSampleRate:0});sentryInitialized=true;}
   initialized.current=true;
  }
 },[]);
 useEffect(()=>{if(posthog.__loaded)posthog.capture("$pageview",{path:pathname});},[pathname]);
 return <>{children}</>;
}
