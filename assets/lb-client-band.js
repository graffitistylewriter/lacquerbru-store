if (!customElements.get('lb-client-band')) {
  customElements.define('lb-client-band', class extends HTMLElement {
    connectedCallback() {
      if (this.cleanup) return;
      const rail = this.querySelector('[data-band-window]');
      const list = this.querySelector('[data-band-list]');
      if (!rail || !list) return;
      const track = list.parentElement;
      const toggle = this.closest('.lb-partners-wrap')?.querySelector('[data-band-toggle]');
      const motion = matchMedia('(prefers-reduced-motion: reduce)');
      const listeners = new AbortController();
      const options = {signal: listeners.signal};
      const passive = {...options, passive: true};
      let clone, drag, visible = false, hovered = false, paused = false, touching = false;
      let frame = 0, last = 0, position = 0, settle = 0;
      const loopSize = () => list.getBoundingClientRect().width;
      const wrap = (offset, width) => width > 0 ? ((offset % width) + width) % width : 0;
      const write = (offset) => { rail.scrollLeft = Math.round(offset); };
      const canRoll = () => visible && clone && !motion.matches && !paused && !hovered
        && !drag && !touching && !settle && !rail.matches(':focus-within') && !document.hidden;
      const step = (time) => {
        frame = 0;
        if (!canRoll()) { last = 0; return; }
        if (!last) position = Math.max(0, rail.scrollLeft);
        else {
          position = wrap(position + Math.min(time - last, 50) * 0.036, loopSize());
          write(position);
        }
        last = time;
        frame = requestAnimationFrame(step);
      };
      const wake = () => {
        if (!frame && canRoll()) { last = 0; frame = requestAnimationFrame(step); }
      };
      const rest = (delay = 900) => {
        clearTimeout(settle);
        settle = setTimeout(() => { settle = 0; wake(); }, delay);
      };
      const setPaused = (value) => {
        paused = value;
        if (toggle) toggle.textContent = paused ? 'Play' : 'Pause';
        if (!paused) wake();
      };
      const connectLoop = () => {
        const eligible = !motion.matches && !window.Shopify?.designMode
          && loopSize() > rail.clientWidth + 1;
        if (eligible && !clone) {
          clone = list.cloneNode(true);
          clone.removeAttribute('data-band-list');
          clone.querySelectorAll('[data-shopify-editor-block]').forEach((item) => item.removeAttribute('data-shopify-editor-block'));
          clone.setAttribute('aria-hidden', 'true');
          clone.setAttribute('inert', '');
          track.classList.add('has-clone');
          track.append(clone);
        } else if (!eligible && clone) {
          const offset = wrap(rail.scrollLeft, loopSize());
          clone.remove();
          clone = null;
          track.classList.remove('has-clone');
          write(Math.min(offset, Math.max(0, rail.scrollWidth - rail.clientWidth)));
        }
        if (toggle) toggle.hidden = !eligible;
        wake();
      };
      const watch = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); });
      const size = new ResizeObserver(connectLoop);
      watch.observe(rail);
      size.observe(rail);
      if (motion.addEventListener) motion.addEventListener('change', connectLoop, options);
      else motion.addListener(connectLoop);
      document.addEventListener('visibilitychange', wake, options);
      toggle?.addEventListener('click', () => setPaused(!paused), options);
      rail.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hovered = true; }, options);
      rail.addEventListener('pointerleave', () => { hovered = false; wake(); }, options);
      rail.addEventListener('focusout', () => queueMicrotask(wake), options);
      rail.addEventListener('touchstart', () => { touching = true; }, passive);
      rail.addEventListener('touchend', (e) => { touching = e.touches.length > 0; if (!touching) rest(); }, passive);
      rail.addEventListener('touchcancel', () => { touching = false; rest(); }, passive);
      rail.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) > 0 || e.shiftKey) rest(); }, passive);
      rail.addEventListener('scroll', () => { if (settle) rest(400); }, passive);
      rail.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'mouse' || e.button !== 0 || rail.scrollWidth <= rail.clientWidth) return;
        drag = {id: e.pointerId, x: e.clientX, left: rail.scrollLeft};
        e.preventDefault();
        rail.setPointerCapture(e.pointerId);
        rail.classList.add('is-dragging');
      }, options);
      rail.addEventListener('pointermove', (e) => {
        if (!drag || drag.id !== e.pointerId) return;
        const offset = drag.left + drag.x - e.clientX;
        write(clone ? wrap(offset, loopSize()) : offset);
      }, options);
      const finish = (e) => {
        if (!drag || drag.id !== e.pointerId) return;
        drag = null;
        rail.classList.remove('is-dragging');
        hovered = rail.matches(':hover');
        wake();
      };
      ['pointerup','pointercancel','lostpointercapture'].forEach((name) => rail.addEventListener(name, finish, options));
      rail.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { setPaused(true); return; }
        if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
        e.preventDefault();
        const width = loopSize();
        const current = clone ? wrap(rail.scrollLeft, width) : rail.scrollLeft;
        const end = Math.max(0, width - rail.clientWidth);
        const increment = list.firstElementChild?.getBoundingClientRect().width || 160;
        const target = e.key === 'Home' ? 0 : e.key === 'End' ? end
          : current + (e.key === 'ArrowLeft' ? -increment : increment);
        write(clone && e.key.startsWith('Arrow') ? wrap(target, width) : target);
      }, options);
      this.cleanup = () => {
        listeners.abort();
        if (!motion.addEventListener) motion.removeListener(connectLoop);
        watch.disconnect();
        size.disconnect();
        cancelAnimationFrame(frame);
        clearTimeout(settle);
        clone?.remove();
        track.classList.remove('has-clone');
        if (toggle) toggle.hidden = true;
        this.cleanup = null;
      };
      connectLoop();
    }
    disconnectedCallback() { this.cleanup?.(); }
  });
}
