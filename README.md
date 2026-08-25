# FmtHive（格式蜂巢）

**FmtHive** 是一款面向宝塔面板原生部署的网页版文件格式转换工具，无需 Docker。网站提供中文 / English 双语界面，底层转换能力由 **FlyingMouse Format / 飞鼠格式** 引擎提供。

> English: FmtHive is a web-based file format converter designed for native deployment on BaoTa Panel without Docker. It includes a Chinese/English interface and is powered by the FlyingMouse Format conversion engine.

## 特性

- 中文 / English 一键切换，自动记住语言偏好。
- 不需要 Docker，面向 **CentOS Stream 9 / RHEL 9 系 + 宝塔面板**。
- 固定使用系统 `/usr/bin/node` Node.js 22，不受宝塔自带 Node PATH 影响。
- FlyingMouse Format 引擎首次安装时自动 clone 到 `engine/`。
- 图片、文档、表格、演示文稿、PDF、普通音视频、OCR 等转换能力由 FlyingMouse Format 提供。
- 目标格式来自引擎 `/api/targets`，继续使用上游 `targetsForExt()` 逻辑，不在 FmtHive 前端硬编码全部格式。
- 上传、转换结果、临时文件、缓存和应用日志全部统一进入 `storage/`。
- Web 服务仅监听 `127.0.0.1:3000`，通过宝塔 Nginx / SSL 对公网提供服务。

## FlyingMouse Format 鸣谢与许可

FmtHive 的文件转换核心来自：

- **FlyingMouse Format / 飞鼠格式**
- 原作者：**牢蜂（LaoFeng）**
- 上游项目：https://github.com/LaoFeng-mouse/flyingmouse-format
- 上游许可：https://github.com/LaoFeng-mouse/flyingmouse-format/blob/main/LICENSE

FmtHive 保留 FlyingMouse Format 的原作者署名及许可要求。根据上游许可，本项目仅供个人免费、非商业使用；禁止商业售卖、转卖、收费服务或套壳换皮。部署、修改或再次分发前请阅读上游 LICENSE。

## 目录结构

```text
.
├── server.js                 # FmtHive Web 网关
├── public/                   # FmtHive 双语网页前端
├── engine/                   # 安装时下载的 FlyingMouse Format 引擎（不提交 GitHub）
├── storage/                  # 所有运行数据（不提交 GitHub）
│   ├── runtime/uploads/      # 上传中的文件
│   ├── runtime/converted/    # 转换结果
│   ├── tmp/                  # 临时文件
│   ├── home/                 # 转换程序 HOME
│   ├── cache/                # 缓存
│   ├── config/               # 运行配置
│   └── logs/                 # FmtHive + FlyingMouse 日志
├── install-bt-native.sh      # 一键安装
├── update.sh                 # 更新 FlyingMouse Format 引擎
├── clear-storage.sh          # 清空全部运行数据
├── status.sh                 # 查看状态
├── logs.sh                   # 查看日志
├── restart.sh                # 重启 FmtHive
├── stop.sh                   # 停止 FmtHive
├── check-env.sh              # 环境诊断
└── 宝塔Nginx参数.conf
```

## 宝塔全新安装

在宝塔创建站点，把仓库文件放入站点根目录，例如：

```bash
cd /www/wwwroot/format.example.com
bash install-bt-native.sh
```

安装成功后会看到类似：

```json
{"ok":true,"engine":"ready","enginePort":12345}
```

随后在宝塔：**网站 → 你的域名 → 反向代理**：

- 目标 URL：`http://127.0.0.1:3000`
- 缓存：关闭

再参考 `宝塔Nginx参数.conf` 配置大文件上传和转换超时，申请 SSL 后即可使用。

如果服务器上存在早期版本的 `flyingmouse-web.service`，新版安装脚本会自动停止并迁移到正式服务名 `fmthive-web.service`。

## 从 FlyingMouse Web 旧版升级

如果你正在运行前一版 Web 包，可以直接将 FmtHive 新版文件覆盖到原站点目录，然后执行：

```bash
cd /www/wwwroot/你的域名
bash install-bt-native.sh
```

安装脚本会：

1. 保留并更新现有 `engine/`；
2. 保留现有 `storage/` 运行数据；
3. 停止旧的 `flyingmouse-web.service`；
4. 创建并启用新的 `fmthive-web.service`；
5. 完成健康检查。

升级前建议先备份站点目录。

## 中英文切换

网页右上角提供 `EN / 中文` 切换按钮。首次访问会参考浏览器语言，之后使用 `localStorage` 记住用户选择。

## 清空运行数据

```bash
bash clear-storage.sh
```

会清空 `storage/` 里的：

- 用户上传文件
- 转换生成文件
- 临时文件
- 缓存
- FmtHive 日志
- FlyingMouse Format 调试日志

不会删除 FmtHive 程序、`engine/` 或 systemd 服务。若清理时正有转换任务，该任务可能失败，但网站服务不会主动停止。

## 更新转换引擎

```bash
bash update.sh
```

这会更新 `engine/` 中的 FlyingMouse Format 上游源码与运行依赖，并重新启动 FmtHive。

## 状态与诊断

```bash
bash status.sh
bash check-env.sh
bash logs.sh
curl http://127.0.0.1:3000/healthz
```

## GitHub

不要提交 `engine/`、`node_modules/` 或 `storage/` 中的运行数据。本项目 `.gitignore` 已默认处理这些目录。
