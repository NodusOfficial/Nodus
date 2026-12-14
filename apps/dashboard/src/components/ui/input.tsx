import * as React from "react";
import {cn} from "@/lib/utils";
export const Input=React.forwardRef<HTMLInputElement,React.InputHTMLAttributes<HTMLInputElement>>(({className,type,...props},ref)=><input type={type} className={cn("flex h-11 w-full rounded-xl border border-[#30332d] bg-[#10120f] px-3 py-2 text-sm text-[#eeeade] placeholder:text-[#77796e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c5a978] disabled:cursor-not-allowed disabled:opacity-50",className)} ref={ref} {...props}/>);
Input.displayName="Input";
