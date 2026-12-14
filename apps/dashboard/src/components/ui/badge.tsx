import * as React from "react";
import {cva,type VariantProps} from "class-variance-authority";
import {cn} from "@/lib/utils";
const badgeVariants=cva("inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-medium tracking-wide",{variants:{variant:{default:"border-[#66583f] bg-[#29251d] text-[#d9c39a]",secondary:"border-[#30332d] bg-[#20221c] text-[#c5c5b9]",success:"border-[#315a45] bg-[#17271e] text-[#a7d3b6]",warning:"border-[#70532b] bg-[#2b2419] text-[#e2c38c]",danger:"border-[#693d38] bg-[#2b1b19] text-[#e5a49a]"}},defaultVariants:{variant:"default"}});
export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>,VariantProps<typeof badgeVariants>{}
export function Badge({className,variant,...props}:BadgeProps){return <span className={cn(badgeVariants({variant}),className)} {...props}/>;}
