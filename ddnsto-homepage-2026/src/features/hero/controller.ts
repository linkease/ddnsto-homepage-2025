type PauseReason = 'mouse' | 'manual' | null;

/** Three-step onboarding with links to the platform installation guides. */
export class HeroOnboarding extends HTMLElement {
  private step = 0;
  private abort?: AbortController;
  private observer?: IntersectionObserver;
  private visible = false;
  private hovered = false;
  private pauseReason: PauseReason = null;
  private toggle!: HTMLButtonElement;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)');
  private tabs: HTMLButtonElement[] = [];

  connectedCallback() {
    this.abort?.abort();
    this.abort = new AbortController();
    const { signal } = this.abort;
    // Without JavaScript the anchors lead directly to each static guide.
    for (const link of this.querySelectorAll<HTMLAnchorElement>(
      'a[data-install-platform]',
    )) {
      link.hash = 'platform-guide';
    }
    this.tabs = Array.from(this.querySelectorAll('[data-hero-step]'));
    this.toggle = this.querySelector<HTMLButtonElement>('.hero-motion-toggle')!;
    this.toggle.hidden = false;
    this.addEventListener(
      'animationend',
      (event) => {
        if (
          event.animationName === 'hero-step' &&
          event.target === this.querySelector('[data-hero-panel]:not([hidden])')
        ) {
          this.select((this.step + 1) % this.tabs.length);
        }
      },
      { signal },
    );
    this.addEventListener(
      'click',
      (event) => {
        const target = (event.target as Element).closest<HTMLElement>(
          'button,a',
        );
        if (target === this.toggle) {
          this.setPause(this.pauseReason ? null : 'manual');
          if (!this.pauseReason) this.hovered = false;
        } else {
          if (this.pauseReason !== 'manual') {
            const mouseClick = event.pointerType
              ? event.pointerType === 'mouse'
              : event.detail > 0 && this.hovered;
            this.setPause(mouseClick ? 'mouse' : 'manual');
          }
          if (target?.dataset.heroStep !== undefined) {
            this.select(Number(target.dataset.heroStep));
            return;
          }
        }
        this.sync();
      },
      { signal },
    );
    this.addEventListener(
      'keydown',
      (event) => {
        const index = this.tabs.indexOf(event.target as HTMLButtonElement);
        if (index < 0) return;
        const next =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? 2
              : event.key === 'ArrowRight'
                ? (index + 1) % 3
                : event.key === 'ArrowLeft'
                  ? (index + 2) % 3
                  : -1;
        if (next < 0) return;
        event.preventDefault();
        this.setPause('manual');
        this.select(next);
        this.tabs[next].focus();
      },
      { signal },
    );
    this.addEventListener(
      'pointerover',
      (event) => {
        if (
          event.pointerType === 'mouse' &&
          !this.hovered &&
          event.target !== this.toggle
        ) {
          this.hovered = true;
          this.sync();
        }
      },
      { signal },
    );
    this.addEventListener(
      'pointerleave',
      (event) => {
        if (event.pointerType !== 'mouse') return;
        if (this.pauseReason === 'mouse') this.setPause(null);
        this.hovered = false;
        this.sync();
      },
      { signal },
    );
    this.addEventListener('focusin', () => this.sync(), { signal });
    this.addEventListener('focusout', () => queueMicrotask(() => this.sync()), {
      signal,
    });
    document.addEventListener('visibilitychange', () => this.sync(), {
      signal,
    });
    window.addEventListener(
      'pagehide',
      () => {
        this.visible = false;
        this.sync();
      },
      { signal },
    );
    window.addEventListener(
      'pageshow',
      () => {
        this.observer?.unobserve(this);
        this.observer?.observe(this);
      },
      { signal },
    );
    this.reduced.addEventListener(
      'change',
      () => {
        if (this.reduced.matches && !this.pauseReason) this.select(0);
        this.sync();
      },
      { signal },
    );
    this.observer = new IntersectionObserver(
      ([entry]) => {
        this.visible = entry.isIntersecting;
        this.sync();
      },
      { threshold: 0.15 },
    );
    this.observer.observe(this);
    this.setPause(this.pauseReason);
    this.select(this.step);
  }
  disconnectedCallback() {
    this.abort?.abort();
    this.observer?.disconnect();
  }
  private setPause(reason: PauseReason) {
    this.pauseReason = reason;
    const paused = reason !== null;
    this.dataset.paused = String(paused);
    this.toggle.setAttribute('aria-pressed', String(paused));
    this.toggle.setAttribute(
      'aria-label',
      paused ? '播放首屏动画' : '暂停首屏动画',
    );
    this.toggle.textContent = paused ? '播放' : '暂停';
  }
  private select(step: number) {
    this.step = step;
    this.dataset.heroActive = String(step);
    this.tabs.forEach((tab, index) => {
      tab.setAttribute('aria-selected', String(index === step));
      tab.tabIndex = index === step ? 0 : -1;
    });
    this.querySelectorAll<HTMLElement>('[data-hero-panel]').forEach(
      (panel, index) => (panel.hidden = index !== step),
    );
    this.querySelector('[role="tabpanel"]')?.setAttribute(
      'aria-labelledby',
      `hero-step-${step}`,
    );
    this.sync();
  }
  private sync() {
    // Mouse clicks can leave a tab focused after the pointer exits.
    const focused =
      this.querySelector(':focus-visible') !== null &&
      document.activeElement !== this.toggle;
    const running =
      this.isConnected &&
      this.visible &&
      !document.hidden &&
      !this.reduced.matches &&
      !this.pauseReason &&
      !this.hovered &&
      !focused;
    this.dataset.running = String(running);
  }
}
