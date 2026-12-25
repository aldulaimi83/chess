import numpy as np, json, sys, random, subprocess
from scipy.signal import lfilter, butter, sosfilt, fftconvolve
SR=44100; rng=np.random.default_rng(7); cache={}
def memo(f):
    def g(*a):
        k=(f.__name__,)+a
        if k not in cache: cache[k]=f(*a)
        return cache[k]
    return g
hz=lambda m:440*2**((m-69)/12)
T=lambda d:np.arange(int(d*SR))/SR
def flt(x,lo=None,hi=None,o=2):
    if lo and hi: s=butter(o,[lo,hi],'band',fs=SR,output='sos')
    elif lo: s=butter(o,lo,'high',fs=SR,output='sos')
    else: s=butter(o,hi,'low',fs=SR,output='sos')
    return sosfilt(s,x)
def fade(x,a=.002,r=.01):
    n=int(a*SR);m=int(r*SR);x=x.copy();x[:n]*=np.linspace(0,1,n);x[-m:]*=np.linspace(1,0,m);return x
@memo
def kick():
    t=T(.42);f=46+130*np.exp(-t*38);return fade(np.tanh(1.8*np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*8.5))+.25*flt(rng.normal(size=t.size),2000)*np.exp(-t*300),.0005)
@memo
def dum():
    t=T(.55);f=72+70*np.exp(-t*30);b=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*8)+.35*np.sin(2*np.pi*158*t)*np.exp(-t*16);return fade(b+.3*flt(rng.normal(size=t.size),150,900)*np.exp(-t*45),.0008)
@memo
def tek(h=0):
    t=T(.22);n=flt(rng.normal(size=t.size),1800+h*900,7500);r=sum(np.sin(2*np.pi*f*(1+h*.12)*t+p)*np.exp(-t*d)*a for f,d,a,p in[(520,38,.5,0),(1130,48,.55,1),(1890,60,.4,2),(2760,75,.3,3)]);return fade(.75*n*np.exp(-t*70)+r*.8,.0004)
@memo
def riq(l=0):
    t=T(.16 if not l else .4);r=sum(np.sin(2*np.pi*f*t+f) for f in(6120,7430,8350,9810,11240))*.13;return fade((flt(rng.normal(size=t.size),6500)*.5+r)*np.exp(-t*(42 if not l else 13)),.001)
@memo
def clap():
    t=T(.3);e=sum(np.where(t>=o,np.exp(-(t-o)*(170 if i<3 else 20)),0) for i,o in enumerate((0,.011,.022,.03)));return fade(flt(rng.normal(size=t.size),900,5200)*e*.6,.0005)
def harm(f,n,amp,t,ph=0): 
    x=np.zeros_like(t)
    for k in range(1,n+1):
        if k*f>15000: break
        x+=amp(k)*np.sin(2*np.pi*k*f*t+ph*k)
    return x
@memo
def bass(m,d):
    f=hz(m);t=T(d+.06);x=np.zeros_like(t)
    for k in range(1,26): x+=np.sin(2*np.pi*k*f*t)/k*np.exp(-np.maximum(0,k-2)*(.05+t*1.5))
    return fade(np.tanh(1.5*(x*.7+.6*np.sin(2*np.pi*f*t)))*np.exp(-t*1.4),.004,.05)
def ks(f,d,bright,g):
    t=T(d);N=int(SR/f);r=rng.uniform(-1,1,N);r=lfilter([bright],[1,-(1-bright)],r);r-=r.mean();x=np.zeros(t.size+N*2);x[:N]=r;a=np.zeros(N+2);a[0]=1;a[N]=-g*.5;a[N+1]=-g*.5;y=lfilter([1],a,x);q=f/(SR/(N+.5));return np.interp(np.arange(t.size)*q,np.arange(y.size),y,right=0)
@memo
def oud(m,d):
    f=hz(m);L=max(.5,d+.35);x=ks(f,L,.42,.994)+.8*ks(f*1.0025,L,.36,.993);t=T(L)[:x.size];x+=.5*flt(x,180,420);x/=np.abs(x).max()+1e-9;return fade(x*np.where(t<d+.05,1,np.exp(-(t-d-.05)*9)),.001,.05)
@memo
def qanun(m,d):
    f=hz(m);L=max(.7,d+.4);x=ks(f,L,.85,.997)+ks(f*1.003,L,.8,.997)+.6*ks(f*.998,L,.9,.996);x/=np.abs(x).max()+1e-9;return fade(x,.0008,.12)
@memo
def lead(m,d,cut):
    L=d+.09;t=T(L);v=1+.0045*np.sin(2*np.pi*5.4*t)*np.clip((t-.14)*5,0,1);sl=2**(-.7*np.exp(-t*55)/12);x=np.zeros_like(t);f=hz(m)
    for det,a in((-.007,.7),(-.003,.9),(0,1),(.0035,.9),(.0075,.7)):
        ph=2*np.pi*np.cumsum(f*(1+det)*v*sl)/SR+rng.uniform(0,6)
        for k in range(1,28):
            if k*f>14000: break
            x+=a*np.sin(k*ph)/k*np.exp(-max(0,k*f/cut-1)*(1.2+1.2*t/L))
    e=np.clip(t/.008,0,1)*np.where(t<d,.75+.25*np.exp(-t*7),(.75+.25*np.exp(-d*7))*np.exp(-(t-d)*45));return fade(np.tanh(x*.42)*e,.002,.02)
@memo
def nay(m,d):
    L=d+.2;t=T(L);f=hz(m);v=1+.008*np.sin(2*np.pi*4.8*t)*np.clip((t-.2)*3,0,1);ph=2*np.pi*np.cumsum(f*v*2**(-.5*np.exp(-t*22)/12))/SR;x=np.sin(ph)+.32*np.sin(2*ph)+.16*np.sin(3*ph)+.05*np.sin(4*ph)+.13*flt(rng.normal(size=t.size),f*.9,min(9000,f*4));return fade(x*np.clip(t/.05,0,1)*np.where(t<d,1,np.exp(-(t-d)*22)),.004,.04)
@memo
def pad(ms,d):
    t=T(d+1.0);x=np.zeros((2,t.size))
    for m in ms:
        for c in(0,1):
            for det in(-.004,.0015,.005):
                f=hz(m)*(1+det*(1 if c else -1));x[c]+=harm(f,12,lambda k:np.exp(-k*.38)/k**.5,t,rng.uniform(0,6))
    return x*(np.clip(t/.5,0,1)*np.where(t<d,1,np.exp(-(t-d)*4)))/len(ms)*.25
def ir(d,seed):
    r=np.random.default_rng(seed);t=T(d);x=r.normal(size=t.size)*np.exp(-t*6.9/d);x=flt(x,250,6500);x[:int(.012*SR)]=0;return x/np.sqrt((x**2).sum())
MAQ=dict(maqsum=('D.T...T.D...T...','D.TkT.TkD.k.T.k.'),saidi=('D.T...D.D...T...','D.TkT.DkD.k.T.kk'),malfuf=('D..T..T.D..T..T.','DkkTkkTkDkkTkkTk'),baladi=('D.D...T.D...T...','D.DkT.TkD.kkT.kk'),ayoub=('D..kD.T.D..kD.T.','DkkkD.TkDkkkD.Tk'))
# motifs: 2 bars of (step, degree, length)
SONGS=[
 dict(id='lantern',name='Lantern Walk',by='Hijaz · 96 BPM',bpm=96,root=62,sc=[0,1,4,5,7,8,10],rh='maqsum',prog=[0,0,3,0],hue=.09,star=1,
  A=[(0,4,4),(4,3,2),(6,2,2),(8,3,4),(12,2,2),(14,1,2),(16,0,6),(24,1,2),(26,2,2),(28,1,4)],B=[(0,7,4),(4,6,2),(6,5,2),(8,4,6),(16,5,2),(18,4,2),(20,3,2),(22,2,2),(24,1,2),(26,2,2),(28,0,4)],
  C=[(0,4,3),(3,4,3),(6,5,2),(8,4,3),(11,3,3),(14,2,2),(16,3,3),(19,3,3),(22,2,2),(24,1,4),(28,0,4)]),
 dict(id='river',name='River of Neon',by='Nahawand · 112 BPM',bpm=112,root=57,sc=[0,2,3,5,7,8,11],rh='baladi',prog=[0,5,3,4],hue=.5,star=2,
  A=[(0,0,3),(3,2,3),(6,4,2),(8,7,6),(14,6,2),(16,5,3),(19,4,3),(22,3,2),(24,4,8)],B=[(0,9,3),(3,8,3),(6,7,2),(8,8,4),(12,7,2),(14,6,2),(16,7,3),(19,5,3),(22,4,2),(24,2,4),(28,4,4)],
  C=[(0,7,2),(2,7,2),(4,9,2),(6,7,2),(8,8,3),(11,7,3),(14,6,2),(16,7,2),(18,5,2),(20,7,2),(22,4,2),(24,5,3),(27,4,3),(30,2,2)]),
 dict(id='souk',name='Thunder Souk',by='Kurd · 124 BPM',bpm=124,root=64,sc=[0,1,3,5,7,8,10],rh='malfuf',prog=[0,5,6,0],hue=.95,star=3,
  A=[(0,0,3),(3,0,3),(6,1,2),(8,2,3),(11,1,3),(14,0,2),(16,-1,3),(19,0,3),(22,2,2),(24,1,8)],B=[(0,4,3),(3,4,3),(6,5,2),(8,4,3),(11,3,3),(14,2,2),(16,3,3),(19,2,3),(22,1,2),(24,0,8)],
  C=[(0,7,3),(3,7,3),(6,7,2),(8,8,2),(10,7,2),(12,6,2),(14,5,2),(16,6,3),(19,6,3),(22,5,2),(24,4,2),(26,5,2),(28,4,2),(30,2,2)]),
 dict(id='carpet',name='Flying Carpet',by='Bayati · 136 BPM',bpm=136,root=62,sc=[0,1.5,3,5,7,8,10],rh='saidi',prog=[0,3,6,0],hue=.75,star=4,
  A=[(0,0,2),(2,1,2),(4,2,4),(8,3,2),(10,2,2),(12,1,4),(16,2,2),(18,1,2),(20,0,4),(24,-1,4),(28,0,4)],B=[(0,4,4),(4,5,2),(6,4,2),(8,3,4),(12,4,2),(14,3,2),(16,2,4),(20,3,2),(22,2,2),(24,1,4),(28,0,4)],
  C=[(0,7,2),(3,7,2),(6,7,2),(8,6,2),(10,7,2),(12,8,2),(14,7,2),(16,6,2),(19,6,2),(22,5,2),(24,4,2),(26,5,2),(28,4,2),(30,3,2)]),
 dict(id='heart',name='Heart of the Drum',by='Hijaz Kar · 150 BPM',bpm=150,root=60,sc=[0,1,4,5,7,8,11],rh='ayoub',prog=[0,0,1,0],hue=.02,star=5,
  A=[(0,0,4),(4,1,2),(6,2,6),(12,3,2),(14,2,2),(16,1,4),(20,2,2),(22,1,2),(24,0,8)],B=[(0,7,4),(4,8,2),(6,7,2),(8,6,2),(10,5,2),(12,4,4),(16,5,2),(18,4,2),(20,3,2),(22,2,2),(24,1,4),(28,2,4)],
  C=[(0,7,2),(2,8,2),(4,7,2),(6,6,2),(8,7,2),(10,5,2),(12,4,4),(16,5,2),(18,7,2),(20,5,2),(22,4,2),(24,2,2),(26,4,2),(28,1,2),(30,0,2)]),
]
FORM=[('intro',4),('verse',8),('build',4),('drop',8),('break',8),('build',4),('drop',16),('outro',4)]
def deg(s,d,o=0): n=len(s['sc']);return s['root']+s['sc'][d%n]+12*(d//n)+12*o
def song(s):
    st=60/s['bpm']/4;bar=16*st;lead_in=2.0;bars=sum(b for _,b in FORM);N=int((lead_in+bars*bar+4)*SR);B={k:np.zeros((2,N)) for k in('dr','ba','le','pa','fx')};snd={k:np.zeros((2,N)) for k in('a','b')};kicks=[];ev=[];R=random.Random(s['id'])
    def put(b,x,t,g=1,p=0,rv=0,dl=0):
        i=int(round(t*SR));x=np.atleast_2d(x);n=min(x.shape[1],N-i)
        if n<=0:return
        for c in(0,1):
            y=x[c%x.shape[0]][:n]*g*(np.cos((p+1)*np.pi/4) if c==0 else np.sin((p+1)*np.pi/4))*1.41;B[b][c,i:i+n]+=y
            if rv: snd['a'][c,i:i+n]+=y*rv
            if dl:
                for q,h in((3,.45),(6,.25),(9,.13)):
                    j=i+int(q*st*SR);m=min(n,N-j)
                    if m>0: B[b][(c+q)%2,j:j+m]+=y[:m]*h*dl
    pos=0;secs=[];di=0
    for name,nb in FORM:
        t0=lead_in+pos*bar;secs.append([name,round(t0,4),nb]);last=name=='drop' and nb==16
        for b in range(nb):
            tb=t0+b*bar;ab=pos+b;pr=s['prog'][(b//2)%4];phr=b%8;fill=(b%4==3)
            # drums
            simple,busy=MAQ[s['rh']];pt=busy if name in('verse','drop') and (b%2 or name=='drop') else simple
            if name=='build' and b>=2: pt='D.T.D.T.D.T.D.T.' if b==2 else 'TkTkTkTkTTTTTTTT'
            if fill and name in('verse','drop'): pt=pt[:8]+R.choice(['D.TkTkTk','TTkTTkTk','D.D.TkTT','TkTkD.TT'])
            if name=='break': pt='D.......T.....k.' if b<4 else simple
            if name=='outro' and b==3: pt='D'+'.'*15
            for i,c in enumerate(pt):
                if c=='.':continue
                t=tb+i*st+R.uniform(-.0015,.0015);a={'D':1,'T':.8,'k':.34}[c]
                if name=='build' and b==3: a*=.4+.6*i/15
                g=.62 if name in('intro','break','outro') else .8
                put('dr',dum() if c=='D' else tek(0 if c=='T' else 1),t,a*g,-.12 if c=='D' else (.22 if c=='T' else -.3),.16)
                if c!='k': ev.append((ab*16+i,c,1.0 if c=='D' else .8,None,name,b,0))
            if name=='drop' or (name=='verse' and b>=4) :
                for i in(0,4,8,12): put('dr',kick(),tb+i*st,.95 if name=='drop' else .6);kicks.append(tb+i*st)
            if name=='build':
                for i in range(0,16,4 if b<2 else 2 if b==2 else 1): put('dr',kick() if b<2 else clap(),tb+i*st,.5 if b<2 else .18+.4*(i/16));
            if name=='drop':
                for i in(4,12): put('dr',clap(),tb+i*st,.55,0,.25)
            if name in('verse','drop','intro','outro'):
                for i in range(0,16,2 if name!='drop' else 1): put('dr',riq(1 if i%8==4 else 0),tb+i*st,(.3 if i%4==2 else .16)*(.7 if name in('intro','outro') else 1),.35)
            # bass
            root=deg(s,pr)-24
            while root>45: root-=12
            while root<33: root+=12
            if name=='verse':
                for i,l in((0,3),(6,2),(8,3),(14,2)): put('ba',bass(root,l*st),tb+i*st,.5)
            if name=='drop':
                for i in(2,3,6,7,10,11,14,15) if s['bpm']<140 else(2,6,10,14): put('ba',bass(root+(12 if i%8==7 else 0),st*.9 if s['bpm']<140 else st*1.8),tb+i*st,.62)
            if name=='break' and b%2==0: put('ba',bass(root,8*st),tb,.35)
            # pads
            if b%2==0:
                third=s['sc'][2] in(3,4) and 1.5 not in s['sc'];ch=[deg(s,pr)-12,deg(s,pr+4)-12,deg(s,pr)]+([deg(s,pr+2)] if third else []);g={'intro':.5,'verse':.28,'build':.42,'drop':.38,'break':.55,'outro':.45}[name];put('pa',pad(tuple(ch),2*bar),tb,g,0,.3)
            # melody
            if b%2==0:
                k=(b//2)%4;mo={'intro':None,'verse':'AABA'[k],'build':None,'drop':('CCBC' if not last or b<8 else 'BCCC')[k],'break':'AB'[k%2],'outro':'A' if b==0 else None}[name]
                if mo:
                    for i,d,l in s[mo]:
                        d2=d;
                        if k==3 and i>=28: d2=0 if name!='drop' else 7*0
                        t=tb+i*st;m=deg(s,d2);w=l*st
                        if name=='verse': put('le',oud(m,w*.95),t,.72,-.1,.2,.25)
                        elif name=='drop':
                            put('le',lead(m,w*.86,3200),t,.36,0,.16,.35);put('le',qanun(m+12,w),t,.24,.3,.2);
                            if last and b>=8: put('le',lead(m+12,w*.86,5200),t,.14,-.35,.25,.3)
                        elif name=='break': put('le',nay(m+(12 if m<66 else 0),w*.97),t,.34,.08,.45,.3)
                        else: put('le',oud(m,w),t,.6,0,.3,.3)
                        ev.append((ab*16+i,'m',1.0 if i%8==0 else .7 if i%4==0 else .5,d2,name,b+i//16,l))
            if name=='intro' and b>=2:
                for i in range(0,16,4): put('le',qanun(deg(s,[0,4,7,4][i//4]),st*4),tb+i*st,.25,.3,.35,.4)
        # fx
        if name=='build':
            d=nb*bar;t=T(d);n=rng.normal(size=t.size);x=np.zeros_like(t);K=24
            for q in range(K):
                a=int(q*t.size/K);e=int((q+1)*t.size/K);x[a:e]=flt(n[max(0,a-500):e],250*2**(q/K*4.6),min(16000,900*2**(q/K*4.2)))[-(e-a):]
            put('fx',x*(t/d)**1.8,t0,.22,0,.3)
        if name in('drop','break','verse'):
            t=T(2.6);im=np.sin(2*np.pi*np.cumsum(38+60*np.exp(-t*14))/SR)*np.exp(-t*2.6)*.8+flt(rng.normal(size=t.size),1500)*np.exp(-t*3)*.25;put('fx',fade(im),t0,.55 if name=='drop' else .3,0,.35)
        pos+=nb
    env=np.ones(N)
    for k in kicks:
        i=int(k*SR);n=int(.24*SR);e=1-.72*np.exp(-np.linspace(0,1,n)*5)*np.clip(np.linspace(0,60,n),0,1);env[i:i+n]=np.minimum(env[i:i+n],e[:max(0,min(n,N-i))])
    rv=np.stack([fftconvolve(snd['a'][c],ir(2.2,11+c))[:N] for c in(0,1)]);rv=np.stack([flt(x,220) for x in rv])
    mix=B['dr']*1.0+B['ba']*env*.8+B['le']*(.4+.6*env)*.95+B['pa']*env*.9+B['fx']+rv*.75*(.3+.7*env);mix=np.stack([(lambda y:y+.85*flt(y,2400,o=1)-.18*flt(y,None,110,1))(flt(x,28)) for x in mix]);n=int(3*SR);mix[:,-n:]*=np.linspace(1,0,n)**1.5
    r=np.sqrt((mix**2).mean());mix*=.17/r;mix=np.tanh(mix*1.15);mix*=.89/np.abs(mix).max()
    return mix,ev,secs,st,lead_in,bars
# ---------- note patterns ----------
GAP=[.82,.52,.35,.255];ARR=[0,.45,.8,.92]
def chart(s,ev,st,li,bars,lv):
    R=random.Random(s['id']+str(lv));by={}
    for e in ev:
        p=e[0];mel=e[1]=='m';sec=e[4];w=e[2]
        if sec=='drop': w+=.35 if mel else -.1
        if sec=='verse': w+=.15 if mel else .1
        if sec=='break' and mel and e[6]>=4: w+=.9
        if p%4==0: w+=.35
        if p%8==0: w+=.2
        if p not in by or w>by[p][0]: by[p]=(w,e)
    out=[];last=-9;busy=-1;hand=1;prev={0:None,1:None};lastp=None;secstart=set();q=0
    for n,b in FORM: secstart.add(q*16);q+=b
    allp=sorted(by);skip=-1;ribbon=[-1,-1]
    t=lambda p:li+p*st
    for p in allp:
        w,e=by[p];sec,b=e[4],e[5];tt=t(p)
        if p<skip: continue
        if sec=='intro' and p<16: continue
        gap=GAP[lv]*(1.25 if sec in('intro','break','outro') else 1)
        # look ahead: prefer the stronger beat within the gap
        if tt-last<gap-1e-6: continue
        nxt=[x for x in allp if p<x and t(x)-tt<gap*.72 and by[x][0]>w+.25]
        if nxt: continue
        ph=p%64
        if p in secstart and sec in('drop','verse','break','outro') or (sec=='drop' and p%128==0) or (sec=='build' and lv<3 and p%16==0):
            out.append([round(tt,4),2,2,0,-.36,0]);last=tt+(.12 if lv<2 else .05);prev={0:None,1:None};continue
        if (sec in('verse','drop') and p%64 in(60,)) or (sec=='break' and p%32==24) or (sec=='build' and p%16==8 and lv>0):
            out.append([round(tt,4),3,2,0,-.3,0]);last=tt+(.15 if lv<2 else .08);prev={0:None,1:None};continue
        if sec=='break' and e[1]=='m' and e[6]>=4 and (e[6]>=6 or p%32==0):
            d=e[6]*st*.92;y=-.42+.05*((e[3] or 0)%6);hand^=1;x=(-1 if hand==0 else 1);pts=[[0,x*.3,round(y,3)],[.5,round(x*R.uniform(.1,.48),3),round(min(-.08,max(-.55,y+R.uniform(-.16,.2))),3)],[1,round(x*R.uniform(.16,.4),3),round(min(-.1,max(-.55,y+R.uniform(-.14,.14))),3)]]
            out.append([round(tt,4),4,hand,pts[0][1],pts[0][2],0,round(d,3),pts]);last=tt+d*.75;prev[hand]=None;continue
        hand^=1
        if e[1]=='D' and R.random()<.5: hand=1
        x0=-1 if hand==0 else 1;row={'D':-.5,'T':-.24}.get(e[1]);
        if row is None: row=-.5+.062*max(0,min(7,(e[3] or 0)))
        col=.2 if R.random()<.55 else .4
        if lv>=2 and R.random()<.12 and sec=='drop': col=-.06
        x=x0*col;d=0
        if R.random()<ARR[lv]:
            pv=prev[hand]
            if pv is None: d=R.choice([2,2,3 if hand==0 else 4])
            else:
                d={1:2,2:1,3:4,4:3,5:2,6:1}.get(pv,2)
                if R.random()<.25 and lv>1: d=R.choice([1,2]) if pv in(3,4) else R.choice([3,4])
            if d==1: row=max(row,-.36)
            if d==2: row=min(row,-.2)
        typ=1 if d else 0
        if lastp and abs(tt-lastp[0])<.3 and lastp[2]!=hand and abs(lastp[3]-x)<.1: x=x0*.34
        n=[round(tt,4),typ,hand,round(x,3),round(row,3),d];out.append(n);prev[hand]=d or None;last=tt;lastp=n
        if lv>=2 and sec=='drop' and p%16==0 and R.random()<.5: # both hands together
            o=hand^1;out.append([round(tt,4),typ,o,round(-x if abs(x)>.1 else (-.3 if o==0 else .3),3),round(row,3),{3:4,4:3}.get(d,d)]);prev[o]=d or None;last=tt+.08
    walls=[]
    if lv>=1:
        q=0
        for n,nb in FORM:
            if n in('verse','drop'):
                for b in range(3,nb,8 if lv==1 else 4):
                    side=R.choice([-1,1]);walls.append([round(li+(q+b)*16*st,4),5,side,0,0,0,round(8*st,3)])
            q+=nb
    return sorted(out+walls,key=lambda n:n[0])
if __name__=='__main__' and 'tune' in sys.argv:
    for nm,f in(('oud',lambda m:oud(m,.6)),('qanun',lambda m:qanun(m,.6)),('lead',lambda m:lead(m,.6,3200)),('nay',lambda m:nay(m,.6)),('bass',lambda m:bass(m,.6))):
        r=[]
        for m in((36,43) if nm=='bass' else(62,63.5,69,76)):
            x=f(m)[6000:6000+16384];X=np.abs(np.fft.rfft(x*np.hanning(x.size),1<<18));fr=np.fft.rfftfreq(1<<18,1/SR);lo=hz(m)*.94;hi=hz(m)*1.06;k=(fr>lo)&(fr<hi);r.append(round(float(1200*np.log2(fr[k][X[k].argmax()]/hz(m))),1))
        print(nm,'cents off',r)
    sys.exit()
if __name__=='__main__':
    only=sys.argv[1:];data=[]
    for s in SONGS:
        mix,ev,secs,st,li,bars=song(s);ch=[chart(s,ev,st,li,bars,l) for l in range(4)]
        if not only or s['id'] in only:
            import scipy.io.wavfile as W;W.write(f"{s['id']}.wav",SR,(mix.T*32767).astype(np.int16))
        # sync mark: first sample louder than the threshold, so the game can cancel any decoder delay
        a=np.abs(mix[0]);on=int(np.argmax(a>.02))/SR
        data.append(dict(id=s['id'],name=s['name'],by=s['by'],bpm=s['bpm'],hue=s['hue'],star=s['star'],len=round(li+bars*16*st+1.5,2),lead=li,on=round(on,4),secs=secs,ch=ch))
        nt=[[n for n in c if n[1]!=5] for c in ch];print(s['id'],'len',data[-1]['len'],'on',data[-1]['on'],'peak',round(float(np.abs(mix).max()),2),'notes',[len(n) for n in nt],'per sec',[round(len(n)/data[-1]['len'],2) for n in nt],'types',[[sum(x[1]==k for x in c) for k in range(6)] for c in ch])
    open('/home/claude/chess/vr/dumtek-songs.js','w').write('// Generated from the same score as the music, so every note sits on the beat. [time, type, hand, x, y, direction, length, path]\nexport const SONGS = '+json.dumps(data,separators=(',',':'),ensure_ascii=False)+';\n')
