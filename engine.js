// Public example balances in INR. Personal edits remain in browser storage.
const demo=Object.freeze({portfolio:500000,sip:5000,tax:31.2,holdings:Object.freeze([70000,10000,10000,10000])})
function reserveShare(){return reserve===-1?start[3]/total:reserve/100}
function target(k,policy,i,limit=cap){
 if(k==='unchanged')return baseline()
 if(mixes[k])return mixWeights(k,limit)
 const cash=policy==='adaptive'?adaptive[i].cash:policy==='fixed'?reserveShare():policy==='risk'?(3-db.vlevel[i])*.25:policy==='exit'?db.defensive[i]-1:policy==='buy'?(3-db.dip[i])*.1:0
 let w=[0,0,0,cash];w[Math.min(limit,+R[k].h[i])-1]=1-cash;return w
}
// Weights apply to the opening investment and each new deposit, never to existing holdings.
const mixes={growth:[.7,.1,.1,.1],cash70:[.1,.1,.1,.7]}
function mixWeights(k,limit){
 const split=mixes[k].slice()
 for(let j=limit;j<3;j++){split[limit-1]+=split[j];split[j]=0}
 return split
}
// All deposits have the same sign. Solve future value at the end date using actual days / 365.
function xirr(flows,endIndex,value){
 const times=flows.map(([i,amount])=>[(Date.parse(d[endIndex])-Date.parse(d[i]))/31536000000,amount])
 const fv=logRate=>times.reduce((s,[t,amt])=>s+amt*Math.exp(logRate*t),0)
 if(!(value>fv(-700))||!times.some(([t])=>t>0))return null
 let left=-700,right=1
 while(right<700&&fv(right)<value)right*=2
 for(let r=0;r<64;r++){
  const mid=(left+right)/2
  if(fv(mid)>value)right=mid
  else left=mid
 }
 return Math.expm1((left+right)/2)
}
// Each lot records fractional adjusted units and their INR entry price.
// Gains and losses within one ETF sale are netted. Separate sales receive no loss credit.
function fifoGain(lots,proceeds,price,consume=false){
 let remain=proceeds/price,gain=0
 for(const lot of lots){
  if(remain<=0)break
  const qty=Math.min(remain,lot.qty)
  gain+=qty*(price-lot.price)
  remain-=qty
  if(consume)lot.qty-=qty
 }
 if(consume)while(lots.length&&lots[0].qty<=1e-18)lots.shift()
 return Math.max(0,gain)
}
function simulate(k,policy=mode,lo=a,hi=b,full=true,limit=cap,trace=false,settings={}){
 const monthly=(settings.sip||0)/total,taxRate=(settings.tax||0)/100
 const hold=k==='unchanged'||!!mixes[k],h=hold?null:R[k].h,initial=hold?target(k,policy,lo,limit):baseline()
 const history=[],log=[],flows=[[lo,1]],lots=[[],[],[]],w=[],dd=[],balances=[],alloc=[0,0,0,0]
 const conversion=i=>unit==='USD'?fx[lo]/fx[i]:1
 const quote=(i,j)=>p[i][j]*fx[i]
 let units=initial.slice(),events=0,changes=0,fees=0,taxes=0,paid=1,turnover=0,twr=1,old=1
 let max=1,low=0,peak=0,top=0,s=0,sq=0
 function updateLots(i,before,after){
  for(let j=0;j<3;j++){
   const price=quote(i,j),change=after[j]-before[j]
   if(change>0)lots[j].push({qty:change/price,price})
   if(change<0)fifoGain(lots[j],-change,price,true)
   if(after[j]===0)lots[j]=[]
  }
 }
 function taxable(i,goal,net){
  let gains=0
  for(let j=0;j<3;j++){
   const sales=units[j]-goal[j]*net
   if(sales>0)gains+=fifoGain(lots[j],sales,quote(i,j))
  }
  return gains
 }
 updateLots(lo,[0,0,0],units)
 for(let i=lo;i<=hi;i++){
  if(i>lo){
   const prev=sum(units),fxr=fx[i]/fx[i-1]
   for(let j=0;j<4;j++){
    alloc[j]+=units[j]/prev
    units[j]*=j===3?((1+rate/100)**days[i])*(cashUnit==='USD'?fxr:1):p[i][j]/p[i-1][j]*fxr
   }
  }
  const before=units,pre=sum(before),mult=conversion(i),deposit=i>lo&&first[i]?monthly:0
  const switched=!hold&&i>lo&&Math.min(limit,+h[i])!==Math.min(limit,+h[i-1])
  const rebalance=!hold&&(i===lo||i<hi&&(first[i]||switched))
  const goal=hold?initial:target(k,policy,i,limit)
  let moved=0,cost=0,tax=0,gain=0
  if(deposit){flows.push([i,deposit*mult]);paid+=deposit*mult}
  if(rebalance){
   const gross=pre+deposit
   // Use fresh money before selling. Charge the switch fee only on existing capital moved.
   moved=sum(before.map((v,j)=>Math.max(0,v-goal[j]*gross)))
   if(moved<1e-12)moved=0
   cost=moved*fee/10000
   const available=gross-cost
   // Selling to pay tax can realize further gains. Solve for the investable balance.
   if(taxRate&&taxable(i,goal,available)>1e-14){
    let left=0,right=available
    for(let step=0;step<48;step++){
     const mid=(left+right)/2
     if(mid+taxRate*taxable(i,goal,mid)>available)right=mid
     else left=mid
    }
    tax=available-(left+right)/2
   }
   gain=taxable(i,goal,available-tax)
   if(moved||deposit)units=goal.map(v=>v*(available-tax))
   if(i>lo&&moved)events++
   if(switched&&before[3]<pre-1e-10&&goal[3]<1)changes++
  }else if(deposit){
   units=before.map((v,j)=>v+deposit*goal[j])
  }
  const trade=!!(moved||deposit)
  if(trade){
   updateLots(i,before,units)
   taxes+=tax*mult;fees+=cost*mult;turnover+=moved/pre
   if(full)log.push([i,goal,moved/pre,cost*mult,sum(units)*mult])
  }
  const last=sum(units)*mult
  if(trace){
   const factor=mult*total/(unit==='USD'?fx[lo]:1)
   const review=i===lo||!!deposit||(!hold&&(first[i]||R[k].pace!=='Hold'&&R[k].signal(i)!==R[k].signal(i-1)))
   const signal=hold||R[k].pace==='Hold'?null:R[k].signal(i)
   const kind=i===lo?'Entry':moved?(switched?'Switch':'Rebalance'):deposit?'SIP':i===hi?'Final close':review?'No change':'Held'
   history.push({i,signal,review,kind,trade,prev:before.map(x=>x*factor),pre:pre*factor,after:units.map(x=>x*factor),
    weights:units.map(x=>x/sum(units)),value:sum(units)*factor,cost:cost*factor,tax:tax*factor,gain:gain*factor,
    deposit:deposit*factor,goal,turn:moved/pre})
  }
  // Contributions arrive at the close. Exclude them from investment returns and drawdowns.
  const growth=(last-deposit*mult)/old
  twr*=growth;old=last
  if(i>lo){s+=growth-1;sq+=(growth-1)**2}
  w.push(twr);balances.push(last)
  if(twr>max){max=twr;top=i-lo}
  dd.push(twr/max-1)
  if(dd.at(-1)<dd[low]){low=i-lo;peak=top}
 }
 const n=hi-lo,end=balances[n],rec=w.findIndex((v,i)=>i>low&&v>=w[peak]),maxdd=dd[low]
 const exitTax=taxRate*taxable(hi,[0,0,0,1],0)*conversion(hi)
 const exitCost=sum(units.slice(0,3))*fee/10000*conversion(hi),net=end-exitTax-exitCost
 const mean=alloc.map(x=>x/n)
 const cagr=twr**(1/yr(lo,hi))-1
 return {k,policy,cagr,calmar:dd[low]<-1e-10?cagr/-dd[low]:null,history,w,balances,dd,peak,low,rec,maxdd,alloc:mean,log,events,changes,fees,turnover,end,
  flows,paid,taxes,exitTax,exitCost,net,xirr:xirr(flows,hi,end),netXirr:xirr(flows,hi,net),
  weights:units.map(x=>x/sum(units)),vol:Math.sqrt(Math.max(0,(sq-s*s/n)/(n-1)*252)),
  lev:mean[0]+2*mean[1]+3*mean[2],name:hold?'Untouched experiment':effectiveName(k,limit)}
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
function combined(path,portfolio,experiment,lo,hi,currency,monthly=0){
 const outside=portfolio-experiment
 let high=1,expHigh=1,loss=0,expLoss=0,prev=experiment,account=1,experimentIndex=1
 for(let i=0;i<path.length;i++){
  const value=experiment*path[i]*(currency==='USD'?fx[lo+i]/fx[lo]:1)
  const inflow=i&&first[lo+i]?monthly:0
  experimentIndex*=(value-inflow)/prev
  account*=(outside+value-inflow)/(outside+prev)
  expHigh=Math.max(expHigh,experimentIndex);high=Math.max(high,account)
  loss=Math.min(loss,account/high-1);expLoss=Math.min(expLoss,experimentIndex/expHigh-1)
  prev=value
 }
 return {end:outside+prev,experiment:prev,cagr:account**(1/yr(lo,hi))-1,loss,expCagr:experimentIndex**(1/yr(lo,hi))-1,expLoss}
}
