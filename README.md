# SnapLex

学英语时，在日常拍的照片上直接标出画面里各种事物的英文和音标，比干背单词更容易记住。SnapLex 是一个用来做这件事的网页小工具：拍张照片上传，自动识别画面里的物体，把英文单词或词组、音标和中文标到原图上。

整个项目只有静态前端文件和一个用来在本地起服务的 Python 脚本，不需要搭后端，手机和电脑浏览器都能用。

- 在线使用：https://broken-chord.github.io/SnapLex/
- 仓库地址：https://github.com/broken-chord/SnapLex

---

## 主要功能

- **拍照识物与标词**：支持手机拍照、相册选图，电脑端也支持拖入图片或直接 `Ctrl+V` 粘贴截图。调用视觉模型识别图里的物体后，会在对应位置标上英文单词或词组、国际音标（可选美式或英式）和简短中文，每张图可以按精简（5 个）、标准（8 个）、详细（12 个）控制标注数量。
- **自动防重叠与字色适配**：文字直接打在物体所在位置上，如果两个词靠得太近会自动错开一点。系统会读取每个词正下方一小块图片的明暗程度来决定字色——浅色底用深字，深色底用白字，手动拖动文字位置时字色也会跟着变。需要的话也可以手动切换成纯白字、纯黑字、半透明底框，或者显示定位点。
- **点读发音与自测**：点一下图片上或右侧列表里的词就能朗读（使用浏览器自带的语音合成，不花钱），支持切换美式/英式、慢速跟读和整页连读。开启“遮词测”后会把英文和音标挡住，点哪个才显示哪个，适合自己抽查。
- **手动微调与导出成图**：识别完可以拖动文字改位置、双击改内容或删掉多余词条，也能在照片空白处手动补标。改好后可以合成一张带标注的高清 PNG 导出（可选是否带中文和顶部场景标题），电脑直接下载，手机端长按预览图就能存相册；打开“直出存图模式”后，识别完会自动弹出成品图。
- **本地翻页归档与备份**：每张处理过的照片都会自动存在当前浏览器的 IndexedDB 里，可以像翻书一样在顶部切页，也支持按场景和关键词搜索、把不熟的词标星收进生词本，或者随机抽一页复习。换设备时可以一键导出 JSON 备份文件再导入。

---

## 效果截图

### 桌面端界面
![桌面端主界面](docs/desktop-preview.png)

### 导出带标注的成品图
![高清标注成品图导出预览](docs/export-preview.png)

### 手机端界面
<p align="center">
  <img src="docs/mobile-preview.png" alt="手机端界面" width="320" />
</p>

---

## 怎么用

### 方法一：直接打开网页（不用部署）

直接访问 https://broken-chord.github.io/SnapLex/ 即可。

在手机上可以把网页加到主屏幕，打开时没有浏览器地址栏：
- iPhone（Safari）：打开网页后点底部分享按钮，选择“添加到主屏幕”。
- Android（Chrome / Edge）：点右上角菜单，选择“安装应用”或“添加到主屏幕”。

### 方法二：下载到自己电脑本地运行

只需要系统里装有 Python 3，不需要安装任何第三方包。

1. 下载代码：在仓库页面点 `Code -> Download ZIP` 解压，或者直接克隆：
   ```bash
   git clone https://github.com/broken-chord/SnapLex.git
   cd SnapLex
   ```
2. 启动服务：
   - **Windows**：双击 `start.bat`，会自动在浏览器打开 `http://127.0.0.1:8770`；黑框里同时会打印同 Wi-Fi 下的手机局域网地址。
   - **Windows 桌面快捷方式（可选）**：嫌每次进文件夹麻烦，可以双击一次 `create_shortcut.bat`，会在桌面生成“SnapLex 实景英语图鉴”图标。之后点桌面图标会在后台静默启动服务并打开网页，不会弹出命令行窗口。
   - **macOS / Linux**：在项目目录下运行：
     ```bash
     python3 server.py
     ```

---

## 免费视觉模型 API 配置

识图需要调用多模态视觉模型。下面几个平台都提供免费额度，不需要绑卡付费，任选一个填进网页右上角的“设置”即可。

> 你填写的 API Key 只保存在自己浏览器的 `localStorage` 里，请求由浏览器直接发往对应的模型官方接口，不经过任何第三方中转服务器。

### 1. Google Gemini（坐标定位比较准，需要能访问 Google）

1. 打开 https://aistudio.google.com/apikey 并登录 Google 账号。
2. 点击 `Create API key` 生成密钥并复制（以 `AIza` 开头）。不绑定 Google Cloud 结算账号就只会停留在免费层，用超限额时会报错而不会扣费。
3. 在 SnapLex 的“设置”里选 Google Gemini，粘贴 Key 后点“测试连接”。程序会自动查出当前账号可用的免费 Flash 模型并填进输入框，最后点保存即可。

### 2. 智谱清言 BigModel（国内直连，`glm-4v-flash` 免费）

1. 打开 https://open.bigmodel.cn/ 注册并登录。
2. 前往 [API 密钥管理页](https://open.bigmodel.cn/usercenter/proj-mgmt/apikeys) 新建一个 Key 并复制。
3. 在 SnapLex“设置”里选智谱清言（默认模型就是 `glm-4v-flash`），粘贴 Key 后测试并保存。

### 3. 硅基流动与其他兼容接口

- 硅基流动（国内直连）：在 https://cloud.siliconflow.cn/ 登录后，到左侧“API 密钥”新建 Key，在设置里切到硅基流动预设即可。
- 其他服务：设置里选“自定义 OpenAI 兼容接口”，可自行填入 OpenRouter、阿里云百炼、豆包视觉或任何兼容 OpenAI 视觉格式的接口地址与模型名。

---

## 数据与隐私

- 照片和历史图鉴存在本机浏览器的 IndexedDB 中，刷新页面不会丢失；清理浏览器站点数据前记得先用“导出备份”保存一份 JSON。
- API Key 和偏好设置存在本机 `localStorage` 中。
- 免费层云端模型服务商（例如 Google AI Studio 免费层）可能会将上传内容用于改进模型，平时传生活场景照没问题，不要上传身份证、银行卡或含敏感信息的照片。

---

## 项目文件说明

```text
SnapLex/
├── index.html              # 主页面
├── styles.css              # 样式表（兼容桌面端与手机端）
├── manifest.webmanifest    # PWA 配置
├── sw.js                   # Service Worker
├── server.py               # Python 标准库本地启动脚本
├── start.bat               # Windows 启动脚本
├── create_shortcut.bat     # Windows 创建桌面快捷方式脚本
├── assets/                 # 图标文件
├── docs/                   # README 演示截图
└── js/
    ├── app.js              # 页面交互主逻辑
    ├── ai.js               # 多平台视觉模型调用、坐标解析与连接测试
    ├── layout.js           # 贴物防重叠排布
    ├── canvas.js           # 局部亮度采样与成品图导出
    ├── db.js               # IndexedDB 存储与 JSON 备份导入导出
    ├── tts.js              # 浏览器语音朗读
    └── demo.js             # 首次打开内置的示例页
```

---

## License

[MIT](LICENSE)
