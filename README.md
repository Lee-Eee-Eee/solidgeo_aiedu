# 立几工坊 · 高中立体几何可视化教学工具

[![在线访问](https://img.shields.io/badge/在线体验-lee--eee--eee.github.io-C96442?style=flat-square)](https://lee-eee-eee.github.io/solidgeo_aiedu/)
[![单文件](https://img.shields.io/badge/单文件-80KB-4F7B5C?style=flat-square)](./docs/index.html)
[![Three.js](https://img.shields.io/badge/Three.js-0.160-1F1E1B?style=flat-square)](https://threejs.org/)

一款面向高中数学课堂的立体几何可视化工具，融合 **3D 交互**、**向量运算** 与 **AI 解题助手**。
界面采用 Claude 风格的暖橙调浅色主题，**纯网页运行，开盖即用**。

> 在线访问：**https://lee-eee-eee.github.io/solidgeo_aiedu/**

![预览](./preview.png)

## ✨ 功能

### 1. 空间几何体（12 种）
正方体、长方体、三/六棱柱、三/四棱锥、棱台、正四面体、圆柱、圆锥、圆台、球。
- 边长 / 高 / 半径等参数实时调节
- 自动显示 **体积 / 表面积公式**（KaTeX 数学排版）
- 一键切换：显示棱、顶点、字母标签、半透明面、自动旋转

### 2. 位置关系判定与角度距离
载体：正方体 ABCD-A′B′C′D′ / 四棱锥 P-ABCD / 三棱柱。

在右侧 picker 中点选顶点，即可构造直线、平面或点：

| 研究类型 | 自动给出 |
|---|---|
| 直线 与 直线 | 平行 / 相交 / 异面 / 重合，**线线角**、**异面距离** |
| 直线 与 平面 | 平行 / 在面内 / 垂直 / 斜交，**线面角** |
| 平面 与 平面 | 平行 / 相交 / 垂直 / 重合，**二面角** |
| 点 到 平面 | **点面距离** |

![位置关系](./screenshot-relation.png)

### 3. 空间向量与坐标法
- 三维直角坐标系（O-xyz），自动绘制坐标轴标签
- 自由编辑点坐标，附带向坐标平面的投影虚线
- 自定义向量（任意点 → 任意点）
- 运算：**点积 / 叉积 / 模长 / 夹角 / 求平面法向量**
- 结果以 LaTeX 公式呈现，叉积 / 法向量同步在 3D 视图中绘制

![向量](./screenshot-vector.png)

### 4. AI 解题助手
- 兼容 **OpenAI 协议** 的任意 API：OpenAI / DeepSeek / Kimi / 智谱 / 自建网关
- 流式输出 + Markdown + LaTeX 公式渲染
- 内置 5 个高中典型例题（异面直线角、线面角、二面角、点面距、向量证明）
- API key 仅保存在浏览器 localStorage，**不会上传到任何服务器**

## 🚀 使用方式

### 方式一：在线访问（推荐）
直接打开 **https://lee-eee-eee.github.io/solidgeo_aiedu/** 即可，所有现代浏览器（Chrome / Edge / Safari / Firefox）都支持。

### 方式二：本地双击使用
下载 [`docs/index.html`](./docs/index.html)（约 80 KB，所有自有代码已内联），双击即可在浏览器中打开。

> 几何体、位置关系、向量模块完全离线可用；AI 解题模块需要联网调用 API。

## 🤖 AI 配置

点击右上角"**AI 设置**"，填入：

| 字段 | 示例 |
|---|---|
| API Base URL | `https://api.openai.com/v1` / `https://api.deepseek.com/v1` 等 |
| API Key | `sk-...` |
| Model | `gpt-4o-mini` / `deepseek-chat` 等 |
| 系统提示 | （可选）自定义 AI 老师的语气与解题偏好 |

点 **测试连通** 验证后保存即可。

## 🛠️ 本地开发

```bash
git clone https://github.com/Lee-Eee-Eee/solidgeo_aiedu.git
cd solidgeo_aiedu

# 启动一个静态服务器（任意一种均可）
python3 -m http.server 8000
# 或
npx serve .
```

浏览器访问 http://localhost:8000 即可。

修改源码后重新生成单文件版到 `docs/`：

```bash
node build.mjs
```

`docs/index.html` 是 GitHub Pages 实际服务的文件，commit 后 30~60 秒自动重新部署。

## 📁 项目结构

```
.
├── index.html          # 入口页面（开发版）
├── styles.css          # Claude 风格主题
├── js/
│   ├── app.js          # 主应用 / UI 协调
│   ├── scene.js        # Three.js 场景、相机、HTML 标签层、拾取
│   ├── geometry.js     # 12 种几何体定义与公式
│   ├── relations.js    # 位置关系判定与计算
│   ├── vectors.js      # 空间向量与坐标系
│   └── ai.js           # AI 集成（OpenAI 兼容、流式、Markdown）
├── build.mjs           # 单文件构建脚本（esbuild）
└── docs/
    └── index.html      # 打包产物（GitHub Pages 服务此文件）
```

## 🧱 技术栈

- **Three.js** 0.160 — WebGL 3D 渲染（importmap 从 jsDelivr CDN 加载）
- **KaTeX** 0.16 — LaTeX 数学公式排版
- **esbuild** — 单文件 ESM 打包
- 纯原生 JS（ES Modules），**零运行时框架依赖**

## 📜 许可

MIT License
