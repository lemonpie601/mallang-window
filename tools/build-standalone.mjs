#!/usr/bin/env node
// Writes extensions/message-buttons/, the "메시지 버튼 접기" external
// extension: the theme's message button menu without the rest of the theme.
// It is a package folder like the theme itself (manifest.json + msgtray.js),
// so it installs from this repository with a GitHub extension manager or
// with Marinara's Import Extension Folder. Run it after editing msgtray.js:
//
//     node tools/build-standalone.mjs          # rebuild
//     node tools/build-standalone.mjs --check  # fail if the folder is stale
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "extensions", "message-buttons");
const lf = (text) => text.replace(/\r\n/g, "\n");

const manifest = {
  kind: "marinara.personal-extension",
  version: 1,
  config: {
    name: "메시지 버튼 접기",
    version: "1.1.0",
    description:
      "메시지 아래 버튼을 맨 앞의 ☰ 하나로 접어요. ☰를 누르면 나머지 버튼이 이름과 함께 위로 하나씩 올라와요. 목록 끝의 '꺼낼 버튼 고르기'로 밖에 둘 버튼을 골라요. Marinara Desktop Win11 테마에도 들어 있으니, 테마를 쓰면 이 확장은 꺼 주세요.",
    runtime: "client",
    capabilities: ["full_page_access"],
    jsPaths: ["msgtray.js"],
  },
};
const files = {
  "manifest.json": `${JSON.stringify(manifest, null, 2)}\n`,
  "msgtray.js": lf(fs.readFileSync(path.join(ROOT, "msgtray.js"), "utf8")),
};

if (process.argv.includes("--check")) {
  const stale = Object.entries(files).filter(([name, text]) => {
    const file = path.join(DIR, name);
    return !fs.existsSync(file) || lf(fs.readFileSync(file, "utf8")) !== text;
  });
  if (stale.length) {
    console.error(`extensions/message-buttons is stale (${stale.map(([n]) => n).join(", ")}): run node tools/build-standalone.mjs`);
    process.exit(1);
  }
  console.log("ok");
} else {
  fs.mkdirSync(DIR, { recursive: true });
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(DIR, name), text);
  console.log("wrote extensions/message-buttons/");
}
