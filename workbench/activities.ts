import {routineBudget, type Activities, type Cue, type Friend, type Regular, type Routine} from '../packages/sdk/src/activities.ts';
import {activityJSON, addFriend, addSite, doubles, duplicateRoutine, empty, nextId, openActivities, people, sites, trimRoster,
  type City, type Site} from './activity-source.ts';
import {sourcePatch} from './patch.ts';
import {json} from './sources.ts';

const degrees = (angle: number) => Number((angle * 180 / Math.PI).toFixed(6));

function impact(before: Activities, after: Activities) {
  const mounts = (plan: Activities) => [plan.frame, plan.walk, ...plan.nets.map(n => [n.id, n.x, n.z, n.angle, n.height, n.span])];
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  if (same(before, after)) return 'No changes.';
  const items = (plan: Activities) => [...sites(plan), ...plan.people ?? []];
  const a = items(before), b = items(after);
  const changes = b.filter(item => !same(item, a.find(old => old.id === item.id)))
    .map(item => (a.some(old => old.id === item.id) ? 'Edited ' : 'Added ') + item.name);
  for (const old of a) if (!b.some(item => item.id === old.id)) changes.push('Removed ' + old.name);
  changes.push(same(mounts(before), mounts(after)) ? 'Court positions and equipment unchanged' : 'Frame, walk or court changed · physical review needed');
  return changes.join('. ') + '.';
}

const views = ['Near', 'Overview', 'Zoom'] as const;
type View = typeof views[number];
function footprint(map: SVGSVGElement, plan: Activities, selected: number, mode: View, error: string) {
  map.replaceChildren();
  const all = sites(plan), current = all[selected];
  function draw(tag: string, attributes: Record<string, number | string>, parent: SVGElement = map) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
    parent.append(node);
    return node;
  }
  const usable = all.filter(site => Number.isFinite(site.x) && Number.isFinite(site.z) && Number.isFinite(site.angle) &&
    Math.abs(site.x) <= 40000 && Math.abs(site.z) <= 40000 && Math.abs(site.angle) <= Math.PI);
  if (!usable.includes(current)) {
    draw('text', {x: 200, y: 155, 'text-anchor': 'middle'}).textContent = 'Check the selected position and turn.';
    return 'Position unavailable.';
  }
  // Every possible overlap is nearer than 32 m, including rotated courts.
  const view = mode === 'Zoom' ? [current] : mode === 'Overview' ? usable :
    usable.filter(site => Math.hypot(site.x - current.x, site.z - current.z) <= 32);
  const xs = view.map(site => site.x), zs = view.map(site => site.z);
  const west = Math.min(...xs), north = Math.min(...zs), width = Math.max(...xs) - west, height = Math.max(...zs) - north;
  const scale = Math.min(360 / (width + 30), 280 / (height + 30));
  const left = 200 - (west + width / 2) * scale, top = 155 - (north + height / 2) * scale;
  const unit = [2, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000].find(m => m * scale >= 18)!;
  const grid = unit * scale;
  for (let x = left % grid; x <= 400; x += grid) draw('path', {d: `M${x} 0v310`, stroke: '#ced9cc'});
  for (let y = top % grid; y <= 310; y += grid) draw('path', {d: `M0 ${y}h400`, stroke: '#ced9cc'});
  for (const ring of plan.sand ?? []) draw('polygon', {
    points: ring.map(([x, z]) => `${left + scale * x},${top + scale * z}`).join(' '),
    fill: '#e4bc7a', 'fill-opacity': .35, stroke: '#a77b43', 'stroke-linejoin': 'round',
  });
  const pins: {x: number; y: number; number: number; extra: number; ink: string}[] = [];
  for (const site of [...view.filter(s => s !== current), current]) {
    const x = left + scale * site.x, y = top + scale * site.z, angle = degrees(site.angle);
    const group = draw('g', {transform: `translate(${x} ${y}) rotate(${angle}) scale(${scale})`});
    const net = 'span' in site, size = net ? 11 : 8;
    const conflict = error.startsWith('Overlapping activities:') && error.split(' ').includes(site.id);
    const ink = conflict ? '#97291b' : site === current ? '#17392e' : '#577565';
    draw('rect', {x: -8, y: -size, width: 16, height: 2 * size, fill: conflict ? '#ffc9b9' : '#cee0c6',
      'fill-opacity': .75, stroke: ink, 'stroke-width': site === current ? 3 : 1.5, 'stroke-dasharray': site === current ? 'none' : '5 3'}, group);
    if (net) {
      draw('rect', {x: -7, y: -10, width: 14, height: 20, fill: '#e4bc7a', 'fill-opacity': .85}, group);
      draw('rect', {x: -4, y: -8, width: 8, height: 16, stroke: '#765429', fill: '#f9dbab'}, group);
      if (site.span >= 9 && site.span <= 10) draw('path', {d: `M${-site.span / 2} 0h${site.span}`, stroke: ink, 'stroke-width': 3}, group);
      for (const v of [-3.8, 3.8]) draw('rect', {x: 5.4, y: v - 1.4, width: 1, height: 2.8, fill: '#825223'}, group);
      draw('path', {d: 'M-5 -3h-3l1-1m-1 1 1 1M-8 2h3l-1-1m1 1-1 1', stroke: ink, 'stroke-width': 2, fill: 'none'}, group);
    } else {
      const spots = site.spots.filter(s => Math.abs(s.u) <= 4.8 && Math.abs(s.v) <= 6.5);
      const route = site.steps.filter(c => c.do !== 'watch').map(c => spots.find(s => s.id === c.at))
        .map(s => s ? `${s.u},${s.v}` : '').join(' ');
      if (route.trim()) draw('polyline', {points: route, stroke: ink, fill: 'none', 'stroke-width': 2, 'stroke-dasharray': '5 3'}, group);
      for (const spot of spots) {
        draw('circle', {cx: spot.u, cy: spot.v, r: site === current && scale >= 5 ? 11 / scale : .7, fill: ink}, group);
        if (site === current && scale >= 5) draw('text', {class: 'pin', y: 5,
          transform: `translate(${spot.u} ${spot.v}) scale(${1 / scale}) rotate(${-angle})`}, group).textContent = String(site.spots.indexOf(spot) + 1);
      }
    }
    if (conflict) draw('path', {d: 'M-8 -8L8 8M8 -8L-8 8', stroke: ink, 'stroke-width': 3}, group);
    // At city scale, keep a readable pin per cluster. Never hide the selected number.
    const c = Math.cos(site.angle), s = Math.sin(site.angle);
    const px = Math.max(31, Math.min(369, x + scale * (-8 * c + size * s)));
    const py = Math.max(px > 338 ? 64 : 16, Math.min(px < 145 ? 256 : 294, y - scale * (8 * s + size * c)));
    const prior = pins.find(pin => Math.abs(pin.x - px) < 62 && Math.abs(pin.y - py) < 28);
    if (prior) {
      prior.extra++;
      if (site === current) prior.number = selected + 1;
      if (conflict || site === current) prior.ink = ink;
    } else pins.push({x: px, y: py, number: all.indexOf(site) + 1, extra: 0, ink});
  }
  for (const {x, y, number, extra, ink} of pins) {
    const pin = draw('g', {transform: `translate(${x} ${y})`});
    const half = extra ? 29 : 15;
    draw('rect', {x: -half, y: -12, width: 2 * half, height: 24, rx: 6, fill: ink}, pin);
    draw('text', {class: 'pin', y: 5}, pin).textContent = extra ? `${number} +${extra}` : String(number);
  }
  draw('path', {d: `M16 284v6h${grid * 2}v-6M377 48V25l-5 8m5-8 5 8`, stroke: '#18382f', fill: 'none', 'stroke-width': 2});
  draw('text', {x: 16, y: 278}).textContent = `${unit * 2} m`;
  draw('text', {x: 371, y: 19}).textContent = 'N';
  const extent = mode === 'Near' ? `Within 32 m: ${view.length} of ${all.length} sites.` :
    mode === 'Zoom' ? 'Selected site only.' : `Overview: ${view.length} of ${all.length} sites.`;
  return extent + (pins.length < view.length ? ' + counts other sites at this scale.' : '');
}

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById('activity' + id) as T;
const button = (id: string) => el<HTMLButtonElement>(id);
const create = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = '') => {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (cls) element.className = cls;
  return element;
};
const row = (...nodes: HTMLElement[]) => {
  const element = create('div', '', 'fields');
  element.append(...nodes);
  return element;
};
const words = (list: string[]) => list.map(value => [value, value[0].toUpperCase() + value.slice(1)] as const);
const moves = ['walk', 'wait', 'greet', 'wave', 'watch', 'clap', 'stretch', 'rest'];
type Choice = readonly [string, string];
function start(plan = empty(), origin = 'Fictional draft', bound = false) {
  return {plan, original: structuredClone(plan), origin, bound, site: 0, pane: 'Layout', item: 0};
}

export function activityEditor() {
  const dialog = document.querySelector<HTMLDialogElement>('#activities')!;
  const fields = el('Fields'), sections = el('Sections'), scroll = el('Scroll'), status = el('Status');
  const map = document.querySelector<SVGSVGElement>('#activityMap')!;
  const select = el<HTMLSelectElement>('Site'), frame = el<HTMLInputElement>('Frame'), walk = el<HTMLInputElement>('Walk');
  const binding = el<HTMLDetailsElement>('Binding'), file = el<HTMLInputElement>('Import');
  const compare = button('Compare'), review = el('Review'), duplicate = button('Duplicate');
  let view: View = 'Near';
  let draft = start(), city: City | undefined, request = 0, typing: HTMLInputElement | undefined;
  const past: typeof draft[] = [], future: typeof draft[] = [];
  const selected = () => sites(draft.plan)[draft.site];
  const message = (text: string, error = false) => {
    status.toggleAttribute('data-error', error);
    if (status.textContent !== text) status.textContent = text;
  };
  function check(explicit = false) {
    const {plan, original, origin} = draft;
    el('Origin').textContent = origin + ' · Frame & walk';
    button('Undo').disabled = !past.length;
    button('Redo').disabled = !future.length;
    const site = selected();
    const hint = document.getElementById('activityHint')!;
    hint.textContent = site ? 'Draft in this tab. Export JSON before leaving.' : 'Plan a volleyball match or a gathering. No project needed.';
    if (!review.hidden) {
      el('Impact').textContent = impact(original, plan);
      const diff = sourcePatch('districts/local/activities.json', json(original), json(plan));
      el('Diff').textContent = diff ? diff.slice(diff.indexOf('@@')) : 'No changes.';
    }
    let text = '', error = '';
    if (site) {
      select.options[draft.site].text = `${draft.site + 1} · ${site.name} (${site.id})`;
      if (draft.pane === 'Roster' && el('Person')) {
        const person = el<HTMLSelectElement>('Person');
        const pool = 'cast' in site ? plan.people! : site.program!.players;
        person.options[draft.item].text = member(pool, person.value)[1];
      }
      if ('steps' in site && draft.pane === 'Steps') {
        const {expanded: count, seconds} = routineBudget(site.steps);
        el('Budget').textContent = `${site.steps.length}/24 steps · ${count}/48 with repeats · ${Number.isFinite(seconds) ? +seconds.toFixed(2) : '—'}/300 seconds`;
        const cue = site.steps[draft.item];
        el('Step' + draft.item).textContent = cueLabel(cue);
      }
      try { text = activityJSON(plan); }
      catch (e) { error = e instanceof Error ? e.message : 'Invalid activity source'; }
      for (const name of views) button(name).ariaPressed = String(view === name);
      el('Extent').textContent = footprint(map, plan, draft.site, view, error);
      error = error.replace(/\.steps\.(\d+)/, (_, index) => ' · step ' + (+index + 1));
      if (error.startsWith('Overlapping')) error += '. Move or turn a site in Layout.';
      if (/routine (description|line)/.test(error)) error += '. Use plain text without links, markup or extra spaces at either end.';
      if (error.startsWith('Invalid routine destination')) error += '. Check the group size in Roster and room at both end spots.';
      if (error.startsWith('Invalid routine schedule')) error += '. Choose days and months, with the end after the start.';
      if (error.startsWith('Exceeded routine budget')) error += '. Shorten the steps or reduce repeats.';
      if (error.includes('id or name')) error += '. Use 1–42 characters for a name and a lowercase ID like court-1.';
    }
    duplicate.disabled = !text || (plan.routines?.length ?? 0) >= 8;
    button('Export').disabled = !text;
    button('Validate').disabled = !site;
    message(error || (site ? (explicit ? 'Source valid. ' : '') + `Courts ${plan.nets.length}/7 · Groups ${plan.routines?.length ?? 0}/8 · Cast ${people(plan).length}` :
      'Choose a court or group to begin.'), !!error);
    return text;
  }
  function render(focus?: string) {
    const {plan, pane} = draft, all = sites(plan), site = selected();
    const active = document.activeElement?.id;
    frame.value = plan.frame;
    walk.value = plan.walk;
    frame.readOnly = walk.readOnly = draft.bound;
    el('CopyNote').hidden = !draft.bound;
    el('Views').hidden = all.length < 2;
    duplicate.hidden = el('DuplicateHelp').hidden = !site || !('cast' in site);
    button('New').hidden = !site && !draft.bound && !past.length;
    button('Court').disabled = plan.nets.length >= 7;
    button('Group').disabled = (plan.routines?.length ?? 0) >= 8;
    el('Start').hidden = !!site;
    el('Work').hidden = !site;
    select.replaceChildren(...all.map((s, i) => new Option(`${i + 1} · ${s.name} (${s.id})`, String(i))));
    select.selectedIndex = draft.site;
    fields.replaceChildren();
    sections.replaceChildren();
    if (site) {
      const net = 'span' in site;
      const guide = net ? '16 × 22 m reserved. The arrows mark approach and exit, opposite the two waiting spots. The net crosses the 8 × 16 m court.' :
        '16 × 16 m reserved. Spots: ' + site.spots.map((spot, i) => `${i + 1} ${spot.id}`).join(' · ') + '.';
      el('Guide').textContent = guide + (plan.sand?.length ? ' Export preserves the shaded beach finishes. To change them, edit the source and restage the walk.' : '');
      for (const name of net ? ['Layout', 'Roster'] : ['Layout', 'Roster', 'Schedule', 'Spots', 'Steps']) {
        const pick = action(name, name, () => {
          draft.pane = name;
          draft.item = 0;
          render(name);
          if (sections.offsetTop > el('Plan').offsetTop) sections.scrollIntoView({block: 'start'});
        });
        pick.ariaPressed = String(name === pane);
        sections.append(pick);
      }
      if (pane === 'Layout') layout(site);
      else if (pane === 'Roster') roster(site);
      else if (!net && pane === 'Schedule') schedule(site);
      else if (!net && pane === 'Spots') spots(site);
      else if (!net) steps(site);
    }
    check();
    const target = focus ? el(focus) : active && document.getElementById(active);
    if (target && !target.matches(':disabled') && document.activeElement !== target) target.focus();
  }
  function change(edit: () => void, focus?: string, field?: HTMLInputElement) {
    request++;
    if (!field || typing !== field) {
      past.push({...draft, plan: structuredClone(draft.plan)});
      if (past.length > 40) past.shift();
      future.length = 0;
    }
    typing = field;
    edit();
    if (field) check(); else render(focus);
  }
  function history(from: typeof past, to: typeof past) {
    const next = from.pop();
    if (!next) return;
    request++;
    to.push(draft);
    draft = next;
    binding.open = !selected();
    render(from.length ? undefined : from === past ? 'Redo' : 'Undo');
  }
  function action(key: string, title: string, run: () => void, disabled = false) {
    const node = create('button', title, 'secondary');
    node.type = 'button';
    node.id = 'activity' + key;
    node.disabled = disabled;
    node.onclick = run;
    return node;
  }
  function label(key: string, title: string, control: HTMLInputElement | HTMLSelectElement) {
    const node = create('label', title);
    node.htmlFor = control.id = 'activity' + key;
    node.append(control);
    return node;
  }
  function text(key: string, title: string, value: string, edit: (v: string) => void, optional = false) {
    const node = create('input');
    node.value = value;
    node.required = !optional;
    node.maxLength = optional ? 160 : key === 'Id' ? 48 : 84;
    if (key === 'Id') { node.pattern = '[a-z][a-z0-9\\-]{0,47}'; node.spellcheck = false; }
    node.oninput = () => change(() => edit(node.value), undefined, node);
    return label(key, title, node);
  }
  function number(key: string, title: string, value: number, min: number, max: number, edit: (v: number) => void, whole = false) {
    const node = create('input');
    node.type = 'number';
    node.min = String(min);
    node.max = String(max);
    node.step = whole ? '1' : 'any';
    node.required = true;
    if (Number.isFinite(value)) node.valueAsNumber = value;
    node.oninput = () => change(() => edit(node.valueAsNumber), undefined, node);
    return label(key, title, node);
  }
  function picker(key: string, title: string, value: string, choices: Choice[], choose: (value: string) => void) {
    const node = create('select');
    node.replaceChildren(...choices.map(([id, name]) => new Option(name, id)));
    node.value = value;
    node.onchange = () => choose(node.value);
    return label(key, title, node);
  }
  function tick(key: string, title: string, checked: boolean, edit: (on: boolean) => void) {
    const node = create('input');
    node.type = 'checkbox';
    node.checked = checked;
    node.onchange = () => change(() => edit(node.checked));
    const control = label(key, '', node);
    control.className = 'check';
    control.append(title);
    return control;
  }
  function layout(site: Site) {
    const move = (x: number, z: number) => change(() => { site.x += x; site.z += z; });
    const turn = (n: number) => change(() => {
      const next = degrees(site.angle) + n;
      site.angle = (next > 180 ? next - 360 : next < -180 ? next + 360 : next) * Math.PI / 180;
    });
    fields.append(create('h3', 'span' in site ? 'Beach volleyball' : 'Edit scene'),
      row(text('Name', 'Site name', site.name, v => site.name = v), text('Id', 'Site ID', site.id, v => site.id = v)));
    if ('cast' in site) fields.append(text('Description', 'Scene description (optional · 160 characters)', site.description ?? '',
      v => { if (v) site.description = v; else delete site.description; }, true));
    fields.append(row(number('X', 'East x (m)', site.x, -40000, 40000, v => site.x = v),
        number('Z', 'South z (m)', site.z, -40000, 40000, v => site.z = v),
        number('Angle', 'Turn (°)', degrees(site.angle), -180, 180, v => site.angle = v * Math.PI / 180)),
      create('p', 'Move 1 m at a time or enter the centre above. Positive turns rotate clockwise from east.'),
      row(action('West', 'West', () => move(-1, 0)), action('East', 'East', () => move(1, 0)),
        action('North', 'North', () => move(0, -1)), action('South', 'South', () => move(0, 1))),
      row(action('Left', 'Turn −15°', () => turn(-15)), action('Right', 'Turn +15°', () => turn(15))));
    if ('span' in site) fields.append(row(number('Height', 'Height (2.1–2.5 m)', site.height, 2.1, 2.5, v => site.height = v),
      number('Span', 'Net span (9–10 m)', site.span, 9, 10, v => site.span = v)),
      tick('Doubles', 'Play doubles with six regulars', !!site.program, on => {
        if (on) site.program = doubles(draft.plan); else delete site.program;
      }), create('p', 'Turning doubles off removes the roster, not the court. Undo restores the players.'));
    else fields.append(create('p', 'Choose a roster and schedule, place meeting spots, then arrange the group’s steps.'));
  }
  function member(list: (Regular | Friend)[], id: string) {
    const p = list.find(person => person.id === id)!;
    return [id, `${p.name} (${id})`] as const;
  }
  function roster(site: Site) {
    const {plan} = draft;
    if ('span' in site && !site.program) {
      fields.append(create('h3', 'Empty court'), action('StartGame', 'Add six regulars', () => change(() => site.program = doubles(plan))));
      return;
    }
    const group = 'cast' in site;
    const pool = group ? plan.people! : site.program!.players;
    const cast = group ? site.cast : pool.map(p => p.id);
    const id = cast[draft.item], person = pool.find(p => p.id === id)!;
    fields.append(create('h3', group ? `${cast.length}/6 in this group` : 'Four playing · two waiting'),
      picker('Person', 'Fictional member', id, cast.map(key => member(pool, key)), key => { draft.item = cast.indexOf(key); render(); }),
      row(text('PersonName', 'Name', person.name, v => person.name = v),
        picker('Look', 'Look', String(person.look), Array.from({length: 6}, (_, n) => [String(n), 'Look ' + (n + 1)]),
          v => change(() => person.look = +v))),
      picker('Partner', 'Preferred partner', person.partner ?? '', [['', 'No preference'], ...pool.filter(p => p !== person).map(p => member(pool, p.id))],
        v => change(() => { if (v) person.partner = v; else delete person.partner; })));
    if ('skill' in person && !group) {
      fields.append(row(number('Skill', 'Skill (0.25–1)', person.skill, .25, 1, v => person.skill = v),
        number('Stamina', 'Stamina (0.25–1)', person.stamina, .25, 1, v => person.stamina = v)),
        number('Seed', 'Match seed', site.program!.seed, 1, 2147483647, v => site.program!.seed = v, true),
        create('p', 'The same seed and roster let a reviewer replay a match. Partners are preferences, not fixed teams.'));
    } else if ('pace' in person && group) {
      const others = pool.filter(p => !cast.includes(p.id));
      const groups = plan.routines!.filter(r => r.cast.includes(id)).map(r => r.name);
      const needed = site.steps.some(step => step.who === id);
      const join = (id: string) => { draft.item = cast.push(id) - 1; };
      fields.append(number('Pace', 'Pace (0.65–1.65 m/s)', person.pace, .65, 1.65, v => person.pace = v),
        create('p', `Edits follow this person in: ${groups.join(', ')}. They can only join one group at a time.`),
        row(action('AddPerson', 'Add new person', () => change(() => join(addFriend(plan)), 'PersonName'), cast.length >= 6 || pool.length >= 32),
          action('RemovePerson', 'Remove from group', () => change(() => {
            cast.splice(draft.item, 1);
            draft.item = 0;
            trimRoster(plan);
          }, 'Person'), cast.length <= 1 || needed)));
      if (needed) fields.append(create('p', 'Reassign their solo steps before removing this person.'));
      if (others.length && cast.length < 6) fields.append(picker('Share', 'Add from another group', '', [['', 'Choose a person…'],
        ...others.map(p => member(pool, p.id))], key => { if (key) change(() => join(key), 'Person'); }));
    }
  }
  function schedule(site: Routine) {
    function calendar(title: string, key: 'days' | 'months', names: string[], offset: number) {
      const box = create('fieldset'), grid = create('div', '', 'calendar');
      const values = site[key] ?? names.map((_, i) => i + offset);
      names.forEach((name, i) => {
        const value = i + offset;
        grid.append(tick(key + value, name, values.includes(value), on => {
          site[key] = on ? [...values, value].sort((a, b) => a - b) : values.filter(v => v !== value);
          if (key === 'months' && site.months!.length === 12) delete site.months;
        }));
      });
      box.append(create('legend', title), grid);
      return box;
    }
    const hour = (index: number) => picker(index ? 'End' : 'StartHour', index ? 'Until' : 'From', String(site.hours[index]),
      Array.from({length: 24}, (_, i) => [String(i + index), String(i + index).padStart(2, '0') + ':00']), v => change(() => site.hours[index] = +v));
    fields.append(create('h3', 'Local schedule'), create('p', 'Use the place’s local time. The end hour is not included.'), row(hour(0), hour(1)),
      calendar('Days', 'days', ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], 0),
      calendar('Months', 'months', ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], 1));
  }
  function spots(site: Routine) {
    const list = site.spots, spot = list[draft.item];
    const used = site.steps.some(step => step.at === spot.id || step.alternate === spot.id);
    fields.append(create('h3', 'Meeting spots'),
      picker('Spot', 'Map number and ID', spot.id, list.map((s, i) => [s.id, `${i + 1} · ${s.id}`]),
        key => { draft.item = list.findIndex(s => s.id === key); render(); }),
      create('p', 'Offsets turn with the site. At 0°, u points east and v points south.'),
      row(number('U', 'u (±4.8 m)', spot.u, -4.8, 4.8, v => spot.u = v), number('V', 'v (±6.5 m)', spot.v, -6.5, 6.5, v => spot.v = v),
        number('Capacity', 'Room for (1–6)', spot.capacity, 1, 6, v => spot.capacity = v, true)),
      row(action('AddSpot', 'Add spot', () => change(() => {
        draft.item = list.push({id: nextId(list, 'spot'), u: 0, v: 0, capacity: 6}) - 1;
      }, 'U'), list.length >= 12), action('RemoveSpot', 'Remove spot', () => change(() => { list.splice(draft.item, 1); draft.item = 0; }, 'Spot'), used || list.length <= 2)),
      create('p', `Make room for all ${site.cast.length} at meeting and exit spots. Change linked steps before removing a spot. Keep at least two.`));
  }
  function cueLabel(step: Cue) {
    const who = draft.plan.people!.find(person => person.id === step.who);
    return step.do + (step.at ? ' → ' + step.at : '') + (step.alternate ? ' (if blocked: ' + step.alternate + ')' : '') +
      (who ? ' · ' + who.name : '') + (step.when ? ` if ${step.when}, else ${step.otherwise ?? 'wait'}` : '') +
      (Number.isFinite(step.seconds) ? ` · ${step.seconds} s` : '') + (step.repeat ? ' × ' + step.repeat : '');
  }
  function steps(site: Routine) {
    const list = site.steps, index = draft.item, cue = list[index], last = list.length - 1;
    const fixed = index === 0 || index === last, moving = fixed || cue.do === 'walk';
    const budget = create('p'), order = create('ol');
    budget.id = 'activityBudget';
    order.id = 'activityOrder';
    list.forEach((step, i) => {
      const pick = action('Step' + i, cueLabel(step), () => { draft.item = i; render('Cue'); });
      pick.ariaDescription = 'Step ' + (i + 1);
      pick.ariaPressed = String(i === index);
      const item = create('li');
      item.append(pick);
      order.append(item);
    });
    const shift = (by: number) => change(() => {
      list.splice(index, 1);
      list.splice(index + by, 0, cue);
      draft.item += by;
    });
    const heading = create('h3', `Edit cue ${index + 1} · ${cue.do}`);
    heading.id = 'activityCue';
    heading.tabIndex = -1;
    fields.append(create('h3', 'Steps in order'), budget, order,
      action('AddStep', 'Add step', () => change(() => {
        draft.item = Math.min(index + 1, last);
        list.splice(draft.item, 0, {do: 'wait', seconds: 3});
      }, 'Action'), list.length >= 24), heading,
      text('Line', 'Cue line (optional · 160 characters)', cue.line ?? '', v => { if (v) cue.line = v; else delete cue.line; }, true));
    if (!fixed) fields.append(picker('Action', 'Action', cue.do, words(moves), v => change(() => {
      cue.do = v as Cue['do'];
      if (v === 'walk') { delete cue.who; cue.at ??= site.spots[0].id; }
      else { delete cue.alternate; if (v !== 'watch') delete cue.at; }
    })));
    const seconds = number('Seconds', 'Seconds (0.5–30)', cue.seconds, .5, 30, v => cue.seconds = v);
    if (fixed) fields.append(seconds);
    else fields.append(row(seconds, picker('Repeat', 'Times', String(cue.repeat ?? 1), words(['1', '2', '3', '4', '5', '6']),
      v => change(() => { if (+v > 1) cue.repeat = +v; else delete cue.repeat; }))));
    const targets: Choice[] = site.spots.map((s, i) => [s.id, `${i + 1} · ${s.id} (${s.capacity} places)`]);
    if (moving) fields.append(row(picker('At', 'Destination', cue.at!, targets, v => change(() => {
      cue.at = v;
      if (cue.alternate === v) delete cue.alternate;
    })), picker('Alternate', 'If blocked', cue.alternate ?? '', [['', 'No alternate'], ...targets.filter(([id]) => id !== cue.at)],
      v => change(() => { if (v) cue.alternate = v; else delete cue.alternate; }))));
    else {
      fields.append(picker('Who', 'Who acts', cue.who ?? '', [['', 'Everyone'], ...site.cast.map(id => member(draft.plan.people!, id))],
        v => change(() => { if (v) cue.who = v; else delete cue.who; })));
      if (cue.do === 'watch') fields.append(picker('At', 'Look towards', cue.at ?? '', [['', 'No target'], ...targets],
        v => change(() => { if (v) cue.at = v; else delete cue.at; })));
    }
    if (!fixed) {
      fields.append(picker('When', 'Only if', cue.when ?? '', [['', 'Always'], ['together', 'At least two together'], ['partner', 'Partners together'],
        ['rain', 'Raining'], ['clear', 'Not raining'], ['visitor', 'Visitor within 6 m']], v => change(() => {
        if (v) cue.when = v as Cue['when']; else { delete cue.when; delete cue.otherwise; }
      })));
      if (cue.when) fields.append(picker('Otherwise', 'Otherwise', cue.otherwise ?? '', [['', 'Default (wait)'], ...words(['wait', 'wave', 'rest', 'leave'])],
        v => change(() => { if (v) cue.otherwise = v as Cue['otherwise']; else delete cue.otherwise; })));
      fields.append(row(action('Earlier', 'Earlier', () => shift(-1), index === 1), action('Later', 'Later', () => shift(1), index === last - 1),
        action('RemoveStep', 'Remove step', () => change(() => { list.splice(index, 1); }, 'Step' + index))));
    } else fields.append(create('p', 'Every routine starts with meet and ends with leave. Select an interior step to change, move or remove it.'));
    const active = button('Step' + index);
    order.scrollTop = active.offsetTop - 50;
  }
  function choose(index: number, mode: View = 'Near') {
    draft.site = index;
    view = mode;
    draft.pane = 'Layout';
    draft.item = 0;
    binding.open = !selected();
  }
  function add(kind: 'court' | 'group') {
    change(() => {
      const site = addSite(draft.plan, kind);
      choose(sites(draft.plan).indexOf(site));
    }, 'Layout');
  }
  async function load(source: File | City) {
    const token = ++request;
    try {
      const plan = await openActivities(source);
      if (request !== token || !dialog.open) return;
      const bound = !(source instanceof File);
      change(() => {
        draft = start(plan, bound ? source.district + ' · combined copy' : source.name, bound);
        choose(0);
      }, sites(plan).length ? 'Site' : 'Court');
    } catch (e) {
      if (request === token && dialog.open) message('Not imported. Draft unchanged. ' + (e instanceof Error ? e.message.slice(0, 160) : 'Check the component.'), true);
    }
  }
  select.onchange = () => { choose(select.selectedIndex, view); render(); };
  frame.oninput = () => change(() => draft.plan.frame = frame.value, undefined, frame);
  walk.oninput = () => change(() => draft.plan.walk = walk.value, undefined, walk);
  dialog.addEventListener('focusout', () => { typing = undefined; });
  dialog.onclose = () => { request++; };
  button('Court').onclick = () => add('court');
  button('Group').onclick = () => add('group');
  button('Undo').onclick = () => history(past, future);
  button('Redo').onclick = () => history(future, past);
  duplicate.onclick = () => {
    const site = selected();
    if (!site || !('cast' in site)) return;
    let copy: Routine;
    try { copy = duplicateRoutine(draft.plan, site); }
    catch (e) { return message(e instanceof Error ? e.message : 'Cannot duplicate this routine.', true); }
    change(() => {
      draft.plan.routines!.push(copy);
      choose(sites(draft.plan).indexOf(copy));
    }, 'Name');
  };
  button('Remove').onclick = () => change(() => {
    const {plan} = draft, site = selected();
    if ('span' in site) plan.nets.splice(plan.nets.indexOf(site), 1);
    else { plan.routines!.splice(plan.routines!.indexOf(site), 1); trimRoster(plan); }
    choose(0);
  }, sites(draft.plan).length > 1 ? 'Site' : 'Court');
  button('New').onclick = () => change(() => { draft = start(); choose(0); }, 'Court');
  button('City').onclick = () => { if (city) void load(city); };
  file.onchange = () => {
    if (file.files?.length) void load(file.files[0]);
    file.value = '';
  };
  for (const name of views) button(name).onclick = () => { view = name; check(); };
  compare.onclick = () => {
    review.hidden = !review.hidden;
    compare.ariaExpanded = String(!review.hidden);
    scroll.scrollTop = 0;
    check();
  };
  button('Validate').onclick = () => {
    if (check(true)) return;
    const invalid = dialog.querySelector<HTMLInputElement>('input:invalid');
    if (invalid && binding.contains(invalid)) binding.open = true;
    invalid?.reportValidity();
  };
  button('Export').onclick = () => {
    const text = check(true);
    if (!text) return;
    const link = create('a');
    link.download = 'activities-draft.json';
    link.href = URL.createObjectURL(new Blob([text], {type: 'application/json'}));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    message(`Download requested. Check ${link.download} before leaving this tab.`);
  };
  for (const id of ['addActivity', 'editActivities', 'walkActivities']) {
    const open = document.getElementById(id) as HTMLButtonElement;
    open.disabled = false;
    open.onclick = () => {
      render();
      button('Court').autofocus = !selected();
      select.autofocus = !!selected();
      dialog.showModal();
      scroll.scrollTop = 0;
    };
  }
  return {city(next?: City) {
    request++;
    city = next;
    button('City').hidden = !city;
    button('City').textContent = city ? 'Copy from ' + city.district + ' build' : '';
  }};
}
