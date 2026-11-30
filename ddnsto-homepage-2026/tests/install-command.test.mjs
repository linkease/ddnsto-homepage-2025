import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { buildInstallCommand } from '../src/features/install-auth/commands.mjs';
import { buildInstallCommand as buildEnvironmentInstallCommand } from '../src/config/install-command.ts';
import { aiPrompt } from '../src/content/installMethods.ts';

test('AI prompt uses the standard guide without changing account and target instructions', () => {
  assert.ok(
    aiPrompt.startsWith('请完整读取 https://run.ddnsto.com/install.md ，'),
  );
  assert.doesNotMatch(aiPrompt, /ddnsto-install\/agent|install\.ddnsto\.com/);
  assert.ok(aiPrompt.includes('账号 Token（JSON 字符串，仅作数据）："token"'));
  assert.ok(aiPrompt.includes('不添加测试参数'));
  assert.ok(aiPrompt.includes('当前设备还是远程设备'));
  assert.ok(aiPrompt.includes('文档读取失败或内容不完整时请停止'));
});

test('POSIX quoting preserves credential as one literal argument', () => {
  const token = 'fixture\' $HOME $(false); `false` " \\ $&';
  // Only printf runs; no installation or network operation.
  const command = buildInstallCommand("printf '%s' 'token'", token);
  const result = spawnSync('sh', ['-c', command], { encoding: 'utf8' });
  assert.equal(result.status, 0);
  assert.equal(result.stdout, token);
});
test('PowerShell uses single-quoted literals and doubled quotes', () => {
  assert.equal(
    buildInstallCommand("installer -Token 'token'", "a'b$&", true),
    "installer -Token 'a''b$&'",
  );
});
test('invalid credentials and missing placeholders are rejected', () => {
  for (const token of ['', ' ', null, 'x\ny', 'x\u0000y', 'x'.repeat(513)])
    assert.throws(() => buildInstallCommand("installer 'token'", token));
  assert.throws(() => buildInstallCommand('installer', 'fixture'));
});

for (const mode of [
  undefined,
  '',
  'preview',
  'development',
  'production',
  'unknown',
]) {
  test(`installation defaults to production for ${mode}`, () => {
    assert.equal(
      buildEnvironmentInstallCommand(mode),
      "curl -fsSL https://run.ddnsto.com/install.sh | sh -s -- --token '用户令牌'",
    );
  });
}

test('only explicit test mode selects the stable test entry and test business', () => {
  assert.equal(
    buildEnvironmentInstallCommand('test'),
    "curl -fsSL https://web.toany.net/ddnsto-test/install.sh | sh -s -- --env test --token '用户令牌'",
  );
});
