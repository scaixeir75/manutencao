// Corre o leitor fora do ecrã principal. Mensagem: {imagem:ImageData, anterior}. Resposta: {ok,resultado} ou {ok:false,erro}.
import{lerFolha,lerModelos,recorteCor}from'./folha44-leitor.mjs';
let pronto;
const abrir=async()=>{const[a,b]=await Promise.all(['./modelo.bin','./referencia.bin'].map(async u=>{const r=await fetch(new URL(u,import.meta.url));if(!r.ok)throw new Error('Falta '+u);return r.arrayBuffer();}));const n=770*590;return{mod:lerModelos(a),ref:{gray:new Uint8Array(b,0,n),red:new Uint8Array(b,n,n)}};};
// Roda a imagem 90° para a direita (folha fotografada deitada ou ao contrário).
const rodar=({data,width:w,height:h})=>{const a=new Uint32Array(data.buffer,data.byteOffset,w*h),b=new Uint32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)b[x*h+h-1-y]=a[y*w+x];return{data:new Uint8ClampedArray(b.buffer),width:h,height:w};};
self.onmessage=async({data})=>{try{pronto??=abrir();const{mod,ref}=await pronto.catch(e=>{pronto=null;throw e;});let im=data.imagem,r=lerFolha(im,ref,mod,data.anterior||null);
  for(let i=0;i<3&&r.erro==='nao-encontrada';i++){im=rodar(im);r=lerFolha(im,ref,mod,data.anterior||null);}
  if(!r.erro){r.recortes={};for(const id of Object.keys(r.campos))r.recortes[id]=recorteCor(im,r.m,id);delete r.m;}
  self.postMessage({ok:true,resultado:r});}catch(e){console.error(e);self.postMessage({ok:false,erro:String(e?.message||e)});}};
