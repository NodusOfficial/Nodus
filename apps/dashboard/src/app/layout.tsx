import type {Metadata} from "next";
import "./globals.css";
import {ObservabilityProvider} from "@/components/posthog-provider";
import {MotionShell} from "@/components/motion-shell";
export const metadata:Metadata={title:"NODUS Operator",description:"Business operating intelligence."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body><ObservabilityProvider><MotionShell>{children}</MotionShell></ObservabilityProvider></body></html>}
