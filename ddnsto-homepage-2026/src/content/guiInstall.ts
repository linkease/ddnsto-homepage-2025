/** Stable public download routes: the server resolves latest.json, never pin a version here. */
export const guiPlatforms = {
  windows: {
    label: 'Windows',
    install: '下载安装程序，双击 EXE，按向导完成安装，然后打开 DDNSTO。',
    requirement:
      '请选择被访问电脑的架构。一般 Intel / AMD 电脑选择 x64，Windows ARM 电脑选择 ARM64。',
    architectures: [
      ['amd64', 'x64', 'Intel / AMD 电脑'],
      ['arm64', 'ARM64', 'Windows ARM 电脑'],
    ],
    formats: [['exe', '下载 Windows 安装包', 'EXE']],
  },
  macos: {
    label: 'macOS',
    install:
      '打开下载的 DMG，将 DDNSTO 拖入「应用程序」，再从「应用程序」中启动。',
    requirement:
      '在苹果菜单「关于本机」中查看芯片。M 系列选择 Apple Silicon，Intel 机型选择 Intel。',
    architectures: [
      ['arm64', 'Apple Silicon', 'M 系列芯片'],
      ['amd64', 'Intel', 'Intel 芯片'],
    ],
    formats: [['dmg', '下载 macOS 安装包', 'DMG']],
  },
  linux: {
    label: 'Linux',
    install:
      '先选择设备架构，再下载适合发行版的安装包。用系统的软件安装工具或包管理器安装，完成后从应用菜单打开 DDNSTO。',
    requirement:
      '需要 Linux 桌面环境及 GTK 4.14 或以上（如 Ubuntu 24.04）。无桌面环境、ARM 32 位或 MIPS 设备，请使用「一键脚本」。',
    architectures: [
      ['amd64', 'x64', 'Intel / AMD 64 位'],
      ['arm64', 'ARM64', 'ARM 64 位'],
    ],
    formats: [
      ['deb', 'DEB 安装包', 'Debian / Ubuntu 系'],
      ['rpm', 'RPM 安装包', 'Fedora 等 RPM 系'],
    ],
  },
} as const;
export type GuiPlatform = keyof typeof guiPlatforms;
export const isGuiPlatform = (id: string): id is GuiPlatform =>
  Object.hasOwn(guiPlatforms, id);
export const guiSteps = ['下载安装', '扫码连接', '添加访问域名'] as const;
export function guiDownloadUrl(
  platform: GuiPlatform,
  arch: string,
  format: string,
) {
  return `https://run.ddnsto.com/download/gui/${platform}/${arch}/${format}`;
}
