#!/usr/bin/env python3
"""Render a templateviral.web.id template through the site's own cloud render API.

Verified against https://templateviral.web.id (2026-12-19): template 111 (alight-motion),
30 fps stock, 60 fps stock, and custom photo in slot-1.

Usage:
    tv_cloud_render.py <templateId> <out.mp4> [--fps N] [--size WxH] [--bitrate B]
                        [--slot KEY=PATH ...] [--text KEY=TEXT ...] [--template-info]

KEY is the slot key from /api/t/<id>/job, e.g. data/templates/111/media/slot-1.jpg.
--template-info prints available slot keys/texts and exits without rendering.
"""
import argparse
import hashlib
import json
import subprocess
import sys
import time
import urllib.error
import urllib.request

BASE = "https://templateviral.web.id"
UA = ("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) "
      "Chrome/131.0.0.0 Safari/537.36")
PIECE = 8 << 20


def headers(ctype="application/json"):
    return {
        "user-agent": UA,
        "origin": BASE,
        "referer": BASE + "/",
        "accept": "application/json",
        "content-type": ctype,
    }


def http(method, path, body=None, raw=None, ctype="application/json", timeout=120):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    r = urllib.request.Request(BASE + path, data=data, headers=headers(ctype), method=method)
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            return resp.status, resp.read()
    except urllib.error.HTTPError as e:
        msg = e.read()[:400].decode("utf-8", "replace")
        raise SystemExit(f"HTTP {e.code} {method} {path}: {msg}") from None


def jpost(path, body):
    _, raw = http("POST", path, body)
    return json.loads(raw)


def blob_upload(blob):
    sha = hashlib.sha256(blob).hexdigest()
    miss = jpost("/api/render/blobs/check", {"hashes": [sha]}).get("missing", [])
    if sha not in miss:
        return sha
    _, part = http("GET", f"/api/render/blobs/{sha}/part")
    at = json.loads(part) if part else None
    if at is None or not at:
        http("PUT", f"/api/render/blobs/{sha}", raw=blob, ctype="application/octet-stream")
        return sha
    if at.get("done"):
        return sha
    have = at.get("have") or 0
    total = len(blob)
    while have < total:
        _, r = http("PUT", f"/api/render/blobs/{sha}?offset={have}&total={total}",
                    raw=blob[have:have + PIECE], ctype="application/octet-stream")
        ans = json.loads(r) if r else {}
        if ans.get("done"):
            break
        have = ans.get("have", have + PIECE)
    return sha


def media_info(path):
    """kind + width/height (+durationUs for video) — shape the site's file picker produces."""
    low = path.lower()
    if low.endswith((".jpg", ".jpeg", ".png", ".webp")):
        from PIL import Image
        with Image.open(path) as im:
            w, h = im.size
        return {"kind": "photo", "width": w, "height": h}, "image/jpeg"
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
         "stream=width,height:format=duration", "-of", "json", path],
        capture_output=True, text=True, check=True)
    d = json.loads(out.stdout)
    st = d["streams"][0]
    dur = float(d["format"]["duration"])
    return {"kind": "video", "width": st["width"], "height": st["height"],
            "durationUs": int(dur * 1e6)}, "video/mp4"


def auto_bitrate(w, h, fps):
    area = ((w * h) / (1080 * 1080)) ** 0.72
    fpsf = (max(24, fps) / 30) ** 0.60
    return round(max(2_000_000, min(18_000_000, 5_300_000 * area * fpsf)))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("template_id", nargs="?")
    ap.add_argument("out", nargs="?")
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--size", default="1080x1920")
    ap.add_argument("--bitrate", type=int)
    ap.add_argument("--slot", action="append", default=[], metavar="KEY=PATH")
    ap.add_argument("--text", action="append", default=[], metavar="KEY=TEXT")
    ap.add_argument("--template-info", action="store_true")
    ap.add_argument("--poll-timeout", type=int, default=420)
    a = ap.parse_args()

    if not a.template_id:
        ap.error("template_id is required")
    w, h = (int(x) for x in a.size.lower().split("x", 1))

    if a.template_info or not a.out:
        _, raw = http("GET", f"/api/t/{a.template_id}/job")
        job = json.loads(raw)
        print(json.dumps({
            "templateId": a.template_id, "engine": job.get("engine"), "meta": job.get("meta"),
            "slots": [{k: s.get(k) for k in ("key", "type", "width", "height", "start_us")}
                      for s in job.get("slots", [])],
            "texts": [{k: t.get(k) for k in ("key", "text", "default")} for t in job.get("texts", [])],
        }, indent=1))
        return 0

    slots = {}
    for spec in a.slot:
        key, _, path = spec.partition("=")
        if not path:
            ap.error(f"--slot wants KEY=PATH, got {spec!r}")
        blob = open(path, "rb").read()
        info, ctype = media_info(path)
        sha = blob_upload(blob)
        slots[key] = {"sha": sha, "kind": info["kind"], "info": info, "crop": None,
                      "trimStartSec": 0, "volume": 1, "type": ctype,
                      "name": path.rsplit("/", 1)[-1]}
        print(f"slot {key} <- {path} sha={sha[:12]} uploaded", flush=True)

    bitrate = a.bitrate or auto_bitrate(w, h, a.fps)
    body = {
        "templateId": a.template_id, "mode": "export",
        "output": {"width": w, "height": h, "fps": a.fps, "bitrate": bitrate},
        "slots": slots, "texts": {k: v for k, v in (s.split("=", 1) for s in a.text)},
    }
    t0 = time.time()
    job = jpost("/api/render/jobs", body)
    jid = job["id"]
    print(f"job={jid} state={job.get('state')} position={job.get('position')} bitrate={bitrate}", flush=True)

    last = None
    while time.time() - t0 < a.poll_timeout:
        _, raw = http("GET", f"/api/render/jobs/{jid}")
        st = json.loads(raw)
        cur = (st.get("state"), round(st.get("progress") or 0, 2), st.get("stage"), st.get("worker"))
        if cur != last:
            print(f"{int(time.time()-t0):3d}s {cur}", flush=True)
            last = cur
        if st.get("state") == "done":
            print("META", json.dumps(st.get("meta")), "size", st.get("size"), flush=True)
            break
        if st.get("state") in ("error", "failed", "canceled"):
            print("FAILED", json.dumps(st), flush=True)
            return 1
        time.sleep(2)
    else:
        print("TIMEOUT", jid, flush=True)
        return 1

    r = urllib.request.Request(BASE + f"/api/render/jobs/{jid}/result", headers=headers())
    n = 0
    with urllib.request.urlopen(r, timeout=300) as resp, open(a.out, "wb") as fh:
        while True:
            c = resp.read(1 << 20)
            if not c:
                break
            fh.write(c)
            n += len(c)
    print(f"downloaded {n} bytes -> {a.out}", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
