import {NextResponse} from "next/server";
import {buildBusinessMemory} from "@nodus/memory-engine";
import {analyzeOpportunities} from "@nodus/opportunity-engine";
import {analyzeRisks} from "@nodus/risk-engine";
import {buildRecommendations,scoreVerifiedCandidate} from "@nodus/recommendation-engine";
import {verifyCandidate} from "@nodus/verification-engine";

export async function POST(){
 const organizationId="nodus-public-demo";
 const now=new Date();
 const ago=(days:number)=>new Date(now.getTime()-days*86_400_000).toISOString();
 const clients=[{id:"client-aster",organization_id:organizationId,name:"Aster Labs",company:"Aster Labs",status:"active",last_interaction_at:ago(19),created_at:ago(90),updated_at:ago(19)}];
 const projects=[{id:"project-search",organization_id:organizationId,client_id:"client-aster",name:"Senior engineering search",status:"active",last_progress_at:ago(13),created_at:ago(35),updated_at:ago(13)}];
 const tasks=[{id:"task-shortlist",organization_id:organizationId,project_id:"project-search",client_id:"client-aster",title:"Send shortlist to Aster Labs",status:"open",priority:"high",due_at:ago(3),created_at:ago(9),updated_at:ago(3)}];
 const opportunities=[{id:"opportunity-placement",organization_id:organizationId,client_id:"client-aster",project_id:"project-search",title:"Senior engineer placement",stage:"proposal",opportunity_type:"placement",estimated_value:18000,currency:"USD",last_activity_at:ago(18),next_follow_up_at:ago(2),created_at:ago(30),updated_at:ago(18)}];
 const memory=buildBusinessMemory({organizationId,clients,projects,tasks,opportunities,events:[]},now);
 const opportunityFindings=analyzeOpportunities(memory,now);
 const riskFindings=analyzeRisks(memory,now);
 const candidates=buildRecommendations([...opportunityFindings,...riskFindings]);
 const recommendations=[];
 for(const candidate of candidates){
  const result=await verifyCandidate(candidate,organizationId,async(table,id)=>{
   const rows={clients,projects,tasks,opportunities};
   return rows[table as keyof typeof rows]?.find(row=>row.id===id)??null;
  });
  if(result.accepted){const scored=scoreVerifiedCandidate(candidate,result,now);recommendations.push({...scored,priorityScore:scored.priorityScore,priorityBreakdown:scored.priorityBreakdown,confidence:result.confidence,confidenceBasis:result.confidenceBasis,verificationReason:result.reason,alternativeExplanation:result.alternativeExplanation,evidence:{sourceTable:candidate.sourceTable,sourceId:candidate.sourceId,sourceField:candidate.sourceField,observedValue:candidate.observedValue}});}
 }
 return NextResponse.json({
  illustrative:true,
  generatedAt:now.toISOString(),
  sampleSize:{clients:clients.length,projects:projects.length,tasks:tasks.length,opportunities:opportunities.length},
  agents:[
   {name:"Memory",status:"completed",summary:`Indexed ${clients.length} client, ${projects.length} project, ${tasks.length} task and ${opportunities.length} opportunity records.`},
   {name:"Opportunity",status:"completed",summary:`Produced ${opportunityFindings.length} source-backed opportunity finding(s).`},
   {name:"Risk",status:"completed",summary:`Produced ${riskFindings.length} operational risk finding(s).`},
   {name:"Recommendation",status:"completed",summary:`Ranked ${candidates.length} candidate action(s) from accepted findings.`},
   {name:"Verification",status:"completed",summary:`Independently reloaded and checked ${candidates.length} candidate(s); ${recommendations.length} passed verification.`}
  ],
  recommendations
 });
}
