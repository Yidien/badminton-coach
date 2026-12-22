# 羽毛球教练 · 排课与课时管理

根目录是多人排课版，可固定或均摊课时，含 Android 工程。旧的 [单学员版](legacy/single-student/) 作为独立对照保留，不与主版混合安装。

在选定版本目录使用 `npm ci`，随后 `npm run dev` 或 `npm run build`。主版构建 Web 后运行 `npx cap sync android` 再打开 Android 工程。未包含本机 SDK 路径、签名文件、APK 或学员数据备份。切换版本测试前先备份现有数据，建议用不同浏览器配置隔离测试。
