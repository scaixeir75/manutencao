// DIARIO-LIMPEZA-001 — a frase fixa das folhas 44 nunca se vê, «+ Novo assunto» no ditado e o botão ✨ fora do caminho.
// Só com toques e teclas no que está à vista, em 390 px e 1366 px. Tudo é inventado; servidor simulado; nunca se contacta o site nem o Firebase.
const {test,expect}=require('@playwright/test');
const {Servidor,preparar,abrirApp}=require('./sem-rede/servidor-simulado');
test.use({trace:'off',serviceWorkers:'block',locale:'pt-PT',timezoneId:'Europe/Lisbon'});
test.setTimeout(60000);
const HOJE='2026-12-22',FRASE='Preenchimento assistido da Rotina Diária',VISIVEL=/preenchimento\s+assistido/i;
const folha=(date,reportItems,extra={})=>({text:FRASE,severity:'info',date,timestamp:date+'T09:00:00.000Z',fichaId:'44',fichaNome:'Rotina Diária',structuredData:{templateId:'rotina-diaria-v1',source:'assisted_form',measurements:[{section:'water',item:'ph',type:'ph',value:7.2}],checks:[{section:'water',item:'ph',status:'OK'}],reportItems},...extra});
const copia=(id,r)=>({id:'diary_'+id,diaryId:id,source:'diary',date:r.date,week:51,status:r.severity==='urgente'?'Anomalia':'Concluído',tech:'Registo Diário',note:r.text,created:Date.parse(r.timestamp),structuredData:r.structuredData});
// Antigas e recentes; com e sem relatório; com texto escrito por cima da frase ou junto dela.
const diarios={
  com:folha('2026-12-18',['Troca de lâmpada no WC','Pintura do corredor']),sem:folha('2026-12-17',['']),
  porcima:folha('2026-12-16',[''],{text:'Nota escrita à mão'}),junto:folha('2026-12-15',['Ronda'],{text:FRASE+'\nVálvula fechada'}),
  antiga:folha('2026-02-10',['Limpeza do filtro']),antigasem:folha('2026-02-09',['']),anomalia:folha('2026-12-14',['Avaria na bomba do depósito'],{severity:'urgente'}),
  normal:{text:'Reparação da torneira do hall',severity:'info',date:'2026-12-13',timestamp:'2026-12-13T09:00:00.000Z'},
  proprio:{text:'Fiz o preenchimento assistido do impresso',severity:'info',date:'2026-12-12',timestamp:'2026-12-12T09:00:00.000Z'}
};
const fichas={44:{...Object.fromEntries(Object.entries(diarios).filter(([,r])=>r.structuredData).map(([id,r])=>['diary_'+id,copia(id,r)])),
  corr:{id:'corr',date:'2026-12-15',week:51,status:'Concluído',tech:'Correção de anomalia',note:'Anomalia marcada como corrigida: '+FRASE,created:Date.parse('2026-12-15T10:00:00Z'),origin:'Correção de anomalia',resolvesAnomalyId:'diary_anomalia',confirmation:'Confirmação humana'}}};

// Microfone inventado, como o do telemóvel: ao pedir-lhe que pare, ainda entrega as últimas palavras e só depois acaba.
const microfone=()=>{
  window.SpeechRecognition=window.webkitSpeechRecognition=class{
    start(){if(this.ativo)throw new Error('já está a ouvir');this.ativo=true;window.ouvinte=this;window.sessoes=(window.sessoes||0)+1;setTimeout(()=>{if(this.ativo&&!this.aParar){this.onstart?.();this.onaudiostart?.();}},150);}
    stop(){if(!this.ativo||this.aParar)return;this.aParar=true;setTimeout(()=>{const fim=window.resto;window.resto='';if(fim)this.onresult?.({results:[[{transcript:fim}]]});this.acabar();},120);}
    abort(){this.acabar();}
    acabar(){if(!this.ativo)return;this.ativo=this.aParar=false;if(window.ouvinte===this)window.ouvinte=null;this.onend?.();}
  };
  // parcial: ainda a meio da frase. frase: acabou e o microfone calou-se sozinho.
  window.parcial=(texto,resto='')=>{window.resto=resto;window.ouvinte?.onresult?.({results:[[{transcript:texto}]]});return !!window.ouvinte;};
  window.frase=texto=>{const eu=window.ouvinte;eu?.onresult?.({results:[[{transcript:texto}]]});eu?.acabar();return !!eu;};
};

for(const [nome,ecra] of [['390 px, com o dedo',{viewport:{width:390,height:844},hasTouch:true,isMobile:true}],['1366 px, com o rato',{viewport:{width:1366,height:768}}]])test.describe(nome,()=>{
  test.use(ecra);
  let servidor,page;
  const tocar=alvo=>ecra.hasTouch?alvo.tap():alvo.click(),botao=(texto,onde=page)=>onde.getByRole('button',{name:texto,exact:true});
  const iniciar=async(context,dados={})=>{
    servidor=new Servidor(structuredClone(dados));await preparar(context,servidor);await context.addInitScript(microfone);await context.clock.setFixedTime(new Date(HOJE+'T10:00:00'));
    page=await abrirApp(context,servidor);await expect(page.locator('#syncText')).toHaveText('Sincronizado');
  };
  const verDiario=()=>tocar(botao('REGISTOS DIÁRIOS')),historico=async()=>{await verDiario();await tocar(page.locator('#diaryHistoryToggle'));await expect(page.locator('#diaryHistorySection')).toBeVisible();};
  const cartao=dia=>page.locator('.diary-entry').filter({has:page.locator('.de-meta .date',{hasText:dia})}),formulario=()=>page.locator('#assistedRoutineModal'),campo=id=>page.locator(`[data-assisted="${id}"]`);
  // O que se vê, os campos escritos e os textos de ajuda: em lado nenhum pode estar a frase.
  const limpo=async onde=>{const visto=await page.evaluate(()=>document.body.innerText+'\n'+[...document.querySelectorAll('input,textarea')].map(c=>c.value+' '+c.placeholder).join('\n')+'\n'+[...document.querySelectorAll('[title],[aria-label]')].map(c=>c.title+' '+c.getAttribute('aria-label')).join('\n'));expect(visto.split('\n').filter(l=>VISIVEL.test(l)&&!/do impresso/.test(l)),onde).toEqual([]);};
  const textos=()=>Object.fromEntries(servidor.diario.map(r=>[r.id,r.text]));
  test.afterEach(()=>{expect(page.erros).toEqual([]);});

  /* ── 1. A frase ── */
  test('Diário e pesquisa: data, ficha, relatório por linhas ou «Sem relatório», e o que uma pessoa escreveu',async({context})=>{
    await iniciar(context,{registos_diarios:diarios,registos_fichas:fichas});const antes=structuredClone(servidor.dados);await historico();
    await expect(cartao('18/12/2026')).toContainText('Ficha 44 — Rotina Diária');await expect(cartao('18/12/2026').locator('.link-text')).toHaveText(['Troca de lâmpada no WC','Pintura do corredor']);await expect(cartao('18/12/2026').locator('.de-text')).toHaveCount(0);
    await expect(cartao('17/12/2026').locator('.de-text')).toHaveText('Sem relatório');await expect(cartao('16/12/2026').locator('.de-text')).toContainText('Nota escrita à mão');await expect(cartao('15/12/2026').locator('.de-text')).toHaveText('Válvula fechada');
    await expect(cartao('10/02/2026')).toContainText('Limpeza do filtro');await expect(cartao('09/02/2026').locator('.de-text')).toHaveText('Sem relatório');await limpo('Diário');
    await tocar(page.locator('#diarySearchToggle'));const procurar=texto=>page.locator('#diaryQuery').fill(texto);
    await procurar('assistido');await expect(page.locator('.diary-entry')).toHaveCount(1);await expect(page.locator('.diary-entry .de-text')).toHaveText('Fiz o preenchimento assistido do impresso');
    await procurar('mão');await expect(page.locator('.diary-entry')).toHaveCount(1);await procurar('rotina');await expect(page.locator('.diary-entry')).toHaveCount(7);await limpo('pesquisa');
    expect(servidor.dados).toEqual(antes);
  });
  test('editar uma folha: a frase não aparece, e o texto guardado só muda se a pessoa o mudar',async({context})=>{
    await iniciar(context,{registos_diarios:diarios,registos_fichas:fichas});await historico();const texto=page.locator('.de-editbox textarea');
    const editar=async dia=>{await tocar(botao('✏️ Editar',cartao(dia)));await expect(texto).toBeVisible();},guardar=async()=>{await tocar(botao('GUARDAR'));await expect(texto).toHaveCount(0);};
    await editar('17/12/2026');await expect(texto).toHaveValue('');await limpo('a editar');await page.locator('.de-editbox input[type=date]').fill('2026-12-11');await guardar();await expect(cartao('11/12/2026').locator('.de-text')).toHaveText('Sem relatório');
    await editar('15/12/2026');await expect(texto).toHaveValue('Válvula fechada');await page.locator('.de-editbox select').first().selectOption('aviso');await guardar();
    expect(textos()).toMatchObject({sem:FRASE,junto:FRASE+'\nVálvula fechada'});
    await editar('11/12/2026');await texto.fill('Escrito por cima');await guardar();await expect(cartao('11/12/2026').locator('.de-text')).toContainText('Escrito por cima');expect(textos().sem).toBe('Escrito por cima');
    // Apagar o que se escreveu volta ao texto que o Firebase exige, sem o mostrar.
    await editar('11/12/2026');await texto.fill('');await guardar();await expect(cartao('11/12/2026').locator('.de-text')).toHaveText('Sem relatório');expect(textos().sem).toBe(FRASE);await limpo('depois de editar');
  });
  test('folha nova sem rede e com rede: «Por enviar», Diário e ficha sem a frase, que continua guardada',async({context})=>{
    await iniciar(context);await verDiario();
    await servidor.cortar();await context.setOffline(true);await tocar(botao('📝 Preencher à mão'));await tocar(botao('Confirmar data'));await campo('ph').fill('7,4');await tocar(botao('Confirmar e gravar'));await tocar(botao('Gravar assim'));await expect(formulario()).toHaveCount(0);
    await expect(page.locator('#outboxPanel .outbox-text')).toContainText('7,4');await expect(page.locator('#outboxPanel .outbox-text')).toContainText('Sem relatório');await limpo('Por enviar');
    await context.setOffline(false);await servidor.repor();await expect.poll(()=>servidor.diario.map(r=>r.text)).toEqual([FRASE]);
    await tocar(page.locator('#diaryHistoryToggle'));await expect(cartao('22/12/2026').locator('.de-text')).toHaveText('Sem relatório');await limpo('gravada');
    await tocar(botao('✓ Folha de hoje gravada'));await limpo('dados da folha');await campo('reportItems').fill('Ronda feita\nPintura do corredor');await tocar(botao('Confirmar e gravar'));await expect(formulario()).toHaveCount(0);
    await expect(cartao('22/12/2026').locator('.link-text')).toHaveText(['Ronda feita','Pintura do corredor']);expect(servidor.diario[0].text).toBe(FRASE);await limpo('alterada');
  });
  test('relatório e histórico da ficha 44, e das fichas ligadas',async({context})=>{
    await iniciar(context,{registos_diarios:diarios,registos_fichas:fichas});await tocar(page.locator('#openReport'));await page.locator('#q').fill('44');
    const notas=['Troca de lâmpada no WC\nPintura do corredor','Sem relatório','Nota escrita à mão','Válvula fechada\nRonda','Anomalia marcada como corrigida','Avaria na bomba do depósito','Limpeza do filtro','Sem relatório'],ler=seletor=>page.locator(seletor).allInnerTexts();
    await expect.poll(async()=>(await ler('#reportBody .ln')).sort()).toEqual([...notas].sort());await limpo('relatório da ficha 44');
    await page.locator('#q').fill('28');await expect(page.locator('#reportBody .ln')).toHaveText(['Troca de lâmpada no WC']);await limpo('relatório de uma ficha ligada');
    // A ficha 44 não está em nenhuma semana do plano: só este passo a abre sem toques.
    await page.evaluate(()=>openModal('44'));await expect.poll(async()=>(await ler('#logList .ln')).sort()).toEqual([...notas].sort());await limpo('histórico da ficha 44');
  });
  test('respostas do Assistente e textos copiados',async({context})=>{
    await context.addInitScript(()=>document.addEventListener('copy',()=>{window.copiado=document.activeElement?.value||String(getSelection());},true));
    await iniciar(context,{registos_diarios:diarios,registos_fichas:fichas});const antes=structuredClone(servidor.dados);
    await tocar(page.locator('#planAiHelper .ai-helper-toggle'));const resposta=page.locator('#planAiResponse');const limparPergunta=async alvo=>{if(await alvo.isVisible())await tocar(alvo);};
    for(const [pergunta,tem] of [['Ficha 44',/Sem relatório/],['registos da ficha 44',/Troca de lâmpada no WC/],['quando foi feita a rotina diária',/Troca de lâmpada/],['registos de rotina',/Sem relatório/],['anomalias da ficha 44',/Avaria na bomba/],['há recorrência na ficha 44',/Ficha 44/],['registos do impresso',/impresso/],['o que foi feito em dezembro de 2026',/torneira/],['último registo da ficha 44',/Troca de lâmpada/]]){
      await limparPergunta(page.locator('#planAiClearBtn'));await page.locator('#planAiInput').fill(pergunta);await tocar(page.locator('#planAiGenerateBtn'));await expect(resposta,pergunta).toContainText(tem);await limpo(pergunta);
    }
    await tocar(page.locator('#planAiClearBtn'));await page.locator('#planAiInput').fill('Ficha 44');await tocar(page.locator('#planAiGenerateBtn'));await expect(resposta).toContainText('Sem relatório');
    await tocar(page.locator('#planAiHelper [data-copy-output="plan"]'));await expect.poll(()=>page.evaluate(()=>window.copiado||'')).toContain('Sem relatório');
    const copiado=await page.evaluate(()=>window.copiado);expect(copiado).not.toMatch(VISIVEL);expect(copiado).toContain('Anomalia marcada como corrigida');
    expect(servidor.dados).toEqual(antes);
  });

  /* ── 2. Ditar vários assuntos ── */
  const ditado=async(texto,onde)=>{
    const ditar=onde.locator('.box-mic'),novo=botao('Novo assunto',onde),estado=onde.locator('.text-status'),parcial=(...p)=>page.evaluate(([a,b])=>window.parcial(a,b),p),frase=t=>page.evaluate(a=>window.frase(a),t);
    // Espera por uma sessão nova, já a ouvir. As mensagens ficam guardadas por ordem: «Espera…» dura pouco e podia não se apanhar.
    const vez=()=>page.evaluate(()=>window.sessoes||0),aOuvir=async antes=>{await expect.poll(()=>page.evaluate(()=>window.ouvinte&&!window.ouvinte.aParar?window.sessoes:0)).toBeGreaterThan(antes);await expect(estado).toContainText('A ouvir…');};
    const mensagens=()=>page.evaluate(()=>window.mensagens.splice(0).map(m=>m.replace(/^.*(Espera…|A ouvir…).*$/,'$1')));
    await estado.evaluate(e=>{window.mensagens=[];new MutationObserver(()=>{if(e.textContent)window.mensagens.push(e.textContent);}).observe(e,{childList:true,characterData:true,subtree:true});});
    const outro=async(toques=1)=>{const antes=await vez();await mensagens();for(let i=0;i<toques;i++)await tocar(novo);await aOuvir(antes);const ditas=await mensagens();expect(ditas[0]).toBe('Espera…');expect(ditas.at(-1)).toBe('A ouvir…');};
    const caixa=async alvo=>{const r=await alvo.boundingBox();return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)];};
    await expect(novo).toBeHidden();await tocar(ditar);await expect(novo).toBeVisible();await aOuvir(0);expect((await mensagens()).filter((m,i,t)=>m!==t[i-1])).toEqual(['Espera…','A ouvir…']);const sitio=await caixa(novo);expect(sitio[3]).toBeGreaterThanOrEqual(44);
    // Sem nada dito, não abre linhas.
    await outro();await expect(texto).toHaveValue('');
    // O toque chega a meio da frase: as últimas palavras ainda ficam na linha onde foram ditas.
    await parcial('troca do filtro','troca do filtro da caldeira');await expect(texto).toHaveValue('Troca do filtro');expect(await caixa(novo)).toEqual(sitio);
    await outro(2);await expect(texto).toHaveValue('Troca do filtro da caldeira\n');await outro();await outro();await expect(texto).toHaveValue('Troca do filtro da caldeira\n');
    await frase('água quente no WC');await frase('sem pressão');await expect(texto).toHaveValue('Troca do filtro da caldeira\nÁgua quente no WC sem pressão');
    await tocar(novo);await expect(texto).toHaveValue(/pressão\n$/);await parcial('pintura','pintura do corredor');
    return {ditar,novo,parcial,frase};
  };
  const TRES=['Troca do filtro da caldeira','Água quente no WC sem pressão','Pintura do corredor'];
  test('Diário: três assuntos seguidos, parar, escrever à mão e gravar a meio',async({context})=>{
    await iniciar(context);await verDiario();const texto=page.locator('#diaryText'),onde=page.locator('.box-tools',{has:texto}),{ditar,novo,parcial,frase}=await ditado(texto,onde);
    await tocar(ditar);await expect(texto).toHaveValue(TRES.join('\n'));await expect(novo).toBeHidden();expect(await page.evaluate(()=>!!window.ouvinte)).toBe(false);
    // O que se escreve à mão não muda, e continuar uma linha não põe maiúsculas a meio.
    await texto.fill(TRES.join('\n')+'\nescrito à mão');await tocar(ditar);await frase('e ditado');await expect(texto).toHaveValue(TRES.join('\n')+'\nescrito à mão e ditado');
    // «+ Novo assunto» e parar, sem dizer mais nada, não deixa uma linha vazia.
    await tocar(novo);await expect(texto).toHaveValue(/ditado\n$/);await tocar(ditar);await expect(texto).toHaveValue(/ditado$/);
    await tocar(ditar);await tocar(novo);await expect(texto).toHaveValue(/ditado\n$/);await parcial('última','última frase tardia');await expect(texto).toHaveValue(/\nÚltima$/);
    await tocar(botao('GUARDAR REGISTO'));await expect.poll(()=>servidor.diario.map(r=>r.text)).toEqual([[...TRES,'escrito à mão e ditado','Última'].join('\n')]);
    await expect(ditar).toHaveAttribute('aria-label','Ditar');await expect(novo).toBeHidden();await page.waitForTimeout(400);expect(await page.evaluate(()=>!!window.ouvinte)).toBe(false);await expect(texto).toHaveValue('');
  });
  test('folha 44: três assuntos seguidos e gravar com o ditado ligado',async({context})=>{
    await iniciar(context);await verDiario();await tocar(botao('📝 Preencher à mão'));await tocar(botao('Confirmar data'));await campo('ph').fill('7,4');await ditado(campo('reportItems'),formulario());
    await expect(campo('reportItems')).toHaveValue(/\nPintura$/);await tocar(botao('Confirmar e gravar'));await expect(formulario()).toHaveCount(0);
    await expect.poll(()=>servidor.diario.map(r=>r.structuredData.reportItems)).toEqual([[TRES[0],TRES[1],'Pintura']]);await page.waitForTimeout(400);expect(await page.evaluate(()=>!!window.ouvinte)).toBe(false);
  });
  test('se o microfone não responder, «+ Novo assunto» muda de linha na mesma',async({context})=>{
    await iniciar(context);await verDiario();const onde=page.locator('.box-tools',{has:page.locator('#diaryText')});await tocar(onde.locator('.box-mic'));await page.evaluate(()=>{window.parcial('ronda feita');window.ouvinte.stop=()=>{};});
    await tocar(botao('Novo assunto',onde));await expect(page.locator('#diaryText')).toHaveValue('Ronda feita\n',{timeout:6000});await page.evaluate(()=>window.frase('pintura'));await expect(page.locator('#diaryText')).toHaveValue('Ronda feita\nPintura');
  });

  /* ── 3. O botão ✨ ── */
  // Textos e botões à vista que ficam, nem que seja em parte, por baixo do ✨.
  const tapados=vista=>page.evaluate(vista=>{
    const b=document.querySelector(vista+' .ai-helper-toggle').getBoundingClientRect(),toca=r=>r.width&&r.height&&r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top,fora=[];
    const passo=document.createTreeWalker(document.querySelector('.wrap'),NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
    for(let no=passo.nextNode();no;no=passo.nextNode()){
      const el=no.nodeType===3?no.parentElement:no;if(el.closest('.ai-helper')||!el.checkVisibility())continue;
      if(no.nodeType===3){if(!no.data.trim())continue;const faixa=document.createRange();faixa.selectNodeContents(no);if([...faixa.getClientRects()].some(toca))fora.push(no.data.trim());}
      else if(el.matches('button,input,select,textarea,a')&&toca(el.getBoundingClientRect()))fora.push(el.id||el.textContent.trim());
    }
    return fora;
  },vista);
  test('✨ não tapa nada ao abrir, afasta-se ao deslizar e continua fácil de tocar',async({context})=>{
    await iniciar(context,{registos_diarios:diarios,registos_fichas:fichas});const toggle=page.locator('#diaryView .ai-helper-toggle');
    expect(await tapados('#planoArea')).toEqual([]);
    // Abre do princípio, mesmo que se tenha deslizado antes.
    await page.evaluate(()=>scrollTo(0,120));await verDiario();await expect.poll(()=>page.evaluate(()=>scrollY)).toBe(0);expect(await tapados('#diaryView')).toEqual([]);
    const r=await toggle.boundingBox();expect(Math.min(r.width,r.height)).toBeGreaterThanOrEqual(44);expect(r.x+r.width).toBeLessThanOrEqual(ecra.viewport.width);
    await tocar(page.locator('#diaryHistoryToggle'));
    // Tudo o que fica por baixo dele ao deslizar sai de lá com mais um pouco, para cima ou para baixo, até no fim da página.
    const presos=await page.evaluate(()=>{
      const b=document.querySelector('#diaryView .ai-helper-toggle').getBoundingClientRect(),fim=document.documentElement.scrollHeight-innerHeight;
      return [...document.querySelectorAll('.wrap button,.wrap input,.wrap select,.wrap textarea')].filter(el=>!el.closest('.ai-helper')&&el.checkVisibility()).filter(el=>{const q=el.getBoundingClientRect(),topo=q.top+scrollY;if(q.right<=b.left||q.left>=b.right)return false;
        const livre=y=>y>=0&&y<=fim&&topo-y>=b.bottom&&topo-y+Math.min(q.height,200)<=innerHeight;return !livre(Math.max(0,topo-b.bottom-20))&&!livre(0);}).map(el=>el.id||el.textContent);
    });expect(presos).toEqual([]);
    await page.evaluate(()=>scrollTo(0,1e6));await tocar(toggle);await expect(page.locator('#aiHelper')).toHaveClass(/is-open/);await expect(botao('Importar folhas')).toBeVisible();await tocar(toggle);await expect(page.locator('#aiHelper')).not.toHaveClass(/is-open/);
    await expect(page.locator('#logoutBtn')).toBeVisible();
    if(ecra.viewport.width>900)expect(r.x).toBeGreaterThanOrEqual(await page.evaluate(()=>document.querySelector('.wrap').getBoundingClientRect().right));
  });
});
