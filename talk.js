// Small clouds of speech over whoever is talking: a plant, a visitor. At most three at a time, kept inside the screen.
export class Talk {
  constructor(ctx) { this.ctx = ctx; this.box = Object.assign(document.createElement('div'), { id: 'lv-talk' }); this.box.setAttribute('aria-live', 'off'); document.body.append(this.box); this.list = []; this.on = true; this.v = new ctx.THREE.Vector3(); }
  /** at: () => [x, y, z] or null. tone: the colour of the edge. tap: what a tap on it does */
  say(at, text, { who = '', tone = '', ms = 0, tap } = {}) {
    if (!this.on) return null; const e = document.createElement(tap ? 'button' : 'div'); e.className = 'lv-say'; if (tap) { e.type = 'button'; e.onclick = tap; } if (tone) e.style.setProperty('--tone', tone); if (who) e.append(Object.assign(document.createElement('b'), { textContent: who })); e.append(Object.assign(document.createElement('span'), { textContent: text })); this.box.append(e);
    const q = { at, e, left: (ms || 2600 + text.length * 62) / 1000, w: e.offsetWidth, h: e.offsetHeight }; this.list.push(q); while (this.list.length > 3) this.end(this.list[0]); this.place(q); requestAnimationFrame(() => e.classList.add('is-on')); return q;
  }
  end(q) { this.list = this.list.filter(p => p !== q); q.e.classList.remove('is-on'); setTimeout(() => q.e.remove(), 350); }
  clear() { for (const q of [...this.list]) this.end(q); }
  place(q) { const p = q.at(); if (!p) return this.end(q); const v = this.v.set(...p).project(this.ctx.camera), off = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05; q.e.style.visibility = off ? 'hidden' : ''; if (off) return; const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight, X = Math.max(8, Math.min(innerWidth - q.w - 8, x - q.w * .3)), Y = Math.max(8, y - q.h - 26); q.e.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`; q.e.style.setProperty('--tail', `${Math.max(14, Math.min(q.w - 20, x - X)).toFixed(0)}px`); }
  update(dt) { for (const q of [...this.list]) { if ((q.left -= dt) < 0) this.end(q); else this.place(q); } }
}
