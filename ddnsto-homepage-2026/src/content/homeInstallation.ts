import { guiPlatforms, guiSteps, isGuiPlatform } from './guiInstall';
import design from './installationDesign.json' with { type: 'json' };
import { platforms as documentedPlatforms } from './installation';
import type { InstallPlatform } from './installation';

/** Homepage presentation captured from the approved v2 design (2026-11-19).
 * Independent guide pages retain their documented platform/version details.
 * These are local, trusted static illustrations; never remote HTML or runtime imports.
 */
export const platforms: InstallPlatform[] = documentedPlatforms.map(
  (platform) => {
    const entry = design.find((item) => item.label === platform.label);
    if (!entry)
      throw new Error(`Missing approved installation design: ${platform.id}`);
    return { ...platform, ...entry, branches: [] };
  },
);

// New reference's macOS entry makes the M2 hero link usable before M4 restyles this section.
// Presentation source: original-preview Installation.jsx, user approved 2026-11-26.
platforms.push({
  id: 'macos',
  name: 'macOS',
  label: 'macOS',
  group: '电脑与通用环境',
  url: '', // No dedicated macOS tutorial is published.
  note: '',
  verifiedAt: '',
  sources: ['https://doc.istoreos.com/zh/guide/ddnsto/quickstart/'],
  branches: [],
  steps: [],
});

// Desktop installation uses the current GUI flow, not the legacy screenshots or CLI packages.
for (const platform of platforms) {
  if (!isGuiPlatform(platform.id)) continue;
  const config = guiPlatforms[platform.id];
  platform.url = '';
  platform.note = '';
  platform.steps = guiSteps.map((title, index) => ({
    title,
    text:
      index === 0
        ? config.install
        : index === 1
          ? '在客户端微信扫码，保存设置并连接设备。'
          : '设备连接后，在控制台添加访问域名。',
    kind: 'ready',
    links: [],
  }));
}

export const selectablePlatforms = platforms.filter(
  (platform) => !['lede', 'readynas'].includes(platform.id),
);

// Video destination from the approved Ikuai design; distinct from its document URL.
export const ikuaiVideoUrl =
  'https://www.bilibili.com/video/BV1tt4y157W5/?spm_id_from=333.999.0.0&vd_source=d54ec756b25150ca0b560583e5e5a6a3';
