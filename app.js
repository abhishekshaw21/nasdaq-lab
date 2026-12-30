function opts(options,val){return options.map(([id,label])=>'<option value="'+id+'" '+(id==val?'selected':'')+'>'+label+'</option>').join('')}
function select(label,options,val,action){return '<label>'+label+'<select aria-label="'+label+'" onchange="'+action+';render()">'+opts(options,val)+'</select></label>'}
function table(head,body){return '<div class="scroll"><table><thead><tr>'+head.map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>'}
const cell=v=>'<td>'+v+'</td>',tr=v=>'<tr>'+v.map(cell).join('')+'</tr>',legend=(i,v)=>'<span><i class="dot" style="background:'+colors[i]+'"></i>'+v+'</span>';
// The research engine retains every tested rule. Only complete strategies appear in the UI.
const strategies=[
 {id:'growth',name:'70% QQQ mix',fund:'growth',cash:'drift',label:'70 / 10 / 10 / 10',
  summary:'Put 70% into QQQ and 10% each into QLD, TQQQ and cash.',
  risk:'Leveraged ETFs can grow to dominate the portfolio and amplify losses.'},
 {id:'cash70',name:'70% cash mix',fund:'cash70',cash:'drift',label:'10 / 10 / 10 / 70',
  summary:'Put 10% into each ETF and leave 70% in cash.',
  risk:'Cash can dilute returns. Its share can fall far below 70% over time.'},
 {id:'adaptive',name:'Adaptive rebound',fund:'bounce',cash:'adaptive',label:'Monthly · variable cash',
  summary:'Add leverage on a recovery. Raise cash as the market weakens or valuations rise.',
  risk:'The rebound may fail. P/E is an estimate, and cash can miss a recovery.'},
 {id:'weekly',name:'Weekly rebound',fund:'s62',cash:'exit',label:'Weekly · monthly cash check',
  summary:'Check for a rebound each week after a deep decline. Use cash during a turbulent downtrend.',
  risk:'Short-lived rebounds can trigger repeated taxable switches.'},
 {id:'qldExit',name:'QLD or cash',fund:'QLD',cash:'exit',label:'Monthly · 2× or cash',
  summary:'Hold QLD until the monthly exit signal moves the experiment entirely into cash.',
  risk:'QLD targets 2× daily returns. A sharp drop can happen before the next review.'}
]
const defaultStrategy=strategies[0]
const selected=()=>strategies.find(s=>s.fund===focusKey&&s.cash===mode)
const strategyOptions=()=>strategies.map(s=>[s.id,s.name])
function chooseStrategy(id){
 const s=strategies.find(item=>item.id===id)
 if(!s)return
 focusKey=s.fund
 mode=s.cash
 timelineState.date=null
 if(mixes[s.fund])comp=id==='growth'?'cash70':'growth'
 else if(comp===id)comp='unchanged'
 $('migration').hidden=true
}
function effectiveName(k,limit){
 const n=tick.indexOf(k)+1
 return n>limit?k+' → '+tick[limit-1]+' (capped)':R[k].name
}
function replay(s,lo,hi,trace=false){
 const result=simulate(s.fund,s.cash,lo,hi,trace,cap,trace,{sip,tax:saleTax})
 result.name=s.name
 result.id=s.id
 return result
}
function fundExplanation(s){
 if(mixes[s.fund])return 'Start in the displayed mix and use it again for each SIP. Never sell existing units to restore the percentages.'
 if(s.fund==='QLD')return cap===1?'Your 1× limit replaces QLD with QQQ while invested.':'When invested, hold QLD. Its 2× target applies to each trading day.'
 const weekly=s.fund==='s62',[low,high]=weekly?[15,25]:[10,20]
 return `At the close of each ${weekly?'week':'month'}, use QQQ unless the Nasdaq-100 is above its 20-day average. Above that average, use the deepest fall since the last closing high. Use QQQ for falls under ${low}%, QLD from ${low}% to under ${high}%, and TQQQ from ${high}% onward. A full recovery resets the decline. Act at the next trading close. ${cap<3?'Your '+cap+'× limit caps the ETF choice.':''}`
}
function cashExplanation(s){
 if(mixes[s.fund])return 'Cash earns the selected yield. Its share changes as the ETFs move.'
 if(s.cash==='exit')return 'At month-end, switch to 100% cash if the Nasdaq-100 closes at or below its 200-day average and 21-day annualized volatility reaches 25%. Otherwise invest fully. Trade at the next close.'
 return 'Start with 10% cash. Above the 200-day average, raise it to 25% if estimated P/E reaches 32 or volatility reaches 25%. At or below the average, hold 50% cash, rising to 100% if volatility is also at least 25%. Reinvest when either exit condition clears at month-end.'
}
function selectionNote(){
 return `<details class="panel selectionNote"><summary>How were these five chosen?</summary>
 <p>The two deposit mixes are fixed comparisons. For the remaining places, we tested 212 ETF settings with six cash policies. Several configurations behave identically.</p>
 <p>We compared 61 overlapping five-year periods starting one month apart and the full ten years ending 29 Dec 2026. Each rule received a score equal to its <b>weakest five-year return</b> after tax. For each drawdown screen, we kept the highest score among rules that stayed within that decline in every test.</p>
 ${table(['Strategy','Drawdown screen','Lowest 5y XIRR','Median 5y XIRR'],tr(['Adaptive rebound','25%','11.32%','15.75%'])+tr(['Weekly rebound','35%','16.98%','24.59%'])+tr(['QLD or cash','50%','20.51%','29.31%']))}
 <p class="muted">This selection used ₹1 lakh initially, a ₹5,000 monthly SIP, 31.2% tax on realized gains, a 0.10% switch fee, zero cash yield and a 3× fund limit. Your edits update the backtests above. The shortlist stays fixed. These screens use hindsight and cannot cap future losses.</p></details>`
}
function strategyCard(s){
 const weights=target(s.fund,s.cash,E),active=s===selected()
 const labels=weights.map((w,i)=>w?tick[i]+' '+pct(w,Number.isInteger(w*100)?0:1):'').filter(Boolean)
 return `<article class="panel strategyCard ${active?'selected':''}">
 <div class="row"><small>${s.label}</small>${active?'<span class="pill">Selected</span>':''}</div>
 <h2>${s.name}</h2><p>${s.summary}</p>
 <div class="modelTarget"><small>${mixes[s.fund]?'Opening and SIP split':'Target · '+fmt(E)}</small>
 <div class="bar" aria-hidden="true">${weights.map((w,i)=>w?`<i style="width:${w*100}%;background:${timelineInk[i]}"></i>`:'').join('')}</div>
 <b>${labels.join(' · ')}</b></div>
 <details><summary>How it works</summary><p>${fundExplanation(s)}</p><p>${cashExplanation(s)}</p>
 ${s.cash==='adaptive'?'<p>Estimated P/E uses a delayed annual reading and holds earnings constant. When it is missing, only trend and volatility affect cash.</p>':''}
 <p><b>Risk</b> · ${s.risk}</p></details>
 <button class="${active?'apply':''}" data-strategy="${s.id}" onclick="chooseStrategy(this.dataset.strategy);go(0)">${active?'View allocation':'Use '+s.name} →</button>
 </article>`
}
function strategyPage(){
 return `<div class="row title"><div><h1>Five strategies</h1><p class="muted">Mixes list QQQ, QLD, TQQQ and cash in that order. Each test starts with ${rupees(total)}.</p></div>
 <button onclick="edit()">Edit portfolio</button></div>
 ${comparisonTable()}
 ${selectionNote()}
 <div class="row title"><h2>Invest each deposit and let it grow</h2><span class="muted">No sales to restore weights</span></div>
 <div class="strategyCards passive">${strategies.filter(s=>mixes[s.fund]).map(strategyCard).join('')}</div>
 <div class="row title"><h2>Switch ETFs or move to cash</h2><span class="muted">All three check for a cash exit at month-end</span></div>
 <p class="muted">All three can exit together when the Nasdaq-100 is at or below its 200-day average and volatility is at least 25%. They reinvest at the next trading close after a month-end when either condition clears.</p>
 <div class="strategyCards">${strategies.filter(s=>!mixes[s.fund]).map(strategyCard).join('')}</div>
 <div class="row historyBanner"><div><b>${selected().name}</b><div class="muted">Explore the portfolio, contributions and taxes over time.</div></div><button class="apply" onclick="go(1)">Explore backtest →</button></div>`
}
let compareYears=5
function comparePeriod(n){
 compareYears=n
 $('results').outerHTML=comparisonTable()
}
function comparisonTable(){
 const lo=compareYears===5?C:B,results=strategies.map(s=>replay(s,lo,E))
 const value=x=>currencyAmount(x,lo)
 const body=results.map(z=>'<tr class="'+(z.id===selected().id?'active':'')+'"><td><button data-result="'+z.id+'" onclick="chooseStrategy(this.dataset.result);period=compareYears===5?0:1;go(1)">'+z.name+'</button></td>'+
 [value(z.end),value(z.net),'<b>'+pct(z.netXirr)+'</b>',pct(z.maxdd),pct(z.weights[3],1)].map(cell).join('')+'</tr>').join('')
 const [growth,cash]=results
 return `<section class="panel comparison" id="results">
 <div class="row"><h2>Returns after tax</h2><div class="yearSwitch">${[5,10].map(n=>`<button aria-pressed="${compareYears===n}" onclick="comparePeriod(${n})">${n} years</button>`).join('')}</div></div>
 <p class="muted">${fmt(lo)} – ${fmt(E)} · ${value(growth.paid)} contributed · ${rupees(sip)} monthly SIP · ${saleTax}% tax on realized gains · ${rate}% ${cashUnit} cash yield</p>
 ${table(['Strategy','Held value','After sale','Net XIRR','Worst fall','End cash'],body)}
 <p class="mixNote"><b>Ending cash</b> · The 70% cash mix ended with ${pct(cash.weights[3],1)} in cash because the split applies only to deposits. ${results.slice(2).every(r=>r.weights[3]===1)?'All three active rules ended entirely in cash. Their held and after-sale values match because they had already sold the ETFs.':''}</p>
 <p class="muted">Select a strategy to inspect it. Held value includes taxes paid during the test. After sale deducts the remaining tax and ${fee/100}% selling cost. Net XIRR is the annualized return after that sale, accounting for each deposit date. Worst fall excludes new money and the hypothetical exit. ${cap<3?'The '+cap+'× cap redirects higher ETF weights into '+tick[cap-1]+' in both mixes.':''}</p></section>`
}
function chart(z,m){
 let cv=$('chart'),ctx=cv.getContext('2d'),W=cv.clientWidth,H=cv.clientHeight,L=48,F=W-13,T=16,Y=H-28,scale=window.devicePixelRatio||1;cv.width=W*scale;cv.height=H*scale;ctx.scale(scale,scale)
 let vals=[m,z].map(q=>draw?q.dd:q.balances.map(Math.log)),mn=Math.min(...vals.flat()),mx=Math.max(mn+.00001,...vals.flat()),xx=i=>L+i/(b-a)*(F-L),yy=v=>Y-(v-mn)/(mx-mn)*(Y-T);
 function paint(index){
 ctx.clearRect(0,0,W,H);ctx.font='11px -apple-system, sans-serif';ctx.textAlign='right';ctx.fillStyle='#577079'
 for(let i=0;i<=5;i++){let v=mn+(mx-mn)*i/5,y=yy(v);ctx.fillText(draw?pct(v,0):Math.exp(v).toFixed(mx<1?2:1)+'×',L-7,y+4);ctx.strokeStyle='#e1e8e7';ctx.beginPath();ctx.moveTo(L,y);ctx.lineTo(F,y);ctx.stroke()}
 let n=Math.min(10,Math.floor((F-L)/70));for(let j=0;j<=n;j++){let i=Math.round((b-a)*j/n);ctx.textAlign=j===0?'left':j===n?'right':'center';ctx.fillText(d[a+i].slice(0,7),xx(i),Y+21)}
 vals.forEach((arr,j)=>{ctx.beginPath();ctx.strokeStyle=colors[1-j];ctx.lineWidth=j?2:1.55;arr.forEach((v,i)=>ctx.lineTo(xx(i),yy(v)));ctx.stroke()})
 ctx.lineWidth=1
 if(index!=null){let x=xx(index);ctx.strokeStyle='#56757d99';ctx.beginPath();ctx.moveTo(x,T);ctx.lineTo(x,Y);ctx.stroke();let t=$('tip');t.hidden=false;t.innerHTML=fmt(a+index)+'<br>'+[z,m].map(q=>q.name+' &nbsp; '+(draw?pct(q.dd[index]):money(q.balances[index]))).join('<br>');t.style.left=Math.max(0,Math.min(W-t.offsetWidth,x+(x>W/2?-t.offsetWidth-8:9)))+'px'}
 }
 paint();cv.onpointermove=e=>paint(Math.max(0,Math.min(b-a,Math.round((e.clientX-cv.getBoundingClientRect().left-L)/(F-L)*(b-a)))));cv.onpointerleave=()=>{$('tip').hidden=true;paint()}
}
function breakdown(z,m){
 let stops=[a];for(let i=a+1;i<=b;i++)if(i===b||d[i].slice(0,4)!==d[i+1].slice(0,4))stops.push(i)
 let years=stops.slice(1).map((i,j)=>d[i].slice(0,4)+(j===0||i===b?'*':''))
 return '<div class="panel"><h2>Returns by calendar year</h2><p class="muted">Returns exclude new deposits. Asterisks mark the period boundaries. A partial year can be just a few sessions.</p>'+table(['Strategy',...years],rows.map(q=>'<tr class="'+(q.id===z.id?'active':'')+'"><td>'+q.name+'</td>'+stops.slice(1).map((s,i)=>{let r=q.w[s-a]/q.w[stops[i]-a]-1;return '<td style="background:rgba('+(r<0?'209,86,46':'22,164,131')+','+Math.min(.34,.03+Math.abs(r)*.34)+')">'+pct(r,1)+'</td>'}).join('')+'</tr>').join(''))+'</div>'
}
function method(){
 return `<div class="panel"><h2>How the five strategies work</h2>
<p>The two no-rebalancing strategies start with the full experiment already in their stated mix. Each new monthly SIP uses the same percentages. The portfolio can drift. These tests involve no sales until the optional exit. The original holdings benchmark applies the same approach to your entered mix.</p>
<p>The three active strategies start with the entered holdings at an assumed cost basis equal to their opening values. They apply the scheduled allocation on entry and use fresh SIP money before selling to rebalance. Weekly rebound checks its ETF at the last close each week. Adaptive rebound checks its ETF monthly. All three check cash at the last close each month. Signals take effect at the next trading close. Open <a href="#strategies">Strategies</a> for the rules. A lower fund limit redirects any weight above the cap to the highest allowed fund, including in the two fixed mixes. The untouched benchmark has no cap.</p>
<p>Only the experiment receives deposits and participates in trades. In the full portfolio example the outside amount stays constant in INR. The rebound strategies can put most or all of the experiment into TQQQ after a deep decline. Even the three active strategies can lose money together.</p></div>
<div class="panel"><h2>SIP and return calculations</h2>
<p>The monthly SIP arrives at the first trading close of each later calendar month, starting the month after entry. The deposit earns returns from the next session. The last close has no rebalance. Cash accrues the selected effective annual yield by calendar days. USD cash also changes with USD/INR.</p>
<p><a href="https://support.microsoft.com/en-us/excel/functions/xirr-function">XIRR</a> annualizes dated contributions and the final value on a 365-day basis. Each USD contribution uses the exchange rate on its own date. Net XIRR uses the proceeds after a hypothetical sale of all ETFs. Drawdowns and calendar returns chain daily investment returns after removing contributions. They include taxes and fees paid during the test and exclude the optional exit. The five- and ten-year windows overlap.</p></div>
<div class="panel"><h2>Tax and costs</h2>
<p>The default 31.2% is an editable scenario assumption. On each ETF sale the model takes the oldest purchases first (FIFO), subtracts their INR cost from INR proceeds and taxes any positive gain immediately. Losses in another sale give no credit. The simulation funds taxes from the experiment. No tax is charged on unsold appreciation or deposits.</p>
<p>The switch charge applies to existing capital moved after using new contributions. No fee is charged on new deposits. The optional exit charges the same rate on ETF proceeds. Transaction charges do not reduce taxable gains. The model uses fractional holdings and adjusted prices, which treat distributions as reinvested. It excludes separate dividend and interest taxes, tax bands, holding-period rules, loss offsets, withholding, remittance costs and currency spreads. These are illustrative results, not a tax calculation for filing.</p></div>
<div class="panel"><h2>Data sources</h2><p>The study uses adjusted prices from Yahoo Finance for <a href="https://finance.yahoo.com/quote/QQQ/history/">QQQ</a>, <a href="https://finance.yahoo.com/quote/QLD/history/">QLD</a> and <a href="https://finance.yahoo.com/quote/TQQQ/history/">TQQQ</a>, plus <a href="https://finance.yahoo.com/quote/%5ENDX/history/">NDX closes</a> and <a href="https://finance.yahoo.com/quote/INR%3DX/history/">USD/INR</a>. Missing FX observations use the last available matched rate, up to five calendar days. Adjusted prices incorporate distributions and fund expenses. <a href="https://www.proshares.com/our-etfs/leveraged-and-inverse/qld">QLD</a> and <a href="https://www.proshares.com/our-etfs/leveraged-and-inverse/tqqq">TQQQ</a> target daily multiples. Longer-term results depend on the return path.</p>
<p>Adaptive cash uses December P/E readings from <a href="https://siblisresearch.com/data/nasdaq-100-pe-ratio/">Siblis Research</a> for 2016–25, available to the model from 31 March of the following year. The estimate holds earnings constant and updates the price. Missing readings skip the valuation trigger. Historical publication dates and revisions cannot be verified.</p>
<p>The browser computes fund signals from the saved market history. The browser recalculates portfolio values locally from those signals and prices. A local server can refresh the daily history. There is no AI inference or trading link.</p></div>`
}
const periods=[['Last 5 years',C,E],['Last 10 years',B,E],['Earlier 5 years',B,C],['2022 · Bear market',d.indexOf('2021-12-31'),d.indexOf('2022-12-30')],['2023 · Rebound',d.indexOf('2022-12-30'),d.indexOf('2023-12-29')],['2020 · Covid shock',d.indexOf('2019-12-31'),d.indexOf('2020-12-31')]];
let sip=demo.sip,saleTax=demo.tax
let page=0,period=0,unit='INR',fee=10,focusKey=defaultStrategy.fund,comp='cash70',draw=false,rows=[],a=C,b=E,mode=defaultStrategy.cash,reserve=-1,rate=0,cashUnit='INR',start=[...demo.holdings],total=start.reduce((x,y)=>x+y,0),whole=demo.portfolio,chosen,other
const sum=xs=>xs.reduce((t,x)=>t+x,0),pct=(v,n=2)=>v==null||!Number.isFinite(v)?'—':(100*v).toFixed(n)+'%', rupees=x=>'₹'+x.toLocaleString('en-IN',{maximumFractionDigits:2}), fmt=i=>new Date(d[i]+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const money=x=>unit==='USD'?'$'+(x*total/fx[a]).toLocaleString('en-US',{maximumFractionDigits:0}):x*total>=1e7?'₹'+(x*total/1e7).toFixed(2)+' cr':x*total>=1e5?'₹'+(x*total/1e5).toFixed(2)+' lakh':rupees(x*total);
const currencyAmount=(x,lo)=>unit==='USD'?'$'+(x*total/fx[lo]).toLocaleString('en-US',{maximumFractionDigits:0}):rupees(Math.round(x*total))
const baseline=()=>start.map(x=>x/total)
const $=k=>document.getElementById(k),colors=['#007b6a','#476abb','#b56421','#9253a5'],fundColors=['#67dcb8','#8eadff','#ffb178','#aebfc4'],tick=['QQQ','QLD','TQQQ','Cash']
let cap=3
const storeKey='nasdaqLab.demo.v4',legacyKey='nasdaqLab.demo.v3'
function persist(){
 try{localStorage.setItem(storeKey,JSON.stringify({start,whole,cap,fee,sip,saleTax,focusKey,mode,reserve,rate,cashUnit,unit,period}))}
 catch(e){$('saveNote').textContent='Browser storage blocked. Settings will last for this tab only.'}
}
function restore(){
 try{
 const current=localStorage.getItem(storeKey)
 const saved=current??localStorage.getItem(legacyKey)??localStorage.getItem('nasdaqLab.demo.v2')??localStorage.getItem('nasdaqLab.demo.v1')
 const v=JSON.parse(saved)
 if(!v||!Array.isArray(v.start)||v.start.length!==4||!v.start.every(n=>Number.isFinite(n)&&n>=0&&n<=1e12)||!sum(v.start))return
 if(![1,2,3].includes(v.cap)||!(all.includes(v.focusKey)||Object.hasOwn(mixes,v.focusKey))||!['fixed','adaptive','none','risk','exit','buy','drift'].includes(v.mode)||![v.unit,v.cashUnit].every(x=>['INR','USD'].includes(x)))return
 if(![v.fee,v.rate,v.reserve,v.period].every(Number.isFinite)||v.fee<0||v.fee>500||v.rate<0||v.rate>30||v.reserve< -1||v.reserve>100||!periods[v.period])return
 ;({start,cap,fee,focusKey,mode,reserve,rate,cashUnit,unit,period}=v);total=roundMoney(sum(start))
 if(period<2)compareYears=period===0?5:10
 if(Number.isFinite(v.sip)&&v.sip>=0&&v.sip<=1e9)sip=v.sip
 if(Number.isFinite(v.saleTax)&&v.saleTax>=0&&v.saleTax<=95)saleTax=v.saleTax
 comp=focusKey==='growth'?'cash70':focusKey==='cash70'?'growth':'unchanged'
 if(!selected()){
  chooseStrategy(defaultStrategy.id)
  $('migration').hidden=false
 }
 whole=Number.isFinite(v.whole)&&v.whole>=total?v.whole:Math.max(total,demo.portfolio)
 }catch(e){}
}
function resetAll(){
 start=[...demo.holdings];total=sum(start);whole=demo.portfolio;sip=demo.sip;saleTax=demo.tax;chooseStrategy(defaultStrategy.id);reserve=-1;rate=0;fee=10;period=0;compareYears=5;comp='cash70';unit='INR';cashUnit='INR';draw=false;page=0;cap=3;go(0)
}
const roundMoney=x=>Math.round(x*100)/100
function edit(){
 $('balances').innerHTML=start.map((v,i)=>'<label>'+tick[i]+' · ₹<input required min="0" max="1000000000000" type="number" step="0.01" value="'+v+'"></label>').join('')
 $('whole').value=whole;preview();$('cu').value=cashUnit;$('unit').value=unit;$('fee').value=+(fee/100).toFixed(3);$('rate').value=rate
 $('sip').value=sip;$('saleTax').value=saleTax
 $('fundLimit').value=cap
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
 sip=+$('sip').value;saleTax=+$('saleTax').value
 cap=+$('fundLimit').value;start=entry();total=amount;cashUnit=$('cu').value;unit=$('unit').value;fee=100*+$('fee').value;rate=+$('rate').value;$('settings').close();render()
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
 const assumptions=[mixes[s.fund]?'No rebalancing':s.cash==='exit'?'0% or 100% cash':'10–100% cash',s.fund==='QLD'?Math.min(cap,2)+'× while invested':cap+'× limit',rupees(sip)+' monthly SIP',saleTax+'% tax on gains'].join(' · ')
 return `<div class="row title"><div><h1>${page===0&&mixes[s.fund]?'Starting allocation':['Current vs target','Backtest','','Strategy history'][page]}</h1>
 <p class="muted">${page===0?'Only the experiment is included in the changes below.':'Experiment only · '+unit+' returns · '+cashUnit+' cash at '+rate+'% · '+(fee/100).toFixed(3)+'% per full switch'}</p></div><button class="apply" onclick="edit()">Edit portfolio</button></div>
 ${scopeBar()}<section class="panel config">
 ${select('Strategy',strategyOptions(),s.id,'chooseStrategy(this.value)')}
 <div><b>${s.summary}</b><div class="muted">${assumptions}</div></div>
 <a href="#strategies">Compare all five →</a></section>`
}
function scopeBar(){
 const fraction=total/whole, item=(label,amount,note)=>'<div><small>'+label+'</small><b>'+rupees(amount)+'</b><span>'+note+'</span></div>'
 return '<section class="panel scope">'+item('Total portfolio',whole,'Starting value in INR')+item('Nasdaq experiment',total,pct(fraction,1)+' of portfolio')+item('Outside strategy',whole-total,pct(1-fraction,1)+' excluded from trades')+'</section>'
}
function combinedPanel(z){
 const outside=whole-total,opening=total/(unit==='USD'?fx[a]:1)
 const inr=val=>val*opening*(unit==='USD'?fx[b]:1)
 const contributions=total+(z.flows.length-1)*sip
 const wide=combined(z.balances,whole,total,a,b,unit,sip)
 const flows=z.flows.map(([i],j)=>[i,j?sip:total])
 const netRate=extra=>xirr([[a,total+extra],...flows.slice(1)],b,inr(z.net)+extra)
 return `<section class="panel impact"><h2>Impact on the full portfolio</h2><p class="muted">SIPs are new money. The other ${rupees(outside)} stays constant in INR outside the experiment.</p>
 ${table(['Scope','Contributed','Held value','After sale','Net XIRR','Worst fall'],[0,outside].map((extra,i)=>tr([i?'Total portfolio':'Experiment',rupees(contributions+extra),rupees(inr(z.end)+extra),rupees(inr(z.net)+extra),pct(netRate(extra)),pct(i?wide.loss:wide.expLoss)])).join(''))}</section>`
}
function depositPlan(){
 const s=selected(),weights=target(s.fund,s.cash,E)
 const invested=weights.map((v,j)=>tr([tick[j],rupees(start[j]),rupees(total*v),rupees(sip*v)]))
 return `<section class="panel plan"><div class="row"><h2>Starting mix and monthly purchases</h2><span class="pill">No rebalancing</span></div>
 ${table(['Asset','Entered now','Model start','Each SIP'],invested.join(''))}
 <p class="muted">The backtest starts with ${rupees(total)} already split as shown. The SIP adds ${rupees(sip)} each month. The mix can drift as prices change. There is no instruction to sell existing holdings.</p>
 ${cap<3?'<p class="notice">Your '+cap+'× fund limit redirects higher multiples to '+tick[cap-1]+'.</p>':''}</section>
 <div class="row historyBanner"><b>${s.name} · ${saleTax}% assumed tax on gains when sold</b><button class="apply" onclick="go(3)">View allocation history →</button></div>
 ${comparisonTable()}`
}
function plan(){
 if(mixes[focusKey])return depositPlan()
 const goal=target(focusKey,mode,E),weights=baseline(),diff=goal.map((w,i)=>w*total-start[i]),turn=sum(diff.map(Math.abs))/2
 const current=R[focusKey],j=current.signal(E),f=tick[Math.min(cap,+current.h[E])-1],exposure=goal[0]+2*goal[1]+3*goal[2]
 const leading=goal[3]===1?'Cash only':pct(1-goal[3],1)+' '+f+' · '+pct(goal[3],1)+' cash'
 const market=(label,value,note)=>'<div><small>'+label+'</small><b>'+value+'</b><span>'+note+'</span></div>'
 const benchmark=(ndx[E]/ndx[E-1]-1)
 const time=current.pace==='Hold'?'Monthly cash check · '+fmt(prevMonth[E]):current.pace+' ETF signal · '+fmt(j)
 return `<div class="portfolio"><section class="panel hero"><div class="row"><small>Current holdings</small><button onclick="edit()">Edit balances</button></div>
 <div class="big">${rupees(total)}</div><div class="bar">${weights.map((w,i)=>w?'<i style="background:'+fundColors[i]+';width:'+100*w+'%"></i>':'').join('')}</div>
 <div class="weights">${start.map((x,i)=>'<div><span><i class="dot" style="background:'+fundColors[i]+'"></i>'+tick[i]+' · '+pct(weights[i],1)+'</span><b>'+rupees(x)+'</b></div>').join('')}</div></section>
 <section class="panel plan"><div class="row"><h2>Target & changes</h2><span class="pill">${turn<.005?'At target':'Rebalance preview'}</span></div>
 ${table(['Holding','Current','Target','Model action'],goal.map((x,i)=>tr([tick[i],rupees(start[i])+'<small>'+pct(weights[i],1)+'</small>',rupees(x*total)+'<small>'+pct(x,1)+'</small>',actionLabel(diff[i],i)])).join(''))}
 <div class="row moveSummary"><span>Amount to move <b>${rupees(turn)}</b></span><span>Estimated cost <b>${rupees(turn*fee/10000)}</b></span></div><p class="muted">${leading} · ${exposure.toFixed(2)}× target exposure · Before costs. The model assumes zero opening gains. No orders placed.</p></section></div>
 <div class="row historyBanner"><div><b>${selected().name}</b><div class="muted">${time} · Scheduled target as of ${fmt(E)}</div></div><button class="apply" onclick="go(3)">View allocation history →</button></div>
 ${cashPanel(E)}
 <div class="panel market">${market('Nasdaq-100',price(ndx[E]),(benchmark>0?'+':'')+pct(benchmark)+' since prior close')}${market('From closing peak',pct(-dip[E]),price(peak[E])+' high')}${market('21-day volatility',pct(vols[21][E]),'Annualized at last close')}${market('200-day average',price(avg[200][E]),'Index '+pct(Math.abs(ndx[E]/avg[200][E]-1))+(ndx[E]>avg[200][E]?' above':' below'))}</div>
 <section class="panel"><h2>Why this allocation?</h2>
 <p>${inspectRule(focusKey,E)}. ${goal[3]===1?'The monthly cash exit overrides the ETF signal.':'The cash rule leaves '+pct(1-goal[3],0)+' invested.'}</p>
 <details><summary>How the ETF is chosen</summary><p>${fundExplanation(selected())}</p></details></section>
 <div class="row title"><h2>Experiment performance</h2><button onclick="go(1)">Explore backtest →</button></div>${comparisonTable()}`
}
function backtest(z,m){
 const kpi=(s,v,n)=>'<div><small>'+s+'</small><strong>'+v+'</strong><span>'+n+'</span></div>'
 const value=x=>currencyAmount(x,a)
 return `<div class="panel kpis">
 ${kpi('After sale',money(z.net),'Contributed '+money(z.paid))}
 ${kpi('Net XIRR',pct(z.netXirr),'Annualized after sale')}
 ${kpi('Worst fall',pct(z.maxdd),z.low?fmt(a+z.low):'No loss')}
 ${kpi('Ending cash',pct(z.weights[3],1),'Average '+pct(z.alloc[3],1))}</div>
 <section class="panel"><div class="row"><h2>${z.name}</h2>${select('Chart',[['g','Balance with SIP'],['d','Drawdown']],draw?'d':'g',"draw=this.value==='d'")}</div>
 <div class="legend">${[z,m].map((item,i)=>legend(i,item.name+' &nbsp; '+(draw?pct(item.maxdd):money(item.end)))).join('')}</div>
 <div class="chart"><canvas id="chart" aria-label="Daily balance or flow-adjusted drawdown"></canvas><div id="tip" class="tip" hidden></div></div>
 <div class="muted">${fmt(a)} – ${fmt(b)} · ${unit} · ${draw?'Deposits are excluded from the return series.':'Balance as a multiple of the starting amount, including SIPs. Log scale.'} The chart stops before a final sale.</div></section>
 <section class="panel ledger"><div class="row"><h2>Where the money went</h2><button onclick="go(3)">View history →</button></div>
 <p class="muted">${rupees(total)} to start · ${z.flows.length-1} monthly deposits of ${rupees(sip)} · ${saleTax}% tax on positive realized gains</p>
 ${table(['Experiment',z.name,m.name],[
 ['Contributions',r=>value(r.paid)],['Switch fees paid',r=>value(r.fees)],['Tax paid during test',r=>value(r.taxes)],
 ['Held value',r=>value(r.end)],['XIRR while held',r=>pct(r.xirr)],['Tax if sold',r=>value(r.exitTax)],['Cost to sell',r=>value(r.exitCost)],
 ['After sale',r=>'<b>'+value(r.net)+'</b>'],['Net profit',r=>value(r.net-r.paid)],['Net XIRR',r=>'<b>'+pct(r.netXirr)+'</b>']
 ].map(([label,read])=>tr([label,read(z),read(m)])).join(''))}
 <p class="muted">Held value already reflects trading taxes and fees. Selling all ETFs at the last close is a separate estimate. <a href="#method">Tax and SIP assumptions</a></p>
 <h3>Weights before a final sale</h3>
 ${table(['Strategy',...tick],[z,m].map(r=>tr([r.name,...r.weights.map(v=>pct(v,1))])).join(''))}</section>
 ${combinedPanel(z)}${comparisonTable()}`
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
 $('controls').innerHTML+='<div class="filters">'+select('Period',periods.map((x,i)=>[i,x[0]]),period,'period=+this.value;if(period<2)compareYears=period===0?5:10')+(page===1?select('Compare with',options,comp,'comp=this.value'):'')+select('Report in',[['INR','INR'],['USD','USD']],unit,'unit=this.value')+'</div>'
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
 other=comp==='unchanged'?simulate('unchanged','none',a,b,false,cap,false,{sip,tax:saleTax}):replay(strategies.find(s=>s.id===comp),a,b)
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
 $('fundNote').textContent='Adjusted closes include distributions and fund expenses. INR adds the USD/INR change. Single investment only. SIPs, trading costs and taxes apply in the strategy backtests.'+(paths[0].cagr==null?' CAGR is omitted for periods under one year.':'')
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
 if(mixes[k])return 'No rebalancing · Start and SIP split '+target(k,'drift',i).map(v=>pct(v,0)).join(' / ')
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
function cashDecision(i){
 if(mode==='adaptive')return adaptive[i]
 const m=prevMonth[i],cash=db.defensive[i]-1,weak=ndx[m]<=avg[200][m],vol=vols[21][m]
 const reason=cash?'Weak trend and high volatility':weak?'Volatility below 25%':'Index above its 200-day average'
 return {m,cash,reason,weak,vol}
}
function explainCash(i){
 if(mixes[focusKey])return 'Cash share of each deposit'
 const {m,reason,vol,pe}=cashDecision(i)
 return fmt(m)+' · '+reason+' · Nasdaq-100 '+price(ndx[m])+' vs 200-day average '+price(avg[200][m])+' · 21-day volatility '+pct(vol)+(mode==='adaptive'?' · Estimated P/E '+peLabel(pe):'')
}
function precise(v){
 return unit==='INR'?rupees(v):'$'+v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
}
const timelineRows=()=>chosen.history.filter(r=>timelineState.filter==='all'||(timelineState.filter==='reviews'?r.review||r.i===b:r.trade))
function historyView(){
 return `<section class="panel">
 <div class="row"><h2>${chosen.name} · Allocation history</h2><span class="muted">${fmt(a)} – ${fmt(b)}</span></div>
 <p class="muted">Select a date to see the deposit, trades and tax. Holdings are shown before any hypothetical final sale.</p>
 <div class="row"><div class="legend">${tick.map((s,i)=>'<span><i class="dot" style="background:'+timelineInk[i]+'"></i>'+s+'</span>').join('')}</div><div class="muted">${chosen.history.length.toLocaleString('en-US')} trading days · ${chosen.log.length} trades or deposits</div></div>
 <div class="traceWrap"><canvas id="traceChart" aria-label="Daily closing weights. Choose a day or use the arrow keys." tabindex="0"></canvas><div id="traceMarker"></div></div>
 <div class="row traceControls"><button id="olderTrade" onclick="stepTrade(-1)">← Previous trade</button><div class="row"><button id="olderDay" aria-label="Previous session" onclick="chooseDay(timelineState.date-1)">‹</button><input aria-label="Trading date" id="traceDate" type="date" min="${d[a]}" max="${d[b]}" onchange="pickDate(this)"><button id="newerDay" aria-label="Next session" onclick="chooseDay(timelineState.date+1)">›</button></div><button id="newerTrade" onclick="stepTrade(1)">Next trade →</button></div>
 <p id="traceHint" class="muted">Choose any point on the chart or enter a date. Non-trading days use the previous close.</p>
 <div id="dayInfo"></div></section>
 ${!mixes[focusKey]?cashEvents():''}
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
 let msg=mixes[focusKey]?(i===a?'The experiment starts in the selected split.':r.deposit?'New money follows the split. No existing units sold.':'No rebalancing. Weights drift with prices.'):i===b?'The last close only values the holdings. No terminal trade is assumed.':i===a?'The simulation starts from your entered balances and applies the existing rule.':r.trade?'The simulation reset the holdings to the target weights.':r.review?'The review required no trade. Holdings reflect market moves.':'No review or trade. Prices and any cash yield changed the balance.'
 $('dayInfo').innerHTML=`<div class="row"><h3>${fmt(i)} · ${r.kind}</h3><b>${precise(r.value)} after costs</b></div>
 ${table(['Holding','Before','Net change','After','Weight'],tick.map((name,j)=>tr(['<i class="dot" style="background:'+timelineInk[j]+'"></i>'+name,precise(r.prev[j]),change(r.after[j]-r.prev[j],j),precise(r.after[j]),pct(r.weights[j])])).join(''))}
 <p class="mini">${msg} SIP <b>${precise(r.deposit)}</b> · Switch fee <b>${precise(r.cost)}</b> · Taxable gain <b>${precise(r.gain)}</b> · Tax <b>${precise(r.tax)}</b>.</p>
 <div class="signal daySignals"><div><small>Fund signal</small><p>${inspectRule(focusKey,i)}</p></div><div><small>Cash policy</small><p>${explainCash(i)} → ${pct(r.goal[3],1)} ${mixes[focusKey]?'of new money':'cash target'}</p></div></div>`
 moveMarker()
 document.querySelectorAll('[data-day]').forEach(el=>el.classList.toggle('active',+el.dataset.day===i))
}
function historyTable(){
 const list=timelineRows().reverse(),size=24,pages=Math.max(1,Math.ceil(list.length/size))
 timelineState.page=Math.max(0,Math.min(pages-1,timelineState.page))
 let offset=timelineState.page*size
 const body=list.slice(offset,offset+size).map(r=>'<tr data-day="'+r.i+'" class="'+(r.i===timelineState.date?'active':'')+'" onclick="chooseDay('+r.i+');$(\'dayInfo\').scrollIntoView({block:\'center\'})"><td><button>'+fmt(r.i)+'</button></td>'+[r.kind,...r.weights.map(w=>pct(w,1)),precise(r.deposit),precise(r.tax),precise(r.value)].map(cell).join('')+'</tr>').join('')
 $('historyRows').innerHTML=body?table(['Close','Event',...tick,'SIP','Tax','Balance'],body)+'<div class="row pager"><button onclick="timelineState.page--;historyTable()" '+(offset?'':'disabled')+'>Newer</button><span>'+(offset+1)+'–'+Math.min(offset+size,list.length)+' of '+list.length+'</span><button onclick="timelineState.page++;historyTable()" '+(timelineState.page+1>=pages?'disabled':'')+'>Older</button></div>':'<p>No trades in this period.</p>'
}
function downloadHistory(){
 const lines=[['close','event','strategy','cash_policy','fund_cap','currency','signal_date','fund_signal','cash_signal','cash_target_or_deposit_pct','total_before','sip','moved','cost','taxable_gain','tax_paid','total_after',...tick.flatMap(t=>['before_'+t,'net_change_'+t,'after_'+t,'weight_pct_'+t])]]
 for(const r of timelineRows()){
  lines.push([d[r.i],r.kind,chosen.name,mode,cap,unit,r.signal==null?'':d[r.signal],inspectRule(focusKey,r.i),explainCash(r.i),100*r.goal[3],r.pre,r.deposit,r.turn*r.pre,r.cost,r.gain,r.tax,r.value,...tick.flatMap((t,j)=>[r.prev[j],r.after[j]-r.prev[j],r.after[j],100*r.weights[j]])])
 }
 const csv=lines.map(row=>row.map(v=>typeof v==='number'?v.toFixed(6):'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));link.download=focusKey+'-'+mode+'-'+timelineState.filter+'-history.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}

function peLabel(v){return Number.isFinite(v)?v.toFixed(2)+'×':'Unavailable · skipped'}
function cashPanel(i){
 const {m,reason,cash,vol,pe,weak}=cashDecision(i)
 if(mode==='exit')return `<section class="panel adaptive"><div class="row"><h2>Monthly exit check · ${pct(cash,0)} cash</h2><button class="reset" onclick="go(3);$('cashEvents').scrollIntoView()">Explore cash changes →</button></div>
 <p>${explainCash(i)}</p><p class="muted">${cashExplanation(selected())} This decision applies from ${fmt(m+1)}.</p></section>`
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
 const changes=chosen.history.filter(r=>r.i<b&&(r.i===a||r.goal[3]!==cashDecision(r.i-1).cash))
 return `<section class="panel" id="cashEvents"><div class="row"><h2>Cash target changes</h2><span class="pill">${changes.length-1} changes after entry</span></div>
 <p class="muted">Select a date to inspect the holdings above. These are model targets. Weights can drift between reviews.</p>
 ${table(['Trade date','Cash target','Reason','Signal close','Volatility',...(mode==='adaptive'?['Est. P/E']:[])],changes.reverse().map(r=>{
  const {m,cash,reason,vol,pe}=cashDecision(r.i)
  const last=r.i===a?'Entry':pct(cashDecision(r.i-1).cash,0)
  return tr(['<button class="link" data-cash-day="'+r.i+'" onclick="chooseDay('+r.i+');$(\'dayInfo\').scrollIntoView({block:\'center\'})">'+fmt(r.i)+'</button>',last+' → '+pct(cash,0),reason,fmt(m),pct(vol),...(mode==='adaptive'?[peLabel(pe)]:[])])
 }).join(''))}</section>`
}
window.onresize=()=>{if(page===3)drawTrace();if(page===1)chart(chosen,other);if(page===5){paintHeat();updateFunds()}}
const fromHash=()=>location.hash==='#guide'?2:tabOrder.find(t=>location.hash==='#'+t[2])?.[0]??5
page=fromHash()
window.addEventListener('hashchange',()=>go(fromHash()))

restore()
try{if(sessionStorage.getItem('marketUpdate')){$('status').textContent='Market data checked. Latest saved close is '+fmt(E)+'.';sessionStorage.removeItem('marketUpdate')}}catch(e){}
stamp();render()
