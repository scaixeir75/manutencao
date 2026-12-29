// Procura a folha 44 numa fotografia e devolve só a tabela, endireitada e sem cabeçalho.
// Usa as funções do leitor sem o alterar. Mensagem: {imagem:ImageData}. Resposta: {ok:true,tabela:{data,width,height}|null,desfocada} ou {ok:false}.
import {alinhar,warp,W,H,RW,RH} from './leitor-folha44/folha44-leitor.mjs';
const TOP=66; // abaixo da linha «Nome / Hora / Data»: tudo o que está acima desta linha nunca sai daqui
let reference;
const load=async()=>{const r=await fetch(new URL('./leitor-folha44/referencia.bin',import.meta.url));if(!r.ok)throw new Error('Falta a referência.');const b=await r.arrayBuffer(),n=RW*RH;return {gray:new Uint8Array(b,0,n),red:new Uint8Array(b,n,n)};};
const turn=({data,width:w,height:h})=>{const a=new Uint32Array(data.buffer,data.byteOffset,w*h),b=new Uint32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)b[x*h+h-1-y]=a[y*w+x];return {data:new Uint8ClampedArray(b.buffer),width:h,height:w};};
self.onmessage=async({data})=>{
 try{
  reference??=load();const ref=await reference.catch(error=>{reference=null;throw error;});
  let image=data.imagem,found=alinhar(image,ref);
  for(let i=0;i<3&&found.erro==='nao-encontrada';i++){image=turn(image);found=alinhar(image,ref);}
  if(found.erro)return self.postMessage({ok:true,tabela:null,desfocada:found.erro==='desfocada'});
  const height=H-TOP,out=new Uint8ClampedArray(W*height*4);
  warp(image,found.m,0,TOP,W,H,1,(k,r,g,b)=>{out[k*4]=r;out[k*4+1]=g;out[k*4+2]=b;out[k*4+3]=255;});
  self.postMessage({ok:true,tabela:{data:out,width:W,height},desfocada:false},[out.buffer]);
 }catch(error){console.error(error);self.postMessage({ok:false});}
};
