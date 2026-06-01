# Island Ledger Mobile

iOS 手机端使用 Expo + React Native。它连接和桌面端相同的 Supabase 项目，所以同一个账号会看到同一份账本数据。

## Setup

复制环境变量模板：

```bash
copy .env.example .env.local
```

填入和桌面端相同的 Supabase 配置：

```bash
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

安装依赖：

```bash
npm install
```

本地预览：

```bash
npm run start
```

## TestFlight

TestFlight 测试者下载安装不收费，但发布者需要 Apple Developer Program。配置好 Apple 开发者账号后：

```bash
npm run build:ios
npm run submit:ios
```

上传后在 App Store Connect 里添加 TestFlight 测试人员。
