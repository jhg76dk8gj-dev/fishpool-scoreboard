/* ===================================================================
   義達 Poker League — shared pixel-character engine  (grid sprites)
   Chibi pixel people in the style Sing referenced: big head, dark
   outline, cheek blush, soft ground shadow, little creature-pet.
   Authored as recolorable sprite maps → works offline, canvas-only
   (so toDataURL is never tainted on file://).
   Used by: dashboard arena, leaderboard avatars, register picker,
   outfit.html. Single source of truth — keep art + options here.
   =================================================================== */
(function(){
  'use strict';

  /* ---- 2 default choices per slot (Sing adds more / buyables later) ---- */
  const OPTS = {
    hair:  [ {name:'整齊', c:'#b5542a'}, {name:'蓬鬆', c:'#2b2b33'} ],
    top:   [ {name:'紅外套', c:'#c0392b'}, {name:'藍衛衣', c:'#3f74d6'} ],
    pants: [ {name:'牛仔褲', c:'#39507e'}, {name:'卡其褲', c:'#8a6f43'} ],
    pet:   [ {name:'🐕 柴犬', c:'#d2a24c'}, {name:'🐈 貓', c:'#8d8d94'} ],
  };
  const SLOTS = [['hair','髮型'],['top','上衣'],['pants','褲'],['pet','寵物']];
  const SKIN = '#f1c38a', SKIN_S = '#d89a62', OUT = '#1b1813';

  /* ---- sprite maps (16 wide). '.'=clear. letters recoloured per look. ----
     X outline · S skin · s skin-shade · E eye · C cheek · W white
     T top · t top-shade · P pants · p pants-shade · B shoe · b shoe-shade  */
  const BODY = [
    "................",
    "...XXXXXXXX.....",
    "..XSSSSSSSSX....",
    "..XSSSSSSSSX....",
    "..XSSSSSSSSX....",
    "..XSSSSSSSSX....",
    "..XSSESSESSX....",
    "..XSCESSECSX....",
    "..XSSSEESSSX....",
    "...XXXXXXXX.....",
    ".....XSSX.......",
    "..XTTTTTTTTX....",
    ".XSTTTTTTTTSX...",
    ".XSTtTTTTtTSX...",
    "..XTTTTTTTTX....",
    "..XTTTTTTTTX....",
    "...XPPPPPPX.....",
    "...XPPPPPPX.....",
    "...XPpPPpPX.....",
    "...XPPXXPPX.....",
    "...BBB..BBB.....",
  ];
  const HAIR = [
    [ // 0 — neat
      "..HHHHHHHHHH....",
      "..HHHHHHHHHH....",
      "..HHHHHHHHHH....",
      "..HH......HH....",
    ],
    [ // 1 — messy / spiky
      "..H.HH.HH.H.....",
      ".HHHHHHHHHHH....",
      "..HHHHHHHHHH....",
      "..HHHHHHHHHH....",
      ".HH........HH...",
    ],
  ];
  /* pets — 9 wide. A body · a shade · E eye */
  const PET = [
    [ // 0 — dog (floppy ears)
      "..AAAAA..",
      ".AAAAAAA.",
      "AAEAAAEAA",
      ".AAAAAAA.",
      ".aA.A.Aa.",
    ],
    [ // 1 — cat (pointy ears, tail)
      "A.A...A.A",
      ".AAAAAAA.",
      ".AEAAAEA.",
      ".AAAAAAAA",
      ".A.A.A.A.",
    ],
  ];

  function defaultLook(){ return {hair:0, top:0, pants:0, pet:0}; }
  function norm(l){ l=l||{}; return {hair:(+l.hair||0)&1, top:(+l.top||0)&1,
    pants:(+l.pants||0)&1, pet:(+l.pet||0)&1}; }
  function lookFromName(nm){ let h=0; for(const ch of String(nm)) h=(h*31+ch.charCodeAt(0))>>>0;
    return {hair:h&1, top:(h>>1)&1, pants:(h>>2)&1, pet:(h>>3)&1}; }

  function shade(hex,f){ f=f==null?0.72:f; const n=parseInt(hex.slice(1),16);
    return 'rgb('+Math.round((n>>16&255)*f)+','+Math.round((n>>8&255)*f)+','+Math.round((n&255)*f)+')'; }

  function bodyPal(look){ const t=OPTS.top[look.top], p=OPTS.pants[look.pants], h=OPTS.hair[look.hair];
    return { 'X':OUT,'S':SKIN,'s':SKIN_S,'E':'#2a2622','C':'rgba(232,132,120,.6)','W':'#fff',
      'T':t.c,'t':shade(t.c),'P':p.c,'p':shade(p.c),'B':'#53391f','b':'#3a2714',
      'H':h.c,'h':shade(h.c) }; }
  function petPal(look){ const a=OPTS.pet[look.pet];
    return { 'A':a.c,'a':shade(a.c),'E':'#20201f','X':OUT }; }

  function blit(g, rows, ox, oy, cell, pal){
    for(let r=0;r<rows.length;r++){ const row=rows[r];
      for(let c=0;c<row.length;c++){ const col=pal[row[c]]; if(!col) continue;
        g.fillStyle=col; g.fillRect(Math.round(ox+c*cell), Math.round(oy+r*cell),
          Math.ceil(cell), Math.ceil(cell)); } }
  }

  /* draw a character centred at cx, feet at gy, ~size tall (front-facing).
     o={frame,state}. state 'walk' bobs; 'talk'/'idle' stand still.        */
  function draw(g, cx, gy, size, look, o){
    o=o||{}; look=norm(look);
    const cell=size/BODY.length, ox=cx-8*cell;
    const bob = o.state==='walk' ? (o.frame?-cell:0) : 0;
    const oy=gy-BODY.length*cell+bob;
    // soft ground shadow (stays put under bob)
    g.save(); g.fillStyle='rgba(0,0,0,.26)'; g.beginPath();
    g.ellipse(cx, gy-cell*0.4, 6.4*cell, 2*cell, 0, 0, Math.PI*2); g.fill(); g.restore();
    const pal=bodyPal(look);
    blit(g, BODY, ox, oy, cell, pal);
    blit(g, HAIR[look.hair], ox, oy, cell, pal);
  }

  /* little pet, left edge near x, feet at gy, ~size tall */
  function drawPet(g, x, gy, size, look, frame){
    look=norm(look); const rows=PET[look.pet], cell=size/5, bob=frame?-cell*0.5:0;
    blit(g, rows, x, gy-5*cell+bob, cell, petPal(look));
  }

  /* canvas thumbnail: character (+ optional pet). avatars/previews. */
  function thumb(size, look, withPet){
    const c=document.createElement('canvas'); c.width=c.height=size;
    const g=c.getContext('2d'); g.imageSmoothingEnabled=false;
    if(withPet){
      draw(g, size*0.37, size-1, size*0.84, look, {state:'idle'});
      drawPet(g, size*0.58, size-1, size*0.42, look, 0);
    } else {
      draw(g, size*0.5, size-1, size*0.9, look, {state:'idle'});
    }
    return c;
  }

  /* reusable option picker. Mutates `look` in place, calls onChange(look). */
  function picker(host, look, onChange){
    host.innerHTML = SLOTS.map(([k,label])=>
      `<div class="opt-row" data-k="${k}"><span class="opt-l">${label}</span>
        <div class="opt-btns">${OPTS[k].map((o,i)=>
          `<button type="button" class="opt-btn${look[k]===i?' on':''}" data-i="${i}">${o.name}</button>`
        ).join('')}</div></div>`).join('');
    host.querySelectorAll('.opt-btn').forEach(b=>{
      b.addEventListener('click',()=>{
        const k=b.closest('.opt-row').dataset.k;
        look[k]=+b.dataset.i;
        b.parentElement.querySelectorAll('.opt-btn').forEach(x=>x.classList.toggle('on',x===b));
        onChange&&onChange(look);
      });
    });
  }

  window.CHAR = { OPTS, SLOTS, defaultLook, norm, lookFromName, draw, drawPet, thumb, picker };
})();
