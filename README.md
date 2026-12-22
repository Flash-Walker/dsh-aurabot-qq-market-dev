# AuraBot 模块市场

收录社区插件、脚本和人格，生成 AuraBot 使用的市场索引与下载镜像。

**[浏览市场](https://aureth-labs.github.io/dsh-aurabot-qq-market-dev/)** · [安装指南](https://aureth-labs.github.io/dsh-aurabot-qq-docs/guide/install-plugin) · [构建报告](https://github.com/aureth-labs/dsh-aurabot-qq-market-dev/blob/market/report.md)

## 投稿

把作品的 GitHub 文件链接加到对应的收录表，每行填写一个用英文双引号包住的 URL，不加逗号、注释或空行，然后提交 Pull Request。

[插件](data/registry/registry.jsonl) · [脚本](data/registry/scripts.jsonl) · [人格](data/registry/personas.jsonl) · [投稿与发布指南](https://aureth-labs.github.io/dsh-aurabot-qq-docs/dev/market-publish)

提交到 `main` 的非草稿 PR 如果只修改上述三张收录表中的一张，且整个 PR 只新增一行或只删除一行，GitHub Actions 会自动审批。替换一行按一次删除和一次新增计算，需要人工审核。自动审批不验证外部插件内容，合并仍由维护者决定。

插件更新请递增版本号并发布 ZIP。市场每轮检查清单和发布记录，同版本且校验一致的 ZIP 可复用。脚本和人格每轮重新拉取，按文件内容计算 SHA-256，无需升级版本号。希望自动跟进更新时，请提交分支链接，指向固定提交的链接只会读取该提交的内容。

## 在 Fork 中验证

已有 Fork 请先同步官方 `main` 分支。启用 Actions 后，向 Fork 的 `main` 推送收录表等市场改动，或手动运行 **Market**，即可执行类型检查、测试和索引构建，并在运行页面下载构建产物。无需配置 GitHub Pages。

只有官方仓库执行定时重建、发布 Pages、更新 Release 和 `market` 分支，以及自动审批投稿。Fork 的定时运行可能显示为已跳过。从 Fork 向官方仓库提交的 PR 仍按上述规则审核。
