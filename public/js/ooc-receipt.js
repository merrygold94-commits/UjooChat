/* 우주챗 - public/js/ooc-receipt.js (OOC 프리셋 + 토큰/비용 영수증 계산기) */

/* --- OOC Presets --- */
const V41_OOC_DEFAULTS=[
  {id:'ooc_default_1',title:'속마음·감정선 강조',content:'(OOC: 이번 턴에서는 캐릭터의 내면 독백과 미세한 표정·시선 변화를 평소보다 깊이 있게 묘사해 주세요.)'},
  {id:'ooc_default_2',title:'자연스러운 장면 전환',content:'(OOC: 현재 대화를 자연스럽게 마무리하고 다음 시간대/장소로 장면을 전환해 진행해 주세요.)'},
  {id:'ooc_default_3',title:'대사 비중 늘리기',content:'(OOC: 긴 서술보다는 두 사람의 티키타카와 생동감 있는 대사 위주로 템포감 있게 이어가 주세요.)'}
];
if(!Array.isArray(db.oocPresets)){
  db.oocPresets=V41_OOC_DEFAULTS.map(x=>({...x}));
  save();
}
function openOocPresets(){
  const items=Array.isArray(db.oocPresets)?db.oocPresets:[];
  const rows=items.map(x=>`
    <div class="ooc-item">
      <button class="ooc-item-main" onclick="insertOocPreset('${attr(x.id)}')">
        <div class="ooc-item-title">${esc(x.title)}</div>
        <div class="ooc-item-preview">${esc(x.content)}</div>
      </button>
      <div class="ooc-item-actions">
        <button onclick="editOocPreset('${attr(x.id)}')">편집</button>
        <button class="delete" onclick="deleteOocPreset('${attr(x.id)}')">삭제</button>
      </div>
    </div>`).join('');
  openModal(`<div class="row"><div><h2 style="margin:0">OOC 프리셋</h2><div class="muted">누르면 입력창에 추가돼요.</div></div><button class="secondary" onclick="closeModal()">닫기</button></div>
    <div class="ooc-list" style="margin-top:14px">${rows||'<div class="empty">저장된 OOC가 없어요.</div>'}</div>
    <div class="modalfoot"><button class="secondary" onclick="editOocPreset()">＋ 새 OOC 추가</button></div>`);
}
function insertOocPreset(id){
  const item=(db.oocPresets||[]).find(x=>x.id===id),t=$('#composer');
  if(!item||!t)return;
  const start=t.selectionStart??t.value.length,end=t.selectionEnd??t.value.length;
  const before=t.value.slice(0,start),after=t.value.slice(end);
  const prefix=before.trim()? (before.endsWith('\n')?'':'\n') : '';
  const next=before+prefix+item.content+after;
  t.value=next;t.focus();
  const pos=(before+prefix+item.content).length;
  try{t.setSelectionRange(pos,pos)}catch(_){}
  t.dispatchEvent(new Event('input',{bubbles:true}));
  closeModal();
}
function editOocPreset(id){
  const item=(db.oocPresets||[]).find(x=>x.id===id)||{id:'',title:'',content:''};
  const isNew=!id;
  openModal(`<h2>${isNew?'새 OOC 추가':'OOC 프리셋 편집'}</h2>
    <div class="field"><label>이름</label><input id="oocTitle" value="${attr(item.title)}" placeholder="예: 감정선 강조"></div>
    <div class="field"><label>삽입할 문구</label><textarea id="oocContent" rows="5" placeholder="(OOC: 원하는 지시를 입력하세요.)">${esc(item.content)}</textarea></div>
    <div class="modalfoot"><button class="secondary" onclick="openOocPresets()">취소</button><button class="primary" onclick="saveOocPreset('${attr(id||'')}')">저장</button></div>`);
}
function saveOocPreset(id){
  const title=$('#oocTitle')?.value.trim(),content=$('#oocContent')?.value.trim();
  if(!content){toast('삽입할 문구를 입력해 주세요.');return}
  const list=db.oocPresets||(db.oocPresets=[]);
  const finalTitle=title||content.slice(0,20);
  if(id){
    const item=list.find(x=>x.id===id);
    if(item){item.title=finalTitle;item.content=content}
  }else list.unshift({id:'ooc_'+Date.now(),title:finalTitle,content});
  save();openOocPresets();toast('OOC 프리셋을 저장했어요.');
}
function deleteOocPreset(id){
  if(!confirm('이 OOC 프리셋을 삭제할까요?'))return;
  db.oocPresets=(db.oocPresets||[]).filter(x=>x.id!==id);
  save();openOocPresets();toast('OOC 프리셋을 삭제했어요.');
}

/* --- Token Statistics & Cost Receipt --- */
let __v49PricingCache=null,__v49PricingFetchedAt=0;
let __v49LiveRate=Number(localStorage.getItem('ujoochat_usdkrw_rate')||0);
async function __v49GetPricing(){
  if(__v49PricingCache&&Date.now()-__v49PricingFetchedAt<30*60*1000)return __v49PricingCache;
  const response=await fetch('https://openrouter.ai/api/v1/models');
  if(!response.ok)throw new Error('OpenRouter 모델 가격 조회 실패');
  const data=await response.json();
  const rows=Array.isArray(data.data)?data.data:[];
  __v49PricingCache=new Map(rows.map(m=>[m.id,m.pricing||{}]));
  __v49PricingFetchedAt=Date.now();
  return __v49PricingCache;
}
async function __v49GetRate(){
  const response=await fetch('https://open.er-api.com/v6/latest/USD');
  if(!response.ok)throw new Error('환율 조회 실패');
  const data=await response.json(),rate=Number(data?.rates?.KRW);
  if(!Number.isFinite(rate)||rate<=0)throw new Error('환율 데이터 오류');
  __v49LiveRate=rate;
  localStorage.setItem('ujoochat_usdkrw_rate',String(rate));
  localStorage.setItem('ujoochat_usdkrw_rate_time',String(Date.now()));
  return rate;
}
function __v49GetConnection(){
  const c=db.characters.find(x=>x.id===selectedChar);
  return db.connections.find(x=>x.id===c?.connectionId)||db.connections[0]||null;
}
function __v49TokensForMessage(msg,index,ch){
  const usage=msg.usage||{};
  const textTokens=estimateTokens(msg.text||'');
  const isUser=msg.role==='user';
  let input=Number(usage.prompt_tokens??msg.prompt_tokens??(isUser?textTokens:0));
  let output=Number(usage.completion_tokens??msg.completion_tokens??(!isUser?textTokens:0));
  if(!isUser&&!usage.prompt_tokens&&!msg.prompt_tokens){
    // Approximate the prompt as the conversation history preceding this reply.
    const history=(ch.messages||[]).slice(0,index).map(m=>m.text||'').join('\n');
    input=history?estimateTokens(history):0;
  }
  return {input:Math.max(0,input),output:Math.max(0,output),actual:!!(usage.prompt_tokens!=null||usage.completion_tokens!=null||msg.prompt_tokens!=null||msg.completion_tokens!=null)};
}
window.showTurnStats=async function(i){
  const ch=db.characters.find(x=>x.id===selectedChar)?.chats.find(x=>x.id===activeChat),msg=ch?.messages[i];
  if(!msg)return;
  const conn=__v49GetConnection(),model=conn?.model||'';
  const tokens=__v49TokensForMessage(msg,i,ch);
  const hasUsage=!!(msg.usage||msg.prompt_tokens!=null||msg.completion_tokens!=null);
  openModal(`<div class="ujoo-confirm ujoo-receipt">
    <div class="ujoo-confirm-mark">＄</div><h2>입출력 통계 · 비용</h2>
    <div class="receipt-section">
      <div class="receipt-line"><span>입력 토큰 ${tokens.actual?'':'(추정)'}</span><b>${tokens.input.toLocaleString('ko-KR')}</b></div>
      <div class="receipt-line"><span>출력 토큰 ${tokens.actual?'':'(추정)'}</span><b>${tokens.output.toLocaleString('ko-KR')}</b></div>
      <div class="receipt-line receipt-total"><span>합계</span><b>${(tokens.input+tokens.output).toLocaleString('ko-KR')} tokens</b></div>
    </div>
    <div class="receipt-section">
      <div class="receipt-line"><span>연결 모델</span><b class="receipt-model">${esc(model||'모델 미선택')}</b></div>
      <div class="receipt-line"><span id="receiptInputLabel">입력 비용</span><b id="receiptInputUsd">계산 중…</b></div>
      <div class="receipt-line"><span id="receiptOutputLabel">출력 비용</span><b id="receiptOutputUsd">계산 중…</b></div>
      <div class="receipt-line receipt-total"><span id="receiptTotalLabel">예상 비용</span><b id="receiptTotalUsd">계산 중…</b></div>
      <div class="receipt-krw"><span>원화 환산</span><b id="receiptWon">계산 중…</b></div>
      <div id="receiptRate" class="muted receipt-rate-note">실시간 환율 조회 중…</div>
      <div id="receiptPricingNote" class="muted receipt-note">OpenRouter 모델 단가를 조회하고 있어요.</div>
    </div>
    <div class="modalfoot"><button class="primary" onclick="closeModal()">확인</button></div>
  </div>`);
  document.getElementById('modal')?.classList.add('ujoo-confirm-modal','ujoo-receipt-modal');
  const modal=document.getElementById('modal');
  modal.dataset.messageIndex=String(i);
  modal.dataset.inputTokens=String(tokens.input);
  modal.dataset.outputTokens=String(tokens.output);
  modal.dataset.model=String(model);
  __v49CalculateReceipt();
};
window.__v49CalculateReceipt=async function(){
  const modal=document.getElementById('modal');if(!modal?.classList.contains('ujoo-receipt-modal'))return;
  const idx=Number(modal.dataset.messageIndex||-1);
  const input=Number(modal.dataset.inputTokens||0),output=Number(modal.dataset.outputTokens||0),model=modal.dataset.model||'';
  const ch=db.characters.find(x=>x.id===selectedChar)?.chats.find(x=>x.id===activeChat);
  const msg=ch?.messages?.[idx];
  const put=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value};
  try{
    const rate=await __v49GetRate();
    if(!document.getElementById('modal')?.classList.contains('ujoo-receipt-modal'))return;
    let __genInfo=null;
const __gid=msg?.generation_id||msg?.usage?.generation_id||null;
if((msg?.usage?.cost==null)&&__gid){
  try{
    const __conn=__v49GetConnection();
    if(__conn?.key){
      const __gr=await fetch("https://openrouter.ai/api/v1/generation?id="+encodeURIComponent(__gid),{headers:{Authorization:"Bearer "+__conn.key}});
      if(__gr.ok){const __gd=await __gr.json();__genInfo=__gd?.data||null;}
    }
  }catch(_){}
}
const actualCost=(__genInfo?.total_cost!=null&&Number.isFinite(Number(__genInfo.total_cost)))
  ?Number(__genInfo.total_cost)
  :(msg?.usage?.cost!=null&&Number.isFinite(Number(msg.usage.cost)))
      ?Number(msg.usage.cost)
      :(msg?.receiptUSD!=null&&Number.isFinite(Number(msg.receiptUSD))?Number(msg.receiptUSD):null);
    if(actualCost!==null){
      const _il=document.getElementById('receiptInputLabel'),_ol=document.getElementById('receiptOutputLabel'),_tl=document.getElementById('receiptTotalLabel');if(_il)_il.textContent='청구 기준';if(_ol)_ol.textContent='캐시 상태';if(_tl)_tl.textContent='실제 비용';put('receiptInputUsd','OpenRouter 연동');
      const _ct = __genInfo?.cache_discount > 0 ? "할인 적용" : (msg?.usage?.cached_tokens ?? msg?.usage?.prompt_tokens_details?.cached_tokens);
put('receiptOutputUsd', _ct != null ? (_ct > 0 ? `캐시 적용 (${Number(_ct).toLocaleString('ko-KR')} tok)` : '캐시 미적용 (0 tok)') : '캐시 반영됨');
      put('receiptTotalUsd','$'+actualCost.toFixed(6));
      put('receiptWon',Math.round(actualCost*rate).toLocaleString('ko-KR')+'원');
      put('receiptRate',`실시간 환율 · $1 = ${rate.toLocaleString('ko-KR',{maximumFractionDigits:2})}원`);
      put('receiptPricingNote',`OpenRouter 실제 청구 비용(캐시 반영) · ${model||"모델"}`);
      return;
    }
    if(!model)throw new Error('캐릭터에 연결된 모델이 없습니다.');
    const conn=__v49GetConnection();
    if(!conn||!String(conn.provider||'').toLowerCase().includes('openrouter'))throw new Error('현재 비용 자동 계산은 OpenRouter 연결만 지원합니다.');
    const prices=await __v49GetPricing();
    if(!document.getElementById('modal')?.classList.contains('ujoo-receipt-modal'))return;
    const p=prices.get(model);
    if(!p||p.prompt==null||p.completion==null)throw new Error('OpenRouter에서 이 모델의 가격 정보를 찾지 못했어요.');
    const promptRate=Number(p.prompt),completionRate=Number(p.completion);
    const inputUsd=input*promptRate,outputUsd=output*completionRate,total=inputUsd+outputUsd;
    put('receiptInputUsd','$'+inputUsd.toFixed(8));
    put('receiptOutputUsd','$'+outputUsd.toFixed(8));
    put('receiptTotalUsd','$'+total.toFixed(8));
    put('receiptWon',Math.round(total*rate).toLocaleString('ko-KR')+'원');
    put('receiptRate',`실시간 환율 · $1 = ${rate.toLocaleString('ko-KR',{maximumFractionDigits:2})}원`);
    put('receiptPricingNote',`OpenRouter 공개 모델 단가 기준(예상) · ${model} · ${new Date().toLocaleString('ko-KR')}`);
  }catch(e){
    put('receiptInputUsd','—');put('receiptOutputUsd','—');put('receiptTotalUsd','—');put('receiptWon','—');
    put('receiptRate',__v49LiveRate?`저장된 환율 $1 = ${Math.round(__v49LiveRate).toLocaleString('ko-KR')}원`:'환율 조회 실패');
    put('receiptPricingNote',e.message||'비용 계산에 실패했어요.');
  }
};
