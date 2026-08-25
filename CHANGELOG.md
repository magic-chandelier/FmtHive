# Changelog

## v1.1.0 — FmtHive

- 项目正式更名为 **FmtHive（格式蜂巢）**。
- 新增中文 / English 双语界面与语言偏好记忆。
- 网站品牌、标题、README、GitHub 文案和 systemd 服务统一为 FmtHive。
- FlyingMouse Format 保留为底层转换引擎，并在网页与文档中明确鸣谢原作者牢蜂（LaoFeng）。
- systemd 服务名由 `flyingmouse-web` 迁移为 `fmthive-web`；安装脚本兼容旧服务自动迁移。
- 继续使用 `storage/` 统一存放上传、转换结果、临时文件、缓存和应用日志。
- Web 日志文件改为 `storage/logs/fmthive.log`；FlyingMouse 引擎日志继续保留独立名称。

## v1.0.0

- 宝塔原生部署首个正式版本。
