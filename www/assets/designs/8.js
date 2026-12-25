/* 8.js: design 8, The jumper. It knits the neck, the bands, the headings, the mitten that is a locked letter, the hem and the ball. All stitches but those of the
 * mitten hold nothing, and the page says so. When this does not load, all words and links are there. By cl-1.send.conductor@dinis (Claude, issue 347). */
import { drawings, lights, LETTER } from './drawn.js'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],TAU=2*Math.PI;

let seed=5;const rnd=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
let Y,sw,sh,dpr;                                       // the yarns, and how large a stitch is
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const shade=(c,k)=>'#'+[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(c.slice(i,i+2),16)*k))).toString(16).padStart(2,'0')).join('');
const memo=new Map(),dark=c=>{if(!memo.has(c))memo.set(c,shade(c,.86));return memo.get(c)};
/* One stitch is a V: two legs. at(u,v) says where a point of it is, so a stitch can be bent around a neck. */
const L=[[.05,-.12],[.5,.42],[.5,1.1],[.05,.56]],R=L.map(([u,v])=>[1-u,v]);
function stitch(c,at,col){for(const[leg,f]of[[L,col],[R,dark(col)]]){c.fillStyle=f;c.beginPath();for(const[u,v]of leg){const p=at(u,v);c.lineTo(p[0],p[1])}c.fill()}}
const flat=(x,y,w,h)=>(u,v)=>[x+u*w,y+v*h];
/* Charts. Letters are yarns: n navy, b berry, g gold, c cream, . wool. A row of ? holds data: each stitch is one of the four. */
const KEY=["c..c..c..c..c..c","nnnnnnnnnnnnnnnn"],T={
star:["n......n......","nn....nn..n.n.",".nn..nn....n..","n.nnnn.n.nnnnn","..nccn....n...","n.nnnn.n.n.n.n",".nn..nn....n..","nn....nn..n.n."],
heart:[".bb.bb.g","bbbbbbb.","bbbbbbb.",".bbbbb.g","..bbb...","...b...."],
drop:["g...","gg.g",".ggg","..g."]};
const row=s=>i=>s[i%s.length],data=()=>'ncbg'[rnd()*4|0];
const chart={edge:["c.","nn"],q:n=>Array(n).fill('?')};
const BANDS=[
 [".","b.","bb",".n","cc",...chart.q(9),"cc",".n","bb","b.","."],
 [".","c...",".c.c","..c.","nnnn",...T.heart.map(r=>r.replace(/\./g,'c')),"nnnn","????","????","????","????","nnnn","..c.",".c.c","c..."],
 [".","g.","ng","nn",...chart.q(4),"nn",..."......b ...b... ..bbb.. .bbgbb. bbgggbb .bbgbb. ..bbb.. ...b...".split(' ').map(r=>r.slice(0,7).replace(/\./g,'c')+'c'),"nn",...chart.q(4),"nn","ng","g."],
 [".","n..n","nn.n",".nnn","cccc",...chart.q(12),"cccc",".nnn","nn.n","n..n"]];
const yarn=(s,i)=>{const k=s==='?'||s[0]==='?'?data():s[i%s.length];return k==='.'?null:Y[k]};
function size(c,w,h){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);return x}
function band(c,rows){const w=c.clientWidth,top=0;const h=rows.length*sh+2;c.style.setProperty('--h',h+'px');const x=size(c,w,h);x.fillStyle=shade(css('--wool'),.86);x.fillRect(0,0,w,h);
 const n=Math.ceil(w/sw),off=(w-n*sw)/2;rows.forEach((s,r)=>{for(let i=0;i<n;i++)stitch(x,flat(off+i*sw,r*sh,sw,sh),yarn(s,i)||Y['.'])})}
/* The yoke: rings of stitches around the neck */
function yoke(slow){const c=$('#yoke'),b=$('#hero').getBoundingClientRect(),W=b.width,H=b.height,x=size(c,W,H),phone=W<=900;x.clearRect(0,0,W,H);
 const neck=phone?Math.min(W*.31,200):Math.max(290,Math.min(W*.25,340)),cx=W/2,cy=phone?-22:-78,flatten=phone?.86:.66,drop=parseFloat(getComputedStyle($('#hero .chest')).paddingTop)-(phone?18:22)-cy;
 const P=(r,a)=>[cx+r*Math.cos(a),cy+flatten*r*Math.sin(a)];
 const rows=[".","b.",".","cc","nn","????","????","????","????","nn","cc","bb",...T.heart.map(r=>r.replace(/\./g,'c')),"bb","cc","nn",...chart.q(phone?8:9),"nn","gg","n...","nn.n",".n.."];
 const collar=phone?26:46,from=neck+collar,h=(drop/flatten-from)/rows.length;
 // inside of the neck, with the collar at the back
 x.fillStyle=shade(css('--wool'),.55);x.beginPath();x.ellipse(cx,cy,neck,neck*flatten,0,0,TAU);x.fill();
 const ring=(s,k)=>{const r0=from+k*h,mid=r0+h/2,per=s.length>4?8:4;const around=TAU*mid*(1+flatten)/2;let n=Math.round(around/(h*1.24)/per)*per;
  if(s!=='.'){x.fillStyle=shade(css('--wool'),.8);x.beginPath();x.ellipse(cx,cy,r0+h,(r0+h)*flatten,0,0,Math.PI);x.ellipse(cx,cy,r0,r0*flatten,0,Math.PI,0,true);x.fill()}
  for(let i=0;i<n/2+1;i++){const a=(u)=>Math.PI/2+((i>>1)*(i%2?-1:1)-(i%2?1:0)+u)/n*TAU;const j=((i>>1)*(i%2?-1:1)-(i%2?1:0)+n)%n,col=yarn(s,j);
   if(Math.abs(P(mid,a(.5))[0]-cx)>W/2+20)continue;stitch(x,(u,v)=>P(r0+v*h,a(1-u)),col||Y['.'])}};
 const turn=++turns;if(!slow)rows.forEach(ring);else{let k=0;const step=()=>{if(turn!==turns)return;ring(rows[k],k);if(++k<rows.length)setTimeout(step,34)};step()}
 // the collar: ribs
 const ribs=phone?54:84;for(let i=0;i<ribs;i++){const a0=i/ribs*TAU,a1=(i+.5)/ribs*TAU,a2=(i+1)/ribs*TAU,q=(a,b,f)=>{x.fillStyle=f;x.beginPath();for(const p of[P(neck,a),P(neck,b),P(from+1,b),P(from+1,a)])x.lineTo(...p);x.fill()};q(a0,a1+.004,Y.b);q(a1,a2+.004,dark(dark(Y.b)))}
 // the label that is sewn in at the back
 label(x,cx,phone)}
const yokeLabel=()=>label($('#yoke').getContext('2d'),$('#hero').clientWidth/2,innerWidth<=900);
function label(x,cx,phone){const lw=phone?112:176,lh=phone?44:66,ly=phone?12:22;x.fillStyle='#FBF2DF';x.fillRect(cx-lw/2,ly,lw,lh);x.strokeStyle='#97204A';x.setLineDash([5,4]);x.lineWidth=1.5;x.strokeRect(cx-lw/2+4,ly+4,lw-8,lh-8);x.setLineDash([]);
 x.fillStyle='#1D2C42';x.textAlign='center';x.font=`700 ${phone?19:30}px Typed,"Courier New",monospace`;x.fillText('Send',cx,ly+lh*(phone?.52:.52));x.font=`400 ${phone?9.5:13}px Typed,"Courier New",monospace`;x.fillText('made in your browser',cx,ly+lh*.8,lw-16)}
/* Letters on the chart, 5 by 7 */
const F={A:'7E1111117E',B:'7F49494936',C:'3E41414122',D:'7F4141221C',E:'7F49494941',F:'7F09090901',G:'3E4149497A',H:'7F0808087F',I:'417F41',K:'7F08142241',L:'7F40404040',N:'7F0408107F',O:'3E4141413E',P:'7F09090906',Q:'3E4151215E',R:'7F09192946',S:'4649494931',T:'01017F0101',U:'3F4040403F',V:'1F2040201F',W:'3F4038403F',Y:'0708700807','?':'0201510906','.':'6060',',':'5030',' ':'0000'};
const cols=t=>[...t].flatMap((c,i)=>[...(i?[0]:[]),...F[c].match(/../g).map(h=>parseInt(h,16))]);
function words(){const phone=innerWidth<=900;for(const e of all('[data-knit]')){let c=e.querySelector('canvas');if(!c){c=document.createElement('canvas');c.setAttribute('aria-hidden','true');e.append(c);e.firstElementChild.className='vh'}
  c.style.cssText='';const lines=((phone&&e.dataset.phone)||e.dataset.knit).split('|').map(cols),box=e.clientWidth,longest=Math.max(...lines.map(l=>l.length));let k=+e.dataset.px||1;
  if(!e.dataset.px)k=1;
  const w=longest*sw*k,h=lines.length*(7*k+2*k)*sh,x=size(c,w+2,h);c.style.width=w+2+'px';c.style.height=h+'px';
  // on the same stitches as the wool behind it
  const b=e.getBoundingClientRect(),mid=e.dataset.px,left=b.left+scrollX+(mid?(b.width-w)/2:0),top=b.top+scrollY;c.style.left=Math.round((left)/sw)*sw-left+(mid?(b.width-w)/2:0)+'px';c.style.top=Math.round(top/sh)*sh-top+'px';
  const col=css('--word'),night=col!=='#1D2C42',under=night?'#9C917B':'#101A29';lines.forEach((l,r)=>{const o=mid?Math.floor((longest-l.length)/2):0;l.forEach((bits,i)=>{for(let j=0;j<7;j++)if(bits>>j&1)for(let a=0;a<k;a++)for(let d=0;d<k;d++){const X=(i+o)*k+a,Z=(r*9+j)*k+d;x.fillStyle=under;x.fillRect(X*sw+.5,Z*sh,sw-1,sh+.6)}});
   l.forEach((bits,i)=>{for(let j=0;j<7;j++)if(bits>>j&1)for(let a=0;a<k;a++)for(let d=0;d<k;d++)stitch(x,flat(((i+o)*k+a)*sw,((r*9+j)*k+d)*sh,sw,sh),night?col:'#2F4467')})})}}
/* The wool is a picture of one stitch, in 8.css. Here it only gets its size. */
function wool(){document.body.style.backgroundSize=`${sw}px ${sh}px`}
function hem(){const c=$('#hem'),w=c.clientWidth,h=c.clientHeight,x=size(c,w,h),k=sw*1.5;for(let i=0;i<w/k;i++){x.fillStyle=i%2?Y.b:dark(dark(Y.b));x.fillRect(i*k,0,k+1,h);if(i%2){x.fillStyle=dark(Y.b);for(let y=0;y<h;y+=sh)x.fillRect(i*k,y,k,1)}}}
/* a mitten. Its stitches are the bytes of the locked letter, row by row */
function mitten(){const c=$('#mitt'),x=c.getContext('2d');x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,840,800);x.translate(60,0);const w=22.5,h=18.4,out=Y.n==='#0E1623'?'#0E1623':Y.n;
 const width=r=>r<9?Math.round(9+11*Math.sqrt(1-((9-r)/9)**2)):20;let n=0;
 const cells=[],T=[0,2,4,5,6,6,6,6,6,6,6,7,7,6,5,4,3,2,1];
 for(let r=0;r<34;r++){const a=width(r);for(let i=0;i<a;i++)cells.push([13-a/2+i,r]);if(r>10&&r<30)for(let i=0;i<T[r-11];i++)cells.push([(r<22?24+(r<14?3-(T[r-11]>>1):0):23)+i,r])}
 x.save();x.translate(0,14);for(const[i,r]of cells){x.fillStyle=out;x.fillRect(i*w-5,r*h-6,w+10,h+14)}
 for(const[i,r]of cells)stitch(x,flat(i*w,r*h,w,h),Y['ncbg'.charAt(LETTER[n++%LETTER.length])]);
 for(let i=0;i<20;i++){x.fillStyle=i%2?Y.b:dark(dark(Y.b));x.fillRect((3+i)*w-(i?0:5),34*h,w+(i===0||i===19?5:1),7.4*h)}x.restore()}
/* the loose end, and the ball that it came from */
function ball(){const c=$('#ball'),b=$('#floor').getBoundingClientRect(),W=b.width,H=b.height,x=size(c,W,H),phone=W<=900,r=phone?66:135,cx=phone?W*.72:W*.76,cy=phone?148:H*.44;
 x.lineCap='round';x.lineWidth=phone?4:6.5;x.strokeStyle=Y.b;x.beginPath();const s=phone?W*.12:W*.5;x.moveTo(s,-4);x.bezierCurveTo(s+10,cy*.9,s+(phone?20:60),cy+r*1.5,cx-r*1.35,cy+r*.95);x.bezierCurveTo(cx-r*.9,cy+r*.8,cx-r*.7,cy+r*1.05,cx,cy+r*.96);x.stroke();
 x.fillStyle='#0002';x.beginPath();x.ellipse(cx,cy+r*.98,r*1.05,r*.13,0,0,TAU);x.fill();x.save();x.beginPath();x.arc(cx,cy,r,0,TAU);x.clip();x.fillStyle=dark(dark(Y.b));x.fillRect(cx-r,cy-r,2*r,2*r);
 const w=phone?4:6.5;for(const[a,ex,ey,n]of[[-.5,0,0,30],[.75,.25,.3,13],[2.1,-.35,.25,11],[1.5,.3,-.45,8]]){x.save();x.translate(cx+ex*r,cy+ey*r);x.rotate(a);const span=n===30?r*1.1:n*w*1.05/2;x.beginPath();if(n!==30){x.ellipse(0,0,r*.95,span,0,0,TAU);x.clip();x.fillStyle=dark(dark(Y.b));x.fillRect(-2*r,-2*r,4*r,4*r)}for(let i=-n;i<=n;i++){const y=i*w*1.12;x.strokeStyle=i%3?Y.b:shade(Y.b,1.18);x.lineWidth=w;x.beginPath();x.ellipse(0,y-r*.5,r*1.25,r*.5,0,.1,Math.PI-.1);x.stroke()}x.restore()}x.restore();
 // two needles
 x.lineWidth=phone?5:9;for(const[a,l]of[[-1.05,1.85],[-.6,1.75]]){const p=[cx+Math.cos(a)*r*.96,cy+Math.sin(a)*r*.96],q=[cx+Math.cos(a)*r*l,cy+Math.sin(a)*r*l];x.strokeStyle=Y.g;x.beginPath();x.moveTo(...p);x.lineTo(...q);x.stroke();x.fillStyle=dark(Y.g);x.beginPath();x.arc(...q,phone?7:12,0,TAU);x.fill()}}
let was,turns=0;
function knit(slow){dpr=Math.min(devicePixelRatio||1,2);const phone=innerWidth<=900;sw=phone?Math.min(8,innerWidth/90):Math.min(8,innerWidth*8/1240);sh=sw*.84;seed=5;Y={n:css('--navy'),b:css('--berry'),g:css('--gold'),c:css('--cream'),'.':css('--v1')};
 // a stitch is a whole number of pixels, so that the wool has no seams
 sw=Math.max(1,Math.floor(sw*dpr+.01))/dpr;sh=Math.max(1,Math.round(sh*dpr))/dpr;
 wool();for(const c of all('[data-band]'))band(c,BANDS[c.dataset.band]);words();yoke(slow===true);hem();mitten();ball();was=innerWidth}
knit(!matchMedia('(prefers-reduced-motion:reduce)').matches);Promise.all(['700 30px Typed','400 13px Typed'].map(f=>document.fonts?.load(f))).then(yokeLabel,()=>{});let timer;addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(()=>{if(was!==innerWidth)knit()},180)});
lights(knit);for(const d of all('details'))d.addEventListener('toggle',words);
drawings(40);
