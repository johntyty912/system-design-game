import { localizedTerm, searchTerms } from './glossary.mjs';
import { chooseHint } from './hints.mjs';

export function connectGuide({ translate, locale, current, pause, inspect, nodeName, format }) {
  const dialog = document.getElementById('guide-dialog');
  const search = document.getElementById('term-search');
  const list = document.getElementById('term-list');
  const tabs = [...dialog.querySelectorAll('[data-guide-tab]')];
  const more = document.getElementById('hint-more');
  const followup = document.getElementById('hint-followup');
  const inspectButton = document.getElementById('hint-inspect');
  const termButton = document.getElementById('hint-term');
  let hint;

  function termCard(id, expanded) {
    const term = localizedTerm(id, locale());
    const card = document.createElement('details');
    card.className = 'term-card';
    card.dataset.term = id;
    card.open = expanded;
    const title = document.createElement('summary');
    title.textContent = term.title;
    const meaning = document.createElement('p');
    meaning.textContent = term.meaning;
    const example = document.createElement('p');
    example.className = 'term-example';
    example.textContent = term.example;
    card.append(title, meaning, example);
    if (term.source) {
      const link = document.createElement('a');
      link.href = term.source;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = translate('guideSource');
      card.append(link);
    }
    return card;
  }

  function renderTerms(directTerm) {
    const ids = directTerm ? [directTerm] : searchTerms(search.value);
    list.replaceChildren(...ids.map((id) => termCard(id, ids.length === 1 || id === directTerm)));
    list.scrollTop = 0;
    document.getElementById('term-status').textContent = translate(ids.length ? 'guideMatchCount' : 'guideNoMatches', { n: ids.length });
  }

  function showTab(view) {
    tabs.forEach((tab) => tab.setAttribute('aria-pressed', tab.dataset.guideTab === view));
    document.getElementById('guide-hints').hidden = view !== 'hints';
    document.getElementById('guide-glossary').hidden = view !== 'glossary';
  }

  function renderHint() {
    const { state, observation } = current();
    hint = chooseHint(state, observation);
    const values = Object.fromEntries(Object.entries(hint.values ?? {}).map(([key, value]) => [key, format(value)]));
    if (hint.nodeId) values.node = nodeName(hint.nodeId);
    document.getElementById('hint-cue').textContent = translate(hint.cue, values);
    document.getElementById('hint-next').textContent = translate(hint.next, values);
    termButton.dataset.guideTerm = hint.term;
    termButton.textContent = translate('guideLookUp', { term: localizedTerm(hint.term, locale()).title });
    inspectButton.hidden = !hint.nodeId || state.mode === 'result';
    if (!inspectButton.hidden) inspectButton.textContent = translate('guideInspect', { node: values.node });
    more.hidden = false;
    followup.hidden = true;
  }

  function openGuide(view, term) {
    const wasOpen = dialog.open;
    if (!wasOpen) {
      pause();
      renderHint();
      search.value = '';
      document.getElementById('guide-controls').open = false;
    }
    showTab(view);
    search.placeholder = translate('guideSearchPlaceholder');
    if (view === 'glossary') {
      if (term) search.value = localizedTerm(term, locale()).title;
      renderTerms(term);
    }
    if (!wasOpen) dialog.showModal();
    const focusOn = view === 'hints' ? document.getElementById('hint-cue-title') :
      term ? list.querySelector('summary') : search;
    focusOn.focus();
  }

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-guide-open], [data-guide-term]');
    if (trigger) openGuide(trigger.dataset.guideOpen ?? 'glossary', trigger.dataset.guideTerm);
  });
  tabs.forEach((tab) => tab.addEventListener('click', () => {
    showTab(tab.dataset.guideTab);
    if (tab.dataset.guideTab === 'glossary') {
      renderTerms();
      search.focus();
    }
  }));
  search.addEventListener('input', () => renderTerms());
  more.addEventListener('click', () => {
    followup.hidden = false;
    more.hidden = true;
    followup.tabIndex = -1;
    followup.focus();
  });
  inspectButton.addEventListener('click', () => {
    dialog.close();
    inspect(hint.nodeId);
  });
  document.getElementById('close-guide').addEventListener('click', () => dialog.close());
}
