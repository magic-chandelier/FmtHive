# 上传 FmtHive 到 GitHub

## 方法 A：Git 命令行（推荐）

先在 GitHub 新建一个空仓库，例如 `fmthive`，不要勾选自动创建 README、`.gitignore` 或 LICENSE。

然后在项目目录执行：

```bash
git init
git add .
git commit -m "Release FmtHive v1.1.0"
git branch -M main
git remote add origin https://github.com/你的用户名/fmthive.git
git push -u origin main
```

GitHub HTTPS 推送请使用 Token、SSH 或其他 GitHub 支持的认证方式，不要使用账户密码。

## 方法 B：GitHub 网页上传

1. GitHub → New repository，新建空仓库 `fmthive`。
2. 进入仓库 → Add file → Upload files。
3. 上传本项目解压后的源码文件和目录。
4. 不要上传 `engine/`、`node_modules/`、`storage/` 运行内容。
5. Commit changes。

## 发布 Release ZIP

GitHub 仓库 → Releases → Draft a new release：

- Tag：`v1.1.0`
- Title：`FmtHive v1.1.0`
- 上传正式 ZIP
- Publish release

建议 GitHub Description：

> FmtHive (格式蜂巢) — a bilingual web file format converter for BaoTa Panel, powered by FlyingMouse Format. No Docker required.

中文：

> FmtHive（格式蜂巢）— 基于 FlyingMouse Format 引擎的宝塔原生双语网页版文件格式转换工具，无需 Docker。
