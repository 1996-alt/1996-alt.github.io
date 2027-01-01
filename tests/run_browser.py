"""集中运行浏览器回归测试。

用法（仓库根目录）：
  python tests/run_browser.py              # 默认冒烟集（CI 用，覆盖门禁、一致性、近三版主要功能）
  python tests/run_browser.py --all        # 全部 tests/browser_*.py，按文件名排序
  python tests/run_browser.py --only access,v1713,field
  python tests/run_browser.py --list

环境变量：
  BROWSER_CHANNEL=msedge（或 chrome）使用本机已装浏览器；不设则用 Playwright 自带 chromium。

全新克隆首次运行前先执行一次 `node scripts/sync-android-assets.cjs`：browser_v1713 会读取生成的安卓离线包清单。

每个测试仍作为独立子进程运行，自带本地静态服务与合成数据；任一失败不中断后续，末尾汇总并以非零退出码结束。
"""
import argparse
import os
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ALL = sorted(p.stem for p in HERE.glob('browser_*.py') if p.stem != 'browser_env')
SMOKE = [
    'browser_access',
    'browser_perf_guard',
    'browser_consistency',
    'browser_v1712',
    'browser_v1713',
    'browser_materials1690',
]


def select(only, run_all):
    if run_all:
        return ALL
    if not only:
        return SMOKE
    wanted = [x.strip() for x in only.split(',') if x.strip()]
    names = []
    for w in wanted:
        full = w if w.startswith('browser_') else 'browser_' + w
        if full not in ALL:
            raise SystemExit('未找到测试：' + w + '（可用 --list 查看）')
        names.append(full)
    return names


def main():
    ap = argparse.ArgumentParser(description='运行涂布工艺助手浏览器回归')
    ap.add_argument('--all', action='store_true', help='运行全部 browser_*.py')
    ap.add_argument('--only', default='', help='逗号分隔的测试名（可省略 browser_ 前缀）')
    ap.add_argument('--list', action='store_true', help='列出全部浏览器测试')
    ap.add_argument('--timeout', type=int, default=420, help='单个测试超时秒数，默认 420')
    args = ap.parse_args()

    if args.list:
        for n in ALL:
            print(('* ' if n in SMOKE else '  ') + n)
        return 0

    names = select(args.only, args.all)
    env = dict(os.environ)
    if not env.get('BROWSER_CHANNEL'):
        env.pop('BROWSER_CHANNEL', None)
    started = time.time()
    results = []
    for i, name in enumerate(names, 1):
        t0 = time.time()
        try:
            proc = subprocess.run([sys.executable, str(HERE / (name + '.py'))], cwd=str(HERE.parent),
                                  env=env, capture_output=True, text=True, timeout=args.timeout)
            code = proc.returncode
            output = (proc.stdout or '') + (proc.stderr or '')
        except subprocess.TimeoutExpired:
            code = -1
            output = '超时（%d 秒）' % args.timeout
        spent = round(time.time() - t0, 1)
        results.append((name, code, spent))
        tail = [ln for ln in output.strip().splitlines() if ln.strip()]
        print('[%d/%d] %s %s (%ss)' % (i, len(names), 'PASS' if code == 0 else 'FAIL', name, spent), flush=True)
        if code != 0:
            for ln in tail[-8:]:
                print('    ' + ln[:200])

    failed = [r for r in results if r[1] != 0]
    print('\n汇总：%d 个测试，通过 %d，失败 %d，用时 %.0f 秒' % (
        len(results), len(results) - len(failed), len(failed), time.time() - started))
    if failed:
        print('失败列表：' + '、'.join(r[0] for r in failed))
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
