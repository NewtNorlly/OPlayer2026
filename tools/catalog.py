"""Build the audio catalog and offline search keys. See README for dependencies."""

from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
import json
from pathlib import Path
import re

import av
from opencc import OpenCC
from pypinyin import lazy_pinyin

ROOT = Path(__file__).resolve().parents[1]
GROUPS = ("人物图鉴", "人间烟火", "动物图鉴", "史料文献", "插画壁纸", "漫画图文", "风光图景")
TYPES = {".mp3", ".flac", ".wav", ".m4a", ".ogg", ".webm"}
SIMPLIFIED = OpenCC("t2s")
TRADITIONAL = OpenCC("s2t")

# Search aliases are keyed by the actual filename without its extension.
# The displayed artist and title come directly from the renamed file.
ALIASES = {
    "Bandari - Snowdreams（雪之梦）": ["班得瑞"],
    "Clémentine - Les Champs-Élysées（Sweet Mix）": ["Las Champs-Elysees"],
    "Deutschland sucht den Superstar - Cry on My Shoulder": ["Alexander Klaws", "Juliette Schoppmann", "Daniel Küblböck", "DSDS"],
    "Francis Goya - El Cóndor Pasa": ["El Condor Pisa"],
    "S.E.N.S. - 川（River）": ["472.River", "神思者"],
    "StudioEIM - MapleStory（冒险岛登录主题曲）": ["封面主题曲（大巨变前的）"],
    "东篱 - 华音赋": ["临渊不羡鱼"],
    "久久右 - 水星记（女声版）": ["你和这首歌一样难忘"],
    "冯丹、马新桦 - 茉莉花（大提琴曲）": ["慕云清阳", "瑞鸣音乐"],
    "变奏的梦想 - 江上清风游": ["VDreamS", "梅柳渡江春"],
    "周璇 - 月圆花好": ["中唱群星"],
    "好妹妹乐队 - 无锡景": ["TRACK 7", "人间好时节"],
    "幽蓝键 - 渔舟唱晚（钢琴版）": ["天气预报配乐"],
    "张韶涵、周深 - 一路生花（Live）": ["天赐的声音第三季"],
    "房东的猫、孟慧圆 - 凤凰花开的路口（Live）": ["天赐的声音第三季"],
    "杨宗纬、宝石Gem、王宇宙Leto - 若月亮没来（Live）": ["若是月亮还没来", "天赐的声音第五季"],
    "汪小敏 - 笑看风云（Live）": ["金曲捞", "笑看风云（粤语版）"],
    "珍珍Cici - 青城山下白素贞（钢琴版）": ["190828_0920_01"],
    "瓦依那、任素汐 - 大梦（Live）": ["乐队的夏天第三季"],
    "矶村由纪子 - 風の住む街（风居住的街道）": ["Isomura Yukiko", "磯村由紀子"],
    "群星 - If I Could": ["祝福英文版"],
    "群星 - 铁血丹心（管弦乐版）": ["休息宜听交响乐", "射雕英雄传"],
    "群星 - 黄冈中学校歌": ["黄峰音乐工作室作品"],
    "胡伟立 - 武状元苏乞儿（配乐）": ["kuwo", "King of Beggars", "Wai Lap Wu"],
    "芊芊龙 - Da Da Da（完整版）": ["да да да"],
    "英语对话 - 英语听力·相约去海边": ["033"],
    "郁可唯 - 再度重相逢（Live）": ["时光音乐会"],
}


@lru_cache(maxsize=None)
def variants(text):
    if not re.search(r"[\u3400-\u9fff]", text):
        return ()
    simplified = SIMPLIFIED.convert(text)
    traditional = TRADITIONAL.convert(simplified)
    syllables = lazy_pinyin(simplified, errors="ignore")
    return (simplified, traditional, "".join(syllables), "".join(s[0] for s in syllables))


def search_keys(*fields, aliases=()):
    # Generate once at build time, keeping dictionaries out of the browser.
    keys = dict.fromkeys(aliases)
    for field in (*fields, *aliases):
        if field:
            keys.update(dict.fromkeys(variants(field)))
    return [key for key in keys if key and key not in fields]


def display_info(path):
    name = path.stem
    # GitHub Raw serves these audio files with a Content-Disposition header.
    # A literal comma in the filename made Chromium reject the response.
    if "," in name:
        raise ValueError(f"请将音频文件名中的半角逗号改为全角逗号，避免浏览器拒绝播放 {path.name}")
    if re.search(r"\ufffd|[\x80-\xff]{3}", name) or Path(name).suffix.lower() in TYPES:
        raise ValueError(f"请先核实并修正音频文件名 {path.name}")

    # Keep the instrument visible alongside the performer, even on narrow cards.
    if name == "康城阿哲 - 今宵多珍重（哲哲口琴版）":
        return dict(title="今宵多珍重", artist="康城阿哲", instrument="口琴", credit="哲哲口琴版")
    if name == "陈蓉晖 - 今宵多珍重（小提琴版）":
        return dict(title="今宵多珍重", artist="陈蓉晖", instrument="小提琴",
                    credit="领奏、独奏：陈蓉晖；合奏：陈蓉晖-谢琳等十八位小提琴家")
    artist, sep, title = name.partition(" - ")
    # Use normal English punctuation on screen, keeping the safe filename in URLs.
    title = re.sub(r"(?<=[A-Za-z])， *(?=[A-Za-z])", ", ", title)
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
                title, artist = track["title"], track["artist"]
                keys = search_keys(title, artist, track.get("instrument"), track.get("credit"),
                                   aliases=ALIASES.get(Path(track["file"]).stem, ()))
                if keys:
                    track["keys"] = keys
                tracks.append(track)
                codecs[codec] += 1
            print(name, len(tracks), flush=True)
            library.append(dict(name=name, keys=search_keys(name), tracks=tracks))
    payload = json.dumps(library, ensure_ascii=False, separators=(",\n", ":"))
    (ROOT / "catalog.js").write_text("window.OPLAYER = " + payload + ";\n", encoding="utf-8", newline="\n")
    print(codecs, sum(codecs.values()))


if __name__ == "__main__":
    main()
