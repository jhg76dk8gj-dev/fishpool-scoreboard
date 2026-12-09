/* ===================================================================
   義達 Poker League — prototype app logic
   Mock auth (localStorage) · xlsx-seeded data · admin-gated input ·
   hand-rolled SVG charts · pixel character battle banner.
   =================================================================== */
'use strict';

const DATA = window.LEAGUE_DATA || {players:[], nights:[]};
const SERIES = ['#3987e5','#d95926','#199e70','#c98500','#d55181','#008300','#9085e9','#e66767'];
const GOOD='#0ca30c', CRIT='#d03b3b';
const fmt = n => (n>0?'+':'') + Math.round(n).toLocaleString();
const pct = n => (n*100).toFixed(1)+'%';
const esc = s => String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- storage (defensive) ---------- */
const store = {
  get(k,d){ try{const v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;} },
  set(k,v){ try{localStorage.setItem(k,JSON.stringify(v));}catch(e){} },
};

/* ---------- state ---------- */
let users   = store.get('pl_users', {});          // email -> {email,name,pass,verified,code,isAdmin}
let session = store.get('pl_session', null);      // email
let subs    = store.get('pl_subs', []);           // [{date,name,net,by,ts}]
let win     = store.get('pl_window', {open:false, date:todayISO()});
let pending = null;                               // registration awaiting verification
let regLook = CHAR.defaultLook();                 // character chosen during registration

function todayISO(){ return new Date().toISOString().slice(0,10); }
function me(){ return session ? users[session] : null; }
function isAdmin(){ const u=me(); return !!(u && u.isAdmin); }
function playerNames(){ return DATA.players.map(p=>p.name); }

/* a player's chosen character look (registered account), else a deterministic one */
function lookForName(nm){
  for(const e in users){ const u=users[e]; if(u && u.look && u.name===nm) return u.look; }
  return CHAR.lookFromName(nm);
}
function drawRegPreview(){ const cv=$('#regPreview'); if(!cv) return; const g=cv.getContext('2d');
  g.imageSmoothingEnabled=false; g.clearRect(0,0,cv.width,cv.height); const S=cv.width;
  CHAR.draw(g, S*0.40, S-3, S*0.86, regLook, {state:'idle'});
  CHAR.drawPet(g, S*0.62, S-3, S*0.24, regLook, 0); }
function initRegChar(){ regLook=CHAR.defaultLook(); const host=$('#regChar');
  if(host) CHAR.picker(host, regLook, drawRegPreview); drawRegPreview(); }

/* merge historical nights + local submissions */
function mergedNights(){
  const map = {};
  DATA.nights.forEach(n=> map[n.date] = Object.assign({}, n.scores));
  subs.forEach(s=>{ (map[s.date] = map[s.date]||{})[s.name] = s.net; });
  return Object.keys(map).sort().map(d=>({date:d, scores:map[d]}));
}
function playerByName(nm){ return DATA.players.find(p=>p.name===nm); }
function nightsOf(nm){ return mergedNights().filter(n=> nm in n.scores).map(n=>({date:n.date, net:n.scores[nm]})); }
function cumulative(nm, timeline){
  let c=0; return timeline.map(d=>{ if(playerHas(nm,d)) c+=scoreAt(nm,d); return {date:d, y:c, had:playerHas(nm,d)}; });
}
let _mn=null; function MN(){ return _mn || (_mn=mergedNights()); }
function invalidate(){ _mn=null; }
function playerHas(nm,date){ const n=MN().find(x=>x.date===date); return n && (nm in n.scores); }
function scoreAt(nm,date){ const n=MN().find(x=>x.date===date); return n? (n.scores[nm]||0):0; }

/* ===================================================================
   AUTH
   =================================================================== */
const $ = s => document.querySelector(s);
const authModal = $('#authModal');
function openAuth(tab){ authModal.classList.add('on'); showAuthTab(tab||'login'); }
function closeAuth(){ authModal.classList.remove('on'); resetAuthForms(); }
function showAuthTab(t){
  $('#formLogin').style.display  = t==='login'  ? '' : 'none';
  $('#formReg').style.display    = t==='reg'    ? '' : 'none';
  $('#formVerify').style.display = t==='verify' ? '' : 'none';
  $('#tabLogin').classList.toggle('active', t==='login');
  $('#tabReg').classList.toggle('active', t==='reg');
}
function resetAuthForms(){ ['loginMsg','regMsg','verifyMsg'].forEach(id=>$('#'+id).innerHTML=''); }
function msg(id,type,txt){ $('#'+id).innerHTML = `<div class="note ${type}">${txt}</div>`; }

function fillRegPlayers(){
  const taken = new Set(Object.values(users).map(u=>u.name));
  const opts = ['<option value="">— 揀返你個名 —</option>']
    .concat(DATA.players.map(p=>`<option value="${esc(p.name)}" ${taken.has(p.name)?'disabled':''}>${esc(p.name)}${taken.has(p.name)?' (已登記)':''}</option>`))
    .concat('<option value="__new__">＋ 新玩家</option>');
  $('#regPlayer').innerHTML = opts.join('');
}

$('#formReg').addEventListener('submit', e=>{
  e.preventDefault();
  const email=$('#regEmail').value.trim().toLowerCase();
  let name=$('#regPlayer').value;
  if(!email) return;
  if(users[email]) return msg('regMsg','err','呢個 email 已經註冊咗，直接登入。');
  if(!name) return msg('regMsg','err','請揀返你係邊個玩家。');
  if(name==='__new__'){ name=$('#regNewName').value.trim(); if(!name) return msg('regMsg','err','新玩家請填顯示名。'); }
  const code = String(Math.floor(100000+Math.random()*900000));
  pending = { email, name, pass:$('#regPass').value, code, look:Object.assign({}, regLook),
              isAdmin: Object.keys(users).length===0 };  // first ever user = admin (you)
  $('#codeShow').textContent = code;
  showAuthTab('verify');
});

$('#formVerify').addEventListener('submit', e=>{
  e.preventDefault();
  if(!pending) return;
  if($('#verifyInput').value.trim()!==pending.code) return msg('verifyMsg','err','驗證碼唔啱。');
  users[pending.email] = { email:pending.email, name:pending.name, pass:pending.pass,
                           verified:true, isAdmin:pending.isAdmin, look:pending.look };
  store.set('pl_users', users);
  session = pending.email; store.set('pl_session', session);
  const wasAdmin = pending.isAdmin; pending=null;
  closeAuth(); renderAll();
  if(wasAdmin) setTimeout(()=>alert('你係第一個註冊 → 自動成為 Admin（可以開放入分）。'),100);
});

$('#formLogin').addEventListener('submit', e=>{
  e.preventDefault();
  const email=$('#loginEmail').value.trim().toLowerCase();
  const u=users[email];
  if(!u) return msg('loginMsg','err','搵唔到呢個帳戶，請先註冊。');
  if(u.pass!==$('#loginPass').value) return msg('loginMsg','err','密碼唔啱。');
  if(!u.verified) return msg('loginMsg','err','呢個帳戶未驗證 email。');
  session=email; store.set('pl_session',session);
  closeAuth(); renderAll();
});

function logout(){ session=null; store.set('pl_session',null); renderAll(); }

/* ===================================================================
   TOP BAR + ROUTER
   =================================================================== */
let currentView = 'dashboard';
function renderUserChip(){
  const el=$('#userchip'), u=me();
  if(u){
    el.innerHTML = `<div class="who">${esc(u.name)} ${u.isAdmin?'<span class="badge-admin">admin</span>':''}
      <small>${esc(u.email)}</small></div>
      <a class="btn ghost" href="outfit.html" title="換造型">🎽 造型</a>
      <button class="btn ghost" id="logoutBtn">登出</button>`;
    $('#logoutBtn').onclick=logout;
  } else {
    el.innerHTML = '';
  }
}
document.querySelectorAll('#nav button').forEach(b=>{
  b.onclick=()=>{ setView(b.dataset.view); };
});
function setView(v){
  currentView=v;
  document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===v));
  document.querySelectorAll('.view').forEach(s=>s.classList.toggle('active', s.id==='view-'+v));
  if(v==='me') renderMe();
  if(v==='input') renderInput();
}

/* ===================================================================
   DASHBOARD
   =================================================================== */
let lbSort='rank', lbQuery='';
function renderDashboard(){
  $('#dashMeta').textContent =
    `${DATA.players.length} 位玩家 · ${DATA.nights.length} 場 · 數據由 ${DATA.source||'xlsx'} 匯入（${DATA.generated||''}）`;
  renderLeaderboard();
  renderDashTiles();
  renderTrend();
}
function sortedPlayers(){
  let a=DATA.players.slice();
  if(lbQuery){ const q=lbQuery.toLowerCase(); a=a.filter(p=>p.name.toLowerCase().includes(q)); }
  const cmp={rank:(x,y)=>x.rank-y.rank, score:(x,y)=>y.score-x.score,
             winrate:(x,y)=>y.winrate-x.winrate, games:(x,y)=>y.games-x.games}[lbSort];
  return a.sort(cmp);
}
function renderLeaderboard(){
  const list=sortedPlayers();
  const max=Math.max(1,...DATA.players.map(p=>Math.abs(p.score)));
  const mine = me() && me().name;
  $('#leaderboard').innerHTML = list.map(p=>{
    const w=Math.max(4, Math.abs(p.score)/max*100);
    return `<div class="lb-row r${p.rank} ${p.name===mine?'me':''}">
      <div class="lb-rank">${p.rank}</div>
      <div>
        <div class="lb-name"><span class="avatar" data-av="${esc(p.name)}"></span>${esc(p.name)}
          ${p.name===mine?'<span class="chip">你</span>':''}</div>
        <div class="lb-bar" style="width:${w}%;background:${p.score<0?CRIT:'var(--gold)'}"></div>
        <div class="lb-meta">${p.games} 場 · 勝率 ${pct(p.winrate)} · 平均 ${fmt(p.avg)}</div>
      </div>
      <div style="text-align:right"><div class="lb-score ${p.score<0?'neg':'pos'}">${fmt(p.score)}</div></div>
    </div>`;
  }).join('') || '<p class="muted">搵唔到玩家。</p>';
  paintAvatars();
}
function renderDashTiles(){
  const ps=DATA.players;
  const top=ps.reduce((a,b)=>b.score>a.score?b:a,ps[0]);
  const bestWR=ps.filter(p=>p.games>=10).reduce((a,b)=>b.winrate>a.winrate?b:a,{winrate:-1});
  const grind=ps.reduce((a,b)=>b.games>a.games?b:a,ps[0]);
  const nights=MN();
  let bigNight={net:-1e9}; nights.forEach(n=>Object.entries(n.scores).forEach(([nm,v])=>{ if(v>bigNight.net) bigNight={name:nm,net:v,date:n.date};}));
  $('#dashTiles').innerHTML = [
    tile('積分王', top.name, fmt(top.score), 'pos'),
    tile('勝率王 (≥10場)', bestWR.name||'—', bestWR.winrate>=0?pct(bestWR.winrate):'—'),
    tile('最拼 (出賽)', grind.name, grind.games+' 場'),
  ].join('');
}
function tile(k,name,v,cls,sub){
  return `<div class="tile"><div class="k">${k}</div>
    <div class="v ${cls||''}">${esc(v)}</div>
    <div class="sub">${esc(name)}${sub?' · '+sub:''}</div></div>`;
}
function renderTrend(){
  return; // 走勢圖已收起（需要逐場數據先同新總分一致）
  const timeline=MN().map(n=>n.date);
  const top6=DATA.players.slice().sort((a,b)=>a.rank-b.rank).slice(0,6);
  const series=top6.map((p,i)=>({
    name:p.name, color:SERIES[i],
    points:cumulative(p.name,timeline).map((d,ix)=>({x:ix,y:d.y,date:d.date}))
  }));
  lineChart($('#trendChart'), series, timeline, {ylabel:'累計淨分'});
}

/* ===================================================================
   ME / COMPARE
   =================================================================== */
function renderMe(){
  const host=$('#view-me'); const u=me();
  if(!u){ host.innerHTML = lockedCard('🔒','登入睇你嘅記錄','登入或註冊之後，呢度顯示你嘅積分、勝率同對戰比較。',
            `<button class="btn primary" onclick="openAuth('login')">登入 / 註冊</button>`); return; }
  const meName=u.name, p=playerByName(meName);
  const myNights=nightsOf(meName);
  const wins=myNights.filter(n=>n.net>0).length;
  const best=myNights.reduce((a,b)=>b.net>(a?a.net:-1e9)?b:a,null);
  const worst=myNights.reduce((a,b)=>b.net<(a?a.net:1e9)?b:a,null);
  const headline = p ? [
      tile('名次', `#${p.rank}`, '#'+p.rank),
      tile('積分', p.name, fmt(p.score), p.score<0?'neg':'pos'),
      tile('勝率', p.name, pct(p.winrate)),
      tile('出賽', p.name, p.games+' 場'),
    ] : [ tile('名次','新玩家','—'), tile('場數', meName, myNights.length+' 場') ];

  host.innerHTML = `
    <div class="card glow"><h2>🎯 ${esc(meName)} 嘅記錄</h2>
      <div class="sec-sub">${p?`榜上第 ${p.rank} 名`:'未入榜（新玩家）'} · 共 ${myNights.length} 場有記錄</div>
      <div class="tiles">${headline.join('')}</div>
    </div>
    <div class="row" style="margin-top:14px">
      <div class="card" style="flex:2;min-width:280px"><h3>📈 我嘅累計走勢</h3>
        <div class="chart-wrap" id="meTrend"></div></div>
      <div class="card" style="flex:1;min-width:220px"><h3>⚔️ 單場輸贏</h3>
        <div class="sec-sub">最近 20 場</div><div class="chart-wrap" id="meBars"></div>
        <div style="margin-top:10px" class="muted">最佳 <b class="pos">${best?fmt(best.net):'—'}</b> (${best?best.date:'—'}) ·
          最差 <b class="neg">${worst?fmt(worst.net):'—'}</b> (${worst?worst.date:'—'})</div></div>
    </div>
    <div class="card" style="margin-top:14px"><h3>🆚 對比其他玩家</h3>
      <div class="sec-sub">揀一個對手，睇累計走勢疊加 + 同場對賽紀錄。</div>
      <div class="toolbar"><select id="cmpSel" class="grow"></select></div>
      <div class="chart-wrap" id="cmpTrend"></div>
      <div id="cmpH2H" style="margin-top:12px"></div>
    </div>`;

  const timeline=MN().map(n=>n.date);
  lineChart($('#meTrend'),
    [{name:meName,color:SERIES[0],points:cumulative(meName,timeline).map((d,i)=>({x:i,y:d.y,date:d.date}))}],
    timeline,{ylabel:'累計淨分'});
  barChart($('#meBars'), myNights.slice(-20));

  const others=DATA.players.filter(p=>p.name!==meName);
  $('#cmpSel').innerHTML='<option value="">— 揀對手 —</option>'+others.map(p=>`<option>${esc(p.name)}</option>`).join('');
  $('#cmpSel').onchange=e=>drawCompare(meName,e.target.value);
}
function drawCompare(a,b){
  if(!b){ $('#cmpTrend').innerHTML=''; $('#cmpH2H').innerHTML=''; return; }
  const timeline=MN().map(n=>n.date);
  lineChart($('#cmpTrend'),[
    {name:a,color:SERIES[0],points:cumulative(a,timeline).map((d,i)=>({x:i,y:d.y,date:d.date}))},
    {name:b,color:SERIES[1],points:cumulative(b,timeline).map((d,i)=>({x:i,y:d.y,date:d.date}))},
  ],timeline,{ylabel:'累計淨分'});
  // head-to-head on shared nights
  let aw=0,bw=0,both=0,aNet=0,bNet=0;
  MN().forEach(n=>{ if(a in n.scores && b in n.scores){ both++; aNet+=n.scores[a]; bNet+=n.scores[b];
    if(n.scores[a]>n.scores[b]) aw++; else if(n.scores[b]>n.scores[a]) bw++; } });
  $('#cmpH2H').innerHTML = both? `<table><thead><tr><th>同場對賽</th><th class="num">${esc(a)}</th><th class="num">${esc(b)}</th></tr></thead>
    <tbody>
    <tr><td>同場次數</td><td class="num" colspan="2" style="text-align:center">${both}</td></tr>
    <tr><td>當場較高次數</td><td class="num"><b>${aw}</b></td><td class="num"><b>${bw}</b></td></tr>
    <tr><td>同場累計淨分</td><td class="num ${aNet<0?'neg':'pos'}">${fmt(aNet)}</td><td class="num ${bNet<0?'neg':'pos'}">${fmt(bNet)}</td></tr>
    </tbody></table>
    <p class="muted" style="margin-top:8px">同場 ${both} 次，${aw>bw?esc(a):esc(b)} 贏多 ${Math.abs(aw-bw)} 次。</p>`
    : `<p class="muted">你哋冇同場記錄。</p>`;
}

/* ===================================================================
   INPUT (admin-gated)
   =================================================================== */
function renderInput(){
  const host=$('#view-input'), u=me();
  if(!u){ host.innerHTML=lockedCard('🔒','登入先可以入分','登入之後，Admin 開放時段你就可以輸入當晚自己嘅分數。',
            `<button class="btn primary" onclick="openAuth('login')">登入 / 註冊</button>`); return; }

  const adminPanel = u.isAdmin ? `
    <div class="card glow"><h2>🛡️ Admin 控制台</h2>
      <div class="sec-sub">開放 / 關閉今晚嘅入分時段。開放時，每位登入玩家可以入自己嗰份；你可以幫任何人入。</div>
      <div class="inline">
        <label class="fld" style="margin:0"><span>場次日期</span><input type="date" id="winDate" value="${win.date}"></label>
        <button class="btn ${win.open?'danger':'primary'}" id="toggleWin">${win.open?'🔒 關閉入分':'🔓 開放入分'}</button>
        <span class="chip">${win.open?'開放中 · '+win.date:'已關閉'}</span>
      </div>
    </div>` : '';

  const canInput = win.open;
  const inputCard = canInput ? `
    <div class="card"><h3>✍️ 入分 · ${win.date}</h3>
      <div class="inline">
        <label class="fld grow" style="margin:0"><span>玩家</span>
          <select id="inName">${inputPlayerOptions(u)}</select></label>
        <label class="fld" style="margin:0"><span>當晚淨分</span><input type="number" id="inNet" placeholder="例如 650 或 -320"></label>
        <button class="btn primary" id="submitScore">提交</button>
      </div>
      <div id="inMsg"></div>
    </div>` : `
    <div class="card"><div class="locked"><div class="big">⏳</div>
      <h3>入分未開放</h3><p>要等 Admin（場主）開放今晚嘅入分時段先可以輸入。</p></div></div>`;

  const tonight = subs.filter(s=>s.date===win.date);
  const recent = `
    <div class="card" style="margin-top:14px"><h3>📋 ${win.date} 已入記錄</h3>
      ${tonight.length? `<table><thead><tr><th>玩家</th><th class="num">淨分</th><th>輸入者</th></tr></thead><tbody>
        ${tonight.slice().reverse().map(s=>`<tr><td>${esc(s.name)}</td>
          <td class="num ${s.net<0?'neg':'pos'}">${fmt(s.net)}</td><td class="muted">${esc(s.by)}</td></tr>`).join('')}
        </tbody></table>` : '<p class="muted">仲未有人入分。</p>'}
    </div>`;

  host.innerHTML = adminPanel + inputCard + recent +
    `<p class="muted" style="margin-top:12px">※ 本地 prototype：記錄存喺你部機嘅瀏覽器，唔會跨裝置同步，亦未自動併入年度榜（可之後加）。</p>`;

  if(u.isAdmin){
    $('#toggleWin').onclick=()=>{ win={open:!win.open, date:$('#winDate').value||todayISO()}; store.set('pl_window',win); renderInput(); };
    $('#winDate').onchange=e=>{ win.date=e.target.value; store.set('pl_window',win); };
  }
  if(canInput) $('#submitScore').onclick=submitScore;
}
function inputPlayerOptions(u){
  if(u.isAdmin){ return ['<option value="">— 揀玩家 —</option>']
      .concat(playerNames().map(n=>`<option>${esc(n)}</option>`))
      .concat(u.name&&!playerNames().includes(u.name)?`<option>${esc(u.name)}</option>`:'').join(''); }
  return `<option>${esc(u.name)}</option>`;   // non-admin: only self
}
function submitScore(){
  const u=me();
  const name=$('#inName').value, net=parseFloat($('#inNet').value);
  if(!name) return msg('inMsg','err','請揀玩家。');
  if(isNaN(net)) return msg('inMsg','err','請輸入數字淨分。');
  if(!u.isAdmin && name!==u.name) return msg('inMsg','err','你只可以入自己嗰份。');
  subs.push({date:win.date, name, net, by:u.name, ts:Date.now()});
  store.set('pl_subs',subs); invalidate();
  msg('inMsg','ok',`已記錄：${esc(name)} ${fmt(net)}（${win.date}）`);
  $('#inNet').value='';
  renderInput();
}

/* ===================================================================
   SVG CHARTS
   =================================================================== */
function lineChart(host, series, timeline, opts={}){
  const W=host.clientWidth||680, H=240, m={t:14,r:14,b:26,l:46};
  const iw=W-m.l-m.r, ih=H-m.t-m.b;
  const n=timeline.length;
  let ys=[]; series.forEach(s=>s.points.forEach(p=>ys.push(p.y)));
  if(!ys.length) ys=[0];
  let ymin=Math.min(0,...ys), ymax=Math.max(0,...ys); if(ymin===ymax) ymax=ymin+1;
  const X=i=> m.l + (n<=1?0:i/(n-1)*iw);
  const Y=v=> m.t + (ymax-v)/(ymax-ymin)*ih;
  const zy=Y(0);
  // y gridlines (4)
  let grid='';
  for(let g=0;g<=4;g++){ const v=ymin+(ymax-ymin)*g/4, y=Y(v);
    grid+=`<line x1="${m.l}" y1="${y.toFixed(1)}" x2="${W-m.r}" y2="${y.toFixed(1)}" stroke="var(--grid)"/>
      <text x="${m.l-6}" y="${y+3}" fill="var(--muted)" font-size="10" text-anchor="end">${Math.round(v)}</text>`; }
  // date ticks (start / mid / end)
  const ticks=[0,Math.floor(n/2),n-1].filter((v,i,a)=>a.indexOf(v)===i && v>=0);
  let xlab=ticks.map(i=>`<text x="${X(i)}" y="${H-8}" fill="var(--muted)" font-size="10" text-anchor="middle">${timeline[i]?timeline[i].slice(5):''}</text>`).join('');
  const paths=series.map(s=>{
    const d=s.points.map((p,i)=>(i?'L':'M')+X(p.x).toFixed(1)+' '+Y(p.y).toFixed(1)).join(' ');
    const last=s.points[s.points.length-1];
    return `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round"/>
      ${last?`<circle cx="${X(last.x)}" cy="${Y(last.y)}" r="3.5" fill="${s.color}"/>
      <text x="${X(last.x)-6}" y="${Y(last.y)-7}" fill="${s.color}" font-size="11" font-weight="700" text-anchor="end">${esc(s.name)}</text>`:''}`;
  }).join('');
  host.innerHTML =
    (series.length>1?`<div class="legend">${series.map(s=>`<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>`:'')+
    `<svg class="chart" viewBox="0 0 ${W} ${H}">
      ${grid}
      <line x1="${m.l}" y1="${zy}" x2="${W-m.r}" y2="${zy}" stroke="var(--axis)" stroke-width="1.5"/>
      ${paths}
      <line id="cx" x1="0" y1="${m.t}" x2="0" y2="${m.t+ih}" stroke="var(--neon)" stroke-width="1" opacity="0"/>
      ${xlab}
      <rect x="${m.l}" y="${m.t}" width="${iw}" height="${ih}" fill="transparent" id="hit"/>
    </svg><div class="tooltip" id="tt"></div>`;
  // crosshair
  const svg=host.querySelector('svg'), cx=host.querySelector('#cx'), tt=host.querySelector('#tt'), hit=host.querySelector('#hit');
  hit.addEventListener('mousemove',ev=>{
    const r=svg.getBoundingClientRect(), sx=(ev.clientX-r.left)/r.width*W;
    let i=Math.round((sx-m.l)/(iw||1)*(n-1)); i=Math.max(0,Math.min(n-1,i));
    cx.setAttribute('x1',X(i)); cx.setAttribute('x2',X(i)); cx.setAttribute('opacity','.8');
    tt.classList.add('on'); tt.style.left=(X(i)/W*r.width)+'px'; tt.style.top=(m.t/H*r.height)+'px';
    tt.innerHTML=`<b>${timeline[i]||''}</b>`+series.map(s=>{const p=s.points.find(p=>p.x===i);
      return `<br><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${s.color}"></i> ${esc(s.name)}: ${p?fmt(p.y):'—'}`;}).join('');
  });
  hit.addEventListener('mouseleave',()=>{cx.setAttribute('opacity','0');tt.classList.remove('on');});
}
function barChart(host, nights){
  const W=host.clientWidth||300, bh=22, gap=6, m={l:70,r:46,t:6,b:6};
  const H=m.t+m.b+nights.length*(bh+gap);
  const max=Math.max(1,...nights.map(n=>Math.abs(n.net)));
  const zx=m.l+ (W-m.l-m.r)/2;
  const half=(W-m.l-m.r)/2;
  const rows=nights.map((n,i)=>{
    const y=m.t+i*(bh+gap), w=Math.abs(n.net)/max*half, pos=n.net>=0;
    const x=pos?zx:zx-w;
    return `<text x="${m.l-8}" y="${y+bh/2+4}" fill="var(--muted)" font-size="10" text-anchor="end">${n.date.slice(5)}</text>
      <rect x="${x}" y="${y}" width="${Math.max(2,w)}" height="${bh}" rx="4" fill="${pos?GOOD:CRIT}"/>
      <text x="${pos?x+w+5:x-5}" y="${y+bh/2+4}" fill="${pos?'var(--good)':'var(--crit)'}" font-size="11" font-weight="700" text-anchor="${pos?'start':'end'}">${fmt(n.net)}</text>`;
  }).join('');
  host.innerHTML = nights.length? `<svg class="chart" viewBox="0 0 ${W} ${H}">
    <line x1="${zx}" y1="${m.t}" x2="${zx}" y2="${H-m.b}" stroke="var(--axis)"/>${rows}</svg>`
    : '<p class="muted">未有場次記錄。</p>';
}

/* ===================================================================
   AVATARS (tinted pixel heads from sprites) — DOM img via canvas
   =================================================================== */
const spriteImgs={}; let spritesReady=false;
function loadSprites(cb){
  const need=['walk1','walk2','punch','hurt']; let got=0;
  need.forEach(k=>{ const im=new Image(); im.onload=im.onerror=()=>{ if(++got===need.length){
        spritesReady=true; for(const id in _avCache) delete _avCache[id]; cb&&cb(); } };
    im.src='sprites/'+k+'.png'; spriteImgs[k]=im; });
}
function colorFor(name){ let h=0; for(const c of name) h=(h*31+c.charCodeAt(0))%360; return `hsl(${h},70%,55%)`; }
const _avCache={};
function fallbackChar(color,size,crouch){      // simple pixel body when sprite not ready
  const c=document.createElement('canvas'); c.width=c.height=size; const x=c.getContext('2d');
  const u=size/16, cy=crouch?2:0;
  x.fillStyle=color;
  x.fillRect(5*u,(3+cy)*u,6*u,5*u);           // head
  x.fillRect(4*u,(8+cy)*u,8*u,5*u);           // body
  x.fillRect(5*u,13*u,2*u,3*u); x.fillRect(9*u,13*u,2*u,3*u); // legs
  x.fillStyle='#fff'; x.fillRect(6*u,(5+cy)*u,1.5*u,1.5*u); x.fillRect(9*u,(5+cy)*u,1.5*u,1.5*u); // eyes
  return c;
}
function tintedSprite(key,color,size){
  const im=spriteImgs[key];
  if(!(im && im.width)) return fallbackChar(color,size,key==='hurt'); // not ready → don't cache
  const id=key+'|'+color+'|'+size; if(_avCache[id]) return _avCache[id];
  const c=document.createElement('canvas'); c.width=c.height=size; const x=c.getContext('2d');
  x.imageSmoothingEnabled=false; x.drawImage(im,0,0,size,size);
  x.globalCompositeOperation='source-atop'; x.fillStyle=color; x.globalAlpha=.45; x.fillRect(0,0,size,size);
  x.globalAlpha=1; x.globalCompositeOperation='source-over';
  _avCache[id]=c; return c;
}
function paintAvatars(){
  document.querySelectorAll('.avatar[data-av]').forEach(el=>{
    const nm=el.dataset.av;
    try{  // pure-canvas sprite → toDataURL is safe on file:// (no external image)
      const c=CHAR.thumb(44, lookForName(nm), false);
      el.style.background=`#111113 url(${c.toDataURL()}) center/contain no-repeat`;
    }catch(e){ el.style.background=colorFor(nm); }
  });
}

/* ===================================================================
   CHARACTER BATTLE ARENA (banner)
   =================================================================== */
function startArena(){
  const REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const cv=$('#arena'); if(!cv) return; const g=cv.getContext('2d'); g.imageSmoothingEnabled=false;
  function resize(){ cv.width=cv.clientWidth*devicePixelRatio; cv.height=cv.clientHeight*devicePixelRatio;
    g.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0); }
  resize(); window.addEventListener('resize',()=>{resize();});
  const W=()=>cv.clientWidth, H=()=>cv.clientHeight;
  const TALK=['All-in你唔敢跟啦','我個river神咗','你今晚請飲茶','Fold啦菜鳥','籌碼過嚟','運氣企我邊',
    '再嚟過？','你bluff得好差','數你嘅錢啦','今鋪穩賺','呢鋪睇你','手風好勁'];
  const roster=DATA.players.slice().sort((a,b)=>a.rank-b.rank).slice(0,16);
  const size=56, ground=()=>H()-20;
  const fighters=roster.map((p,i)=>({name:p.name, look:lookForName(p.name), accent:colorFor(p.name), rank:p.rank,
    x:36+i*((W()-72)/Math.max(1,roster.length-1)||60), dir:Math.random()<.5?1:-1, v:0.18+Math.random()*0.22,
    frame:0, ft:0, state:'walk', timer:0, say:'', cool:0}));
  const stars=Array.from({length:46},()=>({x:Math.random(),y:Math.random()*0.55,s:Math.random()*1.5+0.3}));
  function drawBG(){
    const w=W(),h=H();
    const grd=g.createLinearGradient(0,0,0,h); grd.addColorStop(0,'#101014'); grd.addColorStop(1,'#09090b');
    g.fillStyle=grd; g.fillRect(0,0,w,h);
    g.fillStyle='rgba(255,255,255,.6)'; stars.forEach(s=>{g.globalAlpha=.3+s.s/2;g.fillRect(s.x*w,s.y*h,s.s,s.s);});
    g.globalAlpha=1;
    g.fillStyle='#17171b';                                   // skyline
    for(let i=0;i<w;i+=26){ const bh=16+((i*37)%34); g.fillRect(i,ground()-bh,20,bh); }
    g.fillStyle='#123a28'; g.fillRect(0,ground(),w,h-ground());   // felt
    g.strokeStyle='rgba(228,194,104,.22)'; g.beginPath(); g.moveTo(0,ground()); g.lineTo(w,ground()); g.stroke();
  }
  function bubble(f){
    if(!f.say) return;
    g.font='11px system-ui'; const tw=g.measureText(f.say).width+14;
    const bx=Math.max(4,Math.min(W()-tw-4, f.x-tw/2)), by=ground()-size-20;
    g.fillStyle='#000d'; g.strokeStyle=f.accent; g.lineWidth=1;
    roundRect(g,bx,by,tw,20,6); g.fill(); g.stroke();
    g.fillStyle='#fff'; g.textAlign='left'; g.fillText(f.say,bx+7,by+14);
  }
  function step(){
    drawBG();
    fighters.forEach(f=>{
      if(f.cool>0) f.cool--;
      if(f.state==='walk'){
        f.x+=f.v*f.dir*2; f.ft++; if(f.ft>12){f.ft=0;f.frame^=1;}
        if(f.x<22){f.x=22;f.dir=1;} if(f.x>W()-22){f.x=W()-22;f.dir=-1;}
      } else {                               // talking: stand still, no fighting
        f.timer--; if(f.timer<=0){ f.state='walk'; f.say=''; f.cool=60; }
      }
    });
    // meet → stop & chat for ~1.5s, then walk on
    for(let i=0;i<fighters.length;i++)for(let j=i+1;j<fighters.length;j++){
      const a=fighters[i],b=fighters[j];
      if(a.state==='walk'&&b.state==='walk'&&!a.cool&&!b.cool&&Math.abs(a.x-b.x)<size*0.6){
        a.state=b.state='talk'; a.timer=b.timer=90;          // ~1.5s @ ~60fps
        a.dir=a.x<b.x?-1:1; b.dir=-a.dir;                    // turn to part afterwards
        a.say=TALK[Math.floor(Math.random()*TALK.length)];
        b.say=TALK[Math.floor(Math.random()*TALK.length)];
      }
    }
    // draw (sorted by x for depth): pet behind, then character, then name
    fighters.slice().sort((p,q)=>p.x-q.x).forEach(f=>{
      CHAR.drawPet(g, f.x-size*0.64, ground(), size*0.44, f.look, f.frame);
      CHAR.draw(g, f.x, ground(), size, f.look, {frame:f.frame, state:f.state});
      g.font='9px system-ui'; g.textAlign='center'; g.fillStyle=f.accent; g.globalAlpha=.92;
      g.fillText(f.name, f.x, ground()+15); g.globalAlpha=1;
    });
    fighters.forEach(bubble);
    if(!REDUCED) requestAnimationFrame(step);   // reduced-motion → one static frame, no loop
  }
  if(roster.length) step(); else drawBG();
}
function roundRect(g,x,y,w,h,r){ g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r);
  g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); }

/* ===================================================================
   INIT
   =================================================================== */
function renderAll(){ renderUserChip(); renderDashboard(); if(currentView==='me')renderMe(); if(currentView==='input')renderInput(); }
function lockedCard(icon,title,body,btn){ return `<div class="card"><div class="locked"><div class="big">${icon}</div>
  <h3>${title}</h3><p>${body}</p><div style="margin-top:14px">${btn||''}</div></div></div>`; }

$('#authClose').onclick=closeAuth;
$('#tabLogin').onclick=()=>showAuthTab('login');
$('#tabReg').onclick=()=>{ fillRegPlayers(); initRegChar(); showAuthTab('reg'); };
$('#regPlayer').addEventListener('change',e=>{ $('#regNewName').disabled = e.target.value!=='__new__'; });
$('#lbSearch').addEventListener('input',e=>{ lbQuery=e.target.value; renderLeaderboard(); });
$('#lbSort').addEventListener('change',e=>{ lbSort=e.target.value; renderLeaderboard(); });
window.openAuth=openAuth;  // for inline onclick

paintAvatars();
fillRegPlayers();
renderAll();
startArena();
