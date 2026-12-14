"use client";
import {motion,useReducedMotion} from "framer-motion";
export function HealthGauge({score}:{score:number|null}){
 const reduced=useReducedMotion();const value=score===null?0:Math.max(0,Math.min(100,score));const offset=283*(1-value/100);const tone=score===null?"#697586":score>=75?"#4ADE80":score>=50?"#FACC15":"#FF6464";
 return <div className="health-gauge" aria-label={score===null?"Business health is awaiting evidence":"Business health "+score+" out of 100"}>
  <svg viewBox="0 0 112 112" role="img" aria-hidden="true"><circle cx="56" cy="56" r="45" fill="none" stroke="#263142" strokeWidth="7"/><motion.circle cx="56" cy="56" r="45" fill="none" stroke={tone} strokeWidth="7" strokeLinecap="round" strokeDasharray="283" initial={reduced?{strokeDashoffset:offset}:{strokeDashoffset:283}} animate={{strokeDashoffset:offset}} transition={{duration:1.1,ease:[.22,.61,.36,1]}} transform="rotate(-90 56 56)"/></svg>
  <div className="health-gauge-value"><motion.strong initial={reduced?false:{opacity:0,y:5}} animate={{opacity:1,y:0}} transition={{duration:.45}}>{score===null?"—":score}</motion.strong><span>/ 100</span></div>
 </div>;
}
