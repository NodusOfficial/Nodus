"use client";
import posthog from "posthog-js";
export function track(event:string,properties:Record<string,string|number|boolean|null>={}){if(typeof window!=="undefined"&&posthog.__loaded)posthog.capture(event,properties);}
