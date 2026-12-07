import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

/**
 * 内容按语言放在子目录里：
 *   src/content/passes/zh/mem2reg.mdx  → /passes/mem2reg/
 *   src/content/passes/en/mem2reg.mdx  → /en/passes/mem2reg/
 * 文件名（id 最后一段）在两种语言之间必须一致，上一篇 / 下一篇和语言选择器靠它配对。
 */
const passSchema = z.object({
  /** pass 的正式名字，显示为标题，如 mem2reg */
  title: z.string(),
  /** 当前语言的短名，一行解释，如「内存到寄存器提升」/ “Memory to register promotion” */
  subtitle: z.string(),
  /** 卡片与 meta description 用的一句话 */
  summary: z.string(),
  category: z.enum(['dataflow', 'scalar', 'loop', 'interproc', 'vectorize', 'codegen']),
  difficulty: z.number().int().min(1).max(3),
  /** ready 才会生成页面；draft 只存在于草稿分支 */
  status: z.enum(['ready', 'draft']).default('ready'),
  order: z.number().default(100),
  /** 该 pass 出现在哪些优化级别里 */
  stage: z.array(z.enum(['-O0', '-O1', '-O2', '-O3', '-Os'])).default([]),
  /**
   * 封面图：scripts/gen-covers.mjs 按统一版式生成的 SVG，路径固定为 covers/<slug>.svg。
   * 必填——新增一篇 pass 就必须有一张同版式的封面，否则构建直接失败。
   */
  cover: z.string(),
  tags: z.array(z.string()).default([]),
  /** src/demos/registry.ts 里的演示 id */
  demo: z.string().optional(),
  /** src/data/cfg-samples.ts 里的示例 id，用于在页面上画控制流图 */
  cfg: z.string().optional(),
  /** LLVM 源码路径，如 llvm/lib/Transforms/Utils/Mem2Reg.cpp */
  source: z.string().optional(),
  updated: z.coerce.date().optional(),
});

const passes = defineCollection({
  loader: glob({ base: './src/content/passes', pattern: '**/*.{md,mdx}' }),
  schema: passSchema,
});

/**
 * IR PGO 的采样点不是 pass，单独用一个集合：
 *   src/content/pgo/zh/basic-block.mdx  → /pgo/basic-block/
 *   src/content/pgo/en/basic-block.mdx  → /en/pgo/basic-block/
 * 结构化的事实（采样什么、写成什么、喂给谁）在 src/data/pgo.ts；
 * 这里只放正文与每页自己的标题、摘要、排序。
 */
const pgoSchema = z.object({
  /** 采样点的标识符，如 function-entry */
  title: z.string(),
  /** 当前语言的短名，如「函数入口计数」 */
  subtitle: z.string(),
  /** 列表与 meta description 用的一句话 */
  summary: z.string(),
  status: z.enum(['ready', 'draft']).default('ready'),
  order: z.number().default(100),
  /** LLVM 源码路径，页面底部给出固定 commit 的链接 */
  source: z.string().optional(),
  updated: z.coerce.date().optional(),
});

const pgo = defineCollection({
  loader: glob({ base: './src/content/pgo', pattern: '**/*.{md,mdx}' }),
  schema: pgoSchema,
});

/**
 * MLIR 版块与 LLVM pass 分开：它讲的是另一套基础设施，
 *   src/content/mlir/zh/overview.mdx → /mlir/overview/
 *   src/content/mlir/en/overview.mdx → /en/mlir/overview/
 */
const mlirSchema = z.object({
  /** 页面标识，如 MLIR、Module Splitting */
  title: z.string(),
  /** 当前语言的短名，如「多级 IR 与方言」 */
  subtitle: z.string(),
  /** 列表与 meta description 用的一句话 */
  summary: z.string(),
  status: z.enum(['ready', 'draft']).default('ready'),
  order: z.number().default(100),
  /** llvm-project 内的源码路径；下游实现留空，在正文里给链接 */
  source: z.string().optional(),
  /** 封面图，与 pass 页同一版式；由 scripts/gen-covers.mjs 生成 */
  cover: z.string(),
  /** 这一页的资料来源：官方文档 / 设计文档 / 论文，页尾统一渲染成链接列表 */
  sources: z
    .array(
      z.object({
        label: z.string(),
        href: z.string(),
      }),
    )
    .default([]),
  updated: z.coerce.date().optional(),
});

const mlir = defineCollection({
  loader: glob({ base: './src/content/mlir', pattern: '**/*.{md,mdx}' }),
  schema: mlirSchema,
});

/**
 * IREE 版块：运行时与编译器如何规划设备内存，
 *   src/content/iree/zh/memory-planning.mdx → /iree/memory-planning/
 *   src/content/iree/en/memory-planning.mdx → /en/iree/memory-planning/
 */
const ireeSchema = z.object({
  /** 页面标识，如 Memory Planning */
  title: z.string(),
  /** 当前语言的短名，如「张量 offset 与 ringbuffer」 */
  subtitle: z.string(),
  /** 列表与 meta description 用的一句话 */
  summary: z.string(),
  status: z.enum(['ready', 'draft']).default('ready'),
  order: z.number().default(100),
  /** 相关源码路径（下游仓库），正文里给固定链接 */
  source: z.string().optional(),
  /** 封面图，与 pass 页同一版式；由 scripts/gen-covers.mjs 生成 */
  cover: z.string(),
  updated: z.coerce.date().optional(),
});

const iree = defineCollection({
  loader: glob({ base: './src/content/iree', pattern: '**/*.{md,mdx}' }),
  schema: ireeSchema,
});

/**
 * Planning 版块：把张量生命周期变成地址（经典 DSA 理论 → 编译器静态规划 → 运行时复用），
 *   src/content/planning/zh/overview.mdx → /planning/overview/
 *   src/content/planning/en/overview.mdx → /en/planning/overview/
 */
const planningSchema = z.object({
  /** 页面标识，如 DSA Theory */
  title: z.string(),
  /** 当前语言的短名，如「存储分配的近似比链条」 */
  subtitle: z.string(),
  /** 列表与 meta description 用的一句话 */
  summary: z.string(),
  status: z.enum(['ready', 'draft']).default('ready'),
  order: z.number().default(100),
  /** 封面图，与 pass 页同一版式；由 scripts/gen-covers.mjs 生成 */
  cover: z.string(),
  /** 这一页的主要资料来源：论文 / 文档 / 仓库，页尾统一渲染成链接列表 */
  sources: z
    .array(
      z.object({
        label: z.string(),
        href: z.string(),
      }),
    )
    .default([]),
  updated: z.coerce.date().optional(),
});

const planning = defineCollection({
  loader: glob({ base: './src/content/planning', pattern: '**/*.{md,mdx}' }),
  schema: planningSchema,
});

/**
 * Matrix Graph 版块：图即稀疏矩阵、半环即算法策略，
 *   src/content/mgraph/zh/overview.mdx → /mgraph/overview/
 */
const mgraphSchema = z.object({
  /** 页面标识，如 GraphBLAS */
  title: z.string(),
  /** 当前语言的短名 */
  subtitle: z.string(),
  /** 列表与 meta description 用的一句话 */
  summary: z.string(),
  status: z.enum(['ready', 'draft']).default('ready'),
  order: z.number().default(100),
  /** upstream 实现文件（LAGraph / GraphBLAS 仓库内的路径） */
  source: z.string().optional(),
  /** 封面图，与 pass 页同一版式；由 scripts/gen-covers.mjs 生成 */
  cover: z.string(),
  /** 资料来源：规范、论文、仓库 */
  sources: z
    .array(
      z.object({
        label: z.string(),
        href: z.string(),
      }),
    )
    .default([]),
  updated: z.coerce.date().optional(),
});

const mgraph = defineCollection({
  loader: glob({ base: './src/content/mgraph', pattern: '**/*.{md,mdx}' }),
  schema: mgraphSchema,
});

export const collections = { passes, pgo, mlir, iree, planning, mgraph };