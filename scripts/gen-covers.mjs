#!/usr/bin/env node
/**
 * PassAtlas 封面生成器。
 *
 * 每篇内容（pass 页与 MLIR 页）一张同版式封面：同一画布、同一栅格、同一套字号与
 * 颜色令牌，只有内容字段不同。版式只写在这一个文件里，所以「一致性」是可验证的：
 * 改版式就重跑，全站封面一起变。
 *
 *   npm run covers        # 生成 public/covers/*.svg
 *
 * 新增一篇 pass 时 frontmatter 必须写 cover: covers/<slug>.svg，否则这里直接报错。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const SANS = "-apple-system, BlinkMacSystemFont, PingFang SC, Noto Sans SC, sans-serif";

// 与 src/styles/tokens.css 同一批色值：封面和页面是同一张纸。
const PAPER = "#f7f3ea";
const SURFACE = "#fffdf8";
const INK = "#15181e";
const MUTED = "#5c6472";
const FAINT = "#66707f";
const LINE = "#e2dacb";
const LINE_STRONG = "#cabfab";
const ACCENT = "#8f3406";

const CATEGORY = {
  dataflow: { color: "#a9500a", label: "DATAFLOW & MEMORY" },
  scalar: { color: "#0d6e66", label: "SCALAR" },
  loop: { color: "#6330c4", label: "LOOP" },
  interproc: { color: "#ad1036", label: "INTERPROCEDURAL" },
  vectorize: { color: "#0a5f8f", label: "VECTORIZE" },
  codegen: { color: "#43506a", label: "MACHINE IR" },
};

/**
 * 主题版块：不是 pass，没有 -O 级别，轨道画成一条概念链。
 * 每个版块一个色相，同版块内所有封面共用；active 为空表示展示整条链、不点亮环节。
 */
const TOPIC_SECTIONS = [
  {
    dir: "src/content/mlir",
    prefix: "mlir-",
    color: "#43506a",
    label: "MLIR",
    footer: "llvm-project · mlir-opt",
    specs: {
      overview: {
        rail: chain(["linalg", "tensor", "bufferize", "memref", "vector", "LLVM"]),
        active: [],
        caption: "LOWERING CHAIN",
        chip: "mlir-opt input.mlir --canonicalize --cse",
      },
      linalg: {
        rail: chain(["tensor", "generic", "tile", "fuse"]),
        active: [],
        caption: "LINALG SHAPE",
        chip: "mlir-opt --convert-linalg-to-loops",
      },
      memref: {
        rail: chain(["base", "offset", "sizes", "strides"]),
        active: [],
        caption: "MEMREF LAYOUT",
        chip: "mlir-opt --expand-strided-metadata",
      },
      affine: {
        rail: chain(["bounds", "dependence", "fuse", "tile"]),
        active: [],
        caption: "AFFINE ANALYSIS",
        chip: "mlir-opt --lower-affine",
      },
      scf: {
        rail: chain(["for", "forall", "while", "cf"]),
        active: [],
        caption: "SCF SHAPES",
        chip: "mlir-opt --convert-scf-to-cf",
      },
      vector: {
        rail: chain(["transfer", "contract", "mask", "llvm"]),
        active: [],
        caption: "VECTOR LADDER",
        chip: "mlir-opt --convert-vector-to-llvm",
      },
      "module-splitting": {
        rail: chain(["weights", "resources", "constants", ".so"]),
        active: [],
        caption: "SPLIT CHAIN",
        chip: "mlir-opt --lower-constants-separately",
      },
      bufferize: {
        rail: chain(["tensor", "bufferize", "memref", "vector", "LLVM"]),
        active: ["bufferize"],
        caption: "LOWERING CHAIN",
        chip: "mlir-opt --one-shot-bufferize",
      },
    },
  },
  {
    dir: "src/content/planning",
    prefix: "planning-",
    color: "#4c6b3c",
    label: "MEMORY PLANNING",
    footer: "memory planning · systems",
    specs: {
      overview: {
        rail: chain(["lifetime", "plan", "address", "reuse"]),
        active: [],
        caption: "PLANNING CHAIN",
        chip: "P ≤ H* ≤ H",
      },
      dsa: {
        rail: chain(["requests", "placement", "peak"]),
        active: [],
        caption: "APPROXIMATION CHAIN",
        chip: "4 → 2+ε",
      },
      static: {
        rail: chain(["graph", "lifetime", "offset", "arena"]),
        active: [],
        caption: "STATIC PIPELINE",
        chip: "offset @ compile time",
      },
      arena: {
        rail: chain(["roots", "arena", "views", "certificate"]),
        active: [],
        caption: "CERTIFICATE CHAIN",
        chip: "H = P",
      },
      runtime: {
        rail: chain(["stream", "ringbuffer", "frontier"]),
        active: [],
        caption: "RUNTIME REUSE",
        chip: "ringbuffer · death frontier",
      },
      systems: {
        rail: chain(["hardware", "planner", "contract"]),
        active: [],
        caption: "SYSTEM LAYERS",
        chip: "LATTICE · +12.1% makespan",
      },
      "kv-cache": {
        rail: chain(["context", "blocks", "table", "reuse"]),
        active: [],
        caption: "CACHE LAYOUT",
        chip: "block table → reuse",
      },
      lattice: {
        rail: chain(["MPAS", "DLR", "CPE"]),
        active: [],
        caption: "LATTICE STAGES",
        chip: "36,399 ownership violations",
      },
      constants: {
        rail: chain(["weights", "modules", "load"]),
        active: [],
        caption: "CONSTANT PATH",
        chip: "500 MB per module",
      },
      bench: {
        rail: chain(["A", "B", "C"]),
        active: [],
        caption: "PEAK DECOMPOSITION",
        chip: "−64.86% from A→B",
      },
      "reading-map": {
        rail: chain(["survey", "algorithm", "industry", "gaps"]),
        active: [],
        caption: "READING LAYERS",
        chip: "15 papers · 4 gaps",
      },
    },
  },
  {
    dir: "src/content/mgraph",
    prefix: "mgraph-",
    color: "#1f5e63",
    label: "MATRIX GRAPH",
    footer: "graphblas · lagraph",
    specs: {
      overview: {
        rail: chain(["graph", "matrix", "semiring", "algorithm"]),
        active: [],
        caption: "GRAPH AS MATRIX",
        chip: "A = E_startᵀ ⊗ E_end",
      },
      semiring: {
        rail: chain(["⊗", "⊕", "r(s,t)"]),
        active: [],
        caption: "SEMIRING CHOICE",
        chip: "min.+ → SSSP",
      },
      lagraph: {
        rail: chain(["GraphBLAS", "LAGraph", "application"]),
        active: [],
        caption: "ALGORITHM LAYER",
        chip: "LAGraph_TriangleCount",
      },
      compiler: {
        rail: chain(["IR", "graph", "SpGEMM", "analysis"]),
        active: [],
        caption: "ANALYSIS AS SPGEMM",
        chip: "LAGraph_CFL_reachability",
      },
      coloring: {
        rail: chain(["live ranges", "IG", "MIS", "colors"]),
        active: [],
        caption: "COLOURING PATH",
        chip: "LAGraph_coloring_MIS",
      },
    },
  },
  {
    dir: "src/content/iree",
    prefix: "iree-",
    color: "#3a3f7a",
    label: "IREE",
    footer: "iree · runtime",
    specs: {
      "memory-planning": {
        rail: chain(["tensor", "offset", "ringbuffer"]),
        active: [],
        caption: "BUFFER LAYOUT",
        chip: "tensor → offset → ringbuffer",
      },
      "flow-dialect": {
        rail: chain(["dispatch", "flow", "stream", "hal"]),
        active: [],
        caption: "IREE DIALECTS",
        chip: "flow → stream → hal",
      },
      "dispatch-mechanism": {
        rail: chain(["vm", "dispatch", "hal"]),
        active: [],
        caption: "DISPATCH PATH",
        chip: "vm.call → dispatch → hal",
      },
      "stream-dialect": {
        rail: chain(["flow", "stream", "hal", "vm"]),
        active: [],
        caption: "IREE DIALECTS",
        chip: "stream.cmd → hal",
      },
    },
  },
];


// 注册名和页面 slug 不同的两个 pass（见 src/lib/passes.ts）。
const PASS_ALIAS = { inliner: "inline", "sample-profile-inline": "sample-profile" };

const STAGES = ["-O0", "-O1", "-O2", "-O3", "-Os"].map((key) => ({
  key,
  label: key.replace(/^-O/, "O"),
}));

function chain(items) {
  return items.map((key) => ({ key, label: key }));
}

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseFrontmatter(text, file) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!match) throw new Error("no frontmatter: " + file);
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const pair = /^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/.exec(line);
    if (!pair) continue;
    const key = pair[1];
    let value = pair[2].trim();
    if (value.startsWith("[")) {
      value = value
        .slice(1, -1)
        .split(",")
        .map((item) => item.trim().replace(/^[\x27"]|[\x27"]$/g, ""))
        .filter(Boolean);
    } else {
      value = value.replace(/^[\x27"]|[\x27"]$/g, "");
    }
    data[key] = value;
  }
  return data;
}

function readEntries(dir) {
  const full = path.join(root, dir, "zh");
  return fs
    .readdirSync(full)
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => ({
      slug: file.replace(/\.mdx$/, ""),
      data: parseFrontmatter(fs.readFileSync(path.join(full, file), "utf8"), file),
    }));
}

function asciiTags(tags) {
  const list = Array.isArray(tags) ? tags : [];
  return list.filter((tag) => /^[\x20-\x7e]+$/.test(tag));
}

function titleSize(title) {
  return Math.max(30, Math.min(64, Math.floor(820 / (title.length * 0.6))));
}

function svg(spec) {
  const out = [];
  const push = (line) => out.push(line);
  const fig = String(spec.index).padStart(2, "0") + " / " + String(spec.total).padStart(2, "0");
  const step = spec.rail.length > 1 ? (1136 - 64) / (spec.rail.length - 1) : 0;
  const xAt = (i) => Math.round(64 + step * i);
  const chipWidth = Math.round(44 + spec.chip.length * 10);
  const activeIdx = spec.rail
    .map((item, i) => (spec.active.includes(item.key) ? i : -1))
    .filter((i) => i >= 0);

  push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630" role="img" aria-label="' + esc(spec.title) + '">');
  push('  <defs>');
  push('    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">');
  push('      <circle cx="20" cy="20" r="1" fill="#15181e" opacity="0.07"/>');
  push('    </pattern>');
  push('  </defs>');
  push('  <rect width="1200" height="630" fill="' + PAPER + '"/>');
  push('  <rect width="1200" height="630" fill="url(#grid)"/>');
  push('  <rect x="24" y="24" width="1152" height="582" rx="18" fill="none" stroke="' + LINE + '" stroke-width="1.5"/>');

  // 图号水印：给版面纵深，不压标题
  push('  <text x="1136" y="262" text-anchor="end" font-family="' + MONO + '" font-size="150" font-weight="600" fill="' + spec.color + '" opacity="0.07">' + String(spec.index).padStart(2, "0") + '</text>');

  // 眉标：站点名 + 图号 + 分类
  push('  <rect x="64" y="88" width="12" height="12" rx="3" fill="' + spec.color + '"/>');
  push('  <text x="88" y="100" font-family="' + MONO + '" font-size="12.5" letter-spacing="2.4" fill="' + FAINT + '">PASSATLAS · FIG. ' + fig + '</text>');
  push('  <text x="1136" y="100" text-anchor="end" font-family="' + MONO + '" font-size="12.5" letter-spacing="2.4" fill="' + spec.color + '">' + esc(spec.label) + '</text>');

  // 标题与标签
  push('  <text x="64" y="200" font-family="' + MONO + '" font-size="' + titleSize(spec.title) + '" font-weight="600" letter-spacing="-1" fill="' + INK + '">' + esc(spec.title) + '</text>');
  if (spec.tags.length > 0) {
    push('  <text x="64" y="240" font-family="' + SANS + '" font-size="19" fill="' + MUTED + '">' + esc(spec.tags.slice(0, 3).join("  ·  ")) + '</text>');
  }

  // 刊头横线：把标题区与轨道区分开
  push('  <line x1="64" y1="272" x2="1136" y2="272" stroke="' + LINE + '"/>');

  // 轨道：LLVM pass 是 -O 级别，MLIR 页是下降链
  push('  <text x="64" y="336" font-family="' + MONO + '" font-size="11" letter-spacing="2.2" fill="' + FAINT + '">' + esc(spec.caption) + '</text>');
  push('  <line x1="64" y1="368" x2="1136" y2="368" stroke="' + LINE + '" stroke-width="2"/>');
  if (activeIdx.length > 1) {
    const from = xAt(activeIdx[0]);
    const to = xAt(activeIdx[activeIdx.length - 1]);
    push('  <line x1="' + from + '" y1="368" x2="' + to + '" y2="368" stroke="' + spec.color + '" stroke-width="2.5"/>');
  }
  spec.rail.forEach((item, i) => {
    const cx = xAt(i);
    const on = spec.active.includes(item.key);
    push(
      '  <circle cx="' + cx + '" cy="368" r="' + (on ? 8 : 5) + '" fill="' +
        (on ? spec.color : PAPER) + '" stroke="' + (on ? PAPER : LINE_STRONG) + '" stroke-width="' +
        (on ? 3 : 2) + '"/>',
    );
    push(
      '  <text x="' + cx + '" y="400" text-anchor="middle" font-family="' + MONO + '" font-size="13.5" fill="' +
        (on ? INK : FAINT) + '">' + esc(item.label) + '</text>',
    );
  });

  // 命令行：可以直接复制粘贴的那种
  push('  <rect x="64" y="466" width="' + chipWidth + '" height="48" rx="10" fill="' + SURFACE + '" stroke="' + LINE + '"/>');
  push('  <text x="86" y="497" font-family="' + MONO + '" font-size="16" fill="' + ACCENT + '">' + esc(spec.chip) + '</text>');

  push('  <line x1="64" y1="560" x2="1136" y2="560" stroke="' + LINE + '"/>');
  push('  <text x="64" y="586" font-family="' + MONO + '" font-size="12" letter-spacing="1" fill="' + FAINT + '">' + esc(spec.footer) + '</text>');
  push('  <text x="1136" y="586" text-anchor="end" font-family="' + MONO + '" font-size="12" letter-spacing="1" fill="' + FAINT + '">herrcai0907.github.io/passatlas</text>');
  push("</svg>");
  return out.join("\n") + "\n";
}

// ---- pass 页 ----
const passEntries = readEntries("src/content/passes").sort(
  (a, b) => Number(a.data.order) - Number(b.data.order),
);

const targets = [];
const seen = new Set();
for (const [index, entry] of passEntries.entries()) {
  const category = CATEGORY[entry.data.category];
  if (!category) throw new Error("unknown category: " + entry.slug);
  const expected = "covers/" + entry.slug + ".svg";
  if (entry.data.cover !== expected) {
    throw new Error(entry.slug + ": frontmatter cover must be " + expected + ", got " + entry.data.cover);
  }
  if (seen.has(expected)) throw new Error("duplicate cover path: " + expected);
  seen.add(expected);
  const name = PASS_ALIAS[entry.slug] || entry.slug;
  targets.push({
    file: path.join(root, "public", expected),
    spec: {
      index: index + 1,
      total: passEntries.length,
      title: entry.data.title,
      tags: asciiTags(entry.data.tags),
      label: category.label,
      color: category.color,
      rail: STAGES,
      active: Array.isArray(entry.data.stage) ? entry.data.stage : [],
      caption: "OPTIMISATION LEVEL",
      chip: "opt -passes=" + name,
      footer: "LLVM 23.1.4 · opt",
    },
  });
}

// ---- 主题版块：MLIR / 内存规划 / IREE ----
for (const section of TOPIC_SECTIONS) {
  const entries = readEntries(section.dir).sort(
    (a, b) => Number(a.data.order) - Number(b.data.order),
  );
  for (const [index, entry] of entries.entries()) {
    const spec = section.specs[entry.slug];
    if (!spec) throw new Error("no cover spec for " + section.dir + "/" + entry.slug);
    const expected = "covers/" + section.prefix + entry.slug + ".svg";
    if (entry.data.cover !== expected) {
      throw new Error(
        entry.slug + ": frontmatter cover must be " + expected + ", got " + entry.data.cover,
      );
    }
    if (seen.has(expected)) throw new Error("duplicate cover path: " + expected);
    seen.add(expected);
    targets.push({
      file: path.join(root, "public", expected),
      spec: {
        index: index + 1,
        total: entries.length,
        title: entry.data.title,
        tags: [],
        label: section.label,
        color: section.color,
        rail: spec.rail,
        active: spec.active,
        caption: spec.caption,
        chip: spec.chip,
        footer: section.footer,
      },
    });
  }
}

for (const target of targets) {
  fs.mkdirSync(path.dirname(target.file), { recursive: true });
  fs.writeFileSync(target.file, svg(target.spec));
}

// 清掉没有对应内容的旧封面，避免 public/covers 里留孤儿文件
const written = new Set(targets.map((target) => path.resolve(target.file)));
for (const file of fs.readdirSync(path.join(root, "public/covers"))) {
  if (!file.endsWith(".svg")) continue;
  const full = path.join(root, "public/covers", file);
  if (!written.has(path.resolve(full))) {
    fs.unlinkSync(full);
    console.log("removed stale", path.relative(root, full));
  }
}
console.log(targets.length + " covers");