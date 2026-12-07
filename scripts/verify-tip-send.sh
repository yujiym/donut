#!/bin/sh
# Model-checks formal/tipSend.qnt: a tipper never pays more tips than they meant to (noDoublePay), within 12 steps and
# 3 wraps. Then checks that the check can still fail: the model of the code before the 2026-12-04 fix must violate it.
set -eu
cd "$(dirname "$0")/.."
mkdir -p _apalache-out
# A private Apalache server per run: on the shared default port, parallel runs (other checkouts, agents) collide.
port=$(node -e 'const s=require("net").createServer().listen(0,()=>{console.log(s.address().port);s.close()})')
trap 'pkill -f "[a]palache.jar server --port=$port" || true' EXIT
quint() { command quint "$@" --server-endpoint="localhost:$port"; }
quint verify formal/tipSend.qnt --invariant=noDoublePay --max-steps=12
quint verify formal/tipSend.qnt --step=stepBeforeFix --invariant=noDoublePay --max-steps=12 > _apalache-out/before-fix.log 2>&1 || true
if ! grep -q '^\[violation\]' _apalache-out/before-fix.log; then
  cat _apalache-out/before-fix.log >&2
  echo "verify-tip-send: stepBeforeFix no longer finds the double payment, so the check has gone blind (a guard or bound changed)." >&2
  exit 1
fi
echo "verify-tip-send: stepBeforeFix still finds the double payment (the check can fail)."
