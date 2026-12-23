/* 6.js: design 6, The whale. It draws one whale along a line down the page, the small one at the end, and the fish that is a locked letter. The marks of the whale
 * hold nothing, and the page says so. When this does not load, all words and links are there. By cl-1.send.conductor@dinis (Claude, issue 347). */
import { rowsOf, drawings, lights, LETTER } from './drawn.js'
const DARK='#0B2127',C=['#0B2127','#3F8580','#9CCBBD','#F6F0DF'],still=matchMedia('(prefers-reduced-motion:reduce)');
const page=document.getElementById('page'),sea=document.getElementById('sea'),$=id=>document.getElementById(id);

let seed=1;const rnd=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
const quad=(c,p,f)=>{c.fillStyle=f;c.beginPath();for(const q of p)c.lineTo(q[0],q[1]);c.closePath();c.fill()};
/* a smooth line through points, every 2 px: {x,y,nx,ny} */
function spline(P){const pts=[];const at=i=>P[Math.max(0,Math.min(P.length-1,i))];
 for(let i=0;i<P.length-1;i++){const[a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)],n=60;for(let k=0;k<n;k++){const t=k/n,q=j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t);pts.push([q(0),q(1)])}}pts.push(P.at(-1));
 const L=[0];for(let i=1;i<pts.length;i++)L.push(L[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
 const len=L.at(-1);let k=0;const S=[];for(let s=0;s<=len;s+=2){while(L[k+1]<s)k++;const f=(s-L[k])/(L[k+1]-L[k]||1);S.push([pts[k][0]+(pts[k+1][0]-pts[k][0])*f,pts[k][1]+(pts[k+1][1]-pts[k][1])*f])}
 const out=S.map((p,i)=>{const a=S[Math.max(0,i-14)],b=S[Math.min(S.length-1,i+14)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return{x:p[0],y:p[1],tx:(b[0]-a[0])/l,ty:(b[1]-a[1])/l}});
 return{len,at(s){const o=out[Math.max(0,Math.min(out.length-1,Math.round(s/2)))],e=s<0?s:s>len?s-len:0;return{x:o.x+o.tx*e,y:o.y+o.ty*e,tx:o.tx,ty:o.ty}}}}
/* how wide the whale is, from the tail (0) to the nose (1) */
const K=[[0,.13],[.05,.115],[.11,.15],[.2,.29],[.32,.56],[.45,.83],[.58,.98],[.68,1],[.78,.95],[.86,.84],[.92,.68],[.96,.5],[.985,.31],[1,.06]];
const girth=t=>{t=Math.max(0,Math.min(1,t));let i=0;while(i<K.length-2&&K[i+1][0]<t)i++;const[a,b]=[K[i],K[i+1]],m=j=>{const p=K[Math.max(0,j-1)],q=K[Math.min(K.length-1,j+1)];return(q[1]-p[1])/(q[0]-p[0])},h=b[0]-a[0],u=(t-a[0])/h,u2=u*u,u3=u2*u;return(2*u3-3*u2+1)*a[1]+(u3-2*u2+u)*h*m(i)+(3*u2-2*u3)*b[1]+(u3-u2)*h*m(i+1)};
/* draw a whale along a line. big: half its width. fin: half the span of the tail. Gives its marks back, so that some can shimmer. */
function whale(c,line,big,span,size,data){
 const marks=[];let n=0;const val=()=>data?data[n++%data.length]:Math.floor(rnd()*4);
 const at=(s,u)=>{const p=line.at(s),w=girth(s/line.len)*big;return[p.x-p.ty*w*u,p.y+p.tx*w*u]};
 const mark=(q,g)=>{const v=val();const m=[q,v];marks.push(m);if(v)quad(c,q,C[v])};
 const shape=(f,grow)=>{c.fillStyle=DARK;c.beginPath();f(grow);c.fill()};
 // the fins and the tail: a front edge, a back edge, and rows of marks between them
 const limb=(o,sx,A,B,k,sz)=>{const T=e=>e.map((v,i)=>i%2?0:0);const place=(x,y)=>[o.x+o.tx*y*k-o.ty*x*k*sx,o.y+o.ty*y*k+o.tx*x*k*sx];
  const conv=e=>{const r=[];for(let i=0;i<e.length;i+=2)r.push(...place(e[i],e[i+1]));return r};const a=conv(A),b=conv(B);
  c.fillStyle=c.strokeStyle=DARK;c.lineWidth=Math.max(6,sz*1.15);c.lineJoin='round';c.beginPath();c.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=6)c.bezierCurveTo(...a.slice(i,i+6));
  const back=[];for(let i=b.length-2;i>=0;i-=2)back.push(b[i],b[i+1]);c.lineTo(back[0],back[1]);for(let i=2;i<back.length;i+=6)c.bezierCurveTo(...back.slice(i,i+6));c.closePath();c.fill();c.stroke();
  for(const{n:m,at:f}of rowsOf([[a,b]],sz))for(let j=0;j<m;j++){const g=.07;if(Math.hypot(f(j,0)[0]-f(j,1)[0],f(j,0)[1]-f(j,1)[1])<sz*.45)continue;mark([f(j+g,g),f(j+1-g,g),f(j+1-g,1-g),f(j+g,1-g)])}};
 const fin=line.at(line.len*.7),fw=big*.92;
 if(!(big>wide*.5))for(const s of[-1,1]){const o={...fin,x:fin.x-fin.ty*fw*s*.8,y:fin.y+fin.tx*fw*s*.8};limb(o,s,[0,.42,.42,.36,1.02,-.05,1.2,-1.02],[0,-.2,.34,-.22,.86,-.42,1.19,-1.03],big*.8,size)}
 // the body
 const body=[];const N=140;for(let i=0;i<=N;i++)body.push(at(line.len*i/N,1));for(let i=N;i>=0;i--)body.push(at(line.len*i/N,-1));
 c.fillStyle=c.strokeStyle=DARK;c.lineWidth=size*1.1;c.lineJoin='round';c.beginPath();for(const p of body)c.lineTo(...p);c.closePath();c.fill();c.stroke();
 for(let s=size;s<line.len-size*1.2;s+=size){const w=girth((s+size/2)/line.len)*big;let m=Math.max(2,Math.round(2*w/size));if(m%2)m++;const bow=u=>-Math.min(w,big)*.34*u*u;
  for(let j=0;j<m;j++){const g=.07,a=-1+2*(j+g)/m,b=-1+2*(j+1-g)/m,t=s/line.len;
   if(t>.9&&Math.abs(Math.abs((a+b)/2)-(.62-.0*t))<.03)continue;
   mark([at2(s+size*g,a),at2(s+size*g,b),at2(s+size*(1-g),b),at2(s+size*(1-g),a)]);function at2(z,u){return at(z+bow(u),u)}}}
 // the ridge on its back, and the eyes
 c.strokeStyle=DARK;c.lineCap='round';c.lineWidth=size*.5;c.beginPath();for(let t=.03;t<.3;t+=.01)c.lineTo(...at(line.len*t,0));c.stroke();
 const f0=line.at(line.len*.27),bw=big*.075;quad(c,[[f0.x-f0.ty*bw,f0.y+f0.tx*bw],[f0.x+f0.ty*bw,f0.y-f0.tx*bw],[f0.x-f0.tx*bw*5.2,f0.y-f0.ty*bw*5.2]],DARK);
 for(const s of[-1,1]){const e=at(line.len*.885,s*.86);for(const[r,f]of[[1.9,DARK],[1.25,C[3]],[.75,DARK]]){c.fillStyle=f;c.beginPath();c.arc(e[0],e[1],size*r*.8,0,7);c.fill()}}
 // the two holes that it breathes through
 for(const s of[-1,1]){c.strokeStyle=DARK;c.lineWidth=size*1.5;c.beginPath();c.moveTo(...at(line.len*.872,s*.05));c.lineTo(...at(line.len*.892,s*.13));c.stroke()}
 // shade, in flat steps, so that it looks round
 for(const[a,f]of[[.45,.22],[.74,.3]]){c.fillStyle=`rgba(6,24,30,${f})`;c.beginPath();for(let i=0;i<=N;i++)c.lineTo(...at(line.len*i/N,-a));for(let i=N;i>=0;i--)c.lineTo(...at(line.len*i/N,-1.03));c.fill()}
 // the tail, over the end of the body
 const o=line.at(0);for(const s of[-1,1])limb(o,s,[-.02,.42,.16,.16,.72,.12,1,-.27],[-.02,0,.18,-.27,.56,-.27,.995,-.275],span,size);
 return marks}

const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
let big=[],ctx,scale=1,wide=0,timer;
function draw(){
 const W=page.clientWidth,H=page.scrollHeight,R=id=>{const a=$(id).getBoundingClientRect(),b=page.getBoundingClientRect();return{t:a.top-b.top,b:a.bottom-b.top,h:a.height}};wide=W;
 const until=R('who').t+80;scale=Math.min(devicePixelRatio||1,2,Math.sqrt(15e6/(W*until)),16000/until);
 sea.width=W*scale;sea.height=until*scale;sea.style.width=W+'px';sea.style.height=until+'px';ctx=sea.getContext('2d');ctx.setTransform(scale,0,0,scale,0,0);seed=649;
 const phone=W<=800,he=R('hero'),st=R('steps'),pi=R('pictures'),ch=R('charge'),sa=R('safe'),level=parseFloat(getComputedStyle($('hero')).paddingTop)-(phone?43:54)-(phone?6:10);
 // the sun, or the moon, low over the water
 ctx.save();ctx.beginPath();ctx.rect(0,0,W,level+8);ctx.clip();ctx.fillStyle=css('--sun');ctx.beginPath();ctx.arc(W*(phone?.17:.125),level-(phone?2:6),phone?34:78,0,7);ctx.fill();ctx.restore();
 // the edge of each depth is a slow wave
 const wave=(y,col,amp,l,ph)=>{ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(0,y+amp+(y===level?34:2));for(let x=0;x<W+8;x+=8)ctx.lineTo(x,y+Math.sin(x/l+ph)*amp*.7+Math.sin(x/l*2.3+ph*2)*amp*.3);ctx.lineTo(W+8,y+amp+(y===level?34:2));ctx.fill()};
 const amp=phone?7:14,l=phone?52:120;wave(level,css('--w1'),amp*.6,l*.7,1);
 [['w2',st.t,2],['w3',pi.t,4],['w4',ch.t,.5],['w5',sa.t,3]].forEach(([c,y,p])=>wave(y-amp,css('--'+c),amp,l*1.4,p));
 // on a low screen the tail is smaller, so that it stays off the links at the top
 const span=phone?W*.485:Math.min(W*.355,500,(level-70)/.64),size=phone?7:11.5,X=f=>W*f;let P,half;
 if(phone){half=W*.7;const mid=R('h-pic').t,h1=R('h-safe').t;
  P=[[X(.52),level-span*.36],[X(.56),level+6],[X(.93),level+120],[X(1.24),he.b-150],[X(1.47),st.t+120],[X(1.5),st.b-160],[X(1.13),mid-200],[X(1.46),mid+110],[X(1.5),pi.b],[X(1.5),ch.t+ch.h*.45],[X(1.5),ch.b-230],[X(1.2),ch.b+20],[X(.72),h1-230],[X(.5),h1-60]]
 }else{half=Math.min(W*.225,310);
  P=[[X(.64),level-span*.36],[X(.643),level+50],[X(.71),he.b],[X(.79),st.t+st.h*.6],[X(.8),pi.t+pi.h*.2],[X(.755),pi.b],[X(.73),ch.t+ch.h*.45],[X(.765),ch.b-60],[X(.8),R('fish').t-90]]}
 const line=spline(P);
 // water runs off the tail
 ctx.fillStyle=C[3];for(let i=0;i<(phone?22:54);i++){const u=rnd()*2-1,a=Math.abs(u),top=level-span*(.1+.42*a);ctx.fillRect(P[0][0]+u*span*.9,top+rnd()*(level-top)*.8,phone?1.2:2,(phone?5:13)*(.4+rnd()))}
 big=whale(ctx,line,half,span,size);
 // rings on the water, where it goes under
 let z=0;while(line.at(z).y<level+3)z+=2;const e=line.at(z),fw=girth(z/line.len)*half+size;ctx.lineCap='round';ctx.strokeStyle=C[3];
 for(const[k,w,a]of[[1.05,phone?3.5:7,.12],[1.8,phone?2:4,.22],[2.9,phone?1.2:2.2,.3]]){ctx.lineWidth=w;ctx.beginPath();ctx.ellipse(e.x,level+3,fw*k,fw*k*.2,0,a,Math.PI-a);ctx.stroke()}
}
function small(){
 let c=$('calf').getContext('2d');seed=77;c.clearRect(0,0,1120,760);whale(c,spline([[215,190],[300,265],[430,330],[590,350],[760,400],[900,500],[960,590]]),104,190,15);
 // the fish is the locked letter: its marks are the bytes of the letter, once
 c=$('fish').getContext('2d');c.clearRect(0,0,960,430);const up=[20,215,150,60,330,20,500,45,640,66,700,140,745,190],dn=[20,215,150,370,330,410,500,385,640,364,700,290,745,240],T=[[745,190,800,170,850,110,930,60],[745,240,800,260,850,320,930,370]];
 const size=19.6,rows=rowsOf([[up,dn],[T[0],T[1]]],size);let k=0,out='#071F25';
 const sh=(a,b)=>{c.beginPath();c.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=6)c.bezierCurveTo(...a.slice(i,i+6));const r=[];for(let i=b.length-2;i>=0;i-=2)r.push(b[i],b[i+1]);c.lineTo(r[0],r[1]);for(let i=2;i<r.length;i+=6)c.bezierCurveTo(...r.slice(i,i+6));c.closePath();c.fillStyle=c.strokeStyle=out;c.lineWidth=16;c.lineJoin='round';c.fill();c.stroke()};sh(up,dn);sh(...T);
 
 for(const{n,at}of rows)for(let j=0;j<n;j++){const v=LETTER[k++%LETTER.length],g=.08;if(v)quad(c,[at(j+g,g),at(j+1-g,g),at(j+1-g,1-g),at(j+g,1-g)],C[v])}
 for(const[r,f]of[[26,out],[17,C[3]],[9,out]]){c.fillStyle=f;c.beginPath();c.arc(112,190,r,0,7);c.fill()}
}
/* a few marks change as it swims. Only those that can be seen, and only with motion on */
function shimmer(){if(still.matches||document.hidden||!big.length)return;const start=-page.getBoundingClientRect().top,top=start-40,end=start+innerHeight;for(let i=0,k=0;i<900&&k<34;i++){const m=big[Math.random()*big.length|0],y=m[0][0][1];if(y<top||y>end)continue;k++;m[1]=Math.random()*4|0;const q=m[0],mx=(q[0][0]+q[2][0])/2,my=(q[0][1]+q[2][1])/2,h=wide<=800?3.1:5.1,v=C[m[1]];ctx.save();ctx.beginPath();for(const p of q)ctx.lineTo(...p);ctx.clip();ctx.fillStyle=v;ctx.fillRect(mx-20,my-20,40,40);ctx.restore()}}
draw();small();
drawings(36);
let was=page.clientWidth+'x'+page.scrollHeight;const again=()=>{const now=page.clientWidth+'x'+page.scrollHeight;if(now!==was){was=now;draw()}};
document.fonts?.ready.then(()=>{was='';again()});addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(again,180)});lights(draw);
setInterval(shimmer,170);
