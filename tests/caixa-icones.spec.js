// CAIXA-ICONES-002 — ícones redondos dentro das quatro caixas de texto, e a pergunta ao Assistente sempre à vista.
// Só com toques e teclas no que está à vista, em 390 px e 1366 px. Tudo é inventado; servidor simulado; nunca se contacta o site nem o Firebase.
const {test,expect}=require('@playwright/test');
const {Servidor,preparar,abrirApp}=require('./sem-rede/servidor-simulado');
const {base}=require('./assistente/dados.js');
test.use({trace:'off',serviceWorkers:'block',locale:'pt-PT',timezoneId:'Europe/Lisbon'});
test.setTimeout(60000);
const COMPRIDO=Array.from({length:40},(_,i)=>`Linha ${i+1} de um texto comprido, só para encher a caixa toda`).join('\n');
// Microfone inventado: demora um instante a começar, e ao parar ainda entrega as últimas palavras.
const microfone=()=>{
  window.SpeechRecognition=window.webkitSpeechRecognition=class{
    start(){this.ativo=true;window.ouvinte=this;setTimeout(()=>{if(this.ativo){this.onstart?.();this.onaudiostart?.();}},800);}
    stop(){setTimeout(()=>this.abort(),0);}
    abort(){if(!this.ativo)return;this.ativo=false;if(window.ouvinte===this)window.ouvinte=null;this.onend?.();}
  };
  window.dizer=(texto,acaba)=>{const eu=window.ouvinte;eu?.onresult?.({results:[[{transcript:texto}]]});if(acaba)eu?.abort();return !!eu;};
};
const CAIXAS=[['descrição do Diário','#diaryText'],['relatório da folha 44','[data-assisted="reportItems"]'],['pergunta no Diário','#aiDiaryInput'],['pergunta no Plano','#planAiInput']];

for(const [nome,ecra] of [['390 px, com o dedo',{viewport:{width:390,height:844},hasTouch:true,isMobile:true}],['1366 px, com o rato',{viewport:{width:1366,height:768}}]])test.describe(nome,()=>{
  test.use(ecra);
  let servidor,page;
  const tocar=alvo=>ecra.hasTouch?alvo.tap():alvo.click(),botao=(texto,onde=page)=>onde.getByRole('button',{name:texto,exact:true});
  const iniciar=async(context,dados={})=>{
    servidor=new Servidor(structuredClone(dados));await preparar(context,servidor);await context.addInitScript(microfone);await context.clock.setFixedTime(new Date('2026-12-22T10:00:00'));
    page=await abrirApp(context,servidor);await expect(page.locator('#syncText')).toHaveText('Sincronizado');
  };
  const irPara=async seletor=>{
    if(seletor!=='#planAiInput')await tocar(botao('REGISTOS DIÁRIOS'));
    if(seletor==='#planAiInput')await tocar(page.locator('#planAiHelper .ai-helper-toggle'));
    if(seletor==='#aiDiaryInput')await tocar(page.locator('#aiHelper .ai-helper-toggle'));
    if(seletor.startsWith('[')){await tocar(botao('📝 Preencher à mão'));await tocar(botao('Confirmar data'));}
  };
  const caixaDe=seletor=>{const texto=page.locator(seletor),onde=page.locator('.box-tools',{has:texto});return {texto,onde,mic:onde.locator('.box-mic'),tudo:botao('Selecionar tudo',onde),borracha:botao('Apagar tudo',onde),anular:botao('Anular',onde),novo:botao('Novo assunto',onde),seta:botao('Perguntar',onde),estado:onde.locator('.text-status')};};
  // Medidas dos ícones à vista: redondos, com 44 px, separados, dentro da moldura, por baixo do texto e sem nada por cima.
  const medir=onde=>onde.evaluate(no=>{
    const r=e=>{const b=e.getBoundingClientRect();return {x:b.left,y:b.top,d:b.right,f:b.bottom,l:b.width,a:b.height};},moldura=r(no.querySelector('.text-box')),texto=r(no.querySelector('textarea'));
    const icones=[...no.querySelectorAll('.box-icon')].filter(b=>getComputedStyle(b).visibility==='visible').map(b=>({nome:b.getAttribute('aria-label'),dica:b.title,...r(b),raio:getComputedStyle(b).borderRadius,svg:r(b.querySelector('svg')).l,traco:getComputedStyle(b.querySelector('svg')).strokeWidth,livre:(q=>{const t=document.elementFromPoint((q.left+q.right)/2,(q.top+q.bottom)/2);return b===t||b.contains(t);})(b.getBoundingClientRect())}));
    return {moldura,texto,icones,cabe:document.documentElement.scrollWidth<=innerWidth};
  });
  const conferir=async(caixa,nomes)=>{
    await caixa.onde.evaluate(e=>{if(!e.closest('.ai-helper'))e.scrollIntoView({block:'center'});});
    const m=await medir(caixa.onde);expect(m.icones.map(i=>i.nome)).toEqual(nomes);expect(m.cabe).toBe(true);
    m.icones.forEach((i,n)=>{expect(i.dica).toBe(i.nome);expect([i.l,i.a,i.raio,i.svg,i.traco]).toEqual([44,44,'50%',22,'2px']);expect(i.livre,i.nome).toBe(true);
      expect(i.y,i.nome).toBeGreaterThanOrEqual(m.texto.f);expect(i.f).toBeLessThanOrEqual(m.moldura.f);expect(i.d).toBeLessThanOrEqual(m.moldura.d);expect(i.x).toBeGreaterThanOrEqual(m.moldura.x);if(n)expect(i.x-m.icones[n-1].d).toBeGreaterThanOrEqual(8);});
    return m;
  };
  test.afterEach(()=>{expect(page.erros).toEqual([]);});

  for(const [qual,seletor] of CAIXAS)test(`${qual}: vazia, com texto, texto comprido, a ouvir, apagar e anular`,async({context})=>{
    await iniciar(context);await irPara(seletor);const caixa=caixaDe(seletor),{texto,mic,tudo,borracha,anular,novo,seta,estado}=caixa,pergunta=/ai/i.test(seletor.replace('diaryText',''))&&!seletor.startsWith('['),envio=pergunta?['Perguntar']:[];
    await expect(page.getByRole('button',{name:/^(?:🎙️ Ditar|⏹ Parar|Perguntar à IA|Limpar|Copiar texto)$/})).toHaveCount(0);
    const lugares={},guardar=m=>m.icones.forEach(i=>{const nome=i.nome.replace(/^Anular$/,'Apagar tudo').replace(/^Parar de ditar$/,'Ditar'),aqui=[m.moldura.d-i.d,m.moldura.f-i.f].map(Math.round);expect(aqui,nome).toEqual(lugares[nome]||=aqui);});
    const vazia=await conferir(caixa,['Ditar']);guardar(vazia);const canto=m=>{const i=m.icones.at(-1);return [m.moldura.d-i.d,m.moldura.f-i.f].map(Math.round);};
    await texto.fill('Troca do filtro');const curta=await conferir(caixa,['Selecionar tudo','Apagar tudo',...envio,'Ditar']);guardar(curta);
    expect(curta.moldura).toEqual(vazia.moldura);expect(curta.icones.at(-1)).toEqual(vazia.icones[0]); // nem a caixa nem o microfone se mexem
    // Tocar na moldura, ao lado dos ícones, põe o cursor na caixa.
    await caixa.onde.locator('.box-icons').click({position:{x:12,y:25}});await expect(texto).toBeFocused();
    await tocar(tudo);expect(await texto.evaluate(e=>[e.selectionStart,e.selectionEnd])).toEqual([0,15]);
    // Texto comprido: desliza por dentro e nunca chega aos ícones.
    await texto.fill(COMPRIDO);const comprida=await conferir(caixa,['Selecionar tudo','Apagar tudo',...envio,'Ditar']);expect(canto(comprida)).toEqual(canto(vazia));
    expect(await texto.evaluate(e=>[e.scrollHeight>e.clientHeight,getComputedStyle(e).overflowY])).toEqual([true,'auto']);expect(comprida.moldura.a).toBeLessThanOrEqual(ecra.viewport.height/2);
    // Apagar: no mesmo lugar aparece «Anular», e passados alguns segundos sai.
    await tocar(borracha);await expect(texto).toHaveValue('');const apagada=await conferir(caixa,['Anular','Ditar']);guardar(comprida);guardar(apagada);
    await tocar(anular);await expect(texto).toHaveValue(COMPRIDO);await expect(borracha).toBeVisible();await expect(anular).toBeHidden();
    await tocar(borracha);await texto.fill('Escrito depois');await tocar(anular);await expect(texto).toHaveValue(COMPRIDO+'\nEscrito depois');
    await tocar(borracha);await expect(anular).toBeHidden({timeout:11000});await conferir(caixa,['Ditar']);
    // A ouvir: primeiro «Espera…», depois «A ouvir…», por baixo da caixa e sem a mexer.
    await tocar(mic);await expect(estado).toHaveText('Espera…');await expect(estado).toContainText('A ouvir…');if(!pergunta)await expect(novo).toBeVisible();
    const ouvir=await conferir(caixa,[...(pergunta?[]:['Novo assunto']),'Parar de ditar']);guardar(ouvir);expect([ouvir.moldura.l,ouvir.moldura.a]).toEqual([vazia.moldura.l,vazia.moldura.a]);expect(canto(ouvir)).toEqual(canto(vazia));
    await expect(mic).toHaveCSS('background-color','rgb(248, 81, 73)');await expect(mic).toHaveCSS('animation-name','micpulse');
    expect(await estado.evaluate(e=>e.getBoundingClientRect().top>=e.closest('.box-tools').querySelector('.text-box').getBoundingClientRect().bottom)).toBe(true);
    await page.evaluate(()=>window.dizer('ronda feita'));await expect(texto).toHaveValue(pergunta?'ronda feita':'Ronda feita');guardar(await conferir(caixa,[...(pergunta?[]:['Novo assunto']),'Selecionar tudo','Apagar tudo',...envio,'Parar de ditar']));
    await tocar(mic);await expect(mic).toHaveAttribute('aria-label','Ditar');await expect(estado).toHaveText('');await expect(mic).toHaveCSS('animation-name','none');
    // Microfone bloqueado: a mensagem fica por baixo.
    await tocar(mic);await expect(estado).toContainText('A ouvir…');await page.evaluate(()=>window.ouvinte.onerror({error:'not-allowed'}));await expect(estado).toContainText('O microfone está bloqueado');await expect(mic).toHaveAttribute('aria-label','Ditar');
    expect(await seta.count()).toBe(pergunta?1:0);
  });

  /* ── A pergunta ao Assistente ── */
  const paineis=[['Plano','#planAiInput','#planAiHelper','#planAiResponse'],['Diário','#aiDiaryInput','#aiHelper','#aiGeneralResponse']];
  for(const [qual,seletor,idPainel,idResposta] of paineis)test(`Assistente no ${qual}: resposta comprida, mudar a pergunta sem deslizar, seta, Enter, limpar e perguntar outra vez`,async({context})=>{
    await iniciar(context,base);await irPara(seletor);const {texto,borracha,anular,seta,onde}=caixaDe(seletor),painel=page.locator(idPainel),resposta=page.locator(idResposta),nota=onde.locator('.box-note'),conteudo=page.locator(idPainel+' > div[id$="HelperContent"]');
    await expect(texto).toHaveAttribute('enterkeyhint','send');await expect(seta).toBeHidden();
    // Shift+Enter muda de linha; Enter envia.
    await texto.fill('');await texto.press('Shift+Enter');await expect(texto).toHaveValue('\n');await expect(seta).toBeHidden();await texto.fill('Ficha 19');await tocar(seta);await expect(resposta).toContainText('Elevadores');await expect(nota).toHaveText('');
    expect(await painel.evaluate(e=>e.scrollHeight>e.clientHeight+300)).toBe(true);
    const noTopo=()=>page.evaluate(([p,c,r])=>{const caixa=document.querySelector(c).closest('.box-tools').getBoundingClientRect(),res=document.querySelector(r).getBoundingClientRect(),cabeca=document.querySelector(p+' .ai-helper-head').getBoundingClientRect();return {vista:caixa.top>=0&&caixa.bottom<=innerHeight/2,inicio:res.top>=cabeca.bottom&&res.top<innerHeight*.75};},[idPainel,seletor,idResposta]);
    expect(await noTopo()).toEqual({vista:true,inicio:true});
    // Desliza-se até ao fim: a caixa continua no cimo, sem nada a espreitar por cima dela.
    await painel.evaluate(e=>{e.scrollTop=e.scrollHeight;});expect((await noTopo()).vista).toBe(true);
    expect(await page.evaluate(p=>{const c=document.querySelector(p+' .ai-helper-head').getBoundingClientRect();return c.top<=1;},idPainel)).toBe(true);
    const pertoDoFim=await painel.evaluate(e=>e.scrollTop);expect(pertoDoFim).toBeGreaterThan(300);
    // Outra pergunta, sem deslizar: a resposta antiga fica esbatida e diz de quem é.
    await texto.fill('avarias do elevador 2 este ano');await expect(nota).toHaveText('Resposta à pergunta anterior: Ficha 19');await expect(resposta).toContainText('Elevadores');
    expect(await resposta.evaluate(e=>Number(getComputedStyle(e.closest('.ai-copy-wrap')).opacity))).toBeLessThan(.6);expect(await painel.evaluate(e=>e.scrollTop)).toBe(pertoDoFim);
    await texto.fill('Ficha 19');await expect(nota).toHaveText('');await texto.fill('avarias do elevador 2 este ano');
    await texto.press('Enter');await expect(nota).toHaveText('');await expect(resposta).toContainText('elevador 2');await expect(resposta).not.toContainText('Semana 33');await expect(texto).toHaveValue('avarias do elevador 2 este ano');expect(await noTopo()).toEqual({vista:true,inicio:true});
    expect(await conteudo.evaluate(e=>e.classList.contains('ai-stale'))).toBe(false);
    // A borracha limpa as duas e deixa o cursor pronto; «Anular» repõe as duas, e os botões da resposta continuam a servir.
    const antes=await resposta.innerText();await tocar(borracha);await expect(texto).toHaveValue('');await expect(texto).toBeFocused();await expect(resposta).toContainText('A resposta aparecerá aqui');await expect(page.locator(idPainel+' [data-copy-output]')).toBeHidden();
    await tocar(anular);await expect(texto).toHaveValue('avarias do elevador 2 este ano');expect(await resposta.innerText()).toBe(antes);await expect(nota).toHaveText('');
    await page.evaluate(()=>{window.copiado='';document.addEventListener('copy',()=>{window.copiado=document.activeElement?.value||'';},true);});await tocar(page.locator(idPainel+' [data-copy-output]'));await expect.poll(()=>page.evaluate(()=>window.copiado)).toContain('elevador 2');
    // Limpar e perguntar outra vez: já não há nada para anular.
    await tocar(borracha);await page.keyboard.type('Ficha 19');await page.keyboard.press('Enter');await expect(resposta).toContainText('Semanas previstas',{ignoreCase:true});await expect(anular).toBeHidden();await expect(borracha).toBeVisible();
    // Enter com a caixa vazia não faz nada aqui.
    await tocar(borracha);await expect(anular).toBeHidden({timeout:11000});await page.keyboard.press('Enter');await expect(texto).toHaveValue('');await expect(resposta).toContainText('A resposta aparecerá aqui');
    await tocar(painel.locator('.ai-helper-toggle'));await expect(painel).not.toHaveClass(/is-open/);
  });
  test('Assistente: anular repõe os botões «Corrigir», e uma reformulação põe-se na caixa e envia-se',async({context})=>{
    await iniciar(context,base);await irPara('#planAiInput');const {texto,borracha,anular,seta,onde}=caixaDe('#planAiInput');
    await texto.fill('anomalias pendentes');await tocar(seta);const corrigir=page.locator('#planAiPending .resolve-anomaly');await expect(corrigir.first()).toBeVisible();const quantos=await corrigir.count();
    await tocar(borracha);await expect(corrigir).toHaveCount(0);await tocar(anular);await expect(corrigir).toHaveCount(quantos);await tocar(corrigir.first());await expect(page.locator('.confirm-overlay.open')).toBeVisible();await tocar(page.locator('.confirm-overlay.open').getByRole('button',{name:'Cancelar'}).first());
    await texto.fill('quantas vezes pus sall este ano');await tocar(seta);await tocar(page.locator('#planAiLearningOptions button').first());await expect(texto).toHaveValue('quantas vezes pus sal este ano');await expect(onde.locator('.box-note')).toContainText('quantas vezes pus sall este ano');await tocar(seta);await expect(page.locator('#planAiResponse')).toContainText(/\d+x/);
  });
  test('Assistente no Diário: sem pergunta, Enter dá a sugestão sobre a descrição, como antes',async({context})=>{
    await iniciar(context,base);await tocar(botao('REGISTOS DIÁRIOS'));await page.locator('#diaryText').fill('Autoclismo do WC com fuga de água');await tocar(page.locator('#aiHelper .ai-helper-toggle'));await expect(page.locator('#aiHelperState')).toContainText('Enter');
    await page.locator('#aiDiaryInput').press('Enter');await expect(page.locator('#aiProbableFicha')).toContainText('29');await expect(page.locator('#aiDiaryInput')).toHaveValue('');await expect(page.locator('#aiUseFichaBtn')).toBeVisible();
    await page.locator('#aiDiaryInput').fill('Ficha 19');await expect(page.locator('#aiHelper .box-note')).toHaveText('Resposta à pergunta anterior: a descrição do registo');await expect(page.locator('#aiProbableFicha')).toContainText('29');
  });
  test('ditar uma pergunta: ouve uma frase e pára; enviar a meio desliga o microfone',async({context})=>{
    await iniciar(context,base);await irPara('#planAiInput');const {texto,mic,seta,estado}=caixaDe('#planAiInput');
    await tocar(mic);await expect(estado).toContainText('A ouvir…');await page.evaluate(()=>window.dizer('ficha 19',true));await expect(texto).toHaveValue('ficha 19');await expect(mic).toHaveAttribute('aria-label','Ditar');
    await tocar(seta);await expect(page.locator('#planAiResponse')).toContainText('Elevadores');
    await tocar(mic);await page.evaluate(()=>window.dizer('em 2027'));await expect(texto).toHaveValue('ficha 19 em 2027');await tocar(seta);await expect(mic).toHaveAttribute('aria-label','Ditar');await expect(page.locator('#planAiResponse')).toContainText('2027');await page.evaluate(()=>window.dizer('tarde'));await expect(texto).toHaveValue('ficha 19 em 2027');
  });

  /* ── A causa da falha ocasional da altura da caixa ── */
  test('o que se escreve enquanto a app ainda lê o rascunho não se perde, e junta-se ao rascunho antigo',async({context})=>{
    // Num telemóvel lento a leitura demora: aqui demora sempre 1,2 s.
    await context.addInitScript(()=>{const d=Object.getOwnPropertyDescriptor(IDBTransaction.prototype,'oncomplete');Object.defineProperty(IDBTransaction.prototype,'oncomplete',{get:d.get,set(f){const lento=this.mode==='readonly'&&[...this.objectStoreNames].includes('drafts');d.set.call(this,lento?e=>setTimeout(()=>f.call(this,e),1200):f);}});});
    await iniciar(context);await tocar(botao('REGISTOS DIÁRIOS'));const texto=page.locator('#diaryText');await texto.fill(COMPRIDO);const altura=await texto.evaluate(e=>e.offsetHeight);await page.waitForTimeout(1800);
    await expect(texto).toHaveValue(COMPRIDO);expect(await texto.evaluate(e=>e.offsetHeight)).toBe(altura);
    await page.close();page=await abrirApp(context,servidor);await tocar(botao('REGISTOS DIÁRIOS'));const nova=page.locator('#diaryText');await nova.fill('Escrito ao abrir');await expect(nova).toHaveValue(COMPRIDO+'\nEscrito ao abrir');
    await page.waitForTimeout(400);await page.close();page=await abrirApp(context,servidor);await tocar(botao('REGISTOS DIÁRIOS'));await expect(page.locator('#diaryText')).toHaveValue(COMPRIDO+'\nEscrito ao abrir');
  });
});
