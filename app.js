function opts(options,val){return options.map(([id,label])=>'<option value="'+id+'" '+(id==val?'selected':'')+'>'+label+'</option>').join('')}
function select(label,options,val,action){return '<label>'+label+'<select aria-label="'+label+'" onchange="'+action+';render()">'+opts(options,val)+'</select></label>'}
function table(head,body){return '<div class="scroll"><table><thead><tr>'+head.map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>'}
const cell=v=>'<td>'+v+'</td>',tr=v=>'<tr>'+v.map(cell).join('')+'</tr>',legend=(i,v)=>'<span><i class="dot" style="background:'+colors[i]+'"></i>'+v+'</span>';
// The research engine retains every tested rule. Only complete strategies appear in the UI.
const strategies=[
 {id:'steady',name:'Steady QQQ',fund:'QQQ',cash:'fixed',label:'One ETF',
  summary:'Keep a fixed share in cash and invest the rest in QQQ.',
  risk:'QQQ still falls when the Nasdaq-100 falls.'},
 {id:'switch',name:'Adjust leverage',fund:'vol',cash:'fixed',label:'Switch ETFs',
  summary:'Keep cash fixed. Switch between QQQ, QLD and TQQQ as market swings change.',
  risk:'A sudden drop can hit while the strategy still holds TQQQ.'},
 {id:'adaptive',name:'Adaptive cash',fund:'vol',cash:'adaptive',label:'Switch ETFs and cash',
  summary:'Use the same ETF switches and raise cash when valuations are high or markets weaken.',
  risk:'A temporary exit can miss the start of a rebound.'}
]
const defaultStrategy=strategies.find(s=>s.id==='switch')
const selected=()=>strategies.find(s=>s.fund===focusKey&&s.cash===mode)
const strategyOptions=()=>strategies.map(s=>[s.id,s.name])
function chooseStrategy(id){
 const s=strategies.find(item=>item.id===id)
 if(!s)return
 focusKey=s.fund
 mode=s.cash
 timelineState.date=null
 if(comp===id)comp='unchanged'
 $('migration').hidden=true
}
function effectiveName(k,limit){
 const n=tick.indexOf(k)+1
 return n>limit?k+' → '+tick[limit-1]+' (capped)':R[k].name
}
function replay(s,lo,hi,trace=false){
 const result=simulate(s.fund,s.cash,lo,hi,trace,cap,trace)
 result.name=s.name
 result.id=s.id
 return result
}
function fundExplanation(s){
 if(s.fund==='QQQ')return 'At each monthly review, invest the non-cash share in QQQ (1×).'
 return 'Use the size of Nasdaq-100 price swings over the past 21 trading days. Below 15% annualized volatility, use TQQQ (3×). From 15% to under 25%, use QLD (2×). At 25% or more, use QQQ (1×).'+(cap<3?' Your '+cap+'× fund limit replaces higher multiples.':'')
}
function reserveLabel(){
 const cash=reserveShare()
 return pct(cash,Number.isInteger(cash*100)?0:1)
}
function cashExplanation(s){
 if(s.cash==='fixed')return 'Reset cash to '+reserveLabel()+' of the experiment each month.'
 return 'Start with 10% cash. Above the 200-day average, raise it to 25% if estimated P/E reaches 32 or volatility reaches 25%. At or below the average, hold 50% cash, rising to 100% if volatility is also at least 25%. Reinvest when either exit condition clears at month-end.'
}
function strategyCard(s){
 const weights=target(s.fund,s.cash,E),active=s===selected()
 const labels=weights.map((w,i)=>w?tick[i]+' '+pct(w,Number.isInteger(w*100)?0:1):'').filter(Boolean)
 return `<article class="panel strategyCard ${active?'selected':''}">
 <div class="row"><small>${s.label}</small>${active?'<span class="pill">Selected</span>':''}</div>
 <h2>${s.name}</h2><p>${s.summary}</p>
 <div class="modelTarget"><small>Target · ${fmt(E)}</small>
 <div class="bar" aria-hidden="true">${weights.map((w,i)=>w?`<i style="width:${w*100}%;background:${timelineInk[i]}"></i>`:'').join('')}</div>
 <b>${labels.join(' · ')}</b></div>
 <details><summary>How it works</summary><p>${fundExplanation(s)}</p><p>${cashExplanation(s)}</p>
 ${s.cash==='adaptive'?'<p>Estimated P/E uses a delayed annual reading and holds earnings constant. When it is missing, only trend and volatility affect cash.</p>':''}
 <p><b>Risk</b> · ${s.risk}</p></details>
 <button class="${active?'apply':''}" data-strategy="${s.id}" onclick="chooseStrategy(this.dataset.strategy);go(0)">${active?'View allocation':'Use '+s.name} →</button>
 </article>`
}
function strategyPage(){
 const month=prevMonth[E]
 const reason=cap===1?'Your 1× limit restricts both strategies to QQQ.':vols[21][month]>=.25?'At the '+fmt(month)+' review, volatility was '+pct(vols[21][month])+', meeting the 25% threshold for using QQQ.':''
 const same=reason&&reserveShare()<1
 return `<div class="row title"><div><h1>Three ways to invest</h1>
 <p class="muted">Choose what changes each month. The model checks the month-end close and trades at the next close.</p></div>
 <button onclick="edit()">Edit portfolio</button></div>
 <div class="strategyCards">${strategies.map(strategyCard).join('')}</div>
 ${same?`<p class="muted"><b>Why do the first two match?</b> ${reason} Steady QQQ always uses QQQ. Adjust leverage can switch at future reviews if the fund limit allows it.</p>`:''}
 ${comparisonTable()}
 <div class="row historyBanner"><div><b>${selected().name}</b><div class="muted">See how the monthly decisions affected your experiment over time.</div></div><button class="apply" onclick="go(1)">Explore backtest →</button></div>`
}
function comparisonTable(){
 const fixed=reserveLabel()
 const body=strategies.map(s=>{
  const five=replay(s,C,E),ten=replay(s,B,E)
  return '<tr class="'+(s===selected()?'active':'')+'">'+[s.name,pct(five.cagr),pct(five.maxdd),pct(ten.cagr),pct(ten.maxdd)].map(cell).join('')+'</tr>'
 }).join('')
 return `<section class="panel comparison"><h2>How did they perform?</h2>
 <p class="muted">${unit} returns through ${fmt(E)} · ${cap}× fund limit · ${fixed} fixed reserve for the first two strategies. Adaptive cash sets its own reserve.</p>
 ${table(['Strategy','5y annual return','5y worst fall','10y annual return','10y worst fall'],body)}
 <p class="muted">Annual return shows compound growth per year. Worst fall measures the largest decline from a previous high. The two periods overlap. Historical results do not predict future returns.</p></section>`
}
function chart(z,m){
 let cv=$('chart'),ctx=cv.getContext('2d'),W=cv.clientWidth,H=cv.clientHeight,L=48,F=W-13,T=16,Y=H-28,scale=window.devicePixelRatio||1;cv.width=W*scale;cv.height=H*scale;ctx.scale(scale,scale)
 let vals=[m,z].map(q=>draw?q.dd:q.w.map(Math.log)),mn=Math.min(...vals.flat()),mx=Math.max(mn+.00001,...vals.flat()),xx=i=>L+i/(b-a)*(F-L),yy=v=>Y-(v-mn)/(mx-mn)*(Y-T);
 function paint(index){
 ctx.clearRect(0,0,W,H);ctx.font='11px -apple-system, sans-serif';ctx.textAlign='right';ctx.fillStyle='#577079'
 for(let i=0;i<=5;i++){let v=mn+(mx-mn)*i/5,y=yy(v);ctx.fillText(draw?pct(v,0):Math.exp(v).toFixed(mx<1?2:1)+'×',L-7,y+4);ctx.strokeStyle='#e1e8e7';ctx.beginPath();ctx.moveTo(L,y);ctx.lineTo(F,y);ctx.stroke()}
 let n=Math.min(10,Math.floor((F-L)/70));for(let j=0;j<=n;j++){let i=Math.round((b-a)*j/n);ctx.textAlign=j===0?'left':j===n?'right':'center';ctx.fillText(d[a+i].slice(0,7),xx(i),Y+21)}
 vals.forEach((arr,j)=>{ctx.beginPath();ctx.strokeStyle=colors[1-j];ctx.lineWidth=j?2:1.55;arr.forEach((v,i)=>ctx.lineTo(xx(i),yy(v)));ctx.stroke()})
 ctx.lineWidth=1
 if(index!=null){let x=xx(index);ctx.strokeStyle='#56757d99';ctx.beginPath();ctx.moveTo(x,T);ctx.lineTo(x,Y);ctx.stroke();let t=$('tip');t.hidden=false;t.innerHTML=fmt(a+index)+'<br>'+[z,m].map(q=>q.name+' &nbsp; '+(draw?pct(q.dd[index]):money(q.w[index]))).join('<br>');t.style.left=Math.max(0,Math.min(W-t.offsetWidth,x+(x>W/2?-t.offsetWidth-8:9)))+'px'}
 }
 paint();cv.onpointermove=e=>paint(Math.max(0,Math.min(b-a,Math.round((e.clientX-cv.getBoundingClientRect().left-L)/(F-L)*(b-a)))));cv.onpointerleave=()=>{$('tip').hidden=true;paint()}
}
function breakdown(z,m){
 let stops=[a];for(let i=a+1;i<=b;i++)if(i===b||d[i].slice(0,4)!==d[i+1].slice(0,4))stops.push(i)
 let years=stops.slice(1).map((i,j)=>d[i].slice(0,4)+(j===0||i===b?'*':''))
 return '<div class="panel"><h2>Returns by calendar year</h2><p class="muted">Asterisks mark the period boundaries. A partial year can be just a few sessions.</p>'+table(['Strategy',...years],rows.map(q=>'<tr class="'+(q.id===z.id?'active':'')+'"><td>'+q.name+'</td>'+stops.slice(1).map((s,i)=>{let r=q.w[s-a]/q.w[stops[i]-a]-1;return '<td style="background:rgba('+(r<0?'209,86,46':'22,164,131')+','+Math.min(.34,.03+Math.abs(r)*.34)+')">'+pct(r,1)+'</td>'}).join('')+'</tr>').join(''))+'</div>'
}
function method(){
 return `<div class="panel"><h2>What the model tests</h2>
<p>Compare the <a href="#strategies">three strategies</a> using the same starting balances and costs. Steady QQQ keeps one ETF. Adjust leverage switches ETFs using volatility. Both restore your fixed cash reserve each month. Adaptive cash uses the same ETF signal and varies its reserve from 10% to 100%.</p>
<p>The example puts ₹1 lakh of a ₹5 lakh portfolio into the experiment and holds ₹4 lakh constant outside it. The initial ₹10,000 cash sets a 10% reserve unless you change it in Edit portfolio. The default strategy can put the other 90% in a 3× fund, giving roughly 2.7× daily exposure. Lowering the fund limit restricts the ETFs used by the strategies. Large losses remain possible. The untouched benchmark keeps your original holdings.</p>
<p>The five- and ten-year windows end at the latest available close. Each starts on the first session on or after the anniversary. Their overlap means they are not independent evidence. The results are historical and do not forecast future returns.</p></div>
<div class="panel"><h2>How trades and cash work</h2><ul>
<li>Each balance is a hypothetical starting value in rupees. The untouched experiment holds those positions with no trades and lets their weights drift. Other rules start at the first close using the signal available by then. Entry costs apply only to changed positions. At the last close, the simulation values holdings without an exit trade. The separate snapshot applies the scheduled weights to your entered balances before costs.</li>
<li>Signals use Nasdaq-100 (NDX) closing prices and simple moving averages. The running high begins in March 2010. Volatility is the sample standard deviation of daily simple returns times √252, over 21 sessions. A monthly signal uses the last trading close of each month and trades at the next session’s close. Market moves on the execution day belong to the old holdings.</li>
<li>Cash targets reset on the first trading close each month. Between reviews the percentage can drift. A fixed reserve sets a percentage of the experiment, so its value in rupees changes. The cash rate is a constant annual effective assumption, compounded by calendar days. An INR reserve stays in rupees. A USD reserve earns the selected rate in dollars and also fluctuates with USD/INR.</li>
<li>The default 0.10% cost is charged on the amount reallocated, computed as half the absolute changes across all four weights times portfolio value. A complete switch costs 0.10% at the default rate. Costs reduce investable value proportionally. Turnover sums those moved fractions. Rebalances count trades after entry, including reserve resets. The cost total sums direct costs without compounding. Taxes, withholding, remittance expenses, separate FX spreads and extra market impact are excluded. Fractional holdings are assumed.</li>
<li>Portfolio returns include daily ETF adjusted closes and currency changes. USD display divides the initial rupee investment by the starting exchange rate and converts daily values at that day's rate. CAGR annualizes by elapsed days divided by 365.2425. Maximum drawdown uses daily closes relative to the preceding peak, including original capital. Average exposure weights each ETF by its daily multiple, cash by zero. Portfolio volatility uses annualized daily sample standard deviation.</li>
</ul></div>
<div class="panel"><h2>Data sources</h2><p>The study uses adjusted prices from Yahoo Finance for <a href="https://finance.yahoo.com/quote/QQQ/history/">QQQ</a>, <a href="https://finance.yahoo.com/quote/QLD/history/">QLD</a> and <a href="https://finance.yahoo.com/quote/TQQQ/history/">TQQQ</a>, plus <a href="https://finance.yahoo.com/quote/%5ENDX/history/">NDX closes</a> and <a href="https://finance.yahoo.com/quote/INR%3DX/history/">USD/INR</a>. Missing FX observations use the last available matched rate, up to five calendar days. Adjusted prices incorporate distributions and fund expenses. <a href="https://www.proshares.com/our-etfs/leveraged-and-inverse/qld">QLD</a> and <a href="https://www.proshares.com/our-etfs/leveraged-and-inverse/tqqq">TQQQ</a> target daily multiples. Longer-term results depend on the return path.</p>
<p>Adaptive cash uses December P/E readings from <a href="https://siblisresearch.com/data/nasdaq-100-pe-ratio/">Siblis Research</a> for 2016–25, available to the model from 31 March of the following year. The estimate holds earnings constant and updates the price. Missing readings skip the valuation trigger. Historical publication dates and revisions cannot be verified.</p>
<p>The browser computes fund signals from the saved market history. The browser recalculates portfolio values locally from those signals and prices. A local server can refresh the daily history. There is no AI inference or trading link.</p></div>`
}
const periods=[['Last 5 years',C,E],['Last 10 years',B,E],['Earlier 5 years',B,C],['2022 · Bear market',d.indexOf('2021-12-31'),d.indexOf('2022-12-30')],['2023 · Rebound',d.indexOf('2022-12-30'),d.indexOf('2023-12-29')],['2020 · Covid shock',d.indexOf('2019-12-31'),d.indexOf('2020-12-31')]];
let page=0,period=0,unit='INR',fee=10,focusKey=defaultStrategy.fund,comp='unchanged',draw=false,rows=[],a=C,b=E,mode=defaultStrategy.cash,reserve=-1,rate=0,cashUnit='INR',start=[...demo.holdings],total=start.reduce((x,y)=>x+y,0),whole=demo.portfolio,chosen,other
const sum=xs=>xs.reduce((t,x)=>t+x,0),pct=(v,n=2)=>v==null||!Number.isFinite(v)?'—':(100*v).toFixed(n)+'%', rupees=x=>'₹'+x.toLocaleString('en-IN',{maximumFractionDigits:2}), fmt=i=>new Date(d[i]+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const money=x=>unit==='USD'?'$'+(x*total/fx[a]).toLocaleString('en-US',{maximumFractionDigits:0}):x*total>=1e7?'₹'+(x*total/1e7).toFixed(2)+' cr':x*total>=1e5?'₹'+(x*total/1e5).toFixed(2)+' lakh':rupees(x*total);
const baseline=()=>start.map(x=>x/total)
const $=k=>document.getElementById(k),colors=['#007b6a','#476abb','#b56421','#9253a5'],fundColors=['#67dcb8','#8eadff','#ffb178','#aebfc4'],tick=['QQQ','QLD','TQQQ','Cash']
let cap=3
const storeKey='nasdaqLab.demo.v2',legacyKey='nasdaqLab.demo.v1'
function persist(){
 try{localStorage.setItem(storeKey,JSON.stringify({start,whole,cap,fee,focusKey,mode,reserve,rate,cashUnit,unit,period}))}
 catch(e){$('saveNote').textContent='Browser storage blocked. Settings will last for this tab only.'}
}
function restore(){
 try{
 const saved=localStorage.getItem(storeKey)??localStorage.getItem(legacyKey)
 const v=JSON.parse(saved)
 if(!v||!Array.isArray(v.start)||v.start.length!==4||!v.start.every(n=>Number.isFinite(n)&&n>=0&&n<=1e12)||!sum(v.start))return
 if(![1,2,3].includes(v.cap)||!all.includes(v.focusKey)||!['fixed','adaptive','none','risk','exit','buy'].includes(v.mode)||![v.unit,v.cashUnit].every(x=>['INR','USD'].includes(x)))return
 if(![v.fee,v.rate,v.reserve,v.period].every(Number.isFinite)||v.fee<0||v.fee>500||v.rate<0||v.rate>30||v.reserve< -1||v.reserve>100||!periods[v.period])return
 ;({start,cap,fee,focusKey,mode,reserve,rate,cashUnit,unit,period}=v);total=roundMoney(sum(start))
 if(mode==='none'&&['vol','QQQ'].includes(focusKey)){mode='fixed';reserve=0}
 if(!selected()){
  chooseStrategy('steady')
  $('migration').hidden=false
 }
 whole=Number.isFinite(v.whole)&&v.whole>=total?v.whole:Math.max(total,demo.portfolio)
 }catch(e){}
}
function resetAll(){
 start=[...demo.holdings];total=sum(start);whole=demo.portfolio;chooseStrategy(defaultStrategy.id);reserve=-1;rate=0;fee=10;period=0;comp='unchanged';unit='INR';cashUnit='INR';draw=false;page=0;cap=3;go(0)
}
const roundMoney=x=>Math.round(x*100)/100
function edit(){
 $('balances').innerHTML=start.map((v,i)=>'<label>'+tick[i]+' · ₹<input required min="0" max="1000000000000" type="number" step="0.01" value="'+v+'"></label>').join('')
 $('whole').value=whole;preview();$('cu').value=cashUnit;$('unit').value=unit;$('fee').value=+(fee/100).toFixed(3);$('rate').value=rate
 $('fundLimit').value=cap
 $('fixedReserve').innerHTML=opts([[-1,'Match starting cash'],...[0,5,10,15,20,25,30,40,50,75,100].map(i=>[i,i+'%'])],reserve)
 $('settings').showModal()
}
const entry=()=>[...document.querySelectorAll('#balances input')].map(x=>x.valueAsNumber)
function preview(){
 const budget=$('whole').valueAsNumber, part=roundMoney(sum(entry()))
 const valid=budget>0&&part>0&&part<=budget
 $('total').textContent=Number.isFinite(part)?rupees(part)+(valid?' · '+pct(part/budget,1):''):'—'
 $('remainder').textContent=valid?rupees(budget-part):'—'
 $('error').textContent=valid?'':part>budget?'The experiment cannot exceed the total portfolio.':'Enter a positive total and experiment amount.'
 return valid
}
$('whole').oninput=$('balances').oninput=preview
$('form').onsubmit=e=>{
 e.preventDefault();if(!preview())return
 let amount=roundMoney(sum(entry()));whole=$('whole').valueAsNumber
 cap=+$('fundLimit').value;reserve=+$('fixedReserve').value;start=entry();total=amount;cashUnit=$('cu').value;unit=$('unit').value;fee=100*+$('fee').value;rate=+$('rate').value;$('settings').close();render()
}
const offline=location.protocol==='file:'
const hosted=!offline && !['127.0.0.1','localhost'].includes(location.hostname)
function stamp(){
 let ny=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
 let hr=+new Intl.DateTimeFormat('en-GB',{hour:'2-digit',hourCycle:'h23',timeZone:'America/New_York'}).format(new Date())
 let expected=new Date(ny+'T00:00:00Z');if(hr<18)expected.setUTCDate(expected.getUTCDate()-1)
 while([0,6].includes(expected.getUTCDay()))expected.setUTCDate(expected.getUTCDate()-1)
 let old=expected.toISOString().slice(0,10)>d[E]
 $('dataLabel').textContent=(hosted?'Snapshot · ':offline?'Offline · US close · ':'US close · ')+fmt(E)
 if(offline || hosted)$('refresh').hidden=true
 if(d[E]>='2027-04-01')$('status').textContent='P/E data end in 2025. Adaptive cash skips the valuation check when an annual reading is missing.'
 if(old)$('status').textContent='Data may be stale. Latest stored session is '+fmt(E)+'. US holidays can also create a gap. '+(hosted?'This snapshot updates when the site is republished.':offline?'Use the local server to update prices.':'Refresh before relying on the figures.')
}
async function refresh(){
 if(offline || hosted)return
 const btn=$('refresh');btn.disabled=true;btn.textContent='Updating…';$('status').textContent='Checking five market series. Your portfolio stays in the browser.'
 try{
 const res=await fetch('/refresh',{method:'POST',headers:{'X-Market-Update':'1'}})
 if(!res.ok)throw Error()
 const next=await res.json()
 if(!next.rows?.length)throw Error()
 sessionStorage.setItem('marketUpdate','yes');location.reload()
 }catch(e){$('status').textContent='Refresh failed. Showing the last complete snapshot from '+fmt(E)+'. Check your connection or restart the local server.';btn.disabled=false;btn.textContent='↻ Refresh closes'}
}
const price=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
function config(){
 const s=selected()
 const assumptions=[s.fund==='vol'?cap+'× fund limit':'QQQ only',s.cash==='fixed'?reserveLabel()+' fixed cash':'10–100% cash'].join(' · ')
 return `<div class="row title"><div><h1>${['Current vs target','Backtest','','Strategy history'][page]}</h1>
 <p class="muted">${page===0?'Only the experiment is included in the changes below.':'Experiment only · '+unit+' returns · '+cashUnit+' cash at '+rate+'% · '+(fee/100).toFixed(3)+'% per full switch'}</p></div><button class="apply" onclick="edit()">Edit portfolio</button></div>
 ${scopeBar()}<section class="panel config">
 ${select('Strategy',strategyOptions(),s.id,'chooseStrategy(this.value)')}
 <div><b>${s.summary}</b><div class="muted">${assumptions}</div></div>
 <a href="#strategies">Compare all three →</a></section>`
}
function scopeBar(){
 const fraction=total/whole, item=(label,amount,note)=>'<div><small>'+label+'</small><b>'+rupees(amount)+'</b><span>'+note+'</span></div>'
 return '<section class="panel scope">'+item('Total portfolio',whole,'Starting value in INR')+item('Nasdaq experiment',total,pct(fraction,1)+' of portfolio')+item('Outside strategy',whole-total,pct(1-fraction,1)+' excluded from trades')+'</section>'
}
function combinedPanel(z){
 const outside=whole-total
 const wide=combined(z.w,whole,total,a,b,unit)
 return '<section class="panel impact"><h2>Impact on the full portfolio</h2><p class="muted">This scenario holds '+rupees(outside)+' constant in INR. Only the experiment changes in value. No money moves between the two portions.</p>'+table(['Scope','Start','End','CAGR','Worst fall'],tr(['Experiment',rupees(total),rupees(wide.experiment),pct(wide.expCagr),pct(wide.expLoss)])+tr(['Total portfolio',rupees(whole),rupees(wide.end),pct(wide.cagr),pct(wide.loss)]))+'<p class="muted">Both rows use INR. Total drawdown is calculated from the combined daily balances. Actual results depend on the other investments.</p></section>'
}
function plan(){
 const goal=target(focusKey,mode,E),weights=baseline(),diff=goal.map((w,i)=>w*total-start[i]),turn=sum(diff.map(Math.abs))/2
 const current=R[focusKey],j=current.signal(E),f=tick[Math.min(cap,+current.h[E])-1],exposure=goal[0]+2*goal[1]+3*goal[2]
 const leading=goal[3]===1?'Cash only':pct(1-goal[3],1)+' '+f+' · '+pct(goal[3],1)+' cash'
 const market=(label,value,note)=>'<div><small>'+label+'</small><b>'+value+'</b><span>'+note+'</span></div>'
 const benchmark=(ndx[E]/ndx[E-1]-1)
 const time=current.pace==='Hold'?'Static fund selection':current.pace+' signal · '+fmt(j)
 return `<div class="portfolio"><section class="panel hero"><div class="row"><small>Current holdings</small><button onclick="edit()">Edit balances</button></div>
 <div class="big">${rupees(total)}</div><div class="bar">${weights.map((w,i)=>w?'<i style="background:'+fundColors[i]+';width:'+100*w+'%"></i>':'').join('')}</div>
 <div class="weights">${start.map((x,i)=>'<div><span><i class="dot" style="background:'+fundColors[i]+'"></i>'+tick[i]+' · '+pct(weights[i],1)+'</span><b>'+rupees(x)+'</b></div>').join('')}</div></section>
 <section class="panel plan"><div class="row"><h2>Target & changes</h2><span class="pill">${turn<.005?'At target':'Rebalance preview'}</span></div>
 ${table(['Holding','Current','Target','Model action'],goal.map((x,i)=>tr([tick[i],rupees(start[i])+'<small>'+pct(weights[i],1)+'</small>',rupees(x*total)+'<small>'+pct(x,1)+'</small>',actionLabel(diff[i],i)])).join(''))}
 <div class="row moveSummary"><span>Amount to move <b>${rupees(turn)}</b></span><span>Estimated cost <b>${rupees(turn*fee/10000)}</b></span></div><p class="muted">${leading} · ${exposure.toFixed(2)}× target exposure · Before costs. No orders placed.</p></section></div>
 <div class="row historyBanner"><div><b>${selected().name}</b><div class="muted">${time} · Scheduled target as of ${fmt(E)}</div></div><button class="apply" onclick="go(3)">View allocation history →</button></div>
 ${mode==='adaptive'?adaptivePanel(E):''}
 <div class="panel market">${market('Nasdaq-100',price(ndx[E]),(benchmark>0?'+':'')+pct(benchmark)+' since prior close')}${market('From closing peak',pct(-dip[E]),price(peak[E])+' high')}${market('21-day volatility',pct(vols[21][E]),'Annualized at last close')}${market('200-day average',price(avg[200][E]),'Index '+pct(Math.abs(ndx[E]/avg[200][E]-1))+(ndx[E]>avg[200][E]?' above':' below'))}</div>
 <section class="panel"><h2>Why this allocation?</h2>
 <p>${focusKey==='QQQ'?'Steady QQQ keeps the invested portion in QQQ.':'At the '+fmt(j)+' review, volatility was <b>'+pct(vols[21][j])+'</b>. '+(goal[3]===1?(mode==='fixed'?'Your reserve keeps the entire experiment in cash.':'The temporary exit overrides the ETF signal.'):'The fund rule selects <b>'+f+'</b> with your '+cap+'× limit.')}</p>
 ${mode==='fixed'?'<p>'+cashExplanation(selected())+' The reserve earns the assumed '+rate+'% in '+cashUnit+'.</p>':''}
 ${focusKey==='vol'?'<details><summary>How the ETF is chosen</summary><p>'+fundExplanation(selected())+'</p></details>':''}</section>
 <div class="row title"><h2>Experiment performance</h2><button onclick="go(1)">Explore backtest →</button></div>${comparisonTable()}`
}
function backtest(z,m){
 const kpi=(s,v,n)=>'<div><small>'+s+'</small><strong>'+v+'</strong><span>'+n+'</span></div>'
 return '<div class="panel kpis">'+kpi('Ending value',money(z.end),'From '+money(1))+kpi('CAGR',pct(z.cagr),pct(z.end-1,1)+' total return')+kpi('Worst fall',pct(z.maxdd),z.low?fmt(a+z.low):'No loss')+kpi('Average cash',pct(z.alloc[3],1),z.events+' rebalances after entry')+'</div>'+
 '<div class="panel"><div class="row"><h2>'+z.name+'</h2>'+select('Chart',[['g','Growth · log scale'],['d','Drawdown']],draw?'d':'g',"draw=this.value==='d'")+'</div><div class="legend">'+[z,m].map((item,i)=>legend(i,item.name+' &nbsp; '+(draw?pct(item.maxdd):money(item.end)))).join('')+'</div><div class="chart"><canvas id="chart" aria-label="Daily wealth or drawdown"></canvas><div id="tip" class="tip" hidden></div></div><div class="muted">'+fmt(a)+' – '+fmt(b)+' · '+unit+' · '+(z.low?'Worst decline began '+fmt(a+z.peak)+(z.rec<0?' and remained unrecovered.':', recovered '+fmt(a+z.rec)+'.'):'No drawdown.')+'</div></div>'+combinedPanel(z)+comparisonTable()
}
function go(i){
 const tab=tabOrder.find(t=>t[0]===i)
 history.replaceState(null,'','#'+tab[2])
 page=i;render();window.scrollTo(0,0)
}
function render(){
 $('nav').innerHTML=tabOrder.map(([i,s])=>'<button class="'+(page===i?'on':'')+'" onclick="go('+i+')">'+s+'</button>').join('')
 persist()
 if(page===5){learnPage();return}
 if(page===2){$('controls').innerHTML='';$('content').innerHTML=strategyPage();return}
 if(page===4){$('controls').innerHTML='';$('content').innerHTML=method();return}
 ;[,a,b]=periods[period]
 $('controls').innerHTML=config()
 if(!page){$('content').innerHTML=plan();return}
 const options=[['unchanged','Untouched experiment'],...strategyOptions().filter(([id])=>id!==selected().id)]
 if(!options.find(x=>x[0]===comp))comp='unchanged'
 $('controls').innerHTML+='<div class="filters">'+select('Period',periods.map((x,i)=>[i,x[0]]),period,'period=+this.value')+(page===1?select('Compare with',options,comp,'comp=this.value'):'')+select('Report in',[['INR','INR'],['USD','USD']],unit,'unit=this.value')+'</div>'
 chosen=replay(selected(),a,b,page===3)
 if(page===3){
  rows=strategies.map(s=>s===selected()?chosen:replay(s,a,b))
  timelineState.page=0
  const recent=chosen.history.findLast(r=>r.trade)?.i??a
  const t=timelineState.date
  timelineState.date=t==null||t<a||t>b?recent:t
  $('content').innerHTML=historyView()+breakdown(chosen)
  drawTrace();chooseDay(timelineState.date);historyTable()
  return
 }
 other=comp==='unchanged'?simulate('unchanged','none',a,b,false):replay(strategies.find(s=>s.id===comp),a,b)
 $('content').innerHTML=backtest(chosen,other)
 chart(chosen,other)
}
// Company weights are a dated QQQ proxy for NDX, separate from every backtest.
const constituents=[["AAPL", "Apple", 7.53], ["MSFT", "Microsoft", 5.2], ["NVDA", "Nvidia", 5.12], ["GOOGL", "Alphabet", 5.01], ["AMZN", "Amazon", 4.45], ["AVGO", "Broadcom", 4.26], ["META", "Meta", 3.66], ["SPCX", "SpaceX", 3.54], ["TSLA", "Tesla", 3.49], ["MU", "Micron", 3.46], ["AMD", "AMD", 3.45], ["WMT", "Walmart", 3.01], ["ANT", "Anthropic", 2.94], ["CSCO", "Cisco", 2.28], ["PLTR", "Palantir Technologies", 2.08], ["COST", "Costco Wholesale", 2.02], ["PANW", "Palo Alto Networks", 1.78], ["INTC", "Intel", 1.31], ["NFLX", "Netflix", 1.17], ["TXN", "Texas Instruments", 1.16], ["CRWD", "CrowdStrike", 1.16], ["AMGN", "Amgen", 1.12], ["AMAT", "Applied Materials", 1.02], ["LIN", "Linde", 1.01], ["LRCX", "Lam Research", 0.97], ["SHOP", "Shopify", 0.94], ["GILD", "Gilead Sciences", 0.88], ["PEP", "PepsiCo", 0.85], ["TMUS", "T-Mobile US", 0.79], ["KLAC", "KLA", 0.78], ["QCOM", "Qualcomm", 0.76], ["ADI", "Analog Devices", 0.75], ["APP", "AppLovin", 0.66], ["ISRG", "Intuitive Surgical", 0.66], ["FTNT", "Fortinet", 0.64], ["MRVL", "Marvell Technology", 0.61], ["STX", "Seagate", 0.6], ["WDC", "Western Digital", 0.58], ["VRTX", "Vertex Pharmaceuticals", 0.58], ["ADP", "Automatic Data Processing", 0.54], ["ASML", "ASML Holding NV", 0.54], ["SBUX", "Starbucks", 0.53], ["BKNG", "Booking Holdings", 0.49], ["REGN", "Regeneron Pharmaceuticals", 0.46], ["MAR", "Marriott International", 0.45], ["SNDK", "Sandisk", 0.44], ["MRNA", "Moderna", 0.44], ["CEG", "Constellation Energy", 0.43], ["CMCSA", "Comcast", 0.42], ["CSX", "CSX", 0.4], ["CTAS", "Cintas", 0.39], ["MNST", "Monster Beverage", 0.38], ["SNPS", "Synopsys", 0.35], ["ARM", "Arm Holdings", 0.35], ["ADBE", "Adobe", 0.35], ["MDLZ", "Mondelez International", 0.35], ["HLT", "Hilton Worldwide", 0.34], ["ABNB", "Airbnb", 0.34], ["MELI", "Mercado Libre", 0.34], ["GM", "General Motors", 0.34], ["CDNS", "Cadence Design Systems", 0.33], ["INTU", "Intuit", 0.32], ["HON", "Honeywell International", 0.32], ["DASH", "DoorDash", 0.32], ["ORLY", "O'Reilly Automotive", 0.31], ["MPWR", "Monolithic Power Systems", 0.3], ["AEP", "American Electric Power", 0.3], ["NXPI", "NXP Semiconductors N.V.", 0.29], ["DDOG", "Datadog", 0.29], ["KMB", "Kimberly-Clark", 0.27], ["ROST", "Ross Stores", 0.27], ["PDD", "PDD Holdings", 0.26], ["FAST", "Fastenal", 0.26], ["IDXX", "IDEXX Laboratories", 0.25], ["LITE", "Lumentum", 0.25], ["PCAR", "Paccar", 0.25], ["HONA", "Honeywell Aerospace", 0.24], ["XEL", "Xcel Energy", 0.22], ["CCEP", "Coca-Cola Europacific Partners", 0.21], ["FANG", "Diamondback Energy", 0.21], ["BKR", "Baker Hughes", 0.21], ["PYPL", "PayPal", 0.21], ["KDP", "Keurig Dr Pepper", 0.21], ["FER", "Ferrovial N.V.", 0.2], ["EXC", "Exelon", 0.2], ["ADSK", "Autodesk", 0.2], ["ROP", "Roper Technologies", 0.19], ["PAYX", "Paychex", 0.17], ["TTWO", "Take-Two Interactive Software", 0.17], ["TRI", "Thomson Reuters", 0.17], ["MDLN", "Medline", 0.16], ["ALAB", "Astera Labs", 0.16], ["GEHC", "GE HealthCare Technologies", 0.16], ["AXON", "Axon Enterprise", 0.16], ["RKLB", "Rocket Lab", 0.15], ["TER", "Teradyne", 0.15], ["WDAY", "Workday", 0.14], ["CPRT", "Copart", 0.14], ["MSTR", "Strategy", 0.11], ["NBIS", "Nebius Group N.V.", 0.11]]
const funds=[
 ['QQQ','Invesco QQQ','Tracks the Nasdaq-100. A 1% index move generally translates to about 1% in the same direction, before costs and tracking differences.','https://www.invesco.com/qqq-etf/en/about.html','#007967'],
 ['QLD','ProShares Ultra QQQ','Targets twice the daily index return before fees and expenses. A 1% index decline implies a daily target loss of 2%.','https://www.proshares.com/our-etfs/leveraged-and-inverse/qld','#405bc1'],
 ['TQQQ','ProShares UltraPro QQQ','Targets three times the daily index return before fees and expenses. A 1% index decline implies a daily target loss of 3%.','https://www.proshares.com/our-etfs/leveraged-and-inverse/tqqq','#c1531e']
]
const learn={lo:B,hi:E,currency:'INR',view:'log',selected:0}
const percentage=w=>w.toFixed(2)+'%', wsum=arr=>sum(arr.map(v=>v[2]))
function heatLayout(rows,width,height){
 const boxes=[]
 function split(arr,x,y,w,h){
  if(arr.length===1){boxes.push({x,y,w,h});return}
  const full=wsum(arr)
  let mid=1,part=arr[0][2]
  while(mid<arr.length-1&&Math.abs(part+arr[mid][2]-full/2)<Math.abs(part-full/2)){part+=arr[mid++][2]}
  const ratio=part/full
  if(w>=h){split(arr.slice(0,mid),x,y,w*ratio,h);split(arr.slice(mid),x+w*ratio,y,w*(1-ratio),h)}
  else{split(arr.slice(0,mid),x,y,w,h*ratio);split(arr.slice(mid),x,y+h*ratio,w,h*(1-ratio))}
 }
 split(rows,0,0,width,height)
 return boxes
}
function companyInfo(i){
 learn.selected=i;$('findStock').value=i
 const [sym,name,wt]=constituents[i]
 $('companyInfo').innerHTML='<strong>'+name+'</strong> <span>'+sym+' · '+percentage(wt)+'</span><div class="mini">'+rupees(Math.round(start[0]*wt/100))+' of your '+rupees(start[0])+' QQQ holding'+(sym==='GOOGL'?' · Both share classes':'')+'</div>'
 const last=$('ndxMap').querySelector('[aria-pressed=true]')
 if(last)last.setAttribute('aria-pressed','false')
 $('block'+i).setAttribute('aria-pressed','true')
}
function paintHeat(){
 const map=$('ndxMap'),W=map.clientWidth,H=map.clientHeight
 const boxes=heatLayout(constituents,W,H)
 map.innerHTML=boxes.map(({x,y,w,h},i)=>{
 const [sym,name,wt]=constituents[i],font=Math.min(26,Math.floor((w-4)/(.7*sym.length)),Math.floor(h*.39))
 const ink=wt>=1?'white':'#092e37',paint=wt>=5?'#103845':wt>=3?'#075d62':wt>=2?'#08766c':wt>=1?'#11786a':wt>=.5?'#74cbb4':wt>=.25?'#a1dfcc':'#c9ede1'
 const label=font>=9?'<b style="font-size:'+font+'px">'+sym+'</b>'+(w>44&&h>38?'<span style="font-size:'+Math.min(17,Math.max(10,font*.67))+'px">'+percentage(wt)+'</span>':''):''
 return '<button type="button" aria-pressed="false" id="block'+i+'" aria-label="'+name+' '+sym+' '+percentage(wt)+'" style="left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;color:'+ink+';background:'+paint+'" onpointerenter="companyInfo('+i+')" onfocus="companyInfo('+i+')" onclick="companyInfo('+i+')">'+label+'</button>'
 }).join('')
 companyInfo(learn.selected)
}
function compareSeries(lo,hi,currency){
 return funds.map(([name],j)=>{
  let max=1,fall=0
  const dd=[],values=[]
  for(let i=lo;i<=hi;i++){
   const v=p[i][j]/p[lo][j]*(currency==='INR'?fx[i]/fx[lo]:1)
   max=Math.max(v,max);fall=Math.min(fall,v/max-1);values.push(v);dd.push(v/max-1)
  }
  const last=values.at(-1)
  return {name,values,dd,last,loss:fall,cagr:yr(lo,hi)>=.999?last**(1/yr(lo,hi))-1:null}
 })
}
function chartDates(){
 const s=$('compareStart').value,t=$('compareEnd').value
 let lo=d.findIndex(v=>v>=s),hi=d.findLastIndex(v=>v<=t)
 if(!s||!t||s<d[0]||t>d[E]||lo<0||hi<=lo){
  $('dateWarning').textContent='Select at least two trading days between '+fmt(0)+' and '+fmt(E)+'. The last valid comparison is still shown.'
  return
 }
 learn.lo=lo;learn.hi=hi
 updateFunds()
}
function rangeYears(n){
 learn.lo=n?anniversary(n):0;learn.hi=E;updateFunds()
}
function updateFunds(){
 const {lo,hi,currency,view}=learn
 $('dateWarning').textContent=''
 $('compareStart').value=d[lo];$('compareEnd').value=d[hi]
 document.querySelectorAll('#presets button').forEach(button=>{
 const n=+button.dataset.y
 button.classList.toggle('active',hi===E&&lo===(n?anniversary(n):0))
 })
 const paths=compareSeries(lo,hi,currency)
 const startValue=currency==='INR'?total:total/fx[lo]
 const show=v=>currency==='INR'?rupees(Math.round(v*startValue)):'$'+Math.round(startValue*v).toLocaleString('en-US')
 $('actualPeriod').textContent=fmt(lo)+' – '+fmt(hi)+' · '+(hi-lo+1).toLocaleString('en-US')+' closes · Each line starts with '+show(1)+'.'
 $('fundStats').innerHTML=table(['ETF','End value','Return','CAGR','Worst fall'],paths.map((r,j)=>tr(['<i class="dot" style="background:'+funds[j][4]+'"></i><b>'+r.name+'</b>',show(r.last),pct(r.last-1),pct(r.cagr),pct(r.loss)])).join(''))
 $('fundStats').querySelector('.scroll').setAttribute('tabindex','0')
 $('fundNote').textContent='Adjusted closes include distributions and fund expenses. INR adds the USD/INR change. No strategy switches, cash reserve, trading costs or taxes.'+(paths[0].cagr==null?' CAGR is omitted for periods under one year.':'')
 const cv=$('fundCanvas'),ctx=cv.getContext('2d'),w=cv.clientWidth,h=cv.clientHeight,S=window.devicePixelRatio||1
 cv.width=w*S;cv.height=h*S;ctx.scale(S,S)
 const drop=view==='dd',log=view==='log',lines=paths.map(r=>drop?r.dd:log?r.values.map(Math.log):r.values)
 const rawMin=Math.min(...lines.flat()),rawMax=Math.max(...lines.flat())
 const low=drop?Math.min(-.01,rawMin):rawMin,high=Math.max(low+.00001,rawMax)
 const L=w<600?48:64,rt=w-14,bt=h-31,top=15,xx=i=>L+(rt-L)*i/(hi-lo),yy=v=>bt-(bt-top)*(v-low)/(high-low)
 const draw=index=>{
  ctx.clearRect(0,0,w,h);ctx.font='12px -apple-system, sans-serif';ctx.textAlign='right';ctx.fillStyle='#49626d';ctx.lineWidth=1
  for(let j=0;j<=5;j++){
   let val=low+(high-low)*j/5,y=yy(val),mul=log?Math.exp(val):val
   ctx.fillText(drop?pct(val,low>-.08?1:0):mul.toFixed(high-low<.1?3:mul>=10?1:2)+'×',L-7,y+4)
   ctx.strokeStyle='#dce8e6';ctx.beginPath();ctx.moveTo(L,y);ctx.lineTo(rt,y);ctx.stroke()
  }
  let n=Math.max(1,Math.min(hi-lo,10,Math.floor((rt-L)/84)))
  for(let j=0;j<=n;j++){
   const i=Math.round((hi-lo)*j/n)
   ctx.textAlign=j===0?'left':j===n?'right':'center'
   ctx.fillText(hi-lo<125?fmt(lo+i).slice(0,6):fmt(lo+i).slice(3),xx(i),bt+22)
  }
  for(let j=2;j>=0;j--){
   ctx.lineWidth=w<600?1.4:1.85;ctx.strokeStyle=funds[j][4];ctx.lineJoin='round';ctx.beginPath()
   lines[j].forEach((v,i)=>ctx.lineTo(xx(i),yy(v)));ctx.stroke()
  }
  const t=$('fundTip');t.hidden=index==null
  if(index==null)return
  const x=xx(index)
  ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bt);ctx.lineWidth=1;ctx.strokeStyle='#3c585c95';ctx.stroke()
  lines.forEach((line,j)=>{ctx.fillStyle=funds[j][4];ctx.beginPath();ctx.arc(x,yy(line[index]),4,0,Math.PI*2);ctx.fill()})
  t.innerHTML='<b>'+fmt(lo+index)+'</b>'+paths.map(q=>'<div>'+q.name+' &nbsp; '+(drop?pct(q.dd[index]):show(q.values[index])+' · '+pct(q.values[index]-1))+'</div>').join('')
  t.style.left=Math.max(0,Math.min(w-t.offsetWidth,x+(x>w/2?-t.offsetWidth-12:12)))+'px'
 }
 let pos=hi-lo;draw()
 cv.onpointermove=cv.onpointerdown=ev=>{pos=Math.min(hi-lo,Math.max(0,Math.round((ev.clientX-cv.getBoundingClientRect().left-L)*(hi-lo)/(rt-L))));draw(pos)}
 cv.onpointerleave=cv.onblur=()=>draw()
 cv.onkeydown=ev=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(ev.key)){ev.preventDefault();pos=ev.key==='Home'?0:ev.key==='End'?hi-lo:Math.max(0,Math.min(hi-lo,pos+(ev.key==='ArrowRight'?1:-1)));draw(pos)}}
}
function learnPage(){
 $('controls').innerHTML=''
 $('content').innerHTML=`
 <div class="row title"><h1>Inside the Nasdaq-100</h1><button class="apply" onclick="$('etfCompare').scrollIntoView()">Compare the ETFs ↓</button></div>
 <div class="intro"><p>Nasdaq is a stock exchange. The Nasdaq Composite tracks a broad range of its listings. The <a href="https://indexes.nasdaq.com/Index/Overview/NDX">Nasdaq-100 (NDX)</a> tracks 100 of the largest non-financial companies listed there. All three ETFs below use this index.</p><p>NDX uses modified market-cap weights. Larger companies generally have more influence, with limits on concentration. A stock weighted at 5% that rises 10% adds about 0.5 percentage points to the index if everything else stays flat.</p></div>
 <section class="panel"><div class="row"><h2>Company weights</h2><span class="muted">QQQ holdings as a proxy · 28 Dec 2026</span></div>
 <p class="muted">Larger, darker blocks represent larger weights. Choose a company to see its share of your QQQ position.</p>
 <div class="mapGrid"><div id="ndxMap" aria-label="Company weights in QQQ"></div>
 <aside class="mapSide"><small>Top 10 companies</small><strong class="num">${percentage(wsum(constituents.slice(0,10)))}</strong>
 <div class="mapRows">${constituents.slice(0,10).map(([sym,name,wt],i)=>'<button onclick="companyInfo('+i+')" onfocus="companyInfo('+i+')"><span>'+name+'</span><span class="tinybar"><i style="width:'+wt/constituents[0][2]*100+'%"></i></span><b>'+percentage(wt)+'</b></button>').join('')}</div></aside></div>
 <div class="row mapBottom"><div id="companyInfo" aria-live="polite"></div><label>Find a company<select id="findStock" onchange="companyInfo(+this.value)">${opts(constituents.map(([sym,name],i)=>[i,sym+' · '+name]).sort((x,y)=>x[1].localeCompare(y[1])),learn.selected)}</select></label></div>
 <p class="muted"><a href="https://stockmarketwatch.com/indices/nasdaq100/companies">Stock Market Watch</a> lists 101 stocks. Alphabet combines GOOGL and GOOG. Displayed stock weights total ${percentage(wsum(constituents))} of QQQ. The map uses their relative sizes and omits cash and rounding differences. This fixed snapshot can differ from the exact index and does not change with chart dates or price refreshes.</p></section>
 <h2>Three ways to track the same index</h2><p class="muted">An exchange-traded fund (ETF) is a fund you can buy and sell on a stock exchange.</p>
 <section class="fundCards">${funds.map(([sym,name,story,url,color],i)=>'<div class="panel" style="border-top:4px solid '+color+'"><div class="row"><h2>'+sym+'</h2><b style="color:'+color+'">'+(i+1)+'× daily</b></div><a href="'+url+'">'+name+' ↗</a><p>'+story+'</p></div>').join('')}</section>
 <div class="notice"><b>Why the daily reset matters</b> &nbsp; If an index rises 10% and then falls 10%, it ends 1% lower. With perfect daily tracking before costs, 2× ends 4% lower and 3× ends 9% lower. Over longer periods the path of returns matters.</div>
 <section id="etfCompare" class="panel"><div class="row"><h2>QQQ vs QLD vs TQQQ</h2><div id="presets">${[1,3,5,10,0].map(n=>'<button data-y="'+n+'" onclick="rangeYears('+n+')">'+(n?n+'Y':'All')+'</button>').join('')}</div></div>
 <p>Compare investing the same amount in each ETF separately and holding it for the full period.</p>
 <div class="dateRow"><label>Start date<input type="date" id="compareStart" min="${d[0]}" max="${d[E]}" onchange="chartDates()"></label><label>End date<input type="date" id="compareEnd" min="${d[0]}" max="${d[E]}" onchange="chartDates()"></label>
 <label>Currency<select id="compareCurrency" onchange="learn.currency=this.value;updateFunds()">${opts([['INR','INR'],['USD','USD']],learn.currency)}</select></label><label>View<select id="compareView" onchange="learn.view=this.value;updateFunds()">${opts([['log','Growth · log scale'],['linear','Growth · linear'],['dd','Drawdown']],learn.view)}</select></label></div>
 <div id="dateWarning" class="red" role="alert"></div><p class="muted" id="actualPeriod"></p>
 <div class="legend">${funds.map(([sym,,,url,color],j)=>'<b><i class="dot" style="background:'+color+'"></i>'+sym+' · '+(j+1)+'×</b>').join('')}</div>
 <div class="chart"><canvas tabindex="0" id="fundCanvas" aria-label="Fund performance. Use the left and right arrows for daily values."></canvas><div id="fundTip" class="tip" hidden></div></div>
 <div id="fundStats"></div><p id="fundNote" class="muted"></p><p class="muted">Growth shows multiples of the starting value. Drawdown measures the fall from the highest close since the selected start. Dates move inward to available trading sessions. Prices from Yahoo Finance <a href="https://finance.yahoo.com/quote/QQQ/history/">QQQ</a>, <a href="https://finance.yahoo.com/quote/QLD/history/">QLD</a>, <a href="https://finance.yahoo.com/quote/TQQQ/history/">TQQQ</a> and <a href="https://finance.yahoo.com/quote/INR%3DX/history/">USD/INR</a>.</p></section>`
 paintHeat();updateFunds()
}

// Strategy history uses the same close-to-close simulation as Backtest.
const tabOrder=[[5,'Nasdaq-100','nasdaq'],[0,'Allocation','allocation'],[3,'History','history'],[1,'Backtest','backtest'],[2,'Strategies','strategies'],[4,'Method','method']]
const timelineState={date:null,filter:'reviews',page:0}
const timelineInk=['#08796d','#4667c4','#c2622e','#c1d5d8']
function actionLabel(x,j){
 if(Math.abs(x)<.005)return '<span class="order steady">Hold</span>'
 const action=j===3?(x>0?'Add':'Use'):(x>0?'Buy':'Sell')
 return '<span class="order '+(x>0?'add':'reduce')+'">'+action+' '+rupees(Math.abs(x))+'</span>'
}
function inspectRule(k,i){
 const rule=R[k],j=rule.signal(i),{type,n,lag}=rule.info
 const parts=[],pushMA=len=>parts.push(len+'-day average '+price(avg[len][j]))
 if(rule.pace!=='Hold'){
  if(['vol','combo'].includes(type)){
   const days=type==='vol'?n||21:21
   parts.push(days+'-day volatility '+pct(vols[days][j]))
  }
  if(type==='momentum')parts.push(n+'-session return '+pct(ndx[j]/ndx[j-n]-1))
  if(['dip','deep','daily','protect'].includes(type))parts.push('Drawdown '+pct(-dip[j]))
  if(['hold','bounce'].includes(type))parts.push('Deepest decline '+pct(-depth[j]))
  if(['annual','proxy','peTrend','proxyTrend'].includes(type)){
   const est=type.startsWith('proxy'),pe=valuation(j,lag||3,est)
   parts.push(!Number.isFinite(pe)?'P/E unavailable, 1× fallback':(est?'Estimated':'Annual')+' P/E '+pe.toFixed(2))
  }
  if(['trend','combo','two','peTrend','proxyTrend','bounce'].includes(type)){
   parts.push('NDX '+price(ndx[j]));pushMA(type==='bounce'?20:n||200)
   if(type==='trend')pushMA(50)
  }
 }
 const raw=rule.h[i],chosenFund=tick[Math.min(raw,cap)-1]
 return (rule.pace==='Hold'?'Fixed ETF':fmt(j)+' · '+parts.join(' · '))+' → '+chosenFund+(raw>cap?' ('+tick[raw-1]+' capped at '+cap+'×)':'')
}
function explainCash(i){
 return mode==='adaptive'?adaptiveSignal(i):'Fixed reserve · '+reserveLabel()
}
function precise(v){
 return unit==='INR'?rupees(v):'$'+v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
}
const timelineRows=()=>chosen.history.filter(r=>timelineState.filter==='all'||(timelineState.filter==='reviews'?r.review||r.i===b:r.trade))
function historyView(){
 return `<section class="panel">
 <div class="row"><h2>${chosen.name} · Allocation history</h2><span class="muted">${fmt(a)} – ${fmt(b)}</span></div>
 <p class="muted">Holdings change with prices between monthly reviews. Select a date to see the decision and costs.</p>
 <div class="row"><div class="legend">${tick.map((s,i)=>'<span><i class="dot" style="background:'+timelineInk[i]+'"></i>'+s+'</span>').join('')}</div><div class="muted">${chosen.history.length.toLocaleString('en-US')} trading days · ${chosen.log.length} trades including any entry</div></div>
 <div class="traceWrap"><canvas id="traceChart" aria-label="Daily closing weights. Choose a day or use the arrow keys." tabindex="0"></canvas><div id="traceMarker"></div></div>
 <div class="row traceControls"><button id="olderTrade" onclick="stepTrade(-1)">← Previous trade</button><div class="row"><button id="olderDay" aria-label="Previous session" onclick="chooseDay(timelineState.date-1)">‹</button><input aria-label="Trading date" id="traceDate" type="date" min="${d[a]}" max="${d[b]}" onchange="pickDate(this)"><button id="newerDay" aria-label="Next session" onclick="chooseDay(timelineState.date+1)">›</button></div><button id="newerTrade" onclick="stepTrade(1)">Next trade →</button></div>
 <p id="traceHint" class="muted">Choose any point on the chart or enter a date. Non-trading days use the previous close.</p>
 <div id="dayInfo"></div></section>
 ${mode==='adaptive'?cashEvents():''}
 <section class="panel"><div class="row"><h2>Decision log</h2><div class="row"><select aria-label="History filter" onchange="timelineState.filter=this.value;timelineState.page=0;historyTable()">${opts([['reviews','Reviews & endpoints'],['trades','Trades only'],['all','Every trading day']],timelineState.filter)}</select><button onclick="downloadHistory()">Export CSV ↓</button></div></div>
 <p class="muted">Select a date for the full breakdown. Weights reflect actual simulated balances at each close, including drift between trades. The export includes every row in the chosen filter.</p><div id="historyRows"></div></section>`
}
function drawTrace(){
 const cv=$('traceChart'),ctx=cv.getContext('2d'),w=cv.clientWidth,h=cv.clientHeight,s=window.devicePixelRatio||1
 const left=40,right=w-12,bottom=h-29,top=12,W=right-left,H=bottom-top
 cv.width=w*s;cv.height=h*s;ctx.scale(s,s)
 const n=chosen.history.length,X=t=>left+W*t/n,Y=v=>bottom-v*H
 const cum=chosen.history.map(row=>row.weights.map((_,j)=>sum(row.weights.slice(0,j+1))))
 for(let j=3;j>=0;j--){
  ctx.fillStyle=timelineInk[j];ctx.beginPath();ctx.moveTo(left,bottom)
  cum.forEach((weights,i)=>{ctx.lineTo(X(i),Y(weights[j]));ctx.lineTo(X(i+1),Y(weights[j]))})
  ctx.lineTo(right,bottom);ctx.closePath();ctx.fill()
 }
 ctx.font='11px -apple-system,sans-serif';ctx.textAlign='right';ctx.fillStyle='#526a72'
 for(let f of [0,.25,.5,.75,1]){
  ctx.fillText(pct(f,0),left-5,Y(f)+4)
  ctx.fillStyle='#ffffff48';ctx.fillRect(left,Y(f),W,1);ctx.fillStyle='#526a72'
 }
 const marks=Math.min(10,Math.max(2,Math.floor(W/82)))
 for(let i=0;i<=marks;i++){
  const t=Math.round(i*(n-1)/marks)
  ctx.textAlign=i===0?'left':i===marks?'right':'center';ctx.fillText(fmt(a+t).slice(3),X(t),bottom+20)
 }
 function selectPoint(e){
  const t=Math.floor((e.clientX-cv.getBoundingClientRect().left-left)/W*n)
  chooseDay(Math.min(b,Math.max(a,a+t)))
 }
 cv.onpointerdown=selectPoint
 cv.onpointermove=e=>{if(e.buttons===1)selectPoint(e)}
 cv.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();chooseDay(timelineState.date+(e.key==='ArrowRight'?1:-1))}}
 moveMarker()
}
function moveMarker(){
 $('traceMarker').style.left=40+($('traceChart').clientWidth-52)*(timelineState.date-a+.5)/(b-a+1)+'px'
}
function pickDate(input){
 const i=d.findLastIndex(day=>day<=input.value)
 if(!input.value||i<a||input.value>d[b]){
  input.value=d[timelineState.date];$('traceHint').textContent='Choose a date between '+fmt(a)+' and '+fmt(b)+'.';return
 }
 const snapped=d[i]!==input.value;chooseDay(i)
 if(snapped)$('traceHint').textContent='Market closed on that date. Showing the prior trading close, '+fmt(i)+'.'
}
function nearby(dir){
 return (dir===1?chosen.history.find(r=>r.trade&&r.i>timelineState.date):chosen.history.findLast(r=>r.trade&&r.i<timelineState.date))?.i
}
function stepTrade(dir){const i=nearby(dir);if(i!=null)chooseDay(i)}
function chooseDay(i){
 if(i<a||i>b)return
 timelineState.date=i
 const r=chosen.history[i-a]
 $('traceDate').value=d[i];$('olderTrade').disabled=nearby(-1)==null;$('newerTrade').disabled=nearby(1)==null
 $('olderDay').disabled=i===a;$('newerDay').disabled=i===b
 $('traceHint').textContent='Select or drag across the chart, step through trades or enter a date.'
 const change=(v,j)=>Math.abs(v)<.005?'—':'<span class="'+(v>0?'green':'red')+'">'+(j===3?(v>0?'Add ':'Use '):(v>0?'Buy ':'Sell '))+precise(Math.abs(v))+'</span>'
 let msg=i===b?'The last close only values the holdings. No terminal trade is assumed.':i===a?'The simulation starts from your entered balances and applies the existing rule.':r.trade?'The simulation reset the holdings to the target weights.':r.review?'The review required no trade. Holdings reflect market moves.':'No review or trade. Prices and any cash yield changed the balance.'
 $('dayInfo').innerHTML=`<div class="row"><h3>${fmt(i)} · ${r.kind}</h3><b>${precise(r.value)} after costs</b></div>
 ${table(['Holding','Before','Model action','After cost','Weight'],tick.map((name,j)=>tr(['<i class="dot" style="background:'+timelineInk[j]+'"></i>'+name,precise(r.prev[j]),change(r.trade?r.pre*r.goal[j]-r.prev[j]:0,j),precise(r.after[j]),pct(r.weights[j])])).join(''))}
 <p class="mini">${msg} Amount moved <b>${precise(r.turn*r.pre)}</b> · Cost <b>${precise(r.cost)}</b>. Actions are before costs.</p>
 <div class="signal daySignals"><div><small>Fund signal</small><p>${inspectRule(focusKey,i)}</p></div><div><small>Cash policy</small><p>${explainCash(i)} → ${pct(r.goal[3],1)} cash target</p></div></div>`
 moveMarker()
 document.querySelectorAll('[data-day]').forEach(el=>el.classList.toggle('active',+el.dataset.day===i))
}
function historyTable(){
 const list=timelineRows().reverse(),size=24,pages=Math.max(1,Math.ceil(list.length/size))
 timelineState.page=Math.max(0,Math.min(pages-1,timelineState.page))
 let offset=timelineState.page*size
 const body=list.slice(offset,offset+size).map(r=>'<tr data-day="'+r.i+'" class="'+(r.i===timelineState.date?'active':'')+'" onclick="chooseDay('+r.i+');$(\'dayInfo\').scrollIntoView({block:\'center\'})"><td><button>'+fmt(r.i)+'</button></td>'+[r.kind,...r.weights.map(w=>pct(w,1)),precise(r.pre*r.turn),precise(r.value)].map(cell).join('')+'</tr>').join('')
 $('historyRows').innerHTML=body?table(['Close','Event',...tick,'Moved','Balance'],body)+'<div class="row pager"><button onclick="timelineState.page--;historyTable()" '+(offset?'':'disabled')+'>Newer</button><span>'+(offset+1)+'–'+Math.min(offset+size,list.length)+' of '+list.length+'</span><button onclick="timelineState.page++;historyTable()" '+(timelineState.page+1>=pages?'disabled':'')+'>Older</button></div>':'<p>No trades in this period.</p>'
}
function downloadHistory(){
 const lines=[['close','event','strategy','cash_policy','fund_cap','currency','signal_date','fund_signal','cash_signal','cash_target_pct','total_before','moved','cost','total_after',...tick.flatMap(t=>['before_'+t,'change_before_cost_'+t,'after_'+t,'weight_pct_'+t])]]
 for(const r of timelineRows()){
  lines.push([d[r.i],r.kind,chosen.name,mode,cap,unit,R[focusKey].pace==='Hold'?'':d[r.signal],inspectRule(focusKey,r.i),explainCash(r.i),100*r.goal[3],r.pre,r.turn*r.pre,r.cost,r.value,...tick.flatMap((t,j)=>[r.prev[j],r.trade?r.pre*r.goal[j]-r.prev[j]:0,r.after[j],100*r.weights[j]])])
 }
 const csv=lines.map(row=>row.map(v=>typeof v==='number'?v.toFixed(6):'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));link.download=focusKey+'-'+mode+'-'+timelineState.filter+'-history.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}

function peLabel(v){return Number.isFinite(v)?v.toFixed(2)+'×':'Unavailable · skipped'}
function adaptiveSignal(i){
 const {m,reason,vol,pe}=adaptive[i]
 return fmt(m)+' · '+reason+' · NDX '+price(ndx[m])+' vs 200-day average '+price(avg[200][m])+' · 21-day volatility '+pct(vol)+' · Estimated P/E '+peLabel(pe)
}
function adaptivePanel(i){
 const {m,reason,cash,vol,pe,weak}=adaptive[i]
 const levels=[
  [.10,'Base reserve','Above the 200-day average, volatility below 25% and no high P/E signal.'],
  [.25,'Caution','Above the 200-day average with estimated P/E ≥ 32 or volatility ≥ 25%.'],
  [.50,'Weak trend','At or below the 200-day average with volatility below 25%.'],
  [1,'Temporary exit','At or below the 200-day average with volatility ≥ 25%.']
 ]
 return `<section class="panel adaptive">
 <div class="row"><h2>Adaptive cash · ${pct(cash,0)} target</h2><button class="reset" onclick="go(3);$('cashEvents').scrollIntoView()">Explore cash changes →</button></div>
 <p><b>${reason}</b> · Reviewed ${fmt(m)} · Effective ${fmt(m+1)}<br>The model targets <b>${rupees(total*cash)}</b> in cash out of your ${rupees(total)} experiment before costs.</p>
 <div class="cashSteps">${levels.map(([value,label,detail])=>`<div class="${value===cash?'isCurrent':''}"><small>${label}</small><strong>${pct(value,0)}${value===cash?' <span>Selected by rule</span>':''}</strong><div>${detail}</div></div>`).join('')}</div>
 <div class="cashReadings"><div><small>Nasdaq-100 vs 200-day average</small><b>${price(ndx[m])} ${weak?'≤':'>'} ${price(avg[200][m])}</b></div><div><small>21-day volatility · annualized</small><b>${pct(vol)}</b></div><div><small>Estimated P/E</small><b>${peLabel(pe)}</b></div></div>
 <p class="muted">The model checks these signals at each month-end and trades at the next session’s close. After an exit, it reinvests as soon as either exit condition clears at a review. It can miss a rebound or react late to a fall. These thresholds are illustrative.</p>
 <details><summary>How does the valuation estimate work?</summary><p>We move the latest eligible December price-to-earnings ratio with the Nasdaq-100 price, holding earnings constant. A December reading first qualifies on 31 March of the following year. The stored series covers 2016–2025. If a reading is missing, only trend and volatility determine cash. Historical publication dates and revisions are unverified. <a href="https://siblisresearch.com/data/nasdaq-100-pe-ratio/">Annual P/E source</a></p></details>
 </section>`
}
function cashEvents(){
 const changes=chosen.history.filter(r=>r.i<b&&(r.i===a||r.goal[3]!==adaptive[r.i-1].cash))
 return `<section class="panel" id="cashEvents"><div class="row"><h2>Cash target changes</h2><span class="pill">${changes.length-1} changes after entry</span></div>
 <p class="muted">Select a date to inspect the holdings above. These are model targets. Weights can drift between reviews.</p>
 ${table(['Trade date','Cash target','Reason','Signal close','Volatility','Est. P/E'],changes.reverse().map(r=>{
  const {m,cash,reason,vol,pe}=adaptive[r.i]
  const last=r.i===a?'Entry':pct(adaptive[r.i-1].cash,0)
  return tr(['<button class="link" data-cash-day="'+r.i+'" onclick="chooseDay('+r.i+');$(\'dayInfo\').scrollIntoView({block:\'center\'})">'+fmt(r.i)+'</button>',last+' → '+pct(cash,0),reason,fmt(m),pct(vol),peLabel(pe)])
 }).join(''))}</section>`
}
window.onresize=()=>{if(page===3)drawTrace();if(page===1)chart(chosen,other);if(page===5){paintHeat();updateFunds()}}
const fromHash=()=>location.hash==='#guide'?2:tabOrder.find(t=>location.hash==='#'+t[2])?.[0]??5
page=fromHash()
window.addEventListener('hashchange',()=>go(fromHash()))

restore()
try{if(sessionStorage.getItem('marketUpdate')){$('status').textContent='Market data checked. Latest saved close is '+fmt(E)+'.';sessionStorage.removeItem('marketUpdate')}}catch(e){}
stamp();render()
