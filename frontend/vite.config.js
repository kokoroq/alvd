import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [react()],
    // npm test
    test: {
        environment: 'jsdom',
        include: ['src/**/*.test.{js,jsx}'],
    },
})
