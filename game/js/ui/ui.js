// Menus, cards and the in-level display are real HTML, so they stay sharp and screen readers can read them.
import { CARDS } from '../content/cards.js';
import { SOURCES } from '../content/sources.js';
import { LEVELS, BUILT } from '../content/levels.js';
import { save, rank } from '../progress/save.js';
import { icon } from '../art/textures.js';
import { sfx } from '../audio/sfx.js';

const root = () => document.getElementById('ui');
let modals = 0, nav = {};

function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'on') for (const [ev, fn] of Object.entries(v)) n.addEventListener(ev, fn);
    else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat().filter(k => k !== null && k !== false && k !== undefined));
  return n;
}
const button = (label, run, cls = '') => el('button', { type: 'button', class: 'btn ' + cls, on: { click: () => { sfx.tap(); run(); } } }, label);
const starRow = n => el('span', { class: 'stars', 'aria-label': `${n} of 3 stars` }, '★'.repeat(n), el('span', { class: 'stars__off' }, '★'.repeat(3 - n)));

function screen(cls, ...kids) {
  modals = 0;
  const s = el('section', { class: 'screen ' + cls }, ...kids);
  root().replaceChildren(s);
  return s;
}

// A dialog over whatever is showing. build(close) returns its contents.
function modal(cls, label, build) {
  return new Promise(resolve => {
    modals++;
    const back = el('div', { class: 'modal' });
    const close = v => { if (!back.isConnected) return; back.remove(); modals--; resolve(v); };
    const box = el('div', { class: 'modal__box ' + cls, role: 'dialog', 'aria-modal': 'true', 'aria-label': label });
    box.append(...build(close).filter(Boolean));
    back.append(box); root().append(back);
    const b = box.querySelector('button'); if (b) b.focus({ preventScroll: true });
  });
}

function cardBody(c) {
  return [
    el('div', { class: 'card__art' }, icon(c.icon, 110)),
    el('h2', {}, c.title),
    el('p', {}, c.text),
    el('p', { class: 'card__fact' }, el('strong', {}, 'Did you know? '), c.fact),
    el('details', {}, el('summary', {}, 'Learn more'),
      el('p', {}, c.more),
      el('p', { class: 'card__src' }, 'Sources:'),
      el('ul', {}, c.sources.map(id => el('li', {}, el('a', { href: SOURCES[id][1], target: '_blank', rel: 'noopener' }, SOURCES[id][0])))))
  ];
}

export const ui = {
  init(handlers) { nav = handlers; },
  blocked() { return modals > 0; },

  title() {
    const started = save.data.introSeen;
    screen('title',
      el('p', { class: 'title__brand' }, 'Soul Good Honey'),
      el('h1', {}, 'The Journey of a Honeybee'),
      el('p', { class: 'title__tag' }, 'From a tiny flower to a golden wonder.'),
      el('div', { class: 'title__actions' },
        button(started ? 'Continue' : 'Play', () => { if (started) nav.map(); else this.intro(); }, 'btn--big'),
        started ? button('How it starts', () => this.intro(), 'btn--ghost') : null,
        el('a', { class: 'quiet', href: '../' }, 'Back to Soul Good Honey')));
  },

  intro(i = 0) {
    const panels = [
      ['flower', 'A tiny flower', 'Somewhere in Kerala, a flower makes a few drops of sweet nectar.'],
      ['bee', 'A busy colony', 'Nearby, thousands of Indian hive bees live together in the dark, each with work to do.'],
      ['honey', 'Your journey', 'You are Thenu, a brand new worker. Follow the road from flower to hive to golden honey.']
    ];
    const [art, h, p] = panels[i];
    screen('intro',
      el('div', { class: 'panel' }, el('div', { class: 'card__art' }, icon(art, 150)), el('h2', {}, h), el('p', {}, p),
        el('p', { class: 'dots' }, `${i + 1} / ${panels.length}`),
        button(i < panels.length - 1 ? 'Next' : 'Begin', () => { if (i < panels.length - 1) this.intro(i + 1); else { save.set('introSeen', true); nav.map(); } }, 'btn--big')));
  },

  map() {
    const d = save.data;
    let chapter = '';
    const items = [];
    for (const l of LEVELS) {
      if (l.chapter !== chapter) { chapter = l.chapter; items.push(el('h3', {}, chapter)); }
      const built = l.n <= BUILT, open = built && save.unlocked(l.n);
      items.push(el('button', { type: 'button', class: 'level', disabled: !open, 'data-level': l.n, on: { click: () => this.brief(l) } },
        el('span', { class: 'level__n' }, String(l.n)),
        el('span', { class: 'level__t' }, l.title, el('small', {}, !built ? 'Coming soon' : !open ? `Finish level ${l.n - 1} to open` : save.done(l.n) ? 'Play again' : 'Ready')),
        save.done(l.n) ? starRow(save.stars(l.n)) : null));
    }
    const total = Object.keys(CARDS).length;
    screen('map',
      el('header', { class: 'map__top' },
        el('p', {}, el('strong', {}, rank(d.xp)), ` · ${d.xp} XP · ${save.totalStars()} ★`),
        el('div', {},
          button(`Cards ${d.cards.length}/${total}`, () => this.collection(), 'btn--small'),
          button(d.sound ? 'Sound on' : 'Sound off', () => { save.set('sound', !save.data.sound); this.map(); }, 'btn--small'))),
      el('div', { class: 'map__list' }, items,
        el('button', { type: 'button', class: 'quiet', on: { click: () => this.confirmReset() } }, 'Start again from the beginning')));
  },

  async brief(l) {
    const go = await modal('brief', l.title, close => [
      el('p', { class: 'eyebrow' }, `Level ${l.n}`), el('h2', {}, l.title), el('p', {}, l.goal),
      el('ul', { class: 'goals' }, l.stars.map(s => el('li', {}, '★ ' + s))),
      button('Start', () => close(true), 'btn--big'), button('Not now', () => close(false), 'btn--ghost')]);
    if (go) nav.play(l.n);
  },

  async confirmReset() {
    const yes = await modal('brief', 'Start again', close => [
      el('h2', {}, 'Start again?'), el('p', {}, 'This clears your stars, XP and cards on this device.'),
      button('Keep my progress', () => close(false), 'btn--big'), button('Clear it', () => close(true), 'btn--ghost')]);
    if (yes) { save.reset(); this.title(); nav.home(); }
  },

  collection() {
    const have = save.data.cards;
    screen('collection',
      el('header', { class: 'map__top' }, el('p', {}, el('strong', {}, 'Knowledge cards'), ` · ${have.length} of ${Object.keys(CARDS).length}`), button('Back', () => this.map(), 'btn--small')),
      el('div', { class: 'map__list' }, Object.entries(CARDS).map(([id, c]) => have.includes(id)
        ? el('article', { class: 'card card--list' }, cardBody(c))
        : el('p', { class: 'locked' }, `Locked: play level ${c.level} to find this card`))));
  },

  // In-level display
  hud() {
    screen('hud',
      el('header', { class: 'hud__top' },
        el('button', { type: 'button', class: 'btn btn--small hud__home', on: { click: () => { sfx.tap(); nav.map(); } } }, 'Map'),
        el('div', { class: 'hud__status', role: 'status' }, el('strong', { id: 'st1' }), el('span', { id: 'st2' })),
        el('div', { class: 'hud__meters', id: 'meters' })),
      el('div', { class: 'hud__actions', id: 'actions' }));
  },
  status(a, b) { const x = document.getElementById('st1'), y = document.getElementById('st2'); if (x) x.textContent = a; if (y) y.textContent = b; },
  meters(list) {
    const box = document.getElementById('meters'); if (!box) return;
    if (box.childElementCount !== list.length) box.replaceChildren(...list.map(m => el('label', { class: 'meter meter--' + m.id }, m.label, el('progress', { max: 100 }))));
    list.forEach((m, i) => { const p = box.children[i].lastChild; p.value = Math.round(m.value); box.children[i].classList.toggle('low', m.value < 30); });
  },
  actions(list) {
    const box = document.getElementById('actions'); if (!box) return;
    box.replaceChildren(...(list || []).map(a => button(a.label, a.run, 'btn--big')));
  },

  story(title, text) {
    return modal('story', title, close => [el('h2', {}, title), el('p', {}, text), button('OK', () => close(), 'btn--big')]);
  },

  // Shows a card the first time it is earned. Replays skip it; it stays in the collection.
  card(id) {
    if (!save.addCard(id)) return Promise.resolve();
    sfx.card();
    const c = CARDS[id];
    return modal('card', c.title, close => [el('p', { class: 'eyebrow' }, 'Knowledge card'), ...cardBody(c), button('Got it', () => close(), 'btn--big')]);
  },

  // Resolves with the number of wrong answers.
  quiz(questions) {
    let mistakes = 0;
    const ask = i => modal('quiz', questions[i].q, close => {
      const q = questions[i], note = el('p', { class: 'quiz__note', role: 'status' });
      return [el('p', { class: 'eyebrow' }, `Question ${i + 1} of ${questions.length}`), el('h2', {}, q.q),
        ...q.options.map((o, k) => el('button', { type: 'button', class: 'btn btn--option', on: { click: e => {
          if (k === q.answer) { sfx.good(); close(); }
          else { sfx.bad(); mistakes++; e.currentTarget.disabled = true; note.textContent = 'Not quite. Try again.'; }
        } } }, o)), note];
    }).then(() => i + 1 < questions.length ? ask(i + 1) : mistakes);
    return ask(0);
  },

  results(n, flags, notes) {
    const stars = flags.filter(Boolean).length;
    const xp = save.finish(n, stars);
    const l = LEVELS[n - 1], next = LEVELS[n];
    const hasNext = next && n < BUILT;
    modal('results', 'Level complete', close => [
      el('p', { class: 'eyebrow' }, `Level ${n} complete`), el('h2', {}, l.title), el('p', { class: 'big-stars' }, starRow(stars)),
      el('ul', { class: 'goals' }, l.stars.map((s, i) => el('li', { class: flags[i] ? 'met' : '' }, (flags[i] ? '✓ ' : '○ ') + s))),
      el('p', {}, notes), el('p', {}, `+${xp} XP · ${rank(save.data.xp)}`),
      hasNext ? button(`Next: ${next.title}`, () => { close(); nav.play(n + 1); }, 'btn--big') : el('p', { class: 'card__fact' }, 'You have finished the first chapter. Levels 4 to 12 are on the way.'),
      button('Back to the map', () => { close(); nav.map(); }, hasNext ? 'btn--ghost' : 'btn--big'),
      button('Play again', () => { close(); nav.play(n); }, 'btn--ghost'),
      hasNext ? null : el('a', { class: 'quiet', href: '../#products' }, 'Explore our honeys'),
      hasNext ? null : el('p', { class: 'small-print' }, 'Honey is not for babies under 12 months.')
    ]);
  }
};
