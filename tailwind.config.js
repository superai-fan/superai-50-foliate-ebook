/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0F172A',
        slateMuted: '#475569',
        slateLight: '#94A3B8',
        surface: '#F9FAFB',
        borderLine: '#E5E7EB',
        emeraldOk: '#16A34A',
        paperWarm: '#FBF7EC',
      },
      fontFamily: {
        sans: [
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          '"Noto Sans SC"',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
        serif: [
          '"Songti SC"',
          '"Noto Serif SC"',
          '"Source Han Serif SC"',
          'SimSun',
          'STSong',
          'Georgia',
          'serif',
        ],
      },
    },
  },
  plugins: [],
};
