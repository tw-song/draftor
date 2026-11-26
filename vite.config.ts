import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const pages = process.env.GITHUB_PAGES === 'true'

export default defineConfig({
  base: pages ? '/draftor/' : '/',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
