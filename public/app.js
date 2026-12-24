const $=s=>document.querySelector(s), uid=()=>Math.random().toString(36).slice(2,10);
const seed={characters:[],presets:[],connections:[],lorebooks:[],personas:[],regex:[],extensions:[],oocPresets:[],appSettings:{}};
let db={...seed};
let dbReady=false;
let page='characters', selectedChar=null, activeChat=null, chatPage=1, settingTab='기본';
let _saveQueue=Promise.resolve();
function save(){
  if(!dbReady){
    console.error('UjooChat save blocked: server DB has not loaded successfully.');
    toast('서버 데이터 확인 전에는 저장할 수 없어요. 새로고침 후 다시 확인해 주세요.');
    return Promise.resolve(false);
  }
  if(location.protocol==='file:'||location.protocol==='content:'){
    toast('서버 주소로 접속해야 데이터를 저장할 수 있어요.');
    return Promise.resolve(false);
  }
  _saveQueue=_saveQueue.then(async()=>{
    const response=await fetch('/api/db',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(db)});
    if(!response.ok)throw new Error('HTTP '+response.status);
    return true;
  }).catch(error=>{
    console.error('UjooChat server save failed',error);
    toast('서버 저장 실패 · 연결 상태를 확인해 주세요.');
    return false;
  });
  return _saveQueue;
}
function toast(t){let e=$('#toast');e.textContent=t;e.classList.add('show');setTimeout(()=>e.classList.remove('show'),1800)}
$('#nav').addEventListener('click',e=>{let b=e.target.closest('button[data-page]');if(b)nav(b.dataset.page)});

function renderTransfer(){
 const m=$('#main');
 m.innerHTML=`<div class="heading"><div><div class="eyebrow">DATA PORTABILITY</div><h1>가져오기</h1><div class="sub">백업 파일을 가져오거나 우주챗 데이터를 내보내세요.</div></div></div>
 <div class="panel">
  <h3>가져오기</h3><p class="muted">JSON 또는 ZIP 백업을 선택하세요. 지원되는 백업은 캐릭터, 대화, 메시지, 프리셋, 페르소나, 로어북, 정규식 데이터를 변환합니다.</p>
  <input id="backupFile" type="file" accept=".zip,.lvbak,.json,application/json,application/zip">
  <div class="row" style="margin-top:12px"><label class="checkrow"><input type="checkbox" id="mergeImport" checked> 기존 데이터와 합치기 (ID가 겹치면 새 ID 부여)</label></div>
  <button class="primary" style="margin-top:12px" onclick="importBackup()">파일 가져오기</button>
 </div>
 <div class="panel" style="margin-top:14px"><h3>내보내기</h3><p class="muted">현재 우주챗의 캐릭터, 대화, 프리셋, 페르소나, 로어북, 정규식과 설정을 백업합니다.</p>
 <button class="primary" onclick="exportBackup()">전체 백업 다운로드</button></div>
 <div class="panel" style="margin-top:14px"><h3>서버 저장 상태</h3><p class="muted" id="serverStatus">서버 연결 상태 확인 중…</p></div>`;
 fetch('/api/health').then(r=>r.json()).then(x=>{const e=$('#serverStatus');if(e)e.textContent=`서버 저장소 연결됨 · ${x.storage}`}).catch(()=>{const e=$('#serverStatus');if(e)e.textContent='서버 저장소에 연결되지 않았습니다. Termux 서버에서 접속해 주세요.'});
}
async function importBackup(){
 const f=$('#backupFile')?.files?.[0];if(!f){toast('백업 파일을 먼저 선택하세요.');return}
 try{
  if(location.protocol==='file:'){
   if(!/\\.json$/i.test(f.name))throw Error('HTML 미리보기에서는 JSON 백업만 가져올 수 있어요. ZIP/LVBAK 가져오기는 Termux 서버에서 이용해 주세요.');
   const parsed=JSON.parse(await f.text());
   const incoming=parsed.db||parsed;
   const keys=['characters','presets','connections','lorebooks','personas','regex','extensions','oocPresets'];
   if(!$('#mergeImport')?.checked){keys.forEach(k=>{if(Array.isArray(incoming[k]))db[k]=incoming[k]})}
   else keys.forEach(k=>{if(Array.isArray(incoming[k]))db[k]=[...(db[k]||[]),...incoming[k].filter(x=>!(db[k]||[]).some(y=>y.id===x.id))]});
   ensureAppSettings();save();closeModal();render();toast('JSON 백업 가져오기 완료');return;
  }
  const fd=new FormData();fd.append('file',f);fd.append('merge',$('#mergeImport')?.checked?'1':'0');
  const r=await fetch('/api/import',{method:'POST',body:fd});const d=await r.json();if(!r.ok)throw Error(d.error||'가져오기에 실패했습니다.');
  Object.keys(db).forEach(k=>{if(Array.isArray(d.db[k]))db[k]=d.db[k]});
  ensureAppSettings();save();closeModal();render();toast(`가져오기 완료 · 캐릭터 ${d.counts.characters||0}개, 대화 ${d.counts.chats||0}개`);
 }catch(e){alert('가져오기 실패: '+e.message)}
}
async function exportBackup(){
 try{
  if(location.protocol==='file:'){
   const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'});
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='ujoochat-backup.json';a.click();URL.revokeObjectURL(a.href);return;
  }
  await fetch('/api/db',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(db)});
  const a=document.createElement('a');a.href='/api/export';a.download='ujoochat-backup.zip';document.body.appendChild(a);a.click();a.remove();
 }catch(e){alert('백업 실패: '+e.message)}
}

function renderCharacters(){let m=$('#main');m.innerHTML=`<div class="heading"><div><div class="eyebrow">YOUR STORY BEGINS</div><h1>캐릭터</h1><div class="sub">대화 캐릭터 목록 및 관리</div></div><button class="primary" onclick="editCharacter()">＋ 캐릭터 추가</button></div><input class="search" placeholder="캐릭터 검색..." oninput="filterChars(this.value)"><div class="grid" id="chargrid"></div><p class="sub">캐릭터를 눌러 대화 목록을 열고, 길게 누르면 편집할 수 있어요.</p>`;drawChars(db.characters)}
function filterChars(q){drawChars(db.characters.filter(c=>(c.name+c.desc).toLowerCase().includes(q.toLowerCase())))}
let holdTimer=null;function holdStart(e,id){holdTimer=setTimeout(()=>{editCharacter(id);holdTimer=null},600)}function holdEnd(){if(holdTimer)clearTimeout(holdTimer);holdTimer=null}
function openCharacter(id){selectedChar=id;chatPage=1;render()}
function renderChats(m){let c=db.characters.find(x=>x.id===selectedChar);let chats=[...c.chats].sort((a,b)=>b.updated-a.updated),pages=Math.max(1,Math.ceil(chats.length/10)),slice=chats.slice((chatPage-1)*10,chatPage*10);m.innerHTML=`<button class="back" onclick="selectedChar=null;render()">‹ 캐릭터 목록</button><div class="heading"><div><div class="eyebrow">CHARACTER ARCHIVE</div><h1>${esc(c.name)}</h1><div class="sub">대화 기록 · 최신 대화가 위에 표시됩니다.</div></div><button class="primary" onclick="newChat()">＋ 새 채팅</button></div><div class="panel"><div class="row"><div><b>${chats.length}개의 대화</b><div class="muted">캐릭터별 대화 기록</div></div></div></div><div class="panel">${slice.length?slice.map(ch=>`<div class="listitem" onclick="openChat('${ch.id}')"><div class="avatar">${c.emoji||'✦'}</div><div style="flex:1;min-width:0"><div class="itemtitle">${esc(ch.title)}</div><div class="muted">${esc(ch.preview||'대화 시작 전')} · ${new Date(ch.updated).toLocaleString('ko-KR')}</div></div><button class="secondary" onclick="event.stopPropagation();renameChat('${ch.id}')">···</button></div>`).join(''):'<div class="empty">아직 대화가 없습니다.<br>새 채팅을 시작해 보세요.</div>'}</div><div class="pages"><button ${chatPage===1?'disabled':''} onclick="chatPage--;render()">이전</button><span>${chatPage} / ${pages}</span><button ${chatPage===pages?'disabled':''} onclick="chatPage++;render()">다음</button></div>`}
function newChat(){let c=db.characters.find(x=>x.id===selectedChar),ch={id:uid(),title:'새 대화',preview:'',updated:Date.now(),messages:[{role:'ai',text:c.greeting||'안녕하세요.'}]};c.chats.unshift(ch);save();activeChat=ch.id;render()}
function renameChat(id){let c=db.characters.find(x=>x.id===selectedChar),ch=c.chats.find(x=>x.id===id),v=prompt('대화 제목',ch.title);if(v){ch.title=v;save();render()}}
function characterSettingFields(c){if(settingTab==='기본')return `<div class="field"><label>캐릭터 이름</label><input id="sname" value="${attr(c.name)}"></div><div class="field"><label>캐릭터 설명</label><textarea id="sdesc">${esc(c.desc)}</textarea></div>`;if(settingTab==='페르소나')return `<div class="field"><label>적용할 페르소나</label><select id="spersona">${db.personas.map(p=>`<option>${esc(p.name)}</option>`).join('')}</select></div>`;if(settingTab==='유저노트')return `<div class="field"><label>캐릭터 전용 유저노트</label><textarea id="snote">${esc(c.note||'')}</textarea></div>`;if(settingTab==='요약')return `<div class="field"><label>현재까지의 대화 요약</label><textarea id="ssummary">${esc(c.summary||'')}</textarea></div>`;return `<div class="field"><label>캐릭터 전용 프리셋</label><select id="spreset">${db.presets.map(p=>`<option value="${p.id}" ${c.preset===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div>`}
function saveCharacterSettings(id){let c=db.characters.find(x=>x.id===id);if(settingTab==='기본'){c.name=$('#sname').value;c.desc=$('#sdesc').value}else if(settingTab==='유저노트')c.note=$('#snote').value;else if(settingTab==='요약')c.summary=$('#ssummary').value;else if(settingTab==='프리셋')c.preset=$('#spreset').value;save();closeModal();render();toast('캐릭터 설정 저장 완료')}
function saveChar(id){let c=id?db.characters.find(x=>x.id===id):{id:uid(),chats:[],note:'',summary:''};c.name=$('#cname').value.trim()||'이름 없는 캐릭터';c.emoji=$('#cemoji').value||'✦';c.desc=$('#cdesc').value;c.greeting=$('#cgreet').value;c.persona=$('#cpersona').value;c.preset=$('#cpreset').value;if(!id)db.characters.push(c);save();closeModal();render();toast('캐릭터 저장 완료')}
function deleteChar(id){if(confirm('캐릭터와 대화 기록을 삭제할까요?')){db.characters=db.characters.filter(c=>c.id!==id);save();closeModal();render()}}
function itemDesc(k,x){if(k==='presets')return `${x.model} · Temp ${x.temperature} · Max ${x.max}`;if(k==='connections')return `${x.provider} · ${x.model}`;return x.description||x.content||x.pattern||'설정 항목'}
function editItem(key,id){let x=db[key].find(v=>v.id===id)||{name:'',description:'',content:'',model:'Gemini 3.7 Flash',provider:'Google AI Studio',temperature:.8,top_p:.95,top_k:40,max:4096,frequency:0,presence:0,system:'',pattern:'',replacement:''};let title={presets:'프리셋',connections:'모델 연결',lorebooks:'로어북',personas:'페르소나',regex:'정규식',extensions:'확장'}[key];let fields='';
if(key==='presets')fields=`<div class="field"><label>프리셋 이름</label><input id="iname" value="${attr(x.name)}"></div><div class="field"><label>모델</label><input id="imodel" value="${attr(x.model)}"></div><div class="two">${numField('temperature','Temperature',x.temperature)}${numField('top_p','Top P',x.top_p)}${numField('top_k','Top K',x.top_k)}${numField('max','최대 출력 토큰',x.max)}${numField('frequency','Frequency penalty',x.frequency)}${numField('presence','Presence penalty',x.presence)}</div><div class="field"><label>시스템 지침</label><textarea id="isystem">${esc(x.system)}</textarea></div>`;
else if(key==='connections')fields=`<div class="field"><label>연결 이름</label><input id="iname" value="${attr(x.name)}"></div><div class="field"><label>공급자</label><select id="iprovider"><option>Google AI Studio</option><option>OpenRouter</option><option>OpenAI</option><option>Anthropic</option><option>직접 연결 / 호환 API</option></select></div><div class="field"><label>모델 ID</label><input id="imodel" value="${attr(x.model)}"></div><div class="field"><label>API Key</label><input id="ikey" type="password" value="${attr(x.key||'')}" placeholder="API 키 입력"></div><div class="field"><label>API Base URL (선택)</label><input id="ibase" value="${attr(x.base||'')}"></div><p class="muted">현재 화면은 설정 저장용 프로토타입입니다. 실제 API 호출은 서버 프록시 또는 안전한 키 관리 연동이 필요합니다.</p>`;
else if(key==='lorebooks')fields=`<div class="field"><label>로어북 이름</label><input id="iname" value="${attr(x.name)}"></div><div class="field"><label>활성 키워드 (쉼표로 구분)</label><input id="ikeywords" value="${attr(x.keywords||'')}"></div><div class="field"><label>내용</label><textarea id=icontent>${esc(x.content)}</textarea></div>`;
else if(key==='personas')fields=`<div class="field"><label>페르소나 이름</label><input id="iname" value="${attr(x.name)}"></div><div class="field"><label>설명</label><input id="idescription" value="${attr(x.description)}"></div><div class="field"><label>페르소나 본문</label><textarea id=icontent>${esc(x.content)}</textarea></div>`;
else if(key==='regex')fields=`<div class="field"><label>규칙 이름</label><input id="iname" value="${attr(x.name)}"></div><div class="field"><label>정규식 패턴</label><input id="ipattern" value="${attr(x.pattern)}"></div><div class="field"><label>치환 문자열</label><input id="ireplacement" value="${attr(x.replacement)}"></div><div class="field"><label>설명</label><input id="idescription" value="${attr(x.description)}"></div>`;
else fields=`<div class="field"><label>확장 이름</label><input id="iname" value="${attr(x.name)}"></div><div class="field"><label>설명</label><textarea id="idescription">${esc(x.description)}</textarea></div><div class="field"><label>활성화</label><select id="ienabled"><option value="true">사용</option><option value="false">사용 안 함</option></select></div>`;
openModal(`<h2>${id?'편집':'새 항목'} · ${title}</h2>${fields}<div class="modalfoot"><button class="secondary" onclick="closeModal()">취소</button><button class="primary" onclick="saveItem('${key}','${id||''}')">저장</button></div>${id?`<button class="secondary" style="width:100%;margin-top:10px;color:#ff9b9b" onclick="removeItem('${key}','${id}')">삭제</button>`:''}`)}
function numField(id,label,v){return `<div class="field"><label>${label}</label><input id="i${id}" type="number" step="any" value="${v}"></div>`}
function saveItem(k,id){let x=id?db[k].find(v=>v.id===id):{id:uid()};let val=id=>$('#i'+id)?.value;
x.name=val('name')||'이름 없음';if(k==='presets'){['model','system'].forEach(a=>x[a]=val(a));['temperature','top_p','top_k','max','frequency','presence'].forEach(a=>x[a]=Number(val(a)))}if(k==='connections'){x.provider=val('provider');x.model=val('model');x.key=val('key');x.base=val('base')}if(k==='lorebooks'){x.keywords=val('keywords');x.content=val('content')}if(k==='personas'){x.description=val('description');x.content=val('content')}if(k==='regex'){x.pattern=val('pattern');x.replacement=val('replacement');x.description=val('description')}if(k==='extensions'){x.description=val('description');x.enabled=val('enabled')==='true'}if(!id)db[k].push(x);save();closeModal();render();toast('저장 완료')}
function removeItem(k,id){if(confirm('삭제할까요?')){db[k]=db[k].filter(x=>x.id!==id);save();closeModal();render()}}
function openModal(content){$('#modal').innerHTML=content;$('#modalbg').classList.add('show')}function closeModal(){$('#modalbg').classList.remove('show')}
function esc(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}function attr(s=''){return esc(s)}function formatText(s=''){return esc(s).replace(/\*\*(.*?)\*\*/gs,'<b>$1</b>').replace(/\*(.*?)\*/gs,'<em>$1</em>').replace(/"(.*?)"/gs,'<span class="quote">"$1"</span>').replace(/\n/g,'<br>')}

// --- UJOO CHAT v3 UI extensions ---
let charEditTab='캐릭터 프롬프트', summaryTab='자동 요약';
function imageMarkup(c){return c.image?`<img src="${c.image}" alt="">`:(c.emoji||'✦')}
function drawChars(list){let g=$('#chargrid');if(!g)return;g.innerHTML=list.length?list.map(c=>`<article class="char" onclick="openCharacter('${c.id}')" oncontextmenu="event.preventDefault();editCharacter('${c.id}')" ontouchstart="holdStart(event,'${c.id}')" ontouchend="holdEnd()" ontouchmove="holdEnd()"><button class="more" onclick="event.stopPropagation();editCharacter('${c.id}')">···</button><div class="char-art ${c.image?'hasimg':''}">${imageMarkup(c)}</div><div class="char-body"><div class="char-name">${esc(c.name)}</div><div class="char-desc">${esc(c.desc||'설명이 없습니다.')}</div><span class="tag">${c.chats.length}개 대화</span></div></article>`).join(''):'<div class="empty">아직 캐릭터가 없어요.<br>새 캐릭터를 만들어 보세요.</div>'}
function editCharacter(id){
 let c=db.characters.find(x=>x.id===id)||{id:'',name:'',emoji:'✦',desc:'',greeting:'',persona:'',note:'',summary:'',preset:db.presets[0]?.id,chats:[],gallery:[],lorebookIds:[],regexIds:[]};
 charEditTab='캐릭터 프롬프트';
 showCharacterEditor(c,id);
}
function showCharacterEditor(c,id){
 const tabs=['기본 정보','프롬프트','도입부','갤러리','로어북','정규식'];
 let body='';
 if(charEditTab==='기본 정보')body=`
 <div class="field"><label>캐릭터 이름</label><input id="cname" value="${attr(c.name)}"></div>
 <div class="field"><label>대표 이미지</label><input id="cimagefile" type="file" accept="image/*" onchange="loadCharImage(this)">
 <div id="imagepreview" style="margin-top:10px">${c.image?`<img src="${c.image}" style="width:100px;height:120px;object-fit:cover;border-radius:12px">`:''}</div>
 <input id="cimage" type="hidden" value="${attr(c.image||'')}"></div>
 <div class="field"><label>캐릭터 설명</label><textarea id="cdesc">${esc(c.desc||'')}</textarea></div>`;
 if(charEditTab==='프롬프트')body=`
 <div class="field"><label>기본 프리셋</label><select id="cpreset">${db.presets.map(p=>`<option value="${p.id}" ${c.preset===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div>
 <div class="field"><label>캐릭터 프롬프트</label><textarea id="cpersona" style="min-height:220px">${esc(c.persona||'')}</textarea></div>
 <div class="field"><label>시스템 프롬프트</label><textarea id="csystem" style="min-height:220px">${esc(c.systemPrompt||'')}</textarea></div>`;
 if(charEditTab==='도입부')body=`<div class="field"><label>첫 메시지 / 도입부</label><textarea id="cgreet" style="min-height:220px">${esc(c.greeting||'')}</textarea></div>`;
 if(charEditTab==='갤러리')body=`<div class="field"><label>갤러리 이미지 추가</label><input type="file" accept="image/*" multiple onchange="loadGallery(this,'${id||'new'}')"></div><div class="grid" id="gallerygrid">${(c.gallery||[]).map((im,i)=>`<div><img src="${im}" style="width:100%;height:130px;object-fit:cover;border-radius:12px"><button class="secondary" onclick="removeGallery('${id}',${i})">삭제</button></div>`).join('')}</div>`;
 if(charEditTab==='로어북')body=`<p class="muted">이 캐릭터의 대화에 사용할 로어북을 선택하세요. <b>전역</b> 로어북은 체크하지 않아도 자동으로 적용됩니다.</p><div class="checkgrid">${db.lorebooks.map(x=>{const isGlobal=x.global===true||x.scope==='global'||x.scope==='전역';return isGlobal?`<label class="checkrow" style="opacity:.85"><input type="checkbox" checked disabled>${esc(x.name)} <span class="muted" style="font-size:11px">(전역 · 자동)</span></label>`:`<label class="checkrow"><input type="checkbox" class="clore" value="${x.id}" ${(c.lorebookIds||[]).map(String).includes(String(x.id))?'checked':''}>${esc(x.name)}</label>`}).join('')||'등록된 로어북이 없습니다.'}</div>`;
 if(charEditTab==='정규식')body=`<p class="muted">이 캐릭터에 적용할 정규식 규칙을 선택하세요. <b>전역</b> 규칙은 체크하지 않아도 자동으로 적용됩니다.</p><div class="checkgrid">${db.regex.map(x=>{const isGlobal=!x.scope||x.scope==='global'||x.scope==='전역';return isGlobal?`<label class="checkrow" style="opacity:.85"><input type="checkbox" checked disabled>${esc(x.name)} <span class="muted" style="font-size:11px">(전역 · 자동)</span></label>`:`<label class="checkrow"><input type="checkbox" class="cregex" value="${x.id}" ${(c.regexIds||[]).map(String).includes(String(x.id))?'checked':''}>${esc(x.name)}</label>`}).join('')||'등록된 정규식이 없습니다.'}</div>`;
 openModal(`<h2>${id?'캐릭터 편집':'캐릭터 제작'}</h2><div class="settingtabs" id="charEditorTabs">${tabs.map(t=>`<button class="${charEditTab===t?'active':''}" onclick="changeCharEditTab('${t}','${id||''}')">${t}</button>`).join('')}</div>${body}
 <div class="modalfoot"><button class="secondary" onclick="closeModal()">취소</button><button class="primary" onclick="saveCharV2('${id||''}')">저장</button></div>
 ${id?`<button class="secondary" style="width:100%;margin-top:9px;color:#ff9b9b" onclick="deleteChar('${id}')">캐릭터 삭제</button>`:''}`);
 window._editChar=c;
}
function loadCharImage(inp){let f=inp.files[0];if(!f)return;let r=new FileReader();r.onload=()=>{$('#cimage').value=r.result;$('#imagepreview').innerHTML=`<img src="${r.result}" style="width:100px;height:120px;object-fit:cover;border-radius:12px">`};r.readAsDataURL(f)}
function loadGallery(inp,id){let c=window._editChar||db.characters.find(x=>x.id===id);c.gallery=c.gallery||[];[...inp.files].forEach(f=>{let r=new FileReader();r.onload=()=>{c.gallery.push(r.result);showCharacterEditor(c,id==='new'?'':id)};r.readAsDataURL(f)})}
function removeGallery(id,i){let c=window._editChar||db.characters.find(x=>x.id===id);c.gallery.splice(i,1);showCharacterEditor(c,id)}
function saveCharV2(id){const draft=window._editChar;let c=(id&&db.characters.find(x=>x.id===id))||draft;if(!id){c.id=uid();c.chats=c.chats||[];db.characters.push(c)}else if(draft&&draft!==c&&draft.id===id){['name','image','desc','persona','systemPrompt','greeting','preset','lorebookIds','regexIds','gallery'].forEach(k=>{if(k in draft)c[k]=draft[k]})}c.name=$('#cname')?.value||c.name;c.image=$('#cimage')?.value??c.image??'';c.desc=$('#cdesc')?.value??c.desc;c.persona=$('#cpersona')?.value??c.persona;c.preset=$('#cpreset')?.value??c.preset;c.systemPrompt=$('#csystem')?.value??c.systemPrompt;c.greeting=$('#cgreet')?.value??c.greeting;c.lorebookIds=[...document.querySelectorAll('.clore:checked')].map(x=>x.value);c.regexIds=[...document.querySelectorAll('.cregex:checked')].map(x=>x.value);save();closeModal();render();toast('캐릭터 저장 완료')}
function characterSettings(id){let c=db.characters.find(x=>x.id===id);openModal(`<h2>${esc(c.name)} · 설정</h2><div class="chat-settings-grid"><button onclick="openCharSetting('${id}','persona')">♙ 페르소나</button><button onclick="openCharSetting('${id}','note')">✎ 유저노트</button><button onclick="openCharSetting('${id}','summary')">▤ 요약</button><button onclick="openCharSetting('${id}','preset')">✧ 프리셋 설정</button></div><div class="modalfoot"><button class="secondary" onclick="closeModal()">닫기</button></div>`)}
function openCharSetting(id,kind){let c=db.characters.find(x=>x.id===id);if(kind==='summary'){summarySettings(id);return}let html=kind==='persona'?`<h2>페르소나</h2><div class="field"><label>페르소나 선택</label><select id="cspersona">${db.personas.map(p=>`<option value="${p.id}" ${c.personaId===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div>`:kind==='note'?`<h2>유저노트</h2><div class="field"><label>캐릭터 전용 유저노트</label><textarea id="csnote" style="min-height:180px">${esc(c.note||'')}</textarea></div>`:`<h2>프리셋 설정</h2><div class="field"><label>연결할 프리셋</label><select id="cspreset">${db.presets.map(p=>`<option value="${p.id}" ${c.preset===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div>`;
 openModal(`${html}<div class="modalfoot"><button class="secondary" onclick="characterSettings('${id}')">뒤로</button><button class="primary" onclick="saveCharSetting('${id}','${kind}')">저장</button></div>`)}
function saveCharSetting(id,k){let c=db.characters.find(x=>x.id===id);if(k==='persona')c.personaId=$('#cspersona').value;if(k==='note')c.note=$('#csnote').value;if(k==='preset')c.preset=$('#cspreset').value;save();characterSettings(id);toast('설정 저장 완료')}
function summarySettings(id){let c=db.characters.find(x=>x.id===id);c.summaryConfig=c.summaryConfig||{mode:'off',body:c.summary||'',interval:10,context:30,keep:12,model:'',system:'Summarize the conversation faithfully. Preserve important facts, relationships, events, and unresolved plot threads.',user:'Summarize the conversation below:\n{{conversation}}'};let q=c.summaryConfig;
 openModal(`<h2>요약 설정</h2><div class="settingtabs">${[['off','요약 비활성화'],['auto','자동 요약'],['manual','수동 요약']].map(([v,t])=>`<button class="${q.mode===v?'active':''}" onclick="setSummaryMode('${id}','${v}')">${t}</button>`).join('')}</div><div class="field"><label>요약 본문</label><textarea id="sumBody" style="min-height:130px">${esc(q.body)}</textarea></div><div class="two"><div class="field"><label>간격 (대화 턴)</label><input id="sumInterval" type="number" min="1" value="${q.interval}"></div><div class="field"><label>컨텍스트 (포함 메시지 수)</label><input id="sumContext" type="number" min="1" value="${q.context}"></div><div class="field"><label>컨텍스트 메시지 제한 (최근 N개 유지)</label><input id="sumKeep" type="number" min="0" value="${q.keep}"></div><div class="field"><label>요약 API 모델</label><select id="sumModel">${db.connections.map(m=>`<option value="${m.id}" ${q.model===m.id?'selected':''}>${esc(m.name)} · ${esc(m.model)}</option>`).join('')}</select></div></div><div class="sectiontitle">프롬프트 템플릿</div><div class="field"><label>시스템 프롬프트</label><textarea id="sumSystem">${esc(q.system)}</textarea></div><div class="field"><label>사용자 프롬프트</label><textarea id="sumUser">${esc(q.user)}</textarea></div><p class="muted">자동 요약은 지정한 턴 간격에 도달했을 때 실행되도록 설계됩니다. 지금은 요약 설정과 본문 저장 UI이며 실제 모델 요약 호출은 API 실행부 연결이 필요합니다.</p><div class="modalfoot"><button class="secondary" onclick="characterSettings('${id}')">뒤로</button><button class="secondary" onclick="saveSummary('${id}',true)">▶ 요약 실행</button><button class="primary" onclick="saveSummary('${id}',false)">저장</button></div>`)}
function setSummaryMode(id,mode){let c=db.characters.find(x=>x.id===id);c.summaryConfig=c.summaryConfig||{};c.summaryConfig.mode=mode;summarySettings(id)}
function saveSummary(id,run){let c=db.characters.find(x=>x.id===id),q=c.summaryConfig;q.body=$('#sumBody').value;q.interval=Number($('#sumInterval').value);q.context=Number($('#sumContext').value);q.keep=Number($('#sumKeep').value);q.model=$('#sumModel').value;q.system=$('#sumSystem').value;q.user=$('#sumUser').value;c.summary=q.body;save();if(run){toast('요약 설정을 저장했어요. 실제 AI 요약 호출은 API 연동 단계에서 활성화됩니다.')}else{characterSettings(id);toast('요약 설정 저장 완료')}}
function chooseChatModel(id){let c=db.characters.find(x=>x.id===selectedChar);c.connectionId=id;save();let x=db.connections.find(v=>v.id===id);toast('채팅 모델: '+(x?.name||''));$('#modelpop').style.display='none'}

/* legacy preset editor removed (moved to public/js/collections.js) */
/* connection/collection editors moved to public/js/collections.js */

let chatMenuOpen=false;
/* app settings & display functions moved to public/js/settings.js */
// Chat header: collapsed original brand/category area expands in-place above the hamburger.
let chatHeaderExpanded=false;
function renderChat(m){
 document.body.classList.add('chat-mode');m.classList.add('chat-screen');
 let c=db.characters.find(x=>x.id===selectedChar),ch=c.chats.find(x=>x.id===activeChat);
 m.innerHTML=`
 <div class="chat-fold ${chatHeaderExpanded?'open':''}" id="chatFold">
   <div class="chat-fold-inner">
     <div class="chat-fold-brand">
       <div class="logo" role="button" tabindex="0" onclick="goHome()"><span class="brand-space">우주</span><span class="brand-chat">챗</span></div>
       <button class="iconbtn" aria-label="설정" onclick="openAppSettings()">⚙</button>
     </div>
     <nav class="nav" id="chatNav">
       <button data-page="characters" onclick="nav('characters')">캐릭터</button>
       <button data-page="presets" onclick="nav('presets')">프리셋</button>
       <button data-page="connections" onclick="nav('connections')">연결</button>
       <button data-page="lorebooks" onclick="nav('lorebooks')">로어북</button>
       <button data-page="personas" onclick="nav('personas')">페르소나</button>
       <button data-page="regex" onclick="nav('regex')">정규식</button>
       <button data-page="extensions" onclick="nav('extensions')">확장</button>
     </nav>
   </div>
 </div>
 <div class="chat-menu-trigger"><button aria-label="상단 메뉴 펼치기" onclick="toggleChatHeader()">☰</button></div>
 <div class="messages" id="messages">${ch.messages.map(msg=>`<div class="bubble ${msg.role}">${msg.role==='user'?'':`<span class="speaker">${esc(c.name)}</span><br>`}${formatText(msg.text)}</div>`).join('')}</div>
 <div class="chatdock"><div class="dockinner">
   <div class="tools">
     <div class="chat-tools-left">
       <button class="tool" onclick="insertPair('**')">＊</button>
       <button class="tool" onclick="insertPair('quote')">“ ”</button>
       <button class="tool ooc-tool" aria-label="OOC 프리셋" title="OOC 프리셋" onclick="openOocPresets()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/><path d="M9 9c-.7 1-.7 4 0 5M15 9c.7 1 .7 4 0 5"/></svg></button>
       <button class="tool model-link" aria-label="모델 연결" onclick="toggleModelPop()"><svg viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.07 0l3-3A5 5 0 0 0 13 2.93l-1.72 1.72"/><path d="M14 11a5 5 0 0 0-7.07 0l-3 3A5 5 0 0 0 11 21.07l1.72-1.72"/><path d="m8.5 15.5 7-7"/></svg></button>
       <button class="tool" aria-label="캐릭터 설정" onclick="characterSettings('${c.id}')">⚙</button>
     </div>
     <span style="flex:1"></span>
     <div id="modelpop" class="model-pop" style="display:none">${db.connections.map(x=>`<button onclick="chooseChatModel('${x.id}')">${esc(x.name)}<div class="muted">${esc(x.model)}</div></button>`).join('')||'<span class="muted">연결된 모델이 없습니다.</span>'}</div>
   </div>
   <div class="composer"><textarea id="composer" placeholder="메시지 입력..." rows="1"></textarea><button class="send" onclick="sendMessage()">➤</button></div>
 </div></div>`;
 window.applyDisplaySettings?.();
}
function toggleChatHeader(){
 chatHeaderExpanded=!chatHeaderExpanded;
 let fold=$('#chatFold');if(fold)fold.classList.toggle('open',chatHeaderExpanded);
}
function render(){
 if(!activeChat){document.body.classList.remove('chat-mode');$('#main').classList.remove('chat-screen');chatHeaderExpanded=false}
 let m=$('#main');if(activeChat){renderChat(m);return}if(selectedChar){renderChats(m);return}
 const views={characters:renderCharacters,presets:()=>renderCollection('presets','프리셋','프롬프트·응답 파라미터 프리셋'),connections:()=>renderCollection('connections','모델 연결','API 공급자·모델·추론 설정 연결'),lorebooks:()=>renderCollection('lorebooks','로어북','세계관·키워드 기반 참고 정보'),personas:()=>renderCollection('personas','페르소나','대화에서 사용할 사용자 프로필'),regex:()=>renderCollection('regex','정규식','메시지 출력 후처리 규칙'),extensions:()=>renderCollection('extensions','확장','추가 기능 관리')};
 (views[page]||renderCharacters)();
}
function toggleModelPop(){let x=$('#modelpop');if(x)x.style.display=x.style.display==='none'?'block':'none'}
function insertPair(pair){
 let t=$('#composer');if(!t)return;t.focus();
 let a=pair==='**'?'*':'"',b=a,s=t.selectionStart,e=t.selectionEnd,v=t.value;
 t.value=v.slice(0,s)+a+b+v.slice(e);t.focus();t.setSelectionRange(s+a.length,s+a.length);
}
function openChat(id){activeChat=id;chatHeaderExpanded=false;render()}
function sendMessage(){
 let t=$('#composer'),v=t.value.trim();if(!v)return;
 let c=db.characters.find(x=>x.id===selectedChar),ch=c.chats.find(x=>x.id===activeChat);
 ch.messages.push({role:'user',text:v});ch.preview=v.slice(0,65);ch.updated=Date.now();
 if(ch.title==='새 대화')ch.title=v.slice(0,24);
 t.value='';save();render();
}
// Enter in all multiline fields remains a newline; Enter in single-line fields never jumps/submits.
document.addEventListener('keydown',function(e){
 if(e.key!=='Enter')return;
 let el=e.target;
 if(el&&el.tagName==='TEXTAREA'){e.stopPropagation();return}
 if(el&&el.matches('input[type="text"],input:not([type]),input[type="search"],input[type="password"],input[type="number"]')){
   e.preventDefault();e.stopImmediatePropagation();
 }
},true);
window.applyDisplaySettings?.();

// --- v8 navigation and editor refinements ---
let _lastChatLocation=null;
const _baseEditItem=editItem;
const _baseSaveItem=saveItem;

function changeCharEditTab(tab,id){
 const c=window._editChar;
 if(c){
  const val=(sel)=>$(sel)?.value;
  if($('#cname'))c.name=val('#cname');
  if($('#cimage'))c.image=val('#cimage');
  if($('#cdesc'))c.desc=val('#cdesc');
  if($('#cpreset'))c.preset=val('#cpreset');
  if($('#cpersona'))c.persona=val('#cpersona');
  if($('#csystem'))c.systemPrompt=val('#csystem');
  if($('#cgreet'))c.greeting=val('#cgreet');
  if(document.querySelector('.clore'))c.lorebookIds=[...document.querySelectorAll('.clore:checked')].map(x=>x.value);
  if(document.querySelector('.cregex'))c.regexIds=[...document.querySelectorAll('.cregex:checked')].map(x=>x.value);
 }
 const tabs=$('#charEditorTabs'),left=tabs?tabs.scrollLeft:0;
 charEditTab=tab;
 showCharacterEditor(c,id);
 requestAnimationFrame(()=>{const next=$('#charEditorTabs');if(next)next.scrollLeft=left});
}
function syncChatReturnArrow(){
 const arrow=$('#chatReturnArrow');
 if(arrow)arrow.style.display=(_lastChatLocation && !activeChat && !selectedChar)?'inline-flex':'none';
}
function goHome(){
 page='characters';selectedChar=null;activeChat=null;chatHeaderExpanded=false;
 render();syncChatReturnArrow();/* no-scroll-top */
}
function nav(p){
 if(activeChat && selectedChar)_lastChatLocation={character:selectedChar,chat:activeChat};
 page=p;selectedChar=null;activeChat=null;
 document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===p));
 render();syncChatReturnArrow();/* no-scroll-top */
}
function returnToChat(){
 const target=_lastChatLocation;
 if(!target || !db.characters.some(c=>c.id===target.character && c.chats.some(ch=>ch.id===target.chat))){
   toast('돌아갈 채팅을 찾을 수 없습니다.');return;
 }
 selectedChar=target.character;activeChat=target.chat;chatHeaderExpanded=false;
 render();syncChatReturnArrow();
}
function openChat(id){
 activeChat=id;chatHeaderExpanded=false;
 _lastChatLocation={character:selectedChar,chat:id};
 render();syncChatReturnArrow();
}

// Preserve horizontal scroll of the character editor tab strip after its content rerenders.
const _baseShowCharacterEditor=showCharacterEditor;
showCharacterEditor=function(c,id){
 const previous=document.querySelector('#modal .settingtabs');
 const left=previous?previous.scrollLeft:0;
 _baseShowCharacterEditor(c,id);
 const tabs=document.querySelector('#modal .settingtabs');
 if(tabs){tabs.id='charEditorTabs';tabs.scrollLeft=left}
};

// Regex editor: pipeline, scope, flags, targets, and resizable multiline fields.
function editItem(key,id){
 if(key!=='regex'){_baseEditItem(key,id);return}
 const x=db.regex.find(v=>v.id===id)||{id:'',name:'',pattern:'',replacement:'',description:'',pipeline:'display',scope:'global',flags:'gi',targets:['user','ai','wi','cot','memory'],enabled:true};
 const flags=['g','i','m','s','u','y'],targetLabels={user:'사용자',ai:'AI',wi:'WI',cot:'CoT',memory:'기억'};
 const pipeline=x.pipeline||'display',scope=x.scope||'global',selectedTargets=x.targets||['user','ai','wi','cot','memory'];
 openModal(`<h2>${id?'정규식 편집':'새 정규식 규칙'}</h2>
 <div class="field"><label>규칙 이름</label><input id="iname" value="${attr(x.name)}" placeholder="규칙 이름"></div>
 <div class="field"><label>파이프라인</label><div class="regex-choice-row">${[['prompt','프롬프트'],['response','응답'],['display','화면 표시']].map(([v,t])=>`<button type="button" class="${pipeline===v?'active':''}" onclick="setRegexChoice('pipeline','${v}',this)">${t}</button>`).join('')}</div><input type="hidden" id="ipipeline" value="${pipeline}"></div>
 <div class="field"><label>범위</label><div class="regex-choice-row">${[['global','전역'],['character','캐릭터'],['chat','채팅']].map(([v,t])=>`<button type="button" class="${scope===v?'active':''}" onclick="setRegexChoice('scope','${v}',this)">${t}</button>`).join('')}</div><input type="hidden" id="iscope" value="${scope}"></div>
 <div class="field"><label>적용 대상</label><div class="regex-targets">${Object.entries(targetLabels).map(([v,t])=>`<label class="checkrow"><input type="checkbox" class="iregex-target" value="${v}" ${selectedTargets.includes(v)?'checked':''}>${t}</label>`).join('')}</div></div>
 <div class="field"><label>패턴</label><textarea id="ipattern" rows="4" placeholder="정규식 패턴">${esc(x.pattern||'')}</textarea><div class="regex-flags">${flags.map(f=>`<label><input type="checkbox" class="iregex-flag" value="${f}" ${(x.flags||'gi').includes(f)?'checked':''}> ${f}</label>`).join('')}</div></div>
 <div class="field"><label>교체할 내용</label><textarea id="ireplacement" rows="5" placeholder="치환 문자열 · $1, $2 등 캡처 그룹 사용 가능">${esc(x.replacement||'')}</textarea></div>
 <div class="field"><label>설명</label><textarea id="idescription" rows="3" placeholder="규칙 설명">${esc(x.description||'')}</textarea></div>
 <label class="checkrow"><input type="checkbox" id="ienabled" ${x.enabled!==false?'checked':''}> 규칙 활성화</label>
 <div class="muted regex-help">파이프라인은 적용 단계, 범위는 적용할 대화 영역을 뜻합니다. 패턴·치환 문자열·설명은 모서리를 드래그해 크기를 조절할 수 있습니다.</div>
 <div class="modalfoot"><button class="secondary" onclick="closeModal()">취소</button><button class="primary" onclick="saveItem('regex','${id||''}')">저장</button></div>
 ${id?`<button class="secondary" style="width:100%;margin-top:10px;color:#ff9b9b" onclick="removeItem('regex','${id}')">삭제</button>`:''}`);
}
function setRegexChoice(id,value,button){
 const hidden=$('#i'+id);if(hidden)hidden.value=value;
 button.parentElement.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b===button));
}
function saveItem(k,id){
 if(k!=='regex'){_baseSaveItem(k,id);return}
 let x=id?db.regex.find(v=>v.id===id):{id:uid()};if(!x)return;
 x.name=$('#iname').value.trim()||'이름 없음';x.pipeline=$('#ipipeline').value;x.scope=$('#iscope').value;
 x.targets=[...document.querySelectorAll('.iregex-target:checked')].map(e=>e.value);
 x.pattern=$('#ipattern').value;x.replacement=$('#ireplacement').value;x.description=$('#idescription').value;
 x.flags=[...document.querySelectorAll('.iregex-flag:checked')].map(e=>e.value).join('');x.enabled=$('#ienabled').checked;
 if(!id)db.regex.push(x);
 save();closeModal();render();toast('정규식 규칙 저장 완료');
}

const _renderBeforeArrowSync=render;
render=function(){_renderBeforeArrowSync();syncChatReturnArrow()};

(async()=>{
  if(location.protocol==='file:'||location.protocol==='content:'){
    render();toast('서버 주소로 접속해야 데이터가 저장돼요.');return;
  }
  try{
    const r=await fetch('/api/db',{cache:'no-store'});
    if(!r.ok)throw new Error('HTTP '+r.status);
    const remote=await r.json();
    db={...seed,...remote};
    for(const k of ['characters','presets','connections','lorebooks','personas','regex','extensions','oocPresets'])if(!Array.isArray(db[k]))db[k]=[];
    ensureAppSettings();
    dbReady=true;
    // Apply legacy prompt/default migrations to the verified server DB, not the empty seed.
    window.__ujooApplyV57StartupMigrations?.();
    render();
  }catch(e){
    dbReady=false;
    db={...seed};ensureAppSettings();render();
    console.error('UjooChat DB load failed; saving remains disabled.',e);
    toast('서버 데이터 확인 실패 · 저장을 차단했어요. 새로고침 후 확인해 주세요.');
  }
})();

/* --- v13 fixes: collection buttons, editor default, and Android back navigation --- */
function ensureCollectionArrays(){
  ['characters','presets','connections','lorebooks','personas','regex','extensions'].forEach(k=>{
    if(!Array.isArray(db[k])) db[k]=[];
  });
}
ensureCollectionArrays();

/* Keep collection pages and add/edit actions safe even when older server data
   does not yet contain one of the newer collections. */
const __ujooRender = render;
render = function(){
  ensureCollectionArrays();
  return __ujooRender();
};

const __ujooEditItem = editItem;
editItem = function(key,id){
  ensureCollectionArrays();
  if(!Array.isArray(db[key])) db[key]=[];
  return __ujooEditItem(key,id);
};

const __ujooSaveItem = saveItem;
saveItem = function(key,id){
  ensureCollectionArrays();
  if(!Array.isArray(db[key])) db[key]=[];
  return __ujooSaveItem(key,id);
};

/* Use the first editor tab on every character edit/create. */
const __ujooEditCharacter = editCharacter;
editCharacter = function(id){
  ensureCollectionArrays();
  const c = db.characters.find(x=>x.id===id) || {
    id:'',name:'',emoji:'✦',desc:'',greeting:'',persona:'',systemPrompt:'',
    note:'',summary:'',preset:db.presets[0]?.id,chats:[],gallery:[],
    lorebookIds:[],regexIds:[]
  };
  window._editChar = c;
  charEditTab = '기본 정보';
  showCharacterEditor(c,id);
};

/* Unified browser/Android back handler (user-gesture history stack, zero popstate pushState). */
(function(){
  if(window.__ujooBackHandlerInstalled) return;
  window.__ujooBackHandlerInstalled = true;
  let handlingPop = false;
  let ignoreNextPop = false;

  history.replaceState({ ujoo: "root" }, "", location.href);

  const pushHistory = (state) => {
    if (handlingPop) return;
    const cur = history.state;
    if (
      cur?.ujoo === state.ujoo &&
      cur?.page === state.page &&
      cur?.character === state.character &&
      cur?.chat === state.chat
    ) return;
    history.pushState(state, "", location.href);
  };

  const origNav = window.nav;
  if (typeof origNav === "function") {
    window.nav = function(p){
      const res = origNav.apply(this, arguments);
      pushHistory(p === "characters" ? { ujoo: "root" } : { ujoo: "page", page: p });
      return res;
    };
  }
  const origGoHome = window.goHome;
  if (typeof origGoHome === "function") {
    window.goHome = function(){
      const res = origGoHome.apply(this, arguments);
      pushHistory({ ujoo: "root" });
      return res;
    };
  }
  const origReturnToChat = window.returnToChat;
  if (typeof origReturnToChat === "function") {
    window.returnToChat = function(){
      const res = origReturnToChat.apply(this, arguments);
      if (selectedChar && activeChat) {
        pushHistory({ ujoo: "chat", character: selectedChar, chat: activeChat });
      }
      return res;
    };
  }
  const origOpenChar = window.openCharacter;
  if (typeof origOpenChar === "function") {
    window.openCharacter = function(id){
      const res = origOpenChar.apply(this, arguments);
      pushHistory({ ujoo: "char", character: selectedChar || id });
      return res;
    };
  }
  const origOpenChat = window.openChat;
  if (typeof origOpenChat === "function") {
    window.openChat = function(id){
      const res = origOpenChat.apply(this, arguments);
      pushHistory({ ujoo: "chat", character: selectedChar, chat: activeChat || id });
      return res;
    };
  }
  const origOpenModal = window.openModal;
  if (typeof origOpenModal === "function") {
    window.openModal = function(){
      const res = origOpenModal.apply(this, arguments);
      pushHistory({ ujoo: "modal" });
      return res;
    };
  }

  // Note: wrap window.closeModal lazily after all patches finish so we stay outermost
  const wrapCloseModal = () => {
    const cur = window.closeModal;
    if (typeof cur !== "function" || cur.__ujooPopSync) return;
    const wrapped = function(){
      const wasOpen = $("#modalbg")?.classList.contains("show");
      const res = cur.apply(this, arguments);
      if (wasOpen && !handlingPop && history.state?.ujoo === "modal") {
        ignoreNextPop = true;
        history.back();
      }
      return res;
    };
    wrapped.__ujooPopSync = true;
    window.closeModal = wrapped;
  };
  setTimeout(wrapCloseModal, 0);

  const syncNavActive = (p) => {
    document.querySelectorAll(".nav button").forEach((b) => b.classList.toggle("active", b.dataset.page === p));
  };

  window.addEventListener("popstate", function(e){
    if (ignoreNextPop) {
      ignoreNextPop = false;
      return;
    }
    handlingPop = true;
    try {
      const st = e.state || { ujoo: "root" };
      const target = st.ujoo || "root";
      if ($("#modalbg")?.classList.contains("show")) {
        window.closeModal?.();
        return;
      }
      if (target === "chat") {
        const charId = st.character || _lastChatLocation?.character;
        const chatId = st.chat || _lastChatLocation?.chat;
        const exists = (db.characters || []).some((c) => c.id === charId && (c.chats || []).some((ch) => ch.id === chatId));
        if (exists) {
          selectedChar = charId;
          activeChat = chatId;
          chatMenuOpen = false;
          if (typeof chatHeaderExpanded !== "undefined") chatHeaderExpanded = false;
          render();
          syncChatReturnArrow();
          return;
        }
      }
      if (target === "char") {
        const charId = st.character || selectedChar;
        const exists = (db.characters || []).some((c) => c.id === charId);
        if (exists) {
          selectedChar = charId;
          activeChat = null;
          chatMenuOpen = false;
          if (typeof chatHeaderExpanded !== "undefined") chatHeaderExpanded = false;
          render();
          syncChatReturnArrow();
          return;
        }
      }
      if (target === "page" && st.page) {
        page = st.page;
        selectedChar = null;
        activeChat = null;
        chatMenuOpen = false;
        if (typeof chatHeaderExpanded !== "undefined") chatHeaderExpanded = false;
        syncNavActive(page);
        render();
        syncChatReturnArrow();
        return;
      }
      if (activeChat || selectedChar || page !== "characters") {
        activeChat = null;
        selectedChar = null;
        page = "characters";
        chatMenuOpen = false;
        if (typeof chatHeaderExpanded !== "undefined") chatHeaderExpanded = false;
        syncNavActive("characters");
        render();
        syncChatReturnArrow();
      }
    } finally {
      handlingPop = false;
    }
  });
})();

/* v13 regex editItem/saveItem moved to public/js/collections.js */

/* Character editor opens on a real, populated first tab. */
window.editCharacter = function(id){
  ensureCollectionArrays();
  const orig=db.characters.find(x=>x.id===id);
  let c;
  if(orig){
    // 편집은 깊은 복사본(_editChar)에서만 수행하고, '저장' 시 saveCharV2에서 원본에 반영한다. (취소하면 원본 불변)
    // chats는 편집기에서 다루지 않으므로 복사하지 않고 참조만 유지한다.
    const {chats,...rest}=orig;
    c=(typeof structuredClone==='function')?structuredClone(rest):JSON.parse(JSON.stringify(rest));
    c.chats=chats;
  }else{
    c={id:'',name:'',emoji:'✦',desc:'',greeting:'',persona:'',systemPrompt:'',note:'',summary:'',preset:db.presets[0]?.id,chats:[],gallery:[],lorebookIds:[],regexIds:[]};
  }
  window._editChar=c;
  charEditTab='기본 정보';
  showCharacterEditor(c,id||'');
};

/* Duplicate v14 popstate handler merged into unified handler above */

/* v14 saveItemOther moved to public/js/collections.js */

window.chatOptions = function(id){
  const c=db.characters.find(x=>x.id===selectedChar),ch=c?.chats.find(x=>x.id===id);
  if(!ch)return;
  openModal(`<h2>대화 관리</h2><p>${esc(ch.title||'이름 없는 대화')}</p>
  <div class="modalfoot"><button class="secondary" onclick="closeModal();renameChat('${id}')">이름 변경</button><button class="danger" onclick="deleteChat('${id}')">대화 삭제</button></div>
  <button class="secondary" style="width:100%;margin-top:8px" onclick="closeModal()">취소</button>`);
};
window.deleteChat = function(id){
  const c=db.characters.find(x=>x.id===selectedChar),ch=c?.chats.find(x=>x.id===id);
  if(!c||!ch)return;
  closeModal();
  if(!confirm('이 대화를 삭제할까요? 삭제 후에는 복구할 수 없습니다.'))return;
  c.chats=c.chats.filter(x=>x.id!==id);
  if(activeChat===id)activeChat=null;
  save();render();toast('대화를 삭제했어요.');
};

window.estimateTokens = function(t){
  t=String(t||''); const hangul=(t.match(/[가-힣]/g)||[]).length;
  const latin=(t.match(/[A-Za-z0-9]+/g)||[]).join('').length;
  return Math.max(1,Math.ceil(hangul/1.7+latin/4+(t.length-hangul-latin)/2.5));
};
window.copyTurn = async function(i){
  const ch=db.characters.find(x=>x.id===selectedChar)?.chats.find(x=>x.id===activeChat),msg=ch?.messages[i];
  if(!msg)return;
  try{await navigator.clipboard.writeText(msg.text||'');toast('턴 전체를 복사했어요.')}
  catch(e){const a=document.createElement('textarea');a.value=msg.text||'';document.body.appendChild(a);a.select();document.execCommand('copy');a.remove();toast('턴 전체를 복사했어요.')}
};
window.editTurn = function(i){
  const ch=db.characters.find(x=>x.id===selectedChar)?.chats.find(x=>x.id===activeChat),msg=ch?.messages[i];if(!msg)return;
  openModal(`<h2>대화 편집</h2><textarea id="turnEditText" rows="10">${esc(msg.text||'')}</textarea><div class="modalfoot"><button class="secondary" onclick="closeModal()">취소</button><button class="primary" onclick="saveTurnEdit(${i})">저장</button></div>`);
};
window.saveTurnEdit=function(i){
  const ch=db.characters.find(x=>x.id===selectedChar)?.chats.find(x=>x.id===activeChat);if(!ch?.messages[i])return;
  ch.messages[i].text=$('#turnEditText')?.value||'';ch.preview=(ch.messages.at(-1)?.text||'').slice(0,65);ch.updated=Date.now();
  save();closeModal();render();toast('수정 완료');
};
window.branchChat=function(i){
  const c=db.characters.find(x=>x.id===selectedChar),ch=c?.chats.find(x=>x.id===activeChat);if(!c||!ch)return;
  const msgs=ch.messages.slice(0,i+1).map(m=>({...m}));
  const cloneChat=typeof structuredClone==='function'?structuredClone(ch):JSON.parse(JSON.stringify(ch));const b={...cloneChat,id:uid(),title:(ch.title||'대화')+' · 분기',preview:(msgs.at(-1)?.text||'').slice(0,65),updated:Date.now(),messages:msgs};
  c.chats.unshift(b);save();activeChat=b.id;render();toast('선택한 턴에서 대화를 분기했어요.');
};
window.showTurnStats=function(i){
  const ch=db.characters.find(x=>x.id===selectedChar)?.chats.find(x=>x.id===activeChat),msg=ch?.messages[i];if(!msg)return;
  const n=estimateTokens(msg.text),user=msg.role==='user';
  openModal(`<h2>턴 토큰 통계</h2><div class="panel"><p>입력 토큰 추정: <b>${user?n:0}</b></p><p>출력 토큰 추정: <b>${user?0:n}</b></p><p>합계: <b>${n}</b></p></div><p class="muted">실제 API 사용량이 아닌 텍스트 길이 기반 추정치입니다.</p><div class="modalfoot"><button class="primary" onclick="closeModal()">확인</button></div>`);
};

/* Retain the v14 conversation structure and controls. Only remove the requested
   top identity/header strip, keep compact connection/settings controls, and add
   per-message action buttons. No parentheses/bracket insertion controls. */
const __v14RenderChat = renderChat;
renderChat = function(m){
  __v14RenderChat(m);
  const head=m.querySelector('.chathead');
  if(head){
    head.innerHTML=`<div class="chat-top-actions">
      <button class="iconbtn" title="모델 연결" aria-label="모델 연결" onclick="openGlobal('connections')">⌁</button>
      <button class="iconbtn" title="캐릭터 설정" aria-label="캐릭터 설정" onclick="characterSettings('${selectedChar}')">⚙</button>
    </div>`;
  }
  const tools=m.querySelector('.tools');
  if(tools){
    tools.querySelectorAll('button').forEach(b=>{
      const oc=b.getAttribute('onclick')||'';
      if(oc.includes("insertPair('()')")||oc.includes("insertPair('[]')"))b.remove();
    });
    const existing=tools.querySelector('.chat-top-actions');
    if(existing)existing.remove();
  }
  const messages=m.querySelector('#messages');
  const c=db.characters.find(x=>x.id===selectedChar),ch=c?.chats.find(x=>x.id===activeChat);
  if(messages&&ch){
    messages.innerHTML=(ch.messages||[]).map((msg,i)=>`<div class="turn-block ${msg.role==='user'?'user-turn':'character-turn'}">
      <div class="turn-toolbar"><span>${msg.role==='user'?'유저 턴':'캐릭터 턴'}</span>
      <div class="turn-actions">
       <button title="턴 전체 복사" aria-label="턴 전체 복사" onclick="copyTurn(${i})">▢</button>
       <button title="대화 편집" aria-label="대화 편집" onclick="editTurn(${i})">✎</button>
       <button title="채팅 분기" aria-label="채팅 분기" onclick="branchChat(${i})">⑂</button>
       <button title="입출력 토큰 통계" aria-label="토큰 통계" onclick="showTurnStats(${i})">ⓘ</button>
      </div></div>
      <div class="bubble ${msg.role}">${msg.role==='user'?'':`<span class="speaker">${esc(c.name)}</span><br>`}${formatText(msg.text)}</div>
    </div>`).join('');
  }
  const top=m.querySelector('.chathead');
  if(top)top.classList.add('chathead-compact');
};



function __ujooCaptureChatState(){
  return {page, selectedChar, activeChat};
}
function __ujooRestoreChatState(s){
  if(!s)return;
  page=s.page;
  selectedChar=s.selectedChar;
  activeChat=s.activeChat;
}
window.copyTurn = async function(i){
  const state=__ujooCaptureChatState();
  const c=db.characters.find(x=>x.id===state.selectedChar),ch=c?.chats.find(x=>x.id===state.activeChat),msg=ch?.messages?.[i];
  if(!msg)return;
  try{
    if(navigator.clipboard?.writeText) await navigator.clipboard.writeText(msg.text||'');
    else throw new Error('clipboard unavailable');
    __ujooRestoreChatState(state);toast('턴 전체를 복사했어요.');
  }catch(e){
    const ta=document.createElement('textarea');ta.value=msg.text||'';document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();
    __ujooRestoreChatState(state);toast('턴 전체를 복사했어요.');
  }
};
window.editTurn = function(i){
  const state=__ujooCaptureChatState();
  const c=db.characters.find(x=>x.id===state.selectedChar),ch=c?.chats.find(x=>x.id===state.activeChat),msg=ch?.messages?.[i];
  if(!msg)return;
  window.__ujooPendingTurnState=state;
  openModal(`<h2>대화 편집</h2><textarea id="turnEditText" rows="10">${esc(msg.text||'')}</textarea><div class="modalfoot"><button class="secondary" onclick="closeModal()">취소</button><button class="primary" onclick="saveTurnEdit(${i})">저장</button></div>`);
};
window.saveTurnEdit=function(i){
  const state=window.__ujooPendingTurnState||__ujooCaptureChatState();
  __ujooRestoreChatState(state);
  const c=db.characters.find(x=>x.id===state.selectedChar),ch=c?.chats.find(x=>x.id===state.activeChat);
  if(!ch?.messages?.[i])return;
  ch.messages[i].text=$('#turnEditText')?.value||'';
  ch.preview=(ch.messages.at(-1)?.text||'').slice(0,65);ch.updated=Date.now();
  save();closeModal();__ujooRestoreChatState(state);render();toast('수정 완료');
};
window.branchChat=function(i){
  const state=__ujooCaptureChatState();
  const c=db.characters.find(x=>x.id===state.selectedChar),ch=c?.chats.find(x=>x.id===state.activeChat);
  if(!c||!ch)return;
  if(!confirm('여기서 분기를 추가할까요?'))return;
  const msgs=ch.messages.slice(0,i+1).map(m=>({...m}));
  const cloneChat=typeof structuredClone==='function'?structuredClone(ch):JSON.parse(JSON.stringify(ch));const b={...cloneChat,id:uid(),title:(ch.title||'대화')+' · 분기',preview:(msgs.at(-1)?.text||'').slice(0,65),updated:Date.now(),messages:msgs};
  c.chats.unshift(b);save();
  __ujooRestoreChatState(state);activeChat=b.id;render();toast('선택한 턴에서 새 분기를 만들었어요.');
};
window.showTurnStats=function(i){
  const state=__ujooCaptureChatState();
  const c=db.characters.find(x=>x.id===state.selectedChar),ch=c?.chats.find(x=>x.id===state.activeChat),msg=ch?.messages?.[i];
  if(!msg)return;
  const n=estimateTokens(msg.text),isUser=msg.role==='user';
  window.__ujooPendingTurnState=state;
  openModal(`<h2>턴 토큰 통계</h2><div class="panel"><p>입력 토큰 추정: <b>${isUser?n:0}</b></p><p>출력 토큰 추정: <b>${isUser?0:n}</b></p><p>합계: <b>${n}</b></p></div><p class="muted">실제 API 사용량이 아닌 텍스트 길이 기반 추정치입니다.</p><div class="modalfoot"><button class="primary" onclick="closeModal()">확인</button></div>`);
};

/* After a modal close or any delegated click, reassert the chat route.
   This prevents an accidental navigation reset from hiding the conversation. */
const __v15cCloseModal=closeModal;
closeModal=function(){
  const state=window.__ujooPendingTurnState||__ujooCaptureChatState();
  __v15cCloseModal();
  __ujooRestoreChatState(state);
  window.__ujooPendingTurnState=null;
};
const __v15cRenderChat=renderChat;
renderChat=function(m){
  const state=__ujooCaptureChatState();
  __v15cRenderChat(m);
  __ujooRestoreChatState(state);
};

/* Reduce outer horizontal margins while giving content inside panels a little
   more breathing room. Keep the existing typography, controls and colors. */


/* A modal close must never call history.back(). The previous history shim treated
   closing any modal as browser navigation and sent the UI to the root page. */
window.closeModal=function(){
  const bg=document.querySelector('#modalbg');
  if(bg)bg.classList.remove('show');
  window.__ujooPendingTurnState=null;
};

/* Delete controls for every collection item, including presets and connections. */
/* v15c renderCollection/deleteCollectionItem moved to public/js/collections.js */

/* Keep page selection through add/edit/save/cancel and all ordinary modal actions. */
window.__ujooRouteSnapshot=()=>({page,selectedChar,activeChat});
window.__ujooRestoreRoute=s=>{if(s){page=s.page;selectedChar=s.selectedChar;activeChat=s.activeChat;}};
const __v16OpenModal=openModal;
window.openModal=function(content){
  window.__ujooModalRoute=window.__ujooRouteSnapshot();
  return __v16OpenModal(content);
};
const __v16Nav=nav;
window.nav=function(p){
  window.__ujooModalRoute=null;
  return __v16Nav(p);
};

/* v16/v17 color palette & display settings moved to public/js/settings.js */

/* Keep the original page frame gutters; chat view remains edge-to-edge. */


/* legacy v17 persona editor removed (moved to public/js/collections.js) */

function __ujooActivePersona(){
  const id=db.appSettings?.activePersonaId;
  return (db.personas||[]).find(p=>p.id===id)||(db.personas||[])[0]||{name:'사용자',image:'',description:''};
}
window.selectActivePersona=function(id){
  ensureAppSettings();db.appSettings.activePersonaId=id;save();render();toast('사용 페르소나를 변경했어요.');
};
/* v17 persona renderCollection moved to public/js/collections.js */
const __v17RenderChat=renderChat;
renderChat=function(m){
  __v17RenderChat(m);
  const c=db.characters.find(x=>x.id===selectedChar),ch=c?.chats.find(x=>x.id===activeChat);if(!c||!ch)return;
  const persona=__ujooActivePersona();
  const blocks=m.querySelectorAll('.turn-block');
  blocks.forEach((block,i)=>{
    const msg=ch.messages[i],bubble=block.querySelector('.bubble'),toolbar=block.querySelector('.turn-toolbar');if(!msg||!bubble)return;
    if(toolbar){const label=toolbar.querySelector('span');if(label)label.remove();}
    const old=block.querySelector('.turn-identity');if(old)old.remove();
    const isUser=msg.role==='user',name=isUser?(persona.name||'사용자'):c.name,image=isUser?persona.image:c.image,emoji=isUser?'♙':(c.emoji||'✦');
    const identity=document.createElement('div');identity.className='turn-identity'+(isUser?' user-identity':'');
    identity.innerHTML=`<span class="turn-avatar">${image?`<img src="${image}" alt="">`:emoji}</span><span>${esc(name)}</span>`;
    bubble.parentNode.insertBefore(identity,bubble);
    const speaker=bubble.querySelector('.speaker');if(speaker)speaker.remove();
    const buttons=block.querySelectorAll('.turn-actions button');
    const icons=[
      '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
      '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>',
      '<svg viewBox="0 0 24 24"><path d="M6 3v6a3 3 0 0 0 3 3h6a3 3 0 0 1 3 3v6"/><path d="m14 17 4 4 4-4"/><path d="M6 3v2"/></svg>',
      '<svg viewBox="0 0 24 24"><path d="M4 19V5M4 19h16"/><path d="m7 15 4-4 3 2 5-7"/></svg>'
    ];
    buttons.forEach((b,j)=>{if(icons[j])b.innerHTML=icons[j];});
  });
};

/* v18 settings overrides moved to public/js/settings.js */
window.deleteTurn=function(i){
  const c=db.characters.find(x=>x.id===selectedChar),ch=c?.chats.find(x=>x.id===activeChat);if(!ch||!ch.messages?.[i])return;
  if(!confirm('이 턴의 메시지를 삭제할까요?'))return;
  ch.messages.splice(i,1);ch.preview=(ch.messages.at(-1)?.text||'').slice(0,65);ch.updated=Date.now();save();render();toast('메시지를 삭제했어요.');
};
function __v18FormatDate(msg,ch,index){
  let raw=msg.timestamp??msg.createdAt??msg.created_at??msg.date??msg.time;
  if(raw==null)raw=ch.updated||Date.now();
  let date=typeof raw==='number'?new Date(raw<1e12?raw*1000:raw):new Date(raw);
  if(Number.isNaN(date.getTime()))date=new Date(ch.updated||Date.now());
  const pad=n=>String(n).padStart(2,'0');
  return `${date.getFullYear()}/${pad(date.getMonth()+1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
const __v18PreviousRenderChat=renderChat;
renderChat=function(m){
  __v18PreviousRenderChat(m);
  const c=db.characters.find(x=>x.id===selectedChar),ch=c?.chats.find(x=>x.id===activeChat);if(!c||!ch)return;
  const blocks=m.querySelectorAll('.turn-block');
  blocks.forEach((block,i)=>{
    const msg=ch.messages[i],toolbar=block.querySelector('.turn-toolbar'),actions=block.querySelector('.turn-actions'),identity=block.querySelector('.turn-identity');if(!msg||!toolbar||!actions||!identity)return;
    let meta=identity.querySelector('.turn-meta');if(!meta){meta=document.createElement('span');meta.className='turn-meta';identity.appendChild(meta);}
    meta.innerHTML=`<span class="turn-turn-pill">T${i+1}</span><time class="turn-datetime">${__v18FormatDate(msg,ch,i)}</time>`;
    if(!actions.querySelector('[data-delete-turn]')){
      const del=document.createElement('button');del.type='button';del.title='이 메시지 삭제';del.setAttribute('aria-label','이 메시지 삭제');del.dataset.deleteTurn='1';del.innerHTML='<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"/></svg>';del.addEventListener('click',()=>deleteTurn(i));actions.appendChild(del);
    }
  });
};
const __v18OriginalSendMessage=sendMessage;
sendMessage=function(){
  const t=$('#composer'),v=t?.value.trim();if(!v)return;
  const c=db.characters.find(x=>x.id===selectedChar),ch=c?.chats.find(x=>x.id===activeChat);if(!ch)return;
  ch.messages.push({role:'user',text:v,timestamp:Date.now()});ch.preview=v.slice(0,65);ch.updated=Date.now();if(ch.title==='새 대화')ch.title=v.slice(0,24);t.value='';save();render();
};

window.applyDisplaySettings?.();

/* visualViewport sync moved to public/js/chat-scroll.js */


(function(){
  // Persona selection is stored on each character, so changing characters restores it.
  window.__ujooActivePersona=function(){
    const c=(db.characters||[]).find(x=>x.id===selectedChar);
    const id=c?.personaId || db.appSettings?.activePersonaId;
    return (db.personas||[]).find(x=>x.id===id)||(db.personas||[])[0]||{name:'사용자',image:'',description:''};
  };
  window.openChatPersonaSettings=function(){
    const c=(db.characters||[]).find(x=>x.id===selectedChar);if(!c)return;
    const current=c.personaId||db.appSettings?.activePersonaId||(db.personas||[])[0]?.id||'';
    const options=(db.personas||[]).map(x=>`<option value="${attr(x.id)}" ${x.id===current?'selected':''}>${esc(x.name||'이름 없음')}</option>`).join('');
    openModal(`<h2>${esc(c.name)} · 페르소나 설정</h2><div class="field"><label>이 캐릭터의 대화에서 사용할 페르소나</label><select id="chatPersonaChoice">${options||'<option value="">등록된 페르소나가 없습니다.</option>'}</select></div><p class="muted">캐릭터별로 저장되며, 다른 캐릭터의 페르소나 설정에는 영향을 주지 않습니다.</p><div class="modalfoot"><button class="secondary" onclick="closeModal()">취소</button><button class="primary" onclick="saveChatPersona()">저장</button></div>`);
  };
  window.saveChatPersona=function(){
    const c=(db.characters||[]).find(x=>x.id===selectedChar);if(!c)return;
    c.personaId=document.getElementById('chatPersonaChoice')?.value||'';save();closeModal();render();toast('이 캐릭터의 페르소나를 저장했어요.');
  };
  // Add a persona control to the chat toolbar without changing the existing layout.
  const beforePersonaRender=renderChat;
  renderChat=function(m){
    beforePersonaRender(m);
    const left=m.querySelector('.chat-tools-left');
    if(left&&!left.querySelector('[data-persona-setting]')){
      const b=document.createElement('button');b.className='tool';b.type='button';b.dataset.personaSetting='1';b.title='페르소나 설정';b.setAttribute('aria-label','페르소나 설정');b.textContent='♙';b.addEventListener('click',openChatPersonaSettings);left.appendChild(b);
    }
  };

/* kebab menu & GitHub extensions moved to public/js/collections.js */
})();



(function(){
  // Resolve the persona from this chat only when it is explicitly pinned;
  // otherwise follow the currently selected global persona.
  window.__ujooActivePersona=function(){
    const c=(db.characters||[]).find(x=>x.id===selectedChar);
    const ch=c?.chats?.find(x=>x.id===activeChat);
    const id=ch?.personaLocked ? ch.personaId : db.appSettings?.activePersonaId;
    return (db.personas||[]).find(x=>x.id===id)||(db.personas||[])[0]||{name:'사용자',image:'',description:''};
  };

  // Remove the extra persona icon previously appended beside the existing toolbar controls.
  const renderChatWithoutExtraPersona=renderChat;
  renderChat=function(m){
    renderChatWithoutExtraPersona(m);
    m.querySelectorAll('[data-persona-setting]').forEach(el=>el.remove());
  };

})(); /* room-persona settings moved to public/js/settings.js */

/* Paragraph spacing: turn blank-line-separated paragraphs into real block elements. */
window.formatText=function(s=''){
  let html=esc(String(s));
  html=html.replace(/\*\*(.*?)\*\*/gs,'<b>$1</b>')
           .replace(/\*(.*?)\*/gs,'<em>$1</em>')
           .replace(/"(.*?)"/gs,'<span class="quote">"$1"</span>');
  return html.split(/\n\s*\n+/).map(part=>`<div class="chat-paragraph">${part.replace(/\n/g,'<br>')}</div>`).join('');
};


/* v22/v23 color palette & character settings moved to public/js/settings.js */

/* Make toolbar-to-identity and identity-to-message spacing identical for
   character and user turns. */


/* Dark, readable turn editor textarea (the previous bare textarea inherited
   the browser's white default background). */
window.editTurn=function(i){
  const c=(db.characters||[]).find(x=>x.id===selectedChar),ch=c?.chats?.find(x=>x.id===activeChat),msg=ch?.messages?.[i];
  if(!msg)return;
  window.__ujooPendingTurnState=__ujooCaptureChatState();
  openModal(`<h2>대화 편집</h2><textarea id="turnEditText" class="turn-edit-textarea" rows="10" spellcheck="false">${esc(msg.text||'')}</textarea><div class="modalfoot"><button class="secondary" onclick="closeModal()">취소</button><button class="primary" onclick="saveTurnEdit(${i})">저장</button></div>`);
};


/* duplicate characterSettings removed (settings.js) */


/* Normalize the vertical rhythm for both speaker types: toolbar → identity → text. */


/* Custom quote card module moved to public/quote-card.js */

/* duplicate characterSettings removed (settings.js) */


window.formatText=function(s=''){
  let source=String(s).replace(/^\s+|\s+$/g,'');
  let html=esc(source);
  html=html.replace(/\*\*(.*?)\*\*/gs,'<b>$1</b>')
           .replace(/\*(.*?)\*/gs,'<em>$1</em>')
           .replace(/"(.*?)"/gs,'<span class="quote">"$1"</span>');
  return html.split(/\n\s*\n+/).filter(part=>part.length>0).map(part=>`<div class="chat-paragraph">${part.replace(/\n/g,'<br>')}</div>`).join('');
};


const __v27RenderChat = renderChat;
renderChat = function(m){
  __v27RenderChat(m);
  if(!m)return;
  m.querySelectorAll('.turn-block').forEach(block=>{
    const identity=block.querySelector(':scope > .turn-identity');
    const bubble=block.querySelector(':scope > .bubble');
    if(!identity||!bubble)return;
    while(bubble.firstChild){
      const node=bubble.firstChild;
      if(node.nodeType===Node.TEXT_NODE && !node.textContent.trim()){
        node.remove();
        continue;
      }
      if(node.nodeType===Node.ELEMENT_NODE && node.tagName==='BR'){
        node.remove();
        continue;
      }
      break;
    }
  });
};


/* v28 room preset settings moved to public/js/settings.js */





const __v30RenderChatBase=renderChat;
renderChat=function(m){
  __v30RenderChatBase(m);
  const show=db.appSettings?.display?.showName!==false;
  m.querySelectorAll('.turn-identity > span:not(.turn-avatar)').forEach(el=>{
    el.style.display=show?'inline':'none';
  });
};

/* v30 settings scroll reset moved to public/js/settings.js */

window.__ujooConfirmAction=null;
window.ujooConfirm=function(message,onConfirm,opts={}){
  window.__ujooConfirmAction=onConfirm;
  const title=opts.title||'확인';
  const yes=opts.yes||'확인';
  const no=opts.no||'취소';
  openModal(`
    <div class="ujoo-confirm">
      <div class="ujoo-confirm-mark">?</div>
      <h2>${esc(title)}</h2>
      <p>${esc(message)}</p>
      <div class="modalfoot">
        <button class="secondary" type="button" onclick="closeModal();window.__ujooConfirmAction=null">${esc(no)}</button>
        <button class="primary" type="button" onclick="window.__ujooRunConfirm()">${esc(yes)}</button>
      </div>
    </div>`);
  const modal=document.getElementById('modal');
  if(modal)modal.classList.add('ujoo-confirm-modal');
};
window.__ujooRunConfirm=function(){
  const fn=window.__ujooConfirmAction;
  window.__ujooConfirmAction=null;
  closeModal();
  if(typeof fn==='function')fn();
};

const __v30CloseModal=closeModal;
closeModal=function(){
  const modal=document.getElementById('modal');
  if(modal)modal.classList.remove('ujoo-confirm-modal');
  return __v30CloseModal();
};

/* Replace each destructive/branch confirmation with the native-styled dialog. */
window.deleteChar=function(id){
  ujooConfirm('캐릭터와 대화 기록을 삭제할까요?',()=>{
    db.characters=db.characters.filter(c=>c.id!==id);
    if(selectedChar===id){selectedChar=null;activeChat=null;}
    save();closeModal();render();
  },{title:'캐릭터 삭제',yes:'삭제'});
};
window.removeItem=function(k,id){
  ujooConfirm('이 항목을 삭제할까요?',()=>{
    db[k]=db[k].filter(x=>x.id!==id);
    save();closeModal();render();
  },{title:'항목 삭제',yes:'삭제'});
};
window.deleteChat=function(id){
  const c=db.characters.find(x=>x.id===selectedChar),ch=c?.chats.find(x=>x.id===id);
  if(!c||!ch)return;
  closeModal();
  ujooConfirm('삭제 후에는 복구할 수 없습니다. 이 대화를 삭제할까요?',()=>{
    c.chats=c.chats.filter(x=>x.id!==id);
    if(activeChat===id)activeChat=null;
    save();render();toast('대화를 삭제했어요.');
  },{title:'대화 삭제',yes:'삭제'});
};
window.branchChat=function(i){
  const state=__ujooCaptureChatState();
  const c=db.characters.find(x=>x.id===state.selectedChar),ch=c?.chats.find(x=>x.id===state.activeChat);
  if(!c||!ch)return;
  ujooConfirm('선택한 턴까지의 대화를 복사해 새 대화방을 만들까요?',()=>{
    const msgs=ch.messages.slice(0,i+1).map(m=>({...m}));
    const cloneChat=typeof structuredClone==='function'?structuredClone(ch):JSON.parse(JSON.stringify(ch));const b={...cloneChat,id:uid(),title:(ch.title||'대화')+' · 분기',preview:(msgs.at(-1)?.text||'').slice(0,65),updated:Date.now(),messages:msgs};
    c.chats.unshift(b);save();
    __ujooRestoreChatState(state);activeChat=b.id;render();
    toast('선택한 턴에서 새 분기를 만들었어요.');
  },{title:'대화 분기',yes:'분기 만들기'});
};
window.deleteTurn=function(i){
  const c=db.characters.find(x=>x.id===selectedChar),ch=c?.chats.find(x=>x.id===activeChat);
  if(!ch||!ch.messages?.[i])return;
  ujooConfirm('이 턴의 메시지를 삭제할까요?',()=>{
    ch.messages.splice(i,1);
    ch.preview=(ch.messages.at(-1)?.text||'').slice(0,65);
    ch.updated=Date.now();save();render();toast('메시지를 삭제했어요.');
  },{title:'메시지 삭제',yes:'삭제'});
};
window.deleteCollectionItem=function(key,id){
  const item=(db[key]||[]).find(x=>x.id===id);if(!item)return;
  ujooConfirm(`'${item.name||'이 항목'}'을(를) 삭제할까요?`,()=>{
    db[key]=db[key].filter(x=>x.id!==id);
    save();render();toast('삭제했어요.');
  },{title:'항목 삭제',yes:'삭제'});
};
window.removeGithubExtension=function(id){
  const x=(db.extensions||[]).find(v=>v.id===id);if(!x)return;
  ujooConfirm(`'${x.name}' 확장을 삭제할까요?`,()=>{
    db.extensions=db.extensions.filter(v=>v.id!==id);
    save();renderExtensions();
  },{title:'확장 삭제',yes:'삭제'});
};

const __v31RenderChatBase=renderChat;
renderChat=function(m){
  __v31RenderChatBase(m);
  const show=db.appSettings?.display?.showName!==false;
  const c=(db.characters||[]).find(x=>x.id===selectedChar);
  if(!c)return;
  m.querySelectorAll('.turn-block.character-turn').forEach(block=>{
    const bubble=block.querySelector(':scope > .bubble');
    if(!bubble)return;
    bubble.querySelectorAll('.dialogue-speaker-tag').forEach(el=>el.remove());
    if(!show)return;
    bubble.querySelectorAll('.quote').forEach(quote=>{
      const tag=document.createElement('span');
      tag.className='dialogue-speaker-tag';
      tag.textContent=c.name;
      quote.parentNode.insertBefore(tag,quote);
    });
  });
};

/* Give the turn number and timestamp clear breathing room. */


/* Center the branded confirmation modal vertically instead of bottom-sheeting it. */

const __v31UjooConfirm=window.ujooConfirm;
window.ujooConfirm=function(message,onConfirm,opts={}){
  __v31UjooConfirm(message,onConfirm,opts);
  const bg=document.getElementById('modalbg');
  if(bg)bg.classList.add('ujoo-confirm-center');
};
const __v31Close=closeModal;
closeModal=function(){
  const bg=document.getElementById('modalbg');
  if(bg)bg.classList.remove('ujoo-confirm-center');
  return __v31Close();
};

const __v32RenderBase=renderChat;
renderChat=function(m){
  __v32RenderBase(m);
  const show=db.appSettings?.display?.showName!==false;
  const c=(db.characters||[]).find(x=>x.id===selectedChar);
  const ch=c?.chats?.find(x=>x.id===activeChat);
  if(!c||!ch)return;
  m.querySelectorAll('.turn-block').forEach((block,i)=>{
    const msg=ch.messages?.[i];
    const bubble=block.querySelector(':scope > .bubble')||block.querySelector('.bubble');
    if(!bubble)return;
    bubble.querySelectorAll('.dialogue-speaker-tag').forEach(el=>el.remove());
    if(!show||msg?.role==='user')return;
    bubble.querySelectorAll('.quote').forEach(quote=>{
      const tag=document.createElement('span');
      tag.className='dialogue-speaker-tag';
      tag.textContent=c.name;
      quote.parentNode.insertBefore(tag,quote);
    });
  });
};

/* Restore the original identity-to-metadata spacing from v19:
   avatar/name gap 7px + metadata's 2px offset. */


const __v33RenderBase=renderChat;
renderChat=function(m){
  __v33RenderBase(m);
  m.querySelectorAll('.dialogue-speaker-tag').forEach(el=>el.remove());
};

/* v33 settings overrides moved to public/js/settings.js */

/* Token statistics use the same centered modal placement as confirmations. */

window.showTurnStats=function(i){
  const state=__ujooCaptureChatState();
  const c=(db.characters||[]).find(x=>x.id===state.selectedChar);
  const ch=c?.chats?.find(x=>x.id===state.activeChat);
  const msg=ch?.messages?.[i];if(!msg)return;
  const n=estimateTokens(msg.text),isUser=msg.role==='user';
  window.__ujooPendingTurnState=state;
  openModal(`<h2>턴 토큰 통계</h2><div class="panel"><p>입력 토큰 추정: <b>${isUser?n:0}</b></p><p>출력 토큰 추정: <b>${isUser?0:n}</b></p><p>합계: <b>${n}</b></p></div><p class="muted">실제 API 사용량이 아닌 텍스트 길이 기반 추정치입니다.</p><div class="modalfoot"><button class="primary" onclick="closeModal()">확인</button></div>`);
  document.getElementById('modalbg')?.classList.add('ujoo-stats-center');
};
const __v34CloseModal=closeModal;
closeModal=function(){
  document.getElementById('modalbg')?.classList.remove('ujoo-stats-center');
  return __v34CloseModal();
};

/* v35-v40 connection & lorebook icons moved to public/js/collections.js */



/* OOC presets moved to public/js/ooc-receipt.js */



/* Grow with typed/pasted text up to about six lines, then scroll internally. */
function resizeChatComposer(el){
  if(!el)return;
  el.style.height='45px';
  const max=145;
  const next=Math.min(el.scrollHeight,max);
  el.style.height=next+'px';
  el.style.overflowY=el.scrollHeight>max?'auto':'hidden';
}
document.addEventListener('input',function(e){
  if(e.target?.id==='composer')resizeChatComposer(e.target);
});
document.addEventListener('focusin',function(e){
  if(e.target?.id==='composer')resizeChatComposer(e.target);
});







/* Replace the OOC artwork with a compact three-dot speech bubble. */
document.querySelectorAll('.chat-screen .tool.ooc-tool svg').forEach(svg=>{
  svg.setAttribute('viewBox','0 0 24 24');
  svg.innerHTML='<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2 1.1-4.1A7.5 7.5 0 1 1 20 11.5Z"/><circle cx="8.5" cy="11.5" r=".8" fill="currentColor" stroke="none"/><circle cx="12" cy="11.5" r=".8" fill="currentColor" stroke="none"/><circle cx="15.5" cy="11.5" r=".8" fill="currentColor" stroke="none"/>';
});

window.__ujooGetChatLastOutputTime = function(ch){
  if (!ch) return 0;
  const explicit = Number(ch.lastOutputAt || 0);
  if (Number.isFinite(explicit) && explicit > 0) return explicit;
  let maxMsgTs = 0;
  if (Array.isArray(ch.messages)) {
    for (const m of ch.messages) {
      if (!m) continue;
      const raw = m.timestamp ?? m.createdAt ?? m.created_at ?? m.date ?? m.time;
      if (raw == null) continue;
      const ts = typeof raw === "number" ? (raw < 1e12 ? raw * 1000 : raw) : Date.parse(raw);
      if (Number.isFinite(ts) && ts > maxMsgTs) maxMsgTs = ts;
    }
  }
  if (maxMsgTs > 0) return maxMsgTs;
  return Number(ch.created || ch.updated || 0);
};

window.renderChats=function(m){
  const c=db.characters.find(x=>x.id===selectedChar);
  if(!c)return;
  const chats=[...(c.chats||[])].sort((a,b)=>window.__ujooGetChatLastOutputTime(b)-window.__ujooGetChatLastOutputTime(a));
  const pages=Math.max(1,Math.ceil(chats.length/10));
  chatPage=Math.min(Math.max(1,chatPage),pages);
  const slice=chats.slice((chatPage-1)*10,chatPage*10);
  m.innerHTML=`<button class="back" onclick="selectedChar=null;render()"><span style="font-size:19px;font-weight:400;line-height:1;display:inline-block;vertical-align:-2px;margin-right:4px">‹</span>캐릭터 목록</button>
  <div class="heading"><div><div class="eyebrow">CHARACTER ARCHIVE</div><h1>${esc(c.name)}</h1><div class="sub">대화 기록 · 최신 대화가 위에 표시됩니다.</div></div><button class="primary" onclick="newChat()">＋ 새 채팅</button></div>
  <div class="panel"><div class="row"><div><b>${chats.length}개의 대화</b><div class="muted">캐릭터별 대화 기록</div></div></div></div>
  <div class="panel">${slice.length?slice.map(ch=>{const lastTs=window.__ujooGetChatLastOutputTime(ch);return `<div class="listitem" onclick="openChat('${ch.id}')"><div class="avatar">${c.emoji||'✦'}</div><div style="flex:1;min-width:0"><div class="itemtitle">${esc(ch.title||'이름 없는 대화')}</div><div class="muted">${esc(ch.preview||'대화 시작 전')} · ${lastTs?new Date(lastTs).toLocaleString('ko-KR'):'시간 정보 없음'}</div></div><button class="secondary" aria-label="대화 메뉴" onclick="event.stopPropagation();chatOptions('${ch.id}')">···</button></div>`;}).join(''):'<div class="empty">아직 대화가 없습니다.<br>새 채팅을 시작해 보세요.</div>'}</div>
  <div class="pages"><button ${chatPage===1?'disabled':''} onclick="chatPage--;render()">이전</button><span>${chatPage} / ${pages}</span><button ${chatPage===pages?'disabled':''} onclick="chatPage++;render()">다음</button></div>`;
};
window.chatOptions=function(id){
  const c=db.characters.find(x=>x.id===selectedChar),ch=c?.chats.find(x=>x.id===id);
  if(!ch)return;
  openModal(`<div class="chat-options"><h2>대화 관리</h2><p>${esc(ch.title||'이름 없는 대화')}</p>
    <div class="modalfoot"><button class="secondary" type="button" onclick="renameChat('${id}')">이름 변경</button><button class="danger" type="button" onclick="deleteChat('${id}')">대화 삭제</button></div>
    <button class="secondary" style="width:100%;margin-top:9px" onclick="closeModal()">취소</button></div>`);
};
window.renameChat=function(id){
  const c=db.characters.find(x=>x.id===selectedChar),ch=c?.chats.find(x=>x.id===id);
  if(!ch)return;
  const oldTitle=ch.title||'';
  openModal(`<div class="ujoo-confirm ujoo-rename"><div class="ujoo-confirm-mark">✎</div><h2>대화 제목 변경</h2>
    <div class="field"><label for="renameChatTitle">대화 제목</label><input id="renameChatTitle" maxlength="100" value="${esc(oldTitle)}" placeholder="대화 제목을 입력하세요"></div>
    <div class="modalfoot"><button class="secondary" type="button" onclick="closeModal()">취소</button><button class="primary" type="button" onclick="saveChatTitle('${id}')">확인</button></div></div>`);
  document.getElementById('modal')?.classList.add('ujoo-confirm-modal');
  const input=document.getElementById('renameChatTitle');
  if(input){input.focus();input.select();input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();saveChatTitle(id)}});}
};
window.saveChatTitle=function(id){
  const c=db.characters.find(x=>x.id===selectedChar),ch=c?.chats.find(x=>x.id===id);
  const value=document.getElementById('renameChatTitle')?.value.trim();
  if(!ch||!value){toast('대화 제목을 입력해 주세요.');return;}
  ch.title=value;ch.updated=Date.now();save();closeModal();render();toast('대화 제목을 변경했어요.');
};


/* Token statistics & receipt moved to public/js/ooc-receipt.js */
/* Preset list subtitle: model names do not belong to presets. Show only context
   capacity and max response, matching the actual preset editor fields. */
itemDesc=function(k,x){
  if(k==='presets'){
    const context=Number(x.context||128000),max=Number(x.max||4096);
    return `Context ${context.toLocaleString('ko-KR')} · Max Response ${max.toLocaleString('ko-KR')}`;
  }
  if(k==='connections'){
    const re=x.reasoningEffort&&x.reasoningEffort!=='default'?x.reasoningEffort:'기본값';
    return `${x.provider||''} · 추론 ${re}`;
  }
  if(k==='lorebooks'){
    /* [feat:global-lorebook] */
    const isGlobal=x.global===true||x.scope==='global'||x.scope==='전역';
    const kw=String(x.keywords||'').trim();
    return `${isGlobal?'전역':'캐릭터'}${kw?' · 키워드: '+kw:''}`;
  }
  if(k==='regex'){
    const scopeLabel=(!x.scope||x.scope==='global'||x.scope==='전역')?'전역':x.scope==='character'?'캐릭터':x.scope==='chat'?'채팅':x.scope;
    const state=x.enabled===false?'비활성':'활성';
    return `${scopeLabel} · ${state}${x.description?' · '+x.description:''}`;
  }
  return x.description||x.content||x.pattern||'설정 항목';
};

window.loadPersonaImage=function(input){
  const file=input?.files?.[0];if(!file)return;
  if(!file.type||!file.type.startsWith('image/')){toast('이미지 파일을 선택해 주세요.');input.value='';return;}
  const reader=new FileReader();
  reader.onerror=()=>{toast('이미지를 읽지 못했어요. 다른 이미지로 시도해 주세요.');input.value='';};
  reader.onload=()=>{
    const image=new Image();
    image.onerror=()=>{toast('이미지를 열 수 없어요.');input.value='';};
    image.onload=()=>{
      try{
        const maxSide=640,scale=Math.min(1,maxSide/Math.max(image.naturalWidth,image.naturalHeight));
        const width=Math.max(1,Math.round(image.naturalWidth*scale));
        const height=Math.max(1,Math.round(image.naturalHeight*scale));
        const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
        const ctx=canvas.getContext('2d');
        if(!ctx)throw new Error('이미지 변환을 시작할 수 없어요.');
        ctx.drawImage(image,0,0,width,height);
        let data=canvas.toDataURL('image/webp',0.78);
        if(!data.startsWith('data:image/webp'))data=canvas.toDataURL('image/jpeg',0.78);
        const hidden=document.getElementById('ipersonaImage');
        const preview=document.getElementById('personaImagePreview');
        if(!hidden||!preview)throw new Error('이미지 입력 영역을 찾을 수 없어요.');
        hidden.value=data;
        preview.innerHTML=`<img src="${data}" alt="" style="width:100%;height:100%;object-fit:cover">`;
        toast('이미지를 추가했어요. 저장을 눌러주세요.');
      }catch(error){toast(error.message||'이미지 처리에 실패했어요.');}
    };
    image.src=String(reader.result);
  };
  reader.readAsDataURL(file);
};
const __v50SavePersona=window.saveItemOther;
window.saveItemOther=function(key,id){
  if(key!=='personas')return __v50SavePersona(key,id);
  try{
    const name=document.getElementById('iname')?.value.trim()||'이름 없음';
    const image=document.getElementById('ipersonaImage')?.value||'';
    const description=document.getElementById('idescription')?.value||'';
    const content=document.getElementById('icontent')?.value||'';
    let item=(db.personas||[]).find(x=>x.id===id);
    if(!item)item={id:uid()};
    item.name=name;item.image=image;item.description=description;item.content=content;
    if(!id)db.personas.push(item);
    save();
    closeModal();
    const route=window.__ujooRouteSnapshot?.();
    if(route)window.__ujooRestoreRoute(route);
    render();toast('페르소나 저장 완료');
  }catch(error){
    console.error?.(error);
    toast(error?.name==='QuotaExceededError'?'이미지가 너무 커서 저장 공간을 초과했어요. 이미지를 다시 선택해 주세요.':'저장하지 못했어요. 다시 시도해 주세요.');
  }
};

let __ujooGenerationController=null;
let __ujooGenerating=false;

function __ujooActivePersona(ch,chara){
  const id=ch?.personaLocked ? ch.personaId : (db.appSettings?.activePersonaId || ch?.personaId || '');
  return (db.personas||[]).find(p=>p.id===id)||null;
}
/* dead v51 __ujooLorebookText & __ujooBuildPrompt removed (handled by prompt.js) */
function __ujooSetGenerating(value){
  __ujooGenerating=value;window.__ujooGenerating=value;
  const btn=document.querySelector('.chatdock .send');
  if(btn){btn.textContent=value?'■':'➤';btn.title=value?'생성 중단':'전송';}
}
window.stopGeneration=function(){
  if(__ujooGenerationController){__ujooGenerationController.abort();__ujooGenerationController=null;}
};
window.sendMessage=async function(){
  if(__ujooGenerating)return;
  const input=document.getElementById('composer');
  const textValue=input?.value?.trim();
  if(!textValue)return;
  const chara=(db.characters||[]).find(x=>x.id===selectedChar);
  const chat=chara?.chats?.find(x=>x.id===activeChat);
  if(!chara||!chat){toast('대화방을 찾을 수 없어요.');return;}
  let connection=(db.connections||[]).find(x=>x.id===chara.connectionId);
  if(!connection&&(db.connections||[]).length===1){connection=db.connections[0];chara.connectionId=connection.id;save();}

  if(!connection){toast('먼저 채팅창의 모델 연결 버튼에서 모델을 선택해 주세요.');return;}
  if(connection.provider!=='OpenRouter'){toast('현재 실제 채팅은 OpenRouter 연결만 지원해요.');return;}
  if(!connection.key){toast('모델 연결에 API Key를 입력해 주세요.');return;}

  chat.messages.push({role:'user',text:textValue,timestamp:Date.now()});
  chat.preview=textValue.slice(0,65);chat.updated=Date.now();
  if(chat.title==='새 대화')chat.title=textValue.slice(0,32);
  input.value='';
  const assistant={role:'ai',text:'',timestamp:Date.now(),streaming:true};
  chat.messages.push(assistant);
  await save();
  render();
  __ujooSetGenerating(true);
  const controller=new AbortController();__ujooGenerationController=controller;
  
  
  
  try{
    const prompt=__ujooBuildPrompt(chara,chat,textValue);
    const response=await fetch('/api/chat',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({connectionId:connection.id,messages:prompt.messages,parameters:prompt.parameters}),
      signal:controller.signal
    });
    if(!response.ok){
      let err={};try{err=await response.json()}catch{}
      throw new Error(err.error||`서버 요청 실패 (${response.status})`);
    }
    if(!response.body)throw new Error('스트리밍 응답을 받을 수 없어요.');
    const reader=response.body.getReader(),decoder=new TextDecoder();
    let buffer='',usage=null,lastSave=Date.now();window.__lastGenId=null;window.__lastGenId=null;
    const updateBubble=()=>{
      const box=document.getElementById('messages');
      if(!box)return;
      let bubble=box.querySelector('.turn-block:last-child .bubble.ai')||box.querySelector('.bubble.ai:last-child');
      if(!bubble){bubble=document.createElement('div');bubble.className='bubble ai';box.appendChild(bubble);}
      bubble.innerHTML=formatText(assistant.text||'');
      /* auto-scroll off */
      
    };
    const processSseChunk=(chunk)=>{
      const line=chunk.split(/\r?\n/).find(x=>x.startsWith('data:'));
      if(!line)return;
      const data=line.slice(5).trim();if(!data||data==='[DONE]')return;
      let packet;try{packet=JSON.parse(data)}catch{return}
      if(packet.error)throw new Error(packet.error.message||'OpenRouter 스트리밍 오류');
      const delta=packet.choices?.[0]?.delta?.content;
      if(typeof delta==='string'&&delta){assistant.text+=delta;updateBubble();}
      if(packet.id)window.__lastGenId=packet.id;if(packet.id)window.__lastGenId=packet.id;if(packet.usage){usage=packet.usage;window.__lastUsageCost=packet.usage.cost;}window.__lastPacketSeen=true;
    };
    while(true){
      const {value,done}=await reader.read();if(done)break;
      buffer+=decoder.decode(value,{stream:true});
      const chunks=buffer.split(/\r?\n\r?\n/);buffer=chunks.pop()||'';
      for(const chunk of chunks)processSseChunk(chunk);
      if(Date.now()-lastSave>15000){chat.updated=Date.now();save();lastSave=Date.now();}
    }
    if(buffer.trim())processSseChunk(buffer);
    if(!assistant.text.trim())throw new Error('모델에서 빈 답변이 돌아왔어요.');
    assistant.streaming=false;
    if(usage){
            assistant.usage={
                prompt_tokens:Number(usage.prompt_tokens||0),
                completion_tokens:Number(usage.completion_tokens||0),
                total_tokens:Number(usage.total_tokens||0),
                cost: usage.cost != null ? Number(usage.cost) : undefined,
cached_tokens: usage.prompt_tokens_details?.cached_tokens != null ? Number(usage.prompt_tokens_details.cached_tokens) : (usage.cached_tokens != null ? Number(usage.cached_tokens) : undefined),
                generation_id: window.__lastGenId || undefined
            };
            if(usage.cost != null && !Number.isNaN(Number(usage.cost))){
                assistant.receiptUSD = Number(usage.cost);
            }
        }
    chat.updated=Date.now();chat.preview=assistant.text.slice(0,65);
    await save();
    updateBubble();
  }catch(error){
    if(error.name==='AbortError'){
      assistant.streaming=false;
      if(!assistant.text.trim())chat.messages=chat.messages.filter(m=>m!==assistant);
      else assistant.stopped=true;
      chat.updated=Date.now();await save();toast('답변 생성을 중단했어요.');
    }else{
      assistant.streaming=false;
      assistant.text=assistant.text?assistant.text+`\n\n[응답 오류: ${error.message}]`:`응답 오류: ${error.message}`;
      assistant.error=true;chat.updated=Date.now();await save();
      const box=document.getElementById('messages');
      if(box){const bubble=box.querySelector('.turn-block:last-child .bubble.ai')||box.querySelector('.bubble.ai:last-child');if(bubble)bubble.innerHTML=formatText(assistant.text);}
      toast(error.message||'AI 요청에 실패했어요.');
    }
  }finally{
    __ujooGenerationController=null;__ujooSetGenerating(false);
    if(activeChat===chat.id)render();
  }
};
(function(){
  const priorRenderChat=window.renderChat;
  if(typeof priorRenderChat==='function'){
    window.renderChat=function(m){
      priorRenderChat(m);
      const input=document.getElementById('composer');
      const btn=document.querySelector('.chatdock .send');
      if(btn)btn.addEventListener('click',e=>{if(__ujooGenerating){e.preventDefault();window.stopGeneration();}});
    };
  }
})();

/* v51 connection overrides moved to public/js/collections.js */

function __ujooActivePersonaV52(chara,ch){
  const id=ch?.personaLocked
    ? (ch.personaId||'')
    : (db.appSettings?.activePersonaId || ch?.personaId || chara?.personaId || '');
  return (db.personas||[]).find(p=>p.id===id)||null;
}
/* dead v52 __ujooLorebookTextV52 & __ujooBuildPrompt removed (handled by prompt.js) */

function __ujooFormatTurnTime(msg,ch){
  const raw=msg.timestamp??msg.createdAt??msg.created_at??msg.date??msg.time??ch.updated??Date.now();
  const date=typeof raw==='number'?new Date(raw<1e12?raw*1000:raw):new Date(raw);
  const d=Number.isNaN(date.getTime())?new Date():date;
  const p=n=>String(n).padStart(2,'0');
  return `${d.getFullYear()}/${p(d.getMonth()+1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
window.renderChat=function(m){
  if(!m)return;
  document.body.classList.add('chat-mode');m.classList.add('chat-screen');
  const c=(db.characters||[]).find(x=>x.id===selectedChar);
  const ch=c?.chats?.find(x=>x.id===activeChat);
  if(!c||!ch){m.innerHTML='<div class="empty">대화방을 찾을 수 없습니다.</div>';return;}
  const persona=__ujooActivePersonaV52(c,ch)||{name:'사용자',image:''};
  const currentConn=typeof window.__ujooActiveConnection==='function'?window.__ujooActiveConnection(c,ch):(db.connections||[]).find(x=>x.id===c.connectionId);
  const turns=(ch.messages||[]).map((msg,i)=>{
    const isUser=msg.role==='user',name=isUser?(persona.name||'사용자'):c.name;
    const image=isUser?persona.image:c.image,emoji=isUser?'♙':(c.emoji||'✦');
    const role=isUser?'user':'ai';
    const avatar=image?`<img src="${image}" alt="">`:esc(emoji);
    const text=formatText(msg.text||'', role);
    const state=msg.error?' · 오류':msg.streaming?' · 생성 중':'';
    return `<div class="turn-block ${isUser?'user-turn':'character-turn'}" data-turn-index="${i}">
      <div class="turn-toolbar">
        <span>${isUser?'유저 턴':'캐릭터 턴'}${state}</span>
        <div class="turn-actions">
          <button type="button" title="턴 전체 복사" aria-label="턴 전체 복사" onclick="copyTurn(${i})"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg></button>
          <button type="button" title="대화 편집" aria-label="대화 편집" onclick="editTurn(${i})"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16.5-.8 4.3 4.3-.8L20 7.5 16.5 4 4 16.5Z"/><path d="m14.8 5.7 3.5 3.5M4 21h16"/></svg></button>
          <button type="button" title="채팅 분기" aria-label="채팅 분기" onclick="branchChat(${i})"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v5a4 4 0 0 0 4 4h4a4 4 0 0 1 4 4v5"/><path d="m14 17 4 4 4-4"/></svg></button>
          <button type="button" title="입출력 통계" aria-label="입출력 통계" onclick="showTurnStats(${i})"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 6-7"/></svg></button>
          <button type="button" title="이 메시지 삭제" aria-label="이 메시지 삭제" data-delete-turn="1" onclick="deleteTurn(${i})"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"/></svg></button>
        </div>
      </div>
      <div class="turn-identity ${isUser?'user-identity':''}">
        <span class="turn-avatar">${avatar}</span>
        <span>${esc(name)}</span>
        <span class="turn-meta"><span class="turn-turn-pill">T${i+1}</span><time class="turn-datetime">${__ujooFormatTurnTime(msg,ch)}</time></span>
      </div>
      <div class="bubble ${role}">${text}</div>
    </div>`;
  }).join('');
  const activeConnId=currentConn?.id||c.connectionId;
  const modelOptions=(db.connections||[]).map(x=>`<button type="button" class="${x.id===activeConnId?'v58-current-model':''}" onclick="chooseChatModel('${x.id}')"><span class="v58-model-name">${esc(x.name)}</span>${x.id===activeConnId?`<span class="v58-model-current"><i></i> ${ch.connectionLocked?'고정 중':'사용 중'}</span>`:''}<div class="muted">${esc(x.model||'모델 미선택')}</div></button>`).join('')||'<span class="muted">연결된 모델이 없습니다.</span>';
  m.innerHTML=`
    <div class="chat-fold ${window.chatHeaderExpanded?'open':''}" id="chatFold">
      <div class="chat-fold-inner">
        <div class="chat-fold-brand"><div class="logo" role="button" tabindex="0" onclick="goHome()"><span class="brand-space">우주</span><span class="brand-chat">챗</span></div><button class="iconbtn" aria-label="설정" onclick="openAppSettings()">⚙</button></div>
        <nav class="nav" id="chatNav">
          <button data-page="characters" onclick="nav('characters')">캐릭터</button><button data-page="presets" onclick="nav('presets')">프리셋</button><button data-page="connections" onclick="nav('connections')">연결</button><button data-page="lorebooks" onclick="nav('lorebooks')">로어북</button><button data-page="personas" onclick="nav('personas')">페르소나</button><button data-page="regex" onclick="nav('regex')">정규식</button><button data-page="extensions" onclick="nav('extensions')">확장</button>
        </nav>
      </div>
    </div>
    <div class="chat-menu-trigger"><button aria-label="상단 메뉴 펼치기" onclick="toggleChatHeader()">☰</button></div>
    <div class="messages" id="messages">${turns}</div>
    <div class="chatdock"><div class="dockinner">
      <div class="tools"><div class="chat-tools-left">
        <button class="tool" onclick="insertPair('**')">＊</button><button class="tool" onclick="insertPair('quote')">“ ”</button>
        <button class="tool model-link" aria-label="모델 연결" title="${esc(currentConn?.name||'모델 연결')}" onclick="toggleModelPop()">⌁</button>
        <button class="tool ooc-tool" aria-label="OOC 프리셋" title="OOC 프리셋" onclick="openOocPresets()">☷</button>
        <button class="tool" aria-label="캐릭터 설정" onclick="characterSettings('${c.id}')">⚙</button>
      </div><span style="flex:1"></span><div id="modelpop" class="model-pop" style="display:none">${modelOptions}</div></div>
      <div class="composer"><textarea id="composer" placeholder="메시지 입력..." rows="1"></textarea><button class="send" title="전송" onclick="window.__ujooGenerating?stopGeneration():sendMessage()">➤</button></div>
    </div></div>`;
  window.applyDisplaySettings?.();
  const box=document.getElementById('messages');if(box){/* auto-scroll off */}
};
window.chooseChatModel=function(id){
  const c=(db.characters||[]).find(x=>x.id===selectedChar);
  const conn=(db.connections||[]).find(x=>x.id===id);
  if(!c||!conn)return;
  c.connectionId=id;save();render();
  toast('채팅 모델: '+(conn.name||conn.model||'연결'));
};
window.__ujooGenerating=false;
const __ujooSetGeneratingV52=function(value){
  window.__ujooGenerating=!!value;
  const btn=document.querySelector('.chatdock .send');
  if(btn){btn.textContent=value?'■':'➤';btn.title=value?'생성 중단':'전송';}
};
const __ujooOldSetGenerating=window.__ujooSetGenerating;
window.__ujooSetGenerating=__ujooSetGeneratingV52;

window.__ujooPendingNewChatPersona='';

window.newChat=function(){
  const c=(db.characters||[]).find(x=>x.id===selectedChar);
  if(!c)return;
  const personas=db.personas||[];
  const preferred=db.appSettings?.activePersonaId||c.personaId||personas[0]?.id||'';
  const options=personas.map(p=>`<option value="${esc(p.id)}" ${p.id===preferred?'selected':''}>${esc(p.name||'이름 없는 페르소나')}</option>`).join('');
  window.__ujooPendingNewChatPersona=preferred;
  openModal(`
    <h2>새 채팅</h2>
    <p class="muted" style="line-height:1.6">이번 대화에서 사용할 페르소나를 선택해 주세요. 선택한 페르소나는 이 대화방에 고정되며, 나중에 채팅 설정에서 바꿀 수 있어요.</p>
    <div class="field"><label>페르소나</label>
      <select id="newChatPersona" onchange="window.__ujooPendingNewChatPersona=this.value">
        ${options||'<option value="">페르소나 없이 시작</option>'}
      </select>
    </div>
    <div class="modalfoot">
      <button class="secondary" onclick="closeModal()">취소</button>
      <button class="primary" onclick="createNewChatWithPersona()">채팅 시작</button>
    </div>`);
};

window.createNewChatWithPersona=function(){
  const c=(db.characters||[]).find(x=>x.id===selectedChar);
  if(!c)return;
  const personaId=document.getElementById('newChatPersona')?.value||'';
  const ch={
    id:uid(),title:'새 대화',preview:'',updated:Date.now(),
    personaId,personaLocked:true,
    messages:[{role:'ai',text:c.greeting||'안녕하세요.'}]
  };
  c.chats=c.chats||[];
  c.chats.unshift(ch);
  save();closeModal();activeChat=ch.id;render();
};

const __v54OpenCharSetting=window.openCharSetting;
window.openCharSetting=function(id,kind){
  if(kind!=='persona'){return __v54OpenCharSetting(id,kind);}
  const c=(db.characters||[]).find(x=>x.id===id);
  if(!c)return;
  const ch=c.chats?.find(x=>x.id===activeChat);
  const currentId=ch?.personaLocked?ch.personaId:(ch?.personaId||db.appSettings?.activePersonaId||c.personaId||'');
  const options=(db.personas||[]).map(p=>`<option value="${esc(p.id)}" ${p.id===currentId?'selected':''}>${esc(p.name||'이름 없는 페르소나')}</option>`).join('');
  openModal(`
    <h2>페르소나</h2>
    <div class="field"><label>이 대화방에서 사용할 페르소나</label>
      <select id="cspersona">${options||'<option value="">페르소나가 없습니다.</option>'}</select>
    </div>
    <p class="muted" style="line-height:1.6">선택한 페르소나는 현재 대화방에 고정됩니다. 다른 대화방에는 영향을 주지 않습니다.</p>
    <div class="modalfoot">
      <button class="secondary" onclick="characterSettings('${id}')">뒤로</button>
      <button class="primary" onclick="saveCharSetting('${id}','persona')">저장</button>
    </div>`);
};

const __v54SaveCharSetting=window.saveCharSetting;
window.saveCharSetting=function(id,kind){
  if(kind!=='persona'){return __v54SaveCharSetting(id,kind);}
  const c=(db.characters||[]).find(x=>x.id===id);
  if(!c)return;
  const personaId=document.getElementById('cspersona')?.value||'';
  const ch=c.chats?.find(x=>x.id===activeChat);
  if(ch){
    ch.personaId=personaId;
    ch.personaLocked=true;
    ch.updated=Date.now();
  }else{
    c.personaId=personaId;
  }
  save();closeModal();render();
  toast('이 대화방의 페르소나를 변경했어요.');
};

/* Replace the model selector mark with the chain-link symbol used by the UI. */


const __v54RenderChat=window.renderChat;
window.renderChat=function(m){
  __v54RenderChat(m);
  const modelButton=document.querySelector('.chat-screen .chat-tools-left>.tool.model-link');
  if(modelButton){
    modelButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13.5 8.5 15a4 4 0 0 1-5.7-5.7l3-3a4 4 0 0 1 5.7 0"/><path d="m14 10.5 1.5-1.5a4 4 0 0 1 5.7 5.7l-3 3a4 4 0 0 1-5.7 0"/><path d="m8.5 15.5 7-7"/></svg>';
  }
};

/* dead v54 openPromptPreview removed (superseded below) */



const __v55RenderChat=window.renderChat;
window.renderChat=function(m){
  __v55RenderChat(m);
  const modelButton=document.querySelector('.chat-screen .chat-tools-left>.tool.model-link');
  if(modelButton){
    modelButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/><path d="m8.5 15.5 7-7"/></svg>';
  }
  const pop=document.getElementById('modelpop');
  if(pop&&!pop.querySelector('.v55-preview-entry')){
    const preview=document.createElement('button');
    preview.type='button';preview.className='v55-preview-entry';preview.style.cssText='display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:center!important;gap:12px!important;text-align:center!important;width:100%!important;';
    preview.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg><span>프롬프트 미리보기</span>';
    preview.addEventListener('click',()=>{const p=document.getElementById('modelpop');if(p)p.style.display='none';window.openPromptPreview();});
    pop.insertBefore(preview,pop.firstChild);
  }
};

window.__ujooCollectLorebookV56=function(chara,ch,currentText){
  const corpus=[...(ch?.messages||[]).map(m=>m?.text||m?.content||''),currentText||''].join('\n').toLocaleLowerCase();
  const allowed=new Set((Array.isArray(chara?.lorebookIds)?chara.lorebookIds:[]).map(String));
  const found=[];
  const splitKeys=value=>{
    if(Array.isArray(value))return value.flatMap(splitKeys);
    if(value==null)return [];
    return String(value).split(/[,，;；\n\r]+/).map(s=>s.trim()).filter(Boolean);
  };
  for(const book of (db.lorebooks||[])){
    if(!allowed.has(String(book.id)))continue;
    const entries=Array.isArray(book.entries)&&book.entries.length?book.entries:[book];
    for(const entry of entries){
      if(entry?.enabled===false)continue;
      const raw=[entry?.keys,entry?.keywords,entry?.key,entry?.keyword,entry?.trigger,entry?.triggers,entry?.activationKeys,entry?.activation_keywords,book?.keywords,book?.keys,book?.key];
      const keys=[...new Set(raw.flatMap(splitKeys).map(k=>String(k).toLocaleLowerCase()))];
      const matched=keys.find(k=>k&&corpus.includes(k));
      if(!matched)continue;
      const content=entry?.content??entry?.text??entry?.body??entry?.prompt??book?.content??book?.text??'';
      if(String(content).trim())found.push({bookName:book.name||'이름 없는 로어북',key:matched,content:String(content).trim(),bookId:book.id});
    }
  }
  const seen=new Set();
  return found.filter(x=>{const k=String(x.bookId)+'\u0000'+x.content;if(seen.has(k))return false;seen.add(k);return true;});
};

/* dead v56 __ujooBuildPrompt removed (handled by prompt.js) */

window.openPromptPreview=function(){
  const chara=(db.characters||[]).find(x=>x.id===selectedChar);
  const chat=chara?.chats?.find(x=>x.id===activeChat);
  if(!chara||!chat){toast('대화방을 찾을 수 없어요.');return;}
  const input=document.getElementById('composer');
  const draft=(input?.value||'').trim();
  const previewText=draft||'[미리보기용 입력 메시지]';
  const previewChat={...chat,messages:[...(chat.messages||[]),{role:'user',text:previewText},{role:'ai',text:'',streaming:true}]};
  let built;
  try{built=window.__ujooBuildPrompt(chara,previewChat,previewText);}catch(err){toast('프롬프트 미리보기 실패: '+(err?.message||err));return;}
  const presetId=previewChat.presetLocked?previewChat.presetId:(db.appSettings?.defaultPresetId||chara.preset);
  const preset=(db.presets||[]).find(p=>p.id===presetId)||null;
  const persona=window.__ujooActivePersonaV52?.(chara,previewChat);
  const connection=typeof window.__ujooActiveConnection==='function'?window.__ujooActiveConnection(chara,previewChat):(db.connections||[]).find(x=>x.id===chara.connectionId);
  const sections=built.sections||[];
  const cards=sections.map((s,i)=>`<section class="v55-prompt-item">
    <div class="v55-prompt-head"><strong>${i+1}. ${esc(s.label||s.role)}</strong><small>${s.content.length.toLocaleString()}자 · API ${esc(s.role)}</small></div>
    <pre>${esc(s.content)}</pre>
  </section>`).join('');
  const fmtParam = (v) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      if (v.effort) return `effort: ${v.effort}`;
      return JSON.stringify(v);
    }
    return String(v);
  };
  const params=Object.entries(built.parameters||{}).filter(([,v])=>v!==undefined&&v!==null&&v!=='')
    .map(([k,v])=>`<span class="v55-param"><b>${esc(k)}</b> ${esc(fmtParam(v))}</span>`).join('');
  const systemEmpty=!sections.some(s=>s.source==='system'&&s.content.trim());
  const matchedLore=sections.filter(s=>s.source==='lorebook').length;
  openModal(`
    <h2>프롬프트 미리보기</h2>
    <div class="v60-summary">
      <div class="v60-pair"><div><small>캐릭터</small><b>${esc(chara.name||'이름 없음')}</b></div><div><small>페르소나</small><b>${esc(persona?.name||'선택 없음')}</b></div></div>
      <div class="v60-model"><small>모델 연결</small><b>${esc(connection?.name||'연결 없음')} · ${esc(connection?.model||'모델 미선택')}</b></div>
      <div class="v60-pair"><div><small>프리셋</small><b>${esc(preset?.name||'선택 없음')}</b></div><div><small>활성 로어북</small><b>${matchedLore}개</b></div></div>
      <div class="v60-pair"><div><small>전송 메시지</small><b>${(built.messages||[]).length}개</b></div><div><small>컨텍스트 추정</small><b>${Number(built.contextEstimate||0).toLocaleString()} / ${Number(built.contextLimit||0).toLocaleString()} 토큰</b></div></div>
    </div>
    ${systemEmpty?'<p class="v55-empty">별도로 입력한 시스템 프롬프트는 없어요. 캐릭터 설명·페르소나 등은 아래에서 각각 구분해 표시합니다.</p>':''}
    <h3 class="v55-subtitle">전송 설정</h3><div class="v55-params">${params||'<span class="muted">별도 생성 설정 없음</span>'}</div>
    <h3 class="v55-subtitle">AI에게 전송되는 순서</h3>
    <p class="muted" style="font-size:11px;line-height:1.5">항목 이름은 우주챗 내부 구분이고, API 역할은 각 항목 오른쪽에 표시돼요. 캐릭터 지침과 페르소나도 API에서는 system 역할로 전달됩니다.</p>
    <div class="v55-prompt-list">${cards||'<p class="muted">전송할 프롬프트가 없습니다.</p>'}</div>
    <p class="muted v55-footnote">현재 입력창 내용이 있으면 그대로 사용하고, 비어 있으면 미리보기용 문구를 넣어요. 토큰 수는 글자 수 기반 추정치예요.</p>
    <div class="modalfoot"><button class="primary" onclick="closeModal()">닫기</button></div>
  `);
  const modal=document.querySelector('.modal');if(modal)modal.scrollTop=0;
};

(function(){
  const escV57 = v => (typeof esc==='function'?esc(String(v??'')):String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])));
  const attrV57 = v => (typeof attr==='function'?attr(String(v??'')):escV57(v).replace(/'/g,'&#39;'));

  // Run database migrations only after the server DB has loaded successfully.
  // The previous eager call ran against the empty seed DB during page startup.
  window.__ujooApplyV57StartupMigrations = function(){
    if(!dbReady || !db.appSettings) return false;
    const before = JSON.stringify(db.appSettings);
    const valid = new Set(['system','character','scenario','persona','usernote','summary','lorebook','examples','preset','history']);
    const old = Array.isArray(db.appSettings.promptOrder)?db.appSettings.promptOrder:[];
    db.appSettings.promptOrder = old.filter(k=>valid.has(k));
    if(!db.appSettings.promptOrder.length) db.appSettings.promptOrder=['system','character','scenario','persona','usernote','summary','lorebook','examples','preset','history'];
    db.appSettings.defaultPresetId = db.appSettings.defaultPresetId || db.presets?.[0]?.id || '';
    db.appSettings.defaultPersonaId = db.appSettings.defaultPersonaId || db.personas?.[0]?.id || '';
    const changed = before !== JSON.stringify(db.appSettings);
    if(changed && typeof save==='function') save();
    return changed;
  };

/* v57/v58 preset folder editor & default selector moved to public/js/collections.js */

  // New chat: choose both persona and preset; both are pinned to this room initially.
  window.newChat=function(){
    const c=(db.characters||[]).find(x=>x.id===selectedChar);if(!c)return;
    const personas=db.personas||[],presets=db.presets||[];
    const personaDefault=db.appSettings?.defaultPersonaId||c.personaId||personas[0]?.id||'';
    const presetDefault=db.appSettings?.defaultPresetId||c.preset||presets[0]?.id||'';
    openModal(`<h2>새 채팅</h2>
      <p class="muted" style="line-height:1.6">이번 대화에서 사용할 페르소나와 프리셋을 선택해 주세요. 선택한 설정은 이 대화방에 적용됩니다.</p>
      <div class="field"><label>페르소나</label><select id="newChatPersona">${personas.map(p=>`<option value="${attrV57(p.id)}" ${p.id===personaDefault?'selected':''}>${escV57(p.name||'이름 없는 페르소나')}</option>`).join('')||'<option value="">페르소나 없이 시작</option>'}</select></div>
      <div class="field"><label>프리셋</label><select id="newChatPreset">${presets.map(p=>`<option value="${attrV57(p.id)}" ${p.id===presetDefault?'selected':''}>${escV57(p.name||'이름 없는 프리셋')}</option>`).join('')||'<option value="">프리셋 없이 시작</option>'}</select></div>
      <div class="modalfoot"><button class="secondary" onclick="closeModal()">취소</button><button class="primary" onclick="createNewChatWithPersona()">채팅 시작</button></div>`);
  };
  window.createNewChatWithPersona=function(){
    const c=(db.characters||[]).find(x=>x.id===selectedChar);if(!c)return;
    const personaId=document.getElementById('newChatPersona')?.value||'';
    const presetId=document.getElementById('newChatPreset')?.value||'';
    const nowTs=Date.now();
    const ch={id:uid(),title:'새 대화',preview:'',created:nowTs,updated:nowTs,lastOutputAt:nowTs,personaId,personaLocked:true,presetId,presetLocked:true,messages:[{role:'ai',text:c.greeting||'안녕하세요.',timestamp:nowTs}]};
    c.chats=c.chats||[];c.chats.unshift(ch);save();closeModal();activeChat=ch.id;render();
  };

/* v57 lorebook editor moved to public/js/collections.js */

  // Only character prompt and system prompt are sent; character description stays display-only.
  window.__ujooCollectLorebookV56=function(chara,ch,currentText){
    const allowed=new Set((Array.isArray(chara?.lorebookIds)?chara.lorebookIds:[]).map(String));
    const found=[];
    const splitKeys=value=>{
      if(Array.isArray(value))return value.flatMap(splitKeys);
      if(value==null)return [];
      return String(value).split(/[,，;；\n\r]+/).map(s=>s.trim()).filter(Boolean);
    };
    for(const book of (db.lorebooks||[])){
      if(!allowed.has(String(book.id)))continue;
      const turns=Math.max(1,Number(book.referenceTurns)||3);
      const mode=book.referenceMode||'current';
      const history=ch?.messages||[];
      let relevant=[];
      if(mode==='recent'){
        const userIndexes=[];
        history.forEach((m,i)=>{if(m?.role==='user')userIndexes.push(i);});
        const previousCount=Math.max(0,turns-1);
        const start=previousCount===0?history.length:(userIndexes.length?userIndexes[Math.max(0,userIndexes.length-previousCount)]:history.length);
        relevant=history.slice(start);
      }
      const corpus=[...relevant.map(m=>m?.text||m?.content||''),currentText||''].join('\n').toLocaleLowerCase();
      const entries=Array.isArray(book.entries)&&book.entries.length?book.entries:[book];
      for(const entry of entries){
        if(entry?.enabled===false)continue;
        const raw=[entry?.keys,entry?.keywords,entry?.key,entry?.keyword,entry?.trigger,entry?.triggers,entry?.activationKeys,entry?.activation_keywords,book?.keywords,book?.keys,book?.key];
        const keys=[...new Set(raw.flatMap(splitKeys).map(k=>String(k).toLocaleLowerCase()))];
        const matched=keys.find(k=>k&&corpus.includes(k));
        if(!matched)continue;
        const content=entry?.content??entry?.text??entry?.body??entry?.prompt??book?.content??book?.text??'';
        if(String(content).trim())found.push({bookName:book.name||'이름 없는 로어북',key:matched,content:String(content).trim(),bookId:book.id,referenceMode:mode,referenceTurns:turns});
      }
    }
    const seen=new Set();
    return found.filter(x=>{const k=String(x.bookId)+'\u0000'+x.content;if(seen.has(k))return false;seen.add(k);return true;});
  };

  window.__ujooActivePersonaV52=function(chara,ch){
    const id=ch?.personaLocked?(ch.personaId||''):(db.appSettings?.activePersonaId||db.appSettings?.defaultPersonaId||ch?.personaId||chara?.personaId||'');
    return (db.personas||[]).find(p=>p.id===id)||null;
  };

/* dead v57 __ujooBuildPrompt removed (handled by prompt.js) */

  // Keep the chain icon's button box untouched; only scale its glyph to the gear's visual size.

})();

(function(){

})();

(function(){


  const draftKey=(charId,chatId)=>'ujoochat_draft_'+String(charId)+'_'+String(chatId);
  const getChat=()=>{
    const c=(db.characters||[]).find(x=>x.id===selectedChar);
    const ch=c?.chats?.find(x=>x.id===activeChat);
    return {c,ch};
  };
  let draftSaveTimer=null;

  const originalRenderChat=window.renderChat;
  window.renderChat=function(m){
    originalRenderChat(m);
    const {c,ch}=getChat();
    const input=document.getElementById('composer');
    if(!c||!ch||!input)return;
    let cached='';
    try{cached=localStorage.getItem(draftKey(c.id,ch.id))||'';}catch(_){}
    const draft=typeof ch.draft==='string'?ch.draft:cached;
    input.value=draft||'';
    input.addEventListener('input',()=>{
      ch.draft=input.value;
      try{localStorage.setItem(draftKey(c.id,ch.id),input.value);}catch(_){}
      clearTimeout(draftSaveTimer);
      draftSaveTimer=setTimeout(()=>{if(typeof window.save==='function')window.save();},450);
    });
    if(draft){
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.focus({preventScroll:true});
      input.setSelectionRange(input.value.length,input.value.length);
    }
  };

  const originalSendMessage=window.sendMessage;
  window.sendMessage=function(){
    const {c,ch}=getChat();
    const input=document.getElementById('composer');
    if(!input||!input.value.trim())return originalSendMessage();
    if(ch){
      ch.draft='';
      try{localStorage.removeItem(draftKey(c.id,ch.id));}catch(_){}
    }
    clearTimeout(draftSaveTimer);
    return originalSendMessage();
  };
})();

(function(){

})();

(function(){


  // 공유 생성 상태/타이머 UI (app.js runGeneration + chat-extra.js runAssistantStream 공통 사용)
  const PHASE_LABELS={
    sending:'AI에게 요청 보내는 중…',
    waiting:'응답 기다리는 중…',
    streaming:'응답 출력 중…',
    saving:'응답 저장 중…'
  };
  function formatElapsed(ms){
    const s=Math.max(0,Math.floor(ms/1000));
    if(s<60)return `${s}초`;
    const m=Math.floor(s/60),r=s%60;
    return `${m}분 ${r}초`;
  }
  const genUI={
    timer:null,
    begin({chara,chat,msg,controller,phase}){
      this.end();
      const state={
        active:true,
        charId:chara?.id||null,
        chatId:chat?.id||null,
        chatTitle:String(chat?.title||'대화방'),
        msg:msg||null,
        controller:controller||null,
        startedAt:Date.now(),
        phase:phase||'sending'
      };
      window.__ujooGenState=state;
      window.__ujooGenerating=true;
      window.__ujooGenerationController=controller||null;
      this.timer=setInterval(()=>this.sync(),500);
      this.sync();
      return state;
    },
    setController(controller){
      if(window.__ujooGenState)window.__ujooGenState.controller=controller||null;
      window.__ujooGenerationController=controller||null;
    },
    setPhase(phase,chatId){
      const st=window.__ujooGenState;
      if(!st||!st.active)return;
      if(chatId&&st.chatId!==chatId)return;
      st.phase=phase;
      this.sync();
    },
    end(){
      if(this.timer){clearInterval(this.timer);this.timer=null;}
      window.__ujooGenState=null;
      window.__ujooGenerationController=null;
      window.__ujooGenerating=false;
      this.sync();
    },
    goToActiveChat(){
      const st=window.__ujooGenState;
      if(!st||!st.active||!st.charId||!st.chatId)return;
      const c=(db.characters||[]).find(x=>x.id===st.charId);
      const ch=c?.chats?.find(x=>x.id===st.chatId);
      if(!c||!ch)return;
      selectedChar=c.id;
      activeChat=ch.id;
      if(typeof chatHeaderExpanded!=='undefined')chatHeaderExpanded=false;
      render();
      this.sync();
    },
    sync(root){
      const scope=root||document;
      const st=window.__ujooGenState;
      const active=Boolean(st&&st.active);
      const curChat=(typeof activeChat!=='undefined'&&activeChat)?activeChat:null;
      const isSameChat=active&&curChat===st.chatId;
      const elapsedText=active?formatElapsed(Date.now()-st.startedAt):'';
      const label=active?(PHASE_LABELS[st.phase]||'응답 생성 중…'):'';

      // 1) 입력창 위 상태 바는 항상 제거 (사용자 요청: 입력창에는 메시지 표시 안 함)
      const oldBar=(scope.querySelector?.('.chatdock .ujoo-gen-status')||document.querySelector('.chatdock .ujoo-gen-status'));
      if(oldBar)oldBar.remove();

      // 2) 전송/중지 버튼 동기화 (값이 바뀔 때만 DOM 갱신)
      const send=scope.querySelector?.('.chatdock .send')||document.querySelector('.chatdock .send');
      if(send){
        const nextText=isSameChat?'■':'➤';
        if(send.classList.contains('is-generating')!==isSameChat)send.classList.toggle('is-generating',isSameChat);
        if(send.textContent!==nextText)send.textContent=nextText;
        const nextTitle=isSameChat?'생성 중단':active?'다른 대화방에서 생성 중':'전송';
        if(send.title!==nextTitle){
          send.title=nextTitle;
          send.setAttribute('aria-label',nextTitle);
        }
      }

      // 3) 현재 대화방의 빈 말풍선 내부 진행 표시 (텍스트 출력 시작 전까지만 표시, 숫자만 갱신)
      if(isSameChat&&st.msg&&(st.phase==='sending'||st.phase==='waiting')&&!String(st.msg.text||'').trim()){
        const c=(db.characters||[]).find(x=>x.id===selectedChar);
        const ch=c?.chats?.find(x=>x.id===curChat);
        const idx=ch?.messages?ch.messages.indexOf(st.msg):-1;
        if(idx>=0){
          const msgBox=scope.querySelector?.('#messages')||document.getElementById('messages');
          const bubble=msgBox?.querySelector?.(`.turn-block[data-turn-index="${idx}"] .bubble.ai`);
          if(bubble){
            const inline=bubble.querySelector?.('.ujoo-gen-inline');
            if(inline){
              const textNode=inline.querySelector?.('.ujoo-gen-inline-text');
              const elNode=inline.querySelector?.('.ujoo-gen-elapsed');
              if(textNode&&textNode.textContent!==label)textNode.textContent=label;
              if(elNode&&elNode.textContent!==elapsedText)elNode.textContent=elapsedText;
            }else{
              bubble.innerHTML=`<div class="ujoo-gen-inline"><span class="ujoo-gen-spin" aria-hidden="true"></span><span class="ujoo-gen-inline-text">${label}</span><span class="ujoo-gen-elapsed">${elapsedText}</span></div>`;
            }
          }
        }
      }
    }
  };
  window.__ujooGenUI=genUI;

  const baseRender=window.renderChat;
  window.renderChat=function(m){
    baseRender(m);
    const c=(db.characters||[]).find(x=>x.id===selectedChar);
    const ch=c?.chats?.find(x=>x.id===activeChat);
    if(m&&ch&&ch.messages?.length){
      const lastIndex=ch.messages.length-1,last=ch.messages[lastIndex];
      const isLiveStreaming=Boolean(window.__ujooGenState?.active&&window.__ujooGenState.chatId===ch.id&&window.__ujooGenState.msg===last);
      if(last?.role==='ai'&&!last.streaming){
        const block=m.querySelector(`.turn-block[data-turn-index="${lastIndex}"]`);
        const bubble=block?.querySelector('.bubble.ai');
        if(bubble&&!block.querySelector('.ujoo-reroll-row')){
          const row=document.createElement('div');row.className='ujoo-reroll-row';
          row.innerHTML='<button type="button" class="ujoo-reroll-button" onclick="regenerateResponse()"><svg viewBox="0 0 24 24"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3"/></svg>응답 재생성</button>';
          bubble.insertAdjacentElement('afterend',row);
        }
      }else if(last?.role==='ai'&&last.streaming&&!isLiveStreaming&&!String(last.text||'').trim()){
        const block=m.querySelector(`.turn-block[data-turn-index="${lastIndex}"]`);
        const bubble=block?.querySelector('.bubble.ai');
        if(bubble){
          bubble.innerHTML='<span class="ujoo-stale-stream">이전 응답 생성이 중단되었거나 연결이 끊어졌어요. (새로고침 시 진행 중이던 스트림은 복구되지 않아요)</span>';
        }
      }
    }
    genUI.sync(m);
  };

  window.stopGeneration=function(){
    const st=window.__ujooGenState;
    if(st?.active&&typeof activeChat!=='undefined'&&activeChat!==st.chatId){
      toast('다른 대화방에서 응답을 생성 중이에요. 해당 대화방으로 이동해 중단할 수 있어요.');
      return;
    }
    if(window.__ujooGenerationController)window.__ujooGenerationController.abort();
  };

  async function runGeneration(textValue,regenerate){
    if(window.__ujooGenerating){
      const st=window.__ujooGenState;
      toast(st&&st.chatId!==activeChat?'다른 대화방에서 응답을 생성 중이에요.':'이미 응답을 생성 중이에요.');
      return;
    }
    const chara=(db.characters||[]).find(x=>x.id===selectedChar);
    const chat=chara?.chats?.find(x=>x.id===activeChat);
    if(!chara||!chat){toast('대화방을 찾을 수 없어요.');return;}
    let connection=(db.connections||[]).find(x=>x.id===chara.connectionId);
    if(!connection&&(db.connections||[]).length===1){connection=db.connections[0];chara.connectionId=connection.id;save();}
    if(!connection){toast('먼저 채팅창의 모델 연결 버튼에서 모델을 선택해 주세요.');return;}
    if(connection.provider!=='OpenRouter'){toast('현재 실제 채팅은 OpenRouter 연결만 지원해요.');return;}
    if(!connection.key){toast('모델 연결에 API Key를 입력해 주세요.');return;}

    if(!regenerate){
      const nowTs=Date.now();
      chat.messages.push({role:'user',text:textValue,timestamp:nowTs});
      chat.preview=textValue.slice(0,65);chat.updated=nowTs;chat.lastOutputAt=nowTs;
      if(chat.title==='새 대화')chat.title=textValue.slice(0,32);
    }
    const assistant={role:'ai',text:'',timestamp:Date.now(),streaming:true};
    chat.messages.push(assistant);

    // save() 대기 중에도 즉시 생성 상태·타이머·중지 버튼을 활성화
    const controller=new AbortController();
    genUI.begin({chara,chat,msg:assistant,controller,phase:'sending'});
    if(typeof window.__ujooCancelEnterScroll==='function')window.__ujooCancelEnterScroll();
    render();
    await save();

    try{
      const prompt=window.__ujooBuildPrompt(chara,chat,textValue);
      const response=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({connectionId:connection.id,messages:prompt.messages,parameters:prompt.parameters}),signal:controller.signal});
      if(!response.ok){let err={};try{err=await response.json();}catch(_){}throw new Error(err.error||`서버 요청 실패 (${response.status})`);}
      if(!response.body)throw new Error('스트리밍 응답을 받을 수 없어요.');
      genUI.setPhase('waiting',chat.id);
      const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',usage=null,lastSave=Date.now(),sawToken=false;window.__lastGenId=null;
      let bubbleTimer=0;
      const paintBubble=()=>{
        bubbleTimer=0;
        if(activeChat!==chat.id)return;
        const box=document.getElementById('messages');if(!box)return;
        const idx=chat.messages.indexOf(assistant);
        if(idx<0)return;
        const block=box.querySelector(`.turn-block[data-turn-index="${idx}"]`);
        const bubble=block?.querySelector('.bubble.ai');
        if(bubble)bubble.innerHTML=formatText(assistant.text||'');
        /* auto-scroll off */
      };
      const updateBubble=()=>{
        if(activeChat!==chat.id||bubbleTimer)return;
        bubbleTimer=setTimeout(paintBubble,120);
      };
      const process=chunk=>{
        const lines=chunk.split(/\r?\n/).filter(x=>x.startsWith('data:'));
        for(const line of lines){const data=line.slice(5).trim();if(!data||data==='[DONE]')continue;let packet;try{packet=JSON.parse(data)}catch(_){continue;}
          if(packet.error)throw new Error(packet.error.message||'OpenRouter 스트리밍 오류');
          const delta=packet.choices?.[0]?.delta?.content;
          if(typeof delta==='string'&&delta){
            if(!sawToken){sawToken=true;genUI.setPhase('streaming',chat.id);}
            assistant.text+=delta;
            updateBubble();
          }
          if(packet.id)window.__lastGenId=packet.id;if(packet.usage){usage=packet.usage;window.__lastUsageCost=packet.usage.cost;}window.__lastPacketSeen=true;
        }
      };
      while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const chunks=buffer.split(/\r?\n\r?\n/);buffer=chunks.pop()||'';for(const chunk of chunks)process(chunk);if(Date.now()-lastSave>15000){chat.updated=Date.now();save();lastSave=Date.now();}}
      if(buffer.trim())process(buffer);
      if(bubbleTimer){clearTimeout(bubbleTimer);bubbleTimer=0;}
      if(!assistant.text.trim())throw new Error('모델에서 빈 답변이 돌아왔어요.');
      genUI.setPhase('saving',chat.id);
      assistant.streaming=false;
      if(window.__lastGenId&&!assistant.generation_id)assistant.generation_id=window.__lastGenId;if(usage){assistant.usage={prompt_tokens:Number(usage.prompt_tokens||0),completion_tokens:Number(usage.completion_tokens||0),total_tokens:Number(usage.total_tokens||0),cost:usage.cost!=null?Number(usage.cost):undefined,cached_tokens:usage.prompt_tokens_details?.cached_tokens!=null?Number(usage.prompt_tokens_details.cached_tokens):(usage.cached_tokens!=null?Number(usage.cached_tokens):undefined)};if(usage.cost!=null&&Number.isFinite(Number(usage.cost)))assistant.receiptUSD=Number(usage.cost);}
      chat.updated=Date.now();chat.preview=assistant.text.slice(0,65);await save();
      if(typeof window.__ujooMaybeAutoSummary==='function') await window.__ujooMaybeAutoSummary(chara,chat);
    }catch(error){
      assistant.streaming=false;
      if(error?.name==='AbortError'){
        if(!assistant.text.trim())chat.messages=chat.messages.filter(x=>x!==assistant);else assistant.stopped=true;
        chat.updated=Date.now();await save();toast('답변 생성을 중단했어요.');
      }else{
        assistant.error=true;
        assistant.text=assistant.text?assistant.text+`\n\n[응답 오류: ${error?.message||'알 수 없는 오류'}]`:`응답 오류: ${error?.message||'알 수 없는 오류'}`;
        chat.updated=Date.now();await save();toast(error?.message||'AI 요청에 실패했어요.');
      }
    }finally{
      genUI.end();
      if(activeChat===chat.id)render();
    }
  }

  window.sendMessage=async function(){
    if(window.__ujooGenerating){
      const st=window.__ujooGenState;
      toast(st&&st.chatId!==activeChat?'다른 대화방에서 응답을 생성 중이에요.':'이미 응답을 생성 중이에요.');
      return;
    }
    const input=document.getElementById('composer'),textValue=input?.value?.trim();
    if(!textValue)return;
    const c=(db.characters||[]).find(x=>x.id===selectedChar),ch=c?.chats?.find(x=>x.id===activeChat);
    if(ch){ch.draft='';try{localStorage.removeItem('ujoochat_draft_'+c.id+'_'+ch.id);}catch(_){} }
    if(input)input.value='';
    return runGeneration(textValue,false);
  };
  window.regenerateResponse=async function(){
    if(window.__ujooGenerating)return;
    const c=(db.characters||[]).find(x=>x.id===selectedChar),ch=c?.chats?.find(x=>x.id===activeChat);
    if(!c||!ch){toast('대화방을 찾을 수 없어요.');return;}
    let aiIndex=-1,userIndex=-1;
    for(let i=ch.messages.length-1;i>=0;i--){if(aiIndex<0&&['ai','assistant'].includes(ch.messages[i].role))aiIndex=i;if(aiIndex>=0&&ch.messages[i].role==='user'){userIndex=i;break;}}
    if(aiIndex<0||userIndex<0){toast('재생성할 사용자 메시지를 찾을 수 없어요.');return;}
    const textValue=String(ch.messages[userIndex].text||'').trim();
    if(!textValue){toast('사용자 메시지가 비어 있어요.');return;}
    ch.messages.splice(userIndex+1);
    return runGeneration(textValue,true);
  };
})();

(function(){
  const esc64=v=>typeof esc==='function'?esc(String(v??'')):String(v??'');
  const attr64=v=>typeof attr==='function'?attr(String(v??'')):esc64(v);

/* v64 persona editor moved to public/js/collections.js */

  function getSummaryConfig64(c){
    c.summaryConfig=c.summaryConfig||{};
    const q=c.summaryConfig;
    q.mode=['off','auto','manual'].includes(q.mode)?q.mode:'off';
    q.body=String(q.body??c.summary??'');
    q.interval=Math.max(1,Number(q.interval)||10);
    q.context=Math.max(1,Number(q.context)||10);
    q.prompt=String(q.prompt??q.system??'[작성 규칙]\n1. 이어쓰기 원칙: 입력으로 주어진 【기존 요약】은 맥락과 형식을 참고하는 용도로만 읽고 절대 다시 출력하지 말 것. 새로 진행된 【요약 대상 대화】 로그만 동일한 형식으로 작성해 출력할 것(기존 본문 뒤에 자동으로 이어 붙음).\n2. 문체 및 압축 방식:\n• 어미(~했다, ~함), 조사(은/는/이/가/을/를), 부사·형용사 등 불필요한 수식어를 최대한 생략하고 명사·핵심 서술어 조합의 초압축 구문으로 작성할 것.\n• 같은 시간대 블록 내에서는 줄바꿈이나 마침표 없이 화살표(→)와 가운뎃점(·)만으로 사건을 촘촘하게 연결하고 띄어쓰기는 제외할 것(필요한 경우에만 쓸 것).\n3. 정보 밀도 및 보존 기준 (중요):\n• 단순 이동·표정·호흡 같은 자잘한 동작 묘사는 생략하고, 서사 진행, 사건의 인과관계, 관계 변화, 약속·조건, 주요 소품만 남길 것.\n• 일반적인 대화·카톡·농담·설명은 직접 인용하지 말고 핵심 의도나 행동으로 압축할 것(예: "차 빼주세요, 불쾌합니다"→차량 이동 요구 및 거절).\n• 캐릭터 관계·심리를 보여주는 결정적 대사·고백·복창 대사는 원문 그대로 인용할 것.\n4. 날짜 및 시간대 표기:\n• 날짜가 바뀔 때마다 맨 위에 M/D(요일) 형식으로 한 번만 표기할 것(날짜 정보가 없으면 기존 날짜 유지).\n• 시간대는 구체적 시각 대신 [새벽], [아침], [낮], [저녁], [밤]으로만 구분할 것.\n5. 기타: 장소·복장·자세·관계 정리·약속 목록·미해결 과제 등을 별도 항목이나 헤더로 분리해 출력하지 말고, 서사 흐름상 꼭 필요한 경우에만 타임라인 본문에 자연스럽게 녹여 쓸 것.\n6. 출력 형식: #타임라인 헤더나 기존 과거 내용, 인사말, 부연 설명, 메타 코멘트 없이 새로 추가될 타임라인 조각만 출력할 것.');
    const supported=(db.connections||[]).filter(x=>x&&x.provider==='OpenRouter'&&x.key&&x.model);
    if(!supported.some(x=>x.id===q.model))q.model=supported[0]?.id||'';
    return q;
  }
  window.__ujooGetSummaryConfig64=getSummaryConfig64;

  // Keep the existing four tabs, but render all summary controls in the actual Summary tab.
  const priorCharacterSettingFields64=window.characterSettingFields;
  window.characterSettingFields=function(c){
    if(settingTab==='요약'){
      const q=getSummaryConfig64(c);
      const modes=[['off','비활성화'],['auto','자동 모드'],['manual','수동 모드']];
      const options=(db.connections||[]).map(m=>{
        const supported=m?.provider==='OpenRouter'&&m.key&&m.model;
        return `<option value="${attr64(m.id)}" ${q.model===m.id?'selected':''} ${supported?'':'disabled'}>${esc64(m.name||m.model||'연결 이름 없음')} · ${esc64(m.model||'모델 미선택')}${supported?'':' (현재 요약 API 미지원)'}</option>`;
      }).join('');
      const fields=q.mode==='auto'?`<div class="v64-summary-grid">
          <div class="field"><label>간격 (N개 메시지마다 요약)</label><input id="v64SumInterval" type="number" min="1" max="10000" value="${q.interval}"></div>
          <div class="field"><label>컨텍스트 (포함할 메시지 수)</label><input id="v64SumContext" type="number" min="1" max="10000" value="${q.context}"></div>
        </div><p class="muted">사용자 메시지와 캐릭터 메시지를 각각 1개로 계산해요. 예: 간격 10이면 사용자 5개 + 캐릭터 5개가 쌓였을 때 최근 설정한 메시지 수를 요약해요.</p>`:
        q.mode==='manual'?`<div class="field"><label>포함할 메시지 수</label><input id="v64SumContext" type="number" min="1" max="10000" value="${q.context}"></div><p class="muted">요약 실행을 누르면 최근 입력한 개수만큼의 메시지를 요약해요.</p>`:
        `<p class="muted">요약 기능은 꺼져 있어요. 저장된 요약 본문과 설정은 유지됩니다.</p>`;
      return `<div class="v64-summary-settings">
        <div class="field"><label>요약 모드</label><div class="v64-summary-modes">${modes.map(([v,t])=>`<button type="button" class="${q.mode===v?'active':''}" onclick="v64SetSummaryMode('${c.id}','${v}')">${t}</button>`).join('')}</div></div>
        <div class="field"><label>요약 본문</label><textarea id="v64SumBody" class="v64-resizable" placeholder="생성된 요약이 여기에 저장됩니다.">${esc64(q.body)}</textarea></div>
        ${fields}
        <div class="field"><label>요약 모델</label><select id="v64SumModel">${options||'<option value="">연결된 모델이 없습니다.</option>'}</select><p class="muted">현재 서버에서 요약 API 호출을 지원하는 OpenRouter 연결을 선택할 수 있어요. 다른 제공자 연결은 서버 API 지원이 추가되기 전까지 선택할 수 없어요.</p></div>
        <div class="field"><label>요약 전용 프롬프트</label><textarea id="v64SumPrompt" class="v64-resizable" placeholder="요약을 어떤 기준과 형식으로 작성할지 지시하세요.">${esc64(q.prompt)}</textarea><p class="muted">이 프롬프트는 일반 채팅에는 전달하지 않고 요약 요청에만 전달합니다. 앱 설정의 프롬프트 삽입 순서에도 ‘요약 전용 프롬프트’ 항목으로 표시됩니다.</p></div>
        <div class="v64-summary-actions">${q.mode==='manual'?`<button type="button" class="secondary" onclick="v64RunSummaryFromTab('${c.id}')">요약 실행</button>`:''}<button type="button" class="primary" onclick="v64SaveSummaryFromTab('${c.id}')">요약 설정 저장</button></div>
      </div>`;
    }
    if(settingTab==='유저노트')return `<div class="field"><label>캐릭터 전용 유저노트</label><textarea id="csnote" class="v64-resizable" placeholder="이 캐릭터 대화에 적용할 유저노트">${esc64(c.note||'')}</textarea></div>`;
    return priorCharacterSettingFields64?.(c)||'';
  };

  function readSummaryTab64(c){
    const q=getSummaryConfig64(c);
    q.body=document.getElementById('v64SumBody')?.value??q.body;
    q.interval=Math.max(1,Number(document.getElementById('v64SumInterval')?.value)||q.interval);
    q.context=Math.max(1,Number(document.getElementById('v64SumContext')?.value)||q.context);
    q.model=document.getElementById('v64SumModel')?.value||q.model;
    q.prompt=document.getElementById('v64SumPrompt')?.value??q.prompt;
    c.summary=q.body;
    return q;
  }
  window.v64SetSummaryMode=function(id,mode){
    const c=(db.characters||[]).find(x=>x.id===id);if(!c)return;
    readSummaryTab64(c).mode=mode;
    const fields=document.getElementById('setfields');if(fields)fields.innerHTML=window.characterSettingFields(c);
  };
  window.v64SaveSummaryFromTab=async function(id){
    const c=(db.characters||[]).find(x=>x.id===id);if(!c)return;
    readSummaryTab64(c);
    await Promise.resolve(save());
    toast('요약 설정을 저장했어요.');
  };
  window.v64RunSummaryFromTab=async function(id){
    const c=(db.characters||[]).find(x=>x.id===id);if(!c)return;
    const q=readSummaryTab64(c);
    await Promise.resolve(save());
    const ch=(c.chats||[]).find(x=>x.id===activeChat)||[...(c.chats||[])].sort((a,b)=>(b.updated||0)-(a.updated||0))[0];
    if(!ch){toast('요약할 대화가 없어요.');return;}
    try{
      const result=await window.__ujooRunSummary(c,ch,true);
      const nextBody=(q.body||'').trim()?(q.body.trim()+'\n\n'+result.trim()):result.trim();q.body=nextBody;c.summary=nextBody;
      const body=document.getElementById('v64SumBody');if(body)body.value=result;
      toast('대화 요약을 생성했어요.');
    }catch(e){toast('요약 실패: '+(e?.message||'요약 모델을 확인해 주세요.'));}
  };

  // Summary mode is saved through the tab-specific handler; preserve existing persona/preset lock logic.
  const priorSaveCharacterSettings64=window.saveCharacterSettings;
  window.saveCharacterSettings=function(id){
    if(settingTab==='요약')return window.v64SaveSummaryFromTab(id);
    if(settingTab==='유저노트'){
      const c=(db.characters||[]).find(x=>x.id===id);if(!c)return;
      c.note=document.getElementById('csnote')?.value||'';
      save();closeModal();render();toast('유저노트를 저장했어요.');return;
    }
    return priorSaveCharacterSettings64?.(id);
  };

  // Ensure summaryPrompt remains visible in the global prompt-order editor.
  if(db.appSettings){
    db.appSettings.promptOrder=Array.isArray(db.appSettings.promptOrder)?db.appSettings.promptOrder:[];
    if(!db.appSettings.promptOrder.includes('summaryPrompt')){
      const at=db.appSettings.promptOrder.indexOf('summary');
      db.appSettings.promptOrder.splice(at>=0?at+1:db.appSettings.promptOrder.length,0,'summaryPrompt');
    }
  }
})(); /* v64 settings wrappers moved to public/js/settings.js */

(function(){
  const esc62=v=>typeof esc==='function'?esc(String(v??'')):String(v??'');
  const attr62=v=>typeof attr==='function'?attr(String(v??'')):esc62(v);
/* v62 persona collection moved to public/js/collections.js */

  function summaryConfig(c){
    c.summaryConfig=c.summaryConfig||{};const q=c.summaryConfig;
    if(!q.mode)q.mode='off';
    if(!q.body)q.body=c.summary||'';
    q.interval=Math.max(1,Number(q.interval)||10);
    q.context=Math.max(1,Number(q.context)||10);
    const supportedSummaryConnections=(db.connections||[]).filter(x=>x&&x.provider==='OpenRouter'&&x.key&&x.model);if(!supportedSummaryConnections.some(x=>x.id===q.model))q.model=supportedSummaryConnections[0]?.id||'';
    q.prompt=q.prompt||q.system||'[작성 규칙]\n1. 이어쓰기 원칙: 입력으로 주어진 【기존 요약】은 맥락과 형식을 참고하는 용도로만 읽고 절대 다시 출력하지 말 것. 새로 진행된 【요약 대상 대화】 로그만 동일한 형식으로 작성해 출력할 것(기존 본문 뒤에 자동으로 이어 붙음).\n2. 문체 및 압축 방식:\n• 어미(~했다, ~함), 조사(은/는/이/가/을/를), 부사·형용사 등 불필요한 수식어를 최대한 생략하고 명사·핵심 서술어 조합의 초압축 구문으로 작성할 것.\n• 같은 시간대 블록 내에서는 줄바꿈이나 마침표 없이 화살표(→)와 가운뎃점(·)만으로 사건을 촘촘하게 연결하고 띄어쓰기는 제외할 것(필요한 경우에만 쓸 것).\n3. 정보 밀도 및 보존 기준 (중요):\n• 단순 이동·표정·호흡 같은 자잘한 동작 묘사는 생략하고, 서사 진행, 사건의 인과관계, 관계 변화, 약속·조건, 주요 소품만 남길 것.\n• 일반적인 대화·카톡·농담·설명은 직접 인용하지 말고 핵심 의도나 행동으로 압축할 것(예: "차 빼주세요, 불쾌합니다"→차량 이동 요구 및 거절).\n• 캐릭터 관계·심리를 보여주는 결정적 대사·고백·복창 대사는 원문 그대로 인용할 것.\n4. 날짜 및 시간대 표기:\n• 날짜가 바뀔 때마다 맨 위에 M/D(요일) 형식으로 한 번만 표기할 것(날짜 정보가 없으면 기존 날짜 유지).\n• 시간대는 구체적 시각 대신 [새벽], [아침], [낮], [저녁], [밤]으로만 구분할 것.\n5. 기타: 장소·복장·자세·관계 정리·약속 목록·미해결 과제 등을 별도 항목이나 헤더로 분리해 출력하지 말고, 서사 흐름상 꼭 필요한 경우에만 타임라인 본문에 자연스럽게 녹여 쓸 것.\n6. 출력 형식: #타임라인 헤더나 기존 과거 내용, 인사말, 부연 설명, 메타 코멘트 없이 새로 추가될 타임라인 조각만 출력할 것.';
    q.lastMessageCount=Math.max(0,Number(q.lastMessageCount)||0);
    return q;
  }
  window.openCharSetting=function(id,kind){
    const c=(db.characters||[]).find(x=>x.id===id);if(!c)return;
    if(kind==='summary'){window.summarySettings(id);return;}
    const html=kind==='persona'?`<h2>페르소나</h2><div class="field"><label>페르소나 선택</label><select id="cspersona">${(db.personas||[]).map(p=>`<option value="${attr62(p.id)}" ${(c.personaLocked?c.personaId:c.personaId)===p.id?'selected':''}>${esc62(p.name)}</option>`).join('')||'<option value="">등록된 페르소나가 없습니다.</option>'}</select></div>`:kind==='note'?`<h2>유저노트</h2><div class="field"><label>캐릭터 전용 유저노트</label><textarea id="csnote" class="v62-grow-textarea">${esc62(c.note||'')}</textarea></div>`:`<h2>프리셋 설정</h2><div class="field"><label>연결할 프리셋</label><select id="cspreset">${(db.presets||[]).map(p=>`<option value="${attr62(p.id)}" ${c.preset===p.id?'selected':''}>${esc62(p.name)}</option>`).join('')||'<option value="">등록된 프리셋이 없습니다.</option>'}</select></div>`;
    openModal(`${html}<div class="modalfoot"><button class="secondary" onclick="characterSettings('${id}')">뒤로</button><button class="primary" onclick="saveCharSetting('${id}','${kind}')">저장</button></div>`);
    document.getElementById('modal')?.classList.add('v62-chat-settings-modal');
  };
  window.summarySettings=function(id){
    const c=(db.characters||[]).find(x=>x.id===id);if(!c)return;
    const q=summaryConfig(c);
    const modeButtons=[['off','비활성화'],['auto','자동 모드'],['manual','수동 모드']].map(([v,t])=>`<button type="button" class="${q.mode===v?'active':''}" onclick="setSummaryMode('${id}','${v}')">${t}</button>`).join('');
    const modeFields=q.mode==='auto'?`<div class="two"><div class="field"><label>간격 (N개 메시지마다 요약)</label><input id="sumInterval" type="number" min="1" value="${q.interval}"></div><div class="field"><label>컨텍스트 (포함할 메시지 수)</label><input id="sumContext" type="number" min="1" value="${q.context}"></div></div><p class="muted">사용자·캐릭터 메시지를 각각 1개로 계산해 지정한 메시지 수에 도달하면 자동 요약합니다.</p>`:q.mode==='manual'?`<div class="field"><label>포함할 메시지 수</label><input id="sumContext" type="number" min="1" value="${q.context}"></div>`:`<p class="muted">요약 기능이 비활성화되어 있습니다. 저장된 요약 본문은 유지됩니다.</p>`;
    openModal(`<h2>요약 설정</h2>
      <div class="settingtabs v62-summary-modes">${modeButtons}</div>
      <div class="field"><label>요약 본문</label><textarea id="sumBody" class="v62-grow-textarea">${esc62(q.body)}</textarea></div>
      ${modeFields}
      <div class="field"><label>요약 모델</label><select id="sumModel"><option value="" ${!q.model?"selected":""}>선택 안 함</option>${(db.connections||[]).filter(m=>m&&m.provider==='OpenRouter'&&m.key&&m.model).map(m=>`<option value="${attr62(m.id)}" ${q.model===m.id?'selected':''}>${esc62(m.name||m.model)} · ${esc62(m.model||'')}</option>`).join('')||'<option value="">사용 가능한 OpenRouter 연결이 없습니다.</option>'}</select><p class="muted">현재 우주챗 API 서버에서 요약 요청을 지원하는 OpenRouter 연결만 표시합니다.</p></div>
      <div class="field"><label>요약 전용 프롬프트</label><textarea id="sumPrompt" class="v62-grow-textarea">${esc62(q.prompt)}</textarea></div>
      <p class="muted">요약 전용 프롬프트는 일반 채팅에는 포함되지 않고, 선택한 요약 모델에 요약을 요청할 때만 전달됩니다.</p>
      <div class="modalfoot"><button class="secondary" onclick="characterSettings('${id}')">뒤로</button>${q.mode==='manual'?`<button class="secondary" onclick="saveSummary('${id}',true)">요약 실행</button>`:''}<button class="primary" onclick="saveSummary('${id}',false)">저장</button></div>`);
    document.getElementById('modal')?.classList.add('v62-chat-settings-modal');
  };
  window.setSummaryMode=function(id,mode){const c=(db.characters||[]).find(x=>x.id===id);if(!c)return;summaryConfig(c).mode=mode;summarySettings(id);};
  function readSummaryForm(c){const q=summaryConfig(c);q.body=document.getElementById('sumBody')?.value??q.body;q.interval=Math.max(1,Number(document.getElementById('sumInterval')?.value)||q.interval);q.context=Math.max(1,Number(document.getElementById('sumContext')?.value)||q.context);q.model=document.getElementById('sumModel')?.value??q.model;q.prompt=document.getElementById('sumPrompt')?.value??q.prompt;c.summary=q.body;return q;}
  window.saveSummary=async function(id,run){
    const c=(db.characters||[]).find(x=>x.id===id);if(!c)return;const q=readSummaryForm(c);await save();
    if(run){
      const chat=(c.chats||[]).find(x=>x.id===activeChat)||[...(c.chats||[])].sort((a,b)=>(b.updated||0)-(a.updated||0))[0];
      if(!chat){toast('요약할 대화가 없어요.');return;}
      try{await window.__ujooRunSummary(c,chat,true);}catch(e){toast('요약 실패: '+(e?.message||'알 수 없는 오류'));}
      return;
    }
    characterSettings(id);toast('요약 설정 저장 완료');
  };
  async function readSSE(response,onText){
    const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',out='';
    const parse=chunk=>{for(const line of chunk.split(/\r?\n/)){if(!line.startsWith('data:'))continue;const data=line.slice(5).trim();if(!data||data==='[DONE]')continue;let obj;try{obj=JSON.parse(data)}catch(_){continue;}if(obj.error)throw new Error(obj.error.message||'모델 스트리밍 오류');const delta=obj.choices?.[0]?.delta?.content;if(typeof delta==='string'){out+=delta;onText?.(out);}}};
    while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const chunks=buffer.split(/\r?\n\r?\n/);buffer=chunks.pop()||'';chunks.forEach(parse);}if(buffer.trim())parse(buffer);return out;
  }
  window.__ujooRunSummary=async function(c,ch,manual){
    const q=summaryConfig(c),connection=(db.connections||[]).find(x=>x.id===q.model);
    if(!connection)throw new Error('요약 모델을 선택해 주세요.');
    if(connection.provider!=='OpenRouter')throw new Error('현재 우주챗 서버에서 요약을 지원하는 연결은 OpenRouter입니다. 요약 모델에서 OpenRouter 연결을 선택해 주세요.');
    if(!connection.key)throw new Error('선택한 요약 모델에 API Key가 없습니다.');
    const messages=(ch.messages||[]).filter(m=>m&&m.text&&['user','ai','assistant'].includes(m.role));
    const count=Math.min(messages.length,Math.max(1,Number(q.context)||10));
    if(!count)throw new Error('요약할 메시지가 없습니다.');
    const selected=messages.slice(-count);
    const conversation=selected.map(m=>(m.role==='user'?'사용자':'캐릭터')+': '+m.text).join('\n\n');
    const configuredOrder=Array.isArray(db.appSettings?.promptOrder)?db.appSettings.promptOrder:[];
    const order=[...configuredOrder.filter(k=>['system','character','persona','usernote','summary','summaryPrompt','lorebook','preset','history'].includes(k))];
    if(!order.includes('summaryPrompt'))order.push('summaryPrompt');
    const summaryPrompt=q.prompt||'대화를 충실하게 요약하라.';
    // Only summaryPrompt is eligible for this request. Its position is retained in the shared order;
    // ordinary chat prompts and the normal chat summary body are intentionally not injected here.
    const systemParts=order.filter(k=>k==='summaryPrompt').map(()=>`【요약 전용 프롬프트】\n${summaryPrompt}`);
    const payload=[{role:'system',content:systemParts.join('\n\n')},{role:'user',content:'【요약 대상 대화 · 최근 '+count+'개 메시지】\n'+conversation+'\n\n【기존 요약】\n'+(q.body||'(없음)')+'\n\n위 【기존 요약】은 절대 다시 출력하지 말고, 【요약 대상 대화】의 새로운 사건만 기존 요약의 형식에 맞춰 이어서 추가할 내용만 출력하라.'}];
    const response=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({connectionId:connection.id,messages:payload,parameters:{max_tokens:Math.min(4096,Math.max(512,Number((db.presets||[]).find(p=>p.id===c.preset)?.max)||2048)),temperature:.3}})});
    if(!response.ok){let d={};try{d=await response.json()}catch(_){}throw new Error(d.error||`요약 요청 실패 (${response.status})`);}
    const result=(await readSSE(response)).trim();if(!result)throw new Error('요약 모델에서 빈 응답이 돌아왔어요.');
    const nextBody=(q.body||'').trim()?(q.body.trim()+'\n\n'+result.trim()):result.trim();q.body=nextBody;c.summary=nextBody;q.lastMessageCount=messages.length;q.lastRunAt=Date.now();await save();
    if(activeChat===ch.id){toast('대화 요약을 갱신했어요.');}
    return result;
  };
  window.__ujooMaybeAutoSummary=async function(c,ch){
    const q=summaryConfig(c);if(q.mode!=='auto')return;
    const count=(ch.messages||[]).filter(m=>m&&m.text&&['user','ai','assistant'].includes(m.role)).length;
    if(count-q.lastMessageCount<Math.max(1,Number(q.interval)||10))return;
    try{await window.__ujooRunSummary(c,ch,false);}catch(e){toast('자동 요약 실패: '+(e?.message||'요약 모델을 확인해 주세요.'));}
  };

  /* dead summaryPrompt settings override removed (handled by settings.js) */

  // Build actual API messages with the same section titles shown in prompt preview.
/* dead v64 __ujooBuildPrompt removed (handled by prompt.js) */


})();

(function(){
  const e=v=>typeof esc==='function'?esc(String(v??'')):String(v??'');
  const a=v=>typeof attr==='function'?attr(String(v??'')):e(v);
  const getChar=id=>(db.characters||[]).find(x=>x.id===id);
  const getPersona=id=>(db.personas||[]).find(x=>x.id===id);

/* v65 persona editor moved to public/js/collections.js */

  // Four character settings only get a common fixed viewport. All other modals remain naturally sized and scrollable.
  const oldOpenCharSetting=window.openCharSetting;
  window.openCharSetting=function(id,kind){
    const result=oldOpenCharSetting?.(id,kind);
    const modal=document.getElementById('modal');
    if(modal)modal.classList.add('v65-four-settings');
    return result;
  };

  function summaryConfig(c){
    c.summaryConfig=c.summaryConfig||{};
    const q=c.summaryConfig;
    q.mode=['off','auto','manual'].includes(q.mode)?q.mode:'off';
    q.body=String(q.body??c.summary??'');
    q.interval=Math.max(1,Number(q.interval)||10);
    q.context=Math.max(1,Number(q.context)||10);
    q.prompt=String(q.prompt??q.system??'[작성 규칙]\n1. 이어쓰기 원칙: 입력으로 주어진 【기존 요약】은 맥락과 형식을 참고하는 용도로만 읽고 절대 다시 출력하지 말 것. 새로 진행된 【요약 대상 대화】 로그만 동일한 형식으로 작성해 출력할 것(기존 본문 뒤에 자동으로 이어 붙음).\n2. 문체 및 압축 방식:\n• 어미(~했다, ~함), 조사(은/는/이/가/을/를), 부사·형용사 등 불필요한 수식어를 최대한 생략하고 명사·핵심 서술어 조합의 초압축 구문으로 작성할 것.\n• 같은 시간대 블록 내에서는 줄바꿈이나 마침표 없이 화살표(→)와 가운뎃점(·)만으로 사건을 촘촘하게 연결하고 띄어쓰기는 제외할 것(필요한 경우에만 쓸 것).\n3. 정보 밀도 및 보존 기준 (중요):\n• 단순 이동·표정·호흡 같은 자잘한 동작 묘사는 생략하고, 서사 진행, 사건의 인과관계, 관계 변화, 약속·조건, 주요 소품만 남길 것.\n• 일반적인 대화·카톡·농담·설명은 직접 인용하지 말고 핵심 의도나 행동으로 압축할 것(예: "차 빼주세요, 불쾌합니다"→차량 이동 요구 및 거절).\n• 캐릭터 관계·심리를 보여주는 결정적 대사·고백·복창 대사는 원문 그대로 인용할 것.\n4. 날짜 및 시간대 표기:\n• 날짜가 바뀔 때마다 맨 위에 M/D(요일) 형식으로 한 번만 표기할 것(날짜 정보가 없으면 기존 날짜 유지).\n• 시간대는 구체적 시각 대신 [새벽], [아침], [낮], [저녁], [밤]으로만 구분할 것.\n5. 기타: 장소·복장·자세·관계 정리·약속 목록·미해결 과제 등을 별도 항목이나 헤더로 분리해 출력하지 말고, 서사 흐름상 꼭 필요한 경우에만 타임라인 본문에 자연스럽게 녹여 쓸 것.\n6. 출력 형식: #타임라인 헤더나 기존 과거 내용, 인사말, 부연 설명, 메타 코멘트 없이 새로 추가될 타임라인 조각만 출력할 것.');
    const supported=(db.connections||[]).filter(x=>x&&x.provider==='OpenRouter'&&x.key&&x.model);
    if(!supported.some(x=>x.id===q.model))q.model=supported[0]?.id||'';
    return q;
  }
  function readSummary(c){
    const q=summaryConfig(c);
    q.body=document.getElementById('v65SumBody')?.value??q.body;
    q.interval=Math.max(1,Number(document.getElementById('v65SumInterval')?.value)||q.interval);
    q.context=Math.max(1,Number(document.getElementById('v65SumContext')?.value)||q.context);
    q.model=document.getElementById('v65SumModel')?.value||q.model;
    q.prompt=document.getElementById('v65SumPrompt')?.value??q.prompt;
    c.summary=q.body;
    return q;
  }
  function summaryFields(c){
    const q=summaryConfig(c);
    const modes=[['off','비활성화'],['auto','자동 모드'],['manual','수동 모드']];
    const modeBody=q.mode==='auto'
      ? `<div class="v65-summary-grid">
           <div class="field"><label>간격 (N개 메시지마다 요약)</label><input id="v65SumInterval" type="number" min="1" value="${q.interval}"></div>
           <div class="field"><label>컨텍스트 (포함할 메시지 수)</label><input id="v65SumContext" type="number" min="1" value="${q.context}"></div>
         </div><p class="muted">사용자 메시지와 캐릭터 메시지를 각각 1개로 계산해요. 예를 들어 간격 10이면 사용자 5개와 캐릭터 5개가 쌓였을 때 실행돼요.</p>`
      : q.mode==='manual'
        ? `<div class="field"><label>포함할 메시지 수</label><input id="v65SumContext" type="number" min="1" value="${q.context}"></div><p class="muted">최근 지정한 메시지 수를 대상으로 수동 요약해요.</p>`
        : `<p class="muted">요약 기능이 비활성화되어 있어요. 저장된 요약 본문은 유지돼요.</p>`;
    const connections=(db.connections||[]).filter(x=>x&&x.provider==='OpenRouter'&&x.key&&x.model);
    return `<div class="v65-summary-content">
      <div class="field"><label>요약 모드</label><div class="v65-summary-modes">${modes.map(([v,t])=>`<button type="button" class="${q.mode===v?'active':''}" onclick="v65ChangeSummaryMode('${c.id}','${v}')">${t}</button>`).join('')}</div></div>
      <div class="field"><label>요약 본문</label><textarea id="v65SumBody" class="v65-resizable" placeholder="생성된 요약이 여기에 저장됩니다.">${e(q.body)}</textarea></div>
      ${modeBody}
      <div class="field"><label>요약 모델</label><select id="v65SumModel">${connections.map(m=>`<option value="${a(m.id)}" ${q.model===m.id?'selected':''}>${e(m.name||m.model)} · ${e(m.model)}</option>`).join('')||'<option value="">사용 가능한 OpenRouter 연결이 없습니다.</option>'}</select><p class="muted">현재 서버에서 지원하는 OpenRouter 연결만 표시해요.</p></div>
      <div class="field"><label>요약 전용 프롬프트</label><textarea id="v65SumPrompt" class="v65-resizable" placeholder="요약을 어떤 기준과 형식으로 작성할지 지시하세요.">${e(q.prompt)}</textarea><p class="muted">일반 채팅에는 전달하지 않고 요약 요청에만 적용돼요.</p></div>
      <div class="v65-summary-actions">${q.mode==='manual'?`<button type="button" class="secondary" onclick="v65RunSummary('${c.id}')">수동 요약 실행</button>`:''}<button type="button" class="primary" onclick="v65SaveSummary('${c.id}')">저장</button></div>
    </div>`;
  }
  window.summarySettings=function(id){
    const c=getChar(id);if(!c)return;
    openModal(`<h2>요약 설정</h2>${summaryFields(c)}<div class="modalfoot"><button class="secondary" onclick="characterSettings('${id}')">뒤로</button><button class="primary" onclick="v65SaveSummary('${id}',true)">저장</button></div>`);
    document.getElementById('modal')?.classList.add('v65-four-settings');
  };
  window.v65ChangeSummaryMode=function(id,mode){
    const c=getChar(id);if(!c)return;
    readSummary(c).mode=mode;
    const modal=document.getElementById('modal');
    if(!modal)return;
    modal.innerHTML=`<h2>요약 설정</h2>${summaryFields(c)}<div class="modalfoot"><button class="secondary" onclick="characterSettings('${id}')">뒤로</button><button class="primary" onclick="v65SaveSummary('${id}',true)">저장</button></div>`;
    modal.classList.add('v65-four-settings');
  };
  window.v65SaveSummary=async function(id,returnToSettings){
    const c=getChar(id);if(!c)return;
    readSummary(c);
    await Promise.resolve(save());
    if(returnToSettings){characterSettings(id);toast('요약 설정을 저장했어요.');}
    else toast('요약 설정을 저장했어요.');
  };
  window.v65RunSummary=async function(id){
    const c=getChar(id);if(!c)return;
    const q=readSummary(c);await Promise.resolve(save());
    const ch=(c.chats||[]).find(x=>x.id===activeChat)||[...(c.chats||[])].sort((a,b)=>(b.updated||0)-(a.updated||0))[0];
    if(!ch){toast('요약할 대화가 없어요.');return;}
    try{
      const result=await window.__ujooRunSummary(c,ch,true);
      const nextBody=(q.body||'').trim()?(q.body.trim()+'\n\n'+result.trim()):result.trim();q.body=nextBody;c.summary=nextBody;
      const body=document.getElementById('v65SumBody');if(body)body.value=result;
      toast('요약을 생성했어요.');
    }catch(err){toast('요약 실패: '+(err?.message||'모델 연결을 확인해 주세요.'));}
  };

  // Ensure summary-only prompt remains a reorderable entry.
  if(db.appSettings){
    db.appSettings.promptOrder=Array.isArray(db.appSettings.promptOrder)?db.appSettings.promptOrder:[];
    if(!db.appSettings.promptOrder.includes('summaryPrompt')){
      const i=db.appSettings.promptOrder.indexOf('summary');
      db.appSettings.promptOrder.splice(i>=0?i+1:db.appSettings.promptOrder.length,0,'summaryPrompt');
    }
  }


})();

/* v66/v67 character settings & summary toolbar button moved to public/js/settings.js */

/* Modal class cleanup (preserved from v69; legacy v68/v69 summary backup code removed) */
(function(){
  const clearModalClasses=()=>{
    const modal=document.getElementById('modal'),bg=document.getElementById('modalbg');
    modal?.classList.remove('v67-summary-fullscreen','v68-summary-screen','v67-character-settings','v67-note-expanded');
    modal?.style.removeProperty('--v67-note-extra');
    bg?.classList.remove('v67-summary-overlay');
  };
  const prevOpen=window.openModal;
  window.openModal=function(content){clearModalClasses();return prevOpen?.(content);};
  const prevClose=window.closeModal;
  window.closeModal=function(){clearModalClasses();return prevClose?.();};
})();

/* ui-patch top bar & scroll nav moved to public/js/chat-scroll.js */

/* 우주챗 v85/v102/v103 통합 - 페르소나/캐릭터 이미지 삭제 단일 로직 (저장 시에만 반영, 취소 시 원본 유지) */
(function () {


  function clearImageFields(obj) {
    if (!obj) return;
    obj.image = "";
    delete obj.avatar;
    delete obj.icon;
    delete obj.photo;
    delete obj.img;
  }

  function patchImageModal() {
    const modal = document.getElementById("modal");
    if (!modal) return;
    const title = modal.querySelector("h2")?.textContent || "";

    // 1. 페르소나 추가/편집 모달
    if (title.includes("페르소나")) {
      const prev = modal.querySelector("#personaImagePreview");
      if (prev && !prev.querySelector("img")) prev.innerHTML = "";
      const fileInput = modal.querySelector('#personaImageFile, input[type="file"]');
      if (fileInput && !modal.querySelector("#ujooPersonaImgDel")) {
        fileInput.addEventListener("change", () => {
          setTimeout(() => {
            const pEl = modal.querySelector("#personaImagePreview");
            if (pEl && pEl.querySelector("img")) pEl.style.display = "flex";
          }, 0);
        });

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.id = "ujooPersonaImgDel";
        delBtn.className = "ujoo-img-del-btn";
        delBtn.textContent = "이미지 삭제";
        delBtn.addEventListener("click", () => {
          fileInput.value = "";
          const hidden = modal.querySelector("#ipersonaImage");
          if (hidden) hidden.value = "";
          if (prev) prev.innerHTML = "";
          if (typeof toast === "function") toast("이미지를 삭제했어요. 저장하면 반영돼요.");
        });
        fileInput.parentElement?.appendChild(delBtn);
      }
    }

    // 2. 캐릭터 제작/편집 모달 (기본 정보 탭에서만 대표 이미지 삭제 버튼 추가)
    if (title.includes("캐릭터")) {
      const fileInput = modal.querySelector('#cimagefile');
      if (fileInput && !modal.querySelector("#ujooCharImgDel")) {
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.id = "ujooCharImgDel";
        delBtn.className = "ujoo-img-del-btn";
        delBtn.textContent = "이미지 삭제";
        delBtn.addEventListener("click", () => {
          fileInput.value = "";
          const hidden = modal.querySelector("#cimage");
          if (hidden) hidden.value = "";
          const preview = modal.querySelector("#imagepreview");
          if (preview) preview.innerHTML = "";
          if (window._editChar) clearImageFields(window._editChar);
          if (typeof toast === "function") toast("이미지를 삭제했어요. 저장하면 반영돼요.");
        });
        fileInput.parentElement?.appendChild(delBtn);
      }
    }
  }

  const origOpenModal = window.openModal;
  if (typeof origOpenModal === "function") {
    window.openModal = function () {
      const res = origOpenModal.apply(this, arguments);
      patchImageModal();
      return res;
    };
  }
  const origRender = window.render;
  if (typeof origRender === "function") {
    window.render = function () {
      const res = origRender.apply(this, arguments);
      const pPrev = document.getElementById("personaImagePreview");
      if (pPrev && !pPrev.querySelector("img")) pPrev.innerHTML = "";
      return res;
    };
  }
})();

/* v86 scroll restore & * button moved to public/js/chat-scroll.js */

/* v90/v98 display regex & widget engine moved to public/regex-engine.js */

/* 우주챗 v101 추가 패치 - 상단 우주챗 텍스트 왼쪽에 로고(logo.png) 삽입 */
(function () {
  function injectTopLogo() {
    if (document.querySelector(".ujoo-top-logo")) return;
    // 상단 헤더/브랜드 영역에서 "우주챗" 텍스트를 가진 요소 탐색
    const candidates = document.querySelectorAll("header, .topbar, .brand, .logo, nav, h1, h2, div, span, a");
    for (const el of candidates) {
      if (el.children.length > 2) continue;
      const txt = (el.textContent || "").trim();
      if (txt === "우주챗") {
        const img = document.createElement("img");
        img.src = "/logo.png?v=202612222";
        img.alt = "우주챗";
        img.className = "ujoo-top-logo";
        img.style.cssText = "width:34px;height:34px;object-fit:contain;vertical-align:middle;margin-right:5px;transform:translateY(-2px);display:inline-block;flex-shrink:0;";
        el.style.display = el.style.display || "inline-flex";
        el.style.alignItems = "center";
        el.insertBefore(img, el.firstChild);
        break;
      }
    }
  }

  injectTopLogo();
  const origRenderLogo = window.render;
  if (typeof origRenderLogo === "function" && !window.__ujooLogoWrapped) {
    window.__ujooLogoWrapped = true;
    window.render = function () {
      const res = origRenderLogo.apply(this, arguments);
      injectTopLogo();
      return res;
    };
  }
})();



/* 우주챗 v105 추가 패치 - 캐릭터 목록 전용 정렬 (최근 대화 고정 / 이름·생성 날짜 3단계 토글) */
(function () {
  const SORT_KEY = "ujoo_char_sort";
  const DIR_KEY = "ujoo_char_sort_dir";
  let currentSort = localStorage.getItem(SORT_KEY) || "recent";
  let currentDir = localStorage.getItem(DIR_KEY) || "desc";

  if (currentSort === "recent") currentDir = "desc";

  function getLastChatTime(c) {
    if (!c || !Array.isArray(c.chats) || c.chats.length === 0) return 0;
    let max = 0;
    for (const ch of c.chats) {
      const t = typeof window.__ujooGetChatLastOutputTime === "function"
        ? window.__ujooGetChatLastOutputTime(ch)
        : Number(ch?.updated || ch?.created || 0);
      if (t > max) max = t;
    }
    return max;
  }

  function getCreatedTime(c) {
    if (!c) return 0;
    if (c.created) return Number(c.created) || 0;
    const m = String(c.id || "").match(/(\d{10,13})/);
    return m ? Number(m[1]) : 0;
  }

  function isCharacterListView() {
    if (document.body.classList.contains("chat-mode")) return false;
    if (typeof activeChat !== "undefined" && activeChat) return false;
    if (typeof selectedChar !== "undefined" && selectedChar) return false;
    const main = document.querySelector("#main");
    if (!main) return false;
    const headingText = (main.querySelector(".heading")?.textContent || "").trim();
    if (headingText && !headingText.includes("캐릭터")) return false;
    return !!headingText;
  }

  function sortCharactersList(list) {
    const arr = Array.isArray(list) ? [...list] : [];
    const sign = currentDir === "asc" ? 1 : -1;
    return arr.sort((a, b) => {
      if (currentSort === "recent") {
        const diff = getLastChatTime(b) - getLastChatTime(a);
        if (diff !== 0) return diff;
        return String(a?.name || "").localeCompare(String(b?.name || ""), "ko");
      }
      let diff = 0;
      if (currentSort === "name") {
        diff = String(a?.name || "").localeCompare(String(b?.name || ""), "ko");
      } else if (currentSort === "created") {
        diff = getCreatedTime(a) - getCreatedTime(b);
      }
      return diff * sign;
    });
  }

  // Non-destructive sort: wrap drawChars so db.characters is never mutated in-place
  if (typeof window.drawChars === "function" && !window.__ujooDrawCharsSortWrapped) {
    window.__ujooDrawCharsSortWrapped = true;
    const origDrawChars = window.drawChars;
    window.drawChars = function (list) {
      return origDrawChars.call(this, sortCharactersList(list));
    };
  }

  window.__ujooSetCharSort = function (mode) {
    if (mode === "recent") {
      // 최근 대화는 항상 최신순 고정
      currentSort = "recent";
      currentDir = "desc";
    } else if (currentSort === mode) {
      if (currentDir === "asc") {
        // 2번째 클릭: 내림차순
        currentDir = "desc";
      } else {
        // 3번째 클릭: 기본(최근 대화)으로 복귀
        currentSort = "recent";
        currentDir = "desc";
      }
    } else {
      // 1번째 클릭: 오름차순
      currentSort = mode;
      currentDir = "asc";
    }
    localStorage.setItem(SORT_KEY, currentSort);
    localStorage.setItem(DIR_KEY, currentDir);
    if (typeof render === "function") render();
  };

  function injectSortBar() {
    const oldBar = document.querySelector("#ujoo-char-sort-bar");
    if (!isCharacterListView()) {
      if (oldBar) oldBar.remove();
      return;
    }
    if (oldBar) oldBar.remove();

    const main = document.querySelector("#main");
    const heading = main?.querySelector(".heading");
    if (!heading) return;

    const bar = document.createElement("div");
    bar.id = "ujoo-char-sort-bar";
    bar.style.cssText = "display:flex;gap:6px;margin:10px 0 12px;align-items:center;";
    const opts = [
      ["recent", "최근 대화"],
      ["name", "이름"],
      ["created", "생성 날짜"],
    ];
    bar.innerHTML = opts.map(([val, label]) => {
      const active = currentSort === val;
      const arrow = (active && val !== "recent") ? (currentDir === "asc" ? " ↑" : " ↓") : "";
      const bg = active ? "#3a2d5c" : "#1b1a24";
      const border = active ? "#a379f6" : "#393744";
      const color = active ? "#ffffff" : "#aaa8b7";
      return `<button type="button" onclick="window.__ujooSetCharSort('${val}')" style="padding:6px 12px;border-radius:999px;border:1px solid ${border};background:${bg};color:${color};font-size:12px;cursor:pointer;">${label}${arrow}</button>`;
    }).join("");

    heading.insertAdjacentElement("afterend", bar);
  }

  const origRenderV105 = window.render;
  if (typeof origRenderV105 === "function" && !window.__ujooCharSortV105Wrapped) {
    window.__ujooCharSortV105Wrapped = true;
    window.render = function () {
      const res = origRenderV105.apply(this, arguments);
      injectSortBar();
      return res;
    };
  }
  injectSortBar();
})();

/* 우주챗 v106 추가 패치 - 캐릭터 편집창 상단 탭(#charEditorTabs) 한 줄 좌우 스크롤 복구 */
(function () {
  if (document.getElementById("ujoo-char-editor-tabs-fix")) return;

})();

(function(){

})();
