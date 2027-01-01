/* maker.mjs: a second program that makes our pictures, for test_nine.mjs (Issues__Send #713). It was written on 31 December 2026 from the page /agents/make/ and the pages for readers alone,
 * by a helper of cl-1.send.skill that had seen no code of this site. That is what it is here for: keep it apart from the code of the site, and import none of it. If it no longer fits, look first
 * whether a format changed without /agents/make/. Changed since: three letters and digits more for the mark of two halves, the picture given back in place of a file, no card and letter, and a file picture as high as
 * /open/ wants it, which the page did not say then: this test found that.
 * And `inside` of filePic, for test_read_py.mjs: another name and text in the key part, as a signed file has.
 * Only for the test: nobody read it for security, and a picture for a person is made with send.mjs or on the page. */
import crypto from 'node:crypto'; import zlib from 'node:zlib';
export const sha=b=>crypto.createHash('sha256').update(b).digest();
export const rnd=n=>crypto.randomBytes(n);
export const cat=(...a)=>Buffer.concat(a.map(x=>typeof x==='string'?Buffer.from(x,'utf8'):Buffer.isBuffer(x)?x:Buffer.from(x)));
export const u16=n=>{const b=Buffer.alloc(2);b.writeUInt16BE(n);return b}, u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b};
export const now=()=>Math.floor(Date.now()/1000);
export function crc16(b){let c=0xffff;for(const x of b){c^=x<<8;for(let i=0;i<8;i++)c=(c&0x8000?(c<<1)^0x1021:c<<1)&0xffff}return c}
export function gcm(key,nonce,pt,aad){const c=crypto.createCipheriv('aes-256-gcm',key,nonce);if(aad)c.setAAD(aad);return cat(c.update(pt),c.final(),c.getAuthTag())}
export const spkiName=s=>sha(s).subarray(0,8);
export const wrap=(spki,k)=>crypto.publicEncrypt({key:crypto.createPublicKey({key:spki,format:'der',type:'spki'}),padding:crypto.constants.RSA_PKCS1_OAEP_PADDING,oaepHash:'sha256'},k);
export const saltText=s=>s.toString('base64url');
export const passKey=(w,salt)=>crypto.pbkdf2Sync(w.normalize('NFC').trim().split(/\s+/u).join(' '),saltText(salt),600000,32,'sha256');
// opt: name,end(seconds),words,spki,key,nonce,salt
export function secret(text,o={}){
  const t=Buffer.from(text,'utf8'); if(t.length>1500)throw Error('too long');
  const end=o.end?Math.ceil(o.end/900):0;
  const kind=o.words!==undefined?2:o.spki?3:1;
  const head=cat([0x10|kind],u32(end).subarray(1),[0]);
  let key=o.key||rnd(32); const nonce=o.nonce||rnd(12); let mid;
  if(kind===1)mid=key; else if(kind===2){mid=o.salt||rnd(16);key=passKey(o.words,mid)} else mid=cat(spkiName(o.spki),wrap(o.spki,key));
  const name=Buffer.from(o.name||''); const inner=cat([name.length],name,t);
  const pre=cat(head,mid);
  const all=cat(pre,nonce,gcm(key,nonce,inner,kind===3?pre:head));
  return cat(all,u16(crc16(all)));
}
export function halves(text,o={}){
  const A='abcdefghjkmnpqrstuvwxyz23456789'; const mark=o.mark||Array.from({length:4},()=>A[crypto.randomInt(A.length)]).join('');
  const s=secret(text,{...o,name:mark});
  return {mark,part:cat('part.',mark,s.subarray(0,5),s.subarray(37)),key:cat('key.',mark,s.subarray(5,37))};
}
// Reed-Solomon
const EX=new Uint8Array(512),LG=new Uint8Array(256);{let x=1;for(let i=0;i<255;i++){EX[i]=x;LG[x]=i;x<<=1;if(x&256)x^=0x11d}for(let i=255;i<512;i++)EX[i]=EX[i-255]}
const mul=(a,b)=>a&&b?EX[LG[a]+LG[b]]:0;
let GEN=[1];for(let i=0;i<64;i++){const n=new Array(GEN.length+1).fill(0);GEN.forEach((g,j)=>{n[j]^=g;n[j+1]^=mul(g,EX[i])});GEN=n}
export function rs(msg){const r=new Uint8Array(64);for(const m of msg){const f=m^r[0];r.copyWithin(0,1);r[63]=0;if(f)for(let j=0;j<64;j++)r[j]^=mul(f,GEN[j+1])}return Buffer.from(r)}
export const shape=T=>{const B=Math.max(1,Math.ceil(T/255));return{B,L:Math.floor(T/B)}};
export const holds=(T,n)=>{const{B,L}=shape(T);return L>64&&n+6<=B*(L-64)};
export function coded(data,T,dbg={}){
  if(!holds(T,data.length))throw Error('does not fit');
  const{B,L}=shape(T),n=u16(data.length);
  const env=cat(n,u32(zlib.crc32(cat([1],n,data))),data);
  const m=cat(env,Buffer.alloc(B*(L-64)-env.length)),out=Buffer.alloc(T);
  for(let b=0;b<B;b++){const x=m.subarray(b*(L-64),(b+1)*(L-64)),r=rs(x);dbg.env=env;dbg.rep=r;cat(x,r).forEach((v,i)=>out[i*B+b]=v)}
  dbg.before=Buffer.from(out);dbg.pat=Buffer.alloc(T);
  let s=0x5347;for(let i=0;i<T;i++){s^=s<<13;s^=s>>>17;s^=s<<5;dbg.pat[i]=s&255;out[i]^=s&255}
  return out;
}
export const COL=[[0x0b,0x1f,0x33],[0x14,0xb8,0xa6],[0xf5,0x9e,0x0b],[0xf6,0xf2,0xe9]];
export const two=b=>[...b].flatMap(x=>[x>>6,x>>4&3,x>>2&3,x&3]);
export function cells(data,R,D){
  const T=Math.floor((R*D-40)/4),v=[0,0,0,1,1,1,1,0].map(b=>b?0:3),e=[0,1,2,3,0,1,2,3];
  const a=[...v,...v,...v,...e,...two(coded(data,T))];while(a.length<R*D-8)a.push(3);return[...a,...e];
}
// raster
export class Pic{constructor(w,h,c=COL[3]){this.w=w;this.h=h;this.d=Buffer.alloc(w*h*3);this.rect(0,0,w,h,c)}
  set(x,y,c){const i=(y*this.w+x)*3;this.d[i]=c[0];this.d[i+1]=c[1];this.d[i+2]=c[2]}
  rect(x,y,w,h,c){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)this.set(i,j,c)}
  png(){const row=this.w*3,raw=Buffer.alloc((row+1)*this.h);for(let y=0;y<this.h;y++)this.d.copy(raw,y*(row+1)+1,y*row,(y+1)*row);
    const ch=(t,b)=>{const x=cat(t,b);return cat(u32(b.length),x,u32(zlib.crc32(x)))};
    return cat([137,80,78,71,13,10,26,10],ch('IHDR',cat(u32(this.w),u32(this.h),[8,2,0,0,0])),ch('IDAT',zlib.deflateSync(raw)),ch('IEND',Buffer.alloc(0)))}}
export function strip(data,R,D,px,pic,ox=0,oy=0){
  const c=cells(data,R,D);pic||=new Pic((D+20)*px,(R+4)*px);
  const put=(x,y,k)=>pic.rect(ox+x*px,oy+y*px,px,px,COL[k]);
  for(let y=0;y<R+4;y++)for(let x=0;x<D+20;x++)put(x,y,3);
  const M=[0,0,0,3,0,3,0,3];
  for(let y=0;y<R;y++){M.forEach((k,i)=>{put(2+i,y+2,k);put(D+17-i,y+2,k)});for(let x=0;x<D;x++)put(10+x,y+2,c[x*R+y])}
  return pic;
}
export function choose(n,w,h){let best;for(let R=8;R<=160;R++){let D=8;while(!(R*D>40&&holds(Math.floor((R*D-40)/4),n)))D+=8;
  const px=Math.min(Math.floor(w/(D+20)),Math.floor(h/(R+4)));if(!best||px>best.px||(px===best.px&&R*D<best.R*best.D))best={R,D,px}}
  if(best.px<6)throw Error('cells under 6 pixels');return best}
export function card1080(data){const W=1080,H=1080,b=choose(data.length,1000,1000);
  const p=new Pic(W,H,[0xe3,0xec,0xef]);const w=(b.D+20)*b.px,h=(b.R+4)*b.px;strip(data,b.R,b.D,b.px,p,(W-w)>>1,(H-h)>>1);return p.png()}
// file picture
export function filePart(name,file,key,nonce){const j=Buffer.from(JSON.stringify({filename:name}));return cat(nonce,gcm(key,nonce,cat('SGMETA',[0],u32(j.length),j,file)))}
export function filePic(name,file,o={}){
  const key=o.key||rnd(32),d=o.d||0,W=o.W||640,card=o.card||0,k43=key.toString('base64url');
  const kp=Buffer.from(o.inside?'s.'+secret(o.inside.text,{name:o.inside.name}).toString('base64url'):o.words||o.spki?'s.'+secret(k43,{words:o.words,spki:o.spki,name:'key'}).toString('base64url'):k43);
  const fp=filePart(name,file,key,o.nonce||rnd(12)),body=cat(kp,fp),q=8-d,rows=Math.max(Math.ceil(body.length*8/(W*3*q)),Math.ceil(W*4/3)-card-1);
  const hdr=cat('SGFP',[1,d],u32(card),u32(W),u32(fp.length),u16(kp.length),sha(body));
  const H=card+rows+1;if(W<32||W>4096||H>16384||W*H>12e6)throw Error('size');
  const p=new Pic(W,H);
  const wr=(bytes,first,n,low,look)=>{let bit=0;const N=bytes.length*8,r=rnd(n*8>>>0);for(let i=0;i<n;i++){let v=0;for(let b=0;b<low;b++,bit++)v=v<<1|(bit<N?bytes[bit>>3]>>(7-(bit&7))&1:r[i]>>b&1);p.d[first+i]=(look(i)>>low<<low)|v}};
  wr(body,card*W*3,rows*W*3,q,i=>(Math.floor(i/3)%W>>5)&1?192:64);
  wr(hdr,(H-1)*W*3,W*3,6,()=>128);
  return{pic:p,body,hdr,rows,H}}
