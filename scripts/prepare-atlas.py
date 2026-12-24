"""Prepare the simplified, display-only Australian state outlines, offline.

Pass the Natural Earth 5.1.1 1:10m Admin 1 ZIP as the only argument.
https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_admin_1_states_provinces.zip
No boundaries are used to infer institutions, locations or eligibility.
"""
import hashlib
import json
from pathlib import Path
import struct
import sys
from zipfile import ZipFile

DIGEST = "efc59726337323058f9446210adc96673179cd344e053666ee3d28cb58ba2b05"
REGIONS = "WA NT QLD SA NSW VIC TAS ACT".split()


def dbf_codes(data):
    header, width = struct.unpack_from("<HH", data, 8)
    offset = 1  # first byte is the deletion flag
    for i in range(32, header - 1, 32):
        size = data[i + 16]
        if data[i:i + 11].rstrip(b"\0") == b"iso_3166_2":
            break
        offset += size
    else:
        raise ValueError("Missing region code column")
    for row in range(header, len(data) - width + 1, width):
        field = data[row + offset:row + offset + size]
        yield field.rstrip(b"\0 ").decode("ascii").removeprefix("AU-")


def shape_rings(data, start):
    geometry = struct.unpack_from("<i", data, start)[0]
    if geometry != 5:
        raise ValueError("Expected Polygon")
    parts, points = struct.unpack_from("<ii", data, start + 36)
    offsets = list(struct.unpack_from(f"<{parts}i", data, start + 44)) + [points]
    base = start + 44 + parts * 4
    for first, last in zip(offsets, offsets[1:]):
        yield list(struct.iter_unpack("<dd", data[base + first*16:base + last*16]))


def simplify(points, eps):
    # Douglas-Peucker, in geographic degrees, for a small schematic map.
    ax, ay = points[0]
    dx, dy = points[-1][0] - ax, points[-1][1] - ay
    length = dx*dx + dy*dy
    far, split = eps*eps, None
    for i, (x, y) in enumerate(points[1:-1], 1):
        t = max(0, min(1, ((x-ax)*dx + (y-ay)*dy) / length)) if length else 0
        d2 = (x-ax-dx*t)**2 + (y-ay-dy*t)**2
        if d2 > far:
            far, split = d2, i
    if split is None:
        return [points[0], points[-1]]
    return simplify(points[:split+1], eps)[:-1] + simplify(points[split:], eps)


def collect(archive):
    if hashlib.sha256(archive.read_bytes()).hexdigest() != DIGEST:
        raise ValueError("Expected the Natural Earth 5.1.1 state boundaries ZIP")
    rings = {k: [] for k in REGIONS}
    with ZipFile(archive) as z:
        prefix = "ne_10m_admin_1_states_provinces."
        shp = z.read(prefix + "shp")
        pos = 100
        for code in dbf_codes(z.read(prefix + "dbf")):
            words = struct.unpack_from(">i", shp, pos + 4)[0]
            if code in rings:
                for ring in shape_rings(shp, pos+8):
                    area = sum(x*b - a*y for (x,y),(a,b) in zip(ring,ring[1:])) / 2
                    if area < -0.05 and 110 < ring[0][0] < 155 and ring[0][1] > -45:
                        polygon = simplify(ring, .022 if code == 'ACT' else .075)
                        coords = [round(v*100) for xy in polygon[:-1] for v in xy]
                        if len(coords) >= 6:
                            rings[code].append(coords)
            pos += 8 + 2*words
        assert pos == len(shp) and all(rings.values())
    return rings


if __name__ == "__main__":
    data = collect(Path(sys.argv[1]))
    out = Path(__file__).resolve().parents[1] / "src" / "australia.json"
    out.write_text(json.dumps(data, separators=(",",":"))+"\n", encoding="utf8")
    print("Polygons by region", {k: len(v) for k,v in data.items()}, out.stat().st_size, "bytes")

