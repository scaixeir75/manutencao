// Leitor simulado para testar o ecrã da folha 44: os valores são inventados e nunca se lê uma fotografia verdadeira.
// leitura: {campos:{id:valor ou {valor,duvida,motivos}},marcas:{id:'OK'|'NOK'},erro}. espera: atraso em ms.
const CAMPOS=['eletricidade','agua','gas','aqs1','aqs2','aqs3','aqs4','lava1','lava2','lava3','lava4','lava5','vacuo','cloroLivre','cloroSegundo','ph'];
function leitorSimulado(leitura={},{espera=0}={}){
  const campos={},recortes={};
  for(const id of CAMPOS){const v=leitura.campos?.[id]??'';campos[id]=typeof v==='object'?{confianca:.5,motivos:[],...v}:{valor:v,duvida:false,motivos:[],confianca:.99};}
  const resultado=leitura.erro?{erro:leitura.erro}:{campos,marcas:{_duvida:[],...leitura.marcas},recortes};
  return `const resultado=${JSON.stringify(resultado)};
   onmessage=({data})=>setTimeout(()=>{
    if(!resultado.erro)for(const id of ${JSON.stringify(CAMPOS)})resultado.recortes[id]={data:new Uint8ClampedArray(60*20*4).fill(200),width:60,height:20};
    postMessage({ok:true,resultado:{...resultado,_imagem:[data.imagem.width,data.imagem.height]}});
   },${espera});`;
}
// Fotografia inventada: um BMP cinzento com as medidas pedidas (3 bytes por ponto, para testar ficheiros grandes).
function fotografia(largura=80,altura=60,nome='folha.bmp'){
  const linha=Math.ceil(largura*3/4)*4,dados=Buffer.alloc(54+linha*altura,180);
  dados.write('BM',0);dados.writeUInt32LE(dados.length,2);dados.writeUInt32LE(0,6);dados.writeUInt32LE(54,10);dados.writeUInt32LE(40,14);dados.writeInt32LE(largura,18);dados.writeInt32LE(altura,22);
  dados.writeUInt16LE(1,26);dados.writeUInt16LE(24,28);dados.fill(0,30,54);return {name:nome,mimeType:'image/bmp',buffer:dados};
}
module.exports={leitorSimulado,fotografia};
// Folha inventada para o leitor verdadeiro: o formulário em branco do próprio leitor, com números escritos por cima a azul.
// Corre dentro de uma página (função passada a page.evaluate). Devolve um JPEG em base64. comTopo: acrescenta uma faixa verde por cima, no lugar do cabeçalho.
const folhaInventada=async({referencia,valores,comTopo=false})=>{
  const RW=770,RH=590,b=Uint8Array.from(atob(referencia),c=>c.charCodeAt(0)),n=RW*RH,pequena=new OffscreenCanvas(RW,RH),c=pequena.getContext('2d'),im=c.createImageData(RW,RH);
  for(let i=0;i<n;i++){const g=b[i],q=Math.min(1.2,b[n+i]/130*1.1),r=Math.max(g,(q*(2*g+30)+3*g)/(3-q));im.data.set([Math.min(255,r),g,g,255],i*4);}
  c.putImageData(im,0,0);
  const topo=comTopo?160:40,folha=new OffscreenCanvas(1620,1180+topo+40),t=folha.getContext('2d');t.fillStyle='#cfcfcf';t.fillRect(0,0,folha.width,folha.height);
  if(comTopo){t.fillStyle='#00ff00';t.fillRect(40,0,1540,topo);}
  t.imageSmoothingQuality='high';t.drawImage(pequena,40,topo,1540,1180);t.fillStyle='#1c2f9c';t.font='600 34px "Segoe Print","Ink Free","Comic Sans MS",cursive';t.textBaseline='middle';
  for(const [texto,x,y] of valores)t.fillText(texto,x+40,y+topo);
  const blob=await folha.convertToBlob({type:'image/jpeg',quality:.93}),bytes=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);
};
const VALORES_INVENTADOS=[['1033100',600,240],['20561',610,282],['31900',610,322],['60',880,362],['61',880,397],['60',880,431],['62',880,465],['-720m',610,682],['0,59',640,792],['0,06',640,827],['7,49',640,861],['v',1150,137],['v',1150,240]];
module.exports.folhaInventada=folhaInventada;module.exports.VALORES_INVENTADOS=VALORES_INVENTADOS;
