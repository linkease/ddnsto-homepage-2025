import { reserveClipboardWrite } from './pending-clipboard';
import { InstallAuthSession, type AuthState } from '../install-auth/session';
import { createInstallAuthApi } from '../install-auth/api';
import { buildInstallCommand } from '../install-auth/commands.mjs';
import {
  aiPrompt,
  installCommand,
  preparation,
} from '@/content/installMethods';
import {
  manualPackages,
  manualBinary,
  manualCommand,
} from '@/content/manualInstall';

/** Step navigation is instructional, never evidence that installation completed. */
export class DesktopInstallFlow extends HTMLElement {
  private session?: InstallAuthSession;
  private listeners?: AbortController;
  private version = 0;
  private qrVersion = 0;
  private opener?: HTMLButtonElement;
  private value = '';
  private pendingCopy?: ReturnType<typeof reserveClipboardWrite>;
  private get method() {
    return this.getAttribute('method')!;
  }
  private get platform() {
    return this.getAttribute('platform') || 'macos';
  }
  private get dialog() {
    return this.querySelector<HTMLDialogElement>('dialog.flow-dialog')!;
  }
  private node<T extends HTMLElement = HTMLElement>(key: string) {
    return this.querySelector<T>(`[data-flow-${key}]`)!;
  }
  connectedCallback() {
    this.listeners?.abort();
    this.listeners = new AbortController();
    const { signal } = this.listeners;
    this.session = new InstallAuthSession(createInstallAuthApi(), this.render);
    this.addEventListener('flow-reset', this.reset, { signal });
    this.addEventListener('click', this.onClick, { signal });
    this.addEventListener(
      'change',
      () => {
        // An architecture change invalidates the previously generated command.
        this.session?.cancel();
        this.configure();
      },
      { signal },
    );
    this.dialog.addEventListener(
      'cancel',
      (event) => {
        event.preventDefault();
        this.close();
      },
      { signal },
    );
    window.addEventListener('pagehide', this.reset, { signal });
    this.reset();
  }
  disconnectedCallback() {
    this.reset();
    this.listeners?.abort();
  }
  private reset = () => {
    this.version++;
    this.qrVersion++;
    this.querySelectorAll('dialog').forEach((dialog) => dialog.close());
    this.session?.cancel();
    this.value = '';
    this.querySelectorAll<HTMLTextAreaElement>('textarea').forEach(
      (n) => (n.value = ''),
    );
    this.node('status').textContent = '';
    if (this.method === 'manual') {
      const pkg = manualPackages[this.platform === 'macos' ? 'macos' : 'linux'];
      this.node<HTMLSelectElement>('arch').replaceChildren(
        ...pkg.architectures.map(([id, label]) => new Option(label, id)),
      );
    }
    this.step(0);
    this.configure();
  };
  private configure() {
    if (this.method === 'ai') return;
    this.querySelector('terminal-screenshot')?.setAttribute(
      'platform',
      this.platform,
    );
    const mac = this.platform === 'macos';
    const manual = this.method === 'manual';
    this.node('terminal-title').textContent = mac
      ? 'macOS · 终端'
      : 'Linux · 终端 / SSH';
    this.node('open-terminal').textContent = mac
      ? '⌘ + 空格 → 搜索“终端” → 打开'
      : '打开目标设备终端，或通过 SSH 登录';
    this.node('preparation').textContent = manual
      ? '在目标设备的程序目录执行下方命令。'
      : preparation(this.platform);
    if (manual) this.renderManualCommand();
    else
      this.node('example').textContent = '$ 粘贴刚才复制的安装命令\n↵ 按回车';
    this.node('result').textContent = manual
      ? '保持程序运行；按 Ctrl+C 退出后设备离线。'
      : '等待脚本完成；若提示失败，按终端提示处理。';
    if (manual) {
      const pkg = manualPackages[mac ? 'macos' : 'linux'];
      this.node('mac-downloads').hidden = !mac;
      this.node('linux-download').hidden = mac;
      this.node<HTMLAnchorElement>('directory').href = pkg.directory;
      this.node('download-note').textContent =
        `下载后解压，使用 ${manualBinary(this.platform, this.node<HTMLSelectElement>('arch').value)}。${mac ? 'Apple Silicon 对应 arm64，Intel 对应 x86_64。' : '进入解压后的 ddnsto-standard-4.2.9 目录。'}`;
    }
  }
  private renderManualCommand() {
    if (this.method !== 'manual') return;
    this.node('example').textContent =
      this.value || '点击“复制运行命令”，扫码生成专属命令。';
  }
  private step(index: number) {
    this.querySelectorAll<HTMLElement>('[data-flow-panel]').forEach(
      (p) => (p.hidden = Number(p.dataset.flowPanel) !== index),
    );
    this.querySelectorAll<HTMLElement>('[data-flow-step]').forEach((b) =>
      b.setAttribute(
        'aria-pressed',
        String(Number(b.dataset.flowStep) === index),
      ),
    );
  }
  private onClick = (event: MouseEvent) => {
    const download = (event.target as Element).closest<HTMLAnchorElement>(
      '[data-flow-download-arch]',
    );
    if (download) {
      this.node<HTMLSelectElement>('arch').value =
        download.dataset.flowDownloadArch!;
      this.session?.cancel();
      this.configure();
      return;
    }
    const button = (event.target as Element).closest<HTMLButtonElement>(
      'button',
    );
    if (!button) return;
    if (button.hasAttribute('data-flow-step'))
      this.step(Number(button.dataset.flowStep));
    else if (button.hasAttribute('data-flow-close')) this.close();
    else if (button.hasAttribute('data-flow-retry')) {
      this.pendingCopy?.cancel();
      this.pendingCopy = reserveClipboardWrite();
      void this.session?.start();
    } else if (button.hasAttribute('data-flow-copy')) {
      if (!this.dialog.contains(button)) this.opener = button;
      if (this.value) {
        void this.copy();
        return;
      }
      if (!this.dialog.open) this.dialog.showModal();
      this.pendingCopy?.cancel();
      this.pendingCopy = reserveClipboardWrite();
      void this.session?.start();
    }
  };
  private close() {
    this.dialog.close();
    // Successful commands survive dismissing the QR dialog, not leaving the guide.
    if (!this.value) this.session?.cancel();
    const focusTarget = this.opener?.checkVisibility()
      ? this.opener
      : this.querySelector<HTMLButtonElement>(
          '[data-flow-inline] [data-flow-copy]',
        );
    focusTarget?.focus({ preventScroll: true });
  }
  private render = (state: AuthState) => {
    const qrVersion = ++this.qrVersion;
    if (['cancelled', 'expired', 'error'].includes(state.phase)) {
      this.pendingCopy?.cancel();
      this.pendingCopy = undefined;
    }
    this.node<HTMLImageElement>('qr').hidden = true;
    this.node<HTMLImageElement>('qr').removeAttribute('src');
    this.node('ready').hidden = state.phase !== 'authenticated';
    this.node('retry').hidden = !['error', 'expired'].includes(state.phase);
    if (state.phase !== 'authenticated') {
      this.node('status').textContent = '';
      this.node('copy-status').textContent = '';
      this.node('ready').querySelector<HTMLButtonElement>(
        '[data-flow-copy]',
      )!.textContent = this.method === 'ai' ? '复制提示词' : '复制命令';
      this.version++;
      this.value = '';
      this.renderManualCommand();
      this.querySelectorAll<HTMLTextAreaElement>('textarea').forEach(
        (n) => (n.value = ''),
      );
      const inline = this.node('inline');
      if (inline) inline.hidden = true;
      const acquire = this.node('acquire');
      if (acquire) acquire.hidden = false;
    }
    if (state.phase === 'cancelled') {
      this.node('auth-status').textContent = '';
      return;
    }
    if (state.phase === 'authenticated') {
      const token = this.session!.getDeviceToken()!;
      this.value =
        this.method === 'ai'
          ? aiPrompt.replace('"token"', () => JSON.stringify(token))
          : buildInstallCommand(
              this.method === 'manual'
                ? manualCommand(
                    this.platform,
                    this.node<HTMLSelectElement>('arch').value,
                  )
                : installCommand,
              token,
            );
      this.renderManualCommand();
      this.node<HTMLTextAreaElement>('output').value = this.value;
      this.node<HTMLTextAreaElement>('dialog-output').value = this.value;
      const inline = this.node('inline');
      if (inline) inline.hidden = false;
      const acquire = this.node('acquire');
      if (acquire) acquire.hidden = true;
      this.node('dialog-title').textContent =
        this.method === 'ai' ? 'AI 安装提示词已生成' : '专属命令已生成';
      this.node('auth-status').textContent = '';
      void this.copy(true);
      return;
    }
    this.node('dialog-title').textContent = '微信扫码确认账号';
    this.node('auth-status').textContent =
      state.phase === 'error'
        ? state.message
        : state.phase === 'expired'
          ? '二维码已过期，请重新扫码。'
          : state.phase === 'scanning'
            ? '请用微信扫码确认账号；微信内可长按识别。'
            : '正在获取二维码或确认账号…';
    if (state.phase === 'scanning') {
      void import('qrcode')
        .then((m) =>
          m.default.toDataURL(state.qrValue, { width: 224, margin: 2 }),
        )
        .then((url) => {
          if (qrVersion !== this.qrVersion || !this.isConnected) return;
          const qr = this.node<HTMLImageElement>('qr');
          qr.src = url;
          qr.hidden = false;
        })
        .catch(() => {
          if (qrVersion !== this.qrVersion) return;
          this.session?.cancel();
          this.render({ phase: 'error', message: '二维码绘制失败，请重试。' });
        });
    }
  };
  private async copy(automatic = false) {
    const value = this.value;
    if (!value) return;
    const version = ++this.version;
    const pending = this.pendingCopy;
    this.pendingCopy = undefined;
    this.node('copy-status').textContent = '正在复制…';
    let copied = pending ? await pending.complete(value) : false;
    if (version !== this.version || !this.isConnected) return;
    try {
      if (!copied && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        copied = true;
      }
    } catch {
      /* HTTP and browser permissions use the selection fallback. */
    }
    if (version !== this.version || !this.isConnected) return;
    if (!copied) {
      const field = document.createElement('textarea');
      field.value = value;
      field.style.cssText =
        'position:fixed;left:0;top:0;opacity:0;font-size:16px';
      (this.dialog.open ? this.dialog : this).append(field);
      field.focus({ preventScroll: true });
      field.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        /* Show manual copy. */
      }
      field.remove();
    }
    const content = this.method === 'ai' ? '提示词' : '命令';
    const message = copied
      ? '复制成功'
      : !automatic
        ? `复制未成功，请选中上方${content}手动复制。`
        : !window.isSecureContext
          ? `当前为 HTTP 页面，浏览器未允许自动复制。请点击“复制${content}”。`
          : `浏览器未允许自动复制，请点击“复制${content}”，或选中文本手动复制。`;
    this.node('dialog-title').textContent = copied
      ? this.method === 'ai'
        ? 'AI 安装提示词已复制'
        : '安装命令已复制'
      : this.method === 'ai'
        ? 'AI 安装提示词已生成'
        : '专属命令已生成';
    this.node('ready').querySelector<HTMLButtonElement>(
      '[data-flow-copy]',
    )!.textContent = copied ? '再次复制' : `复制${content}`;
    const inlineCopy = this.querySelector<HTMLButtonElement>(
      '[data-flow-inline] [data-flow-copy]',
    );
    if (inlineCopy)
      inlineCopy.textContent = copied ? '再次复制安装命令' : '复制安装命令';
    this.node('copy-status').textContent = message;
    this.node('status').textContent = message;
    if (this.dialog.open)
      this.node<HTMLTextAreaElement>('dialog-output').focus({
        preventScroll: true,
      });
  }
}
