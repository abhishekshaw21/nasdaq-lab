// Public example balances in INR. Personal edits remain in browser storage.
const demo=Object.freeze({portfolio:500000, holdings:Object.freeze([80000,5000,5000,10000])})
function reserveShare(){return reserve===-1?start[3]/total:reserve/100}
function target(k,policy,i,limit=cap){
 if(k==='unchanged')return baseline()
 const cash=policy==='adaptive'?adaptive[i].cash:policy==='fixed'?reserveShare():policy==='risk'?(3-db.vlevel[i])*.25:policy==='exit'?db.defensive[i]-1:policy==='buy'?(3-db.dip[i])*.1:0
 let w=[0,0,0,cash];w[Math.min(limit,+R[k].h[i])-1]=1-cash;return w
}
function simulate(k,policy=mode,lo=a,hi=b,full=true,limit=cap,trace=false){
 const history=[]
 let hold=k==='unchanged',h=hold?null:R[k].h,units=baseline(),w=[1],dd=[0],max=1,top=0,low=0,peak=0,alloc=[0,0,0,0],log=[],s=0,sq=0,turnover=0,events=0,changes=0,fees=0,old=1
 function rebalance(i){
  let goal=target(k,policy,i,limit),val=sum(units),moved=units.reduce((t,v,j)=>t+Math.abs(v-val*goal[j]),0)/2
  if(moved<1e-11)return
  let cost=moved*fee/10000
  if(i>lo)events++
  fees+=cost*(unit==='USD'?fx[lo]/fx[i]:1)
  turnover+=moved/val
  if(full)log.push([i,goal,moved/val,cost*(unit==='USD'?fx[lo]/fx[i]:1),(val-cost)*(unit==='USD'?fx[lo]/fx[i]:1)])
  units=goal.map(v=>v*(val-cost))
 }
 // Archive actual before/after holdings only when the history view requests them.
 function archive(i,before){
  const mult=total*(unit==='USD'?1/fx[i]:1)
  const after=units.map(x=>x*mult),value=sum(after),weights=after.map(x=>x/value)
  const last=log.at(-1),trade=last?.[0]===i
  const cost=trade?last[3]*total/(unit==='USD'?fx[lo]:1):0
  const review=hold?false:i===lo||first[i]||(R[k].pace!=='Hold'&&R[k].signal(i)!==R[k].signal(i-1))
  const signal=hold||R[k].pace==='Hold'?null:R[k].signal(i)
  const prev=before.map(x=>x*mult),pre=sum(prev)
  const current=hold?weights:target(k,policy,i,limit)
  const kind=i===lo?'Entry':i===hi?'Final close':!trade?(review?'No change':'Held'):
    current.some((v,j)=>v>0&&before[j]===0||v===0&&before[j]>0)?'Switch':'Rebalance'
  history.push({i,signal,review,kind,trade,prev,pre,after,weights,value,cost,goal:current,turn:trade?last[2]:0})
 }
 if(!hold)rebalance(lo)
 if(trace)archive(lo,baseline())
 for(let i=lo+1;i<=hi;i++){
  let v=sum(units),fxr=fx[i]/fx[i-1]
  for(let j=0;j<4;j++){
   alloc[j]+=units[j]/v
   units[j]*=j===3?((1+rate/100)**days[i])*(cashUnit==='USD'?fxr:1):p[i][j]/p[i-1][j]*fxr
  }
  const before=trace?units.slice():null
  if(!hold&&i<hi&&(first[i]||Math.min(limit,+h[i])!==Math.min(limit,+h[i-1]))){
   if(Math.min(limit,+h[i])!==Math.min(limit,+h[i-1])&&units[3]<sum(units)-1e-10&&target(k,policy,i,limit)[3]<1)changes++
   rebalance(i)
  }
  if(trace)archive(i,before)
  let last=sum(units)*(unit==='USD'?fx[lo]/fx[i]:1),g=last/old-1;old=last
  w.push(last);s+=g;sq+=g*g
  if(last>max){max=last;top=i-lo}
  dd.push(last/max-1);if(dd.at(-1)<dd[low]){low=i-lo;peak=top}
 }
 let n=hi-lo,cagr=w[n]**(1/yr(lo,hi))-1,rec=w.findIndex((v,i)=>i>low&&v>=w[peak]),maxdd=dd[low]
 alloc=alloc.map(x=>x/n)
 return {k,policy,history,w,dd,peak,low,rec,cagr,maxdd,calmar:maxdd<-1e-10?cagr/-maxdd:null,vol:Math.sqrt(Math.max(0,(sq-s*s/n)/(n-1)*252)),alloc,log,events,changes,fees,turnover,lev:alloc[0]+2*alloc[1]+3*alloc[2],end:w[n],name:hold?'Untouched experiment':effectiveName(k,limit)}
}

// All observations are closing prices. An execution uses at most the preceding close.
const d=historyData.rows.map(r=>r[0]),ndx=historyData.rows.map(r=>r[1]),p=historyData.rows.map(r=>r.slice(2,5)),fx=historyData.rows.map(r=>r[5])
const E=d.length-1,anniversary=n=>d.findIndex(s=>s>=String(+d[E].slice(0,4)-n)+d[E].slice(4)),B=anniversary(10),C=anniversary(5),anchor=d.indexOf('2016-12-28')
const yr=(i,j)=>(Date.parse(d[j])-Date.parse(d[i]))/86400000/365.2425,days=d.map((v,i)=>i?yr(i-1,i):0),first=d.map((v,i)=>i&&v.slice(0,7)!==d[i-1].slice(0,7))
const peByYear={2016:23.08,2017:25.84,2018:20.75,2019:26.47,2020:39.72,2021:38,2022:23.72,2023:30.25,2024:32.36,2025:32.32}
const peak=[],depth=[],dip=[],prevMonth=[],prevWeek=[],annualClose={},week=d.map(s=>Math.floor((Date.parse(s)/86400000+3)/7))
for(let i=0;i<=E;i++){
 peak[i]=Math.max(peak[i-1]||0,ndx[i])
 dip[i]=1-ndx[i]/peak[i]
 depth[i]=dip[i]===0?0:Math.max(depth[i-1]||0,dip[i])
 prevMonth[i]=first[i]?i-1:(prevMonth[i-1]??-1)
 prevWeek[i]=i&&week[i]!==week[i-1]?i-1:(prevWeek[i-1]??-1)
 annualClose[d[i].slice(0,4)]=ndx[i]
}
const avg={},vols={},ret=ndx.map((x,i)=>i?x/ndx[i-1]-1:0)
for(let n of [20,50,150,200,250])avg[n]=ndx.map((v,i)=>i+1>=n?ndx.slice(i+1-n,i+1).reduce((a,b)=>a+b,0)/n:Infinity)
for(let n of [10,21,42,63])vols[n]=ret.map((_,i)=>{
 if(i<n)return Infinity
 let m=0,s=0
 for(let j=i-n+1;j<=i;j++){m+=ret[j];s+=ret[j]**2}
 return Math.sqrt(Math.max(0,(s-m*m/n)*252/(n-1)))
})
const ladder=(x,l,h)=>x>=h?3:x>=l?2:1
function valuation(i,lag=3,estimate=false){
 const year=+d[i].slice(0,4),since=d[i].slice(5)>=(lag===3?'03-31':'06-30')
 const y=year-(since?1:2),pe=peByYear[y]
 return pe?(estimate?pe*ndx[i]/annualClose[y]:pe):Infinity
}
function rule(type,l,h,n,lag){
 const evaluate=i=>{
  if(i<0)return 1
  const above=ndx[i]>avg[n||200]?.[i],calm=4-ladder(vols[21][i],l??.15,h??.25)
  switch(type){
   case 'QQQ':return 1
   case 'QLD':return 2
   case 'TQQQ':return 3
   case 'momentum':return ladder(ndx[i]/ndx[i-n]-1,0,h)
   case 'dip':case 'daily':return ladder(dip[i],l??.1,h??.2)
   case 'deep':return ladder(dip[i],.15,.25)
   case 'protect':return 4-ladder(dip[i],l??.05,h??.10)
   case 'bounce':if(ndx[i]<=avg[20][i])return 1
   case 'hold':return ladder(depth[i],l??.1,h??.2)
   case 'trend':return above?(ndx[i]>avg[50][i]?3:2):1
   case 'two':return above?2:1
   case 'vol':return calm
   case 'combo':return above?calm:1
   case 'annual':case 'peTrend':case 'proxy':case 'proxyTrend':
     return type.includes('Trend')&&!above?1:4-ladder(valuation(i,lag||3,type.startsWith('proxy')),l??25,h??32)
   default:throw Error('Unknown rule '+type)
  }
 }
 evaluate.info={type,l,h,n,lag}
 return evaluate
}
const all=Object.keys(R),core=all.slice(0,20)
function add(k,fn,lag=1,offset=-1){
 const obj=R[k]
 obj.info=fn.info||{type:'vol',n:Number(k.split('_')[0].slice(1))}
 obj.signal=i=>{
  let j=i-lag+1
  if(j<0)return -1
  if(offset>=0)return j-((j-anchor-offset)%21+21)%21-1
  return obj.pace==='Monthly'?prevMonth[j]:obj.pace==='Weekly'?prevWeek[j]:j-1
 }
 // Cache a schedule on first use so archived rules cost no daily calculations at startup.
 let schedule
 Object.defineProperty(obj,'h',{configurable:true,enumerable:true,get(){
  return schedule??=d.map((_,i)=>fn(obj.signal(i)))
 }})
}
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
const db={get vlevel(){return R.vol.h},get dip(){return R.dip.h},defensive:prevMonth.map(i=>i>=0&&vols[21][i]>=.25&&ndx[i]<=avg[200][i]?2:1)}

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

// The reporting-only scenario never feeds the outside capital into strategy targets.
function combined(path,portfolio,experiment,lo,hi,currency){
 const outside=portfolio-experiment
 let high=portfolio,expHigh=experiment,loss=0,expLoss=0,end=portfolio,value=experiment
 for(let i=0;i<path.length;i++){
  value=experiment*path[i]*(currency==='USD'?fx[lo+i]/fx[lo]:1)
  end=outside+value
  expHigh=Math.max(expHigh,value);high=Math.max(high,end)
  loss=Math.min(loss,end/high-1);expLoss=Math.min(expLoss,value/expHigh-1)
 }
 return {end,experiment:value,cagr:(end/portfolio)**(1/yr(lo,hi))-1,loss,expCagr:(value/experiment)**(1/yr(lo,hi))-1,expLoss}
}
