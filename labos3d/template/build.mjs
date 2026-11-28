// node build.mjs <labDir>   (labDir contains src/main.js, shell.html, lab.json {"title":...,"out":"..."})
import { build } from "esbuild";
import fs from "fs"; import path from "path";
const dir = path.resolve(process.argv[2] || ".");
const cfg = JSON.parse(fs.readFileSync(path.join(dir, "lab.json"), "utf8"));
const r = await build({ entryPoints: [path.join(dir, "src/main.js")], bundle: true, format: "iife", minify: true,
  write: false, nodePaths: [path.resolve(import.meta.dirname, "node_modules")], legalComments: "eof" });
const js = r.outputFiles[0].text.replace(/<\/script/gi, "<\/script");
let html = fs.readFileSync(path.join(dir, "shell.html"), "utf8").replace("{{TITLE}}", cfg.title);
html = html.replace("<script>/*APP*/</script>", () => "<script>" + js + "</script>");
const out = path.join(dir, cfg.out || "index.html"); fs.writeFileSync(out, html);
console.log("built", out, (html.length / 1024).toFixed(0) + " KB");
