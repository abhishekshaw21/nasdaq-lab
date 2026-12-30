// Research only. Run "node screen.cjs > results.csv" from the project directory.
const fs=require('node:fs'),vm=require('node:vm')
const engine=fs.readFileSync('engine.js','utf8')+'\n'+fs.readFileSync('research.js','utf8')
const screen=vm.compileFunction(engine+`
const sum=xs=>xs.reduce((t,x)=>t+x,0), start=[...demo.holdings],total=sum(start),baseline=()=>start.map(x=>x/total)
const cap=3,reserve=-1,fee=10,unit='INR',cashUnit='INR',rate=0,effectiveName=k=>R[k].name
const policies=['fixed','none','risk','exit','buy','adaptive']
const candidates=[...Object.keys(mixes).map(k=>[k,'drift']),...all.flatMap(k=>policies.map(policy=>[k,policy]))]
function monthsAgo(n){
 const day=new Date(d[E]+'T00:00:00Z'),month=day.getUTCMonth()-n
 const offset=Math.min(day.getUTCDate(),new Date(Date.UTC(day.getUTCFullYear(),month+1,0)).getUTCDate())
 const iso=new Date(Date.UTC(day.getUTCFullYear(),month,offset)).toISOString().slice(0,10)
 return d.findIndex(x=>x>=iso)
}
const windows=[[B,E],...Array.from({length:61},(_,i)=>[monthsAgo(120-i),monthsAgo(60-i)])]
const scores=[]
const fmt=x=>(100*x).toFixed(6)
const headings=['rule','policy','base','lower5','median5','return10','worst10','turnover10','switches10','fees10','tax10','cash10','net10',...windows.slice(1).flatMap(([i,j])=>[d[i]+' XIRR',d[j]+' drawdown'])]
console.log(headings.join(','))
for(const [k,policy] of candidates){
 const [ten,...five]=windows.map(([i,j])=>simulate(k,policy,i,j,false,cap,false,demo))
 const sorted=five.map(z=>z.netXirr).sort((x,y)=>x-y)
 scores.push({k,policy,floor:sorted[0],median:sorted[30],worst:Math.min(ten.maxdd,...five.map(r=>r.maxdd)),ten:ten.netXirr})
 const row=[k,policy,core.includes(k)?1:0,fmt(sorted[0]),fmt(sorted[30]),fmt(ten.netXirr),fmt(ten.maxdd),
 ten.turnover.toFixed(4),ten.changes,(ten.fees*total).toFixed(2),(ten.taxes*total).toFixed(2),fmt(ten.alloc[3]),(ten.net*total).toFixed(2),
 ...five.flatMap(z=>[fmt(z.netXirr),fmt(z.maxdd)])]
 if(!row.every(x=>typeof x==='string'||Number.isFinite(x))||row.includes('NaN'))throw Error(k+' / '+policy)
 console.log(row.join(','))
}
// Compare both objectives to a basis point to avoid floating-point ties.
// Sort best floor first, then smallest loss, then highest median.
const bp=x=>Math.round(x*1e4)
scores.sort((x,y)=>bp(y.floor)-bp(x.floor)||bp(y.worst)-bp(x.worst)||y.median-x.median)
const winners=[]
let shallowest=-Infinity
for(const entry of scores){
 if(bp(entry.worst)<=shallowest)continue
 winners.push(entry)
 shallowest=bp(entry.worst)
 if(winners.length===5)break
}
if(winners.length!==5)throw Error('Fewer than five distinct risk / return choices')
console.error(JSON.stringify(winners,null,2))
`,['historyData','R'])
screen(require('./prices.json'),require('./rules.json'))
