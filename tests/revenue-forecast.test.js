import test from "node:test";
import assert from "node:assert/strict";
import {buildRevenueForecast} from "../engine/revenue-forecast.js";
test("forecast is withheld when closed-outcome history is too small",()=>{
 const r=buildRevenueForecast({closed_won_opportunities:3,closed_lost_opportunities:2,open_pipeline_value_by_currency:{USD:100000}});
 assert.equal(r.status,"withheld");assert.equal(r.sample_size,5);assert.equal(r.pipeline_by_currency.length,0);
});
test("forecast baseline uses historical win rate and a Wilson interval by currency",()=>{
 const r=buildRevenueForecast({closed_won_opportunities:12,closed_lost_opportunities:8,open_pipeline_value_by_currency:{USD:100000,INR:5000000}});
 assert.equal(r.status,"historical_baseline");assert.equal(r.historical_win_rate_pct,60);assert.equal(r.pipeline_by_currency.length,2);
 assert.equal(r.pipeline_by_currency.find(x=>x.currency==="USD").expected_won_value,60000);
 assert.ok(r.confidence_interval.lower_pct<60);assert.ok(r.confidence_interval.upper_pct>60);
 assert.match(r.limitation,/not a time-phased/);
});
test("forecast is withheld when there is no valid pipeline value",()=>{
 const r=buildRevenueForecast({closed_won_opportunities:12,closed_lost_opportunities:8,open_pipeline_value_by_currency:{USD:-100,EUR:0,invalid:500}});
 assert.equal(r.status,"withheld");assert.equal(r.pipeline_by_currency.length,0);
});
test("forecast requires minimum win and loss counts as well as sample size",()=>{
 const r=buildRevenueForecast({closed_won_opportunities:19,closed_lost_opportunities:1,open_pipeline_value_by_currency:{USD:100000}});
 assert.equal(r.status,"withheld");assert.match(r.reason,/5 recorded losses/);
});
