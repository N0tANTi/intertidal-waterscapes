# 岩岸潮池 · INTERTIDAL

[给另一个 agent 的提示词](../../scene/intertidal/prompt.txt) · [场景源码](../../scene/intertidal/) · [项目状态](../../CURRENT_STATE.md)

单文件试玩和 21 秒视频共用同一个三维场景。播放无需联网。参考画面只用于人工标定和本地对照，运行时不读取原片或抽帧。可选的参考音轨仅供本地使用。本场景不依赖 Blender。

## 重建

在仓库根目录运行。需要 Node 24、桌面 Edge、Python 3、Playwright、Pillow 和支持 libx264 的 FFmpeg。依赖复用本仓库月沼白堡锁文件中的 Three.js 0.187.0 和 esbuild 0.28.2。若尚未安装，先运行 `npm ci --prefix scene/moonmere_three` 和 `python -m pip install playwright Pillow`。无需另下 Chromium。浏览器需要 WebGL 2、浮点渲染与浮点纹理线性过滤。

原版产物位于 `output/intertidal/`。运行前备份手改过的同名文件，预留约 1 GB 本机空间。无音轨版可独立重建。

```powershell
node scene/intertidal/build.mjs
python scene/intertidal/verify.py --bench
python scene/intertidal/capture.py --film
```

### 使用本地参考片

在 PowerShell 提供自己的参考文件路径。对照脚本要求 1440×900、30 fps、630 帧，配音步骤要求原音轨为 AAC。片头到片尾对齐帧号 0 至 629。音轨按 AAC 包边界截取，尾部可能与视频差一小部分音频帧。

```powershell
$ref = (Resolve-Path (Read-Host "本地参考片路径")).Path
New-Item -Type Directory -Force output/intertidal | Out-Null
ffmpeg -i "$ref" -vn -c:a copy output/intertidal/reference.m4a
node scene/intertidal/build.mjs output/intertidal/reference.m4a
python scene/intertidal/verify.py --bench
python scene/intertidal/capture.py --film --audio output/intertidal/reference.m4a
python scene/intertidal/compare.py "$ref"
```

成片与并排对照分别通过完整解码后替换原 MP4。失败时可从之前保留的同名成片恢复，或使用已同步的源码重新构建。不要提交或公开参考片、截图、音源、内嵌音轨的 HTML 或视频。

## 潮生 · 寄居蟹

以 `--hermit` 选择中文场景，产物独立写入 `output/chaosheng/`。与原版共用相机轨迹、光照时间轴、焦散和水面渲染。低机位焦点稍微靠前，斜向沙沟的高度固定，便于步足和海星贴地。第 12.8 至 15.3 秒可看到寄居蟹从壳口探出、抬螯、迈步。在蟹附近点击水面可让它短暂回缩。自由观察模式下的鱼群避障和动物接触均为近似动画。

```powershell
node scene/intertidal/build.mjs --hermit output/intertidal/reference.m4a
python scene/intertidal/verify.py --hermit --bench
python scene/intertidal/capture.py --hermit --film --audio output/intertidal/reference.m4a 0 60 245 300 388 410 425 450 465 540 575 629
```

无声重建时去掉构建命令中的音频路径及录制命令的 `--audio` 和其路径。打开 `chaosheng.html` 或查看 `chaosheng.mp4`。检查左上角中文标题、鱼群穿过沙沟、壳口先遮住再露出眼柄，以及末段的冷暖光变化。验证脚本还会比较点击前后的蟹身可见区域，确认重置有效。

新布局、海星和扇贝见 `chaosheng.js`，螺壳、关节和动作见 `hermit.js`，表面材质见 `marine.js`。鱼群见 `silversides.js`，海藻和贻贝见 `wrack.js`。原版构建和对照命令无需修改。

## 贝光与碧潭

用 `--pearl` 生成《贝光 · 珍珠湾》，用 `--creek` 生成《碧潭 · 溪石》。输出目录分别为 `output/beiguang/`、`output/bitan/`，离线 HTML 和 MP4 的文件名与目录名相同。重建某一版会覆盖该版本的 HTML、指定静帧和成片。先保留需要的旧文件。

```powershell
foreach ($mode in '--pearl','--creek') {
    node scene/intertidal/build.mjs $mode output/intertidal/reference.m4a
    if ($LASTEXITCODE) { throw "构建失败" }
    python scene/intertidal/verify.py $mode
    if ($LASTEXITCODE) { throw "离线验证失败" }
    python scene/intertidal/capture.py $mode --film --audio output/intertidal/reference.m4a 0 60 300 390 410 450 540 575 629
    if ($LASTEXITCODE) { throw "录制失败" }
}
```

无音轨时按照《潮生》的方法省略音频参数。检查中文题字、低机位水面和第 390 到 450 帧的动作。《贝光》的扇贝应当开壳露珠，《碧潭》的溪虾应当走出岩檐。点击附近水面可让扇贝合壳或溪虾后退，约 1.5 秒后恢复。验证脚本在特写区比较点击前后的亮珠或红色虾身像素，并检查拖动时间条能否恢复画面。

四版共用镜头和光照时间轴。两版新地形和点击响应见 `waterscapes.js`，背景和动物见 `corals.js`、`pearl.js`、`autumn.js`、`shrimp.js` 和 `reef-fish.js`。珠光、避障、步足接触和浮叶漂移为近似动画。场景名及输出目录见 `variants.json`。

如需重建本地四格同步片，先生成四支 630 帧成片。以下命令适用于 PowerShell 7，使用《岩岸潮池》的音轨，上排是《岩岸潮池》和《潮生》，下排是《贝光》和《碧潭》。

```powershell
$d="output/tide-scenes"
New-Item -ItemType Directory -Force $d | Out-Null
$filters="[0:v]scale=960:600:flags=lanczos[a];[1:v]scale=960:600:flags=lanczos[b];[2:v]scale=960:600:flags=lanczos[c];[3:v]scale=960:600:flags=lanczos[d];[a][b][c][d]xstack=inputs=4:layout=0_0|960_0|0_600|960_600:shortest=1[v]"
ffmpeg -y -loglevel error -i output/intertidal/intertidal.mp4 -i output/chaosheng/chaosheng.mp4 `
  -i output/beiguang/beiguang.mp4 -i output/bitan/bitan.mp4 -filter_complex $filters -map "[v]" -map "0:a:0?" -c:a copy `
  -c:v libx264 -threads 12 -preset fast -crf 17 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart "$d/working.mp4" &&
  ffmpeg -v error -xerror -i "$d/working.mp4" -f null - &&
  Move-Item -Force -LiteralPath "$d/working.mp4" -Destination "$d/four.mp4"
```

## 贝光 · 珍珠湾 30 秒版

### 分镜大纲

一镜到底，无旁白。让观众先跟着蝴蝶鱼看海湾，再靠近沙滩上的扇贝。开壳以后，镜头追着掠过珍珠的光继续向前，最后回到水面。

| 时间 | 镜头 | 画面 |
|---|---|---|
| 0–3 秒 | 海湾显色 | 俯瞰海湾。等高线渐隐，弧形沙滩与珊瑚显出颜色。 |
| 3–12 秒 | 鱼群穿湾 | 镜头沿浅滩平移。蝴蝶鱼穿过水底光纹，水花激起涟漪。 |
| 12–15 秒 | 开壳 | 镜头转向扇贝并推近。上壳缓缓抬起，露出珍珠。 |
| 15–20 秒 | 珠光 | 镜头沿小弧线靠近。暖光掠过贝壳内壁，滑过珍珠表面。 |
| 20–27 秒 | 水面变光 | 镜头绕向侧面，拉远并压低。水面由冷蓝转为暮色。 |
| 27–30 秒 | 回到浅滩 | 镜头升回俯视。扇贝慢慢合拢，鱼群继续游过海湾。 |

### 技术栈

- JavaScript、Three.js 和 WebGL 2 绘制程序化地形、珊瑚、蝴蝶鱼、扇贝与珍珠。三次 Hermite 插值串联镜头关键帧。新镜头和日照时间见 `bay-cut.js`，鱼和水波按实际播放时间运动。
- GLSL 着色器绘制水面反射与折射、水底焦散、动态阴影、珠母虹彩和景深。第 18 秒掠过珍珠的亮纹是手动编排的光效，见 `pearl.js`。
- Node.js 和 esbuild 打包单文件 HTML。Python 和 Playwright 驱动桌面 Edge，按每秒 30 帧采集 900 帧。FFmpeg 编码 H.264 视频、制作 AAC 立体声音轨并封装 MP4。

### 独立重建

`--pearl30` 写入 `output/beiguang30/`，`--pearl` 仍生成 21 秒版。先备份需要保留的同名文件。环境声取自本地参考音轨，保留开头水花，后段重复使用一段浪声。两段在第 17.65 至 19.85 秒交叉淡化，结尾淡出。不要直接嵌入 21 秒音轨，否则有声循环会提前结束。

```powershell
$dir='output/beiguang30'
New-Item -ItemType Directory -Force $dir | Out-Null
$mix='[0:a]asplit=2[l][r];[l]atrim=end=19.85,asetpts=PTS-STARTPTS[a];[r]atrim=start=8.65:end=21,asetpts=PTS-STARTPTS[b];[a][b]acrossfade=d=2.2:c1=qsin:c2=qsin,afade=t=out:st=29.3:d=0.7[out]'
ffmpeg -v error -y -i output/intertidal/reference.m4a -filter_complex $mix -map '[out]' -c:a aac -b:a 256k "$dir/tide30.m4a"
if ($LASTEXITCODE) { throw "音频制作失败" }
node scene/intertidal/build.mjs --pearl30 output/beiguang30/tide30.m4a
python scene/intertidal/verify.py --pearl30
python scene/intertidal/capture.py --pearl30 --film --audio output/beiguang30/tide30.m4a 0 60 410 450 554 585 682 729 797 850 899
```

无声版略过音轨制作并去掉两处音频参数。检查 `beiguang30.html` 能否跳到第 899 帧、合壳后恢复和完整循环。用 ffprobe 核对 `beiguang30.mp4` 为 1440×900、900 帧，音视频均从 0 开始，时长 30 秒。四格对照仍使用 21 秒版。

## 操作与验收

- 双击 `intertidal.html`，移动鼠标显示时间条。空格暂停，左右方向键逐帧查看，R 重播，M 切换声音。默认静音。
- 拖动环视，右键或 Shift 拖动平移，滚轮缩放，Esc 返回自动镜头。点水面产生水花和涟漪，附近海葵会收拢。暂停时点水面会以当前视角恢复动画。
- `verify.py --bench` 检查离线控制与指定帧的重复性，记录一个循环的浏览器回调间隔，并按每秒 10 帧采样同步 GPU 读回耗时。后者不包含视频编码或屏幕显示时间。
- `capture.py` 不带 `--film` 时只输出静帧。使用 `python scene/intertidal/capture.py 195 220 245` 检查三次水花。
- 查看 `comparison.mp4` 和 `comparison.jpg`，左侧原片，右侧复刻。对照图另存为 `pair-帧号.jpg`。重点检查第 0、60、300、450、540、575 帧及 480 至 510 帧的快速绕拍。

## 调整画面

- `staging.js` 定义 23 个标志物、焦距和相机关键帧。按参考画面手工标注后联合拟合。每行依次为帧号、水平焦点 X 和 Z、距离、方位角、仰角。角度单位为弧度。插值、光照时间轴和渲染顺序见 `scene.js`。
- `land.js` 控制岸线、地形、物体布局和收拢时间，`life.js` 生成触手、海胆和贝壳，`shoal.js` 生成鱼群、藤壶和海藻，`impact.js` 负责落石与水花。
- `light.js` 用同一组波纹投射水底焦散，生成岩石与沙面。另有针对特写和沙坑的局部补光。阴影贴图跟随模型动画。水面折射、近似倒影、景深和字幕见 `lens.js`。
- 水面、鱼游、沙脊和光纹为程序化近似。相机标定只约束物体投影中心。任意角度下可能看到穿插或岸边遮挡，自由视角的效果需另行检查。
