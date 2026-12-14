import type {Metadata} from "next";
import "./globals.css";
import {ObservabilityProvider} from "./posthog-provider";
import {MotionShell} from "./motion-shell";
export const metadata:Metadata={title:"NODUS — Business Operating Intelligence",description:"NODUS continuously identifies opportunities, risks and next actions across your business."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body><ObservabilityProvider><MotionShell>{children}</MotionShell></ObservabilityProvider></body></html>}
