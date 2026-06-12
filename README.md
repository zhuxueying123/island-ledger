# Island Ledger

动森风格的个人日常收支记录应用，支持 Supabase 登录、云端同步、自定义分类和子标签管理。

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

所有账目、分类、子标签、预算和存款数据都以 Supabase 数据库为准。旧版本的 `ledger-data.json` 和浏览器 `localStorage` 不再读取、不再导入，也不作为备用数据源。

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

## Calendar Journal Migration

For an existing Supabase project, run `supabase-calendar-migration.sql` once in the Supabase SQL Editor before using the diary, anniversary, todo, and image features.

For a fresh Supabase project, run the full `supabase-schema.sql`. Diary photos use the `diary-images` Supabase Storage bucket created by the migration.
