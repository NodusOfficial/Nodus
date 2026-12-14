import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

function exportDatabase() {
  const queries=[];
  const datasets={
    customer_requests:[{subject:"Support",body:"Need help",status:"open"}],
    customer_updates:[{title:"Review",body:"Complete",update_type:"analysis"}],
    customer_business_profiles:[{industry:"Wholesale",profile_status:"complete"}],
    customer_sales_leads:[{id:"lead-a",name:"Buyer A"}],
    customer_sales_activities:[{id:"activity-a",lead_id:"lead-a",activity_type:"customer_call"}],
    customer_sales_tasks:[{id:"task-a",lead_id:"lead-a",status:"open"}],
    customer_sales_agent_runs:[{id:"run-a",status:"completed",output_json:"{}"}],
    customer_sales_outcomes:[{id:"outcome-a",lead_id:"lead-a",outcome_type:"won",verification_status:"operator_recorded"}],
    customer_sales_agent_settings:[{enabled:1,stale_after_days:7}],
    customer_account_events:[{event_type:"workspace_suspended",reason:"test"}]
  };
  const db={
    prepare(sql){
      const statement={sql,values:[],bind(...values){this.values=values;return this;},
        async first(){
          queries.push({sql:this.sql,values:this.values});
          if(this.sql.includes("FROM customer_sessions s JOIN customer_accounts"))return {
            account_id:"account-a",email:"a@example.com",workspace_id:"workspace-a",
            display_name:"Account A",company:"Company A",workspace_status:"active",session_id:"session-a"
          };
          const table=this.sql.match(/FROM ([a-z_]+)/)?.[1];
          return (datasets[table]||[])[0]||null;
        },
        async all(){
          queries.push({sql:this.sql,values:this.values});
          const table=this.sql.match(/FROM ([a-z_]+)/)?.[1];
          return {results:datasets[table]||[]};
        },
        async run(){queries.push({sql:this.sql,values:this.values});return {meta:{changes:1}};}
      };
      return statement;
    }
  };
  return {db,queries};
}

test("customer export includes all workspace business, sales, task, intelligence and lifecycle records",async()=>{
  const {db,queries}=exportDatabase();
  const token="customer-session-token-".padEnd(48,"x");
  const response=await worker.fetch(new Request("https://nodus.example/api/customer/export",{
    headers:{Authorization:"Bearer "+token}
  }),{LEADS_DB:db});
  assert.equal(response.status,200);
  const body=await response.json();
  assert.equal(body.workspace.id,"workspace-a");
  assert.equal(body.business_profile.industry,"Wholesale");
  assert.equal(body.sales.opportunities[0].id,"lead-a");
  assert.equal(body.sales.activities[0].id,"activity-a");
  assert.equal(body.sales.tasks[0].id,"task-a");
  assert.equal(body.sales.agent_runs[0].id,"run-a");
  assert.equal(body.sales.outcomes[0].verification_status,"operator_recorded");
  assert.equal(body.sales.agent_settings.enabled,1);
  assert.equal(body.account_events[0].event_type,"workspace_suspended");
  assert.equal(body.export_scope.includes("not independently verified revenue"),true);
  const workspaceQueries=queries.filter(x=>/FROM (customer_requests|customer_updates|customer_business_profiles|customer_sales_leads|customer_sales_activities|customer_sales_tasks|customer_sales_agent_runs|customer_sales_outcomes|customer_sales_agent_settings|customer_account_events)/.test(x.sql));
  assert.equal(workspaceQueries.length,10);
  for(const query of workspaceQueries)assert.deepEqual(query.values,["workspace-a"]);
  assert.equal(JSON.stringify(body).includes("password_hash"),false);
  assert.equal(JSON.stringify(body).includes("token_hash"),false);
});
