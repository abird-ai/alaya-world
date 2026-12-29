import {placeName} from './sources.ts';

const details = [
  ['singapore', 'teak', 'Promontory bench slats', 'Edit colour', 'sg marina bay benches wood seats paint color'],
  ['singapore', 'tile', 'Promontory promenade paving', 'Edit colour', 'sg marina bay walkway tiles pavement paint color'],
  ['singapore', 'crest-lamp', 'Marina Barrage lamps', 'Edit light band height', 'sg lights'],
  ['san-francisco', 'red', 'Golden Gate toll canopy fascia', 'Edit plaza colour', 'sf bridge paint color'],
  ['san-francisco', 'toll-canopy', 'Golden Gate toll canopy crown', 'Edit height', 'sf bridge plaza roof'],
  ['zurich', 'lake', 'Lake water', 'Needs a local folder', 'swiss switzerland open water tint paint color colour'],
  ['orchard', 'orchard', '', 'Create, no files', 'new world starter fictional courtyard'],
] as const;

function fold(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export function placeFinder(cities: readonly string[], choose: (city: string, slot: string, button: HTMLButtonElement) => void) {
  const panel = document.createElement('search'), label = document.createElement('label');
  const input = document.createElement('input'), matches = document.createElement('div'), status = document.createElement('p');
  panel.id = 'placeFinder';
  input.id = 'findPlace';
  label.htmlFor = input.id;
  label.textContent = 'Find a place or detail';
  input.type = 'search';
  input.maxLength = 100;
  input.autocomplete = 'off';
  input.autocapitalize = 'none';
  input.setAttribute('autocorrect', 'off');
  input.spellcheck = false;
  input.placeholder = [
    cities.includes('singapore') && 'Bench, lamp', cities.includes('san-francisco') && 'canopy', 'Orchard',
  ].filter(Boolean).join(', ');
  matches.id = 'placeMatches';
  matches.hidden = true;
  input.setAttribute('aria-controls', matches.id);
  status.id = 'findStatus';
  status.setAttribute('role', 'status');
  panel.append(label, input, matches, status);

  const available = details.filter(([city]) => city === 'orchard' || cities.includes(city));
  const entries = available.map(([city, slot, title, action, aliases]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.feature = slot;
    const name = document.createElement('strong'), subtitle = document.createElement('span');
    name.textContent = title || placeName(city);
    subtitle.textContent = city === 'orchard' ? action : placeName(city) + ' · ' + action;
    button.append(name, ' ', subtitle);
    button.addEventListener('click', () => choose(city, slot, button));
    return {button, text: fold(`${name.textContent} ${subtitle.textContent} ${slot} ${aliases}`)};
  });
  const buttons = entries.map(entry => entry.button);

  function filter() {
    const terms = fold(input.value).match(/[\p{L}\p{N}]+/gu);
    const results = terms ? entries.filter(entry => terms.every(term => entry.text.includes(term))) : [];
    matches.replaceChildren(...results.map(entry => entry.button));
    matches.hidden = !results.length;
    const message = !input.value.trim() ? '' : !results.length ? 'No matches. Try fewer words or “Orchard”.' :
      results.length === 1 ? '1 match' : results.length + ' matches';
    if (status.textContent !== message) status.textContent = message;
  }
  input.addEventListener('input', filter);
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Enter') return;
    if (event.isComposing || event.keyCode === 229) {
      if (event.target !== input) event.preventDefault();
      return;
    }
    if (event.repeat || event.shiftKey) return event.preventDefault();
    if (event.target !== input) return;
    event.preventDefault();
    matches.querySelector<HTMLButtonElement>('button:enabled')?.focus();
  });
  function reset() {
    input.value = '';
    filter();
  }
  return {panel, input, buttons, reset};
}
