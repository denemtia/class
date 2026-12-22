import {chromium} from "playwright";
const ids = process.argv.slice(2);
const b = await chromium.launch({executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader"]});
for (const id of ids) {
  const p = await b.newPage(); await p.setViewportSize({width: 1024, height: 700});
  const errs = []; p.on("pageerror", e => errs.push(e.message)); p.on("console", m => m.type() === "error" && errs.push(m.text()));
  await p.goto(`http://localhost:8765/race/?g=${id}#test`); await p.fill("#j-no","1"); await p.fill("#j-name","테스트"); await p.click("#join-form button[type=submit], #join-form .big"); await p.click("#lb-solo"); await new Promise(r => setTimeout(r, 7500));
  for (let i = 0; i < 6; i++) { await p.mouse.click(300 + i * 80, 400); await new Promise(r => setTimeout(r, 300)); }
  await new Promise(r => setTimeout(r, 1500));
  await p.screenshot({path: `/tmp/s-${id}.jpg`, type: "jpeg", quality: 55});
  console.log(id, errs.length ? "ERR " + errs.slice(0, 3).join(" | ") : "ok"); await p.close();
}
await b.close();
