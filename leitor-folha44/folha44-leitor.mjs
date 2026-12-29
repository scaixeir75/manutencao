// Leitor local da folha «44 - Rotina Diária». Sem rede, sem dependências, sem guardar a fotografia.
// Entrada: {data,width,height} RGBA (ImageData). Ver lerFolha() no fim.
const RW=770,RH=590,W=1540,H=1180; // referência a meia escala; folha endireitada em 1540x1180

/* ── Álgebra pequena ── */
function solve(A,b,n){ // Gauss com pivô; A em linhas
  for(let i=0;i<n;i++){let p=i;for(let r=i+1;r<n;r++)if(Math.abs(A[r*n+i])>Math.abs(A[p*n+i]))p=r;
    if(Math.abs(A[p*n+i])<1e-12)return null;
    if(p!==i){for(let c=0;c<n;c++){const t=A[i*n+c];A[i*n+c]=A[p*n+c];A[p*n+c]=t;}const t=b[i];b[i]=b[p];b[p]=t;}
    for(let r=i+1;r<n;r++){const f=A[r*n+i]/A[i*n+i];if(!f)continue;for(let c=i;c<n;c++)A[r*n+c]-=f*A[i*n+c];b[r]-=f*b[i];}}
  for(let i=n-1;i>=0;i--){for(let c=i+1;c<n;c++)b[i]-=A[i*n+c]*b[c];b[i]/=A[i*n+i];}
  return b;
}
function blur(src,w,h,s){
  const r=Math.ceil(s*2.5),k=[];let t=0;for(let i=-r;i<=r;i++){const v=Math.exp(-i*i/(2*s*s));k.push(v);t+=v;}
  const a=new Float32Array(w*h),o=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=0;for(let i=-r;i<=r;i++)v+=k[i+r]*src[y*w+Math.min(w-1,Math.max(0,x+i))];a[y*w+x]=v/t;}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=0;for(let i=-r;i<=r;i++)v+=k[i+r]*a[Math.min(h-1,Math.max(0,y+i))*w+x];o[y*w+x]=v/t;}
  return o;
}
const samp=(a,w,h,x,y,out=0)=>{if(x<0||y<0||x>w-1.001||y>h-1.001)return out;const i=x|0,j=y|0,u=x-i,v=y-j,p=j*w+i;return(a[p]*(1-u)+a[p+1]*u)*(1-v)+(a[p+w]*(1-u)+a[p+w+1]*u)*v;};

/* ── Vermelho reduzido, para encontrar a tabela ── */
function redMap(img,f){
  const w=Math.floor(img.width/f),h=Math.floor(img.height/f),o=new Float32Array(w*h),d=img.data,W0=img.width;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0,n=0;const x0=Math.floor(x*f),x1=Math.floor((x+1)*f),y0=Math.floor(y*f),y1=Math.floor((y+1)*f);
    for(let yy=y0;yy<y1;yy+=2)for(let xx=x0;xx<x1;xx+=2){const p=(yy*W0+xx)*4,m=d[p]+d[p+1]+d[p+2]+30;s+=Math.max(0,d[p]-(d[p+1]+d[p+2])/2-8)*3/m;n++;}
    o[y*w+x]=s/n/1.1;}
  return{a:o,w,h};
}
function level(a){const v=Array.from(a).filter(x=>x>.2).sort((x,y)=>x-y),t=v.length?v[v.length*.6|0]:1;for(let i=0;i<a.length;i++)a[i]=Math.min(1,a[i]/t);}
function boxOf(m){ // caixa das linhas/colunas com bastante vermelho
  const c=new Float32Array(m.w),r=new Float32Array(m.h);for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++)if(m.a[y*m.w+x]>.4){c[x]++;r[y]++;}
  const run=(v,t)=>{let a=0,b=v.length-1;while(a<b&&v[a]<t)a++;while(b>a&&v[b]<t)b--;return[a,b];};
  return[run(c,m.h*.16),run(r,m.w*.2)];
}
function refineH(T,tw,th,S,sw,sh,p,iters){ // p: h0..h7, ref(px de T, normalizado) -> foto
  const cx=tw/2,cy=th/2,sc=tw/2;
  let gx=new Float32Array(sw*sh),gy=new Float32Array(sw*sh);
  for(let y=1;y<sh-1;y++)for(let x=1;x<sw-1;x++){gx[y*sw+x]=(S[y*sw+x+1]-S[y*sw+x-1])/2;gy[y*sw+x]=(S[(y+1)*sw+x]-S[(y-1)*sw+x])/2;}
  let err=1e9;
  for(let it=0;it<iters;it++){
    const A=new Float64Array(64),b=new Float64Array(8),J=new Float64Array(8);let e2=0,n=0;
    for(let y=2;y<th-2;y+=2)for(let x=2;x<tw-2;x+=2){
      const u=(x-cx)/sc,v=(y-cy)/sc,z=1+p[6]*u+p[7]*v,X=(p[0]*u+p[1]*v+p[2])/z,Y=(p[3]*u+p[4]*v+p[5])/z;
      if(X<1||Y<1||X>sw-2.01||Y>sh-2.01)continue;
      const e=T[y*tw+x]-samp(S,sw,sh,X,Y),a=samp(gx,sw,sh,X,Y),c=samp(gy,sw,sh,X,Y),w=1/(1+e*e*16);
      J[0]=a*u/z;J[1]=a*v/z;J[2]=a/z;J[3]=c*u/z;J[4]=c*v/z;J[5]=c/z;const q=-(a*X+c*Y)/z;J[6]=q*u;J[7]=q*v;
      for(let i=0;i<8;i++){b[i]+=w*J[i]*e;for(let j=i;j<8;j++)A[i*8+j]+=w*J[i]*J[j];}
      e2+=Math.min(1,e*e);n++;}
    if(n<tw*th*.08)return{p,err:1};
    for(let i=0;i<8;i++){for(let j=0;j<i;j++)A[i*8+j]=A[j*8+i];A[i*8+i]*=1.001;A[i*8+i]+=1e-9;}
    const d=solve(A,b,8);if(!d)break;for(let i=0;i<8;i++)p[i]+=d[i];err=Math.sqrt(e2/n);
    if(Math.abs(d[2])+Math.abs(d[5])+Math.abs(d[0])+Math.abs(d[4])<.01)break;}
  return{p,err};
}

/* ── Deformação: homografia + polinómio de grau 5 ── */
const TERMS=[];for(let i=0;i<6;i++)for(let j=0;j<6;j++)if(i+j<=5)TERMS.push([i,j]);
const NB=TERMS.length;
function basis(x,y,o){const u=x/W*2-1,v=y/H*2-1,pu=[1],pv=[1];for(let i=1;i<6;i++){pu[i]=pu[i-1]*u;pv[i]=pv[i-1]*v;}for(let k=0;k<NB;k++)o[k]=pu[TERMS[k][0]]*pv[TERMS[k][1]];return o;}
function mapPoint(m,x,y,o,tmp){
  const h=m.h,z=h[6]*x+h[7]*y+1;let X=(h[0]*x+h[1]*y+h[2])/z,Y=(h[3]*x+h[4]*y+h[5])/z;
  if(m.cx){basis(x,y,tmp);for(let k=0;k<NB;k++){X+=m.cx[k]*tmp[k];Y+=m.cy[k]*tmp[k];}}
  o[0]=X;o[1]=Y;return o;
}
function fitH(P,ok){ // DLT ponderado simples, coordenadas normalizadas
  const s=1/800,A=new Float64Array(64),b=new Float64Array(8);
  for(let i=0;i<P.length;i++){if(!ok[i])continue;const[x0,y0,X0,Y0]=P[i],x=x0*s,y=y0*s,X=X0*s,Y=Y0*s;
    for(const[r,t]of[[[x,y,1,0,0,0,-x*X,-y*X],X],[[0,0,0,x,y,1,-x*Y,-y*Y],Y]])for(let a=0;a<8;a++){b[a]+=r[a]*t;for(let c=0;c<8;c++)A[a*8+c]+=r[a]*r[c];}}
  const h=solve(A,b,8);if(!h)return null;return[h[0],h[1],h[2]/s,h[3],h[4],h[5]/s,h[6]*s,h[7]*s];
}
function fitModel(P){
  const n=P.length;let ok=new Uint8Array(n).fill(1),m=null;const o=[0,0],tmp=new Float64Array(NB);
  const med=v=>{v=v.slice().sort((a,b)=>a-b);return v.length?v[v.length>>1]:0;};
  for(let it=0;it<5;it++){const h=fitH(P,ok);if(!h)return null;m={h};const e=P.map(p=>{mapPoint(m,p[0],p[1],o,tmp);return Math.hypot(o[0]-p[2],o[1]-p[3]);});const t=Math.max(8,3*med(e.filter((_,i)=>ok[i])));ok=Uint8Array.from(e,v=>v<t?1:0);}
  const base=m;
  for(let it=0;it<6;it++){
    const A=new Float64Array(NB*NB),bx=new Float64Array(NB),by=new Float64Array(NB);
    for(let i=0;i<n;i++){if(!ok[i])continue;const p=P[i];mapPoint({h:base.h},p[0],p[1],o,tmp);const rx=p[2]-o[0],ry=p[3]-o[1];basis(p[0],p[1],tmp);
      for(let a=0;a<NB;a++){bx[a]+=tmp[a]*rx;by[a]+=tmp[a]*ry;for(let c=0;c<NB;c++)A[a*NB+c]+=tmp[a]*tmp[c];}}
    for(let a=0;a<NB;a++)A[a*NB+a]+=.12;
    const cx=solve(A.slice(),bx,NB),cy=solve(A.slice(),by,NB);if(!cx||!cy)return null;m={h:base.h,cx,cy};
    const e=P.map(p=>{mapPoint(m,p[0],p[1],o,tmp);return Math.hypot(o[0]-p[2],o[1]-p[3]);});const t=Math.max(3,2.5*med(e.filter((_,i)=>ok[i])));ok=Uint8Array.from(e,v=>v<t?1:0);m.res=med(e.filter((_,i)=>ok[i]));m.n=ok.reduce((a,b)=>a+b,0);
  }
  return m;
}
function warp(img,m,x0,y0,x1,y1,step,cb){ // percorre a folha endireitada
  const o=[0,0],tmp=new Float64Array(NB),d=img.data,w=img.width,h=img.height,G=8;
  const nx=Math.ceil((x1-x0)/G)+1,ny=Math.ceil((y1-y0)/G)+1,gx=new Float32Array(nx*ny),gy=new Float32Array(nx*ny);
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){mapPoint(m,x0+i*G,y0+j*G,o,tmp);gx[j*nx+i]=o[0];gy[j*nx+i]=o[1];}
  let k=0;
  for(let y=y0;y<y1;y+=step)for(let x=x0;x<x1;x+=step){const a=(x-x0)/G,b=(y-y0)/G,X=samp(gx,nx,ny,Math.min(a,nx-1.01),Math.min(b,ny-1.01)),Y=samp(gy,nx,ny,Math.min(a,nx-1.01),Math.min(b,ny-1.01));
    let r=255,g=255,l=255;
    if(X>=0&&Y>=0&&X<w-1&&Y<h-1){const i=X|0,j=Y|0,u=X-i,v=Y-j,p=(j*w+i)*4,q=p+w*4,A=(1-u)*(1-v),B=u*(1-v),C=(1-u)*v,D=u*v;
      r=d[p]*A+d[p+4]*B+d[q]*C+d[q+4]*D;g=d[p+1]*A+d[p+5]*B+d[q+1]*C+d[q+5]*D;l=d[p+2]*A+d[p+6]*B+d[q+2]*C+d[q+6]*D;}
    cb(k++,r,g,l);}
}
function matchPatches(img,m,ref,rad,first){
  const g=new Float32Array(RW*RH),ok=new Uint8Array(RW*RH);
  warp(img,m,0,0,W,H,2,(k,r,gg,b)=>{g[k]=gg;ok[k]=b-r>14||(r===255&&b===255&&gg===255)?0:1;});
  const P=[],HP=11,o=[0,0],tmp=new Float64Array(NB);
  for(let cy=HP+2;cy<RH-HP-1;cy+=16)for(let cx=HP+2;cx<RW-HP-1;cx+=18){
    let s=0,s2=0,n=0;const pts=[];
    for(let y=-HP;y<=HP;y++)for(let x=-HP;x<=HP;x++){const v=ref[(cy+y)*RW+cx+x];s+=v;s2+=v*v;n++;}
    const mean=s/n,sd=Math.sqrt(s2/n-mean*mean);if(sd<9)continue;
    // precisa de textura nas duas direcoes
    let ax=0,ay=0;for(let y=-HP;y<=HP;y++)for(let x=-HP;x<HP;x++)ax+=Math.abs(ref[(cy+y)*RW+cx+x+1]-ref[(cy+y)*RW+cx+x]);
    for(let y=-HP;y<HP;y++)for(let x=-HP;x<=HP;x++)ay+=Math.abs(ref[(cy+y+1)*RW+cx+x]-ref[(cy+y)*RW+cx+x]);
    if(Math.min(ax,ay)<n*.9)continue;
    for(let y=-HP;y<=HP;y++)for(let x=-HP;x<=HP;x++)pts.push(((cy+y)*RW+cx+x),y*RW+x);
    const score=(dx,dy,st)=>{const X=cx+dx,Y=cy+dy;if(X<HP||Y<HP||X>=RW-HP||Y>=RH-HP)return-1;let c=0,sa=0,sb=0,saa=0,sbb=0,sab=0;for(let i=0;i<pts.length;i+=2*st){const q=Y*RW+X+pts[i+1];if(!ok[q])continue;const a=ref[pts[i]],b=g[q];c++;sa+=a;sb+=b;saa+=a*a;sbb+=b*b;sab+=a*b;}
      if(c<pts.length/2/st*.6)return-1;const va=saa-sa*sa/c,vb=sbb-sb*sb/c;return va>0&&vb>40?(sab-sa*sb/c)/Math.sqrt(va*vb):-1;};
    let best=-1,bx=0,by=0;const st=first?3:1;
    for(let dy=-rad;dy<=rad;dy++)for(let dx=-rad;dx<=rad;dx++){const v=score(dx,dy,st);if(v>best){best=v;bx=dx;by=dy;}}
    if(best<(first?.7:.75)||Math.abs(bx)===rad||Math.abs(by)===rad)continue;
    const c0=score(bx,by,1),l=score(bx-1,by,1),r=score(bx+1,by,1),u=score(bx,by-1,1),d=score(bx,by+1,1);
    const sx=l>-1&&r>-1&&l+r-2*c0<0?Math.max(-.6,Math.min(.6,(l-r)/(2*(l+r-2*c0)))):0,sy=u>-1&&d>-1&&u+d-2*c0<0?Math.max(-.6,Math.min(.6,(u-d)/(2*(u+d-2*c0)))):0;
    mapPoint(m,(cx+bx+sx)*2,(cy+by+sy)*2,o,tmp);P.push([cx*2,cy*2,o[0],o[1]]);}
  return P;
}
/** Encontra e endireita a folha. Devolve {m,...} ou {erro}. */
export function alinhar(img,ref){
  const f=img.width/330,S=redMap(img,f),tw=RW/2|0,th=RH/2|0;
  const T0=new Float32Array(tw*th);for(let y=0;y<th;y++)for(let x=0;x<tw;x++)T0[y*tw+x]=(ref.red[2*y*RW+2*x]+ref.red[2*y*RW+2*x+1]+ref.red[(2*y+1)*RW+2*x]+ref.red[(2*y+1)*RW+2*x+1])/4/130;
  level(T0);level(S.a);
  const bT=boxOf({a:T0,w:tw,h:th}),bS=boxOf(S);
  if(bS[0][1]-bS[0][0]<S.w*.25||bS[1][1]-bS[1][0]<S.h*.2)return{erro:'nao-encontrada'};
  let best=null;
  const kx=(bS[0][1]-bS[0][0])/(bT[0][1]-bT[0][0]),ky=(bS[1][1]-bS[1][0])/(bT[1][1]-bT[1][0]);
  for(const[zx,ang]of[[1,0],[.94,0],[1.06,0],[1,.05],[1,-.05]]){
    const c=tw/2,sx=kx*zx,mx=(bS[0][0]+bS[0][1])/2-((bT[0][0]+bT[0][1])/2-tw/2)*sx,my=(bS[1][0]+bS[1][1])/2-((bT[1][0]+bT[1][1])/2-th/2)*ky;
    let p=[c*sx,-ang*c*ky,mx,ang*c*sx,c*ky,my,0,0],r;
    for(const s of[6,3,1.4])r=refineH(blur(T0,tw,th,s),tw,th,blur(S.a,S.w,S.h,s),S.w,S.h,p,s>5?40:25);
    if(!best||r.err<best.err)best={p:r.p.slice(),err:r.err};
    if(best.err<.13)break;}
  if(!(best.err<.3))return{erro:'nao-encontrada',err:best.err};
  // passa para coordenadas inteiras: ref 1540x1180 -> foto
  const p=best.p,sc=tw/2,k=1/(4*sc),ox=-(tw/2)/sc,oy=-(th/2)/sc,z=1+p[6]*ox+p[7]*oy;
  const row=(a,b,c)=>[a*k/z,b*k/z,(a*ox+b*oy+c)/z];
  const r0=row(p[0],p[1],p[2]),r1=row(p[3],p[4],p[5]);
  let m={h:[r0[0]*f,r0[1]*f,r0[2]*f,r1[0]*f,r1[1]*f,r1[2]*f,p[6]*k/z,p[7]*k/z]};
  for(const[rad,first]of[[14,true],[7,false],[3,false]]){const P=matchPatches(img,m,ref.gray,rad,first);if(P.length<70)return{erro:'nao-encontrada',n:P.length,err:best.err};const q=fitModel(P);if(!q)return{erro:'nao-encontrada'};m=q;m.total=P.length;}
  if(m.res>2.2||m.n<120||m.n/m.total<.45)return{erro:'desfocada',res:m.res,n:m.n};
  return{m,err:best.err};
}

/* ── Rede pequena que lê uma linha manuscrita ── */
export function lerModelos(buf){
  const dv=new DataView(buf);if(dv.getUint32(0,false)!==0x4634344d)throw new Error('Ficheiro do leitor inválido.');
  const n=dv.getUint32(4,true),hdr=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,n)));let p=8+n;
  return hdr.map(L=>L.map(l=>{const sc=new Float32Array(buf.slice(p,p+4*l.o));p+=4*l.o;const b=new Float32Array(buf.slice(p,p+4*l.o));p+=4*l.o;const k=l.i*l.kh*l.kw,q=new Int8Array(buf,p,l.o*k),w=new Float32Array(l.o*k);
    for(let o=0;o<l.o;o++)for(let j=0;j<k;j++)w[o*k+j]=q[o*k+j]*sc[o];p+=l.o*k;p+=(4-p%4)%4;return{...l,w,b};}));
}
function conv(x,ch,h,w,l){
  const ph=l.pad[0],pw=l.pad[1],sh=l.st[0],sw=l.st[1],kh=l.kh,kw=l.kw,H2=((h+2*ph-kh)/sh|0)+1,W2=((w+2*pw-kw)/sw|0)+1,o=new Float32Array(l.o*H2*W2);
  // entrada com margem, para o ciclo interior não ter condições
  const hp=h+2*ph,wp=w+2*pw,xp=ph||pw?new Float32Array(ch*hp*wp):x;
  if(xp!==x)for(let c=0;c<ch;c++)for(let y=0;y<h;y++)xp.set(x.subarray((c*h+y)*w,(c*h+y+1)*w),(c*hp+y+ph)*wp+pw);
  const W3=l.w,N=H2*W2,S=hp*wp;
  for(let c=0;c<l.o;c++){const O=c*N;o.fill(l.b[c],O,O+N);
    if(kh===3&&kw===3)for(let i=0;i<ch;i++){const q=(c*ch+i)*9,a=W3[q],b=W3[q+1],d=W3[q+2],e=W3[q+3],f=W3[q+4],g=W3[q+5],j=W3[q+6],k=W3[q+7],m=W3[q+8];
      for(let y=0;y<H2;y++){let p=i*S+y*sh*wp,r=p+wp,t=r+wp,z=O+y*W2;for(const Z=z+W2;z<Z;z++,p+=sw,r+=sw,t+=sw)o[z]+=a*xp[p]+b*xp[p+1]+d*xp[p+2]+e*xp[r]+f*xp[r+1]+g*xp[r+2]+j*xp[t]+k*xp[t+1]+m*xp[t+2];}}
    else for(let i=0;i<ch;i++)for(let a=0;a<kh;a++)for(let b=0;b<kw;b++){const v=W3[((c*ch+i)*kh+a)*kw+b];
      for(let y=0;y<H2;y++){let p=i*S+(y*sh+a)*wp+b,z=O+y*W2;for(const Z=z+W2;z<Z;z++,p+=sw)o[z]+=v*xp[p];}}
    if(l.relu)for(let j=O;j<O+N;j++)if(o[j]<0)o[j]=0;}
  return[o,l.o,H2,W2];
}
function correr(mod,im){let x=im,c=1,h=60,w=240;for(const l of mod)[x,c,h,w]=conv(x,c,h,w,l);
  const T=w,p=new Float32Array(T*c);for(let t=0;t<T;t++){let m=-1e9,s=0;for(let k=0;k<c;k++)m=Math.max(m,x[k*w+t]);for(let k=0;k<c;k++)s+=p[t*c+k]=Math.exp(x[k*w+t]-m);for(let k=0;k<c;k++)p[t*c+k]/=s;}return{p,T,c};}
const CH='0123456789,-m',NEG=-1e9,la=(a,b)=>{if(a<b){const t=a;a=b;b=t;}return b<-1e8?a:a+Math.log1p(Math.exp(b-a));};
function feixe({p,T,c},K=24){
  let B=new Map([['',[0,NEG]]]);
  for(let t=0;t<T;t++){const o=[];for(let k=0;k<c;k++)o.push(Math.log(p[t*c+k]+1e-7));const N=new Map(),get=s=>{let v=N.get(s);if(!v)N.set(s,v=[NEG,NEG]);return v;};
    for(const[s,[pb,pn]]of B){const tot=la(pb,pn),last=s.at(-1),v=get(s);v[0]=la(v[0],tot+o[0]);if(s)v[1]=la(v[1],pn+o[CH.indexOf(last)+1]);
      for(let k=1;k<c;k++)if(o[k]>-9){const ch=CH[k-1],q=get(s+ch);q[1]=la(q[1],(last===ch?pb:tot)+o[k]);}}
    B=new Map([...N].sort((a,b)=>la(...b[1])-la(...a[1])).slice(0,K));}
  return[...B].map(([s,v])=>[s,la(...v)]).sort((a,b)=>b[1]-a[1]);
}

/* ── Campos da folha ── */
const COL={valor:[574,802],temp:[812,1042]};
const cont=(id,y,re,max)=>({id,y,col:'valor',re,max});
export const CAMPOS=[
  cont('eletricidade',240,/^\d{7}$/,1500),cont('agua',282,/^\d{5}$/,30),cont('gas',322,/^\d{5}$/,70),
  ...[362,397,431,465].map((y,i)=>({id:'aqs'+(i+1),y,col:'temp',re:/^[4-8]\d(,\d)?$/,lim:[50.1,75]})),
  ...[505,539,573,607,641].map((y,i)=>({id:'lava'+(i+1),y,col:'temp',re:/^([4-9]\d|-)$/,lim:[55,90],vazio:true})),
  {id:'vacuo',y:682,col:'valor',re:/^-?\d{3}m$/},
  {id:'cloroLivre',y:792,col:'valor',re:/^\d(,\d{1,2})?$/,lim:[0,2]},{id:'cloroSegundo',y:827,col:'valor',re:/^\d(,\d{1,2})?$/,lim:[0,2]},{id:'ph',y:861,col:'valor',re:/^[5-9](,\d{1,2})?$/,lim:[6.5,8.5]}
];
const LINHAS=[['gerador',137],['bastidores',187],['eletricidade',232],['agua',274],['gas',315],['aqs1',360],['aqs2',394],['aqs3',428],['aqs4',462],['lava1',504],['lava2',538],['lava3',572],['lava4',606],['lava5',640],['vacuo',681],['jockey',721],['bomba1',755],['cloroLivre',790],['cloroSegundo',825],['ph',859],['detIncendio',899],['detGas',942],['detCO',984],['avac',1026],['caldeiras',1067],['rega',1115],['caderno',1158]];
const mediana=v=>{v=Float32Array.from(v).sort();return v[v.length>>1];};
function tinta(img,m){
  const x0=560,w=W-x0,R=new Float32Array(w*H),D=new Float32Array(w*H);warp(img,m,x0,0,W,H,1,(k,r,g,b)=>{R[k]=r;D[k]=b-r;});
  const d=blur(D,w,H,1.2),a=[],b=[];for(let y=330;y<480;y+=3)for(let x=1060;x<1280;x+=3){a.push(R[y*w+x-x0]);b.push(d[y*w+x-x0]);}
  const papel=mediana(a),base=mediana(b),o=new Float32Array(w*H);
  for(let y=1;y<H-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(R[i]>.88*papel)continue;let v=-99;for(let j=-1;j<2;j++)for(let k=-1;k<2;k++)v=Math.max(v,d[i+j*w+k]);
    o[i]=Math.min(1,(.88*papel-R[i])/(.5*papel))*Math.min(1,Math.max(0,(v-base-10)/12));}
  return{o,w,x0,papel};
}
function recorte(t,x0,x1,y){const im=new Float32Array(240*60),sx=(x1-x0)/240,sy=56/60;for(let j=0;j<60;j++)for(let i=0;i<240;i++)im[j*240+i]=samp(t.o,t.w,H,x0-t.x0+(i+.5)*sx-.5,y-28+(j+.5)*sy-.5);return im;}
function marcas(t){
  const out={};
  for(const[col,x0,x1]of[['OK',1054,1286],['NOK',1298,1534]]){
    const w=x1-x0,b=new Uint8Array(w*H);for(let y=1;y<H-1;y++)for(let x=0;x<w;x++){let v=0;for(let j=-1;j<2;j++)for(let k=-1;k<2;k++)if(x+k>=0&&x+k<w)v=Math.max(v,t.o[(y+j)*t.w+x0-t.x0+x+k]);b[y*w+x]=v>.1?1:0;}
    const st=[];for(let i=0;i<b.length;i++){if(!b[i])continue;let n=0,a0=w,a1=0,b0=H,b1=0;st.push(i);b[i]=0;while(st.length){const q=st.pop(),y=q/w|0,x=q%w;n++;if(x<a0)a0=x;if(x>a1)a1=x;if(y<b0)b0=y;if(y>b1)b1=y;for(let j=-1;j<2;j++)for(let k=-1;k<2;k++){const X=x+k,Y=y+j;if(X>=0&&X<w&&Y>=0&&Y<H&&b[Y*w+X]){b[Y*w+X]=0;st.push(Y*w+X);}}}
      if(n<40||a1-a0<8||b0<96)continue;const c=(b0+b1+1)/2;if(c<112)continue;let r=0;LINHAS.forEach((l,k)=>{if(Math.abs(l[1]-c)<Math.abs(LINHAS[r][1]-c))r=k;});(out[LINHAS[r][0]]??=new Set()).add(col);}
  }
  const res={};for(const[id]of LINHAS){const s=out[id];res[id]=!s?'':s.has('NOK')?'NOK':'OK';if(s&&s.size>1)(res._duvida??=[]).push(id);}
  return res;
}
// Verdadeiro se, no meio da linha, só houver um traço ou nada: um algarismo tem altura.
function semAlgarismos(im){for(let x=0;x<240;x++){let a=-1,b=-1;for(let y=8;y<52;y++)if(im[y*240+x]>.3){if(a<0)a=y;b=y;}if(a>=0&&b-a>=9)return false;}return true;}
const num=s=>Number(String(s).replace('m','').replace(',','.'));
/**
 * Lê a folha. ref={gray,red} (770x590), modelos=lerModelos(bin).
 * anterior (opcional)={dias, eletricidade, agua, gas}: últimos contadores confirmados e dias passados desde então.
 * Nunca inventa: em caso de dúvida devolve duvida=true com motivos; valor '' quando não há leitura.
 */
export function lerFolha(img,ref,modelos,anterior=null){
  const al=alinhar(img,ref);if(al.erro)return{erro:al.erro};
  const t=tinta(img,al.m),campos={};
  for(const c of CAMPOS){
    const im=recorte(t,...COL[c.col],c.y);
    if(c.vazio&&semAlgarismos(im)){campos[c.id]={valor:'',duvida:false,motivos:[]};continue;}
    const ps=modelos.map(m=>correr(m,im)),md={p:ps[0].p.map((_,i)=>ps.reduce((s,q)=>s+q.p[i],0)/ps.length),T:ps[0].T,c:ps[0].c};
    const motivos=[],todos=feixe(md);let v=todos.filter(([s])=>c.re.test(s));const livre=todos[0][0];
    const ant=c.max&&Number.isFinite(anterior?.[c.id])?anterior[c.id]:null,topo=ant===null?0:ant+c.max*Math.max(1,anterior.dias||1),cabe=s=>+s>=ant&&+s<=topo;
    if(ant!==null){const k=v.filter(([s])=>cabe(s));if(k.length)v=k;}
    if(livre===''||!v.length){campos[c.id]={valor:'',duvida:!c.vazio,motivos:c.vazio?[]:['sem-leitura']};continue;}
    const valor=v[0][0],conf=1/v.reduce((s,[,l])=>s+Math.exp(l-v[0][1]),0);
    const votos=ps.map(q=>{let z=feixe(q).filter(([s])=>c.re.test(s));if(ant!==null){const k=z.filter(([s])=>cabe(s));if(k.length)z=k;}return z[0]?.[0]??'';});
    if(votos.some(q=>q.replace('-','')!==valor.replace('-','')&&!(num(q)===num(valor))))motivos.push('leitores-discordam');
    if(conf<.9)motivos.push('pouca-certeza');
    if(c.max&&livre.length!==valor.length)motivos.push('algarismos-a-mais-ou-a-menos');
    if(ant!==null&&!cabe(valor))motivos.push(+valor<ant?'contador-recua':'contador-salta');
    if(c.lim&&valor!=='-'&&(num(valor)<c.lim[0]||num(valor)>c.lim[1]))motivos.push('valor-fora-do-habitual');
    campos[c.id]={valor:valor==='-'?'':valor.replace('m',''),duvida:motivos.length>0,motivos,confianca:Math.round(conf*100)/100};
  }
  const base=Object.entries(campos).filter(([k])=>!k.startsWith('lava'));if(base.filter(([,c])=>c.duvida).length>=8)return{erro:'desfocada'};
  return{campos,marcas:marcas(t),m:al.m};
}
/** Recorte a cores da linha, para mostrar ao lado do valor. */
export function recorteCor(img,m,id){const c=CAMPOS.find(q=>q.id===id);if(!c)return null;const[x0,x1]=COL[c.col],w=x1-x0,h=52,d=new Uint8ClampedArray(w*h*4);warp(img,m,x0,c.y-26,x1,c.y+26,1,(k,r,g,b)=>{d[k*4]=r;d[k*4+1]=g;d[k*4+2]=b;d[k*4+3]=255;});return{data:d,width:w,height:h};}
export{W,H,RW,RH,warp,mapPoint,NB};
