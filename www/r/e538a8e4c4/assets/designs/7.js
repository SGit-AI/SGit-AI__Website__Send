/* 7.js: design 7, Psst. It draws the huge words from marks. They fly together when they come near the screen, and step aside for a pointer. The marks of Huh? are a locked
 * letter, and the others hold nothing. When this does not load, all words and links are there. By cl-1.send.conductor@dinis (Claude, issue 347). */
import { drawings, lights, LETTER } from './drawn.js'
/* The letters. Each is a few strokes, 26 wide, on a plan 150 high. A stroke is a line of points, and the marks go along it. */
const PI=Math.PI,arc=(x,y,r,a,b)=>Array.from({length:25},(_,i)=>{const t=a+(b-a)*i/24;return[x+r*Math.cos(t),y+r*Math.sin(t)]});
const bez=(a,b,c,d)=>Array.from({length:21},(_,i)=>{const t=i/20,u=1-t;return[0,1].map(k=>u*u*u*a[k]+3*u*u*t*b[k]+3*u*t*t*c[k]+t*t*t*d[k])});
const stem=(x,a=0,b=150)=>[[x,a],[x,b]],bar=(y,a,b)=>[[a,y],[b,y]];
const ess=(t,r,w)=>[[w,t],...arc(r+13,t+r,r,-PI/2,-3*PI/2),...arc(w-r-10,t+3*r,r,-PI/2,PI/2),[2,t+4*r]];
const G={
P:[102,[[13,13],...arc(56,46,33,-PI/2,PI/2),[13,79]],stem(13)],s:[82,ess(63,18.5,78)],S:[94,ess(13,31,90)],
t:[68,bar(63,2,66),[[31,16],...arc(50,118,19,PI,PI/2),[68,137]]],'.':[26,bar(137,0,26)],
1:[54,[[0,40],[36,17]],stem(41)],2:[92,[[10,50],...arc(45,46,33,PI,2*PI),...bez([78,46],[78,84],[22,92],[16,137])],bar(137,2,92)],3:[92,[[4,13],...arc(50,43.5,30.5,-PI/2,PI/2),[26,74]],[...arc(48,105.5,31.5,-PI/2,PI/2),[2,137]]],
L:[84,stem(13),bar(137,0,84)],o:[100,arc(50,100,37,-PI/2,3*PI/2)],k:[88,[[20,112],[74,55]],[[38,92],[78,146]],stem(13)],
Y:[112,[[9,3],[56,82]],[[103,3],[56,82]],stem(56,74)],u:[90,[[13,50],...arc(45,105,32,PI,0)],stem(77,50)],r:[62,[[13,95],...arc(45,95,32,PI,3*PI/2),[62,63]],stem(13,50)],
H:[104,bar(75,20,84),stem(13),stem(91)],h:[90,[[13,95],...arc(45,95,32,PI,2*PI),[77,150]],stem(13)],'?':[88,[[8,52],...arc(44,46,33,PI,2*PI),...bez([77,46],[77,74],[44,72],[44,108])],bar(137,31,57)],
F:[86,bar(72,20,74),bar(13,20,86),stem(13)],e:[100,bar(100,24,88),arc(50,100,37,0,-1.72*PI)],m:[130,[[13,89],...arc(39,89,26,PI,2*PI),[65,150]],[[65,89],...arc(91,89,26,PI,2*PI),[117,150]],stem(13)]};
const GAP=13,PEN=26;
const measure=w=>[...w].reduce((s,c)=>s+G[c][0]+GAP,-GAP);
let seed=11;const rnd=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
/** All the strokes of the words, in the units of the canvas. */
function strokes(lines,k){const out=[];lines.forEach((w,l)=>{let x=0;for(const c of w){for(const p of G[c].slice(1))out.push(p.map(([a,b])=>[(a+x)*k,(b+l*(l?(lines.gap):0))*k]));x+=G[c][0]+GAP}});return out}
/** Marks along a stroke, in rows. Each: x, y, angle, length, height. */
function along(p,pen,size){
 const n=Math.max(3,Math.round(pen/size)),h=pen/n,out=[];
 // points every 1.5 px with the direction of the line
 const S=[];for(let i=1;i<p.length;i++){const[a,b]=[p[i-1],p[i]],d=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let s=0;s<d;s+=1.5)S.push([a[0]+(b[0]-a[0])*s/d,a[1]+(b[1]-a[1])*s/d])}S.push(p.at(-1));
 const T=S.map((q,i)=>{const a=S[Math.max(0,i-3)],b=S[Math.min(S.length-1,i+3)];return Math.atan2(b[1]-a[1],b[0]-a[0])});
 for(let r=0;r<n;r++){const o=(r+.5)*h-pen/2,Q=S.map((q,i)=>[q[0]-Math.sin(T[i])*o,q[1]+Math.cos(T[i])*o]),L=[0];for(let i=1;i<Q.length;i++)L.push(L[i-1]+Math.hypot(Q[i][0]-Q[i-1][0],Q[i][1]-Q[i-1][1]));
  const m=Math.max(1,Math.round(L.at(-1)/(h*1.9))),w=L.at(-1)/m;let j=0;for(let i=0;i<m;i++){const s=(i+.5)*w;while(j<L.length-1&&L[j]<s)j++;out.push({x:Q[j][0],y:Q[j][1],a:T[j],w,h})}}
 return out}
const still=matchMedia('(prefers-reduced-motion:reduce)'),small=matchMedia('(max-width:800px)');
const near=(m,p,r)=>{for(let i=1;i<p.length;i++){const[a,b]=[p[i-1],p[i]],dx=b[0]-a[0],dy=b[1]-a[1],t=((m.x-a[0])*dx+(m.y-a[1])*dy)/(dx*dx+dy*dy||1);if(t<0||t>1)continue;if(Math.hypot(m.x-a[0]-dx*t,m.y-a[1]-dy*t)<r)return true}return false};
class Word{
 constructor(c){this.c=c;this.t=still.matches?1:0;this.seen=still.matches;this.make()}
 make(){const c=this.c,d=c.dataset,text=(small.matches&&d.phone)||d.word,lines=text.split('|');lines.gap=lines.length>1?143:0;
  const W=Math.max(...lines.map(measure)),H=150+(lines.length-1)*lines.gap,by=c.closest('#steps')&&true;
  c.style.aspectRatio=W+'/'+H;const box=c.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2),k=(by?box.height*dpr/H:box.width*dpr/W);this.wide=box.width;
  c.width=Math.ceil(W*k);c.height=Math.ceil(H*k);const pen=PEN*k,S=strokes(lines,k),size=d.letter?pen/6:Math.max(4.6*dpr,Math.min(pen/4.6,8.6*dpr));
  const st=getComputedStyle(c),v=n=>st.getPropertyValue(n).trim();this.col=[v('--base'),v('--m1'),v('--m2'),v('--m3')];this.S=S;this.pen=pen;
  let n=0;seed=c.dataset.word.length*97+3;this.marks=S.flatMap((p,i)=>along(p,pen,size).filter(m=>!S.slice(i+1).some(q=>near(m,q,pen/2+1)))).map(m=>{const v=d.letter?LETTER[n++%LETTER.length]:rnd()*4|0;return{...m,v,fx:rnd()*c.width,fy:rnd()*c.height,wait:.45*m.x/c.width+rnd()*.2,dx:0,dy:0}});this.draw()}
 draw(){const{c,marks,col,S,pen}=this,x=c.getContext('2d'),t=this.t;x.clearRect(0,0,c.width,c.height);
  if(t>.55){x.globalAlpha=Math.min(1,(t-.55)*2.6);x.strokeStyle=col[0];x.lineWidth=pen;x.lineJoin='round';for(const p of S){x.beginPath();for(const q of p)x.lineTo(...q);x.stroke()}x.globalAlpha=1}
  for(let v=0;v<4;v++){if(!v&&t>=1&&!this.ptr)continue;x.fillStyle=col[v];x.beginPath();
   for(const m of marks){if(m.v!==v)continue;let e=Math.min(1,Math.max(0,(t*1.65-m.wait)));e=1-(1-e)**4;const px=m.fx+(m.x-m.fx)*e+m.dx,py=m.fy+(m.y-m.fy)*e+m.dy,a=m.a*e,w=m.w/2-m.h*.09,h=m.h/2-m.h*.09,s=Math.sin(a),k=Math.cos(a);
    x.moveTo(px-w*k+h*s,py-w*s-h*k);x.lineTo(px+w*k+h*s,py+w*s-h*k);x.lineTo(px+w*k-h*s,py+w*s+h*k);x.lineTo(px-w*k-h*s,py-w*s+h*k);x.closePath()}x.fill()}}
 go(){if(this.seen)return;this.seen=true;const from=performance.now(),step=n=>{this.t=Math.min(1,(n-from)/1150);this.draw();if(this.t<1)requestAnimationFrame(step)};requestAnimationFrame(step)}
 /* the marks step aside for a finger or a pointer, and go back */
 touch(){const move=e=>{const b=this.c.getBoundingClientRect(),k=this.c.width/b.width;this.ptr=[(e.clientX-b.left)*k,(e.clientY-b.top)*k];if(!this.run){this.run=true;requestAnimationFrame(tick)}};
  const tick=()=>{let live=0;const p=this.ptr&&!this.out?this.ptr:null,R=this.pen*1.15;for(const m of this.marks){let gx=0,gy=0;if(p){const dx=m.x-p[0],dy=m.y-p[1],d=Math.hypot(dx,dy);if(d<R){const f=(1-d/R)*R*.7/(d||1);gx=dx*f;gy=dy*f}}m.dx+=(gx-m.dx)*.16;m.dy+=(gy-m.dy)*.16;live=Math.max(live,Math.abs(m.dx),Math.abs(m.dy))}
   if(this.t>=1)this.draw();if(live>.4||p)requestAnimationFrame(tick);else{this.run=false;this.ptr=null;for(const m of this.marks)m.dx=m.dy=0;this.draw()}};
  this.c.addEventListener('pointermove',e=>{if(still.matches)return;this.out=false;move(e)});for(const n of['pointerleave','pointercancel'])this.c.addEventListener(n,()=>{this.out=true})}
}
const words=[...document.querySelectorAll('.word')].map(c=>new Word(c));words[0].touch();words[0].go();
const eye=new IntersectionObserver(l=>{for(const e of l)if(e.isIntersecting)words.find(w=>w.c===e.target).go()},{threshold:.35});for(const w of words.slice(1))eye.observe(w.c);
let timer;addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(()=>{for(const w of words)if(w.c.getBoundingClientRect().width!==w.wide)w.make()},180)});
lights(()=>words.forEach(w=>w.make()));
drawings(36);
