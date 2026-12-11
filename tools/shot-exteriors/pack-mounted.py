"""Package the client exporter’s mounted display meshes and the vehicle socket catalogue."""
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import argparse
import json
import struct
from PIL import Image


def pack_model(directory, name):
    doc = json.loads((directory / (name + '.gltf')).read_bytes())
    source, = doc['buffers']
    binary = bytearray((directory / source.pop('uri')).read_bytes())
    for image in doc.get('images', []):
        with Image.open(directory / image.pop('uri')) as texture:
            texture.thumbnail((512, 512), Image.Resampling.LANCZOS)
            stream = BytesIO()
            texture.save(stream, 'WEBP', quality=90, method=4)
        binary.extend(bytes(-len(binary) % 4))
        data = stream.getvalue()
        image.update(bufferView=len(doc['bufferViews']), mimeType='image/webp')
        doc['bufferViews'].append(dict(buffer=0, byteOffset=len(binary), byteLength=len(data)))
        binary.extend(data)
    for texture in doc.get('textures', []):
        texture['extensions'] = {'EXT_texture_webp': {'source': texture.pop('source')}}
    if doc.get('textures'):
        doc['extensionsUsed'] = doc['extensionsRequired'] = ['EXT_texture_webp']
    source['byteLength'] = len(binary)
    binary.extend(bytes(-len(binary) % 4))
    header = json.dumps(doc, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    return (struct.pack('<4sIIII', b'glTF', 2, 28 + len(header) + len(binary), len(header), 0x4e4f534a)
            + header + struct.pack('<I4s', len(binary), b'BIN\0') + binary)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('plan', type=Path)
    parser.add_argument('models', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    plan = json.loads(args.plan.read_bytes())
    args.output.mkdir(parents=True, exist_ok=True)
    names = {}
    for model in sorted({model for groups in plan.values() for model in groups}):
        blob = pack_model(args.models / model, model)
        filename = f'{model}-{sha256(blob).hexdigest()[:12]}.glb'
        (args.output / filename).write_bytes(blob)
        names[model] = filename
    table = {uid: {names[model]: placements for model, placements in groups.items()} for uid, groups in plan.items()}
    (args.output / 'index.json').write_text(json.dumps(table, separators=(',', ':'))+'\n', encoding='utf8')
    print(f'{len(table)} vehicles, {len(names)} mounted models, {sum(len(v) for g in table.values() for v in g.values())} sockets.')


if __name__ == '__main__':
    main()
