# OPlayer

[打开在线歌单](https://newtnorlly.github.io/OPlayer2026/)

七个文件夹对应七组歌曲，打开网页就能看到全部曲目。单击歌曲播放或暂停，换歌时会停止上一首。每组右上角的播放键和随机键可以连续播放该组歌曲。右上角的随机播放使用当前搜索结果，清空搜索后恢复全部歌曲。

按 `/` 搜索歌名、歌手或分类，按 `Esc` 清空搜索。点击底部播放器里的歌名可以定位到当前歌曲。手机上的分类按钮收在右上角的更多菜单中。

## 本地预览

在仓库目录运行 `py -m http.server 8080 --bind 127.0.0.1`，用浏览器打开 [本地歌单](http://127.0.0.1:8080/)。本地预览读取七个文件夹里的音频，公网网页按需读取本仓库 main 分支的原文件。

## 更新歌单

1. 将歌曲放入对应分类，文件名建议使用 `歌手 - 歌名.扩展名`。支持 MP3、M4A、FLAC、WAV、OGG 和 WebM。
2. 使用 Python 3.10 或更新版本，首次运行 `py -m pip install av` 安装 PyAV。
3. 运行 `py tools/catalog.py`。脚本读取音频时长，验证首帧并更新 `catalog.js`，保留原始文件。
4. 将新增或修改的歌曲和清单一起提交到 main，推送到 origin。仅改界面时可以跳过清单生成。
5. 运行 `py tools/publish.py`。脚本检查远端 main 和音频清单，随后将网页文件发布到 gh-pages 分支。GitHub Pages 从该分支根目录部署。

## 来源

蓝白背景来自 Mon Mode de Vie 的钴蓝主题。`telegram/` 中保留了 Telegram Web K 的来源说明和 [GPL-3.0 许可文本](telegram/LICENSE.txt)。播放器沿用 Français 的唱片、波形和进度控件。音频文件的权利归各自权利人所有。
