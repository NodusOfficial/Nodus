import {DemoConsole} from "../demo-console";
export default function DemoPage(){return <main className="shell" style={{maxWidth:980}}>
 <a className="muted" href="/">← NODUS</a>
 <div className="eyebrow" style={{marginTop:24}}>ISOLATED PRODUCT DEMONSTRATION</div>
 <h1 style={{fontSize:42,maxWidth:760}}>See how NODUS turns business records into clear priorities.</h1>
 <p className="muted" style={{maxWidth:720,lineHeight:1.7}}>Explore the customer experience: business context, opportunity and risk detection, ranked recommendations and independent verification. The demonstration uses fictional records and cannot access customer workspaces.</p>
 <DemoConsole/>
 </main>}
