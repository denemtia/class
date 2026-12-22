import {chromium} from "playwright";
const b = await chromium.launch({executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]});
const host = await (await b.newContext({viewport: {width: 1366, height: 768}})).newPage();
await host.goto("http://localhost:8765/race/host.html#test"); await host.waitForFunction(() => /^[a-z0-9]{6}$/.test(document.getElementById("code").textContent));
const code = await host.textContent("#code");
for (let i = 1; i <= 3; i++) { const k = await (await b.newContext({viewport: {width: 1024, height: 768}})).newPage(); await k.goto(`http://localhost:8765/race/?room=${code}#test`); await k.fill("#j-no", "" + i); await k.fill("#j-name", "학생" + i); await k.click("#join-form .big"); if (i === 1) { await k.waitForTimeout(800); await k.screenshot({path: "/tmp/h-kidlobby.jpg", type: "jpeg", quality: 55}); } }
await host.waitForTimeout(2500); await host.screenshot({path: "/tmp/h-lobby.jpg", type: "jpeg", quality: 55});
await host.click("#b-start"); await host.waitForTimeout(4200); await host.screenshot({path: "/tmp/h-roul.jpg", type: "jpeg", quality: 55});
await host.waitForTimeout(3000); await host.screenshot({path: "/tmp/h-how.jpg", type: "jpeg", quality: 55});
await host.waitForTimeout(8000); await host.screenshot({path: "/tmp/h-board.jpg", type: "jpeg", quality: 55});
await host.waitForTimeout(12000); await host.screenshot({path: "/tmp/h-res.jpg", type: "jpeg", quality: 55});
await b.close();
