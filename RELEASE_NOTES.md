# Island Ledger v0.1.1

## Highlights

- 修复打包后 Electron 只显示黄色空窗口的问题。
- 动森风格的个人收支桌面应用。
- 支持 Supabase 邮箱密码登录、注册和退出。
- 支持普通用户与管理员角色。
- 普通用户只看自己的账本，管理员可筛选查看用户数据。
- 支持跨电脑同步：不同电脑安装后，登录同一账号即可读取同一份云端数据。
- 支持日历一览、每日弹窗、流水列表、每日收支图和支出分类图。
- 支持自定义分类标签，并内置“饮料”分类。
- 支持导入旧版本机记录。

## Setup Required

使用前需要创建 Supabase 项目，在 SQL Editor 运行 `supabase-schema.sql`，并在打包前填写 `.env.local`。

## Windows Install

在项目根目录运行：

```powershell
npm.cmd run dist
```

安装包会生成到 `release/` 目录。
