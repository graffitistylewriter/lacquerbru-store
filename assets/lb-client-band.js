if (!customElements.get('lb-client-band')) {
  customElements.define('lb-client-band', class extends HTMLElement {
    connectedCallback() {
      if (this.cleanup) return;
      const windowEl = this.querySelector('[data-band-window]');
      const list = this.querySelector('[data-band-list]');
      if (!windowEl || !list) return;
      const track = list.parentElement;
      const motion = matchMedia('(prefers-reduced-motion: reduce)');
      const desktop = matchMedia('(hover: hover) and (pointer: fine)');
      const listeners = new AbortController();
      const options = {signal: listeners.signal};
      let clone, drag, active = false, hovered = false, stopped = false;
      let frame = 0, last = 0, position = 0, lastWritten = -1;
      const loopSize = () => list.getBoundingClientRect().width;
      const wrap = (offset, width) => ((offset % width) + width) % width;
      const write = (offset) => {
        windowEl.scrollLeft = offset;
        lastWritten = windowEl.scrollLeft;
      };
      const step = (time) => {
        frame = 0;
        if (!active || !clone || stopped || hovered || drag || windowEl.matches(':focus-within') || document.hidden) {
          last = 0;
          return;
        }
        const width = loopSize();
        if (lastWritten !== windowEl.scrollLeft || !last) position = windowEl.scrollLeft;
        if (last && width > 0) {
          position = wrap(position + Math.min(time - last, 50) * 0.028, width);
          write(Math.floor(position));
        }
        last = time;
        frame = requestAnimationFrame(step);
      };
      const wake = () => {
        if (!frame && active && clone && !stopped && !document.hidden) frame = requestAnimationFrame(step);
      };
      const updateMode = () => {
        const shouldRoll = desktop.matches && !motion.matches && !window.Shopify?.designMode
          && list.getBoundingClientRect().width > windowEl.clientWidth + 1;
        if (shouldRoll && !clone) {
          clone = list.cloneNode(true);
          clone.removeAttribute('data-band-list');
          clone.querySelectorAll('[data-shopify-editor-block]').forEach((item) => item.removeAttribute('data-shopify-editor-block'));
          clone.setAttribute('aria-hidden', 'true');
          clone.inert = true;
          track.classList.add('has-clone');
          track.append(clone);
        } else if (!shouldRoll && clone) {
          clone.remove();
          clone = null;
          track.classList.remove('has-clone');
        }
        wake();
      };
      const watch = new IntersectionObserver(([entry]) => { active = entry.isIntersecting; wake(); });
      watch.observe(windowEl);
      const size = new ResizeObserver(updateMode);
      size.observe(windowEl);
      motion.addEventListener('change', updateMode, options);
      desktop.addEventListener('change', updateMode, options);
      document.addEventListener('visibilitychange', wake, options);
      windowEl.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') hovered = true; }, options);
      windowEl.addEventListener('pointerleave', () => { hovered = false; wake(); }, options);
      windowEl.addEventListener('focusout', wake, options);
      windowEl.addEventListener('pointerdown', (event) => {
        if (event.pointerType !== 'mouse' || event.button !== 0 || windowEl.scrollWidth <= windowEl.clientWidth) return;
        drag = {id: event.pointerId, x: event.clientX, left: windowEl.scrollLeft};
        event.preventDefault();
        windowEl.setPointerCapture(event.pointerId);
        windowEl.classList.add('is-dragging');
      }, options);
      windowEl.addEventListener('pointermove', (event) => {
        if (!drag || drag.id !== event.pointerId) return;
        const offset = drag.left + drag.x - event.clientX;
        write(clone ? wrap(offset, loopSize()) : offset);
      }, options);
      const finish = (event) => {
        if (!drag || drag.id !== event.pointerId) return;
        drag = null;
        windowEl.classList.remove('is-dragging');
        wake();
      };
      ['pointerup','pointercancel','lostpointercapture'].forEach((name) => windowEl.addEventListener(name, finish, options));
      windowEl.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          stopped = true;
          return;
        }
        if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
        event.preventDefault();
        const width = loopSize();
        const current = clone ? wrap(windowEl.scrollLeft, width) : windowEl.scrollLeft;
        const end = Math.max(0, width - windowEl.clientWidth);
        const increment = list.firstElementChild?.getBoundingClientRect().width || 160;
        const target = event.key === 'Home' ? 0 : event.key === 'End' ? end
          : current + (event.key === 'ArrowLeft' ? -increment : increment);
        write(clone && event.key.startsWith('Arrow') ? wrap(target, width) : target);
      }, options);
      this.cleanup = () => {
        listeners.abort();
        watch.disconnect();
        size.disconnect();
        cancelAnimationFrame(frame);
        clone?.remove();
        track.classList.remove('has-clone');
        this.cleanup = null;
      };
      updateMode();
    }
    disconnectedCallback() { this.cleanup?.(); }
  });
}
