const Dashboard=(()=>{
  "use strict";
  const root=document.getElementById("dashboard");
  const q=selector=>root.querySelector(selector);
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  let lang="en", account, save, request, prefs, key, editing=false, state="", board, resets, tools=[], persistError=false;
  let nextUpdate=0, draft="", period="daily";
  const t=(ru,en)=>lang==="ru"?ru:en;
  const title=id=>({daily:t("Сегодня","Today"),weekly:t("На неделе","This week"),other:t("Что накопилось","Collections")})[id];
  const format=ms=>ms?new Date(ms).toLocaleString(lang,{dateStyle:"short",timeStyle:"short"}):"—";
  const checked=v=>v?"checked":"";
  const link=id=>tools.find(tool=>tool.id===id);
  const icon=id=>{
    const i=DashboardIcons[id];
    return Number.isInteger(i)?`<i class="db-icon" aria-hidden="true" style="background-position:-${i%32*36}px -${Math.floor(i/32)*36}px"></i>`:'<i class="db-own" aria-hidden="true">✦</i>';
  };
  function loadPrefs(nickname){
    const who=ToolboxProfile.key(save,nickname);
    const storage=who?"tb-dashboard-v1:"+who:null;
    if(prefs && storage===key)return;
    key=storage;persistError=false;editing=false;draft="";period="daily";
    let old;
    try{if(key)old=JSON.parse(localStorage.getItem(key))}catch{}
    prefs=Board.read(old);
  }
  function remember(){
    if(!key)return;
    try{localStorage.setItem(key,JSON.stringify(prefs));persistError=false}catch{persistError=true}
  }
  function timer(id,now){
    const ts=resets[id];
    return `<div class="db-timer">
      <span>${id==="daily"?t("До сброса дня","Daily reset"):t("До сброса недели","Weekly reset")}</span>
      <b data-clock="${id}">${Board.countdown(ts,now,lang)}</b><small>${ts?format(ts):t("Нет таймера в сейве","Timer unavailable")}</small></div>`;
  }
  function row(r){
    const {id,done,manual,completed,hidden,pinned,resetAt}=r, target=link(r.tool);
    const status=manual?t("Отмечено вручную","Manually checked"):done?
      t("По сохранению","From save"):t("Отметить вручную","Mark as done");
    const mark=`<label class="db-check" title="${status}"><input type="checkbox" data-mark="${id}" aria-label="${esc(r.title+" · "+status)}" ${checked(completed)} ${done?"disabled":""}></label>`;
    const tool=target?`<a href="#${target.id}" class="db-open" title="${esc(target[lang].name)}" aria-label="${esc(target[lang].name)}">↗</a>`:"";
    const ownReset=resetAt && resetAt!==resets[r.period] && r.period!=="other";
    const note=r.stale?t("После сброса нужны свежие данные","Refresh after reset"):
      r.custom?t("Моя задача","Custom reminder"):r.detail;
    const caption=[manual?t("Вручную","Manual"):"",ownReset?t("Сброс ","Reset ")+format(resetAt):""].filter(Boolean).join(" · ");
    const action=(key,label,char,active=false)=>`<button data-${key}="${id}" class="db-action" title="${label}" aria-label="${esc(label+" · "+r.title)}" aria-pressed="${active}">${char}</button>`;
    const edit=editing?`<div class="db-actions">
      ${action("pin",pinned?t("Открепить","Unpin"):t("Закрепить","Pin"),pinned?"★":"☆",pinned)}
      ${action("hide",hidden?t("Показать","Show"):t("Скрыть","Hide"),hidden?t("Показать","Show"):t("Скрыть","Hide"),hidden)}
      ${r.custom?action("remove",t("Удалить","Delete"),"×"):""}</div>`:"";
    return `<div class="db-row ${completed?"db-done":""} ${hidden?"db-hidden":""}" data-id="${id}">
      ${editing?"":mark}${icon(id)}
      <div class="db-copy"><strong>${pinned?'<span class="db-star">★ </span>':""}${esc(r.title)}</strong>
        <span class="${r.stale?"db-stale":""}">${esc(note||"")}</span>
        ${caption?`<small>${esc(caption)}</small>`:""}</div>
      ${editing?edit:tool}</div>`;
  }
  function group(id){
    const {rows,total,done}=board.groups[id];
    if(!total && !rows.length)return "";
    return `<section class="db-group">
      <header><h3>${title(id)}</h3><span>${done} / ${total}</span><progress max="${total||1}" value="${done}" aria-label="${title(id)}"></progress></header>
      ${rows.map(row).join("") || `<div class="db-clear">✓ ${t("Всё готово","All clear")}</div>`}</section>`;
  }
  const option=(id,label)=>`<label><input type="checkbox" data-option="${id}" ${checked(prefs[id])}>${label}</label>`;
  function settings(){
    return `<div class="db-settings">
      <div class="db-controls">${option("weeklyFirst",t("Сначала неделя","Week first"))}
        ${option("compact",t("Компактный вид","Compact view"))}
        <button data-defaults>${t("Вернуть вид по умолчанию","Reset layout")}</button></div>
      <p>${t("Звезда поднимает задачу в её разделе. Видны и скрытые пункты. Свои задачи повторяются после игрового сброса.","Stars bring tasks to the top of their section. Hidden tasks appear here too. Your reminders repeat at the game reset.")}</p>
      <form class="db-new">
        <input id="dbDraft" aria-label="${t("Моя задача","Custom reminder")}" placeholder="${t("Добавить свою задачу…","Add a reminder…")}" maxlength="100" required value="${esc(draft)}">
        <select id="dbPeriod" aria-label="${t("Период","Frequency")}">
          <option value="daily">${t("Ежедневно","Daily")}</option><option value="weekly" ${period==="weekly"?"selected":""}>${t("Еженедельно","Weekly")}</option>
        </select><button class="db-add">${t("Добавить","Add")}</button>
      </form></div>`;
  }
  function draw(){
    const focused=root.contains(document.activeElement)?document.activeElement:null;
    const focusId=focused?.id;
    const attr=focused && Object.keys(focused.dataset)[0];
    const start=focused?.selectionStart,end=focused?.selectionEnd;
    if(!save){
      const loading=state==="loading";
      root.innerHTML=state?`<div class="status" role="status">${loading?t("Загружаю профиль…","Loading profile…"):
        t("Не удалось прочитать профиль. Проверьте ник или загрузите полный JSON.","Cannot read the profile. Check the username or load a full save.")}
        ${!loading && account?.nick?`<button class="ghost" data-retry>${t("Повторить","Retry")}</button>`:""}</div>`:"";
      return;
    }
    const now=Date.now();
    resets=Reminders.resets(save,now);
    const rules=Reminders.evaluate(save,now,lang);
    board=Board.model(rules,resets,prefs,now,editing);
    nextUpdate=Math.min(now+60000,...board.all.map(r=>r.until).filter(x=>x>now),...Object.values(prefs.marks).filter(x=>x>now),
      ...[resets.daily,resets.weekly].filter(x=>x>now));
    const total=board.active.length;
    const count=ToolboxProfile.players(save,lang).length;
    const source=account.cloud?"Google":account.nick?esc(account.nick):"JSON";
    const stamp=resets.snapshot?format(resets.snapshot):t("дата неизвестна","date unknown");
    const stale=board.active.some(r=>r.stale);
    const order=prefs.weeklyFirst?["weekly","daily"]:["daily","weekly"];
    const message=t("Сохранение устарело для части задач. Обновите его, чтобы проверить прогресс после сброса.","Some tasks have reset since this save. Refresh the save for current progress.");
    root.classList.toggle("db-compact",prefs.compact);
    root.innerHTML=`<section class="db-summary">
        <div class="db-title"><h1>${t("Ежедневник","Dashboard")}</h1>
          <div>${source} · ${count} ${t("перс.","characters")} · ${t("Сейв","Save")} ${stamp}</div>
          <div class="db-shortcuts"><a href="#characters/gear">${t("Снаряжение","Gear")} ↗</a><a href="#characters/cards">${t("Карты","Cards")} ↗</a>
          <a href="#account">${t("Развитие аккаунта","Account Advisor")} ↗</a></div>
        </div>${timer("daily",now)}${timer("weekly",now)}
      </section>
      <div class="db-controls db-toolbar">
        <strong>${t("Выполнено","Complete")} · ${board.done} / ${total}</strong>
        ${editing?"":option("hideDone",t("Скрыть готовые","Hide completed"))}
        <button id="dbSettings" aria-pressed="${editing}">${editing?t("Готово","Done"):t("Настроить","Customize")}</button>
      </div>
      ${editing?settings():""}
      ${stale?`<p class="db-warning">${message}</p>`:""}
      ${!key||persistError?`<p class="db-warning">${t("Настройки действуют до закрытия страницы. Проверьте имена персонажей и доступ к хранилищу браузера.","Preferences are temporary. Check that the character names and browser storage are available.")}</p>`:""}
      ${!total && !(editing && board.all.length)?`<div class="status">${board.all.length?t("Все задачи скрыты. Откройте настройки, чтобы вернуть их.","All tasks hidden. Use Customize to bring them back."):t("Нет данных о заданиях. В настройках можно добавить свои.","No task data found. Add your own reminders in Customize.")}</div>`:
        `<div class="db-columns ${prefs.weeklyFirst?"db-reversed":""}">${order.map(id=>`<div>${group(id)}${id==="weekly"?group("other"):""}</div>`).join("")}</div>`}
      <p class="note">${t("Отметки из сейва обновляются автоматически. Свои галочки можно снять вручную. Они действуют до сброса задачи или до следующего игрового дня для накоплений. Изменения остаются в браузере.",
         "Save-based checks update automatically. Manual checks can be undone and expire at reset, or at the next daily reset for collections. Changes stay in your browser.")}</p>`;
    const replacement=focusId?q("#"+focusId):attr?q('[data-'+attr+'="'+focused.dataset[attr]+'"]'):null;
    if(replacement){
      replacement.focus({preventScroll:true});
      if(start!=null)replacement.setSelectionRange(start,end);
    }
  }
  function commit(){remember();draw()}
  root.oninput=e=>{if(e.target.id==="dbDraft")draft=e.target.value};
  root.onchange=e=>{
    const input=e.target,{mark,option}=input.dataset;
    if(input.id==="dbPeriod"){period=input.value;return}
    if(option)prefs[option]=input.checked;
    else if(mark){
      const row=board.all.find(r=>r.id===mark);
      if(!input.checked)delete prefs.marks[mark];
      else if(row && !row.done)prefs.marks[mark]=row.until||Date.now()+(row.period==="weekly"?7:1)*86400000;
    }else return;
    commit();
  };
  root.onsubmit=e=>{
    e.preventDefault();
    if(!draft.trim())return;
    const id="local-"+Date.now();
    prefs.tasks.push({id,title:draft.trim(),period});
    draft="";commit();
    q('[data-id="'+id+'"]')?.scrollIntoView({block:"nearest"});
  };
  root.onclick=e=>{
    const button=e.target.closest("button");
    if(!button)return;
    const {hide,pin,remove,defaults,retry}=button.dataset;
    if(retry!=null){const last=account;account=null;update(last,lang,tools);return}
    if(button.id==="dbSettings"){editing=!editing;draw();return}
    if(defaults!=null){prefs={...Board.read(),tasks:prefs.tasks,marks:prefs.marks}}
    else if(hide||pin){
      const field=hide?"hidden":"pinned", id=hide||pin;
      prefs[field]=prefs[field].includes(id)?prefs[field].filter(x=>x!==id):[...prefs[field],id];
    }else if(remove){
      prefs.tasks=prefs.tasks.filter(task=>task.id!==remove);
      for(const field of ["hidden","pinned"])prefs[field]=prefs[field].filter(id=>id!==remove);
      delete prefs.marks[remove];
    }else return;
    commit();
  };
  function tick(){
    if(!save || !root.getClientRects().length || document.hidden)return;
    const now=Date.now();
    if(now>=nextUpdate){draw();return}
    for(const el of root.querySelectorAll("[data-clock]"))el.textContent=Board.countdown(resets[el.dataset.clock],now,lang);
  }
  setInterval(tick,1000);
  document.addEventListener("visibilitychange",tick);
  function update(next,locale,catalog){
    lang=locale;tools=catalog;
    if(next===account){draw();return}
    request?.abort();
    if(!next?.cloud || !account?.cloud){prefs=null;key=null;editing=false;draft=""}
    account=next;save=null;board=null;state="";
    if(!account){draw();return}
    if(next.nick){
      const controller=request=new AbortController();
      state="loading";draw();
      ToolboxProfile.fetchProfile(next.nick,controller.signal).then(data=>{
        if(controller.signal.aborted)return;
        save=data;loadPrefs(next.nick);state="";draw();
      }).catch(()=>{if(!controller.signal.aborted){save=null;state="error";draw()}});
    }else{
      try{save=ToolboxProfile.parse(next.raw);loadPrefs()}catch{state="error"}
      draw();
    }
  }
  // Keep the published profile and session-only choices on navigation. Release
  // private data immediately on logout or when switching account sources.
  function suspend(next){
    if(next!==account && !(account?.cloud && next?.cloud))update(null,lang,tools);
  }
  return {update,suspend};
})();
