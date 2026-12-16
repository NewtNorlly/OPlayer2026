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

# Keep audio URLs stable. The last field holds searchable aliases, not display credits.
# The Sony recording and the damaged VDreamS tag were identified at four offsets
# each (NetEase tracks 1397076233 and 32743519).
CORRECTIONS = {
    "群星 - 190828_0920_01": ("青城山下白素贞（钢琴版）", "珍珍Cici", ["190828_0920_01"]),
    "VDreamS - ÷���ɽ���": ("江上清风游", "变奏的梦想", ["VDreamS", "梅柳渡江春"]),
    "好妹妹乐队 - TRACK 7": ("无锡景", "好妹妹乐队", ["TRACK 7", "人间好时节"]),
    "033 - 033": ("英语听力·相约去海边", "英语对话", ["033"]),
    "中唱群星 - 周璇 - 月": ("月圆花好", "周璇", ["中唱群星"]),
    "纯音乐 - 472.River": ("川（River）", "S.E.N.S.", ["472.River", "神思者"]),
    "kuwo - kuwo": ("武状元苏乞儿（配乐）", "胡伟立", ["kuwo", "King of Beggars", "Wai Lap Wu"]),
    "群星 - 封面主题曲(大巨变前的)": ("MapleStory（冒险岛登录主题曲）", "StudioEIM", ["封面主题曲（大巨变前的）"]),
    "群星 - 黄冈中学校歌": ("黄冈中学校歌", "群星", ["黄峰音乐工作室作品"]),
    "群星 - 休息宜听交响乐": ("铁血丹心（管弦乐版）", "群星", ["休息宜听交响乐", "射雕英雄传"]),
    "群星 - 《水星记》你和这首歌一样难忘": ("水星记（女声版）", "久久右", ["你和这首歌一样难忘"]),
    "群星 - 绅士": ("绅士", "薛之谦", []),
    "群星 - 芊芊龙 dadada（完整版）": ("Da Da Da（完整版）", "芊芊龙", ["да да да"]),
    "群星 - if i could": ("If I Could", "群星", ["祝福英文版"]),
    "群星 - 昨夜小楼又东风": ("昨夜小楼又东风", "费玉清", []),
    "群星 - 若是月亮还没来": ("若月亮没来（Live）", "杨宗纬、宝石Gem、王宇宙Leto", ["若是月亮还没来", "天赐的声音第五季"]),
    "酷我音乐君 - Snowdreams（雪之梦）": ("Snowdreams（雪之梦）", "Bandari", ["班得瑞"]),
    "Clementine - Las Champs-Elysees（Sweet Mix）": ("Les Champs-Élysées（Sweet Mix）", "Clémentine", ["Las Champs-Elysees"]),
    "Francis Goya - El Condor Pisa": ("El Cóndor Pasa", "Francis Goya", ["El Condor Pisa"]),
    "张韶涵、周深 - 张韶涵&周深《一路生花》LIVE MIXED new（Live）": ("一路生花（Live）", "张韶涵、周深", ["天赐的声音第三季"]),
    "房东的猫、孟慧圆 - 凤凰花开的路口_A 1-2（Live）": ("凤凰花开的路口（Live）", "房东的猫、孟慧圆", ["天赐的声音第三季"]),
    "瓦依那、任素汐 - 瓦伊那+任素汐《大梦》MMM 2（Live）": ("大梦（Live）", "瓦依那、任素汐", ["乐队的夏天第三季"]),
    "幽蓝键 - 渔舟唱晚 (天气预报配乐) (钢琴曲) (Inst_)": ("渔舟唱晚（钢琴版）", "幽蓝键", ["天气预报配乐"]),
    "时光音乐会 - 5-再度重相逢-郁可唯（Live）": ("再度重相逢（Live）", "郁可唯", ["时光音乐会"]),
    "金曲捞 - 汪小敏《笑看风云》（Live）": ("笑看风云（Live）", "汪小敏", ["金曲捞", "笑看风云（粤语版）"]),
    "临渊不羡鱼 - 东篱 - 华音赋": ("华音赋", "东篱", ["临渊不羡鱼"]),
    "慕云清阳 - 冯丹,马新桦 - 茉莉花（大提琴曲）": ("茉莉花（大提琴曲）", "冯丹、马新桦", ["慕云清阳", "瑞鸣音乐"]),
    "Alexander Klaws Juliette Schoppmann Daniel Küblbck - Cry On My Shoulder": (
        "Cry on My Shoulder", "Deutschland sucht den Superstar",
        ["Alexander Klaws", "Juliette Schoppmann", "Daniel Küblböck", "DSDS"]),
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
    name = path.stem.removesuffix(".mp3")
    if name in CORRECTIONS:
        title, artist, aliases = CORRECTIONS[name]
        return dict(title=title, artist=artist, aliases=aliases)
    if name.startswith("Isomura Yukiko í¶´å"):
        return dict(title="風の住む街（风居住的街道）", artist="矶村由纪子", aliases=["Isomura Yukiko", "磯村由紀子"])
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
                title, artist = track["title"], track["artist"]
                if re.search(r"\ufffd|[\x80-\xff]{3}", title + artist):
                    raise ValueError(f"请先核实乱码曲目 {track['file']}")
                keys = search_keys(title, artist, track.get("instrument"), track.get("credit"),
                                   aliases=track.pop("aliases", ()))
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
