import { setCopyFeedback } from './copy-feedback';
import { reserveClipboardWrite } from './pending-clipboard';
import { InstallAuthSession, type AuthState } from '../install-auth/session';
import { createInstallAuthApi } from '../install-auth/api';
import { buildInstallCommand } from '../install-auth/commands.mjs';
import {
  aiPrompt,
  deviceScriptLabels,
  downloadCommand,
  wgetCommand,
  installCommand,
  preparation,
} from '@/content/installMethods';
import {
  manualPackages,
  manualBinary,
  manualCommand,
} from '@/content/manualInstall';

const deviceRequirements: Record<string, string> = {
  asusgo:
    '必须有兼容的软件中心并开启 SSH；原厂固件不代表支持，脚本不会刷机或安装软件中心。rogsoft RT-AX86U 已完成实机验证，其他渠道和机型尚未全部验收。需要受支持的 JFFS 挂载、至少 96 MiB 可用空间及 HTTPS / SHA256 校验工具。安装时不要同时在软件中心修改 Token。不满足条件请用手动安装，不要强制重装。',
  synology:
    '群晖已验证 DS220j / DSM 7.1。ARM64 仅支持已验证的 DS220j 兼容路径，其他机型尚未完成实机验收。脚本使用默认安装卷；旧配置残留或账号不匹配时停止，不自动删除配置。',
};

/** Step navigation is instructional, never evidence that installation completed. */
export class DesktopInstallFlow extends HTMLElement {
  private session?: InstallAuthSession;
  private listeners?: AbortController;
  private version = 0;
  private qrVersion = 0;
  private opener?: HTMLButtonElement;
  private value = '';
  private dialogCopyHint = '';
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
      (event) => {
        if ((event.target as Element).matches('[data-flow-command-variant]')) {
          this.selectCommandVariant();
          return;
        }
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
    this.dialog.removeAttribute('data-closing');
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
    if (this.method === 'script') {
      this.node<HTMLSelectElement>('command-variant').value = 'primary';
      this.node('variant-note').hidden = true;
      this.querySelectorAll('details').forEach(
        (detail) => (detail.open = false),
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
    const deviceLabel = deviceScriptLabels[this.platform];
    if (!manual) {
      this.node('device-options').hidden = !deviceLabel;
      this.node('device-requirements').hidden = !deviceLabel;
      const requirements = this.node('requirements');
      requirements.textContent = deviceRequirements[this.platform] || '';
      requirements.hidden = !requirements.textContent;
    }
    this.node('terminal-title').textContent = deviceLabel
      ? `${deviceLabel} · 终端 / SSH`
      : mac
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
    if (this.dialog.hasAttribute('data-closing')) return;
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
    else if (button.hasAttribute('data-flow-clear')) {
      this.reset();
      this.node('acquire').querySelector('button')?.focus();
    } else if (button.hasAttribute('data-scan-close')) this.close();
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
  private async close() {
    const dialog = this.dialog;
    if (!dialog.open || dialog.hasAttribute('data-closing')) return;
    dialog.setAttribute('data-closing', '');
    if (!this.value) this.session?.cancel();
    const qrVersion = this.qrVersion;
    await Promise.allSettled(dialog.getAnimations().map((a) => a.finished));
    if (qrVersion !== this.qrVersion || !dialog.open) return;
    dialog.close();
    dialog.removeAttribute('data-closing');
    if (!this.value) this.render({ phase: 'cancelled' });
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
    // Stop scan work immediately, but keep its last frame visible until close().
    if (state.phase === 'cancelled' && this.dialog.hasAttribute('data-closing'))
      return;
    this.node('qr-frame').hidden = !['loading', 'scanning', 'syncing'].includes(
      state.phase,
    );
    this.node<HTMLImageElement>('qr').hidden = true;
    this.node<HTMLImageElement>('qr').removeAttribute('src');
    this.node('ready').hidden = state.phase !== 'authenticated';
    this.node('retry').hidden = !['error', 'expired'].includes(state.phase);
    if (state.phase !== 'authenticated') {
      this.dialogCopyHint = '';
      setCopyFeedback(this.node('status'), '');
      setCopyFeedback(this.node('copy-status'), '');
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
            ? '用微信扫一扫，或在微信内长按二维码识别。'
            : state.phase === 'syncing'
              ? '正在确认账号…'
              : '正在获取二维码…';
    if (state.phase === 'scanning') {
      void import('qrcode')
        .then((m) =>
          m.default.toDataURL(state.qrValue, { width: 256, margin: 2 }),
        )
        .then(async (url) => {
          if (qrVersion !== this.qrVersion || !this.isConnected) return;
          const qr = this.node<HTMLImageElement>('qr');
          qr.src = url;
          await qr.decode();
          if (qrVersion !== this.qrVersion || !this.isConnected) return;
          qr.hidden = false;
        })
        .catch(() => {
          if (qrVersion !== this.qrVersion) return;
          this.session?.cancel();
          this.render({ phase: 'error', message: '二维码绘制失败，请重试。' });
        });
    }
  };
  private selectCommandVariant() {
    const token = this.session?.getDeviceToken();
    if (!token) return;
    const variant = this.node<HTMLSelectElement>('command-variant').value;
    const template =
      variant === 'wget'
        ? wgetCommand
        : variant === 'download'
          ? downloadCommand
          : installCommand;
    this.version++;
    this.value = buildInstallCommand(template, token);
    this.node<HTMLTextAreaElement>('output').value = this.value;
    this.node<HTMLTextAreaElement>('dialog-output').value = this.value;
    this.node('status').textContent = '';
    this.node('copy-status').textContent = '';
    this.node('inline').querySelector('button[data-flow-copy]')!.textContent =
      '复制安装命令';
    const note = this.node('variant-note');
    note.textContent =
      variant === 'wget'
        ? '需要支持证书校验的 GNU wget，遇到重定向或选项不支持时请使用 curl。'
        : variant === 'download'
          ? '脚本会在私有临时目录中下载，校验首行后运行，退出时清理临时文件。'
          : '';
    note.hidden = !note.textContent;
  }
  private async copy(automatic = false) {
    const value = this.value;
    if (!value) return;
    const version = ++this.version;
    const pending = this.pendingCopy;
    this.pendingCopy = undefined;
    const status = this.node('status');
    const inline = !this.dialog.open && this.method !== 'ai';
    setCopyFeedback(status, inline ? '正在复制…' : '');
    setCopyFeedback(this.node('copy-status'), '正在复制…');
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
    const usedSelection = !copied;
    if (usedSelection) {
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
    if (automatic) this.dialogCopyHint = copied ? '' : message;
    const title =
      this.method === 'ai' ? 'AI 安装提示词已生成' : '专属命令已生成';
    const copiedTitle =
      this.method === 'ai' ? 'AI 安装提示词已复制' : '安装命令已复制';
    const dialogCopy =
      this.node('ready').querySelector<HTMLButtonElement>('[data-flow-copy]')!;
    const inlineCopy = this.querySelector<HTMLButtonElement>(
      '[data-flow-inline] [data-flow-copy]',
    );
    setCopyFeedback(
      this.node('dialog-title'),
      copied ? copiedTitle : title,
      copied ? title : undefined,
    );
    setCopyFeedback(
      dialogCopy,
      copied ? '再次复制' : `复制${content}`,
      copied ? `复制${content}` : undefined,
    );
    if (inlineCopy)
      setCopyFeedback(
        inlineCopy,
        copied ? '再次复制安装命令' : '复制安装命令',
        copied ? '复制安装命令' : undefined,
      );
    setCopyFeedback(
      this.node('copy-status'),
      message,
      copied ? this.dialogCopyHint : undefined,
    );
    if (inline || !copied || this.method === 'ai') {
      setCopyFeedback(status, message, copied ? '' : undefined);
    }
    if (
      inline &&
      copied &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      status.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 180 });

    if (this.dialog.open) {
      dialogCopy.focus({ preventScroll: true });
    } else if (!copied) {
      const field = this.node<HTMLTextAreaElement>('output');
      field.focus({ preventScroll: true });
      field.select();
    } else if (usedSelection) {
      (inlineCopy ?? this.opener)?.focus({ preventScroll: true });
    }
  }
}
