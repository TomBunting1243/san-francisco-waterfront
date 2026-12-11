"""Reapply verified pavement contacts after packing the public Walk spans.

python3 scripts/import-walk-envelopes.py [--input original.json] [--output new.json]

With no output, check against the bundled JSON without writing. Heights are
resolved on the original mesh before registration. This finalizer only adjusts
the low bound of a proven cell. It never admits another station or triangle.
"""
import argparse
import base64
from hashlib import sha256
import json
from pathlib import Path
import struct
import zlib

ROOT = Path(__file__).resolve().parents[1]
ATLAS = ROOT / 'public/data/embarcadero-walk.json'
LEDGER = ROOT / 'references/walk-envelopes.json'


def digest(data):
    return sha256(data).hexdigest()


def local_faces(faces, contacts, first, step):
    # Order-independent. Include every bounding box touching any changed
    # cell plus sole reach. Any local change needs a fresh mesh comparison.
    boxes = [(first+row*step-.0015, s*step-.0015,
              first+(row+1)*step+.0015, (s+1)*step+.0015)
             for row, s in contacts]
    keep = []
    for n in range(0, len(faces), 36):
        v = struct.unpack_from('<9f', faces, n)
        x, z = v[::3], v[2::3]
        a, b, c, d = min(x), min(z), max(x), max(z)
        if any(x0 <= c and x1 >= a and z0 <= d and z1 >= b for x0,z0,x1,z1 in boxes):
            keep.append(faces[n:n+36])
    return digest(b''.join(sorted(keep)))


def encode_spans(spans, count, contacts):
    # Split the original run only at a changed station. Preserve all other
    # boundaries even when two consecutive records happen to become equal.
    result = bytearray()
    seen = set()
    cursor = 0
    rows = {}
    for pos in sorted(contacts):
        rows.setdefault(pos[0], []).append(pos)
    for row in range(count):
        n, = struct.unpack_from('<H', spans, cursor)
        cursor += 2
        if row not in rows:
            result += spans[cursor-2:cursor+8*n]
            cursor += 8*n
            continue
        pieces = []
        for _ in range(n):
            start, length, low, high = struct.unpack_from('<hHhh', spans, cursor)
            cursor += 8
            end = start + length
            for pos in rows[row]:
                s = pos[1]
                if not start <= s < end:
                    continue
                old, new, ceiling = contacts[pos]
                if low not in (old, new) or high != ceiling or not new < old or high - new >= 205:
                    raise ValueError(f'Unexpected altitude range at {pos}')
                if s > start:
                    pieces.append((start, s-start, low, high))
                pieces.append((s, 1, new, high))
                start = s + 1
                if pos in seen:
                    raise ValueError(f'Overlapping public spans at {pos}')
                seen.add(pos)
            if start < end:
                pieces.append((start, end-start, low, high))
        result += struct.pack('<H', len(pieces))
        for values in pieces:
            result += struct.pack('<hHhh', *values)
    if cursor != len(spans) or seen != set(contacts):
        raise ValueError('Missing public station or bad Walk offset')
    return result


def finalize(body, offset, first, step, count, ledger=None):
    registration = ledger if ledger is not None else json.loads(LEDGER.read_bytes())
    if [first, step, count] != registration['grid'] or offset > len(body) or (len(body)-offset) % 36:
        raise ValueError('Unexpected Walk grid or triangle stride')
    spans, faces = body[:offset], body[offset:]
    contacts = {(p['row'], p['station']): (p['from'], p['to'], p['high'])
                for p in registration['contacts']}
    if not contacts or len(contacts) != len(registration['contacts']):
        raise ValueError('Empty or duplicate contact registration')
    if local_faces(faces, contacts, first, step) != registration['localFaces']:
        raise ValueError('Recheck packed surfaces and body clearance')
    previous = digest(spans)
    accepted = {registration['inputSpans'], registration['outputSpans']}
    if 'intermediateSpans' in registration:
        accepted.add(registration['intermediateSpans'])
    if previous not in accepted:
        raise ValueError('Review the new public mask and altitude spans')
    amended = encode_spans(spans, count, contacts)
    if digest(amended) != registration['outputSpans']:
        raise ValueError('Unexpected contact changes')
    return amended + faces, len(amended)


def correct(source, ledger=None):
    a = json.loads(source)
    raw = zlib.decompress(base64.b64decode(a['data'], validate=True))
    new, offset = finalize(raw, a['faceOffset'], a['first'], a['step'], a['count'], ledger)
    if new == raw:
        return source
    a['faceOffset'] = offset
    a['data'] = base64.b64encode(zlib.compress(new, 9)).decode()
    return (json.dumps(a, separators=(',', ':')) + '\n').encode()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, default=ATLAS)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    result = correct(args.input.read_bytes())
    if args.output:
        args.output.write_bytes(result)
    elif result != ATLAS.read_bytes():
        raise SystemExit('Rebuild the bundled Walk atlas')
    print(digest(result), len(result), 'bytes')
