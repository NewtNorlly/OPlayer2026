"""Publish only the web files from the current main commit to gh-pages."""
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
FILES = (
    "index.html", "icon.svg", "app.js", "catalog.js", "lesson-player.js",
    "style.css", "lesson-player.css", "responsive.css", "LICENSE", ".nojekyll",
    "telegram/background.css", "telegram/background.js",
    "telegram/pattern.svg", "telegram/LICENSE.txt",
)


def git(*args, data=None):
    return subprocess.run(["git", *args], cwd=ROOT, input=data, capture_output=False,
                          stdout=subprocess.PIPE, check=True).stdout


def main():
    head = git("rev-parse", "HEAD").decode().strip()
    if not git("ls-remote", "origin", "refs/heads/main").startswith(head.encode() + b"\t"):
        raise SystemExit("请先把当前提交推送至 origin/main。")
    catalog = git("show", "HEAD:catalog.js").decode().strip()
    groups = json.loads(catalog.removeprefix("window.OPLAYER = ").removesuffix(";"))
    songs = {f"{g['name']}/{t['file']}" for g in groups for t in g["tracks"]}
    paths = git("ls-tree", "-r", "-z", "--name-only", "HEAD").decode().split("\0")
    audio = {p for p in paths if p.lower().endswith((".mp3", ".m4a", ".flac", ".ogg", ".wav", ".webm"))}
    if songs != audio:
        raise SystemExit(f"清单与仓库不一致，请重新生成清单。差异 {sorted(songs ^ audio)}")
    if missing := set(FILES) - set(paths):
        raise SystemExit(f"缺少网页文件 {missing}")
    nested = [name for name in FILES if name.startswith("telegram/")]
    top = [name for name in FILES if "/" not in name]
    items = git("ls-tree", "HEAD:telegram", "--", *(p.split("/")[1] for p in nested))
    telegram = git("mktree", data=items).strip()
    tree = git("mktree", data=git("ls-tree", "HEAD", "--", *top) + b"040000 tree " + telegram + b"\ttelegram\n").strip().decode()
    if set(git("ls-tree", "-r", "--name-only", tree).decode().splitlines()) != set(FILES):
        raise SystemExit("发布内容与网页文件列表不一致。")
    parents = []
    if git("ls-remote", "origin", "refs/heads/gh-pages"):
        git("fetch", "origin", "gh-pages")
        previous = git("rev-parse", "FETCH_HEAD").strip().decode()
        if git("rev-parse", previous + "^{tree}").strip().decode() == tree:
            print("网页文件没有变动。")
            return
        parents = ["-p", previous]
    commit = git("commit-tree", tree, *parents, "-m", f"Publish OPlayer from {head[:12]}").strip().decode()
    git("push", "origin", commit + ":refs/heads/gh-pages")
    print(f"gh-pages {commit} · {len(songs)} 首")


if __name__ == "__main__":
    main()
