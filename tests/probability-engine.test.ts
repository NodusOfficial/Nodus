import {describe,it,expect} from "vitest";
import {calculateBusinessHealth} from "../packages/probability-engine/src/index";
import type {BusinessMemorySnapshot,EntityRow} from "@nodus/memory-engine";
const org="org-1";
const row=(id:string,values:Record<string,unknown>={}):EntityRow=>({id,organization_id:org,created_at:"2026-01-01T00:00:00.000Z",updated_at:"2026-01-01T00:00:00.000Z",...values});
const memory=(values:Partial<BusinessMemorySnapshot>={}):BusinessMemorySnapshot=>({organizationId:org,generatedAt:"2026-12-14T00:00:00.000Z",counts:{clients:0,projects:0,tasks:0,opportunities:0,events:0},clients:[],projects:[],tasks:[],opportunities:[],recentEvents:[],sourceIds:{clients:[],projects:[],tasks:[],opportunities:[]},warnings:[],...values});
describe("NODUS probability and health engine",()=>{
 it("updates client churn probability from inactivity and unresolved commitments",()=>{
  const result=calculateBusinessHealth(memory({clients:[row("c1",{name:"Account",status:"active",last_interaction_at:"2026-10-01T00:00:00.000Z"})],tasks:[row("t1",{client_id:"c1",status:"open",due_at:"2026-11-01T00:00:00.000Z"})]}),new Date("2026-12-14T00:00:00.000Z"));
  const estimate=result.probabilities.find(x=>x.metric==="client_churn");
  expect(estimate).toBeDefined();expect(estimate!.prior).toBe(.12);expect(estimate!.updated).toBeGreaterThan(estimate!.prior);expect(estimate!.evidence.length).toBe(2);
 });
 it("exposes all requested probability families with explicit priors",()=>{
  const result=calculateBusinessHealth(memory({clients:[row("c1",{name:"Account",status:"active",last_interaction_at:"2026-12-12T00:00:00.000Z"})],projects:[row("p1",{name:"Delivery",status:"active",due_at:"2027-01-01T00:00:00.000Z",last_progress_at:"2026-12-12T00:00:00.000Z"})],tasks:[row("t1",{title:"Work",status:"in_progress",due_at:"2026-12-20T00:00:00.000Z"})],opportunities:[row("o1",{title:"Proposal",stage:"negotiation",next_follow_up_at:"2026-12-20T00:00:00.000Z",last_activity_at:"2026-12-12T00:00:00.000Z",client_id:"c1"})]}),new Date("2026-12-14T00:00:00.000Z"));
  expect(new Set(result.probabilities.map(x=>x.metric))).toEqual(new Set(["client_churn","relationship_strength","project_delay","task_completion","opportunity_conversion"]));
  for(const estimate of result.probabilities){expect(estimate.prior).toBeGreaterThan(0);expect(estimate.updated).toBeGreaterThan(0);expect(estimate.updated).toBeLessThan(1);}
  expect(result.overall).toBeGreaterThanOrEqual(0);expect(result.overall).toBeLessThanOrEqual(100);
 });
 it("does not invent perfect health when dimensions have no records",()=>{
  const result=calculateBusinessHealth(memory());
  expect(result.overall).toBeNull();expect(result.dimensions.client.score).toBeNull();expect(result.dimensions.project.score).toBeNull();
 });
});
