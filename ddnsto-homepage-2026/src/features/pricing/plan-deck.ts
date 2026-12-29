/** A gesture selects one plan. Document scrolling takes over at either end. */
export class PlanDeck extends HTMLElement {
  private readonly ios =
    /iP(?:hone|ad|od)/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  private readonly mobile = matchMedia(
    '(max-width: 767px) and (prefers-reduced-motion: no-preference)',
  );
  private readonly slots = Array.from(
    this.querySelectorAll<HTMLElement>('.plan-slot'),
  );
  private readonly cards = Array.from(
    this.querySelectorAll<HTMLElement>('.package-card'),
  );
  // An accepted touch owns this stop until the next input, including while
  // WebKit delivers momentum scrolls after touchend or touchcancel.
  private touchStop?: number;
  private nativeStart?: {
    index: number;
    x: number;
    y: number;
    scrollY: number;
  };
  private nativeEntry?: { index: number; y: number; distance: number };
  private nativeBoundary?: { index: number; y: number };
  private snapping?: HTMLElement;
  private lifetime?: AbortController;
  private observer?: ResizeObserver;
  private proximity?: IntersectionObserver;
  private gestures?: AbortController;
  private animations: Animation[] = [];
  private active = 0;
  private pendingTurns: number[] = [];
  private touch?: {
    x: number;
    y: number;
    consumed: boolean;
  };
  private approach = 0;
  private fingerDown = false;
  private get track() {
    return this.parentElement!;
  }
  private readonly stops = Array.from(
    this.parentElement!.querySelectorAll<HTMLElement>('[data-plan-stop]'),
  );
  private entryTimer?: ReturnType<typeof setTimeout>;
  private entryScrollY = 0;
  private wheelTime = -Infinity;
  private wheelDistance = 0;
  private wheelConsumed = false;

  connectedCallback() {
    if (this.cards.length < 2) return;
    this.lifetime = new AbortController();
    const options = { signal: this.lifetime.signal };
    if (!this.ios) {
      const passive = { ...options, passive: true, capture: true };
      document.addEventListener('touchstart', this.trackTouchEntry, passive);
      document.addEventListener('touchend', this.releaseEntry, passive);
      document.addEventListener('touchcancel', this.releaseEntry, passive);
      document.addEventListener('pointerdown', this.clearEntry, passive);
      document.addEventListener('click', this.clearEntry, passive);
      document.addEventListener('keydown', this.clearEntry, passive);
      window.addEventListener('hashchange', this.clearEntry, options);
      window.addEventListener('scroll', this.stopAtDeck, options);
    }
    this.addEventListener('focusin', this.onFocus, options);
    this.mobile.addEventListener('change', this.measure, options);
    window.addEventListener('resize', this.measure, options);
    window.addEventListener('hashchange', this.readFragment, options);
    this.observer = new ResizeObserver(this.measure);
    this.cards.forEach((card) => this.observer!.observe(card));
    this.style.setProperty('--deck-layers', String(this.cards.length - 1));
    this.readFragment();
    this.measure();
  }
  disconnectedCallback() {
    this.clearEntry();
    this.lifetime?.abort();
    this.observer?.disconnect();
    this.clearNativeEntry();
    this.proximity?.disconnect();
    this.listenForGestures(false);
    this.stopAnimations();
    this.removeAttribute('data-stacked');
    this.track?.removeAttribute('data-native-stops');
  }
  private listenForGestures(nearby: boolean) {
    if (!nearby) {
      this.gestures?.abort();
      this.gestures = undefined;
      this.endTouch();
      return;
    }
    if (this.gestures) return;
    this.gestures = new AbortController();
    const signal = this.gestures.signal;
    document.addEventListener('touchstart', this.onTouchStart, {
      signal,
      passive: true,
    });
    document.addEventListener('touchmove', this.onTouchMove, {
      signal,
      passive: false,
    });
    document.addEventListener('touchend', this.endTouch, { signal });
    document.addEventListener('touchcancel', this.endTouch, { signal });
  }
  private measure = () => {
    this.toggleAttribute('data-measured', this.mobile.matches);
    const height = Math.max(...this.cards.map((card) => card.offsetHeight));
    const header = parseFloat(getComputedStyle(this.slots[0]).scrollMarginTop);
    const footer =
      document.querySelector('.support-launchers')?.getBoundingClientRect()
        .height ?? 0;
    const fits =
      this.mobile.matches && height + header + footer + 16 <= innerHeight;
    if (fits && this.ios) {
      this.track.style.setProperty('--card-height', height + 'px');
      this.track.style.setProperty(
        '--deck-layers',
        String(this.cards.length - 1),
      );
    }
    if (this.hasAttribute('data-stacked') === fits) return;
    this.clearEntry();
    this.toggleAttribute('data-stacked', fits);
    this.track.toggleAttribute('data-native-stops', this.ios && fits);
    this.endTouch();
    this.stopAnimations();
    if (fits) {
      this.paint();
      if (this.ios) {
        const options = { passive: true, signal: this.lifetime?.signal };
        document.addEventListener('touchstart', this.startNativeSwipe, options);
        document.addEventListener('touchend', this.finishNativeSwipe, options);
        document.addEventListener(
          'touchcancel',
          this.cancelNativeSwipe,
          options,
        );
        document.addEventListener('wheel', this.nativeWheelEntry, {
          ...options,
          passive: false,
        });
        document.addEventListener('scrollend', this.releaseNativeStop, options);
        document.addEventListener(
          'pointerdown',
          this.clearOnMouseDown,
          options,
        );
        document.addEventListener('click', this.onNativeAction, options);
        document.addEventListener('keydown', this.clearNativeEntry, options);
        window.addEventListener('scroll', this.crossNativeBoundary, options);
        this.proximity = new IntersectionObserver(([entry]) => {
          this.gestures?.abort();
          if (entry.isIntersecting) {
            this.gestures = new AbortController();
            const options = { passive: true, signal: this.gestures.signal };
            window.addEventListener('scroll', this.syncNativeStop, options);
            document.addEventListener('touchmove', this.moveNativeSwipe, {
              ...options,
              passive: false,
            });
          }
          this.syncNativeStop();
        });
        this.proximity.observe(this.track);
        if (
          this.slots.some((slot) => slot.id && '#' + slot.id === location.hash)
        )
          this.readFragment();
        else this.syncNativeStop();
        return;
      }
      document.addEventListener('wheel', this.onWheel, {
        passive: false,
        signal: this.lifetime?.signal,
      });
      this.proximity = new IntersectionObserver(
        ([entry]) => {
          this.listenForGestures(
            entry.isIntersecting && this.hasAttribute('data-stacked'),
          );
        },
        { rootMargin: '100% 0px' },
      );
      this.proximity.observe(this);
    } else {
      document.removeEventListener('touchstart', this.startNativeSwipe);
      document.removeEventListener('touchend', this.finishNativeSwipe);
      document.removeEventListener('touchcancel', this.cancelNativeSwipe);
      document.removeEventListener('wheel', this.nativeWheelEntry);
      document.removeEventListener('scrollend', this.releaseNativeStop);
      document.removeEventListener('pointerdown', this.clearOnMouseDown);
      document.removeEventListener('click', this.onNativeAction);
      document.removeEventListener('keydown', this.clearNativeEntry);
      this.clearNativeEntry();
      window.removeEventListener('scroll', this.crossNativeBoundary);
      document.removeEventListener('wheel', this.onWheel);
      this.proximity?.disconnect();
      this.listenForGestures(false);
      this.cards.forEach((card) => {
        card.style.removeProperty('transform');
        card.style.removeProperty('transform-origin');
        card.style.removeProperty('z-index');
        card.removeAttribute('data-front');
      });
    }
  };
  private stopAnimations() {
    this.animations.forEach((animation) => animation.cancel());
    this.animations = [];
    this.pendingTurns = [];
  }
  private paint(previous?: number) {
    const starts =
      previous === undefined
        ? []
        : this.cards.map((card) => getComputedStyle(card).transform);
    const full = 'inset(-24px 0 0 0 round 16px)';
    const fromRight = previous !== undefined && this.active > previous;
    const edge = fromRight
      ? 'inset(-24px 94% 0 0 round 16px)'
      : 'inset(-24px 0 0 94% round 16px)';
    this.cards.forEach((card, i) => {
      const distance = i - this.active;
      const depth = Math.abs(distance);
      const pose = `translate3d(calc(var(--deck-peek) * ${i}), ${depth * 2}px, 0) scale(${1 - depth * 0.025}) rotate(${distance * 0.4}deg)`;
      const layer = this.cards.length - depth;
      card.style.transformOrigin =
        distance < 0 ? 'left center' : 'right center';
      card.style.transform = pose;
      card.style.zIndex = String(layer);
      card.toggleAttribute('data-front', distance === 0);
      if (previous === undefined) return;
      const frames: Keyframe[] = [{ transform: starts[i] }];
      const end: Keyframe = { transform: pose };
      if (i === this.active) {
        // Slide the whole face out of its resting edge. The far edge stays
        // inside the stack while the near edge and the text move together.
        frames[0].transform = pose + ` translateX(${fromRight ? 94 : -94}%)`;
        frames[0].clipPath = edge;
        end.clipPath = full;
        frames[0].zIndex = end.zIndex = this.cards.length + 2;
      } else if (i === previous) {
        frames[0].zIndex = end.zIndex = this.cards.length + 1;
        frames.push({
          offset: 0.48,
          transform: pose + ` translateX(${fromRight ? -5 : 5}%) scale(.97)`,
          zIndex: this.cards.length + 1,
        });
      }
      this.animations.push(
        card.animate([...frames, end], {
          duration: 520,
          easing: 'cubic-bezier(.42,0,.22,1)',
        }),
      );
    });
    if (previous !== undefined) {
      const running = this.animations;
      void Promise.allSettled(
        running.map((animation) => animation.finished),
      ).then(() => {
        if (this.animations !== running) return;
        this.animations = [];
        const next = this.pendingTurns.shift();
        if (next !== undefined) this.select(next, true);
      });
    }
  }
  private select(index: number, animate = false) {
    if (index < 0 || index >= this.cards.length) return;
    if (animate && this.animations.length) {
      this.pendingTurns.push(index);
      return;
    }
    if (index === this.active && !this.pendingTurns.length) return;
    if (!animate) this.stopAnimations();
    if (index === this.active) return;
    const previous = this.active;
    this.active = index;
    if (this.hasAttribute('data-stacked'))
      this.paint(animate ? previous : undefined);
  }
  private clearOnMouseDown = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') this.clearNativeEntry();
  };
  private onNativeAction = (event: MouseEvent) => {
    const target = event.target;
    if (
      target instanceof Element &&
      !this.contains(target) &&
      target.closest('a[href], button')
    )
      this.clearNativeEntry();
  };
  private clearNativeEntry = () => {
    clearTimeout(this.entryTimer);
    this.touchStop = undefined;
    this.nativeStart = undefined;
    this.snapping?.removeAttribute('data-snapping');
    this.snapping = undefined;
    this.nativeBoundary = undefined;
    this.nativeEntry = undefined;
  };
  private releaseNativeStop = () => {
    if (this.fingerDown) return;
    if (this.touchStop !== undefined) {
      const stop = this.stops[this.touchStop];
      const offset =
        stop.getBoundingClientRect().top -
        parseFloat(getComputedStyle(stop).scrollMarginTop);
      if (Math.abs(offset) > 2)
        stop.scrollIntoView({ block: 'start', behavior: 'instant' });
      return;
    }
    // scrollend may belong to the previous pan. Only fresh input can
    // retire a pending touch before its compositor scroll arrives.
    if (
      this.snapping &&
      Math.abs(
        this.snapping.getBoundingClientRect().top -
          parseFloat(getComputedStyle(this.snapping).scrollMarginTop),
      ) < 2
    )
      this.clearNativeEntry();
  };
  private crossNativeBoundary = () => {
    const edge = this.nativeBoundary;
    if (!edge || (scrollY - edge.y) * (edge.index ? -1 : 1) < 0) return;
    this.acceptNativeTurn(this.stops[edge.index]);
  };
  private nativeEntryIndex() {
    const top = parseFloat(getComputedStyle(this.stops[0]).scrollMarginTop);
    const last = this.stops.length - 1;
    if (this.stops[0].getBoundingClientRect().top > top + 8) return 0;
    if (this.stops[last].getBoundingClientRect().top < top - 8) return last;
    return -1;
  }
  private setNativeEntry(touchY?: number) {
    const index = this.nativeEntryIndex();
    if (index < 0) return false;
    const stop = this.stops[index];
    const distance =
      stop.getBoundingClientRect().top -
      parseFloat(getComputedStyle(stop).scrollMarginTop);
    this.nativeBoundary = { index, y: scrollY + distance };
    if (touchY !== undefined) this.nativeEntry = { index, y: touchY, distance };
    return true;
  }
  private nativeWheelEntry = (event: WheelEvent) => {
    if (
      event.ctrlKey ||
      Math.abs(event.deltaX) > Math.abs(event.deltaY) ||
      (event.target instanceof Element && event.target.closest('dialog'))
    )
      return;
    if (event.timeStamp - this.wheelTime > 200) {
      this.clearNativeEntry();
      this.setNativeEntry();
      this.wheelConsumed = false;
    }
    this.wheelTime = event.timeStamp;
    if (!event.cancelable || !event.deltaY) return;
    if (this.wheelConsumed) {
      event.preventDefault();
      return;
    }
    const index = this.nativeEntryIndex();
    const dest =
      this.stops[index < 0 ? this.active + Math.sign(event.deltaY) : index];
    if (!dest) return;
    const distance =
      dest.getBoundingClientRect().top -
      parseFloat(getComputedStyle(dest).scrollMarginTop);
    const unit =
      event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
    if (index >= 0 && (event.deltaY * unit) / distance < 1) return;
    event.preventDefault();
    this.wheelConsumed = true;
    this.goToNativeStop(dest);
  };
  private startNativeSwipe = (e: TouchEvent) => {
    this.fingerDown = true;
    if (
      e.touches.length !== 1 ||
      (e.target instanceof Element && e.target.closest('dialog'))
    ) {
      this.clearNativeEntry();
      return;
    }
    const previousStop = this.touchStop;
    this.clearNativeEntry();
    if (previousStop === undefined && this.setNativeEntry(e.touches[0].clientY))
      return;
    this.nativeStart = {
      scrollY: window.scrollY,
      index: this.active,
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };
  private cancelNativeSwipe = () => {
    this.nativeEntry = undefined;
    this.fingerDown = false;
  };
  private nextNativeStop(point: Touch) {
    const start = this.nativeStart;
    if (!start) return;
    const dy = start.y - point.clientY;
    if (Math.abs(dy) < 8 || Math.abs(dy) < Math.abs(start.x - point.clientX))
      return;
    return this.stops[start.index + Math.sign(dy)];
  }
  private acceptNativeTurn(stop: HTMLElement) {
    if (this.touchStop !== undefined) return;
    this.goToNativeStop(stop, 'instant');
    this.touchStop = this.stops.indexOf(stop);
    // The deck already animates the two faces; it needs no second scrolling
    // animation competing with the native fling.
    this.stopAnimations();
    this.select(this.touchStop, true);
  }
  private moveNativeSwipe = (event: TouchEvent) => {
    if (event.touches.length !== 1) return;
    if (this.touchStop !== undefined) {
      if (event.cancelable) event.preventDefault();
      return;
    }
    const start = this.nativeStart;
    if (!start) return;
    const point = event.touches[0];
    const next = this.nextNativeStop(point);
    if (!next) return;
    if (event.cancelable) event.preventDefault();
    if (Math.abs(start.y - point.clientY) >= 22) this.acceptNativeTurn(next);
  };
  private finishNativeSwipe = (e: TouchEvent) => {
    this.fingerDown = e.touches.length > 0;
    if (this.snapping && !this.fingerDown)
      this.entryTimer = setTimeout(this.releaseNativeStop, 300);
    const start = this.nativeStart;
    const point = e.changedTouches[0];
    const entry = this.nativeEntry;
    this.nativeEntry = undefined;
    if (
      entry &&
      point &&
      !e.touches.length &&
      (entry.y - point.clientY) / entry.distance >= 1
    ) {
      this.acceptNativeTurn(this.stops[entry.index]);
      return;
    }
    const stop =
      start &&
      this.touchStop === undefined &&
      !e.touches.length &&
      point &&
      Math.abs(start.y - point.clientY) >= 22 &&
      this.nextNativeStop(point);
    if (stop) this.acceptNativeTurn(stop);
  };
  private goToNativeStop(
    stop: HTMLElement,
    behavior: ScrollBehavior = 'smooth',
  ) {
    this.clearNativeEntry();
    this.snapping = stop;
    stop.setAttribute('data-snapping', '');
    stop.scrollIntoView({ block: 'start', behavior });
  }
  // Safari owns the scroll trajectory. Each snap area has a real position
  // in the document; scrolling only changes which card we draw on top.
  private syncNativeStop = () => {
    if (this.touchStop !== undefined || this.nativeBoundary) return;
    if (this.nativeStart) {
      const travel = scrollY - this.nativeStart.scrollY;
      const next = this.stops[this.nativeStart.index + Math.sign(travel)];
      if (next && Math.abs(travel) >= 22) this.acceptNativeTurn(next);
      return;
    }
    const first = this.stops[0];
    const step = this.stops[1].offsetTop - first.offsetTop;
    if (!step) return;
    const progress =
      (parseFloat(getComputedStyle(first).scrollMarginTop) -
        first.getBoundingClientRect().top) /
      step;
    const index = Math.max(
      0,
      Math.min(this.cards.length - 1, Math.round(progress)),
    );
    if (index === this.active) return;
    this.stopAnimations();
    this.select(index, true);
  };
  private readFragment = () => {
    this.clearNativeEntry();
    const slot = this.slots.find(
      (item) => item.id && '#' + item.id === location.hash,
    );
    if (slot) {
      const index = this.slots.indexOf(slot);
      this.select(index);
      if (this.track.hasAttribute('data-native-stops'))
        this.stops[index].scrollIntoView({
          behavior: 'instant',
          block: 'start',
        });
    } else if (location.hash === '#pricing') this.select(0);
  };
  private onFocus = (event: FocusEvent) => {
    const slot = (event.target as Element).closest<HTMLElement>('.plan-slot');
    if (
      this.ios &&
      slot !== event.target &&
      (this.touchStop !== undefined || this.nativeStart)
    )
      return;
    this.clearNativeEntry();
    if (
      slot &&
      slot !== event.target &&
      this.track.hasAttribute('data-native-stops')
    ) {
      this.stops[this.slots.indexOf(slot)].scrollIntoView({
        behavior: 'instant',
        block: 'start',
      });
    }
    if (slot) this.select(this.slots.indexOf(slot));
  };
  private nextIndex(direction: number) {
    return (this.pendingTurns.at(-1) ?? this.active) + direction;
  }
  private canTurn(direction: number) {
    const next = this.nextIndex(direction);
    return next >= 0 && next < this.cards.length;
  }
  private inView(target: EventTarget | null) {
    if (!this.hasAttribute('data-stacked')) return false;
    if (target instanceof Element && target.closest('dialog[open]'))
      return false;
    if (target instanceof Node && this.contains(target)) return true;
    const box = this.getBoundingClientRect();
    const top = parseFloat(getComputedStyle(this.slots[0]).scrollMarginTop);
    return box.top < innerHeight / 2 && box.bottom > top + box.height / 2;
  }
  private clearEntry = () => {
    clearTimeout(this.entryTimer);
    this.approach = 0;
    this.removeAttribute('data-entry-stop');
  };
  private expireEntry() {
    if (!this.approach || this.fingerDown) return;
    clearTimeout(this.entryTimer);
    this.entryTimer = setTimeout(this.clearEntry, 250);
  }
  private releaseEntry = (event: TouchEvent) => {
    this.fingerDown = event.touches.length > 0;
    this.expireEntry();
  };
  private deckOffset() {
    return (
      this.getBoundingClientRect().top -
      parseFloat(getComputedStyle(this.slots[0]).scrollMarginTop)
    );
  }
  private trackEntry(target: EventTarget | null) {
    this.clearEntry();
    if (
      !this.hasAttribute('data-stacked') ||
      (target instanceof Element && target.closest('dialog[open]')) ||
      this.inView(null)
    )
      return;
    const offset = this.deckOffset();
    this.entryScrollY = scrollY + offset;
    this.approach = Math.sign(offset);
  }
  private trackTouchEntry = (event: TouchEvent) => {
    this.fingerDown = true;
    if (event.touches.length === 1) this.trackEntry(event.target);
    else this.clearEntry();
  };
  private stopAtDeck = () => {
    if (!this.approach || this.hasAttribute('data-entry-stop')) return;
    this.expireEntry();
    if ((this.entryScrollY - scrollY) * this.approach > innerHeight) return;
    const offset = this.deckOffset();
    // The finger can already be up when native momentum reaches the deck.
    // Keep this gesture on its entry card until a fresh swipe takes over.
    if (this.inView(null) || offset * this.approach <= 1)
      this.select(this.approach > 0 ? 0 : this.cards.length - 1);
    if (offset * this.approach <= 1) {
      this.setAttribute('data-entry-stop', '');
      window.scrollBy({ top: offset, behavior: 'instant' });
    }
  };
  private turn(direction: number) {
    const rect = this.getBoundingClientRect();
    const top = parseFloat(getComputedStyle(this.slots[0]).scrollMarginTop);
    const footer =
      document.querySelector('.support-launchers')?.getBoundingClientRect()
        .top ?? innerHeight;
    if (rect.top < top - 1 || rect.bottom > footer)
      this.slots[this.active].scrollIntoView({
        behavior: 'instant',
        block: 'start',
      });
    this.select(this.nextIndex(direction), true);
  }
  private onTouchStart = (event: TouchEvent) => {
    const point = event.touches[0];
    this.touch =
      !this.approach && event.touches.length === 1 && this.inView(event.target)
        ? { x: point.clientX, y: point.clientY, consumed: false }
        : undefined;
  };
  private endTouch = () => {
    this.touch = undefined;
  };
  private onTouchMove = (event: TouchEvent) => {
    if (!this.touch || event.touches.length !== 1 || !event.cancelable) return;
    if (this.touch.consumed) {
      if (event.cancelable) event.preventDefault();
      return;
    }
    const dy = this.touch.y - event.touches[0].clientY;
    const dx = this.touch.x - event.touches[0].clientX;
    if (!dy && !dx) return;
    if (Math.abs(dx) > Math.abs(dy) || !this.canTurn(Math.sign(dy))) {
      this.endTouch();
      return;
    }
    if (event.cancelable) event.preventDefault();
    if (Math.abs(dy) < 22) return;
    this.touch.consumed = true;
    this.turn(Math.sign(dy));
  };
  private onWheel = (event: WheelEvent) => {
    if (
      event.ctrlKey ||
      Math.abs(event.deltaX) > Math.abs(event.deltaY) ||
      !event.deltaY
    )
      return;
    // Trackpad inertia produces several wheel events after the fingers lift.
    if (event.timeStamp - this.wheelTime > 200) {
      this.trackEntry(event.target);
      this.wheelDistance = 0;
      this.wheelConsumed = false;
    }
    this.wheelTime = event.timeStamp;
    if (this.approach) {
      this.expireEntry();
      return;
    }
    if (!this.inView(event.target)) return;
    if (!this.wheelConsumed && !this.canTurn(Math.sign(event.deltaY))) {
      return;
    }
    if (!event.cancelable) return;
    event.preventDefault();
    if (this.wheelConsumed) return;
    const unit =
      event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
    this.wheelDistance += event.deltaY * unit;
    if (Math.abs(this.wheelDistance) < 18) return;
    this.wheelConsumed = true;
    this.turn(Math.sign(this.wheelDistance));
  };
}
