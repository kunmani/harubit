"""손금 모델이 받는 사진 크기를 512에서 384로 줄인다(계산이 약 두 배 빨라진다).

    pip install onnx numpy
    python scripts/shrink-palm-model.py student_fp16.onnx public/vision/palm_lines.onnx

원본: https://github.com/samuelwbarber/palm-line-reader (models/student_fp16.onnx)
모델 안에 512를 기준으로 박힌 숫자만 바꾸며, 배운 값(가중치)은 그대로다.
"""
import sys

import numpy as np
import onnx
from onnx import numpy_helper

SIZE = 384
SCALE = SIZE / 512
SIDES = {128, 64, 32, 16}  # 단계마다의 가로·세로
LENGTHS = {16384, 4096, 1024, 256}  # 위 값의 제곱


def main(source: str, target: str) -> None:
    model = onnx.load(source)
    graph = model.graph
    constants = {n.output[0]: n.attribute[0].t for n in graph.node if n.op_type == "Constant"}
    tensors = {**{t.name: t for t in graph.initializer}, **constants}

    def replace(tensor, values):
        new = numpy_helper.from_array(np.array(values, dtype=np.int64))
        new.name = tensor.name
        tensor.CopyFrom(new)

    # 1) 모양 바꾸기에 쓰는 숫자
    for name in {n.input[1] for n in graph.node if n.op_type == "Reshape"}:
        if name not in tensors:
            continue
        v = numpy_helper.to_array(tensors[name]).tolist()
        if len(v) == 4 and v[2] == v[3] and v[2] in SIDES:
            v[2] = v[3] = int(v[2] * SCALE)
        elif len(v) in (3, 4) and v[1] in LENGTHS and v[-1] != -1:
            v[1] = int(v[1] * SCALE * SCALE)
        replace(tensors[name], v)

    # 2) 키우기(Resize)의 목표 크기
    joined = {i for n in graph.node if n.op_type == "Concat" for i in n.input}
    for name, tensor in constants.items():
        if name in joined and tensor.data_type == onnx.TensorProto.INT64:
            v = numpy_helper.to_array(tensor).tolist()
            if isinstance(v, list) and len(v) == 2 and v[0] == v[1] and v[0] >= 16:
                replace(tensor, [int(v[0] * SCALE)] * 2)

    # 3) 이어 붙일 때 쓰는 빈 자리(두께 0)
    for tensor in tensors.values():
        if len(tensor.dims) == 4 and tensor.dims[1] == 0:
            tensor.dims[2] = int(tensor.dims[2] * SCALE)
            tensor.dims[3] = int(tensor.dims[3] * SCALE)

    for value in (graph.input[0], graph.output[0]):
        dims = value.type.tensor_type.shape.dim
        dims[2].dim_value = dims[3].dim_value = SIZE
    del graph.value_info[:]
    onnx.save(model, target)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
