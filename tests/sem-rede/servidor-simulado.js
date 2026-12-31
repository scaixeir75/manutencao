// Servidor Firebase simulado, fora das páginas: sobrevive a recarregar, fechar e abrir a app e é comum a várias janelas.
// Imita o SDK verdadeiro no que interessa aqui: ligação que cai, resposta perdida, recusas, sessão expirada e criação condicional.
const fs=require('node:fs'),path=require('node:path');
const {expect}=require('@playwright/test');
const root=path.resolve(__dirname,'..','..');
const ficheiros=['index.html','photo-ai-contract.js','photo-ai-config.js','photo-ai-assisted-core.mjs','photo-ai-assisted-form.mjs','folha44-importar.mjs','diary-classification.mjs'];

const sdk=`
 if(!window.__sdk){
  const s=window.__sdk={dados:{},ligado:false,escutas:new Map(),espera:[],foraDeRede:[],conta:JSON.parse(localStorage.getItem('conta-de-teste')||'null'),avisar:null};
  s.ler=p=>p.split('/').reduce((n,k)=>n?.[k],s.dados)??null;
  s.emitir=()=>{for(const [p,lista] of s.escutas)if(p!=='.info/connected'&&s.recebeu)for(const cb of [...lista])cb(s.foto(s.ler(p)));};
  s.foto=v=>({val:()=>v&&typeof v==='object'?structuredClone(v):v,exists:()=>v!==null});
  s.estado=(ligado,dados)=>{
   const mudou=s.ligado!==ligado;s.ligado=ligado;
   if(mudou)for(const cb of [...(s.escutas.get('.info/connected')||[])])cb(s.foto(ligado));
   if(ligado&&dados){s.dados=dados;s.recebeu=true;s.emitir();}
   if(ligado)s.espera.splice(0).forEach(f=>f());
  };
  s.pedir=async(tipo,corpo={})=>{const r=await window.servidorDeTeste(tipo,{...corpo,uid:s.conta?.uid||null});if(r.erro){const e=new Error(r.erro);if(tipo!=='criar')e.code=r.erro==='permission_denied'?'PERMISSION_DENIED':r.erro;throw e;}return r;};
  s.ligar=()=>window.servidorDeTeste('ligar',{uid:s.conta?.uid||null}).then(r=>s.estado(r.ligado,r.dados));
  addEventListener('offline',()=>s.estado(false));
 }
 const s=window.__sdk;
 export const initializeApp=()=>({}),getDatabase=()=>({}),ref=(_,p)=>({path:p}),get=async r=>{if(s.escutas.has(r.path.split('/')[0]))return s.foto(s.ler(r.path));if(!s.ligado)throw Error('Client is offline.');await s.ligar();return s.foto(s.ler(r.path));}; // um caminho sem escuta vai mesmo ao servidor
 export const push=r=>{const key='-T'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);return {key,path:r.path+'/'+key};};
 export const onValue=(r,cb)=>{const l=s.escutas.get(r.path)||new Set();l.add(cb);s.escutas.set(r.path,l);
  if(r.path==='.info/connected'){cb(s.foto(s.ligado));if(!s.ligado)s.ligar();}else if(s.recebeu)queueMicrotask(()=>l.has(cb)&&cb(s.foto(s.ler(r.path))));
  return ()=>{l.delete(cb);if(!l.size)s.escutas.delete(r.path);};};
 // Como no SDK: uma escrita normal feita sem rede fica na memória até haver ligação.
 const escrever=async(tipo,corpo)=>{if(!s.ligado){s.foraDeRede.push(corpo.path);await new Promise(f=>s.espera.push(f));}return s.pedir(tipo,corpo);};
 export const set=(r,valor)=>escrever('gravar',{path:r.path,valor:structuredClone(valor)});
 export const update=(r,mudancas)=>escrever('varios',{path:r.path||'',mudancas:structuredClone(mudancas)});
 export const remove=r=>escrever('gravar',{path:r.path,valor:null});
 export async function runTransaction(r,mudar){
  if(!s.ligado){s.foraDeRede.push(r.path);await new Promise(f=>s.espera.push(f));}
  let atual=s.ler(r.path);
  for(;;){const valor=mudar(atual===null?null:structuredClone(atual));if(valor===undefined)return {committed:false};
   const resposta=await s.pedir('criar',{path:r.path,valor,vazio:atual===null});if(!resposta.existe)return {committed:true};atual=resposta.existe;}
 }
 const auth={get currentUser(){return s.conta&&{...s.conta,getIdToken:async()=>{const r=await window.servidorDeTeste('renovar',{uid:s.conta?.uid});if(r.erro){if(r.erro!=='auth/network-request-failed')s.entrar(null);const e=new Error(r.erro);e.code=r.erro;throw e;}return 'token';}};}};
 s.entrar=conta=>{s.conta=conta;if(conta)localStorage.setItem('conta-de-teste',JSON.stringify(conta));else localStorage.removeItem('conta-de-teste');s.recebeu=false;s.dados={};if(conta&&s.ligado)s.ligar();s.avisar?.(auth.currentUser);};
 export const getAuth=()=>auth,onAuthStateChanged=(_,cb)=>{s.avisar=cb;queueMicrotask(()=>cb(auth.currentUser));};
 export const signOut=async()=>s.entrar(null);
 export const signInWithEmailAndPassword=async(_,email)=>{const r=await window.servidorDeTeste('entrar',{email});if(r.erro){const e=new Error(r.erro);e.code=r.erro;throw e;}s.entrar({uid:r.uid});};
`;

class Servidor{
  constructor(dados={}){
    this.dados={registos_diarios:{},registos_fichas:{},memoria_tecnica:{},...dados};
    this.ligado=true;this.sdkDisponivel=true;this.sdkEmCache=true;this.leitor='';
    this.criacoes=[];this.pedidos=[];this.gravacoes=[];this.proximo=[];this.proximoCriar=[];this.revogadas=new Set();this.renovar=new Set();this.paginas=new Set();
  }
  ler(p){return p.split('/').reduce((n,k)=>n?.[k],this.dados)??null;}
  escrever(p,valor){const partes=p.split('/'),fim=partes.pop();let no=this.dados;for(const k of partes)no=no[k]||={};if(valor===null)delete no[fim];else no[fim]=JSON.parse(JSON.stringify(valor));}
  async avisar(){await Promise.all([...this.paginas].map(p=>p.evaluate(([l,d])=>window.__sdk?.estado(l&&navigator.onLine,window.__sdk.conta?d:null),[this.ligado,this.dados]).catch(()=>{})));}
  async cortar(){this.ligado=false;await this.avisar();}
  async repor(){this.ligado=true;await this.avisar();}
  // «Outro aparelho» que escreve diretamente no servidor.
  async outro(p,valor){this.escrever(p,valor);await this.avisar();}
  async atender(pagina,tipo,corpo){
    if(tipo==='ligar')return {ligado:this.ligado,dados:this.ligado&&corpo.uid?this.dados:null};
    if(!this.ligado)return {erro:tipo==='criar'||tipo==='gravar'||tipo==='varios'?'disconnect':'auth/network-request-failed'};
    if(tipo==='entrar')return {uid:corpo.email.split('@')[0]};
    if(tipo==='renovar'){if(this.revogadas.has(corpo.uid))return {erro:'auth/user-token-expired'};this.renovar.delete(corpo.uid);return {};}
    const falha=(tipo==='criar'&&this.proximoCriar.length?this.proximoCriar:this.proximo).shift()||''; // proximoCriar: só para registos novos, sem contar as cópias nas fichas
    if(tipo==='criar')this.pedidos.push(corpo.path);
    if(falha.espera)await falha.espera;
    if(!this.ligado||falha==='cai-antes'){this.cortar();return {erro:'disconnect'};}
    if(falha==='recusa'||!corpo.uid||this.renovar.has(corpo.uid)||this.revogadas.has(corpo.uid))return {erro:'permission_denied'};
    if(tipo==='criar'){
      const existe=this.ler(corpo.path);if(corpo.vazio&&existe!==null)return {existe};
      this.criacoes.push({path:corpo.path,uid:corpo.uid});
    }else if(tipo!=='varios')this.gravacoes.push({path:corpo.path,uid:corpo.uid});
    if(tipo==='varios')Object.entries(corpo.mudancas).forEach(([p,valor])=>{this.gravacoes.push({path:p,uid:corpo.uid});this.escrever(p,valor);});
    else this.escrever(corpo.path,corpo.valor);
    if(falha==='cai-depois'){this.cortar();return {erro:'disconnect'};} // ficou gravado, mas a resposta perdeu-se
    await this.avisar();return {};
  }
  get diario(){return Object.entries(this.dados.registos_diarios).map(([id,v])=>({id,...v}));}
  ficha(f){return Object.entries(this.dados.registos_fichas[f]||{}).map(([id,v])=>({...v,id}));}
}

async function preparar(context,servidor,{html=path.join(root,'index.html')}={}){
  await context.exposeBinding('servidorDeTeste',({page},tipo,corpo)=>servidor.atender(page,tipo,corpo));
  await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.hostname==='www.gstatic.com')return servidor.ligado||servidor.sdkEmCache?route.fulfill({contentType:'text/javascript',body:sdk}):route.abort();
    if(url.pathname==='/leitor-folha44/leitor.worker.mjs'&&servidor.leitor)return route.fulfill({contentType:'text/javascript',body:servidor.leitor});
    const nome=url.pathname==='/'?'index.html':url.pathname.slice(1);
    if(url.origin==='http://pmp.test'&&ficheiros.includes(nome))return route.fulfill({contentType:nome.endsWith('.html')?'text/html':'text/javascript',body:fs.readFileSync(nome==='index.html'?html:path.join(root,nome),'utf8')});
    return route.abort();
  });
}
// Abre a app numa janela nova. Fechar a página e chamar isto outra vez é «fechar e abrir a app».
async function abrirApp(context,servidor,{conta='ana'}={}){
  const page=await context.newPage();servidor.paginas.add(page);page.on('close',()=>servidor.paginas.delete(page));
  page.erros=[];page.on('pageerror',e=>page.erros.push(e.message));
  page.avisos=[];page.on('dialog',d=>{page.avisos.push(d.message());d.accept().catch(()=>{});});
  if(conta)await page.addInitScript(uid=>{if(!sessionStorage.getItem('conta-escolhida')){sessionStorage.setItem('conta-escolhida','1');if(!localStorage.getItem('conta-de-teste'))localStorage.setItem('conta-de-teste',JSON.stringify({uid}));}},conta);
  await page.goto('http://pmp.test/');
  return page;
}
// Toca em «Confirmar e gravar» na folha 44. Com o relatório vazio a app pergunta primeiro: responde «Gravar assim».
async function confirmarFolha(page,opcoes={}){
  const folha=page.locator('#assistedRoutineModal'),aviso=page.locator('#confirmOverlay.open'),erro=page.locator('[data-assisted-error]');
  await page.locator('[data-assisted-action="confirm"]').click(opcoes);
  await expect.poll(async()=>await folha.count()===0||await aviso.isVisible()||(await erro.textContent({timeout:500}).catch(()=>''))!=='').toBe(true);
  if(await aviso.isVisible()&&(await aviso.locator('#confirmMsg').textContent()).startsWith('O relatório está vazio'))await aviso.locator('#confirmOk').click();
}
module.exports={Servidor,preparar,abrirApp,confirmarFolha,root};
