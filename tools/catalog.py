"""Index the seven audio directories. Run with Python 3.10+ and PyAV."""

from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re

import av

ROOT = Path(__file__).resolve().parents[1]
GROUPS = ("人物图鉴", "人间烟火", "动物图鉴", "史料文献", "插画壁纸", "漫画图文", "风光图景")
TYPES = {".mp3", ".flac", ".wav", ".m4a", ".ogg", ".webm"}


def display_info(path):
    name = path.stem.removesuffix(".mp3")
    # These two files have malformed Unicode in their names. The original
    # bytes of the second title are still present in the ID3 TIT2 frame.
    if name.startswith("Isomura Yukiko í¶´å"):
        name = "Isomura Yukiko 矶村由纪子 - 風の住む街（风居住的街道）"
    elif name == "VDreamS - ÷���ɽ���":
        name = "VDreamS - 梅柳渡江春"
    elif name == "刘珂矣 - 半壶纱 (2)":
        name = "刘珂矣 - 半壶纱"
    elif name == "陈慧娴 - 千千阕歌":
        name = "陈慧娴 - 千千阙歌"
    elif name == "杜都督 - 回浦中学校歌伴奏 (伴奏)":
        name = "杜都督 - 回浦中学校歌（伴奏）"
    elif name == "群星 - 纪录大时代 书生意气——胡适(五)":
        name = "群星 - 纪录大时代·书生意气——胡适（五）"
    # Keep the instrument visible alongside the performer, even on narrow cards.
    elif name == "康城阿哲 - 今宵多珍重（哲哲口琴版）":
        return dict(title="今宵多珍重", artist="康城阿哲", instrument="口琴", credit="哲哲口琴版")
    elif name.startswith("陈蓉晖 - 4-今宵多珍重-领奏"):
        return dict(title="今宵多珍重", artist="陈蓉晖", instrument="小提琴",
                    credit=name.split("今宵多珍重-", 1)[1])
    # Only strip known track numbers. Titles such as "7 Years" keep their digits.
    elif name == "时光音乐会 - 5-再度重相逢-郁可唯（Live）":
        name = "时光音乐会 - 再度重相逢-郁可唯（Live）"
    elif name == "纯音乐 - 472.River":
        name = "纯音乐 - River"
    elif re.search(r"[\x80-\xff]{3}", name):
        name = re.sub(r"[\x80-\xff]+", lambda m: m[0].encode("latin1").decode("gbk"), name)
    artist, sep, title = name.partition(" - ")
    return dict(title=title.strip(), artist=artist.strip()) if sep else dict(title=name, artist="")


def inspect(path):
    with av.open(str(path)) as media:
        stream = media.streams.audio[0]
        length = float(stream.duration * stream.time_base) if stream.duration else media.duration / av.time_base
        codec = stream.codec_context.name
        if length <= 0 or not next(media.decode(audio=0), None):
            raise ValueError(f"无法读取音频 {path}")
    return dict(file=path.name, **display_info(path), seconds=round(length, 3)), codec


def main():
    library, codecs = [], Counter()
    with ThreadPoolExecutor(max_workers=5) as pool:
        for name in GROUPS:
            paths = sorted(p for p in (ROOT / name).iterdir() if p.suffix.lower() in TYPES and p.is_file())
            if not paths:
                raise ValueError(f"空目录 {name}")
            tracks = []
            for track, codec in pool.map(inspect, paths):
                tracks.append(track)
                codecs[codec] += 1
            print(name, len(tracks), flush=True)
            library.append(dict(name=name, tracks=tracks))
    payload = json.dumps(library, ensure_ascii=False, separators=(",\n", ":"))
    (ROOT / "catalog.js").write_text("window.OPLAYER = " + payload + ";\n", encoding="utf-8", newline="\n")
    print(codecs, sum(codecs.values()))


if __name__ == "__main__":
    main()
