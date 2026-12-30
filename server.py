"""Local end-of-day portfolio app. Standard Python 3.9+, curl, no credentials."""
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import json,subprocess,math,os,threading,sys,webbrowser
ROOT=Path(__file__).resolve().parent
PORT=8763
LOCAL=f'127.0.0.1:{PORT}'
NY=ZoneInfo('America/New_York')
DATA=ROOT/'prices.json'
LOCK=threading.Lock()
def fetch(sym):
    code={'NDX':'%5ENDX','INR':'INR=X'}.get(sym,sym)
    end=int(datetime.now(timezone.utc).timestamp())
    url=f'https://query1.finance.yahoo.com/v8/finance/chart/{code}?period1=1262304000&period2={end}&interval=1d&events=div%2Csplits'
    raw=subprocess.check_output(['curl','-fsS','--max-time','27','--compressed','-A','Mozilla/5.0',url],stderr=subprocess.PIPE)
    obj=json.loads(raw)['chart']['result'][0]
    if obj['meta']['symbol']!={'NDX':'^NDX','INR':'INR=X'}.get(sym,sym): raise ValueError('Unexpected symbol')
    tz=ZoneInfo(obj['meta']['exchangeTimezoneName'])
    prices=obj['indicators']['adjclose'][0]['adjclose'] if sym not in ['NDX','INR'] else obj['indicators']['quote'][0]['close']
    result={}
    for stamp,p in zip(obj['timestamp'],prices):
        if p and math.isfinite(p) and p>0:
            result[datetime.fromtimestamp(stamp,tz).date().isoformat()]=p
    return result
def refresh():
    now=datetime.now(NY)
    end=(now.date()-timedelta(days=int(now.hour<18))).isoformat()
    with ThreadPoolExecutor(4) as pool:ndx,q,l,t,fx=pool.map(fetch,['NDX','QQQ','QLD','TQQQ','INR'])
    rows=[]; lastFX=None
    for date,value in sorted(ndx.items()):
        if not '2010-03-01'<=date<=end:continue
        if date not in q or date not in l or date not in t:raise ValueError('Incomplete ETF prices')
        if date in fx:lastFX=date
        if not lastFX or (datetime.fromisoformat(date)-datetime.fromisoformat(lastFX)).days>5:raise ValueError('FX gap')
        rows.append([date,value,q[date],l[date],t[date],fx[lastFX]])
    if len(rows)<4100 or rows[-1][0]<'2026-12-28':raise ValueError('Short data history')
    if DATA.exists():
        old=json.loads(DATA.read_text())['rows']
        if not set(z[0] for z in old).issubset(z[0] for z in rows):raise ValueError('Missing prior trading dates')
    for x,y in zip(rows,rows[1:]):
        if (datetime.fromisoformat(y[0])-datetime.fromisoformat(x[0])).days>6:raise ValueError('Market data gap')
        if any(abs(y[i]/x[i]-1)>limit for i,limit in enumerate([0,.22,.23,.46,.68,.12]) if i):raise ValueError('Unusual price change')
    bundle={'rows':rows,'checked':now.isoformat(timespec='seconds'),'fxDate':lastFX}
    tmp=DATA.with_suffix('.tmp')
    tmp.write_text(json.dumps(bundle,separators=(',',':'),allow_nan=False))
    tmp.replace(DATA)
    return bundle
def html():
    page=(ROOT/'index.html').read_text()
    for key,file in [('STYLE','style.css'),('HISTORY','prices.json'),('RULES','shortlist.json'),('ENGINE','engine.js'),('APP','app.js')]:
        page=page.replace('@@'+key+'@@',(ROOT/file).read_text())
    return page.encode()
class Handler(BaseHTTPRequestHandler):
    def send(self,data,status=200,mime='application/json'):
        self.send_response(status);self.send_header('Content-Type',mime)
        self.send_header('Cache-Control','no-store');self.send_header('X-Frame-Options','DENY')
        self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
    def do_GET(self):
        if self.headers.get('Host')!=LOCAL:return self.send(b'',403)
        if self.path=='/':return self.send(html(),200,'text/html; charset=utf-8')
        if self.path=='/health':return self.send(b'{"app":"nasdaq-lab-v1"}')
        self.send(b'',404)
    def do_POST(self):
        if self.path!='/refresh' or self.headers.get('Host')!=LOCAL or self.headers.get('Origin')!='http://'+LOCAL or self.headers.get('X-Market-Update')!='1':return self.send(b'',403)
        if not LOCK.acquire(False):return self.send(b'{}',409)
        try:self.send(json.dumps(refresh()).encode())
        except Exception as e:
            print('Refresh failed',type(e).__name__,str(e)[:180])
            self.send(b'{"error":"Refresh unavailable. Last complete data retained."}',503)
        finally:LOCK.release()
if __name__=='__main__':
    if '--fetch' in sys.argv:
        print(refresh()['rows'][-1])
    elif '--export' in sys.argv:
        (ROOT.parent/'Nasdaq-Lab-Offline.html').write_bytes(html())
    else:
        try:app=ThreadingHTTPServer(('127.0.0.1',PORT),Handler)
        except OSError:
            from urllib.request import urlopen
            if urlopen('http://'+LOCAL+'/health',timeout=2).read()!=b'{"app":"nasdaq-lab-v1"}':raise
            if '--open' in sys.argv:webbrowser.open('http://'+LOCAL)
            sys.exit(0)
        print('Nasdaq Lab on http://'+LOCAL,flush=True)
        if '--open' in sys.argv:webbrowser.open('http://'+LOCAL)
        app.serve_forever()
