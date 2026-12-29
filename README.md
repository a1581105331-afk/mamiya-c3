# Mamiya C3

[English](README.en.md) · [在线体验](https://c3.elio2026.me/?lang=zh) · [手机实拍](https://c3.elio2026.me/mobile/?lang=zh) · [下载 3D 模型](https://github.com/a1581105331-afk/mamiya-c3/releases/tag/v1.0.0)

[![Mamiya C3 双反相机与 Kodak Ektachrome E100](docs/images/C3-share.jpg)](https://c3.elio2026.me/)

在浏览器里操作一台 6 × 6 双反相机。打开腰平取景罩，转动调焦轮，给快门上弦，拍完一卷 12 张的 120 胶卷。

第一次用双反，可以从[装卷演示](https://c3.elio2026.me/?lang=zh#film-demo)开始。想直观看到曝光差异，可以在[街角场景](https://c3.elio2026.me/?lang=zh#e100)固定光圈和构图，依次用 1/500、1/250、1/125 秒拍三张，再比较车漆和窗帘上的细节。

![固定光圈、改变快门时的三张模拟 E100 正片](docs/images/E100-bracket.png)

## 三种体验

| 入口 | 可以做什么 |
| --- | --- |
| [相机展示](https://c3.elio2026.me/?lang=zh#showcase) | 拖动查看机身，打开取景罩，操作摇柄、后背和可整组更换的双镜头。 |
| [操作指南](https://c3.elio2026.me/?lang=zh#guide) | 对照原厂手册定位 31 个部件，跟着机身动作练习装卷、取景、上弦和过片。 |
| [拍摄 E100](https://c3.elio2026.me/?lang=zh#e100) | 用 80 mm 或 105 mm 镜组在不同光线下测光和拍摄，导出 JPEG、接触印样与曝光记录。 |

[手机实拍页](https://c3.elio2026.me/mobile/?lang=zh)支持手机摄像头和相册。点「去拍照」才申请摄像头权限。光圈和快门用于模拟成像，手机的实际曝光由设备控制。照片保留在当前页面，关闭前请先下载。

## 本地运行

使用 Node.js 22 和支持 WebGL 2 的浏览器。

```sh
git clone https://github.com/a1581105331-afk/mamiya-c3.git
cd mamiya-c3
npm ci
npm run dev
```

打开 [主站](http://127.0.0.1:4174/) 或 [手机实拍页](http://127.0.0.1:4174/mobile/)。改动源码后重新运行命令。自托管时发布 `dist/` 目录，手机摄像头需要 HTTPS 或本机回环地址。

## 3D 模型

[机身](src/camera/model.mjs)、[机械状态](src/camera/mechanics.mjs)、[镜片光路](src/optics/glass-path.mjs)与[卷片机构](src/camera/transport/winding.mjs)均由代码生成或驱动。运行网页无需下载 GLB。导入 Blender 等三维工具时，可以单独下载静态模型。

| 模型 | 文件大小 | 用途 |
| --- | ---: | --- |
| [80 mm 标准镜组](https://github.com/a1581105331-afk/mamiya-c3/releases/download/v1.0.0/C3-80mm.glb) | 150 MiB | 查看整机比例和镜板结构 |
| [105 mm 镜组](https://github.com/a1581105331-afk/mamiya-c3/releases/download/v1.0.0/C3-105mm.glb) | 149 MiB | 比较镜筒与前组尺寸 |
| [80 mm 开背](https://github.com/a1581105331-afk/mamiya-c3/releases/download/v1.0.0/C3-open.glb) | 144 MiB | 查看压片板、片仓和下仓空轴 |

[SHA-256 校验清单](https://github.com/a1581105331-afk/mamiya-c3/releases/download/v1.0.0/SHA256SUMS.txt)对应本次发布的文件。自行导出时，纹理写入顺序可能不同。模型单位为米，网页中的折射、布光和操作联动由浏览器运行。

安装 Google Chrome 后，运行 `npm run export:models` 在 `models/` 下生成三份 GLB 与预览图。导出器默认使用 macOS 的 Chrome，可通过 `CHROME_PATH` 指定其他可执行文件。也可运行 `npm run export:models -- ./my-models` 指定输出目录。

## 源码导览

| 目录 | 从这里开始 |
| --- | --- |
| [src/](src/) | [网页入口](src/main.mjs)连接[相机部件](src/camera/)、[光学](src/optics/)、[灯光](src/render/)和[E100 成像](src/film/)。 |
| [小红书/](小红书/) | [手机端入口](小红书/src/app.mjs)供手机网页和小工具共用。 |
| [assets/](assets/) | 取景场景、机械声与首帧。 |
| [scripts/](scripts/) | [网页打包](scripts/build.mjs)、本地预览与[模型导出](scripts/export-models.mjs)。 |
| [tests/](tests/) | 单元、机械间隙、渲染与浏览器交互测试。 |
| [docs/](docs/) | [使用说明](docs/使用说明.md)、[结构核对](docs/结构核对.md)、[建模与验证](docs/建模与验证.md)和[E100 成像与场景来源](docs/E100.md)。 |

## 构建和测试

| 命令 | 结果 |
| --- | --- |
| `npm run build:web` | 构建 `dist/`，包含主站和 `mobile/` |
| `npm run build` | 生成离线单文件 `展厅.html` 和 `index.html` |
| `npm run build:technical` | 生成 `.lab/` 工程版和尺寸核对页 |
| `npm run build:mini` | 生成小红书小工具预览包 `小红书/Mamiya-C3-E100.zip` |
| `npm test` | 验证机械联动、片路、光学与 E100 响应 |
| `npm run test:mobile` | 验证取景分辨率、色彩、曝光和空帧保护 |
| `npm run test:site` | 构建离线版后使用 Chrome 验证交互 |
| `npm run test:share` | 构建网页版后校验分享卡片和压缩文件 |

## 项目说明

这是一个独立的摄影学习项目。机械尺寸来自实物观察、扫描和资料估算，不能用于加工。E100 颜色通过公开曲线和显示模型近似，拍摄结果会受手机处理和显示设备影响。

项目原创代码采用 [MIT 许可证](LICENSE)。第三方依赖、实景素材和品牌说明见 [THIRD_PARTY.md](docs/THIRD_PARTY.md)。
