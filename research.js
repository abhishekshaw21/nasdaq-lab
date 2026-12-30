// Additional candidates for the command-line comparison. Never bundled into the website.
// Weights apply to the opening investment and each new deposit, never to existing holdings.
const mixes={growth:[.7,.1,.1,.1],cash70:[.1,.1,.1,.7]}
depositRules.unchanged=()=>baseline()
for(const k of Object.keys(mixes))depositRules[k]=limit=>mixWeights(k,limit)
function mixWeights(k,limit){
 const split=mixes[k].slice()
 for(let j=limit;j<3;j++){split[limit-1]+=split[j];split[j]=0}
 return split
}
const all=Object.keys(R),core=all.slice(0,20)
for(let k of core)add(k,/^m\d/.test(k)?rule('momentum',0,.1,+k.slice(1)):rule(k))
let idx=0
const variation=(f,lag=1)=>add('s'+(++idx),f,lag)
for(let pace of ['Monthly','Weekly']){
 for(let n of [150,200,250]){
   variation(rule('trend',null,null,n))
   for(let lo of [.12,.15,.18])variation(rule('combo',lo,lo+.1,n))
 }
 for(let n of [63,126,252])for(let hi of [.05,.1,.15])variation(rule('momentum',0,hi,n))
 for(let lo of [.05,.10,.15])for(let type of ['dip','bounce','protect'])variation(rule(type,lo,type==='protect'?lo*2:lo+.1))
 for(let lo of [.12,.15,.18])variation(rule('vol',lo,lo+.10))
}
for(let lag of [3,6])for(let pair of [['annual','peTrend'],['proxy','proxyTrend']])for(let lo of [23,25,27])for(let k of pair)variation(rule(k,lo,lo+7,200,lag))
for(let k of ['trend','combo','dip','momentum','annual','vol','protect'])for(let delay of [2,5])variation(k==='momentum'?rule(k,0,.1,126):rule(k),delay)
for(let n of [10,21,42,63])for(let offset=-1;offset<21;offset++)add('t'+n+'_'+offset,i=>i<0?1:4-ladder(vols[n][i],.15,.25),1,offset)

// Use the last completed month for the cash decision, even with faster fund rules.
function adaptiveStep(weak,vol,pe){
 const turbulent=vol>=.25,expensive=Number.isFinite(pe)&&pe>=32
 if(weak&&turbulent)return {cash:1,reason:'Weak trend and high volatility'}
 if(weak)return {cash:.50,reason:'Weak trend'}
 if(turbulent||expensive)return {cash:.25,reason:turbulent&&expensive?'High volatility and elevated P/E':turbulent?'High volatility':'Elevated P/E'}
 return {cash:.10,reason:'No active warnings'}
}
const adaptive=prevMonth.map(m=>{
 if(m<199)return {m,cash:.10,reason:'Waiting for price history'}
 const weak=ndx[m]<=avg[200][m],vol=vols[21][m],pe=valuation(m,3,true)
 return {m,weak,vol,pe,...adaptiveStep(weak,vol,pe)}
})

Object.assign(cashRules,{
 none:()=>0,
 risk:i=>(3-R.vol.h[i])*.25,
 buy:i=>(3-R.dip.h[i])*.1,
 adaptive:i=>adaptive[i].cash
})
