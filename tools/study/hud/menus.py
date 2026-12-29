# menu changes in 85_ui.js (run from patch.py)
# no cents in the corner of a phone menu: "$12480.75" pushed the title off a 320 px screen
rep(U,"${ic('coin')}<b>${money(P().money || 0)}</b></span>`;","${ic('coin')}<b>${phone() ? '$' + Math.floor(P().money || 0) : money(P().money || 0)}</b></span>`;")
rep(U,"st(money(T.tips || 0), 'tips earned')","st(phone() ? '$' + Math.floor(T.tips || 0) : money(T.tips || 0), 'tips earned')")
rep(U,"min, max, step, f, note) => `<div class=\"row\">","min, max, step, f, note) => `<div class=\"row rs\">")
# more below?  a fade at the lower edge of every scrolling page
rep(U,"  let tgt = f && f[0] ?","  more(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(more);\n  let tgt = f && f[0] ?")
rep(U,"const draw = (keep) => {","const more = () => { const b = $('.body', scr()); if (b) b.toggleAttribute('data-more', b.scrollHeight - b.scrollTop - b.clientHeight > 12); };\nscr().addEventListener('scroll', more, true); addEventListener('resize', () => setTimeout(more, 60));\nconst draw = (keep) => {")
# results upright: the guest's line scrolls with the sheet instead of taking 90 px from it
rep(U,"</ul>`) : ''}\n  </div><blockquote class=\"rev\"><span class=\"pap\"></span><span class=\"fc\">${UI.face(who)}</span><p>${esc(q)}<cite>${TITLES[who] || who}</cite></p></blockquote>","</ul>`) : ''}\n  ${phone() ? rev : ''}</div>${phone() ? '' : rev}")
rep(U,"  const party = r.level.party_;","  const party = r.level.party_, rev = `<blockquote class=\"rev\"><span class=\"pap\"></span><span class=\"fc\">${UI.face(who)}</span><p>${esc(q)}<cite>${TITLES[who] || who}</cite></p></blockquote>`;")
# title, first visit, phone on its side: short enough for one line
rep(U,"${fresh ? 'Two minutes at the grill, then the first table' :","${fresh ? (TF.input.rect.height <= 480 ? 'Two minutes at the grill' : 'Two minutes at the grill, then the first table') :")
# how to play and Options > Controls: a phone has no keys and no mouse
rep(U,"S.how = () => { const t = TF.input.touch,","S.how = () => { const t = UI.touch(),")
rep(U,"</dd></dl><dl><dt>${key('press')}</dt>","</dd></dl><dl>${t ? `<dt>${ic('hand')}</dt><dd>Second hand: saves the most urgent dish, even in the middle of a trick</dd><dt>${ic('fire')}</dt><dd>Kiai, when the flag is full: slow time and double pay</dd></dl></div>` : `<dt>${key('press')}</dt>")
rep(U,"<dt>${key('pause')}</dt><dd>Pause</dd></dl></div>`)}</div>` }; };","<dt>${key('pause')}</dt><dd>Pause</dd></dl></div>`}`)}</div>` }; };")
rep(U,"  controls: () => `<p class=\"lead\">Pick an action","  controls: () => (phone() && UI.touch() ? '' : `<p class=\"lead\">Pick an action")
rep(U,"The arrow keys always work as flicks.</p><h3>Touch</h3>","The arrow keys always work as flicks.</p>`) + `<h3>Touch</h3>")
rep(U,"Tap, hold and swipe do what click, press and flick do. Every key also has a button on screen.</p>`","${phone() && UI.touch() ? 'Tap the grill or a dish, hold for the big ones, swipe to flick.' : 'Tap, hold and swipe do what click, press and flick do. Every key also has a button on screen.'}</p>`")
rep(U,"['controls', 'Controls', 'keyboard']","['controls', 'Controls', matchMedia('(pointer:coarse)').matches ? 'hand' : 'keyboard']")
# title, first visit: money, stars and rank are all zero, so the row gives its place to the sign (which hid the chef's face)
rep(U,"return { cls: 'title', html: `<div class=\"logo\">","return { cls: 'title' + (fresh ? ' new' : ''), html: `<div class=\"logo\">")
# results: long table names wrapped to three lines or ran out of the button
rep(U,"btn('table', `Next: ${esc(next.name)}`,","btn('table', phone() ? 'Next table' : `Next: ${esc(next.name)}`,")
rep(U,"data-v=\"options:${v}\"${v === t ? ' data-first' : ''}><span class=\"br\"></span>${ic(i)}<span>${n}</span>","data-v=\"options:${v}\"${v === t ? ' data-first' : ''}><span class=\"br\"></span>${ic(i)}<span>${phone() && v === 'data' ? 'Save' : n}</span>")
