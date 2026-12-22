/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  // 开启手动类名控制深色模式
  darkMode: 'class', 
  theme: {
    extend: {
      // 添加安全区域支持（适配刘海屏）
      // 使用方式：pt-safe-top, pb-safe-bottom, h-safe-screen 等
      spacing: {
        'safe-top': 'env(safe-area-inset-top)',
        'safe-bottom': 'calc(env(safe-area-inset-bottom) + 12px)',
        'safe-left': 'env(safe-area-inset-left)',
        'safe-right': 'env(safe-area-inset-right)',
      },
      padding: {
        'safe-top': 'env(safe-area-inset-top)',
        'safe-bottom': 'calc(env(safe-area-inset-bottom) + 12px)',
      },
      margin: {
        'safe-top': 'env(safe-area-inset-top)',
        'safe-bottom': 'calc(env(safe-area-inset-bottom) + 12px)',
      },
      // 确保全屏高度包含安全区域
      height: {
        'safe-screen': '100vh', // 或使用动态计算高度
      }
    },
  },
  plugins: [],
}