/* TeppanYaki: Freestyle — career: venues, tables, goals, shop, set list, mastery, achievements, records, daily, trick attack.
   Owner: CAREER agent.

   ============================ API (for UI / TRAIN / EVENTS / TRICKS) ============================
   DATA
     TF.career.venues   [{id,name,jp,blurb,starsToUnlock, levels:[ids]}]                5, in order
     TF.career.levels   [{id,n(1-20),venue,name,jp,blurb, rules:[short strings: what is special here], boss:bool, isNew:[food ids first seen here],
                          foods, party, dessert:id|false, dur, stars:{tips[3],plates[3]}, mods, goals:[{id,text,cash,check(result)}]}]
     TF.career.shop     {tricks:[{id,name,jp,blurb,how,seq,tier,cost,gain}], cosmetics:[{id,slot:'hat|coat|spatula|flame',name,blurb,cost,need|null}]}
                        (shop.tricks is live: it reads TF.trickDefs, cheapest first, without flip)
     TF.career.achievements  [{id,name,text,cash,secret?}]   earned ones: profile.achievements[id] = date string
     TF.career.ranks    [{at,name,jp}]                        chef ranks by points
   PLAYER
     TF.career.profile  {money, stars{levelId:0-3}, best{levelId:{tips,score,combo,diff}}, owned[], setList[], cosmetics{owned[],equipped{hat,coat,spatula,flame}},
                         mastery{id:{count,perfects,streak,rank 0-3}}, achievements{id:date}, goals{levelId:[ids]}, plays{levelId:n}, totals{…}, tutorialDone, daily{date,best,plays,days},
                         attackBest, endlessBest{score,tips,time}, chefRank, seen{}}     (always current; saved automatically)
     totalStars()  maxStars()   chefRank() -> {i,name,jp,points,at,next|null,p 0..1}
     masteryOf(id) -> {id,name,count,perfects,streak,rank,rankName,next:{count,perfects}|null,p 0..1}     masteryList() -> all foods + tricks
     goalsOf(levelId) -> [{id,text,cash,done}]
   PLAYING
     start(id, extra)   the easy way in: id = level id | 'attack' | 'daily' | 'endless' | level object. Picks kind and seed, calls TF.play.
     level(id)          also accepts 'daily', 'attack', 'endless', 'demo', 'test'
     isUnlocked(id)     lockReason(id) -> '' or text   venueUnlocked(vid)   venueLockReason(vid)   next(levelId) -> level|null   suggested() -> level to highlight
     demoLevel()  attackLevel() (has .medals [bronze,silver,gold] scores)  daily([dateStr]) (has .date .twist .seed .stars)  endlessLevel()
     activeTricks(kind, level) -> ids usable in that session, or null = everything (training, tutorial, demo, sims)
     owned() -> owned trick ids including 'flip'
     party.start(['Ann','Bo'], rounds) / party.turn() -> {name,round,level}|null / party.standings()  pass-and-play Trick Attack; scores record themselves
   SHOP — every action returns {ok, why, cost}; `why` is display text when ok is false
     canBuy(id)  buyTrick(id)  buyCosmetic(id)  buy(id) (either)     isOwned(id)
     equip(id) (cosmetic)   equipped() -> {hat,coat,spatula,flame}   preview(id|null) (shows on chef without owning; null restores)
     toggleSet(id)  inSet(id)  slots() -> size now   nextSlot() -> {stars,slots}|null
   AFTER A SHIFT
     TF.career.lastReward  {kind, money (earned now), breakdown[{label,cash}], stars, oldStars, newStars, best (new record? bool), score, bestScore, goals[{id,text,done,cash,isNew}],
                            unlocks[{type:'venue'|'level'|'slot'|'trick'|'cosmetic',id,name}], mastery[{id,name,rank,rankName,rankUp,count,perfects}], achievements[{id,name,text,cash}], rankUp|null, medal 0-3 (attack), balance}
                            Ready before any other 'shiftEnd' listener runs; also on result.reward. result.run holds detailed counts (see newRun).
     finishTutorial()   grants Spatula Spin, returns {trick:'spin', first:bool}
     bump(key, n)       other modules may count things: totals[key] += n (e.g. 'requests')
     reset()            wipe progress
   BUS: emits 'career' {what:'buy'|'equip'|'set'|'reward'|'tutorial'|'reset', id}. Listens to land, plate, dishDone, burn, fail, combo, requestDone, shiftEnd.

   LEVEL MODS (level.mods): trickPay{staleId:x} cook drain tipPay platePay (read by the core)
     beatPay{'regex on the beat name':x}  guestPay{archetype:{perfect,good,over}} multipliers  diff{ring,win,pen,draw,food,gain} multiplies the difficulty
     stale (repetition hurts x)  wind (landing rings drift)  dark (0..1 lights down, fire lights the room)  overtime (endless: plates buy time)
     requests (EVENTS: 0 none, 1 normal, 2 double rate)
   ================================================================================================= */
(() => {
'use strict';
const TF = window.TF, C = TF.clamp, VERSION = 1;

/* =========================== TUNING — every number that matters lives here =========================== */
const T = {
  /* star targets per level: [tips x3], [plates x3]. Balance report: notes/balance.md */
  stars: {
    alley1: [[15, 24, 31], [2, 4, 6]], alley2: [[18, 34, 48], [3, 5, 7]], alley3: [[20, 38, 52], [3, 5, 7]], alley4: [[23, 42, 55], [4, 6, 8]],
    bamboo1: [[23, 41, 52], [3, 5, 7]], bamboo2: [[25, 42, 52], [4, 5, 6]], bamboo3: [[24, 42, 55], [4, 5, 7]], bamboo4: [[27, 43, 55], [3, 5, 7]],
    harbor1: [[30, 46, 57], [4, 5, 8]], harbor2: [[31, 52, 67], [3, 5, 7]], harbor3: [[27, 45, 57], [3, 5, 7]], harbor4: [[30, 48, 61], [4, 6, 8]],
    skyline1: [[32, 46, 57], [4, 5, 7]], skyline2: [[23, 41, 52], [4, 5, 7]], skyline3: [[37, 57, 71], [4, 5, 7]], skyline4: [[35, 49, 59], [4, 6, 8]],
    palace1: [[33, 49, 60], [4, 6, 8]], palace2: [[34, 49, 59], [4, 6, 8]], palace3: [[28, 42, 59], [4, 5, 7]], palace4: [[42, 62, 82], [5, 7, 9]],
    daily: [[26, 42, 56], [3, 5, 7]]
  },
  /* how fast the crowd cools, on top of the core's drain. With full routines a drain of 1 keeps every meter at 90; this is the main difficulty curve.
     A table's own mods.drain (its personality) multiplies it. */
  drain: { alley1: 1.8, alley2: 2, alley3: 2.2, alley4: 2.35, bamboo1: 2.4, bamboo2: 2.45, bamboo3: 2.5, bamboo4: 2.55, harbor1: 2.55, harbor2: 2.6, harbor3: 2.65, harbor4: 2.7, skyline1: 2.75, skyline2: 2.75, skyline3: 2.75, skyline4: 2.85, palace1: 2.85, palace2: 2.9, palace3: 2.9, palace4: 3, daily: 2.6, endless: 2.1 },
  trickCoin: .035,                                        // guests toss coins for a landed freestyle trick: dollars per point of value (stale tricks earn nothing)
  venueStars: { alley: 0, bamboo: 4, harbor: 10, skyline: 16, palace: 21 },
  kindness: 3,                                            // this many finished tries also opens the next table
  trickCost: { spin: 0, toss: 40, sky: 75, double: 120, shaker: 160, drum: 200, behind: 240, eggroll: 290, steam: 340, hattrick: 400, cyclone: 500, thunder: 650, flamewrite: 800 },
  tierCost: [0, 60, 200, 400, 700],                       // for a trick missing from the table above
  slots: [[0, 4], [9, 5], [18, 6], [28, 7], [40, 8]],     // [stars, set-list size]
  firstClear: [15, 20, 35], bossClear: 50,                // one-time cash for each new star, and for beating a boss
  attackMedals: [700, 3500, 6500], attackPay: 200, attackPayMax: 30,   // $1 per 200 points, up to $30
  masteryTrick: [[10, 3], [35, 12], [90, 40]], masteryFood: [[5, 1], [20, 8], [50, 25]], masteryCash: [20, 50, 120],
  endless: { start: 45, perfect: 9, good: 6, over: 1, fade: 260, ramp: 150 },   // seconds a plate buys, fading to nothing
  rankPts: { star: 10, mastery: 5, achievement: 4 }
};
const RANKS = [[0, 'Dish Pit', '皿洗い'], [30, 'Prep Cook', '下ごしらえ'], [90, 'Line Cook', '焼き方'], [170, 'Grill Hand', '鉄板番'], [270, 'Showman', '芸人'], [380, 'Headliner', '花形'], [500, 'Iron Artist', '鉄人'], [640, 'Grand Master', '名人'], [780, 'Living Flame', '炎神']].map(r => ({ at: r[0], name: r[1], jp: r[2] }));
const RANK_NAMES = ['', 'Bronze', 'Silver', 'Gold'];

/* beat names other modules use, as patterns */
const DRAW = '^(yolk|sunny|lucky|hypno)', FIRE = 'fire|flamb|volcano|blaze|torch', RX_DRAW = new RegExp(DRAW, 'i'), RX_FIRE = new RegExp(FIRE, 'i');

/* =========================== goals: small builders, all read the result =========================== */
const run = r => r.run || newRun(), kindsOf = r => Object.keys(r.kinds || {}).filter(id => TF.trickDefs[id] && r.kinds[id] > 0);
const nameOf = id => (TF.trickDefs[id] && TF.trickDefs[id].name) || (TF.routines[id] && TF.routines[id].name) || id;
const g = (id, text, cash, check) => ({ id, text, cash, check });
const GO = {
  combo: (n, c) => g('combo', `Reach a ${n}-hit combo`, c, r => r.bestCombo >= n),
  plates: (n, c) => g('plates', `Serve ${n} plates`, c, r => r.plates >= n),
  perfect: (n, c) => g('perfect', `Serve ${n} perfect plate${n > 1 ? 's' : ''}`, c, r => r.stats.perfect >= n),
  clean: c => g('clean', 'Burn nothing', c, r => !r.stats.burnt && r.plates >= 2),
  steady: (n, c) => g('steady', n ? `Miss no more than ${n}` : 'Miss nothing at all', c, r => r.stats.missed <= n && r.plates >= 2),
  food: (id, n, text, c) => g('food_' + id, text, c, r => (r.foods[id] || 0) >= n),
  dessert: c => g('dessert', 'Earn the dessert finale and finish it', c, r => !!r.dessert),
  kiai: (n, c) => g('kiai', n > 1 ? `Unleash Kiai ${n} times` : 'Unleash your Kiai', c, r => r.kiai >= n),
  crowd: (n, c) => g('crowd', `Keep the crowd above ${n} on average`, c, r => r.avg >= n),
  flair: (n, c) => g('flair', `Land ${n} beats with perfect timing`, c, r => r.stats.perfects >= n),
  variety: (n, c) => g('variety', `Show ${n} different tricks`, c, r => kindsOf(r).length >= n),
  stride: (n, c) => g('stride', `Save ${n} dishes in stride (second hand, mid-act)`, c, r => r.stats.stride >= n),
  streak: (n, c) => g('streak', `${n} perfect beats without a miss`, c, r => r.bestStreak >= n),
  menu: (n, c) => g('menu', `Serve ${n} different foods`, c, r => Object.keys(r.foods).filter(f => r.foods[f] > 0 && (!TF.routines[f] || TF.routines[f].course === 'main')).length >= n),
  beat: (id, rx, n, text, c) => g(id, text, c, r => { let k = 0; const b = run(r).beats; for (const q in b) if (new RegExp(rx, 'i').test(q)) k += b[q]; return k >= n; }),
  tips: (n, c) => g('tips', `Take home $${n} in tips`, c, r => r.tips >= n),
  peak: c => g('peak', 'Drive the Crowd lantern to the very top', c, r => run(r).peak >= 99)
};

/* =========================== venues and tables =========================== */
const VENUES = [
  { id: 'alley', name: 'Lantern Alley', jp: '横丁', blurb: 'Five stools, one grill, and rain that never tips.' },
  { id: 'bamboo', name: 'Bamboo House', jp: '竹庵', blurb: 'Paper lanterns, polite applause, very flammable walls.' },
  { id: 'harbor', name: 'Pier Nine Grill', jp: '港', blurb: 'The catch is fresh. So is the wind.' },
  { id: 'skyline', name: 'Skyline Rooftop', jp: '天空', blurb: 'Forty floors up, and every one of them is watching.' },
  { id: 'palace', name: 'The Golden Theatre', jp: '金殿', blurb: 'Red curtain, gold grill, live cameras. No pressure.' }
].map(v => Object.assign(v, { starsToUnlock: T.venueStars[v.id], levels: [] }));

const L = (id, name, jp, blurb, rules, foods, party, dessert, mods, goals, more) => Object.assign({ id, venue: id.replace(/\d+$/, ''), name, jp, blurb, rules, foods, party, dessert, dur: 90, mods: Object.assign({}, mods, { drain: T.drain[id] * (mods.drain || 1) }), goals, boss: /4$/.test(id), stars: { tips: T.stars[id][0], plates: T.stars[id][1] } }, more || {});
const LEVELS = [
  /* ---- Lantern Alley: egg, onion, shrimp ---- */
  L('alley1', 'Soft Opening', '初日', 'Two customers, one egg order. One of them only came in to dry off.', ['A patient crowd: the Crowd lantern drains slowly'],
    ['egg'], ['salaryman', 'tourist'], false, { drain: .8, requests: 0 },
    [GO.plates(3, 10), GO.beat('hearts', DRAW, 2, 'Draw 2 yolk pictures', 10), GO.combo(4, 15)], { dur: 75 }),
  L('alley2', 'Rainy Regulars', '雨宿り', 'They have eaten here every night for nine years and would like to see something new.', ['Onion is on the menu', 'Volcano beats pay 1.5x'],
    ['egg', 'onion'], ['uncle', 'granny', 'salaryman'], 'flambe', { drain: .9, beatPay: { 'volcano': 1.5 }, requests: .5 },
    [GO.food('onion', 2, 'Send off 2 onion trains', 15), GO.clean(10), GO.variety(2, 15)]),
  L('alley3', "Kids' Birthday", '誕生日', 'Somebody is turning six and has seen your yolk heart online. Expectations are high.', ['Yolk drawings pay double', 'Kids forgive: failed tricks cost less'],
    ['egg', 'onion', 'shrimp'], ['kid', 'birthday', 'uncle', 'granny'], 'flambe', { beatPay: { [DRAW]: 2 }, diff: { pen: .7 }, requests: 1 },
    [GO.beat('hearts', DRAW, 3, 'Draw 3 yolk pictures', 15), GO.dessert(20), GO.crowd(70, 15)]),
  L('alley4', 'The Critic', '評論家', 'The Critic wrote "adequate" once, in 1998. The restaurant framed it.', ['Boss table', 'The Critic pays triple for perfect plates, nothing for overdone', 'Repeats go stale faster'],
    ['egg', 'onion', 'shrimp'], ['businessman', 'critic', 'influencer'], 'flambe', { stale: 1.25, guestPay: { critic: { perfect: 3, over: 0 } }, requests: 1 },
    [GO.perfect(2, 20), GO.steady(3, 20), GO.combo(10, 25)]),
  /* ---- Bamboo House: steak, rice ---- */
  L('bamboo1', 'Garden Party', '園遊会', 'Steak has arrived. So has everyone who heard that steak has arrived.', ['Steak is on the menu', 'Steak beats pay 1.3x'],
    ['steak', 'egg', 'onion'], ['uncle', 'businessman', 'tourist', 'granny'], 'crepe', { trickPay: { steak: 1.3 }, requests: 1 },
    [GO.food('steak', 2, 'Serve 2 steaks', 20), GO.kiai(1, 15), GO.variety(3, 20)]),
  L('bamboo2', 'Date Night', '逢瀬', 'It is their third date. Do not make it about you. Actually, do.', ['Hearts of any kind pay double', 'Heart rice is on the menu', 'Fire near the hair: thunder and cyclone pay half'],
    ['rice', 'egg', 'steak'], ['couple_a', 'couple_b'], 'crepe', { beatPay: { 'heart': 2 }, trickPay: { thunder: .5, cyclone: .5 }, drain: .95, requests: 1 },
    [GO.beat('hearts', 'heart', 4, 'Make 4 hearts beat', 20), GO.dessert(25), GO.crowd(75, 20)]),
  L('bamboo3', 'Tea Circle', '茶会', 'Two grandmothers, one critic, no small talk. They clap softly and remember everything.', ['Loud tricks (drum, thunder) pay half', 'Graceful tricks (toss, sky, behind) pay 1.5x', 'Plates pay 1.5x'],
    ['shrimp', 'rice', 'onion', 'egg'], ['granny', 'critic', 'granny', 'uncle'], 'mochi', { trickPay: { drum: .5, thunder: .5, toss: 1.5, sky: 1.5, behind: 1.5 }, platePay: 1.5, requests: 1 },
    [GO.steady(2, 25), GO.perfect(3, 25), GO.food('mochi', 1, 'Finish with mochi', 25)]),
  L('bamboo4', 'The Rival', '好敵手', 'Opened across the street, copied your menu, and came by tonight to watch you sweat.', ['Boss table', 'The Rival has seen it before: repeats go stale 1.6x faster'],
    ['steak', 'shrimp', 'rice', 'egg'], ['punk', 'chefrival', 'influencer', 'tourist'], 'flambe', { stale: 1.6, requests: 1 },
    [GO.variety(5, 30), GO.combo(12, 30), GO.streak(15, 30)]),
  /* ---- Pier Nine Grill: zucchini, scallop, gyoza ---- */
  L('harbor1', 'Windy Pier', '海風', 'Lovely sea breeze tonight. It has already taken two hats and a menu.', ['Wind: landing rings drift while food is in the air', 'Tosses pay 1.3x', 'Zucchini is on the menu'],
    ['zucchini', 'shrimp', 'egg', 'steak'], ['tourist', 'uncle', 'kid', 'punk'], 'crepe', { wind: 1, trickPay: { flip: 1.3, toss: 1.3, sky: 1.3, double: 1.3 }, requests: 1 },
    [GO.food('zucchini', 2, 'Serve 2 zucchini', 20), GO.steady(3, 25), GO.stride(4, 25)]),
  L('harbor2', 'Bachelor Party', '前夜祭', 'The groom would like fire. The best man would like more fire. The groom has regrets.', ['Anything on fire pays 1.6x', 'Loud crowd: the Crowd lantern drains faster, tips pay 1.2x'],
    ['steak', 'onion', 'shrimp', 'zucchini'], ['punk', 'uncle', 'birthday', 'salaryman', 'influencer'], 'flambe', { beatPay: { [FIRE]: 1.6 }, drain: 1.12, tipPay: 1.2, requests: 1.5 },
    [GO.beat('fire', FIRE, 5, 'Land 5 fire beats', 25), GO.kiai(4, 25), GO.peak(30)]),
  L('harbor3', "Fishermen's Supper", '漁師飯', 'Up since three, home by ten, and no patience for a dry scallop.', ['Seafood beats pay 1.4x', 'Scallops are on the menu', 'Hungry crew: plates pay 1.4x'],
    ['scallop', 'shrimp', 'zucchini', 'rice'], ['uncle', 'salaryman', 'uncle', 'granny', 'punk'], 'mochi', { trickPay: { scallop: 1.4, shrimp: 1.4 }, platePay: 1.4, requests: 1 },
    [GO.food('scallop', 2, 'Serve 2 rounds of scallops', 25), GO.plates(8, 25), GO.clean(20)]),
  L('harbor4', 'Sumo Feast', '大相撲', 'The whole stable is here. Reinforce the stools and light everything.', ['Boss table', 'Plates pay double', 'The grill runs hot: food cooks 1.2x faster', 'Gyoza is on the menu'],
    ['gyoza', 'steak', 'scallop', 'shrimp', 'rice'], ['sumo', 'sumo', 'chefrival', 'sumo'], 'mochi', { platePay: 2, cook: 1.2, requests: 1 },
    [GO.plates(9, 35), GO.menu(4, 30), GO.stride(5, 35)]),
  /* ---- Skyline Rooftop: noodles, lobster ---- */
  L('skyline1', 'Blackout', '停電', 'The power is out across the district. Luckily, you are on fire.', ['Lights out: the grill and your flames light the room', 'Fire beats pay 1.5x', 'Noodles are on the menu'],
    ['noodles', 'steak', 'onion', 'gyoza'], ['businessman', 'couple_a', 'couple_b', 'scientist'], 'flambe', { dark: 1, beatPay: { [FIRE]: 1.5 }, requests: 1 },
    [GO.food('noodles', 2, 'Serve 2 noodles in the dark', 30), GO.dessert(30), GO.flair(35, 30)]),
  L('skyline2', 'Health Inspector', '検査官', 'A clipboard, a tiny flashlight, and no sense of wonder. Yet.', ['Drops and burns cost 1.8x', 'The Inspector pays 4x for a perfect plate'],
    ['egg', 'noodles', 'scallop', 'zucchini', 'rice'], ['salaryman', 'scientist', 'critic', 'tourist'], 'crepe', { diff: { pen: 1.8 }, guestPay: { scientist: { perfect: 4, over: 0 } }, requests: .7 },
    [GO.steady(1, 40), GO.clean(25), GO.perfect(3, 35)]),
  L('skyline3', 'The Merger', '商談', 'Nine figures on the table, and they keep looking at the lobster.', ['Big spenders: crowd tips pay 1.4x', 'Short attention: the Crowd lantern drains 1.25x faster', 'Lobster is on the menu'],
    ['lobster', 'steak', 'noodles', 'shrimp'], ['businessman', 'businessman', 'critic', 'salaryman', 'influencer'], 'flambe', { tipPay: 1.4, drain: 1.25, requests: 1 },
    [GO.food('lobster', 2, 'Serve 2 lobsters', 35), GO.tips(65, 35), GO.variety(6, 35)]),
  L('skyline4', 'Idol Crew', 'アイドル', 'Four million followers, one encore, and they know every drum fill you do not.', ['Boss table', 'Rhythm (drum, thunder, heart rice) pays 1.6x', 'Double requests', 'Repeats go stale 1.3x faster'],
    ['rice', 'gyoza', 'lobster', 'egg', 'onion'], ['influencer', 'idol', 'punk', 'idol', 'kid'], 'crepe', { trickPay: { drum: 1.6, thunder: 1.6, rice: 1.6 }, stale: 1.3, requests: 2 },
    [GO.combo(15, 40), GO.kiai(4, 35), GO.streak(25, 40)]),
  /* ---- The Golden Theatre ---- */
  L('palace1', 'Full House', '満員御礼', 'Seven guests, one of you. The math is not your problem; the grill is.', ['Seven guests', 'Plates pay 1.4x'],
    ['shrimp', 'steak', 'noodles', 'zucchini', 'egg', 'gyoza'], ['tourist', 'kid', 'businessman', 'idol', 'granny', 'punk', 'uncle'], 'mochi', { platePay: 1.4, requests: 1.3 },
    [GO.plates(10, 40), GO.menu(5, 40), GO.stride(6, 40)]),
  L('palace2', 'Red-Hot Rehearsal', '猛火', 'The stage crew turned the grill to eleven. It only goes to ten.', ['Food cooks 1.4x faster', 'Fire beats pay 1.5x', 'Second hand is your best friend'],
    ['steak', 'scallop', 'onion', 'gyoza', 'lobster'], ['punk', 'scientist', 'chefrival', 'birthday', 'sumo'], 'flambe', { cook: 1.4, beatPay: { [FIRE]: 1.5 }, requests: 1 },
    [GO.clean(45), GO.stride(7, 40), GO.peak(45)]),
  L('palace3', "Masters' Table", '名人会', 'Two critics, one rival, and somebody’s grandmother. Fear the grandmother.', ['Every perfect plate pays double, overdone pays nothing', 'Repeats go stale 1.5x faster', 'Mistakes cost 1.3x'],
    ['lobster', 'egg', 'rice', 'scallop', 'noodles'], ['critic', 'chefrival', 'granny', 'critic', 'scientist'], 'crepe', { guestPay: { '*': { perfect: 2, over: 0 } }, stale: 1.5, diff: { pen: 1.3 }, requests: 1 },
    [GO.perfect(4, 50), GO.steady(1, 50), GO.variety(7, 50)]),
  L('palace4', 'The Televised Final', '決勝', 'Live in eleven countries. Your grandmother is in the front row with a sign.', ['The final: 110 seconds', 'Everything pays 1.2x, everything drains 1.2x', 'Double requests', 'Repeats go stale 1.4x faster'],
    ['steak', 'egg', 'onion', 'shrimp', 'rice', 'lobster'], ['critic', 'influencer', 'granny', 'idol', 'sumo', 'chefrival', 'birthday'], 'flambe', { drain: 1.2, tipPay: 1.2, platePay: 1.2, stale: 1.4, requests: 2 },
    [GO.combo(18, 75), GO.dessert(60), GO.crowd(70, 75)], { dur: 110 })
];
const foodSeen = new Set(); LEVELS.forEach((l, i) => { l.n = i + 1; l.isNew = l.foods.concat(l.dessert || []).filter(f => !foodSeen.has(f) && foodSeen.add(f)); VENUES.find(v => v.id === l.venue).levels.push(l.id); });

/* =========================== shop =========================== */
const K = (id, slot, name, blurb, cost, need) => ({ id, slot, name, blurb, cost, need: need || null });
/* need: {stars:n} or {level:id} (at least one star there) */
const COSMETICS = [
  K('hat_toque', 'hat', 'Tall Toque', 'The classic. Forty pleats, none ironed.', 0),
  K('hat_band', 'hat', 'Headband', 'Absorbs sweat and self-doubt.', 60),
  K('hat_knot', 'hat', 'Top Knot', 'Aerodynamic. Allegedly.', 120),
  K('hat_kasa', 'hat', 'Straw Kasa', 'Keeps the rain off and the mystery on.', 180, { stars: 6 }),
  K('hat_mask', 'hat', 'Festival Mask', 'Nobody can see you panic.', 320, { stars: 16 }),
  K('hat_crown', 'hat', 'Iron Crown', 'Win the final. Then it fits.', 500, { level: 'palace4' }),
  K('coat_white', 'coat', 'House Whites', 'Clean for up to four minutes.', 0),
  K('coat_red', 'coat', 'Festival Red', 'Hides sauce. All of it.', 80),
  K('coat_wave', 'coat', 'Wave Print', 'For chefs who go with the flow.', 150),
  K('coat_asanoha', 'coat', 'Asanoha Weave', 'Six-pointed stars, sewn with patience.', 220, { stars: 9 }),
  K('coat_flame', 'coat', 'Flame Hem', 'Technically a safety violation.', 300, { stars: 14 }),
  K('coat_night', 'coat', 'Midnight Indigo', 'The city lights come with it.', 400, { stars: 22 }),
  K('coat_gold', 'coat', 'Golden Brocade', 'Weighs six kilos. Worth it.', 800, { stars: 36 }),
  K('spat_steel', 'spatula', 'Shop Steel', 'Older than you. Better at flipping.', 0),
  K('spat_bamboo', 'spatula', 'Bamboo Grip', 'Light, quiet, slightly singed.', 70),
  K('spat_neon', 'spatula', 'Neon Edge', 'Hums. Nobody knows why.', 200, { stars: 8 }),
  K('spat_ember', 'spatula', 'Ember Forged', 'Still warm from the smith.', 330, { stars: 18 }),
  K('spat_gold', 'spatula', 'Gilded Blade', 'Too soft to scrape with. Do it anyway.', 480, { stars: 26 }),
  K('spat_dragon', 'spatula', 'Dragon Spine', 'It chose you. It also costs money.', 700, { stars: 38 }),
  K('flame_classic', 'flame', 'Hearth Orange', 'Fire-coloured fire.', 0),
  K('flame_blue', 'flame', 'Ghost Blue', 'Hotter than it looks, and it looks hot.', 110),
  K('flame_jade', 'flame', 'Jade', 'Good fortune, medium rare.', 210, { stars: 10 }),
  K('flame_violet', 'flame', 'Violet', 'The front row will gasp in purple.', 280, { stars: 20 }),
  K('flame_gold', 'flame', 'Imperial Gold', 'Applause in the shape of fire.', 600, { stars: 34 })
];
const FREE = COSMETICS.filter(c => !c.cost).map(c => c.id), START_STYLE = { hat: 'hat_toque', coat: 'coat_white', spatula: 'spat_steel', flame: 'flame_classic' };

/* =========================== achievements: test(profile, result, run) after every saved session =========================== */
const A = (id, name, text, cash, test, secret) => ({ id, name, text, cash, test, secret: !!secret });
const isShift = r => r.kind === 'shift';
const ACH = [
  A('first', 'Order Up', 'Finish your first shift', 10, (p, r) => isShift(r)),
  A('hearts', 'Bleeding Heart', 'Draw 25 yolk pictures', 30, p => p.totals.hearts >= 25),
  A('train', 'All Aboard', 'Send off 15 onion trains', 30, p => (p.mastery.onion || {}).count >= 15),
  A('perfectplate', 'Kiss the Chef', 'Serve 5 perfect plates in one shift', 30, (p, r) => r.stats.perfect >= 5),
  A('noburn', 'Smoke-Free Zone', '10 shifts in total without a burn', 30, p => p.totals.cleanShifts >= 10),
  A('burn', 'Charcoal Artist', 'Burn three dishes in one shift. They clapped, sort of', 5, (p, r) => r.stats.burnt >= 3, true),
  A('miss', 'It Was Like That When I Got Here', 'Miss 10 times in one shift and still get a star', 20, (p, r) => r.stats.missed >= 10 && r.stars >= 1 && isShift(r), true),
  A('splat100', 'Five-Second Rule', 'Drop 100 things over your career', 25, p => p.totals.missed >= 100),
  A('combo10', 'Warmed Up', 'Reach a 10-hit combo', 20, (p, r) => r.bestCombo >= 10),
  A('combo20', 'Flow State', 'Reach a 20-hit combo', 50, (p, r) => r.bestCombo >= 20),
  A('combo30', 'Do Not Blink', 'Reach a 30-hit combo', 120, (p, r) => r.bestCombo >= 30),
  A('streak30', 'Metronome', '30 perfect beats without a miss', 40, (p, r) => r.bestStreak >= 30),
  A('peak', 'Standing Ovation', 'Fill the Crowd lantern to the top', 25, (p, r, q) => q.peak >= 99.5 && isShift(r)),
  A('empty', 'Tough Room', 'Empty the Crowd lantern, then finish with a star anyway', 30, (p, r, q) => q.low <= .5 && r.stars >= 1 && isShift(r), true),
  A('comeback', 'Never in Doubt', 'Drop below 10 on the Crowd lantern, then reach 90', 50, (p, r, q) => q.comeback),
  A('kiai6', 'Deep Breaths', 'Unleash Kiai 6 times in one shift', 40, (p, r) => r.kiai >= 6),
  A('dessert', 'Room for Dessert', 'Finish 10 dessert finales', 40, p => p.totals.desserts >= 10),
  A('variety', 'Whole Bag of Tricks', 'Show 8 different tricks in one session', 50, (p, r) => kindsOf(r).length >= 8),
  A('stride', 'Two Hands, One Brain', 'Save 60 dishes in stride', 40, p => p.totals.stride >= 60),
  A('hat', 'Hat Trick', 'Land something in the hat 10 times', 30, p => p.totals.hat >= 10),
  A('mouth', 'Say Ahh', 'Serve 150 plates over your career', 40, p => p.totals.plates >= 150),
  A('allfood', 'Read the Whole Menu', 'Cook every food on the menu at least once', 60, p => FOODS.every(f => (p.mastery[f] || {}).count > 0)),
  A('gold1', 'Second Nature', 'Take any trick or food to gold mastery', 60, p => Object.keys(p.mastery).some(k => p.mastery[k].rank >= 3)),
  A('gold5', 'Muscle Memory', 'Gold mastery in five things', 150, p => Object.keys(p.mastery).filter(k => p.mastery[k].rank >= 3).length >= 5),
  A('boss1', 'Adequate', 'Earn a star from The Critic', 40, p => p.stars.alley4 >= 1),
  A('boss5', 'Hi, Grandma', 'Earn a star at The Televised Final', 150, p => p.stars.palace4 >= 1),
  A('bosses3', 'No Notes', 'Three stars on every boss table', 300, p => LEVELS.filter(l => l.boss).every(l => p.stars[l.id] >= 3)),
  A('stars30', 'Constellation', 'Earn 30 stars', 80, () => totalStars() >= 30),
  A('stars60', 'The Whole Sky', 'Earn all 60 stars', 500, () => totalStars() >= 60),
  A('attack', 'Street Legal', 'Win a gold medal in Trick Attack', 60, (p, r) => r.kind === 'attack' && r.score >= T.attackMedals[2]),
  A('daily5', 'Regular', 'Play the daily table on 5 different days', 50, p => p.daily.days >= 5),
  A('master', 'Shokunin', 'Earn 3 stars at any table on Shokunin difficulty', 200, (p, r) => isShift(r) && r.diff === 'master' && r.stars >= 3),
  A('request25', 'You Asked for It', 'Answer 25 guest requests', 50, p => p.totals.requests >= 25),
  A('combos5', 'Secret Recipe', 'Find 5 hidden combos', 60, p => Object.keys(p.combos).length >= 5),
  A('fashion', 'Dressed to Grill', 'Wear nothing you started with', 40, p => Object.keys(START_STYLE).every(s => p.cosmetics.equipped[s] !== START_STYLE[s])),
  A('endless', 'Last Orders Was an Hour Ago', 'Last 3 minutes in Endless', 60, p => p.endlessBest.time >= 180)
];

/* =========================== profile =========================== */
const fresh = () => ({ v: VERSION, money: 0, stars: {}, best: {}, owned: ['flip'], setList: [], cosmetics: { owned: FREE.slice(), equipped: Object.assign({}, START_STYLE) }, mastery: {}, achievements: {}, goals: {}, plays: {}, combos: {},
  totals: { shifts: 0, earned: 0, tips: 0, plates: 0, perfectPlates: 0, burnt: 0, missed: 0, landed: 0, perfects: 0, stride: 0, desserts: 0, kiai: 0, hearts: 0, hat: 0, cleanShifts: 0, requests: 0, time: 0, score: 0, bestCombo: 0, attack: 0 },
  tutorialDone: false, daily: { date: '', best: 0, plays: 0, days: 0 }, attackBest: 0, endlessBest: { score: 0, tips: 0, time: 0 }, chefRank: 0, seen: {} });
const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
/* keep whatever is valid in an old save, fill the rest with defaults */
const merge = (def, sv) => { const o = {}; for (const k in def) { const d = def[k], s = isObj(sv) ? sv[k] : undefined; if (Array.isArray(d)) o[k] = Array.isArray(s) ? s.filter(q => typeof q === 'string') : d; else if (isObj(d)) o[k] = isObj(s) ? Object.assign({}, s, Object.keys(d).length ? merge(d, s) : {}) : d; else o[k] = typeof s === typeof d && (typeof s !== 'number' || isFinite(s)) ? s : d; } return o; };
const loadProfile = () => { const p = merge(fresh(), TF.save.get('profile', null)); p.v = VERSION; p.money = Math.max(0, p.money); if (!p.owned.includes('flip')) p.owned.unshift('flip'); p.owned = [...new Set(p.owned)]; p.setList = [...new Set(p.setList)].filter(id => id !== 'flip' && p.owned.includes(id));
  FREE.forEach(id => { if (!p.cosmetics.owned.includes(id)) p.cosmetics.owned.push(id); }); for (const s in START_STYLE) if (!p.cosmetics.owned.includes(p.cosmetics.equipped[s])) p.cosmetics.equipped[s] = START_STYLE[s];
  for (const k in p.stars) p.stars[k] = C(p.stars[k] | 0, 0, 3); for (const k in p.mastery) p.mastery[k] = Object.assign({ count: 0, perfects: 0, streak: 0, rank: 0 }, isObj(p.mastery[k]) ? p.mastery[k] : {}); return p; };
let P = loadProfile();
const save = () => { if (!TF.simming) TF.save.set('profile', P); };
const cash = v => Math.round(v * 100) / 100;

/* =========================== progress =========================== */
const byId = {}; LEVELS.forEach(l => { byId[l.id] = l; });
const totalStars = () => LEVELS.reduce((n, l) => n + (P.stars[l.id] || 0), 0);
const venueUnlocked = id => totalStars() >= (T.venueStars[id] || 0);
/* Trick Attack is about variety: whoever owns fewer than three grill tricks borrows the first ones for the minute */
const loan = () => { const own = P.owned.filter(id => TF.trickDefs[id] && TF.trickDefs[id].seq); return own.length > 2 ? [] : ['spin', 'toss', 'double'].filter(id => !own.includes(id)).slice(0, 3 - own.length); };
const lockReason = id => { const l = byId[id]; if (!l) return ''; if (P.stars[id] > 0) return ''; if (!venueUnlocked(l.venue)) return `Earn ${T.venueStars[l.venue]} stars to open ${VENUES.find(v => v.id === l.venue).name}`; const v = VENUES.find(q => q.id === l.venue), i = v.levels.indexOf(id); if (i <= 0) return ''; const p = v.levels[i - 1]; return P.stars[p] > 0 || P.plays[p] >= T.kindness ? '' : `Earn a star at ${byId[p].name}`; };
const slotsAt = n => { let s = 0; for (const [a, c] of T.slots) if (n >= a) s = c; return s; };
const points = () => totalStars() * T.rankPts.star + Object.keys(P.mastery).reduce((n, k) => n + P.mastery[k].rank, 0) * T.rankPts.mastery + Object.keys(P.achievements).length * T.rankPts.achievement;
const chefRank = () => { const pt = points(); let i = 0; RANKS.forEach((r, k) => { if (pt >= r.at) i = k; }); const r = RANKS[i], n = RANKS[i + 1] || null; return { i, name: r.name, jp: r.jp, points: pt, at: r.at, next: n, p: n ? (pt - r.at) / (n.at - r.at) : 1 }; };

/* mastery ranks */
const steps = id => id === 'spin' ? T.masteryTrick.map(q => [q[0], 0]) : TF.routines[id] ? T.masteryFood : T.masteryTrick;      // the spin never misses and is never perfect: landing it is enough
const rankOf = (id, m) => { let r = 0; steps(id).forEach((s, i) => { if (r === i && m.count >= s[0] && m.perfects >= s[1]) r = i + 1; }); return r; };
const masteryOf = id => { const m = P.mastery[id] || { count: 0, perfects: 0, streak: 0, rank: 0 }, k = Math.max(m.rank, rankOf(id, m)) /* an old save can hold more than its medal */, n = steps(id)[k]; return { id, name: nameOf(id), count: m.count, perfects: m.perfects, streak: m.streak, rank: k, rankName: RANK_NAMES[k], next: n ? { count: n[0], perfects: n[1] } : null, p: !n ? 1 : n[1] ? (C(m.count / n[0]) + C(m.perfects / n[1])) / 2 : C(m.count / n[0]) }; };

/* =========================== generated tables: daily, attack, endless, demo =========================== */
const dateStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const TWISTS = [
  { t: 'Fire sale: anything burning pays double.', m: { beatPay: { [FIRE]: 2 } } },
  { t: 'Heart day: every heart pays double.', m: { beatPay: { 'heart': 2 } } },
  { t: 'Hot plate: food cooks a third faster.', m: { cook: 1.33 } },
  { t: 'Slow burn: food cooks slowly, plates pay double.', m: { cook: .8, platePay: 2 } },
  { t: 'Sea breeze: landing rings drift in the wind.', m: { wind: 1 } },
  { t: 'Seen it all: repeats go stale twice as fast.', m: { stale: 2 } },
  { t: 'Lights out: cook by firelight.', m: { dark: 1 } },
  { t: 'Big spenders: crowd tips pay 1.5x, but patience is short.', m: { tipPay: 1.5, drain: 1.3 } },
  { t: 'Request night: the table will not stop asking.', m: { requests: 2.5 } },
  { t: 'Sky high: Sky Flips and Double Flips pay double.', m: { trickPay: { sky: 2, double: 2 } } },
  { t: 'Rhythm night: drums, thunder and heart rice pay double.', m: { trickPay: { drum: 2, thunder: 2, rice: 2 } } },
  { t: 'Fussy eaters: perfect plates pay triple, overdone pays nothing.', m: { guestPay: { '*': { perfect: 3, over: 0 } } } }
];
const FOODS = ['egg', 'onion', 'shrimp', 'steak', 'rice', 'zucchini', 'scallop', 'gyoza', 'noodles', 'lobster'], DESSERTS = ['flambe', 'crepe', 'mochi'];
const PARTY = ['kid', 'granny', 'businessman', 'influencer', 'critic', 'punk', 'couple_a', 'couple_b', 'birthday', 'sumo', 'tourist', 'chefrival', 'uncle', 'idol', 'salaryman', 'scientist'];
const draw = (rng, a, n) => { const l = a.slice(), o = []; while (o.length < n && l.length) o.push(l.splice(Math.floor(rng() * l.length), 1)[0]); return o; };
const daily = (date = dateStr()) => { const seed = TF.hash('teppan-' + date), rng = TF.rng(seed), tw = TWISTS[Math.floor(rng() * TWISTS.length)], n = 4 + (rng() < .5 ? 1 : 0);
  return { id: 'daily', daily: true, date, seed, name: 'Table of the Day', jp: '日替', blurb: tw.t, twist: tw.t, rules: [tw.t, 'Same guests, menu and luck for everyone today'], venue: VENUES[Math.floor(rng() * VENUES.length)].id, foods: draw(rng, FOODS, n), party: draw(rng, PARTY, rng.int(3, 6)), dessert: DESSERTS[Math.floor(rng() * 3)], dur: 90, mods: Object.assign({ requests: 1 }, tw.m, { drain: T.drain.daily * (tw.m.drain || 1) }), goals: [], boss: false, isNew: [], stars: { tips: T.stars.daily[0], plates: T.stars.daily[1] } }; };
const attackLevel = () => ({ id: 'attack', name: 'Trick Attack', jp: '技勝負', blurb: 'Sixty seconds, no orders, no mercy. Just show them.', rules: ['60 seconds', 'Score only: no cooking, no crowd drain', 'Variety is everything'], venue: 'dojo', foods: [], party: ['idol', 'punk', 'influencer', 'kid', 'uncle'], dessert: false, noOpener: true, dur: 60, mods: { drain: 0, requests: 0 }, goals: [], medals: T.attackMedals, stars: { tips: [1e9, 1e9, 1e9], plates: [0, 0, 0] }, isNew: [] });
const endlessLevel = () => ({ id: 'endless', endless: true, name: 'Endless Night', jp: '終夜', blurb: 'Every plate buys time. Nobody has ever seen closing.', rules: ['Plates add seconds to the clock', 'The crowd gets harder to please'], venue: venueUnlocked('skyline') ? 'skyline' : 'alley', foods: menuKnown(), party: ['salaryman', 'punk', 'influencer', 'granny', 'tourist'], dessert: false, dur: T.endless.start, mods: { overtime: 1, requests: 1, drain: T.drain.endless }, goals: [], isNew: [], stars: { tips: [1e9, 1e9, 1e9], plates: [0, 0, 0] } });
/* foods met so far, at least the first three */
const menuKnown = () => { const s = new Set(['egg', 'onion', 'shrimp']); LEVELS.forEach(l => { if (P.plays[l.id]) l.foods.forEach(f => s.add(f)); }); return FOODS.filter(f => s.has(f)).slice(-6); };
const demoLevel = () => { const v = TF.pick(VENUES.filter(q => venueUnlocked(q.id))); return { id: 'demo', name: 'Demo', venue: v.id, foods: ['egg', 'onion', 'steak', 'shrimp', 'rice'], party: ['kid', 'uncle', 'influencer', 'granny', 'tourist'], dessert: false, noOpener: true, dur: 75, mods: { requests: 0 }, goals: [], stars: { tips: [18, 32, 46], plates: [4, 7, 10] } }; };
const TEST = { id: 'test', name: 'Test table', venue: 'alley', foods: ['egg'], party: ['kid', 'uncle', 'influencer', 'granny', 'tourist'], mods: {}, goals: [], rules: [], isNew: [], stars: { tips: [18, 32, 46], plates: [4, 7, 10] } };
const level = id => id && typeof id === 'object' ? id : byId[id] || { daily, attack: attackLevel, endless: endlessLevel, demo: demoLevel, test: () => TEST }[id]?.() || TEST;

/* =========================== counting during a session =========================== */
function newRun() { return { beats: {}, perfects: {}, streak: {}, bestStreak: {}, trick: {}, plates: {}, perfectPlates: {}, served: 0, peak: 0, low: 100, comeback: false, requests: 0, combos: [], hat: 0, hearts: 0, coins: 0, time: 0 }; }
let R = newRun(), windT = 0, tosses = [], dark = null, darkK = 1, glow = 0, unlight = () => { if (dark !== null) { TF.post.exposure = dark; dark = null; } };
const G = TF.game, S = () => G.S, mods = () => (G.S && G.S.mods) || {};
const isTrick = id => !!TF.trickDefs[id];
TF.on('land', e => { const s = S(); if (!s) return; const id = e.id; R.beats[e.name] = (R.beats[e.name] || 0) + 1; if (!e.beat && isTrick(id)) R.trick[id] = (R.trick[id] || 0) + 1;
  if (e.q === 'perfect') { R.perfects[id] = (R.perfects[id] || 0) + 1; R.streak[id] = (R.streak[id] || 0) + 1; R.bestStreak[id] = Math.max(R.bestStreak[id] || 0, R.streak[id]); } else R.streak[id] = 0;
  if (id === 'egg' && RX_DRAW.test(e.name)) R.hearts++; if (/\bhat\b/i.test(e.name)) R.hat++;
  if (dark !== null && RX_FIRE.test(e.name)) glow = 1.6;
  /* coins on the counter */
  if (!e.beat && isTrick(id) && !s.noMeter && s.kind !== 'attack') { const c = e.raw * T.trickCoin * G.D().pay; s.tips += c; R.coins += c; if (c >= .2) G.say(`+$${c.toFixed(2)}`, [e.at[0] + .5, e.at[1] + .2, e.at[2]], 'good'); }
  /* tables that love a certain beat */
  const bp = s.mods.beatPay; if (bp && !s.noMeter) for (const rx in bp) if (new RegExp(rx, 'i').test(e.name)) { const x = bp[rx]; G.addMeter(e.gain * (x - 1)); s.score += Math.round(e.raw * 10 * (x - 1)); if (x > 1 && !e.quiet) G.say(`They love that! x${x}`, [e.at[0], e.at[1] + .45, e.at[2]], 'good'); break; }
  /* tables that have seen it all */
  if (s.mods.stale && !e.beat && s.stale[id] !== undefined) s.stale[id] = Math.min(3, s.stale[id] + (s.mods.stale - 1)); });
TF.on('fail', e => { if (S()) R.streak[e.id] = 0; });
TF.on('plate', e => { const s = S(); if (!s) return; const sh = e.share || 1; R.served += sh;
  const gp = s.mods.guestPay; if (gp && !s.noMeter) { const who = TF.guests.list && TF.guests.list[e.guest], w = gp[who && who.id] || gp['*'], x = w && w[e.q]; if (x !== undefined && x !== 1) { const add = e.pay * (x - 1); s.tips += add; s.plateTips += add; s.score += Math.round(add * 100); if (x > 1) { const p = TF.guests.plate(e.guest); G.say(`x${x} for perfection`, [p[0], p[1] + .95, p[2]], 'perfect'); } } }
  if (s.mods.overtime && s.phase !== 'over') { const f = C(1 - s.t / T.endless.fade), add = T.endless[e.q === 'perfect' || e.q === 'good' ? e.q : 'over'] * sh * f; s.dur += add; if (add >= 1) G.say(`+${Math.round(add)} s`, [e.guest === undefined ? 0 : TF.guests.plate(e.guest)[0], .9, -1.9], 'good'); } });
TF.on('dishDone', e => { const s = S(); if (!s || !e.d.plated) return; const id = e.d.id; R.plates[id] = (R.plates[id] || 0) + 1; if (e.d.q === 'perfect') R.perfectPlates[id] = (R.perfectPlates[id] || 0) + 1; });
TF.on('requestDone', () => { R.requests++; });
TF.on('combo', e => { if (e.id && !R.combos.includes(e.id)) R.combos.push(e.id); });
/* wind: the ring's own target array is nudged while the food flies */
TF.on('toss', e => { if (mods().wind && Array.isArray(e.to)) { tosses.push({ to: e.to, x: e.to[0], z: e.to[1], t: 0, T: e.T }); if (tosses.length > 6) tosses.shift(); } });
TF.on('mode', e => { if (e.mode === 'title') unlight(); });

TF.mod({ name: 'career',
  init() { for (const id in TF.trickDefs) TF.trickDefs[id].cost = costOf(id); applyStyle(); },
  shiftStart(s) { R = newRun(); if (TF.hand2) { TF.hand2.busy = 0; TF.hand2.t = 0; } /* core keeps the last shift's time here, which locked the second hand */ tosses = []; windT = 0; unlight(); const m = s.mods; if (s.level.seed && !TF.simming) { s.seed = s.level.seed; s.rng = TF.rng(s.seed); }
    if (m.diff) for (const k in m.diff) s.D[k] = (s.D[k] || 1) * m.diff[k];
    if (m.overtime) s.mods = Object.assign({}, m);
    if (m.dark && !TF.simming) { dark = TF.post.exposure; darkK = 1; glow = 0; } },
  update(dt, s) { if (!s) return; R.time = s.t; if (s.meter > R.peak) R.peak = s.meter; if (s.phase !== 'opener' && s.meter < R.low) R.low = s.meter; if (R.low < 10 && s.meter >= 90) R.comeback = true;
    if (s.mods.overtime) { const r = s.t / T.endless.ramp; s.mods.drain = T.drain.endless * (1 + r * .8); s.mods.cook = 1 + Math.min(.6, r * .25); }
    if (tosses.length) { windT += dt; const w = s.mods.wind || 0; for (let i = tosses.length - 1; i >= 0; i--) { const q = tosses[i]; q.t += dt; if (q.t > q.T * 1.05) { tosses.splice(i, 1); continue; } const u = C(q.t / q.T); q.to[0] = C(q.x + Math.sin(s.t * .37 + 1) * .55 * w * u, -2.9, 2.9); q.to[1] = C(q.z + Math.sin(s.t * .53) * .16 * w * u, -1.2, 1.25); } } },
  /* blackout: dim the picture, let tricks light it for a moment */
  frame(dt) { if (dark === null) return; const s = S(); if (!s) return; glow = Math.max(0, glow - dt * .9); const want = .5 + .22 * C((s.meter - 20) / 80) + .4 * C(glow) + (s.kiaiT > 0 ? .2 : 0); darkK = TF.damp(darkK, Math.min(1, want), TF.opt.flash ? 2 : 6, dt); TF.post.exposure = dark * darkK; }
});

/* =========================== rewards =========================== */
const evalGoals = r => (r.level.goals || []).map(q => { let done = false; try { done = !!q.check(r); } catch (e) { TF.err(e, 'goal ' + q.id); } return { id: q.id, text: q.text, cash: q.cash, done }; });
const addMastery = (id, count, perfects, streak, out) => { if (!count && !perfects) return 0; const m = P.mastery[id] = P.mastery[id] || { count: 0, perfects: 0, streak: 0, rank: 0 }, from = m.rank; m.count += count; m.perfects += perfects; m.streak = Math.max(m.streak, streak || 0); m.rank = Math.max(m.rank, rankOf(id, m)); let c = 0; for (let k = from; k < m.rank; k++) c += T.masteryCash[k]; out.push({ id, name: nameOf(id), rank: m.rank, rankName: RANK_NAMES[m.rank], rankUp: m.rank > from, count: m.count, perfects: m.perfects }); return c; };
const lockedNow = () => ({ v: VENUES.filter(v => !venueUnlocked(v.id)).map(v => v.id), l: LEVELS.filter(l => lockReason(l.id)).map(l => l.id), s: slotsAt(totalStars()), c: COSMETICS.filter(c => needText(c)).map(c => c.id) });

const settle = r => { const run = r.run, lv = r.level, shift = r.kind === 'shift', attack = r.kind === 'attack', before = lockedNow(), rank0 = chefRank().i, t = P.totals;
  const w = { kind: r.kind, money: 0, breakdown: [], stars: 0, oldStars: 0, newStars: 0, best: false, score: r.score, bestScore: 0, goals: [], unlocks: [], mastery: [], achievements: [], rankUp: null, medal: 0, balance: 0 };
  const pay = (label, c) => { c = cash(c); if (c > 0) { w.breakdown.push({ label, cash: c }); w.money = cash(w.money + c); } };
  if (shift) { pay('House fee', r.fee); pay('Tips', r.tips); }
  if (byId[lv.id] && shift) { const b = P.best[lv.id], old = P.stars[lv.id] || 0; w.oldStars = old; w.stars = r.stars; w.newStars = Math.max(0, r.stars - old); w.best = !!b && r.tips > b.tips; w.bestScore = Math.max(r.score, b ? b.score : 0); P.plays[lv.id] = (P.plays[lv.id] || 0) + 1;
    const dn = ['easy', 'normal', 'hard', 'master']; P.best[lv.id] = { tips: Math.max(r.tips, b ? b.tips : 0), score: w.bestScore, combo: Math.max(r.bestCombo, b ? b.combo || 0 : 0), diff: r.stars && (!b || !b.diff || dn.indexOf(r.diff) > dn.indexOf(b.diff)) ? r.diff : (b && b.diff) || '' };
    P.stars[lv.id] = Math.max(old, r.stars); let sc = 0; for (let i = old; i < r.stars; i++) sc += T.firstClear[i]; pay(w.newStars > 1 ? 'New stars' : 'New star', sc); if (lv.boss && !old && r.stars) pay('Boss beaten', T.bossClear);
    const had = P.goals[lv.id] = P.goals[lv.id] || []; w.goals = r.goals.map(q => { const isNew = q.done && !had.includes(q.id); if (isNew) { had.push(q.id); pay(q.text, q.cash); } return { id: q.id, text: q.text, cash: q.cash, done: q.done, isNew }; }); }
  else if (lv.daily && shift) { if (P.daily.date !== lv.date) { P.daily = { date: lv.date, best: 0, plays: 0, days: P.daily.days + 1 }; } w.stars = r.stars; w.best = P.daily.plays > 0 && r.score > P.daily.best; P.daily.best = w.bestScore = Math.max(P.daily.best, r.score); if (!P.daily.plays++) pay('First daily table today', 25); }
  else if (lv.endless) { const b = P.endlessBest; w.best = b.score > 0 && r.score > b.score; b.score = w.bestScore = Math.max(b.score, r.score); b.tips = Math.max(b.tips, r.tips); b.time = Math.max(b.time, Math.round(run.time)); }
  else if (attack && !lv.party_) { w.best = P.attackBest > 0 && r.score > P.attackBest; P.attackBest = w.bestScore = Math.max(P.attackBest, r.score); T.attackMedals.forEach((m, i) => { if (r.score >= m) w.medal = i + 1; }); pay('Coins in the hat', Math.min(T.attackPayMax, r.score / T.attackPay)); t.attack++; }
  /* mastery: tricks count every landing, foods count every plated dish */
  let mc = 0; for (const id in run.trick) mc += addMastery(id, run.trick[id], run.perfects[id] || 0, run.bestStreak[id], w.mastery);
  for (const id in run.plates) mc += addMastery(id, run.plates[id], run.perfectPlates[id] || 0, 0, w.mastery); pay('Mastery', mc); w.mastery.sort((a, b) => b.rankUp - a.rankUp || b.count - a.count);
  /* lifetime totals */
  if (shift) { t.shifts++; if (!r.stats.burnt && r.plates >= 2) t.cleanShifts++; } t.tips = cash(t.tips + (shift ? r.tips : 0)); t.plates += r.plates; t.perfectPlates += r.stats.perfect; t.burnt += r.stats.burnt; t.missed += r.stats.missed; t.landed += r.stats.landed; t.perfects += r.stats.perfects; t.stride += r.stats.stride; if (r.dessert) t.desserts++; t.kiai += r.kiai; t.hearts += run.hearts; t.hat += run.hat; t.requests += run.requests; t.time = Math.round(t.time + run.time); t.score += r.score; t.bestCombo = Math.max(t.bestCombo, r.bestCombo); run.combos.forEach(c => { P.combos[c] = 1; });
  /* achievements */
  for (const a of ACH) { if (P.achievements[a.id]) continue; let ok = false; try { ok = a.test(P, r, run); } catch (e) { TF.err(e, 'achievement ' + a.id); } if (ok) { P.achievements[a.id] = dateStr(); w.achievements.push({ id: a.id, name: a.name, text: a.text, cash: a.cash }); pay(a.name, a.cash); } }
  /* what opened up */
  before.v.filter(venueUnlocked).forEach(id => w.unlocks.push({ type: 'venue', id, name: VENUES.find(v => v.id === id).name })); before.l.filter(id => !lockReason(id)).forEach(id => w.unlocks.push({ type: 'level', id, name: byId[id].name })); const sn = slotsAt(totalStars()); if (sn > before.s) w.unlocks.push({ type: 'slot', id: 'slot' + sn, name: `Set list: ${sn} slots` }); before.c.filter(id => !needText(COSMETICS.find(c => c.id === id))).forEach(id => w.unlocks.push({ type: 'cosmetic', id, name: COSMETICS.find(c => c.id === id).name + ' in the shop' }));
  const rk = chefRank(); P.chefRank = rk.i; if (rk.i > rank0) w.rankUp = rk; P.money = cash(P.money + w.money); t.earned = cash(t.earned + w.money); w.balance = P.money; return w; };

TF.on('shiftEnd', r => { if (r.run) return; r.run = R; r.goals = evalGoals(r); if (TF.simming || !['shift', 'attack'].includes(r.kind)) return;
  if (r.level.party_) party.record(r.score); r.reward = career.lastReward = settle(r); save(); TF.emit('career', { what: 'reward' }); });

/* =========================== shop actions =========================== */
const say = (what, id, extra) => { save(); TF.emit('career', { what, id }); return Object.assign({ ok: true, why: '', id }, extra); }, no = (why, cost) => ({ ok: false, why, cost });
const needText = c => { if (!c.need) return ''; if (c.need.stars) return totalStars() >= c.need.stars ? '' : `Needs ${c.need.stars} stars`; return P.stars[c.need.level] > 0 ? '' : `Earn a star at ${byId[c.need.level].name}`; };
const costOf = id => T.trickCost[id] !== undefined ? T.trickCost[id] : T.tierCost[(TF.trickDefs[id] && TF.trickDefs[id].tier) || 1];
const cosmetic = id => COSMETICS.find(c => c.id === id), isOwned = id => P.owned.includes(id) || P.cosmetics.owned.includes(id);
const canBuy = id => { const c = cosmetic(id); if (!c && !TF.trickDefs[id]) return no('Not for sale', 0); const cost = c ? c.cost : costOf(id); if (isOwned(id)) return no('Already yours', cost); if (id === 'spin' && !P.tutorialDone) return no('Finish the tutorial to learn this', 0); if (c && needText(c)) return no(needText(c), cost); if (P.money < cost) return no(`$${Math.ceil(cost - P.money)} short`, cost); return { ok: true, why: '', cost }; };
const buyTrick = id => { if (!TF.trickDefs[id]) return no('Not for sale', 0); const q = canBuy(id); if (!q.ok) return q; P.money = cash(P.money - q.cost); P.owned.push(id); if (P.setList.length < slotsAt(totalStars())) P.setList.push(id); return say('buy', id, { cost: q.cost }); };
const buyCosmetic = id => { const c = cosmetic(id); if (!c) return no('Not for sale', 0); const q = canBuy(id); if (!q.ok) return q; P.money = cash(P.money - q.cost); P.cosmetics.owned.push(id); P.cosmetics.equipped[c.slot] = id; applyStyle(); return say('buy', id, { cost: q.cost }); };
const equip = id => { const c = cosmetic(id); if (!c) return no('No such thing'); if (!isOwned(id)) return no('Buy it first', c.cost); P.cosmetics.equipped[c.slot] = id; applyStyle(); return say('equip', id); };
function applyStyle(o) { if (TF.chef && TF.chef.setStyle) try { TF.chef.setStyle(Object.assign({}, P.cosmetics.equipped, o || {})); } catch (e) { TF.err(e, 'setStyle'); } }
const toggleSet = id => { const i = P.setList.indexOf(id); if (id === 'flip') return no('Flip is always with you'); if (i >= 0) { P.setList.splice(i, 1); return say('set', id, { on: false }); } if (!P.owned.includes(id)) return no('Learn it first'); const n = slotsAt(totalStars()); if (P.setList.length >= n) return no(`Set list is full (${n}). Take one out first`); P.setList.push(id); return say('set', id, { on: true }); };

/* pass-and-play Trick Attack */
const party = { players: [], i: 0, rounds: 1, seed: 1,
  start(names, rounds = 1) { party.players = names.map(n => ({ name: n, scores: [], total: 0 })); party.rounds = rounds; party.i = 0; party.seed = Math.random() * 1e9 | 0; return party.turn(); },
  turn() { const n = party.players.length; if (!n || party.i >= n * party.rounds) return null; const q = party.players[party.i % n], round = Math.floor(party.i / n) + 1; return { name: q.name, round, level: Object.assign(attackLevel(), { party_: true, seed: party.seed + round, name: `${q.name}, round ${round}` }) }; },
  record(score) { const q = party.players[party.i % party.players.length]; if (!q) return; q.scores.push(score); q.total += score; party.i++; },
  standings: () => party.players.slice().sort((a, b) => b.total - a.total) };

/* =========================== public object =========================== */
const career = TF.career = { tune: T, venues: VENUES, levels: LEVELS, ranks: RANKS, achievements: ACH, lastReward: null, party,
  get profile() { return P; },
  shop: { get tricks() { return Object.keys(TF.trickDefs).filter(id => id !== 'flip').map(id => { const t = TF.trickDefs[id]; return { id, name: t.name, jp: t.jp, blurb: t.blurb || '', how: t.how || '', seq: t.seq, tier: t.tier || 1, cost: costOf(id), gain: t.gain }; }).sort((a, b) => a.cost - b.cost); }, cosmetics: COSMETICS },
  totalStars, maxStars: () => LEVELS.length * 3, chefRank, masteryOf, masteryList: () => FOODS.concat(DESSERTS).filter(id => TF.routines[id]).concat(Object.keys(TF.trickDefs)).map(masteryOf),
  goalsOf: id => (level(id).goals || []).map(q => ({ id: q.id, text: q.text, cash: q.cash, done: (P.goals[id] || []).includes(q.id) })),
  level, isUnlocked: id => !lockReason(id), lockReason, venueUnlocked, venueLockReason: id => venueUnlocked(id) ? '' : `${T.venueStars[id] - totalStars()} more stars`,
  next: id => { const i = LEVELS.findIndex(l => l.id === id); return LEVELS[i + 1] || null; },
  suggested: () => LEVELS.find(l => !lockReason(l.id) && !P.stars[l.id]) || LEVELS.filter(l => !lockReason(l.id) && P.stars[l.id] < 3).sort((a, b) => P.stars[a.id] - P.stars[b.id] || (P.plays[a.id] || 0) - (P.plays[b.id] || 0) || a.n - b.n)[0] || LEVELS[0],
  start(id, extra) { const l = level(id), o = Object.assign({ kind: l.id === 'attack' ? 'attack' : 'shift' }, l.seed ? { seed: l.seed } : {}, extra || {}); return TF.play(l, o); },
  demoLevel, attackLevel, daily, endlessLevel, dateStr,
  owned: () => P.owned.slice(), loan,
  /* null = no restriction */
  activeTricks: (kind, lv) => TF.simming || ['training', 'tutorial', 'demo'].includes(kind) || (lv && lv.id === 'test') ? null : kind === 'attack' ? P.owned.concat(loan()) : ['flip'].concat(P.setList.slice(0, slotsAt(totalStars()))),
  canBuy, buyTrick, buyCosmetic, buy: id => cosmetic(id) ? buyCosmetic(id) : buyTrick(id), isOwned, costOf, equip, equipped: () => Object.assign({}, P.cosmetics.equipped),
  preview: id => { const c = id && cosmetic(id); applyStyle(c ? { [c.slot]: id } : null); },
  toggleSet, inSet: id => id === 'flip' || P.setList.includes(id), slots: () => slotsAt(totalStars()), nextSlot: () => { const n = totalStars(), q = T.slots.find(s => s[0] > n); return q ? { stars: q[0], slots: q[1] } : null; },
  finishTutorial() { const first = !P.tutorialDone; P.tutorialDone = true; if (!P.owned.includes('spin')) { P.owned.push('spin'); if (P.setList.length < slotsAt(totalStars())) P.setList.push('spin'); } say('tutorial', 'spin'); return { trick: 'spin', first }; },
  bump(k, n = 1) { if (TF.simming) return; P.totals[k] = (P.totals[k] || 0) + n; save(); },
  save, reload() { P = loadProfile(); applyStyle(); }, reset() { P = fresh(); career.lastReward = null; applyStyle(); say('reset'); }
};
})();

