// Abre o index.html verdadeiro com Firebase simulado e faz as perguntas pelo botão real do Assistente.
const fs=require('node:fs'),path=require('node:path');
const {base}=require('./dados');
const root=path.resolve(__dirname,'..','..');
const ficheiros=new Set(['photo-ai-contract.js','photo-ai-config.js','photo-ai-assisted-core.mjs','photo-ai-assisted-form.mjs','diary-classification.mjs']);
const firebase=dados=>`
  const db=${JSON.stringify(dados)};window.escritas=[];
  const ler=p=>p.split('/').reduce((v,k)=>v==null?null:v[k],db)??null;
  export const initializeApp=()=>({}),getDatabase=()=>({}),ref=(_,p)=>({path:p}),push=r=>({key:'novo',path:r.path+'/novo'});
  export const get=async r=>({val:()=>ler(r.path),exists:()=>ler(r.path)!==null});
  export const set=async r=>{window.escritas.push(r.path)},remove=async r=>{window.escritas.push(r.path)},update=async r=>{window.escritas.push(r.path)};
  export const onValue=(r,cb)=>{queueMicrotask(()=>cb({val:()=>ler(r.path)}));return()=>{}};
  const auth={currentUser:{uid:'teste'}};export const getAuth=()=>auth,signInWithEmailAndPassword=async()=>{},signOut=async()=>{},onAuthStateChanged=(a,cb)=>queueMicrotask(()=>cb(a.currentUser));
`;
async function abrir(page,{agora='2026-12-24T12:00:00',dados=base,html=process.env.PMP_ASSISTENTE_HTML||path.join(root,'index.html')}={}){
  await page.clock.install({time:new Date(agora)});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.hostname==='www.gstatic.com')return route.fulfill({contentType:'text/javascript',body:firebase(dados)});
    if(url.origin==='http://pmp.test'){
      const nome=url.pathname.slice(1);
      if(!nome)return route.fulfill({contentType:'text/html',body:fs.readFileSync(html,'utf8')});
      if(ficheiros.has(nome))return route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(root,nome),'utf8')});
    }
    return route.abort();
  });
  await page.goto('http://pmp.test/');
  await page.waitForFunction(n=>typeof diaryCache!=='undefined'&&diaryCache.length===n&&Object.keys(LOGS).length>0,Object.keys(dados.registos_diarios).length);
  // Com o painel fechado, o navegador lê o texto sem mudanças de linha.
  await page.evaluate(()=>document.querySelector('#planAiHelper .ai-helper-toggle').click());
}
// Cada pergunta (ou conversa) começa do zero: caixa limpa e sem bloqueio de segurança.
const perguntar=(page,lista)=>page.evaluate(todas=>todas.map(item=>{
  document.getElementById('planAiClearBtn').click();
  securityViolationCount=0;isAiSecurityBlocked=false;
  let texto='',ms=0;
  for(const frase of [].concat(item)){
    document.getElementById('planAiInput').value=frase;
    const t=performance.now();document.getElementById('planAiGenerateBtn').click();ms=performance.now()-t;
  }
  const ver=id=>{const e=document.getElementById(id);return e&&!e.hidden&&e.style.display!=='none'&&getComputedStyle(e).display!=='none'?(e.innerText||e.textContent||''):'';};
  texto=[ver('planAiResponse'),ver('planAiPending'),ver('planAiSuggestion')].filter(Boolean).join('\n').trim();
  return {texto,qualidade:ver('planAiResponseQuality').trim(),ms};
}),lista);
const iso=t=>t.replace(/\b(\d{2})\/(\d{2})\/(\d{4})\b/g,'$3-$2-$1');
function avaliar(esperado,resposta){
  const t=iso(resposta.texto),falhas=[];
  for(const r of esperado.tem||[])if(!r.test(t))falhas.push('falta '+r);
  for(const r of esperado.nao||[])if(r.test(t))falhas.push('não devia ter '+r);
  if(esperado.primeira){const d=(t.match(/\d{4}-\d{2}-\d{2}/)||[])[0];if(d!==esperado.primeira)falhas.push(`primeira data ${d||'nenhuma'}, esperada ${esperado.primeira}`);}
  if(esperado.qualidade&&esperado.qualidade.test(resposta.qualidade))falhas.push('qualidade «'+resposta.qualidade+'»');
  return falhas;
}
module.exports={abrir,perguntar,avaliar,iso,root};
