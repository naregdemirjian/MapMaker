for (const [k, g] of Object.entries(B.K)) if (!A[0] || k.startsWith(A[0])) { g.ready.free(); delete B.K[k]; }
return Object.keys(B.K).join() + ' ' + Math.round(B.card.held / 1e6);
