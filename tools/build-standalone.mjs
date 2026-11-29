#!/usr/bin/env node
// Packs msgtray.js into standalone/message-buttons.json, the "메시지 버튼 접기"
// extension: the theme's message button menu without the rest of the theme.
// Import that file in Marinara (Settings → Addons → Personal Extensions).
// Run it after editing msgtray.js:
//
//     node tools/build-standalone.mjs          # rebuild
//     node tools/build-standalone.mjs --check  # fail if the file is stale
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "standalone", "message-buttons.json");
const js = fs.readFileSync(path.join(ROOT, "msgtray.js"), "utf8").replace(/\r\n/g, "\n");

const pkg = {
  kind: "marinara.personal-extension",
  version: 1,
  config: {
    name: "메시지 버튼 접기",
    version: "1.1.0",
    description:
      "메시지 아래 버튼을 맨 앞의 ☰ 하나로 접어요. ☰를 누르면 나머지 버튼이 이름과 함께 위로 하나씩 올라와요. 목록 끝의 '꺼낼 버튼 고르기'로 밖에 둘 버튼을 골라요. Marinara Desktop Win11 테마에도 들어 있으니, 테마를 쓰면 이 확장은 꺼 주세요.",
    runtime: "client",
    capabilities: ["full_page_access"],
    js,
  },
};
const text = `${JSON.stringify(pkg, null, 2)}\n`;

if (process.argv.includes("--check")) {
  const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8").replace(/\r\n/g, "\n") : "";
  if (current !== text) {
    console.error("standalone/message-buttons.json is stale: run node tools/build-standalone.mjs");
    process.exit(1);
  }
  console.log("ok");
} else {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, text);
  console.log(`wrote ${path.relative(ROOT, OUT)}`);
}
