#!/usr/bin/env bash
# Detached `pnpm dev` with a greppable log. See .opencode/plans/dev-log-runner.md.
set -eu

SESSION=dev
LOG=/tmp/mr-dan-dev.log
PORT=3000

session_pid() { screen -ls 2>/dev/null | grep -E "[0-9]+\.$SESSION[[:space:]]" | grep -v 'Dead' | head -n1 | cut -d. -f1 | tr -d '[:space:]'; }
port_pid() { ss -ltnpH "sport = :$PORT" 2>/dev/null | grep -o 'pid=[0-9]*' | head -n1 | cut -d= -f2; }
log_port() { grep -a 'Local:' "$LOG" 2>/dev/null | tail -n1 | grep -oE ':[0-9]{2,5}' | tail -n1 | tr -d ':'; }

start() {
  local pid held i
  pid=$(session_pid)
  [ -z "$pid" ] || { echo "already running: session $SESSION (pid $pid)"; exit 2; }
  held=$(port_pid)
  [ -z "$held" ] || { echo "port $PORT held by pid $held — run: bash .opencode/scripts/mro-dev.sh stop" >&2; exit 1; }
  : > "$LOG"
  screen -S "$SESSION" -dm bash -lc "pnpm dev > '$LOG' 2>&1"
  i=0
  while [ "$i" -lt 20 ] && [ -z "$(log_port)" ]; do sleep 0.25; i=$((i + 1)); done
  echo "started session $SESSION"; echo "log: $LOG"
  tail -n 5 "$LOG" 2>/dev/null || true
}

stop() {
  local pid held i
  pid=$(session_pid)
  if [ -n "$pid" ]; then
    screen -S "$SESSION" -X quit || true
    for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
      [ -n "$(session_pid)" ] || break
      sleep 0.5
    done
    echo "stopped session $SESSION"
  fi
  screen -ls 2>/dev/null | grep -qE "[0-9]+\.$SESSION[[:space:]].*Dead" && screen -wipe >/dev/null 2>&1 || true
  held=$(port_pid)
  if [ -n "$held" ]; then
    echo "port $PORT still held by pid $held — left untouched" >&2
    exit 1
  fi
  [ -n "$pid" ] || { echo "not running"; exit 2; }
}

restart() { ( stop ) || true; start; }

external() {
  local age held
  age=$(( $(date +%s) - $(stat -c %Y "$LOG" 2>/dev/null || date +%s) )); held=$(port_pid)
  if [ -n "$held" ]; then echo "log age: ${age}s · external: port $PORT held by pid $held"; else echo "log age: ${age}s · external: port $PORT free"; fi
}

status() {
  local pid port bytes
  pid=$(session_pid)
  if [ -n "$pid" ]; then echo "screen: alive"; echo "session pid: $pid"; else echo "screen: absent"; external; fi
  if [ -f "$LOG" ]; then
    port=$(log_port); bytes=$(wc -c < "$LOG" | tr -d ' ')
    echo "app port: ${port:-unknown}"; echo "log: $LOG ($bytes bytes)"
    echo "last 3 lines:"; tail -n 3 "$LOG" || true
  else
    echo "log: $LOG (missing)"
  fi
  [ -n "$pid" ] || exit 2
}

show_log() {
  local n=${1:-60}
  case "$n" in '' | *[!0-9]*) n=60 ;; esac
  [ -f "$LOG" ] || { echo "log file not found: $LOG"; return 0; }
  tail -n "$n" "$LOG" || true
}

show_errors() {
  [ -f "$LOG" ] || { echo "log file not found: $LOG"; return 0; }
  grep -naE 'Error|error|⨯|Unhandled|Warning' "$LOG" | tail -n 40 || true
}

case "${1:-status}" in
  start) start ;;
  stop) stop ;;
  restart) restart ;;
  status) status ;;
  log) show_log "${2:-60}" ;;
  errors) show_errors ;;
  *) echo "usage: bash .opencode/scripts/mro-dev.sh [start|stop|restart|status|log [n]|errors]" >&2; exit 1 ;;
esac
