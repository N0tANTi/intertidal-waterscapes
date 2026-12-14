# 贝光 · 碧潭 · 潮生 — Intertidal Waterscapes

基于 **Three.js / WebGL 2 / GLSL** 构建的程序化浅水生态交互三部曲，从同一套水面折射、水底焦散、动态阴影与粒子涟漪引擎衍生出三个独立水景世界：

| 作品 | 主题与生态 | 音轨 | 在线体验 |
| :--- | :--- | :--- | :--- |
| **《贝光 · 珍珠湾》** | 30 秒一镜到底 · 扇贝开壳露珠、珠母虹彩着色器、蝴蝶鱼与暮色变光 | 原创 D 大调毛毡钢琴 + 竖琴 + 钢片琴 | [在线试玩 ↗](https://n0tanti.github.io/intertidal-waterscapes/beiguang/) |
| **《碧潭 · 溪石》** | 30 秒一镜到底 · 红白溪虾、锦鲤、苔石水草与落叶涟漪 | 原创五声古筝 + 洞箫 + 溪流声景 | [在线试玩 ↗](https://n0tanti.github.io/intertidal-waterscapes/bitan/) |
| **《潮生 · 寄居蟹》** | 21 秒互动潮池 · 虹彩螺壳寄居蟹、海星、海葵与斜向沙沟鱼群 | 静音互动版 | [在线试玩 ↗](https://n0tanti.github.io/intertidal-waterscapes/chaosheng/) |

> 总入口展廊：[https://n0tanti.github.io/intertidal-waterscapes/](https://n0tanti.github.io/intertidal-waterscapes/) · 更多作品见 [note.archein.site](https://note.archein.site/)

<p align="center">
  <img src="./assets/beiguang-cover.jpg" width="49%" alt="贝光 · 珍珠湾" />
  <img src="./assets/bitan-cover.jpg" width="49%" alt="碧潭 · 溪石" />
</p>

## 交互操作

- **点击水面**：激起水花与焦散涟漪；点击附近水面可让《贝光》扇贝合壳、《碧潭》溪虾退回岩檐或《潮生》寄居蟹缩回螺壳，约 1.5 秒后自然探出。
- **镜头漫游**：左键拖动环视、右键 / Shift 拖动平移、滚轮缩放、`Esc` 回到自动一镜到底运镜。
- **播放控制**：移动鼠标唤出底部时间轴，`Space` 暂停/继续，`←` / `→` 逐帧查看，`R` 重播，`M` 开关声音。

## 核心技术

- **GLSL 水体光学**：水面反射与折射、波纹同步水底焦散、动态阴影、珠母贝虹彩薄膜干涉与柔和景深。
- **程序化生态与运动**：三次 Hermite 曲线串联镜头关键帧；珊瑚、鹅卵石、水草、蝴蝶鱼、锦鲤、扇贝珍珠与溪虾步足全部由代码生成。
- **纯代码原创合成配乐**：`src/beiguang30_bgm.py`（毛毡钢琴/竖琴/钢片琴/大提琴混响）与 `src/bitan30_bgm.py`（五声古筝/竹箫/玉磬/程序化溪水声景）。

详细分镜与本地重建命令见 [docs/runbook.md](docs/runbook.md)。
