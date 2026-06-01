# Island Ledger

动森风格的个人日常收支记录桌面应用。现在支持 Supabase 登录、用户/管理员角色、云端账目同步、自定义分类标签和旧本机数据导入。

## Supabase 配置

1. 创建 Supabase 项目，区域建议选 Singapore 或 Tokyo。
2. 在 Supabase SQL Editor 运行 `supabase-schema.sql`。
3. 复制 `.env.example` 为 `.env.local`，填入项目 URL 和 anon key：

```bash
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

4. 注册第一个账号后，如需管理员权限，在 SQL Editor 执行：

```sql
update public.profiles set role = 'admin' where email = 'your-email@example.com';
```

## 运行

```bash
npm install --offline=false
npm run electron
```

浏览器调试：

```bash
npm run dev
```

打开 `http://127.0.0.1:5173`。

## 打包给其他电脑

```bash
npm run dist
```

安装包会输出到 `release/`。别人安装后登录自己的账号，就会从 Supabase 拉取对应数据。

## 数据说明

旧版本的 `ledger-data.json` 和浏览器 `localStorage` 不再作为主数据库。登录后如果检测到本机旧记录，页面会出现“一键导入本机旧数据”，导入后数据归属当前登录账号。

## iOS 手机端

手机端项目在 `mobile/`，使用 Expo + React Native。它连接同一个 Supabase 项目，和桌面端共享账号与数据。

```bash
cd mobile
npm install
copy .env.example .env.local
npm run start
```

把 `mobile/.env.local` 填成和桌面端相同的 Supabase URL 与 anon key。准备 TestFlight 时，需要 Apple Developer Program，然后运行：

```bash
npm run build:ios
npm run submit:ios
```
