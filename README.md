# Deadline · 不漏掉每一个截止日期

一个**能听懂人话**的日程 / 截止日期管理系统。在输入框里说一句「下周五前交数据结构课程设计」，它会自动识别时间、拆出标题、加入日程，并把提醒写回你的系统日历。

> 当前版本：v0.1（可运行原型）  
> 技术栈：React 19 + TypeScript + Vite · FastAPI + SQLAlchemy + SQLite · APScheduler

![首页](docs/shot-today.png)

![夜间模式](docs/shot-dark.png)

## 它解决什么问题

市面上的 DDL 工具都要求你**手动选日期、手动填时间**，对于「很懒、很忙」的人来说，录入本身就是负担。这个项目把录入成本压缩到一句话：

- **自然语言录入**：明天下午 3 点、下周五前、月底、三天后、12 月 20 号 14:30 …
- **到期提醒**：逾期 / 今天 / 未来 7 天分级展示，服务端每 5 分钟扫描兜底
- **写回系统日历**：导出 `.ics`，手机日历直接订阅，提醒不依赖 App 常驻
- **极简界面**：参考「小律课程表」的轻盈风格，白底、圆角卡片、单一强调色
- **夜间模式**：完整的深色配色，跟随系统或手动切换

## 功能一览

| 功能 | 说明 |
| --- | --- |
| 一句话添加 | 首页输入框 + 回车，AI 解析标题与时间 |
| 实时解析预览 | 输入时 300ms 防抖预览「将添加什么、识别到几点、置信度多少」 |
| 手动添加 | 右下角 `+`，日期时间选择器、优先级、备注 |
| 编辑 / 完成 / 删除 | 点击卡片打开详情，可改期、改优先级、改颜色 |
| 逾期 / 今天 / 接下来 | 自动分组，卡片按紧急程度着色 |
| 周视图 | 顶部一周日期条，有日程的日期带小圆点 |
| 提醒中心 | 铃铛查看逾期与 24 小时内到期的通知 |
| 日历导出 | 一键下载 `.ics`，导入 iOS / Android / Outlook 日历 |
| 夜间模式 | 跟随系统深浅色，也可手动切换，偏好会被记住 |
| PWA | 手机浏览器打开后可「添加到主屏幕」，像 App 一样使用 |
| 键盘快捷键 | 按 `/` 快速聚焦输入框 |

## 快速开始（Windows）

```powershell
cd C:\Users\sheep\Desktop\deadline
.\start.ps1
```

脚本会自动完成：创建 Python 虚拟环境 → 安装依赖 → 构建前端 → 启动服务 → 打开浏览器。

启动后访问 <http://127.0.0.1:8000>。

### 开发模式（前后端热更新）

```powershell
.\dev.ps1
```

前端跑在 <http://127.0.0.1:5173>，`/api` 请求自动代理到 8000 端口。

### 运行测试

```powershell
cd services\api
.\.venv\Scripts\python.exe -m pytest -q
```

覆盖中文时间解析的核心用例（13 个）。

## 在 iPhone 上使用

当前版本是 PWA，**不需要上架 App Store** 就能装到手机桌面。有三种方式：

### 方式一：同一 Wi-Fi 下使用（最快，5 分钟）

1. 电脑上运行：

   ```powershell
   .\start-lan.ps1
   ```

2. 脚本会自动弹出二维码，用 iPhone 相机扫描（或手动输入终端里显示的 `http://192.168.x.x:8000`）
3. 在 Safari 中打开后，点底部「分享」→「添加到主屏幕」

> 注意：局域网是 HTTP，添加到主屏幕后仍会用 Safari 打开；电脑关机或休眠后无法访问。

### 方式二：通过 Cloudflare Tunnel 外网访问（推荐）

HTTPS 是 iOS PWA 以全屏 App 形式运行的前提。用免费隧道可以把本地服务变成一个 HTTPS 地址：

```powershell
winget install --id Cloudflare.cloudflared
cloudflared tunnel --url http://127.0.0.1:8000
```

把输出的 `https://xxxx.trycloudflare.com` 在 iPhone Safari 打开，再「添加到主屏幕」，即可获得真正的全屏体验，在外面用流量也能访问。

> ⚠️ 公网地址任何人都能打开。对外暴露前建议先加访问密码，或只在内网使用。

### 方式三：部署到云服务器

把 `services/api` 部署到 Railway / Fly.io，前端构建产物用 Vercel / Cloudflare Pages 托管。手机随时随地可用，不依赖电脑开机。

### 真正的 iOS App（上架 App Store）

需要 **Mac + Apple Developer 账号（$99/年）+ Capacitor**。前端代码可以直接复用，不用重写。这是后续规划，见路线图。

---
## 目录结构

```
deadline/
├─ apps/web/                 前端（React 19 + TS + Vite）
│  ├─ src/
│  │  ├─ App.tsx             页面编排、数据加载、快速添加
│  │  ├─ api.ts              API 客户端
│  │  ├─ lib.ts              日期格式化、倒计时、问候语
│  │  ├─ types.ts            共享类型
│  │  └─ components/         周条 / 卡片 / 抽屉 / 导航 / 图标
│  └─ dist/                  构建产物（后端直接托管）
├─ services/api/             后端（FastAPI）
│  ├─ app/
│  │  ├─ main.py             路由、生命周期、静态托管
│  │  ├─ models.py           Item / Notification
│  │  ├─ nlp.py              中文时间解析器（规则版）
│  │  ├─ ics.py              ICS 日历生成
│  │  ├─ seed.py             首次启动示例数据
│  │  └─ database.py         SQLite 连接
│  └─ tests/test_nlp.py      解析器单测
├─ docs/                     截图
├─ start.ps1                 一键启动
└─ dev.ps1                   开发模式
```

## API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 健康检查 |
| GET | `/api/items?filter=active\|all\|completed` | 日程列表 |
| POST | `/api/items` | 新建（结构化） |
| POST | `/api/items/quick` | 一句话新建（内部调用解析器） |
| POST | `/api/parse` | 只解析不创建（前端预览用） |
| PATCH | `/api/items/{id}` | 修改 |
| POST | `/api/items/{id}/toggle` | 完成 / 恢复 |
| DELETE | `/api/items/{id}` | 删除 |
| GET | `/api/stats` | 逾期 / 今天 / 七天内统计 |
| GET | `/api/notifications` | 提醒列表 |
| GET | `/api/calendar.ics` | 导出日历 |

## 设计说明

### 1. 时间解析：规则优先，LLM 兜底

`nlp.py` 是一个纯规则的中文时间解析器，覆盖：

- 相对日期：今天 / 明天 / 后天 / 大后天 / 三天后
- 星期：周五、下周一、下下周三（自动判断本周还是下周）
- 具体日期：12 月 20 号、2027 年 1 月 1 日、月底、月初
- 时间段：上午 / 中午 / 下午 / 晚上 + 点 / 半 / 一刻 / 三刻
- 24 小时制：14:30
- 优先级词：紧急、重要、不急

规则解析不到的表达，才交给大模型（下一阶段接入）。这样既省成本，又保证「明天下午3点」这种高频表达 100% 稳定。

### 2. 提醒：双保险

- **服务端**：APScheduler 每 5 分钟扫描，逾期 / 24 小时内到期各生成一条通知（按 `item_id + kind` 去重）
- **系统日历**：导出 ICS 后由 iOS / Android 日历接管本地提醒，不依赖 App 常驻

### 3. 数据一致性

- 时间统一按**本地墙钟时间**存储，避免 `toISOString()` 的时区偏移坑
- 前端所有时间展示都基于本地时区
- 删除 / 完成操作即时刷新列表与统计

## 路线图

- [x] 自然语言快速添加
- [x] 分组展示 + 逾期提醒
- [x] ICS 日历导出
- [x] PWA
- [ ] 钉钉 / 企业微信机器人接入（Stream 模式，免公网 IP）
- [ ] 邮件 / ICS 自动捕获，进入「待确认」收件箱
- [ ] 用户系统与多端同步
- [ ] 打包 Capacitor，上架 App Store
- [ ] 小模型蒸馏：用 LoRA 微调替代 API 调用，降低成本

## 简历上可以怎么写

> **Deadline｜中文自然语言日程管理系统**（React 19 / FastAPI / SQLite / APScheduler）
> - 自研中文时间解析器，覆盖相对日期、星期、时间段等 10+ 类表达，13 个单测全部通过
> - 实现「输入 → 解析预览 → 创建 → 提醒 → 日历写回」完整闭环，PWA 可安装
> - 服务端定时扫描 + 通知去重，导出 ICS 由系统日历兜底提醒

---

## License

[MIT](LICENSE) © 2026 5heepYang

---

如果这个项目对你有帮助，欢迎 Star。也欢迎提 Issue 说说你希望它自动抓取哪些来源的日程。