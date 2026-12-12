// Transparent historical-rate baseline. This is not a stage-adjusted or time-phased prediction.
const MIN_OUTCOMES=20,MIN_WINS=5,MIN_LOSSES=5,Z=1.96;
function wilson(wins,total){
 const p=wins/total,z2=Z*Z,denominator=1+z2/total;
 const center=(p+z2/(2*total))/denominator;
 const margin=Z*Math.sqrt((p*(1-p)/total)+(z2/(4*total*total)))/denominator;
 return {lower:Math.max(0,center-margin),upper:Math.min(1,center+margin)};
}
export function buildRevenueForecast(summary={}){
 const wins=Math.max(0,Number(summary.closed_won_opportunities)||0);
 const losses=Math.max(0,Number(summary.closed_lost_opportunities)||0);
 const total=wins+losses;
 const pipeline=summary.open_pipeline_value_by_currency&&typeof summary.open_pipeline_value_by_currency==="object"?summary.open_pipeline_value_by_currency:{};
 const currencies=Object.entries(pipeline).map(([currency,value])=>({currency:String(currency).toUpperCase(),open_pipeline:Number(value)})).filter(x=>/^[A-Z]{3}$/.test(x.currency)&&Number.isFinite(x.open_pipeline)&&x.open_pipeline>=0);
 const base={methodology:"historical_closed_won_share_baseline_v1",sample_size:total,closed_won:wins,closed_lost:losses,minimum_outcomes:MIN_OUTCOMES,minimum_wins:MIN_WINS,minimum_losses:MIN_LOSSES};
 if(total<MIN_OUTCOMES||wins<MIN_WINS||losses<MIN_LOSSES||!currencies.length){
  return {...base,status:"withheld",reason:total<MIN_OUTCOMES?"At least 20 recorded closed outcomes are required.":wins<MIN_WINS?"At least 5 recorded wins are required.":losses<MIN_LOSSES?"At least 5 recorded losses are required.":"No valid open pipeline value is available.",pipeline_by_currency:[],historical_win_rate:null,confidence_interval:null};
 }
 const p=wins/total,interval=wilson(wins,total);
 return {
  ...base,status:"historical_baseline",historical_win_rate_pct:Math.round(p*1000)/10,
  confidence_interval:{level_pct:95,lower_pct:Math.round(interval.lower*1000)/10,upper_pct:Math.round(interval.upper*1000)/10,method:"Wilson score interval"},
  pipeline_by_currency:currencies.map(x=>({currency:x.currency,open_pipeline_value:x.open_pipeline,expected_won_value:x.open_pipeline*p,lower_bound:x.open_pipeline*interval.lower,upper_bound:x.open_pipeline*interval.upper})),
  assumptions:["Historical closed-won share is applied uniformly to the current open pipeline.","No stage, segment, deal-age or close-date calibration is available.","The interval reflects uncertainty in the historical conversion rate, not a full revenue prediction interval."],
  limitation:"This is a directional weighted-pipeline baseline, not a time-phased or statistically calibrated revenue forecast. It is not a guarantee."
 };
}
