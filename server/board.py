#!/usr/bin/env python3
"""读博肉鸽 排行榜服务

只用 Python 标准库：http.server + sqlite3。只监听 127.0.0.1，由 Caddy 在前面做 HTTPS 和转发。

接口
  POST /api/register  {name}                     -> {uid, name, token}
  POST /api/rename    {token, name}              -> {name}
  POST /api/setpass   {token, pass}              -> {ok}      设置或修改口令
  POST /api/progress  {token, data?}             -> {data}   合并并返回跨设备进度（称号、图鉴、局数、最佳）
  POST /api/login     {name, pass}               -> {uid, name, token, has_pass}  换浏览器时用名字加口令登录
  POST /api/score     {token, mode, day, h, cites, year, kind, title, cls, adv, aid, ver}
                                                 -> {ok, rank_daily?, rank_cites}
  GET  /api/board?type=daily&day=YYYY-MM-DD      -> 当天今日种子榜（每人取最好一局）
  GET  /api/board?type=cites                     -> 全站单局最高总引用榜（每人取最好一局）
  GET  /api/health
"""
import hashlib, json, os, re, secrets, sqlite3, threading, time, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

DB = os.environ.get("BOARD_DB", "/var/lib/phdboard/board.db")
HOST = os.environ.get("BOARD_HOST", "127.0.0.1")
PORT = int(os.environ.get("BOARD_PORT", "6005"))
MAX_BODY = 32768
TOP = 50
NAME_RE = re.compile(r"^[\w一-鿿·\-. ]{1,12}$")
KINDS = {"grad", "fail", "fired", "bald", "expelled", "offer"}

# ---------- 限速：每个 IP 每种操作一个滑动窗口 ----------
LIMITS = {"progress": (240, 3600), "login": (10, 3600), "setpass": (10, 3600), "register": (5, 3600), "rename": (10, 3600), "score": (40, 3600), "board": (120, 60)}
_hits, _lock = {}, threading.Lock()


def limited(ip, kind):
    n, win = LIMITS[kind]
    now = time.time()
    with _lock:
        q = [t for t in _hits.get((ip, kind), []) if now - t < win]
        if len(q) >= n:
            _hits[(ip, kind)] = q
            return True
        q.append(now)
        _hits[(ip, kind)] = q
        if len(_hits) > 20000:  # 防止内存被刷爆
            _hits.clear()
    return False


# ---------- 数据库 ----------
_db_lock = threading.Lock()


def db():
    con = sqlite3.connect(DB, timeout=5)
    con.row_factory = sqlite3.Row
    return con


def init_db():
    os.makedirs(os.path.dirname(DB), exist_ok=True)
    with db() as con:
        con.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS users(
          uid TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE,
          token_hash TEXT NOT NULL, created INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS scores(
          id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, mode TEXT NOT NULL, day TEXT NOT NULL,
          h INTEGER NOT NULL, cites INTEGER NOT NULL, year INTEGER NOT NULL, kind TEXT NOT NULL,
          title TEXT, cls TEXT, adv TEXT, aid INTEGER NOT NULL, ver TEXT, created INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS i_daily ON scores(mode, day);
        CREATE INDEX IF NOT EXISTS i_uid ON scores(uid);
        CREATE TABLE IF NOT EXISTS tokens(token_hash TEXT PRIMARY KEY, uid TEXT NOT NULL, created INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS progress(uid TEXT PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS fails(name TEXT NOT NULL COLLATE NOCASE, t INTEGER NOT NULL);
        """)
        cols = [r[1] for r in con.execute("PRAGMA table_info(users)")]
        if "pw_hash" not in cols:
            con.execute("ALTER TABLE users ADD COLUMN pw_hash TEXT")
            con.execute("ALTER TABLE users ADD COLUMN pw_salt TEXT")
        # 老用户的凭证搬进 tokens 表，一个人可以在多个浏览器各有一个凭证
        con.execute("INSERT OR IGNORE INTO tokens(token_hash,uid,created) SELECT token_hash,uid,created FROM users")


def th(token):
    return hashlib.sha256(token.encode()).hexdigest()


def user_by_token(con, token):
    if not isinstance(token, str) or not 20 <= len(token) <= 100:
        return None
    return con.execute("SELECT u.uid, u.name, u.pw_hash FROM tokens t JOIN users u ON u.uid=t.uid WHERE t.token_hash=?", (th(token),)).fetchone()


def new_token(con, uid):
    token = secrets.token_urlsafe(32)
    con.execute("INSERT INTO tokens(token_hash,uid,created) VALUES(?,?,?)", (th(token), uid, int(time.time())))
    return token


def merge_prog(*parts):
    """只做并集和取最大值，所以多个设备怎么交错同步都不会丢进度"""
    out = {"titles": {}, "seen": {"c": {}, "r": {}, "e": {}, "t": {}}, "games": 0, "moon": 0, "best": None}
    key = lambda k: isinstance(k, str) and 0 < len(k) <= 40
    for x in parts:
        if not isinstance(x, dict):
            continue
        t = x.get("titles")
        if isinstance(t, dict):
            for k in list(t)[:300]:
                if key(k):
                    out["titles"][k] = 1
        sn = x.get("seen")
        if isinstance(sn, dict):
            for cat in "cret":
                d = sn.get(cat)
                if isinstance(d, dict):
                    for k in list(d)[:800]:
                        if key(k):
                            out["seen"][cat][k] = 1
        g = intin(x.get("games"), 0, 1000000)
        if g is not None:
            out["games"] = max(out["games"], g)
        if x.get("moon"):
            out["moon"] = 1
        b = x.get("best")
        if isinstance(b, dict):
            h, c = intin(b.get("h"), 0, 80), intin(b.get("cites"), 0, 200000)
            if h is not None and c is not None:
                cur = out["best"]
                if not cur or (h, c) > (cur["h"], cur["cites"]):
                    out["best"] = {"h": h, "cites": c, "title": short(b.get("title"), 16), "label": short(b.get("label"), 12)}
    return out


def clean_pass(v):
    return v if isinstance(v, str) and 4 <= len(v) <= 32 else None


def hash_pass(pw, salt):
    return hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(salt), 200000).hex()


def clean_name(v):
    if not isinstance(v, str):
        return None
    v = v.strip()
    return v if NAME_RE.match(v) else None


def short(v, n):
    return v[:n] if isinstance(v, str) else ""


def intin(v, lo, hi):
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return None
    v = int(v)
    return v if lo <= v <= hi else None


def day_ok(d):
    """只接受服务器 UTC 日期前后一天，照顾各地时区"""
    if not isinstance(d, str) or not re.match(r"^\d{4}-\d{2}-\d{2}$", d):
        return False
    try:
        x = datetime.date.fromisoformat(d)
    except ValueError:
        return False
    return abs((x - datetime.datetime.now(datetime.timezone.utc).date()).days) <= 1


BEST_DAILY = """
SELECT u.name, s.uid, s.h, s.cites, s.year, s.kind, s.title, s.cls, s.aid FROM scores s JOIN users u ON u.uid=s.uid
WHERE s.mode='daily' AND s.day=? AND s.id = (
  SELECT s2.id FROM scores s2 WHERE s2.uid=s.uid AND s2.mode='daily' AND s2.day=?
  ORDER BY s2.h DESC, s2.cites DESC, s2.id ASC LIMIT 1)
ORDER BY s.h DESC, s.cites DESC, s.id ASC"""

BEST_CITES = """
SELECT u.name, s.uid, s.h, s.cites, s.year, s.kind, s.title, s.cls, s.aid, s.mode, s.day FROM scores s JOIN users u ON u.uid=s.uid
WHERE s.id = (SELECT s2.id FROM scores s2 WHERE s2.uid=s.uid ORDER BY s2.cites DESC, s2.h DESC, s2.id ASC LIMIT 1)
ORDER BY s.cites DESC, s.h DESC, s.id ASC"""


def rows(cur):
    out = []
    for i, r in enumerate(cur.fetchall()):
        d = dict(r)
        d["rank"] = i + 1
        out.append(d)
    return out


class H(BaseHTTPRequestHandler):
    server_version = "board"
    sys_version = ""

    def log_message(self, fmt, *a):  # 只记方法、路径和状态，不记请求体
        pass

    def ip(self):
        # Caddy 在本机转发，取它写的 X-Forwarded-For 的第一个
        xf = self.headers.get("X-Forwarded-For", "")
        return xf.split(",")[0].strip() or self.client_address[0]

    def send(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Max-Age", "86400")
        self.end_headers()

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > MAX_BODY:
            return None
        try:
            v = json.loads(self.rfile.read(n).decode("utf-8"))
            return v if isinstance(v, dict) else None
        except Exception:
            return None

    def do_GET(self):
        u = urlparse(self.path)
        if u.path == "/api/health":
            return self.send(200, {"ok": True})
        if u.path != "/api/board":
            return self.send(404, {"error": "not found"})
        if limited(self.ip(), "board"):
            return self.send(429, {"error": "太频繁了，过一会儿再试"})
        q = parse_qs(u.query)
        t = (q.get("type") or [""])[0]
        with db() as con:
            if t == "daily":
                d = (q.get("day") or [""])[0]
                if not re.match(r"^\d{4}-\d{2}-\d{2}$", d):
                    return self.send(400, {"error": "日期不对"})
                r = rows(con.execute(BEST_DAILY, (d, d)))
                return self.send(200, {"type": "daily", "day": d, "total": len(r), "rows": r[:TOP], "all": [x["uid"] for x in r]})
            if t == "cites":
                r = rows(con.execute(BEST_CITES))
                return self.send(200, {"type": "cites", "total": len(r), "rows": r[:TOP], "all": [x["uid"] for x in r]})
        return self.send(400, {"error": "type 只能是 daily 或 cites"})

    def do_POST(self):
        path = urlparse(self.path).path
        ip = self.ip()
        b = self.body()
        if b is None:
            return self.send(400, {"error": "请求格式不对"})
        if path == "/api/register":
            if limited(ip, "register"):
                return self.send(429, {"error": "注册太频繁了，过一会儿再试"})
            name = clean_name(b.get("name"))
            if not name:
                return self.send(400, {"error": "名字 1 到 12 个字，只能用中文、字母、数字、下划线、点、横线和空格"})
            pw = b.get("pass") or None
            if pw is not None and not clean_pass(pw):
                return self.send(400, {"error": "口令 4 到 32 个字符"})
            uid = secrets.token_hex(8)
            salt = secrets.token_hex(16) if pw else None
            with _db_lock, db() as con:
                try:
                    con.execute("INSERT INTO users(uid,name,token_hash,created,pw_hash,pw_salt) VALUES(?,?,?,?,?,?)",
                                (uid, name, "-", int(time.time()), hash_pass(pw, salt) if pw else None, salt))
                except sqlite3.IntegrityError:
                    return self.send(409, {"error": "这个名字已经有人用了。如果是你自己在别的设备起的，点“我在别的设备起过名字”"})
                token = new_token(con, uid)
            return self.send(200, {"uid": uid, "name": name, "token": token, "has_pass": bool(pw)})
        if path == "/api/setpass":
            if limited(ip, "setpass"):
                return self.send(429, {"error": "太频繁了，过一会儿再试"})
            pw = clean_pass(b.get("pass"))
            if not pw:
                return self.send(400, {"error": "口令 4 到 32 个字符"})
            with _db_lock, db() as con:
                me = user_by_token(con, b.get("token"))
                if not me:
                    return self.send(401, {"error": "身份失效了，请重新起名"})
                salt = secrets.token_hex(16)
                con.execute("UPDATE users SET pw_hash=?, pw_salt=? WHERE uid=?", (hash_pass(pw, salt), salt, me["uid"]))
            return self.send(200, {"ok": True})
        if path == "/api/progress":
            if limited(ip, "progress"):
                return self.send(429, {"error": "太频繁了，过一会儿再试"})
            with _db_lock, db() as con:
                me = user_by_token(con, b.get("token"))
                if not me:
                    return self.send(401, {"error": "身份失效了，请重新起名"})
                row = con.execute("SELECT data FROM progress WHERE uid=?", (me["uid"],)).fetchone()
                old = json.loads(row["data"]) if row else {}
                merged = merge_prog(old, b.get("data"))
                con.execute("INSERT INTO progress(uid,data,updated) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET data=excluded.data, updated=excluded.updated",
                            (me["uid"], json.dumps(merged, ensure_ascii=False), int(time.time())))
            return self.send(200, {"data": merged})
        if path == "/api/login":
            if limited(ip, "login"):
                return self.send(429, {"error": "登录太频繁了，一小时后再试"})
            name, pw = clean_name(b.get("name")), clean_pass(b.get("pass"))
            if not name or not pw:
                return self.send(400, {"error": "名字或口令不对"})
            now = int(time.time())
            with _db_lock, db() as con:
                con.execute("DELETE FROM fails WHERE t<?", (now - 3600,))
                if con.execute("SELECT COUNT(*) FROM fails WHERE name=?", (name,)).fetchone()[0] >= 10:
                    return self.send(429, {"error": "这个名字的口令错太多次了，一小时后再试"})
                u = con.execute("SELECT uid, name, pw_hash, pw_salt FROM users WHERE name=?", (name,)).fetchone()
                if not u or not u["pw_hash"] or not secrets.compare_digest(hash_pass(pw, u["pw_salt"]), u["pw_hash"]):
                    con.execute("INSERT INTO fails(name,t) VALUES(?,?)", (name, now))
                    return self.send(403, {"error": "名字或口令不对。如果当初没设口令，需要在原来的浏览器里先设一个"})
                token = new_token(con, u["uid"])
            return self.send(200, {"uid": u["uid"], "name": u["name"], "token": token, "has_pass": True})
        if path == "/api/rename":
            if limited(ip, "rename"):
                return self.send(429, {"error": "改名太频繁了，过一会儿再试"})
            name = clean_name(b.get("name"))
            if not name:
                return self.send(400, {"error": "名字 1 到 12 个字，只能用中文、字母、数字、下划线、点、横线和空格"})
            with _db_lock, db() as con:
                me = user_by_token(con, b.get("token"))
                if not me:
                    return self.send(401, {"error": "身份失效了，请重新起名"})
                try:
                    con.execute("UPDATE users SET name=? WHERE uid=?", (name, me["uid"]))
                except sqlite3.IntegrityError:
                    return self.send(409, {"error": "这个名字已经有人用了"})
            return self.send(200, {"name": name, "has_pass": bool(me["pw_hash"])})
        if path == "/api/score":
            if limited(ip, "score"):
                return self.send(429, {"error": "上传太频繁了，过一会儿再试"})
            mode = b.get("mode") if b.get("mode") in ("daily", "rand") else None
            h, cites, year = intin(b.get("h"), 0, 80), intin(b.get("cites"), 0, 200000), intin(b.get("year"), 1, 8)
            kind = b.get("kind") if b.get("kind") in KINDS else None
            day = b.get("day")
            if None in (mode, h, cites, year, kind) or not day_ok(day):
                return self.send(400, {"error": "成绩数据不对"})
            if h * h > cites + 1:  # h-index 为 h 至少要 h*h 次引用
                return self.send(400, {"error": "成绩数据不对"})
            with _db_lock, db() as con:
                me = user_by_token(con, b.get("token"))
                if not me:
                    return self.send(401, {"error": "身份失效了，请重新起名"})
                con.execute("INSERT INTO scores(uid,mode,day,h,cites,year,kind,title,cls,adv,aid,ver,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
                            (me["uid"], mode, day, h, cites, year, kind, short(b.get("title"), 16), short(b.get("cls"), 8),
                             short(b.get("adv"), 8), 1 if b.get("aid") else 0, short(b.get("ver"), 10), int(time.time())))
                out = {"ok": True}
                ids = [r["uid"] for r in con.execute(BEST_CITES)]
                out["rank_cites"] = ids.index(me["uid"]) + 1
                out["total_cites"] = len(ids)
                if mode == "daily":
                    ids = [r["uid"] for r in con.execute(BEST_DAILY, (day, day))]
                    out["rank_daily"] = ids.index(me["uid"]) + 1
                    out["total_daily"] = len(ids)
            return self.send(200, out)
        return self.send(404, {"error": "not found"})


if __name__ == "__main__":
    init_db()
    srv = ThreadingHTTPServer((HOST, PORT), H)
    srv.daemon_threads = True
    print(f"board on {HOST}:{PORT}, db {DB}", flush=True)
    srv.serve_forever()
