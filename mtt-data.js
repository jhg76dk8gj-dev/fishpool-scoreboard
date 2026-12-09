/* MTT2026 shared data — the single source of truth for all 3 pages.
   Source: Tournament_Blind_Structure_5000Stack-v2.xlsx (A–G public columns).
   Rev 2026-12-04: front compressed to 8×25-min levels (10/20 → 100/200, ante from L5);
   connected-session break 30 min + reg close after Session 1; original L21–25 → 12 min;
   all levels renumbered (now 32 levels). */
window.MTT = (function () {
  const STARTING_STACK = 5000;

  // type: level | rest | closereg.  duration in minutes.  startTime recomputed on load.
  const SCHEDULE = [
    // ── Session 1 — 25-min levels, 10/20 → 100/200 ──
    { type:'level', level:'1', sb:'10', bb:'20', ante:'-', tb:'3', duration:25, startTime:'19:40' },
    { type:'level', level:'2', sb:'15', bb:'30', ante:'-', tb:'-', duration:25, startTime:'20:05' },
    { type:'level', level:'3', sb:'20', bb:'40', ante:'-', tb:'-', duration:25, startTime:'20:30' },
    { type:'level', level:'4', sb:'30', bb:'60', ante:'-', tb:'-', duration:25, startTime:'20:55' },
    { type:'rest', level:'Rest', sb:'Rest', bb:'Rest', ante:'Rest', tb:'-', duration:15, startTime:'21:20' },
    { type:'level', level:'5', sb:'40', bb:'80', ante:'80', tb:'-', duration:25, startTime:'21:35' },
    { type:'level', level:'6', sb:'50', bb:'100', ante:'100', tb:'-', duration:25, startTime:'22:00' },
    { type:'level', level:'7', sb:'75', bb:'150', ante:'150', tb:'-', duration:25, startTime:'22:25' },
    { type:'level', level:'8', sb:'100', bb:'200', ante:'200', tb:'+1', duration:25, startTime:'22:50' },
    // ── connected-session break + registration close ──
    { type:'rest', level:'Rest', sb:'Rest', bb:'Rest', ante:'Rest', tb:'-', duration:15, startTime:'23:15' },
    { type:'closereg', level:'Close Reg', sb:'★ 截止報名', bb:'抽獎', ante:'Close Reg', tb:'-', duration:'15', startTime:'23:30' },
    // ── Session 2 — 20-min levels ──
    { type:'level', level:'9', sb:'125', bb:'250', ante:'250', tb:'-', duration:20, startTime:'23:45' },
    { type:'level', level:'10', sb:'150', bb:'300', ante:'300', tb:'-', duration:20, startTime:'00:05' },
    { type:'level', level:'11', sb:'200', bb:'400', ante:'400', tb:'-', duration:20, startTime:'00:25' },
    { type:'level', level:'12', sb:'250', bb:'500', ante:'500', tb:'-', duration:20, startTime:'00:45' },
    { type:'rest', level:'Rest', sb:'Rest', bb:'Rest', ante:'Rest', tb:'-', duration:15, startTime:'01:05' },
    { type:'level', level:'13', sb:'300', bb:'600', ante:'600', tb:'-', duration:15, startTime:'01:20' },
    { type:'level', level:'14', sb:'400', bb:'800', ante:'800', tb:'-', duration:15, startTime:'01:35' },
    { type:'level', level:'15', sb:'500', bb:'1,000', ante:'1,000', tb:'-', duration:15, startTime:'01:50' },
    { type:'level', level:'16', sb:'600', bb:'1,200', ante:'1,200', tb:'-', duration:15, startTime:'02:05' },
    { type:'level', level:'17', sb:'800', bb:'1,600', ante:'1,600', tb:'-', duration:15, startTime:'02:20' },
    { type:'rest', level:'Rest', sb:'Rest', bb:'Rest', ante:'Rest', tb:'-', duration:15, startTime:'02:35' },
    // ── original L21–25, now 12-min ──
    { type:'level', level:'18', sb:'1,000', bb:'2,000', ante:'2,000', tb:'+1', duration:12, startTime:'02:50' },
    { type:'level', level:'19', sb:'1,200', bb:'2,400', ante:'2,400', tb:'-', duration:12, startTime:'03:02' },
    { type:'level', level:'20', sb:'1,500', bb:'3,000', ante:'3,000', tb:'-', duration:12, startTime:'03:14' },
    { type:'level', level:'21', sb:'2,000', bb:'4,000', ante:'4,000', tb:'-', duration:12, startTime:'03:26' },
    { type:'level', level:'22', sb:'2,500', bb:'5,000', ante:'5,000', tb:'-', duration:12, startTime:'03:38' },
    { type:'rest', level:'Rest', sb:'Rest', bb:'Rest', ante:'Rest', tb:'-', duration:15, startTime:'03:50' },
    { type:'level', level:'23', sb:'3,000', bb:'6,000', ante:'6,000', tb:'-', duration:10, startTime:'04:05' },
    { type:'level', level:'24', sb:'4,000', bb:'8,000', ante:'8,000', tb:'-', duration:10, startTime:'04:15' },
    { type:'level', level:'25', sb:'5,000', bb:'10,000', ante:'10,000', tb:'-', duration:10, startTime:'04:25' },
    { type:'level', level:'26', sb:'6,000', bb:'12,000', ante:'12,000', tb:'-', duration:10, startTime:'04:35' },
    { type:'level', level:'27', sb:'8,000', bb:'16,000', ante:'16,000', tb:'-', duration:10, startTime:'04:45' },
    { type:'rest', level:'Rest', sb:'Rest', bb:'Rest', ante:'Rest', tb:'-', duration:15, startTime:'04:55' },
    { type:'level', level:'28', sb:'10,000', bb:'20,000', ante:'20,000', tb:'+1', duration:10, startTime:'05:10' },
    { type:'level', level:'29', sb:'12,000', bb:'24,000', ante:'24,000', tb:'-', duration:10, startTime:'05:20' },
    { type:'level', level:'30', sb:'15,000', bb:'30,000', ante:'30,000', tb:'-', duration:10, startTime:'05:30' },
    { type:'level', level:'31', sb:'20,000', bb:'40,000', ante:'40,000', tb:'-', duration:10, startTime:'05:40' },
    { type:'level', level:'32', sb:'25,000', bb:'50,000', ante:'50,000', tb:'-', duration:10, startTime:'05:50' }
  ];

  const toMins = s => { const [h,m] = String(s).split(':'); return (+h||0)*60 + (+m||0); };
  const toTime = n => { const w = ((n%1440)+1440)%1440;
    return String(Math.floor(w/60)).padStart(2,'0') + ':' + String(w%60).padStart(2,'0'); };

  // recompute every startTime from row 0 + durations, so the table is always self-consistent
  function recalc(rows){
    let t = toMins(rows[0].startTime);
    rows[0].startTime = toTime(t);
    for (let i = 1; i < rows.length; i++){ t += (+rows[i-1].duration||0);
      rows[i].startTime = (rows[i].duration === '-') ? '-' : toTime(t); }
    return rows;
  }

  return {
    STARTING_STACK,
    DENOMS: [5,25,100,500,1000],
    schedule: () => JSON.parse(JSON.stringify(SCHEDULE)),  // fresh copy for the clock to mutate
    recalc, toMins, toTime
  };
})();
