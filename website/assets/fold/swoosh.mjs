/* swoosh.mjs: the swift comes apart into dots, and together again. By cg-1.send.design@dinis (ChatGPT) for Issues__Send #348, chosen by Dinis on 26 December 2026. Decoration only: no data of a file is in it.
 * makeSwoosh({ parts, body, white, mint, smooth, clamp }) gives draw(context, t), t from 0 to 1, in a space of 480 x 196. */
export function makeSwoosh({parts,body,white,mint,smooth,clamp}) {
  const tau=2*Math.PI, count=168;
  const mix=(a,b,t)=>a+(b-a)*t;
  const ramp=(t,a,b)=>smooth((t-a)/(b-a));
  const palette=[white,mint,'#ffd187','#a7b6ff','#5cf2d9','#76ceff',white,'#ffac9e'];
  let seed=348;
  function rand(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }

  // Root crease, then tip crease as a fraction of the panel's reach.
  // Coordinates are in the approved 64-unit Fold drawing.
  const hinges=[
    [29,30,38,14,3,3,.57], [26,41,32,47,6,61,.53],
    [30,39,46,39,25,49,.54], [32,30,47,25,40,15,.61],
    [27,34,28,40,2,38,.54], [29,31.388,24,37.511,51,26,.67],
    [51,26,47,37,63,30,.58]
  ].map(([x,y,u,v,tx,ty,ratio])=>{
    const angle=Math.atan2(v-y,u-x),cos=Math.cos(angle),sin=Math.sin(angle);
    const tip=(-(tx-x)*sin+(ty-y)*cos)*ratio;
    return {x,y,angle,cos,sin,tip};
  });
  const timing=[0,.085,.04,.065,.095,.12,.105];
  const colours=[white,white,white,mint,mint,mint,mint];
  const backs=['#86add5','#b6d4ff','#8ebbe8','#128e91','#20b6b1','#1aa297','#98fff0'];
  function fold(i,t){
    const k=timing[i];
    const root=2.49*ramp(t,.115+k,.265+k*.38);
    const tip=-2.83*ramp(t,.056+k*.68,.185+k*.55);
    const gather=ramp(t,.196+k*.4,.313+k*.26);
    const {x,y}=hinges[i];
    return {root,tip,gather,dx:(33-x)*gather,dy:(32-y)*gather};
  }
  // Project the two adjoining faces independently, sharing the moving crease.
  function face(c,i,f,end){
    const {x,y,angle,tip}=hinges[i];
    const a=f.root+(end?f.tip:0),scale=Math.cos(a);
    const shift=end ? tip*(Math.cos(f.root)-scale) : 0;
    c.save();
    c.translate(x+f.dx,y+f.dy);
    c.rotate(angle);
    c.translate(0,shift);
    c.scale(1,scale);
    c.beginPath();
    const high=(tip>0)===end;
    c.rect(-100,high?tip-.03:tip-100,200,100.03);c.clip();
    c.rotate(-angle);c.translate(-x,-y);
    c.fillStyle=scale<0?backs[i]:colours[i];c.fill(parts[i]);
    const light=Math.abs(Math.sin(a));
    if(light>.001){
      c.fillStyle='rgba(8,50,94,'+(.42*light)+')';c.fill(parts[i]);
      c.strokeStyle='rgba(220,254,255,'+(.7*light)+')';
      c.lineWidth=.38;c.stroke(parts[i]);
    }
    c.restore();
  }
  const scratch=document.createElement('canvas').getContext('2d');
  const seats=Array.from({length:count},(_,j)=>{
    const i=j%7;
    let x,y;
    do {x=64*rand();y=64*rand()} while(!scratch.isPointInPath(parts[i],x,y));
    const h=hinges[i];
    return {i,along:(x-h.x)*h.cos+(y-h.y)*h.sin,across:-(x-h.x)*h.sin+(y-h.y)*h.cos};
  });
  // Shuffle destinations across facets so a group can never travel as a unit.
  const destinations=seats.slice();
  for(let i=count-1;i>0;i--){
    const j=Math.floor(rand()*(i+1));
    [destinations[i],destinations[j]]=[destinations[j],destinations[i]];
  }
  const dots=seats.map((start,j)=>({
    start,end:destinations[j],colour:palette[j%palette.length],
    delay:rand()-.5,phase:rand()*tau,spin:(rand()<.5?-1:1)*(.7+rand()*.9),
    depth:rand(),radius:Math.sqrt(rand()),size:1.17+rand()*1.66,
    out:rand()*.045,back:rand()*.044
  }));

  function bird(t){
    const incoming=t>.5,local=incoming?1-t:t;
    const pull=ramp(local,.047,.20),kick=ramp(local,.17,.34);
    const x=incoming?386+9*pull-21*kick:94-12*pull+24*kick;
    const y=91+6*pull-3*kick;
    const angle=(incoming?1:-1)*(.135*pull-.42*kick);
    return {x,y,angle,scale:1.92-.18*kick,folds:parts.map((_,i)=>fold(i,local))};
  }
  function seat(s,b){
    const {i,along,across}=s, h=hinges[i], f=b.folds[i];
    const tip=across/h.tip>1;
    const d=tip?h.tip*Math.cos(f.root)+(across-h.tip)*Math.cos(f.root+f.tip):across*Math.cos(f.root);
    const x=h.x+f.dx+along*h.cos-d*h.sin-32,y=h.y+f.dy+along*h.sin+d*h.cos-32;
    return [b.x+b.scale*(x*Math.cos(b.angle)-y*Math.sin(b.angle)),
            b.y+b.scale*(y*Math.cos(b.angle)+x*Math.sin(b.angle))];
  }
  function position(p,t,b){
    const local=Math.min(t,1-t),enter=t<.5;
    const blend=ramp(local,.225+(enter?p.out:p.back),.365+(enter?p.out:p.back));
    const travel=clamp((t-.32-p.delay*.208)/.36);
    const u=smooth(travel);
    const arc=tau*u;
    const phase=p.phase+tau*p.spin*(t-.23)*2.13;
    const depth=Math.cos(phase);
    const dx=35*p.radius*depth+14*Math.sin(p.phase+12*t);
    const dy=(37+10*Math.cos(2*arc))*p.radius*Math.sin(phase)+8*Math.cos(p.phase-17*t);
    const x=106+268*u+dx;
    const y=91+34*Math.sin(arc)+dy;
    const home=seat(enter?p.start:p.end,b);
    const alpha=ramp(local,.21+(enter?p.out:p.back),.284+(enter?p.out:p.back));
    return {x:mix(home[0],x,blend),y:mix(home[1],y,blend),alpha,
      r:p.size*(.76+.22*depth+.2*p.depth)*(.66+.34*blend)};
  }
  function draw(c,t){
    const local=Math.min(t,1-t),b=bird(t);
    if(local<.34){
      c.save();c.translate(b.x,b.y);c.rotate(b.angle);c.scale(b.scale,b.scale);c.translate(-32,-32);
      if(local<=.056){
        c.fillStyle=white;for(let i=0;i<3;i++)c.fill(parts[i]);
        c.fillStyle=mint;c.fill(body);
      }else{
        for(const i of [1,2,4,0,3,5,6]){
          c.globalAlpha=1-ramp(local,.228+timing[i]*.36,.294+timing[i]*.35);
          face(c,i,b.folds[i],false);face(c,i,b.folds[i],true);
        }
      }
      c.restore();
    }
    if(local<=.21)return;
    const trail=ramp(local,.27,.43);
    const history=[b];
    if(trail>0)for(let j=1;j<=4;j++)history.push(bird(t-j*.006*trail));
    const points=dots.map(p=>position(p,t,b));
    c.save();c.lineCap='round';
    for(let i=0;i<count;i++){
      const p=dots[i],point=points[i];
      if(!trail||!point.alpha)continue;
      let last=point;c.strokeStyle=p.colour;
      for(let j=1;j<history.length;j++){
        const q=position(p,t-j*.006*trail,history[j]);
        c.globalAlpha=.075*(5-j)*point.alpha*trail;
        c.lineWidth=point.r*(1.7-j*.33);
        c.beginPath();c.moveTo(last.x,last.y);c.lineTo(q.x,q.y);c.stroke();
        last=q;
      }
    }
    for(let i=0;i<count;i++){
      const p=dots[i],{x,y,r,alpha}=points[i];
      if(!alpha)continue;
      c.globalAlpha=alpha*(.72+.28*p.depth);c.fillStyle=p.colour;
      c.beginPath();c.arc(x,y,r,0,tau);c.fill();
    }
    c.restore();
  }
  return {draw};
}
