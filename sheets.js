// Every panel behaves the same way: one at a time, small, with a cross in its corner. A press on the glass, Escape, the phone's Back or a pull downwards puts it away.
const $ = id => document.getElementById(id), LISTS = ['lv-panel', 'lv-scenes', 'lv-around', 'lv-plants', 'lv-trails', 'lv-settings'];
/** ids: every panel. shut: how to close the ones that need more than hiding. pane: the glass. changed(): the buttons need drawing again */
export function sheets({ ids, shut = {}, pane, changed, menu }) {
  let open = new Set(), pushed = false, skip = 0, swallow = 0; const alone = () => innerWidth <= 900;
  const close = i => { if (!$(i) || $(i).hidden) return; shut[i] ? shut[i]() : 0; $(i).hidden = true; }, closeAll = (but = []) => { let was = false; for (const i of ids) if (!but.includes(i) && $(i) && !$(i).hidden) { close(i); was = true; } return was; }, listed = () => document.body.classList.contains('lv-open');
  const dress = el => {                                                // the strip with the cross, and the handle to pull on a phone
    if (el.firstElementChild?.classList.contains('lv-top')) return; el.querySelector(':scope > .lv-top')?.remove(); const top = document.createElement('div'), x = document.createElement('button'); top.className = 'lv-top'; top.append(document.createElement('i')); x.type = 'button'; x.className = 'lv-x'; x.setAttribute('aria-label', 'Close'); x.textContent = '✕'; x.onclick = () => close(el.id); top.append(x); el.prepend(top);
    let y0 = null; top.onpointerdown = e => { if (e.target === x || !alone()) return; y0 = e.clientY; top.setPointerCapture(e.pointerId); el.style.transition = 'none'; }; top.onpointermove = e => { if (y0 !== null) el.style.translate = `0 ${Math.max(0, e.clientY - y0)}px`; };
    const end = e => { if (y0 === null) return; const far = e.clientY - y0; y0 = null; el.style.transition = el.style.translate = ''; if (e.type === 'pointerup' && far > 56) close(el.id); }; top.onpointerup = top.onpointercancel = end;
  };
  const sync = () => {
    const now = new Set(ids.filter(i => $(i) && !$(i).hidden)), fresh = [...now].filter(i => !open.has(i)); if (fresh.length) { const keep = fresh.at(-1); for (const i of now) if (i !== keep && !(!alone() && (i === 'lv-map-panel' || keep === 'lv-map-panel'))) { close(i); now.delete(i); } $(keep).scrollTop = 0; }
    const same = now.size === open.size && [...now].every(i => open.has(i)); open = now; document.body.classList.toggle('lv-sheet', now.size > 0); const any = now.size > 0 || listed();
    if (any && !pushed) { pushed = true; history.pushState({ sheet: 1 }, ''); } else if (!any && pushed) { pushed = false; if (history.state?.sheet) { skip++; history.back(); } }
    if (!same) changed();
  };
  const eye = new MutationObserver(list => { for (const m of list) if (m.type === 'childList' && ids.includes(m.target.id)) dress(m.target); sync(); });
  const watch = i => { const el = $(i); if (!el || el.dataset.sheet) return; el.dataset.sheet = 1; dress(el); eye.observe(el, { attributes: true, attributeFilter: ['hidden'], childList: true }); }; ids.forEach(watch); eye.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  addEventListener('popstate', () => { if (skip) { skip--; if (pushed) history.pushState({ sheet: 1 }, ''); return; } if (!pushed) return; pushed = false; menu(false); closeAll(); });
  // a press on the glass puts a list away and does nothing else; cards about something stay while you look around, and close on a tap
  pane.addEventListener('pointerdown', () => { const was = listed() || LISTS.some(i => $(i) && !$(i).hidden); menu(false); for (const i of LISTS) close(i); if (was) swallow = performance.now(); });
  sync(); return { closeAll, close, /** was this tap only meant to close something? */ spent: () => { const v = performance.now() - swallow < 700; swallow = 0; return v; } };
}
