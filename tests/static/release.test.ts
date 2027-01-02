import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { releaseNotes } from '../../spec/tools/release.ts';

const changelogs = {
  'CHANGELOG.md': '# Changelog\n\n## 0.2.0\n\n- New\n\n## 0.1.0\n\n- First\n',
  'CHANGELOG.ja.md': '# 変更履歴\n\n## 0.2.0\n\n- 新しい\n\n## 0.1.0\n\n- はじめ\n',
};

// @verifies SPEC-ARCH-007
describe('SA-NOTES 公開する前の確認', () => {
  it('その版の変更点だけを取り出す', () => {
    expect(releaseNotes('v0.2.0', '0.2.0', changelogs)).toBe('- New\n');
    expect(releaseNotes('v0.1.0', '0.1.0', changelogs)).toBe('- First\n');
  });

  it.each(['v0.1.0', '0.2.0', 'v0.2.0-beta'])('版の番号と違うタグ %s では止まる', (tag) => {
    expect(() => releaseNotes(tag, '0.2.0', changelogs)).toThrow('v0.2.0');
  });

  it('どちらかの言語に変更点がなければ止まる', () => {
    const missing = {
      ...changelogs,
      'CHANGELOG.ja.md': '# 変更履歴\n\n## 0.2.0\n\n## 0.1.0\n\n- はじめ\n',
    };
    expect(() => releaseNotes('v0.2.0', '0.2.0', missing)).toThrow('CHANGELOG.ja.md');
  });

  it('似た番号の版と取り違えない', () => {
    const similar = { 'CHANGELOG.md': '## 10.2.0\n\n- Ten\n\n## 0.2.01\n\n- Other\n' };
    expect(() => releaseNotes('v0.2.0', '0.2.0', similar)).toThrow('CHANGELOG.md');
  });
});

type Job = {
  needs?: string;
  permissions?: Record<string, string>;
  steps: { run?: string; uses?: string }[];
};

// @verifies SPEC-ARCH-006 SPEC-ARCH-007
describe('SA-RELEASE 公開の仕組み', () => {
  const load = () => {
    const workflow = parse(readFileSync('.github/workflows/release.yml', 'utf8'));
    const jobs = workflow.jobs as Record<string, Job>;
    const commands = (name: string) => (jobs[name]?.steps ?? []).map(({ run }) => run ?? '');
    return { workflow, jobs, commands };
  };

  it('版のタグを付けたときだけ動く', () => {
    expect(load().workflow.on).toEqual({ push: { tags: ['v*.*.*'] } });
  });

  it('公開できる権限は、公開する処理だけに渡す', () => {
    const { workflow, jobs } = load();
    expect(workflow.permissions).toEqual({ contents: 'read' });
    const trusted = Object.keys(jobs).filter((name) => jobs[name]?.permissions?.['id-token']);
    expect(trusted).toEqual(['publish']);
  });

  it('main にあるコミットか、版がそろっているかを確かめ、テストに通ったものだけを公開する', () => {
    const { jobs, commands } = load();
    const build = commands('build');
    const at = (part: string) => build.findIndex((run) => run.includes(part));
    for (const part of ['--is-ancestor', 'release.ts', 'just test', 'just e2e-vscode']) {
      expect(at(part), part).toBeGreaterThanOrEqual(0);
      expect(at(part), part).toBeLessThan(at('just package'));
    }
    expect(jobs.publish?.needs).toBe('build');
    expect(jobs.release?.needs).toBe('publish');
  });

  it('作り直さず、検査した配布ファイルそのものを、鍵を使わずに公開する', () => {
    const publish = load().commands('publish').join('\n');
    expect(publish).toContain('--oidc');
    expect(publish).toContain('--packagePath canvext-for-mermaid.vsix');
    expect(publish).not.toMatch(/just package|npm run package|--pat/);
  });
});
