import { defineConfig } from "@playwright/test";

export default defineConfig({
    testDir: "tests",
    fullyParallel: true,
    expect: { timeout: 15_000 },
    use: {
        baseURL: "http://127.0.0.1:8123",
        viewport: { width: 1440, height: 900 },
        launchOptions: { args: ["--enable-gpu", "--ignore-gpu-blocklist"] },       // the window is drawn by the graphics card, if there is one
    },
    webServer: {
        command: "python3 server/app.py --serve-static --port 8123",
        url: "http://127.0.0.1:8123/up",
        reuseExistingServer: true,
    },
});
