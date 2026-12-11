// macOS uses explicitly labelled illustrations; Linux/Windows use real captures.
const captures: Record<string, string> = {
  'macos-script': '/images/installation/terminal/macos-script.svg',
  'macos-manual': '/images/installation/terminal/macos-manual.svg',
  'windows-script': '/images/installation/terminal/windows-script.png',
  'linux-script': '/images/installation/terminal/linux-script.png',
  'linux-manual': '/images/installation/terminal/linux-manual.png',
};
export class TerminalScreenshot extends HTMLElement {
  static observedAttributes = ['platform', 'variant'];
  private listeners?: AbortController;
  private get dialog() {
    return this.querySelector('dialog')!;
  }
  connectedCallback() {
    this.listeners?.abort();
    this.listeners = new AbortController();
    const { signal } = this.listeners;
    this.querySelector('a')!.addEventListener(
      'click',
      (event) => {
        if (
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.altKey ||
          event.button !== 0 ||
          typeof this.dialog.showModal !== 'function'
        )
          return;
        event.preventDefault();
        this.dialog.showModal();
      },
      { signal },
    );
    this.querySelector('button')!.addEventListener(
      'click',
      () => this.dialog.close(),
      { signal },
    );
    this.dialog.addEventListener(
      'click',
      (event) => {
        if (event.target !== this.dialog) return;
        const box = this.dialog.getBoundingClientRect();
        if (
          event.clientX < box.left ||
          event.clientX > box.right ||
          event.clientY < box.top ||
          event.clientY > box.bottom
        )
          this.dialog.close();
      },
      { signal },
    );
    this.dialog.addEventListener(
      'close',
      () => {
        if (this.checkVisibility())
          this.querySelector('a')!.focus({ preventScroll: true });
      },
      { signal },
    );
    this.update();
  }
  disconnectedCallback() {
    this.listeners?.abort();
    this.dialog?.close();
  }
  attributeChangedCallback() {
    if (this.isConnected) this.update();
  }
  private update() {
    const platform = this.getAttribute('platform') || 'linux';
    const variant = this.getAttribute('variant') || 'script';
    const src = captures[`${platform}-${variant}`];
    this.dialog?.close();
    this.hidden = !src;
    if (!src) return;
    const name =
      platform === 'macos'
        ? 'macOS'
        : platform === 'windows'
          ? 'Windows PowerShell'
          : 'Linux';
    const kind = platform === 'macos' ? '操作示意图' : '实机截图';
    this.dialog.setAttribute('aria-label', `${name} 终端${kind}`);
    this.querySelector('[data-shot-note]')!.textContent =
      `${name} 终端${kind} · 令牌为示例，请使用刚才扫码复制的命令。`;
    this.querySelector('a')!.href = src;
    this.querySelectorAll('img').forEach((img) => {
      img.width = platform === 'windows' ? 1129 : 1024;
      img.height = platform === 'windows' ? 635 : 406;
      img.src = src;
      img.alt = `${name} 终端${kind}：粘贴${variant === 'manual' ? '运行' : '安装'}命令，准备按回车`;
    });
  }
}
