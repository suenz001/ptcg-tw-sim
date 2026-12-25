#!/bin/sh
# ptcg-readonly-api：muse 帳號（小秘書，自動發文）專用的唯讀入口（站長 2026-12-13／12-14 同意）。
# 由 /home/muse/.ssh/authorized_keys 的 restrict,command= 強制執行；不論對方送什麼指令都只會跑這支。
# 對方送來的指令在 SSH_ORIGINAL_COMMAND，只接受下列 GET，其他一律拒絕：
#   公開：/api/tournament/champions、/api/tournament/champion-bracket?eventId=、/api/tournament/leaderboard[?limit=&seasonId=]
#   統計（v6.725，唯讀權杖）：/api/admin/deck-archetype-stats、/api/admin/deck-archetype-matchups、/api/admin/deck-archetype-detail?ruleId=
#     參數只准 source=casual|tourn|all、since=毫秒時間、excludeAI=true|false（detail 必須帶 ruleId）
#   對戰紀錄（站長 2026-12-17／12-18 同意，交給 /usr/local/bin/ptcg-ro-battle.mjs）：
#     /api/ro/battle-matches：錦標賽分頁，days／limit／since／until／offset／cursor／archetype／onlyWins（僅正式歸檔）
#     /api/ro/battle-replay?matchId=ID：一場對局的半回合回放（終局盤面＋完整 log）
#     /api/ro/battle-steps?matchId=ID：一場對局的逐動作盤面
#     積分賽（站長 2026-12-25 同意）：/api/ro/ranked-matches（days／limit／since／until／cursor／archetype／onlyWins／minRating）、/api/ro/ranked-replay?matchId=ID
#     限制：台北 18:30～24:00 拒絕；已歸檔賽事不限日期；同時只跑一個、兩次至少隔 1.5 秒；輸出刪掉 email／ip／uid／裝置類欄位
p="$SSH_ORIGINAL_COMMAND"
deny() { echo '{"error":"not allowed","allowed":["/api/tournament/champions","/api/tournament/champion-bracket?eventId=ID","/api/tournament/leaderboard[?limit=N][&seasonId=ID]","/api/admin/deck-archetype-stats[?source=casual|tourn|all][&since=MS][&excludeAI=true|false]","/api/admin/deck-archetype-matchups[?同上]","/api/admin/deck-archetype-detail?ruleId=ID[&source=casual|tourn][&since=MS][&excludeAI=true|false]","/api/ro/battle-matches[?days=N|all][&limit=1-200][&since=MS][&until=MS][&offset=N][&cursor=CURSOR][&archetype=ID][&onlyWins=1]","/api/ro/battle-replay?matchId=ID","/api/ro/battle-steps?matchId=ID","/api/ro/ranked-matches[?days=N|all][&limit=1-200][&since=MS][&until=MS][&cursor=CURSOR][&archetype=ID][&onlyWins=1][&minRating=N]","/api/ro/ranked-replay?matchId=ID"]}'; exit 2; }
[ "${#p}" -le 512 ] || deny
case "$p" in
  ""|*[!A-Za-z0-9_/?=\&.-]*) deny ;;
esac
if printf '%s' "$p" | grep -Eq '^/api/tournament/champions$|^/api/tournament/champion-bracket\?eventId=[A-Za-z0-9_-]{1,80}$|^/api/tournament/leaderboard(\?(limit=[0-9]{1,4}(&seasonId=[A-Za-z0-9_-]{1,80})?|seasonId=[A-Za-z0-9_-]{1,80}(&limit=[0-9]{1,4})?))?$'; then
  exec /usr/bin/curl -sS --max-time 20 -H 'Accept: application/json' "http://127.0.0.1:80$p"
fi
# 對戰紀錄（v2026-12-17）：同時只跑一個（flock），細節限制在 ptcg-ro-battle.mjs
case "$p" in
  /api/ro/battle-matches|/api/ro/battle-matches\?*)
    exec /usr/bin/flock -w 90 /tmp/ptcg-ro-muse.lock /usr/bin/node /usr/local/bin/ptcg-ro-battle.mjs matches "$p"
    ;;
esac
if printf '%s' "$p" | grep -Eq '^/api/ro/battle-(replay|steps)\?matchId=[A-Za-z0-9_-]{1,120}$'; then
  mid="${p#*matchId=}"
  case "$p" in /api/ro/battle-replay*) mode=replay ;; *) mode=steps ;; esac
  exec /usr/bin/flock -w 90 /tmp/ptcg-ro-muse.lock /usr/bin/node /usr/local/bin/ptcg-ro-battle.mjs "$mode" "$mid"
fi
# 積分賽整場紀錄（v2026-12-25，server v2.31）：同一把鎖、同一套限制
case "$p" in
  /api/ro/ranked-matches|/api/ro/ranked-matches\?*)
    exec /usr/bin/flock -w 90 /tmp/ptcg-ro-muse.lock /usr/bin/node /usr/local/bin/ptcg-ro-battle.mjs ranked "$p"
    ;;
esac
if printf '%s' "$p" | grep -Eq '^/api/ro/ranked-replay\?matchId=[A-Z]_[0-9]{13}_[A-Za-z0-9_-]{1,60}$'; then
  exec /usr/bin/flock -w 90 /tmp/ptcg-ro-muse.lock /usr/bin/node /usr/local/bin/ptcg-ro-battle.mjs ranked-replay "${p#*matchId=}"
fi
# 統計：每個參數各自白名單（順序不拘、不可重複）
path="${p%%\?*}"; q=""; case "$p" in *\?*) q="${p#*\?}" ;; esac
case "$path" in
  /api/admin/deck-archetype-stats|/api/admin/deck-archetype-matchups|/api/admin/deck-archetype-detail) ;;
  *) deny ;;
esac
seen=""; hasRule=0
if [ -n "$q" ]; then
  oldIFS="$IFS"; IFS='&'
  for kv in $q; do
    k="${kv%%=*}"
    case " $seen " in *" $k "*) IFS="$oldIFS"; deny ;; esac
    seen="$seen $k"
    printf '%s' "$kv" | grep -Eq '^(source=(casual|tourn|all)|since=[0-9]{1,13}|excludeAI=(true|false)|ruleId=[A-Za-z0-9_-]{1,64})$' || { IFS="$oldIFS"; deny; }
    [ "$k" = "ruleId" ] && hasRule=1
  done
  IFS="$oldIFS"
fi
if [ "$path" = "/api/admin/deck-archetype-detail" ]; then [ "$hasRule" = 1 ] || deny; else [ "$hasRule" = 0 ] || deny; fi
tok=$(cat /opt/ptcg/api/.readonly-stats-token 2>/dev/null) || deny
[ -n "$tok" ] || deny
# 直連本機 node（不經 nginx，才不會帶代理標頭；伺服器只在直連時認權杖）
# 權杖用標準輸入傳給 curl（-H @-），不出現在命令列（ps 看不到）
printf 'x-ptcg-readonly-stats: %s\n' "$tok" | exec /usr/bin/curl -sS --max-time 60 -H 'Accept: application/json' -H @- "http://127.0.0.1:3000$p"
