import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [react()],
    // npm test
    test: {
        environment: 'jsdom',
        include: ['src/**/*.test.{js,jsx}'],
        // filling a whole form with userEvent takes about 3 s on a slow PC; the default (5 s) is too tight
        testTimeout: 20000,
    },
})
