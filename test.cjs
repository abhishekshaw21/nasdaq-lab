const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const engine=fs.readFileSync('engine.js','utf8')
const run=code=>vm.runInNewContext(engine+'\n'+fs.readFileSync('research.js','utf8')+'\n'+code,{historyData:require('./prices.json'),R:require('./rules.json'),assert,console})
const runSite=code=>vm.runInNewContext(engine+'\n'+code,{historyData:require('./prices.json'),R:require('./shortlist.json'),assert,console})
run(`
const sum=arr=>arr.reduce((x,y)=>x+y,0), start=[...demo.holdings],total=sum(start),baseline=()=>start.map(x=>x/total),reserve=-1,fee=10,cap=3,unit='INR',cashUnit='INR',rate=0,effectiveName=k=>R[k].name
const close=(x,y)=>assert(Math.abs(x-y)<1e-7,[x,y].join(' vs '))
assert.equal(all.length,212)
assert.equal(demo.portfolio,500000)
assert.equal(total,100000)
assert.equal(total/demo.portfolio,.2)
assert.equal(start.join(','),'70000,10000,10000,10000')
for(let k of all){
 for(let i=B;i<=E;i++){
   assert(R[k].signal(i)<i)
   assert([1,2,3].includes(+R[k].h[i]))
 }
 for(let policy of ['fixed','risk','buy','exit','none','adaptive']){
  const goal=target(k,policy,E,2)
  close(sum(goal),1);close(goal[2],0)
  let out=simulate(k,policy,C,E,false,2)
  assert(out.end>0&&out.maxdd<=0&&Number.isFinite(out.cagr))
  close(sum(out.alloc),1)
 }
}
// Boundary and missing-data cases, then an independent monthly decision replay.
for(const [weak,v,pe,expected] of [
 [false,.249,31.99,.1],[false,.249,32,.25],[false,.25,10,.25],
 [false,.15,Infinity,.1],[true,.249,42,.5],[true,.25,Infinity,1]
])close(adaptiveStep(weak,v,pe).cash,expected)
const runCash=simulate('QQQ','adaptive',B,E,true,1,true)
let exits=0,entries=0,lastCash=null
for(const record of runCash.history){
 const i=record.i
 let j=i-1
 while(d[j].slice(0,7)===d[i].slice(0,7))j--
 assert.equal(adaptive[i].m,j)
 const weak=ndx[j]<=sum(ndx.slice(j-199,j+1))/200
 const returns=ret.slice(j-20,j+1),mean=sum(returns)/21
 const storm=Math.sqrt(sum(returns.map(x=>(x-mean)**2))*252/20)>=.25
 const year=Number(d[j].slice(0,4))-(d[j].slice(5)>='03-31'?1:2)
 const expensive=peByYear[year]!=null&&peByYear[year]*ndx[j]/annualClose[year]>=32
 const cash=weak?(storm?1:.5):(storm||expensive ? .25 : .1)
 close(record.goal[3],cash)
 if(i===B||first[i]&&i<E)close(record.weights[3],cash)
 if(i>B&&!first[i])assert(!record.trade)
 if(i>B&&i<E&&cash!==lastCash){
  assert(first[i]&&record.trade)
  if(cash===1)exits++
  if(lastCash===1)entries++
 }
 lastCash=cash
}
assert(exits>0&&entries>0)
assert(!runCash.history.at(-1).trade)
console.log('Adaptive cash replay verified',exits,'full exits and',entries,'re-entries.')
const path=simulate('unchanged','none',C,E)
close(path.end,.1+sum([.7,.1,.1].map((w,i)=>w*p[E][i]/p[C][i]))*fx[E]/fx[C])
close(simulate('QQQ','none',C,E).end,(1-.3*.001)*p[E][0]/p[C][0]*fx[E]/fx[C])
close(simulate('TQQQ','none',C,E,true,2).end,simulate('QLD','none',C,E).end)
let shares=0, cash=.1, units=[.7,.1,.1], balance=1
for(let i=C;i<E;i++){
 if(i===C||first[i]){
  const changes=ret.slice(prevMonth[i]-20,prevMonth[i]+1),m=sum(changes)/changes.length
  const sig=Math.sqrt(sum(changes.map(x=>(x-m)**2))/20*252)
  const j=sig<.15?2:sig<.25?1:0
  const sold=sum(units.map((x,t)=>Math.max(0,x-(t===j?.9:0)*balance)))+Math.max(0,cash-.1*balance)
  balance-=sold*.001;cash=.1*balance;units=[0,0,0];units[j]=.9*balance
 }
 units=units.map((x,j)=>x*p[i+1][j]/p[i][j]*fx[i+1]/fx[i]);balance=sum(units)+cash
}
close(balance,simulate('vol','fixed',C,E).end)
const wide=combined(path.w,demo.portfolio,total,C,E,'INR')
close(wide.end,400000+path.end*total)
const usd=path.w.map((v,i)=>v*fx[C]/fx[C+i])
close(combined(usd,demo.portfolio,total,C,E,'USD').loss,wide.loss)
close(combined(path.w,total,total,C,E,'INR').loss,path.maxdd)
close(combined([1,2,1],demo.portfolio,total,C,C+2,'INR').loss,-1/6)
close(sum(target('vol','fixed',E))*total,100000)
console.log('Verified 212 schedules, 6 policies, uncapped and capped funds, independent 5-year replay.')
`)
const ui=fs.readFileSync('app.js','utf8')
run(ui.slice(ui.indexOf('const constituents='),ui.indexOf('function companyInfo'))+
 ui.slice(ui.indexOf('function compareSeries'),ui.indexOf('function chartDates'))+`
 const sum=xs=>xs.reduce((a,b)=>a+b,0)
 assert.equal(constituents.length,100)
 assert.equal(new Set(constituents.map(v=>v[0])).size,100)
 assert(Math.abs(wsum(constituents)-99.79)<1e-7)
 for(const [w,h] of [[850,425],[334,470]]){
 const areas=heatLayout(constituents,w,h)
 areas.forEach((box,i)=>{
 assert(Math.abs(box.w*box.h/(w*h)-constituents[i][2]/99.79)<1e-9)
 })
 }
 for(const [s,e] of [[B,E],[C,E],[B,C],[1,E],[C,C+1]])for(const c of ['USD','INR']){
 compareSeries(s,e,c).forEach((r,j)=>{
 let growth=1,peak=1,worst=0
 for(let k=s+1;k<=e;k++){
 growth*=p[k][j]/p[k-1][j]*(c==='INR'?fx[k]/fx[k-1]:1)
 peak=Math.max(peak,growth);worst=Math.min(worst,growth/peak-1)
 }
 assert(Math.abs(r.last-growth)<1e-8&&Math.abs(r.loss-worst)<1e-8)
 assert.equal(r.values[0],1)
 })
 }
 console.log('Verified company weights, heatmap area, growth and drawdown for all three ETFs in both currencies.')
`)
run(`
const sum=xs=>xs.reduce((a,b)=>a+b,0),start=[...demo.holdings],total=sum(start),baseline=()=>start.map(x=>x/total),reserve=-1,fee=10,cap=3,cashUnit='INR',rate=0,effectiveName=k=>R[k].name
let unit='INR'
const equals=(a,b)=>assert(Math.abs(a-b)<1e-5)
const policies=['fixed','none','risk','exit','buy','adaptive']
let daysChecked=0
for(let j=0;j<all.length;j++){
 unit=j%2?'USD':'INR'
 const lo=j%3===0?B:C,z=simulate(all[j],policies[j%policies.length],lo,E,true,1+j%3,true)
 assert.equal(z.history.length,E-lo+1)
 assert.equal(z.history.filter(r=>r.trade).length,z.log.length)
 for(const r of z.history){
  equals(sum(r.weights),1)
  equals(r.pre-r.cost,r.value)
  equals(r.pre*r.turn*fee/10000,r.cost)
  if(r.i>lo)equals(r.value,z.w[r.i-lo]*total/(unit==='USD'?fx[lo]:1))
  if(r.trade)r.weights.forEach((v,k)=>equals(v,r.goal[k]))
  if(r.signal!=null)assert(r.signal<r.i)
  daysChecked++
 }
}
console.log('Reconciled '+daysChecked+' daily allocation records across all strategies.')
`)

// Keep the visible shortlist separate from the full research catalogue.
runSite(ui.slice(0,ui.indexOf('function chart('))+`
const sum=xs=>xs.reduce((t,x)=>t+x,0),start=[...demo.holdings],total=sum(start),baseline=()=>start.map(x=>x/total)
const cap=3,fee=10,reserve=-1,unit='INR',cashUnit='INR',rate=0,tick=['QQQ','QLD','TQQQ','Cash']
const timelineState={},$=()=>({})
let focusKey=defaultStrategy.fund,mode=defaultStrategy.cash,comp='qldExit',sip=demo.sip,saleTax=demo.tax
const close=(x,y)=>assert(Math.abs(x-y)<1e-7,[x,y].join(' vs '))
assert.equal(selected().id,'monthly')
assert.equal(strategyOptions().map(x=>x[0]).join(','),'tqqqExit,value,qldExit,weekly,monthly')
assert.equal(sip,5000);assert.equal(saleTax,31.2)
const lots=[{qty:2,price:50},{qty:1,price:150}]
close(fifoGain(lots,100,100,true),50)
close(fifoGain(lots,200,100),0)
close(fifoGain(lots,30,30),0)
assert.equal(lots[0].qty,1)
for(const item of strategies){
 chooseStrategy(item.id)
 assert.equal(selected(),item)
 for(const lo of [B,C]){
  const z=replay(item,lo,E,true)
  if(lo===B&&d[E]==='2026-12-29')close(z.netXirr,R[item.fund].ten)
  let taxes=0,fees=0,paid=1
  for(const row of z.history){
   close(row.pre+row.deposit-row.tax-row.cost,row.value)
   close(row.tax,row.gain*saleTax/100)
   close(row.deposit,row.i>lo&&first[row.i]?sip:0)
   close(sum(row.weights),1)
   if(row.trade&&row.i<E)row.weights.forEach((value,j)=>close(value,row.goal[j]))
   taxes+=row.tax;fees+=row.cost;paid+=row.deposit/total
  }
  close(z.taxes*total,taxes);close(z.fees*total,fees);close(z.paid,paid)
  close(z.end-z.exitTax-z.exitCost,z.net)
  const finalValue=z.flows.reduce((acc,[i,v])=>acc+v*(1+z.netXirr)**((Date.parse(d[E])-Date.parse(d[i]))/86400000/365),0)
  close(finalValue,z.net)
  assert(taxes>0)
  const free=simulate(item.fund,item.cash,lo,E,false,3,false,{sip:0,tax:0})
  close(free.paid,1);close(free.end,free.w.at(-1));close(free.taxes+free.exitTax,0)
  const capped=simulate(item.fund,item.cash,lo,E,false,1,false,demo)
  close(capped.alloc[1]+capped.alloc[2],0)
 }
}
const untaxed=simulate('s71','fixed',C,E,false,3,false,{sip:5000,tax:0})
assert.equal(untaxed.exitTax,0)
console.log('Verified five strategies, SIP dates, FIFO, after-sale XIRR, fixed cash, fund caps and daily tax accounting.')
`)

run(`
const sum=xs=>xs.reduce((a,b)=>a+b,0),start=[...demo.holdings],total=sum(start),baseline=()=>start.map(x=>x/total)
const cap=3,fee=10,rate=0,cashUnit='INR',effectiveName=k=>R[k].name
let unit='INR',reserve=100
const flat=simulate('QQQ','fixed',C,E,false,cap,false,demo)
assert(Math.abs(flat.end-flat.paid+flat.fees)<1e-8)
assert(Math.abs(flat.maxdd+flat.fees)<1e-8)
assert.equal(flat.taxes+flat.exitTax,0)
reserve=-1
for(const [k,m] of [['TQQQ','exit'],['s71','fixed'],['s62','exit'],['QLD','exit'],['bounce','exit']]){
 unit='INR'
 const inr=simulate(k,m,B,E,true,3,true,demo)
 unit='USD'
 const usd=simulate(k,m,B,E,true,3,true,demo)
 for(const key of ['end','net','exitCost','exitTax'])assert(Math.abs(inr[key]-usd[key]*fx[E]/fx[B])<1e-7)
 const wide=combined(usd.balances,demo.portfolio,total,B,E,'USD',demo.sip)
 assert(Math.abs(wide.expLoss-inr.maxdd)<1e-8)
 for(const r of usd.history)assert(Math.abs(r.pre+r.deposit-r.cost-r.tax-r.value)<1e-6)
}
console.log('Checked INR/US dollar conversions, no-gain sales and contribution-adjusted drawdowns.')
`)

runSite(`
const cap=3,reserve=10
assert.equal(Object.keys(R).length,5)
assert.equal(Object.keys(depositRules).length,0)
assert.deepEqual(Object.keys(cashRules).join(','),'fixed,exit')
for(let i=B;i<=E;i++){
 const m=prevMonth[i]
 const exit=ndx[m]<=avg[200][m]&&vols[21][m]>=.25
 for(const [key,low,high] of [['bounce',.10,.20],['s62',.15,.25],['QLD'],['TQQQ']]){
  const signal=key==='s62'?prevWeek[i]:m
  const fund=key==='TQQQ'?2:key==='QLD'?1:ndx[signal]<=avg[20][signal]?0:depth[signal]>=high?2:depth[signal]>=low?1:0
  const weights=target(key,R[key].policy,i)
  assert.equal(weights[3],exit?1:0)
  assert.equal(weights[fund],1-weights[3])
  if(low)assert.equal(R[key].signal(i),signal)
 }
 const year=Number(d[m].slice(0,4))-(d[m].slice(5)>='03-31'?1:2)
 const pe=peByYear[year]??Infinity
 const value=target('s71',R.s71.policy,i)
 assert.equal(R.s71.signal(i),m)
 assert.equal(value[3],.10)
 assert.equal(value[pe<27?2:pe<34?1:0],.9)
}
console.log('Checked the five shipped ETF schedules, P/E delay, exits and reserve on every date.')
`)
