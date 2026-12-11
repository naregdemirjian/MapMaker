# Makes e2e/_quick.e2e.ts (ignored by git): the interface suite's first step and its planet steps only, for a quick
# run after a change to the planets (about 15 minutes instead of an hour).
#   python3 docs/research/planet-realism/kit/make-quick.py        (from the repository's root, after `npm run build`)
#   MAPMAKER_E2E_KEEP_GOING=1 node --disable-warning=ExperimentalWarning e2e/_quick.e2e.ts
src = open('e2e/workflows.e2e.ts').read().split('\n')
starts = [i for i, l in enumerate(src) if l.startswith("  await h.step(")]
end = next(i for i in range(starts[-1], len(src)) if src[i].startswith('  await h.finish'))
find = lambda text: next(k for k, i in enumerate(starts) if text in src[i])
# The two steps of the quick generator's planets, and everything from the planetary engine to today's land in detail.
a, b = find('The planetary engine (D152)'), find("Today\\'s land in detail")
want = [0, find('A generated planet:'), find("The quick generator\\'s drawing tools")] + list(range(a, b + 1))
out = src[:starts[0]]
for k in want:
    out += src[starts[k]:(starts[k + 1] if k + 1 < len(starts) else end)]
out += src[end:]
open('e2e/_quick.e2e.ts', 'w').write('\n'.join(out).replace("new Harness('workflows', 4395)", "new Harness('quick', 4399)"))
print(len(want), 'steps')
