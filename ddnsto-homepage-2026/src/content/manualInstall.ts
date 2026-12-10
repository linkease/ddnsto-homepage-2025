// Published CDN packages and archive names checked 2026-12-10 against the
// release pipeline (cdn_publication.py / cdn_artifacts.py) and public index.
export const manualPackages = {
  macos: {
    url: 'https://fw0.koolcenter.com/binary/ddnsto/macOS/ddnsto_darwin_cli_4.2.9.tar.gz',
    directory: 'https://fw.koolcenter.com/binary/ddnsto/macOS/',
    architectures: [
      ['arm64', 'Apple Silicon（M 系列）', 'ddnsto_cli.arm64'],
      ['amd64', 'Intel', 'ddnsto_cli.amd64'],
    ],
  },
  linux: {
    url: 'https://fw0.koolcenter.com/binary/ddnsto/linux-binary/ddnsto-standard-4.2.9.tar.gz',
    directory: 'https://fw.koolcenter.com/binary/ddnsto/linux-binary/',
    architectures: [
      ['x86_64', 'x86_64 / AMD64', 'ddnsto.x86_64'],
      ['aarch64', 'ARM64 / aarch64', 'ddnsto.aarch64'],
      ['arm', 'ARM 32 位', 'ddnsto.arm'],
      ['mipsel', 'MIPS 小端', 'ddnsto.mipsel'],
    ],
  },
} as const;
export function manualBinary(platform: string, arch: string) {
  const pkg = manualPackages[platform === 'macos' ? 'macos' : 'linux'];
  return (
    pkg.architectures.find(([id]) => id === arch)?.[2] ??
    pkg.architectures[0][2]
  );
}
export function manualCommand(platform: string, arch: string) {
  const binary = manualBinary(platform, arch);
  return `chmod +x ./${binary}\n./${binary} -u 'token'`;
}
