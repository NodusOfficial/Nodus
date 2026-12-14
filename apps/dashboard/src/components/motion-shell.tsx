"use client";
import {motion} from "framer-motion";
export function MotionShell({children}:{children:React.ReactNode}){return <motion.div initial={{opacity:0,y:7}} animate={{opacity:1,y:0}} transition={{duration:.28,ease:"easeOut"}}>{children}</motion.div>}
