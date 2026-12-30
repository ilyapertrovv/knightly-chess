#!/bin/bash
set -e
PORT=${1:-4368}
export PORT LOCAL_TEST=1 PUBLIC_ORIGIN=http://localhost:$PORT DATA_DIR=/dev/shm/knightly-check-$PORT
echo $$ >/tmp/kserver-$PORT.pid
exec node ship/server.mjs
