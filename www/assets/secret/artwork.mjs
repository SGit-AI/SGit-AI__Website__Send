// Six drawings adapted from SGit Send Studio, 21 December 2026.
// The preview uses invented bytes. Only the final drawing receives the sealed bytes.
const tau = 2 * Math.PI
export const designs = [
    { name: 'Saturn', paint: saturn, night: true, palettes: [["#11152F","#8062BD","#FFB563","#FFF3D6"],["#0B1D34","#286885","#F56537","#FFF4CF"],["#120D3A","#824EDE","#2DEED1","#FFF0FE"]] },
    { name: 'Blossom', paint: blossom, night: false, palettes: [["#2C1C35","#C33451","#FB9D91","#FFF1D7"],["#1C1840","#21889A","#BDDE69","#FCF9DE"],["#11152F","#8062BD","#FFB563","#FFF3D6"]] },
    { name: 'Monarch', paint: monarch, night: false, palettes: [["#251629","#DA4721","#FFAC2A","#FFF3D4"],["#121945","#4259BB","#9FB2FF","#FAF7FF"],["#381634","#BF3466","#FA9677","#FFF2E4"]] },
    { name: 'Alpine', paint: alpine, night: true, palettes: [["#191B41","#7D4D9E","#FF8866","#FFF1CF"],["#0A263E","#127D94","#8CDCD9","#F2FAF6"],["#102F29","#318066","#ACCB52","#F5F4D8"]] },
    { name: 'Double helix', paint: helix, night: true, palettes: [["#031F30","#02ACAB","#FF765D","#FAFFEA"],["#2C1C35","#C33451","#FB9D91","#FFF1D7"],["#120D3A","#824EDE","#2DEED1","#FFF0FE"]] },
    { name: 'Liftoff', paint: liftoff, night: false, palettes: [["#0B1D34","#286885","#F56537","#FFF4CF"],["#032E32","#239789","#E1BD62","#F8F5D9"],["#1F1124","#D7401E","#FFAD1A","#FFFACE"]] }
]
export const moods = ['Original', 'Daylight', 'Night']
const sample = Uint8Array.from({length: 256}, (_, i) => (i * 73 + i * i * 17 + 43) & 255)

// Paint directly into the target surface. The caller owns its dimensions and the strip.
export function paintArtwork(ctx, box, design, mood = 0, data = sample) {
    const {paint, night, palettes} = designs[design]
    const colours = palettes[mood]
    const dark = mood === 0 ? night : mood === 2
    const bg = colours[dark ? 0 : 3], fg = colours[dark ? 3 : 0]
    // Each group of four marks represents one byte, most significant pair first.
    // Cycle short inputs to fill the pattern. Only the separate strip is read.
    const bytes = data.length <= 256 ? 256 : 1024
    if (!data.length || data.length > bytes) throw new RangeError('Unsupported artwork size')
    let mark = 0
    function symbol() {
        const j = mark++
        return colours[(data[(j >> 2) % data.length] >> (6 - 2 * (j % 4))) & 3]
    }
      function rect(x,y,w,h,colour,r=0){
        ctx.fillStyle=colour;
        if(!r){ctx.fillRect(x,y,w,h);return}
        ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
      }
      function dot(x,y,r,colour){
        ctx.fillStyle=colour;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
      }
      function curve(x,y,r,start,end,colour,thick){
        ctx.strokeStyle=colour;ctx.lineWidth=thick;
        ctx.beginPath();ctx.arc(x,y,r,start,end);ctx.stroke();
      }
      function path(points,colour){
        ctx.fillStyle=colour;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();
      }
    ctx.save()
    try {
        ctx.translate(box.x, box.y)
        ctx.scale(box.width / 1800, box.height / 830)
        ctx.beginPath()
        ctx.rect(0, 0, 1800, 830)
        ctx.clip()
        rect(0, 0, 1800, 830, bg)
        paint({ctx, colours, unit: Math.sqrt(bytes / 64), bytes, symbol, rect, dot, curve, path, bg, fg, mix})
        if (mark !== bytes * 4) throw new Error('Incomplete pattern')
    } finally {
        ctx.restore()
    }
}

    function mix(a,b,t){
      const rgb=[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t));
      return '#'+rgb.map(n=>n.toString(16).padStart(2,'0')).join('');
    }
    function spark(ctx,x,y,r,ink){
      ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.moveTo(r,0);
      for(const [a,b] of [[0,1],[-1,0],[0,-1],[1,0]]){ctx.quadraticCurveTo((a+b)*.14*r,(b-a)*.14*r,a*r,b*r)}
      ctx.fillStyle=ink;ctx.fill();ctx.restore();
    }
    function rng(seed){
      return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    }
    function line(ctx,points,col,w=1){
      ctx.lineWidth=w;ctx.strokeStyle=col;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
    }
    function seq(n,fn){return Array.from({length:n+1},(_,i)=>fn(i/n))}
    function ramp(g,...colours){
      colours.forEach((c,i)=>g.addColorStop(i/(colours.length-1),c));return g;
    }
    function glow(ctx,x,y,r,col,alpha=1){
      ctx.save();ctx.globalAlpha=alpha;
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,col);g.addColorStop(1,col+'00');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
    }
    function stars(ctx,n,col,seed=114,max=830){
      const rand=rng(seed);
      ctx.save();ctx.fillStyle=col;
      for(let i=0;i<n;i++){
        ctx.globalAlpha=.14+.86*rand();
        const x=1800*rand(),y=max*rand();
        if(i%47===0)spark(ctx,x,y,7+14*rand(),col);
        else{ctx.beginPath();ctx.arc(x,y,.5+2.7*rand()**3,0,tau);ctx.fill()}
      }
      ctx.restore();
    }
    function monarch({ctx,colours:c,unit:u,symbol,dot,path,bg,fg,mix}){
      const ink=c[0],cream=c[3],centre=[900,413];
      const pts=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
      const line=(a,col,w)=>{
        ctx.beginPath();ctx.lineWidth=w;ctx.strokeStyle=col;
        for(const [x,y] of a)ctx.lineTo(x,y);
        ctx.stroke();
      };
      const tints=[.04,.10,.16];
      ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
      for(const side of [-1,1]){
        ctx.save();ctx.translate(...centre);ctx.scale(side,1);
        // A light botanical silhouette behind the wings.
        for(let k=0;k<3;k++){
          const stem=t=>[430+k*148+t*(360-k*147)+42*Math.sin(t*3.8),459-t*(370+k*86)];
          const col=mix(bg,fg,tints[k]);
          line(pts(40,stem),col,5);
          for(let i=1;i<9;i++){
            const [x,y]=stem(i/9);
            ctx.save();ctx.translate(x,y);ctx.rotate((i%2?1:-1)*(.78-.03*i)+.2);
            ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-50,-46,-21,-88,0,-121);
            ctx.bezierCurveTo(12,-90,46,-46,0,0);ctx.fillStyle=col;ctx.fill();ctx.restore();
          }
        }
        for(const [x,y,r] of [[196,-302,6],[252,-252,11],[730,-245,7],[785,-127,13],[106,310,5],[66,252,9],[490,301,11]]){
          dot(x,y,r,mix(bg,c[1],.56));
        }
        ctx.restore();
      }
      for(const s of [-1,1]){
        const point=(x,y)=>[900+s*x,413+y];
        function silhouette(d){
          ctx.save();ctx.translate(900,413);ctx.scale(s,1);
          ctx.fillStyle=ink;ctx.beginPath();ctx.moveTo(...d[0]);
          for(let i=1;i<d.length;i++)ctx.bezierCurveTo(...d[i]);
          ctx.closePath();ctx.fill();ctx.restore();
        }
        silhouette([[9,9],[140,-14,333,-60,464,40],[536,98,459,212,384,291],[304,363,168,407,92,343],[18,275,38,114,9,9]]);
        silhouette([[16,24],[-6,-81,311,-351,602,-380],[715,-395,679,-242,604,-105],[545,17,442,91,352,81],[240,69,115,42,16,24]]);
        for(const upper of [false,true]){
          const along=(a,t)=>{
            const x0=upper?77+68*a:136-88*a;
            const y0=upper?-96+124*a:53+93*a;
            const x1=upper?462+156*Math.sin(a*3.02)-80*a:405-301*a+68*Math.sin(Math.PI*a);
            const y1=upper?-302+342*a-17*Math.sin(a*Math.PI):91+217*a+68*Math.sin(Math.PI*a);
            const bend=Math.sin(Math.PI*t);
            return point(x0+(x1-x0)*t+6*bend,y0+(y1-y0)*t+(upper?-23:6)*bend);
          };
          const rows=8*u,cols=(upper?10:6)*u;
          for(let j=0;j<rows;j++){
            const margin=j%u===0 ? .145 : .041;
            const a=(j+margin)/rows,b=(j+1-((j+1)%u===0 ? .145 : .041))/rows;
            for(let i=0;i<cols;i++){
              const t=(i+.5)/cols,[x,y]=along((a+b)/2,t);
              const t0=(i+.04)/cols,t1=(i+.96)/cols;
              const v=symbol(x,y);
              const corners=[...pts(3,z=>along(a+(b-a)*z,t0)),...pts(3,z=>along(b+(a-b)*z,t1))];
              path(corners,v);
            }
          }
          for(let i=0;i<8;i++){
            const p=along((i+.5)/8,0),q=point(21,upper?-8:22);
            const l=along((i+.1)/8,0),r=along((i+.9)/8,0);
            path([l,r,[(p[0]+2*q[0])/3,(p[1]+2*q[1])/3]],i%3===0?cream:c[1]);
          }
        }
        for(let i=0;i<25;i++){
          const a=i/24,x=482+151*Math.sin(3.03*a)-73*a,y=-331+363*a;
          dot(...point(x,y),i%3===0?8:4,cream);
        }
        for(let i=0;i<19;i++){
          const t=i/18;
          dot(...point(434-312*t+63*Math.sin(t*Math.PI),110+219*t+59*Math.sin(t*Math.PI)),i%2?5:9,cream);
        }
        for(let i=0;i<5;i++)dot(...point(573+i*13,-340+i*4),4+i%2*2,c[2]);
        line(pts(26,t=>point(12+103*t*t,-61-137*t+48*t*t)),fg,4);
        dot(...point(115,-150),8,fg);
      }
      ctx.fillStyle=ink;ctx.beginPath();ctx.ellipse(900,446,29,175,0,0,tau);ctx.fill();
      for(let j=0;j<7;j++)line([[885+j,464+17*j],[915-j,464+17*j]],mix(c[2],ink,.49),3);
      dot(900,323,31,ink);
      dot(888,316,5,cream);dot(912,316,5,cream);
      ctx.restore();
    }
    function alpine({ctx,colours:c,unit:u,symbol,rect,dot,path,bg,fg,mix}){
      const light=bg===c[3],horizon=492;
      let seed=251;
      const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
      const sky=ctx.createLinearGradient(0,0,0,502);
      sky.addColorStop(0,light?mix(c[1],c[3],.42):c[0]);
      sky.addColorStop(.64,light?c[3]:mix(c[1],c[2],.29));
      sky.addColorStop(1,c[2]);rect(0,0,1800,horizon,sky);
      for(let i=0;i<98;i++){
        const x=rand()*1800,y=rand()*280;
        dot(x,y,1.2+rand()*2.4,mix(c[3],c[1],.26));
      }
      const sun=light?c[3]:mix(c[3],c[2],.22);
      for(let i=4;i>0;i--){
        ctx.globalAlpha=.08;dot(1135,237,133+i*20,sun);
      }
      ctx.globalAlpha=1;dot(1135,237,137,sun);
      for(let j=0;j<18;j++){
        const y=235+rand()*145;
        rect(696+rand()*502,y,100+rand()*296,2+rand()*4,mix(c[2],c[3],.56));
      }
      const silhouette=(points,col)=>path([...points,[1800,494],[0,494]],col);
      silhouette([[0,184],[440,316],[744,211],[900,320],[1080,285],[1148,344],[1380,223],[1532,297],[1800,103]],mix(c[1],c[2],.41));
      for(const [x,y,w,h] of [[234,165,346,250],[470,104,453,372],[719,192,343,251],[1460,181,370,235],[1715,86,308,350]]){
        const base=mix(c[0],c[1],.66);
        path([[x-w,y+h],[x-w*.38,y+h*.38],[x-w*.28,y+h*.34],[x,y],[x+w*.19,y+h*.25],[x+w*.26,y+h*.26],[x+w,y+h]],base);
        path([[x,y],[x+w*.19,y+h*.25],[x+w*.26,y+h*.26],[x+w,y+h],[x+.31*w,y+h],[x+.08*w,y+.47*h],[x+.045*w,y+.56*h]],mix(c[1],c[2],.53));
        path([[x-w*.28,y+h*.34],[x,y],[x+w*.13,y+h*.17],[x+w*.09,y+h*.17],[x+w*.07,y+h*.28],[x-w*.03,y+h*.14],[x-w*.16,y+h*.41],[x-w*.135,y+h*.25]],mix(c[3],c[2],.65));
      }
      for(let layer=0;layer<3;layer++){
        const ridge=[];
        for(let x=0;x<=1800;x+=5){
          const y=468+layer*10-(1.1-layer*.26)*Math.abs(x-934)*.245+29*Math.sin(.007*x-1.8*layer)+8*Math.sin(.018*x)+rand()*5;
          ridge.push([x,y]);
        }
        silhouette(ridge,mix(c[0],c[1],.40-layer*.18));
      }
      for(let i=0;i<116;i++){
        const x=rand()*1800;
        const h=Math.pow(Math.abs(x-963)/960,2)*(136+rand()*210)+9;
        const w=h*.132;
        for(let j=0;j<5;j++){
          const y=494-h*(1-j*.183),r=w*(.51+j*.12);
          path([[x,y],[x+r,y+h*.317],[x,y+h*.27],[x-r,y+h*.32]],c[0]);
        }
      }
      for(let j=0;j<5;j++){
        const x=755+j*44,y=120-j*13+17*Math.sin(j*1.7),a=13+(j%2)*9;
        ctx.strokeStyle=c[0];ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x-a,y-8);
        ctx.quadraticCurveTo(x-4,y-8,x,y);ctx.quadraticCurveTo(x+4,y-8,x+a,y-9);ctx.stroke();
      }
      const water=ctx.createLinearGradient(0,horizon,0,830);
      water.addColorStop(0,mix(c[1],c[2],.35));water.addColorStop(1,bg);rect(0,horizon,1800,338,water);
      for(let j=0;j<100;j++)rect(1050+rand()*124,494+rand()*335,20+rand()*120,2+rand()*4,sun);
      const rows=8*u,cols=32*u,dy=306/rows;
      for(let j=0;j<rows;j++){
        const start=19+rand()*20;
        const xs=Array.from({length:cols+1},(_,i)=>start+(1800-2*start)*(i+(i&&i<cols?(rand()-.5)*.45:0))/cols);
        const y=506+dy*(j+.5);
        for(let i=0;i<cols;i++){
          const x=(xs[i]+xs[i+1])/2,w=(xs[i+1]-xs[i])*.96;
          const col=symbol(x,y);
          const h=dy*(.37+rand()*.46);
          path([[x-w*.5,y],[x-w*.36,y-h*.48],[x+w*.46,y-h*.5],[x+w*.5,y+h*.18],[x+w*.26,y+h*.45],[x-w*.46,y+h*.48]],col);
        }
      }
    }
function helix({ctx,colours:c,unit:u,bytes,symbol,rect,dot,curve,path,bg,fg,mix}){
  const PI=Math.PI, light=bg===c[3], dark=c[0], white=c[3];
  let seed=4267;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const stroke=(points,colour,width)=>{
    ctx.beginPath();ctx.strokeStyle=colour;ctx.lineWidth=width;
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
  };
  const place=(x,y)=>[x+.102*y,415+y-.102*(x-900)];
  const angle=x=>(x-60)*PI/420;
  const position=(x,d,delta=0)=>place(x,d*239*Math.sin(angle(x))+delta);
  function glow(x,y,r,colour,strength){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,colour);g.addColorStop(1,colour+'00');
    ctx.globalAlpha=strength;dot(x,y,r,g);ctx.globalAlpha=1;
  }
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  glow(284,160,614,c[1],.38);glow(1546,751,744,c[2],light ? .29:.32);
  for(let i=0;i<244;i++){
    const x=rand()*1800,y=rand()*830,r=(.6+rand()**5*13);
    const col=rand()<.5?c[1]:c[2];
    if(i<33)glow(x,y,r*11,col,.16);
    ctx.globalAlpha=.14+rand()*.54;
    dot(x,y,r,mix(col,fg,.4));ctx.globalAlpha=1;
  }
  for(const [x,y,scale,spin] of [[76,84,.8,.4],[1570,691,1.05,.2],[643,705,.42,.8],[1079,94,.55,.2]]){
    const p=(a,r=76)=>[x+Math.cos(a*PI/3+spin)*scale*r,y+Math.sin(a*PI/3+spin)*scale*r];
    const nodes=Array.from({length:6},(_,i)=>p(i));
    const tint=mix(bg,fg,light ? .24:.36);
    stroke([...nodes,nodes[0]],tint,3*scale);
    for(const i of [0,2,3,4]){
      stroke([p(i),p(i,131)],tint,2.3*scale);
      dot(...p(i,131),8*scale,tint);
    }
    for(let i=0;i<6;i++){
      const k=i%2?c[1]:c[2],rad=(11+i%3*3)*scale,pt=p(i);
      dot(...pt,rad,mix(bg,k,.71));
      dot(pt[0]-.25*rad,pt[1]-.36*rad,.30*rad,mix(k,white,.83));
    }
  }
  const extent=(x,d)=>{
    const z=d*Math.cos(angle(x));
    return (33+9*z)*Math.sqrt(1+2.56*z*z);
  };
  for(const d of [-1,1]){
    const col=d<0?c[1]:c[2];
    for(const k of [-1,1])for(let a=0;a<4;a++){
      const curve=[];
      for(let x=-44;x<1850;x+=5)curve.push(position(x,d,k*(55+a*6)*Math.sqrt(1+2.56*Math.cos(angle(x))**2)));
      ctx.globalAlpha=.09+.032*a;
      stroke(curve,mix(col,fg,.12),1.7);ctx.globalAlpha=1;
    }
  }
  const centres=[];
  ctx.save();ctx.transform(1,-.102,.102,1,0,506.8);
  for(let h=0;h<4;h++){
    const xs=60+420*h,side=h%2?-1:1;
    for(let i=0;i<8*u;i++){
      const pitch=268/(8*u),x=xs+76+pitch*(i+.5);
      const inner=d=>239*Math.abs(Math.sin(angle(x)))-extent(x,d*side)+1;
      const top=inner(-1),bottom=inner(1);
      const origin=[x,-top-7],end=[x,bottom+7];
      stroke([origin,end],mix(c[0],c[1],light ? .50:.34),pitch*.85);
      for(let j=0;j<8*u;j++){
        const w=pitch*.72,dy=(bottom+top-4)/(8*u),ht=dy*.9;
        const y=-top+2+(j+.5)*dy;
        const [px,py]=place(x,y),fill=symbol(px,py);
        rect(x-w/2,y-ht/2,w,ht,fill,u<4?Math.min(w,ht)*.29:0);
        if(u<4){
          rect(x-w*.44,y-ht*.41,w*.13,ht*.82,mix(fill,white,.29),w*.06);
          rect(x+w*.29,y-ht*.42,w*.14,ht*.84,mix(fill,dark,.35),w*.07);
        }
        centres.push([Math.floor(px),Math.floor(py),fill]);
      }
    }
  }
  ctx.restore();
  // Draw the near strand last at each crossing. The highlights follow its depth.
  for(let h=0;h<=4;h++)for(const front of [-1,1]){
    const d=(h%2?-1:1)*front,colour=d<0?c[1]:c[2];
    const x0=60+420*h-210,x1=x0+420;
    const at=(x,k)=>position(x,d,extent(x,d)*k);
    const edge=(a,b,k)=>Array.from({length:67},(_,i)=>at(a+(b-a)*i/66,k));
    const tone=(v,m)=>{
      const res=ctx.createLinearGradient(...place(x0,0),...place(x1,0));
      res.addColorStop(0,m);res.addColorStop(.29,v);res.addColorStop(.71,v);res.addColorStop(1,m);
      return res;
    };
    const mid=mix(colour,dark,.16);
    const band=(k,ink,r,r2=r)=>stroke(edge(x0,x1,k),tone(mix(tint,ink,r),mix(mid,ink,r2)),k===1?4:2);
    const tint=front>0?colour:mix(colour,dark,.32);
    path(edge(x0,x1,-1).concat(edge(x1,x0,1)),tone(tint,mid));
    for(let s=0;s<20;s++){
      const a=-1+s/10,b=a+.111;
      const shaded=mix(tint,dark,.43*Math.max(0,a+.25));
      const shine=.56*Math.exp(-13*(a+.54)**2)+.16*Math.exp(-18*(a-.9)**2);
      const value=mix(shaded,white,shine*(front>0?1:.68));
      const seam=mix(mix(mid,dark,.43*Math.max(0,a+.25)),white,shine*.84);
      path(edge(x0,x1,a).concat(edge(x1,x0,b)),tone(value,seam));
    }
    band(-1,white,.52);band(1,dark,.4);
    band(-.58,white,front>0 ? .84:.52,.68);
    band(.85,white,.23);
    for(let i=0;i<13;i++){
      const x=x0+(i+.5)*420/13;
      const [px,py]=at(x,.04);
      const r=(front>0?9:6.5);
      dot(px,py,r,mix(tint,dark,.3));
      dot(px-1,py-1,r*.72,mix(tint,white,.23));
      dot(px-r*.25,py-r*.25,r*.32,mix(tint,white,.8));
    }
  }
  for(const [x,y,col] of centres)rect(x,y,1,1,col);
  ctx.restore();
}

function blossom({ctx,colours:c,unit:u,bytes,symbol,rect,dot,curve,path,bg,fg,mix}){
  let seed=6909;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const [ink,rose,peach,cream]=c,day=bg===cream, pi=Math.PI;
  const sky=ctx.createLinearGradient(0,0,0,650);
  sky.addColorStop(0,day?mix(cream,peach,.24):ink);
  sky.addColorStop(.81,day?cream:mix(ink,rose,.72));
  sky.addColorStop(1,day?mix(cream,peach,.45):mix(rose,peach,.6));
  rect(0,0,1800,660,sky);
  if(!day)for(let i=0;i<130;i++)dot(rand()*1800,rand()*385,rand()*2+1,cream);
  seed=652;
  const sun=day?mix(rose,peach,.18):peach;
  dot(1440,287,198,sun);
  for(const [x,y,w,h] of [[1151,287,196,5],[1510,312,250,6],[1558,300,107,4],[1451,330,349,3],[1126,372,250,7],[1225,387,265,5],[1050,394,291,4]]){
    rect(x,y,w,h,mix(cream,peach,day? .18:.57),h/2);
  }
  const mtn=mix(ink,rose,day? .36:.22);
  path([[494,640],[856,553],[1064,476],[1184,408],[1244,365],[1306,364],[1314,368],[1350,364],[1468,445],[1626,524],[1800,572],[1800,660]],mtn);
  path([[880,640],[1244,365],[1308,365],[1089,630]],mix(mtn,rose,.22));
  path([[1345,366],[1487,553],[1693,590],[1559,527],[1468,445]],mix(ink,mtn,.5));
  path([[1064,476],[1184,408],[1244,365],[1306,364],[1314,368],[1350,364],[1468,445],[1510,467],[1384,414],[1421,459],[1353,415],[1368,478],[1307,400],[1283,421],[1287,397],[1201,467],[1231,418],[1148,482],[1188,430]],day?cream:mix(peach,cream,.66));
  for(const [x,y,r] of [[1121,344,16],[1176,327,18],[1168,364,12],[1632,219,19],[1675,234,12],[1714,190,16]]){
    path([[x-r,y-r*.4],[x-r*.49,y-r*.41],[x,y-r*.08],[x+r*.4,y-r*.46],[x+r,y-r*.47],[x,y+r*.2]],ink);
  }
  for(let i=0;i<3;i++){
    const ridge=[];
    for(let j=0;j<=140;j++){
      const x=j*1800/140;
      const y=500+62*i+42*Math.cos(x*.005+2*i)+16*Math.sin(.021*x)+5*rand()-60*Math.abs(x-1150)/1200;
      ridge.push([x,y]);
    }
    path([...ridge,[1800,673],[0,673]],mix(day?cream:rose,mtn,.29+.19*i));
  }
  rect(0,644,1800,186,mix(cream,rose,day? .32:.64));
  for(let i=0;i<290;i++){
    const x=rand()*1800,y=645+rand()*186;
    const v=Math.abs(x-1440+40);
    const col=v<120+rand()*96?mix(cream,peach,rand()*.9):mix(mtn,cream,.50+.4*rand());
    rect(x,y,19+rand()*125,1+rand()*4,col);
  }
  for(let i=0;i<2;i++){
    const start=1000+i*354,end=1830;
    const coords=[[1850,800],[start,710+i*90]];
    const col=mix(ink,rose,.18-i*.13);
    for(let j=0;j<163;j++){
      const t=j/160,x=start+(end-start)*t,y=710+i*90-112*t+12*Math.sin(t*5+5);
      coords.push([x,y]);
      const h=rand()*rand()*t*95;
      path([[x-h*.21,y+7],[x-h*.1,y-h*.63],[x,y-h],[x+h*.2,y+7]],col);
    }
    path(coords,col);
  }
  // Undulating trunk, diverging boughs and recursive twigs.
  const stroke=(x,y,a,b,d,e,w,r,fill=ink)=>{
    const vx=e-y,vy=x-d,len=Math.hypot(vx,vy)||1;
    const nx=vx/len*.5,ny=vy/len*.5;
    ctx.beginPath();ctx.moveTo(x+w*nx,y+w*ny);
    ctx.quadraticCurveTo(a+w*.61*nx,b+w*.61*ny,d+r*nx,e+r*ny);
    ctx.lineTo(d-r*nx,e-r*ny);
    ctx.quadraticCurveTo(a-w*.61*nx,b-w*.61*ny,x-w*nx,y-w*ny);
    ctx.closePath();ctx.fillStyle=fill;ctx.fill();
    dot(d,e,r/2,fill);
  };
  path([[0,707],[118,742],[257,727],[425,750],[552,774],[730,803],[865,829],[865,836],[0,836]],ink);
  ctx.beginPath();ctx.moveTo(112,791);
  ctx.bezierCurveTo(386,756,80,537,337,439);
  ctx.bezierCurveTo(464,402,508,322,642,318);
  ctx.bezierCurveTo(476,377,483,422,371,490);
  ctx.bezierCurveTo(194,589,460,717,536,789);
  ctx.closePath();ctx.fillStyle=ink;ctx.fill();
  stroke(164,762,273,730,279,655,34,7,mix(ink,peach,.30));
  stroke(268,603,226,571,344,466,11,2,mix(ink,peach,.32));
  stroke(267,531,222,421,243,290,41,15);
  stroke(239,401,142,297,-5,317,26,9);
  stroke(420,433,631,424,845,332,44,15);
  stroke(810,344,962,321,1088,215,24,6);
  stroke(575,399,849,524,1020,381,31,3);
  stroke(536,364,472,247,333,196,35,8);
  stroke(521,338,544,151,789,107,32,5);
  stroke(612,194,791,271,917,154,20,2);
  stroke(227,478,152,422,-9,463,24,6);
  const pads=[];
  function twig(x,y,dx,dy,l){
    const X=x+dx,Y=y+dy;
    stroke(x,y,x+dx*.42+dy*.15,y+dy*.4-dx*.18,X,Y,2**l*2,l?2**l:1);
    if(!l){pads.push([X,Y,42+rand()*35]);return}
    for(const sign of [-1,1]){
      const a=sign*(.46+rand()*.64),h=.53+rand()*.18;
      twig(X,Y,h*(dx*Math.cos(a)-dy*Math.sin(a)),h*(dx*Math.sin(a)+dy*Math.cos(a)),l-1);
    }
  }
  for(const [x,y,X,Y] of [
    [105,338,29,267],[94,325,70,215],[47,452,10,400],[143,441,108,367],[226,316,181,194],[243,315,290,197],[390,236,316,143],
    [477,283,390,202],[540,267,492,135],[601,223,634,125],[679,140,762,105],[764,119,849,84],[844,209,954,102],[916,165,1062,155],
    [808,218,909,239],[1072,229,1173,163],[997,291,1102,277],[855,326,871,234],[736,365,743,280],[646,400,598,317],[788,455,884,394],
    [960,418,1056,364],[849,448,931,472],[594,404,685,454],[441,427,514,472],[348,435,370,314],[237,451,164,438],[91,447,39,490]
  ])twig(x,y,(X-x)*.7,(Y-y)*.7,2);
  function petal(x,y,r,t,col){
    const cs=r*Math.cos(t),sn=r*Math.sin(t);
    const pt=(a,b)=>[x+cs*a-sn*b,y+sn*a+cs*b];
    ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(...pt(-1,0));
    ctx.bezierCurveTo(...pt(-.3,-1),...pt(.83,-.98),...pt(1,-.2));
    ctx.lineTo(...pt(.69,0));ctx.lineTo(...pt(1,.26));
    ctx.bezierCurveTo(...pt(.68,.92),...pt(-.3,1),...pt(-1,0));ctx.fill();
  }
  const shades=Array.from({length:16},(_,i)=>mix(rose,peach,i/15));
  for(const [x,y,r] of pads){
    for(let j=0;j<33;j++){
      const t=rand()*pi*2,d=r*Math.sqrt(rand());
      petal(x+d*Math.cos(t)*1.3,y+d*Math.sin(t)*.73,6.5+rand()*10,t,shades[Math.floor(16*rand())]);
    }
  }
  for(let i=0;i<85;i++)petal(rand()*1360,395+rand()*399,4+rand()*7,rand()*6.3,rand()>.47?peach:rose);
  // Rank candidate sites on a jittered hexagonal lattice by proximity to the tips.
  const candidates=[],step=58/u;
  for(let j=0;j<560/(step*.87);j++)for(let k=0;k<1225/step;k++){
    const x=24+step*(k+(j%2)*.5+rand()*.11),y=20+step*(j*.87+rand()*.11);
    let distance=1e6;
    for(const [a,b,r] of pads){
      const d=((x-a)**2*.47+(y-b)**2)/(r*r);
      if(d<distance)distance=d;
    }
    candidates.push([x,y,distance+rand()*.31]);
  }
  candidates.sort((a,b)=>a[2]-b[2]);
  const r=step*.233;
  for(const [x,y] of candidates.slice(0,bytes)){
    const a=rand()*2*pi;
    for(let i=0;i<4;i++){
      const t=a+i*pi*.5,X=x+r*Math.cos(t),Y=y+r*Math.sin(t);
      const col=symbol(X,Y);
      petal(X,Y,r*.97,t,col);
    }
    dot(x,y,r*.21,day?peach:cream);
  }
}

function saturn({ctx,colours:c,unit:u,symbol,rect,dot,path,bg,fg,mix}){
  const [dark,hue,gold,pearl]=c, day=bg===pearl;
  const pi=Math.PI,turn=2*pi,tilt=-.322,C=Math.cos(tilt),S=Math.sin(tilt),q=.34,R=332;
  const space=day?mix(pearl,hue,.19):dark;
  let state=649;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const grad=(g,stops)=>{for(const [t,s] of stops)g.addColorStop(t,s);return g};
  const seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
  const at=(x,y)=>[900+x*C-y*S,415+x*S+y*C];
  const ring=(r,t)=>at(r*Math.cos(t),q*r*Math.sin(t));
  const line=(pts,colour,width)=>{
    ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.beginPath();
    pts.forEach(([x,y],j)=>j?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
  };
  ctx.save();
  const sky=grad(ctx.createRadialGradient(795,370,90,795,370,940),[
    [0,mix(space,hue,.66)],[.44,mix(space,hue,.22)],[1,space]]);
  rect(0,0,1800,830,sky);
  for(let i=0;i<710;i++){
    const x=rand()*1800,y=rand()*830,sz=.55+Math.pow(rand(),4)*2.9;
    dot(x,y,sz,mix(space,i%4?fg:gold,.24+.66*rand()));
  }
  for(const [x,y,r] of [[101,391,15],[312,240,24],[536,62,12],[456,709,12],[1220,678,21],[1490,461,14],[1682,696,26],[1555,79,10],[1312,161,12]]){
    const col=mix(fg,gold,.45);
    path(seq(8,i=>[x+Math.cos(i*turn)*r*(i*8%2? .17:1),y+Math.sin(i*turn)*r*(i*8%2? .19:1.37)]),col);
    dot(x,y,r*.21,fg);
  }
  // Small moons and their crescent rims.
  for(const [x,y,r] of [[192,148,63],[1491,599,91],[1624,538,22],[411,132,14],[1137,750,9]]){
    const moon=grad(ctx.createRadialGradient(x-r*.72,y-r*.68,0,x-r*.72,y-r*.68,r*1.9),[
      [0,pearl],[.33,mix(gold,hue,.42)],[.39,hue],[.65,mix(hue,dark,.68)],[1,dark]]);
    dot(x,y,r,moon);
    ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,turn);ctx.clip();
    for(let i=0;i<22;i++){
      dot(x+(rand()-.5)*r*2,y+(rand()-.5)*r*2,r*(rand()*.14+.02),dark+'1b');
    }
    ctx.restore();
  }
  // Fine continuous dust bands behind the discontinuous data bands.
  function rings(a){
    const band=(lo,hi,col)=>path([...seq(120,z=>ring(hi,a+pi*z)),...seq(120,z=>ring(lo,a+pi*(1-z)))],col);
    band(361,395,mix(dark,hue,.59));
    band(399,620,mix(dark,hue,.36));
    band(631,790,mix(dark,hue,.60));
    band(793,805,mix(gold,hue,.47));
    band(810,816,mix(gold,pearl,.34));
    for(const r of [354,369,378,381,391,399,442,487,531,575,620,633,685,737,790,802,823,830]){
      line(seq(152,z=>ring(r,a+pi*z)),mix(hue,pearl,rand()*.6+.16),rand()*2+.85);
    }
  }
  rings(pi);
  // Curved bands of clouds, with sidelight and a wide penumbra.
  ctx.save();ctx.translate(900,415);ctx.rotate(tilt);
  dot(0,0,R+4,mix(gold,pearl,.66));
  dot(0,0,R,gold);ctx.beginPath();ctx.arc(0,0,R,0,turn);ctx.clip();
  const cloud=(x,t)=>[x,t+q*.81*Math.sqrt(Math.max(0,R*R-t*t-x*x))];
  const stripe=(y,h,s)=>path([...seq(132,z=>cloud((2*z-1)*R,y)),...seq(132,z=>cloud((1-2*z)*R,y+h))],s);
  const cream=mix(gold,pearl,.64),amber=mix(hue,gold,.74),ochre=mix(hue,gold,.48);
  for(const [y,h,col] of [[-332,75,amber],[-260,125,cream],[-232,8,pearl],[-202,15,mix(cream,gold,.28)],[-160,19,amber],[-120,80,mix(cream,gold,.33)],[-95,12,pearl],[-62,24,amber],[-34,60,cream],[34,67,amber],[70,17,ochre],[111,74,cream],[199,66,amber],[255,85,ochre]]){
    stripe(y,h,col);
  }
  for(let i=0;i<114;i++)stripe(rand()*647-324,rand()*6+.5,(i%2?pearl:hue)+(i%3?'32':'54'));
  for(let i=0;i<105;i++){
    const y=rand()*610-305,x=rand()*630-315,s=rand()*69+5;
    line(seq(12,t=>cloud(x+s*t,y)),(i%3?pearl:hue)+'64',.8+rand()*2.7);
  }
  const shade=grad(ctx.createRadialGradient(-246,-106,4,-246,-106,600),[
    [0,pearl+'65'],[.34,gold+'00'],[.52,hue+'50'],[.64,hue+'9c'],[.65,dark+'82'],[.88,dark+'e8'],[1,dark+'fa']]);
  rect(-R,-R,R*2,R*2,shade);
  stripe(-23,54,dark+'80');stripe(37,16,dark+'a1');
  const rim=grad(ctx.createRadialGradient(0,0,R-45,0,0,R),[[0,pearl+'00'],[.89,gold+'07'],[1,pearl+'87']]);
  dot(0,0,R,rim);
  ctx.restore();
  rings(0);
  // The rear arc stops before the planet. Each track gains cells as its radius grows.
  const centres=[];
  for(let row=0;row<8;row++){
    const n=(25+row*2)*u,lo=row<5?400+44*row:634+(row-5)*52;
    const dr=(row<5?44:52)/u,reach=Math.acos((R+4)/lo),span=pi+2*reach;
    for(let j=0;j<u;j++)for(let i=0;i<n;i++){
      const r=lo+j*dr,d=(i+.5)/n,angle=d*span-reach;
      const [x,y]=ring(r+dr/2,angle),ink=symbol(x,y);
      const gap=(.028+.028/u),start=angle-span*(.5-gap)/n,end=angle+span*(.5-gap)/n;
      const count=u<4?5:1;
      path([...seq(count,t=>ring(r+dr*gap,start+(end-start)*t)),...seq(count,t=>ring(r+dr*(1-gap),end+(start-end)*t))],ink);
      if(u>=4)centres.push([Math.floor(x),Math.floor(y),ink]);
    }
  }
  for(const [x,y,col] of centres)rect(x,y,1,1,col);
  ctx.restore();
}

function liftoff({ctx,colours:c,unit:u,symbol,rect,dot,curve,path,bg,fg,mix}){
  const [ink,mid,red,cream]=c,rand=rng(49);
  const light=bg===cream;
  const gradient=ramp(ctx.createLinearGradient(1000,800,750,0),mix(mid,bg,.52),mix(mid,ink,.1),ink);
  rect(0,0,1800,830,gradient);stars(ctx,155,cream,56,715);
  const sun=light?red:mid;
  dot(441,222,145,sun);
  ctx.save();ctx.beginPath();ctx.arc(441,222,145,0,tau);ctx.clip();
  for(let j=0;j<9;j++)rect(285,228+j*17,325,1+j*1.13,mix(ink,mid,.76));
  ctx.restore();
  for(let i=0;i<3;i++){
    const a=[739,678,531][i],b=[140,243,146][i];
    line(ctx,[[a,b],[a+120,b-40]],mix(cream,mid,.4),2);
    spark(ctx,a+120,b-40,13,cream);
  }
  for(const [x,y,r] of [[1713,81,8],[768,415,9],[125,78,7],[1511,321,15],[1127,105,6]])spark(ctx,x,y,r,cream);
  const ground=(t,k)=>[1800*t,685+140*Math.sin(t*4.2)-k+40*Math.sin(t*29+4.1*k)+18*Math.cos(t*116)];
  for(const k of [106,60,-44])path([...seq(62,t=>ground(t,k)),[1800,830],[0,830]],k===106?mix(mid,cream,.36):k===60?mix(ink,mid,.53):ink);
  for(const [offset,w,col] of [[0,5,cream],[18,2,mid],[-50,9,red]])line(ctx,[[1050,820+offset],[1800,611+offset]],col,w);
  for(let layer=0;layer<3;layer++){
    const fog=layer===0?mix(mid,ink,.75):layer===1?mix(mid,cream,.67):cream;
    for(let i=0;i<22;i++){
      const x=rand()*940-80,y=410+layer*121+x*.255+90*rand();
      dot(x,y,72+80*rand(),fog);
    }
  }
  const point=(x,y)=>[1130+x*.922+y*.387,321-x*.387+y*.922];
  const flame=(t,v)=>point(-852+t*835+(1-t)*(28*(1-v*v)+11*Math.sin(v*3.14)),v*(182-140*t)+23*Math.sin(t*5.6)*(1-t));
  for(const [w,col] of [[1.13,cream],[1.065,red],[1,ink]]){
    path(seq(40,t=>flame(t,w)).concat(seq(40,t=>flame(1-t,-w))),col);
  }
  const m=32*u,n=8*u;
  for(let j=0;j<n;j++)for(let i=0;i<m;i++){
    const v=(j+.5)*2/n-1,base=.007+.937*(i+.5)/m;
    const cell=(d,h)=>flame(base+.937*d/m,v+2*h/n);
    const [px,py]=cell(0,0),col=symbol(px,py);
    path([cell(-.45,-.43),cell(.495,-.43),cell(.47,.43),cell(-.5,.43)],col);
  }
  // Parallel pinstripes in the plume.
  for(let i=0;i<13;i++){
    const v=(i%2?1:-1)*(1.19+i*.096);
    line(ctx,seq(23,t=>flame(t*.52+randBase(i),v)),i%3?cream:red,i%3?2:4);
  }
  function randBase(i){return .03+.036*i}
  function polygon(pts,col){path(pts.map(([x,y])=>point(x,y)),col)}
  polygon([[-32,-60],[-32,60],[75,44],[75,-44]],ink);
  polygon([[-20,-46],[-20,46],[26,36],[26,-36]],mid);
  for(const sign of [1,-1]){
    polygon([[5,sign*29],[-86,sign*175],[81,sign*144],[230,sign*49]],ink);
    polygon([[47,sign*39],[-63,sign*155],[78,sign*130],[219,sign*42]],red);
    polygon([[-40,sign*150],[111,sign*83],[63,sign*132]],mix(red,ink,.34));
  }
  function hull(x){
    return 66*Math.pow(1-x, .76)+235*x*(1-x);
  }
  const side=(t,k)=>point(t*494+9,k*hull(t));
  path(seq(60,t=>side(t,1)).concat(seq(60,t=>side(1-t,-1)),[side(0,1)]),cream);
  path(seq(60,t=>side(t,1)).concat(seq(60,t=>side(1-t,.5))),mix(mid,cream,.61));
  path(seq(36,t=>side(.72+.28*t,1)).concat(seq(36,t=>side(1-.28*t,-1))),red);
  for(const [t,w,col] of [[.04,.055,red],[.113,.02,ink],[.66,.016,mid]])path([side(t,1),side(t,-1),side(t+w,-1),side(t+w,1)],col);
  for(const [r,col] of [[60,ink],[52,red],[46,cream],[40,mid]])dot(...point(237,-10),r,col);
  curve(...point(237,-10),31,3.22,4.56,cream,6);
  polygon([[-61,0],[75,-13],[142,0],[75,13]],red);
}


// Native radio groups support arrow keys and the user's system colour scheme.
export function mountPicker(root) {
    function group(title, name, choices, thumbnails) {
        const field = document.createElement('fieldset')
        const legend = document.createElement('legend')
        legend.textContent = title
        const row = document.createElement('div')
        row.className = thumbnails ? 'art-grid' : 'pick'
        field.append(legend, row)
        const inputs = choices.map((choice, index) => {
            const input = document.createElement('input')
            Object.assign(input, { type: 'radio', name, value: String(index), checked: index === 0, autocomplete: 'off' })
            const label = document.createElement('label')
            if (thumbnails) {
                const canvas = document.createElement('canvas')
                canvas.width = 360
                canvas.height = 166
                canvas.setAttribute('aria-hidden', 'true')
                label.append(canvas)
            }
            label.append(input, ' ' + choice)
            row.append(label)
            return input
        })
        root.append(field)
        return () => inputs.findIndex(input => input.checked)
    }
    const design = group('Artwork', 'artwork', designs.map(item => item.name), true)
    const mood = group('Colours', 'mood', moods, false)
    function preview() {
        root.querySelectorAll('canvas').forEach((canvas, i) => {
            paintArtwork(canvas.getContext('2d'), {x: 0, y: 0, width: canvas.width, height: canvas.height}, i, mood())
        })
    }
    root.addEventListener('change', e => { if (e.target.name === 'mood') preview() })
    preview()
    return () => ({ design: design(), mood: mood(), paintArtwork })
}
