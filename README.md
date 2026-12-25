# 出行宝 ChuxingBao — 决赛级 AI 原生原型（v1.0）

- **公网在线体验（HTTPS）**：https://duanxiao911.github.io/chuxingbao/
- **参赛赛道**：OPC 超级个体创新创业大赛（2026—2027·上海）· TRACK 01：AI 软件创新与应用服务
- **原创与零依赖**：100% 独立原创代码 · 支持多模态真 AI 一键接入 · 离线兜底零翻车

## 核心升级亮点

1. **真·多模态 AI Agent 与拍照视觉识物/识票根（`src/core/aiClient.ts`）**
   - 右上角「配置真 AI 模型」内置 **智谱 GLM（含免费 `glm-4-flash` / `glm-4v-flash`）/ 通义千问 Qwen / 火山方舟豆包 / DeepSeek / 自定义 OpenAI 兼容协议**，API Key 仅存本机浏览器。
   - **真·携程中级定制师 Agent**：注入持证定制师 10 步首呼 SOP 规则，支持任意复杂出行需求（如带老人+呼吸机、亲子安全座椅）并输出结构化 JSON 直通 3D 装箱。
   - **拍照识物/识违禁品 & 拍照识票根 OCR**：上传物品/化妆品/登机牌照片，自动提取尺寸、ml/Wh、三端合规判定或驱动实时倒计时。

2. **同一套 3D 物理约束内核 · C 端 + B 端三模式一键切换（`src/core/commercial.ts`）**
   - **个人出行箱（C 端）**：20/24/28 寸箱 + 对开双仓 + 民航/高铁合规 + 鞋腔嵌套 + 滚轮端低质心。
   - **电商履约最小选箱（B 端 ROI）**：多 SKU 订单自动评估 4 种标准纸箱，实时算出抛重降本百分比与每万单省运费。
   - **专业器材安全箱（B 端高客单）**：Pelican 1510 规格 + 强制 `+8%` EVA 防撞壁厚，支持**一键导出 1:1 矢量 EVA 激光切割 SVG 图纸**。

3. **展台级 3D 飞入动画 + 真实摄像头扫 69 条码**
   - `Viewer3D.tsx`：金属双杆拉杆、4 万向轮、半透明箱壳、逐步平滑飞入装箱动画、悬停/点击 3D 拾取浮层。
   - `BarcodeCameraModal.tsx`：调用浏览器原生 `BarcodeDetector` + 摄像头实时扫 69 商品条码，未收录自动沉淀至个人常带库。

## 本地运行与测试

```powershell
cd "E:\chatgtp\出行宝\app"
npm run dev      # 启动开发预览（http://localhost:5173）
npm run test     # 运行 10 项全量确定性评测（packbench）
npm run build    # TypeScript 类型检查 + 生产构建
```
