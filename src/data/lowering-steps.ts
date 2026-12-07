/**
 * 「分步 IR」标签页的内容。
 *
 * 一页一个 key（就是 MDX 里的 <LoweringTabs id="..." />），
 * 每一步是一段真实的 IR 形状 + 一句说明。
 * 想改文案或加一步，只动这个文件即可，不用碰组件。
 */

export interface LoweringStep {
  /** 标签页上的短名 */
  label: string;
  /** 这一步的 IR */
  code: string;
  /** 这一步发生了什么 */
  note?: string;
}

export const loweringSteps: Record<string, LoweringStep[]> = {
  linalg: [
    {
      label: 'generic',
      note: '一个 matmul 就是一个 generic：索引映射声明每个操作数怎么由 (m, n, k) 算出，iterator_types 声明 k 是归约。',
      code: `#map_a = affine_map<(m, n, k) -> (m, k)>
#map_b = affine_map<(m, n, k) -> (k, n)>
#map_c = affine_map<(m, n, k) -> (m, n)>

%0 = linalg.generic {
    indexing_maps = [#map_a, #map_b, #map_c],
    iterator_types = ["parallel", "parallel", "reduction"]}
  ins(%A, %B : tensor<64x32xf32>, tensor<32x16xf32>)
  outs(%C : tensor<64x16xf32>) {
^bb0(%a: f32, %b: f32, %c: f32):
  %p = arith.mulf %a, %b : f32
  %s = arith.addf %c, %p : f32
  linalg.yield %s : f32
} -> tensor<64x16xf32>`,
    },
    {
      label: 'tiled',
      note: 'tile 之后，每个操作数变成 extract_slice 出来的子张量，形状由索引映射算出来（不是猜），算完再 insert_slice 写回。',
      code: `// tile_sizes = [16, 16]，省略外层循环
%tile = tensor.extract_slice %C[%i, %j] [16, 16] [1, 1]
    : tensor<64x16xf32> to tensor<16x16xf32>

%acc = linalg.generic {
    indexing_maps = [#map_a, #map_b, #map_c],
    iterator_types = ["parallel", "parallel", "reduction"]}
  ins(%a_tile, %b_tile : tensor<16x32xf32>, tensor<32x16xf32>)
  outs(%tile : tensor<16x16xf32>) { ... }

%next = tensor.insert_slice %acc into %C[%i, %j] [16, 16] [1, 1]
    : tensor<16x16xf32> into tensor<64x16xf32>`,
    },
    {
      label: 'loops',
      note: '-convert-linalg-to-loops 之后：结构信息全部还回去，只剩 scf.for 和标量访存。这一步之后就没有 tiling 可言了。',
      code: `scf.for %i = %c0 to %c64 step %c1 {
  scf.for %j = %c0 to %c16 step %c1 {
    scf.for %k = %c0 to %c32 step %c1 {
      %a = memref.load %A[%i, %k] : memref<64x32xf32>
      %b = memref.load %B[%k, %j] : memref<32x16xf32>
      %c = memref.load %C[%i, %j] : memref<64x16xf32>
      %p = arith.mulf %a, %b : f32
      %s = arith.addf %c, %p : f32
      memref.store %s, %C[%i, %j] : memref<64x16xf32>
    }
  }
}`,
    },
  ],

  vector: [
    {
      label: 'linalg',
      note: '向量化的起点是 linalg：索引映射和迭代类型已经把「哪些维是并行」写清楚了。',
      code: `%0 = linalg.generic {
    indexing_maps = [#map_a, #map_b, #map_c],
    iterator_types = ["parallel", "parallel", "reduction"]}
  ins(%A, %B : memref<4x8xf32>, memref<8x16xf32>)
  outs(%C : memref<4x16xf32>) { ... }`,
    },
    {
      label: 'vector',
      note: 'transform.structured.vectorize 之后：内存只剩两个出入口，计算变成 contract——语义还是矩阵乘，而不是某条指令。',
      code: `%a = vector.transfer_read %A[%c0, %c0], %f0
    : memref<4x8xf32>, vector<4x8xf32>
%b = vector.transfer_read %B[%c0, %c0], %f0
    : memref<8x16xf32>, vector<8x16xf32>
%c = vector.transfer_read %C[%c0, %c0], %f0
    : memref<4x16xf32>, vector<4x16xf32>

%r = vector.contract {
    indexing_maps = [#map_a, #map_b, #map_c],
    iterator_types = ["parallel", "parallel", "reduction"]}
  %a, %b, %c : vector<4x8xf32>, vector<8x16xf32> into vector<4x16xf32>

vector.transfer_write %r, %C[%c0, %c0] : vector<4x16xf32>, memref<4x16xf32>`,
    },
    {
      label: 'llvm',
      note: '-convert-vector-to-llvm 之后：contract 拆成沿 k 的多次 FMA，2D 向量被拆到能塞进寄存器的形状。',
      code: `// vector<4x16xf32> 先被拆成 4 个 vector<16xf32>
%acc = llvm.mlir.undef : vector<16xf32>
%acc1 = llvm.intr.fmuladd(%a, %b, %acc) : vector<16xf32>
...
// 最后落到目标指令：vfmadd231ps
llvm.store %acc4, %ptr : vector<16xf32>, !llvm.ptr`,
    },
  ],
};
