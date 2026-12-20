import automator from "miniprogram-automator";
import fs from "node:fs";
const mp = await automator.connect({ wsEndpoint: process.argv[2] || "ws://127.0.0.1:9420" });
console.log("connected");
try {
  const buf = await mp.screenshot();
  fs.writeFileSync("D:\\AI\\game\\_flow7\\sim0.png", buf);
  console.log("shot ok", buf.length);
} catch (e) {
  console.log("shot ERR", String((e && e.message) || e));
}
await mp.disconnect();
process.exit(0);
