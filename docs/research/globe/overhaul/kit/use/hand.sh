#!/bin/sh
# (Step 10) What the browser of hand.mjs does next:  sh hand.sh <hand port> 'js'   (with hand-parts.js before it: sh hand.sh 5305 "$(cat hand-parts.js) await fly('Tirra'); await shot('tirra');")
curl -s --max-time ${MAX:-280} --data-binary "$2" http://127.0.0.1:$1/
