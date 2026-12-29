/* TeppanYaki: Freestyle — hidden combos and live guest requests.
   TF.events = { active, combos:[{id,name,jp,hint,gain}], found() -> {id:count}, clear() }
   Bus: combo {id,name,jp,gain,first,again} · request {guest,id,type:'trick'|'food',time,line} · requestDone {guest,id,type,pay,quick} · requestFail {guest,id,type} */
(() => {
'use strict';
const TF = window.TF, G = TF.game, C = TF.clamp, H = TF.hand;
const sfx = (n, o) => { if (TF.audio && TF.audio.sfx) TF.audio.sfx(n, o || {}); };
const scored = S => S && (S.kind === 'shift' || S.kind === 'attack');            // real play: counts, saves
const isTrick = id => !!TF.trickDefs[id];

/* ================= hidden combos =================
   Never explained in play. The book shows a riddle until it is found.
   on(e, X): called for every landed trick/beat. X = what happened lately. Returns true when the combo just happened. */
const X = { land: [], fire: -99, hearts: [], strideN: 0, strideAt: -9, stag: 0, low: false, cool: {}, count: {}, plate: -99, catches: 0 };
const now = () => G.S ? G.S.t : 0;
/* the last n whole tricks, newest first */
const prev = (n = 1) => X.land[X.land.length - n];
/* a chain of whole tricks ended with this one, all inside `sec` seconds */
const chain = (sec, ...ids) => { const l = X.land, n = ids.length; if (l.length < n) return false; const s = l.slice(-n); return s.every((q, i) => q.id === ids[i]) && s[n - 1].t - s[0].t <= sec; };
const cooking = id => G.dishes.some(d => (!id || d.id === id) && d.phase === 'cook');
const COMBOS = [
  { id: 'thunderroll', name: 'Rolling Thunder', jp: '雷太鼓', gain: 14, hint: 'Every storm deserves a drum roll.', on: e => e.id === 'thunder' && chain(7, 'drum', 'thunder') },
  { id: 'firehoop', name: 'Ring of Fire', jp: '火の輪', gain: 16, hint: 'Send it up while the mountain is still angry.', on: e => ['toss', 'double', 'sky', 'hattrick'].includes(e.id) && now() - X.fire < 5 },
  { id: 'twohearts', name: 'Two Hearts', jp: '両想い', gain: 18, hint: 'One golden, one of rice. Let them meet on the steel.', on: () => X.heartNow },
  { id: 'threeperfect', name: 'Three Bells', jp: '三連', gain: 8, hint: 'Flawless. Flawless. Flawless.', on: e => e.q === 'perfect' && G.S.streak === 3 },
  { id: 'fivestyles', name: 'Whole Repertoire', jp: '五芸', gain: 16, hint: 'Five faces in fifteen seconds.', on: () => new Set(X.land.filter(q => now() - q.t <= 15).map(q => q.id)).size >= 5 },
  { id: 'flyingbreakfast', name: 'Flying Breakfast', jp: '空飛ぶ朝食', gain: 12, hint: 'While one egg listens to the sizzle, something else should touch the sky.', on: e => e.id === 'sky' && G.dishes.some(d => d.id === 'egg' && d.phase === 'cook') },
  { id: 'seasonedsky', name: 'Seasoned Sky', jp: '天の塩', gain: 12, hint: 'Salt first. Then make it rain dinner.', on: e => e.id === 'sky' && chain(9, 'shaker', 'sky') },
  { id: 'fireandwater', name: 'Fire and Water', jp: '水火', gain: 14, hint: 'Write the last word on a grill you have just washed.', on: e => e.id === 'flamewrite' && chain(10, 'steam', 'flamewrite') },
  { id: 'lostegg', name: 'Egg, Hat, Chef', jp: '玉帽子', gain: 13, hint: 'It rolled away. Check your head.', on: e => e.id === 'hattrick' && chain(9, 'eggroll', 'hattrick') },
  { id: 'windup', name: 'Eye of the Storm', jp: '台風の目', gain: 12, hint: 'Small turn, then big turn.', on: e => e.id === 'cyclone' && chain(8, 'spin', 'cyclone') },
  { id: 'nohands', name: 'Look, No Hands', jp: '無手勝流', gain: 14, hint: 'One up, two up, none at the front.', on: e => e.id === 'behind' && chain(9, 'toss', 'double', 'behind') },
  { id: 'fullhouse', name: 'Four Burner', jp: '満席', gain: 14, hint: 'Show off when there is no room left on the grill.', on: () => G.dishes.filter(d => d.phase === 'cook').length >= 4 },
  { id: 'octopus', name: 'Octopus Chef', jp: '蛸足', gain: 12, hint: 'Two dinners saved inside one trick.', on: () => X.strideN >= 2 },
  { id: 'risen', name: 'Back from the Dead', jp: '起死回生', gain: 15, hint: 'Lose the room completely. Then win it back all at once.', on: e => X.low && e.raw >= 12 },
  { id: 'lastcall', name: 'Last Call', jp: '千秋楽', gain: 12, hint: 'The clock says three. You say one more.', on: () => !G.S.noClock && G.S.left > 0 && G.S.left <= 3 },
  { id: 'bookends', name: 'There and Back', jp: '往復', gain: 11, hint: 'Out one way, home the other, with a flash of steel between.', on: () => chain(9, 'behind', 'spin', 'shaker') || chain(9, 'shaker', 'spin', 'behind') }
];
let mem = null; const book = () => mem || (mem = TF.save.get('combos', {}) || {});
/* full pay the first time in a shift, then half, then a quarter. Paid straight to the crowd: no staleness, no combo step */
const award = (c, e) => { const S = G.S, t = now(); if (t < (X.cool[c.id] || 0)) return; const n = X.count[c.id] = (X.count[c.id] || 0) + 1; X.cool[c.id] = t + 10; const g = c.gain * (n === 1 ? 1 : n === 2 ? .5 : .25), live = scored(S) && !TF.simming, first = live && !book()[c.id];
  if (!S.noMeter) { G.addMeter(g * G.D().gain); S.score += Math.round(g * 10); } if (live) { book()[c.id] = (book()[c.id] || 0) + 1; TF.save.set('combos', mem); }
  S.combosFound = (S.combosFound || 0) + 1; sfx('combo', { pitch: 1.1 }); if (TF.guests && TF.guests.react) TF.guests.react('all', 'wow', 1); TF.emit('combo', { id: c.id, name: c.name, jp: c.jp, gain: g, first, again: n > 1, at: e && e.at || H.pos.slice() }); };
/* yolk heart and rice heart: remember which dishes carry one */
const heartCheck = e => { const d = G.focus && G.focus.info && G.focus.info.d; if (d && /heart/i.test(e.name) && (d.id === 'egg' || d.id === 'rice') && !X.hearts.includes(d)) X.hearts.push(d); X.hearts = X.hearts.filter(q => G.dishes.includes(q) && q.phase !== 'gone' && q.phase !== 'burnt'); X.heartNow = X.hearts.some(q => q.id === 'egg') && X.hearts.some(q => q.id === 'rice'); };
TF.on('land', e => { const S = G.S; if (!S || S.phase === 'over' || e.id === 'opener') return; const t = now();
  if (/volcano|flamb/i.test(e.name)) X.fire = t;
  /* only a whole trick with some life left in it counts toward chains */
  const whole = isTrick(e.id) && !e.beat && e.stale > .15; if (whole) { X.land.push({ id: e.id, t }); if (X.land.length > 12) X.land.shift(); } heartCheck(e);
  for (const c of COMBOS) { const beatOk = c.id === 'threeperfect' || c.id === 'twohearts'; if ((whole || beatOk) && c.on(e)) award(c, e); }
  X.low = S.meter < 10 || (X.low && S.meter < 30); });
TF.on('stride', () => { X.strideN++; }); TF.on('focus', () => { X.strideN = 0; });
TF.on('burn', () => heartCheck({ name: '' }));

/* ================= thrown coins =================
   Freestyle tricks also earn a little cash on the spot, more from a warmer room. Without this a full meter makes tricks worthless. */
const COIN = .035;
TF.on('land', e => { const S = G.S; if (!S || S.noMeter || !scored(S) || S.phase === 'over' || e.quiet || !TF.trickDefs[e.id] || e.id === 'flip') return; const c = e.raw * COIN * (.35 + .65 * S.meter / 100) * G.D().pay; if (c < .02) return; S.tips += c; S.trickTips = (S.trickTips || 0) + c; if (c > .2) sfx('coin', { vol: .4 }); });

/* ================= guest requests ================= */
let act = null, next = 0, lastId = null, streak = 0;
const VOICE = {      // [asking for a trick, asking for food]
  kid: ['Do the {t}! Do it! DO IT!', 'Can I have {f}? Pleeease?'], granny: ['Would you show me the {t}, dear?', 'A little {f}, dear, if it is no trouble.'], businessman: ['{t}. I have a meeting at nine.', '{f}. On my desk. I mean, plate.'], influencer: ['{t}, but slower, I am filming.', 'My followers need to see {f}.'],
  critic: ['I hear your {t} is... adequate.', 'The {f}. Surprise me.'], punk: ['Oi! {t}! Make it loud!', 'Oi, chef! {f}!'], couple_a: ['Do the {t}, it is our anniversary!', 'We will share the {f}.'], couple_b: ['They bet me you cannot do a {t}.', 'Two forks, one {f}?'], birthday: ['Birthday {t}! It is the law!', 'Birthday {f}, please!'], sumo: ['{t}. I am patient. For now.', '{f}. Large. Then again.'],
  tourist: ['Is this the famous {t}?', 'One {f}! I practised saying that!'], chefrival: ['Bet you drop the {t}.', 'I make better {f}. Prove me wrong.'], uncle: ['Back in my day everyone did the {t}!', '{f}! And do not tell my wife.'], idol: ['{t}, on the beat, two, three...', '{f}, please, before the encore!'], salaryman: ['A {t}, please. It has been a long day.', '{f}. It has been a very long day.'], scientist: ['Demonstrate the {t}. For science.', 'I require one sample of {f}.']
};
const PLAIN = ['Show us the {t}!', 'I would love some {f}!'];
const clear = () => { if (act && TF.guests && TF.guests.want) TF.guests.want(act.guest, null); act = null; };
const rate = S => S.mods.requests === undefined ? 1 : +S.mods.requests || 0;
const on = S => S && S.phase === 'mains' && scored(S) && rate(S) > 0;
const gapFor = S => S.rng.range(14, 20) / rate(S);
const usableTricks = S => TF.tricks.reader.usable().map(t => t.id).concat(S.tricks && S.tricks.includes('sky') && S.foods.length ? ['sky'] : []);
/* what could somebody reasonably want right now? Fresh tricks and foods you have not just served come first */
const pick = S => { const tr = usableTricks(S).filter(id => id !== lastId), fo = S.foods.filter(id => id !== lastId && TF.routines[id]), l = [];
  for (const id of tr) { if (id === 'sky' && !G.dishes.some(d => d.phase === 'cook')) continue; const f = G.staleMult(id); if (f > .55) l.push(['trick', id, (id === 'spin' ? .35 : 1) * f]); }
  for (const id of fo) if (S.left > 26 || G.dishes.some(d => d.id === id)) l.push(['food', id, 1.1 / (1 + (S.foodsDone[id] || 0) * .35)]);
  if (!l.length) return null; let sum = l.reduce((a, q) => a + q[2], 0), r = S.rng() * sum; for (const q of l) { r -= q[2]; if (r <= 0) return q; } return l[l.length - 1]; };
/* a dish needs cooking first, so food gets its own cook time on top of the 14 s */
const timeFor = (type, id) => { if (type === 'trick') return 14; const r = TF.routines[id], d = G.dishes.find(q => q.id === id); return d ? 14 : 14 + r.cook.reduce((a, c) => a + c.side * G.D().cook, 0) * .8 + 4; };
const ask = S => { const p = pick(S), n = TF.guests ? TF.guests.count() : 0; if (!p || !n) { next = S.t + 4; return; } const [type, id] = p, g = S.rng.int(0, n - 1), who = TF.guests.list && TF.guests.list[g], v = who && VOICE[who.id] || PLAIN, nm = type === 'trick' ? TF.trickDefs[id].name : TF.routines[id].name; const T = Math.min(timeFor(type, id), Math.max(6, S.left - 1)), text = v[type === 'trick' ? 0 : 1].replace('{t}', nm).replace('{f}', type === 'food' ? nm.toLowerCase() : nm), ln = text[0].toUpperCase() + text.slice(1);
  act = { guest: g, id, type, name: nm, line: ln, time: T, born: S.t, left: T }; lastId = id; if (TF.guests && TF.guests.want) TF.guests.want(g, id); if (TF.guests && TF.guests.say) TF.guests.say(g, ln, 2.6); sfx('cue', { vol: .6 }); TF.emit('request', act); };
const done = e => { const S = G.S, a = act; if (!a) return; const quick = C(a.left / a.time), pay = (.8 + .6 * quick) * G.D().pay * (S.kiaiT > 0 ? 2 : 1), at = TF.guests.plate(a.guest); clear(); streak++; if (!S.noMeter) { S.tips += pay; S.score += Math.round(pay * 100); G.addMeter((7 + Math.min(4, streak)) * G.D().gain); } sfx('coin'); if (TF.guests && TF.guests.react) TF.guests.react(a.guest, 'love', 1); G.say('Just what I wanted!  +$' + pay.toFixed(2), [at[0], at[1] + 1.1, at[2]], 'perfect'); TF.emit('requestDone', { guest: a.guest, id: a.id, type: a.type, pay, quick, streak }); next = S.t + gapFor(S); };
const miss = () => { const S = G.S, a = act; clear(); streak = 0; G.addMeter(-2 * G.D().pen); if (TF.guests && TF.guests.react) TF.guests.react(a.guest, 'boo', .4); TF.emit('requestFail', { guest: a.guest, id: a.id, type: a.type }); next = S.t + gapFor(S) * .8; };
TF.on('land', e => { if (act && act.type === 'trick' && e.id === act.id && !e.beat && on(G.S)) done(e); });
TF.on('plate', e => { if (act && act.type === 'food' && e.id === act.id && e.q !== 'over' && on(G.S)) done(e); });

TF.events = { get active() { return act; }, combos: COMBOS, found: () => Object.assign({}, book()), clear, forget() { mem = null; } };
TF.mod({ name: 'events',
  shiftStart(S) { clear(); Object.assign(X, { land: [], fire: -99, hearts: [], heartNow: false, strideN: 0, low: false, cool: {}, count: {} }); mem = null; lastId = null; streak = 0; next = 0; },
  update(dt, S) { if (!on(S)) { if (act) clear(); next = 0; return; } if (!next) next = S.t + S.rng.range(6, 9) / Math.min(1.5, rate(S)); if (act) { act.left = act.time - (S.t - act.born); if (act.left <= 0) miss(); } else if (S.t >= next && S.left > 8) ask(S); },
  shiftEnd() { clear(); } });
TF.on('mode', ({ mode }) => { if (mode === 'title') clear(); });
})();

