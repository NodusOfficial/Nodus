export function evaluateOperationalAudit(a){
 const out=[],add=(key,title,priority,evidence,action)=>out.push({key,title,priority,evidence,action});
 if(["irregular","none"].includes(a.follow_up))add("follow_through","Opportunity follow-through","High","Follow-up cadence: "+a.follow_up.replace("_"," "),"Give every open opportunity an owner, a last-contact date and a dated next action.");
 if(["spreadsheet","inbox","none"].includes(a.tools))add("pipeline_visibility","Pipeline visibility","High","Lead tracking: "+a.tools,"Keep stage, owner, value, last activity and next action in one current opportunity record.");
 if(["chat","none"].includes(a.project_tracking))add("delivery_control","Delivery control","High","Project tracking: "+a.project_tracking,"Assign one accountable owner and a due date to each active deliverable.");
 if(["quarterly","none"].includes(a.client_review))add("client_attention","Client attention","Medium","Client review cadence: "+a.client_review,"Review active clients on a fixed cadence and flag accounts without recent contact.");
 if(["ad_hoc","none"].includes(a.pipeline_review))add("priority_drift","Priority discipline","Medium","Pipeline review: "+a.pipeline_review,"Run a weekly review using opportunity age, value, stage and next action.");
 if(String(a.challenge||"").toLowerCase().includes("founder"))add("founder_dependency","Founder dependency","Medium","Main constraint: "+a.challenge,"Make ownership and next actions visible so routine follow-through does not depend on one person.");
 return out.slice(0,4);
}
