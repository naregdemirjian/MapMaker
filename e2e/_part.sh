# name port "steps"
sed "s/new Harness('workflows', 4395)/new Harness('_$1', $2)/" e2e/workflows.e2e.ts > e2e/_$1.e2e.ts
env ${KG-MAPMAKER_E2E_KEEP_GOING=1} MAPMAKER_E2E_FROM=none MAPMAKER_E2E_ALSO="$3" timeout 560 node --disable-warning=ExperimentalWarning e2e/_$1.e2e.ts > $4/e2e-$1.log 2>&1
grep -vE "ok \(" $4/e2e-$1.log | cut -c1-420 | head -60; grep -c "ok (" $4/e2e-$1.log
