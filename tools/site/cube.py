"""A 3×3 cube that follows the real rules, and flat pictures of it. The same as cube.js."""

import math

INK = "#132f4d"
DIM = "#c6d6e2"
FACES = [
    ((0, 1, 0), "#ffffff"), ((0, -1, 0), "#ffcd00"),
    ((0, 0, 1), "#58cc02"), ((0, 0, -1), "#15a9f5"),
    ((1, 0, 0), "#ff5154"), ((-1, 0, 0), "#ff9600"),
]  # fmt: skip
AXES = {"R": (1, 0, 0), "L": (-1, 0, 0), "U": (0, 1, 0), "D": (0, -1, 0), "F": (0, 0, 1), "B": (0, 0, -1)}
WHOLE = {"x": AXES["R"], "y": AXES["U"], "z": AXES["F"]}


def dot(a, b):
    return sum(m * n for m, n in zip(a, b))


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def add(*parts):
    return tuple(sum(v[i] * k for v, k in parts) for i in range(3))


def spin(v, axis, angle):
    return add((v, math.cos(angle)), (cross(axis, v), math.sin(angle)), (axis, dot(axis, v) * (1 - math.cos(angle))))


def where(name):
    """The position of a piece by the sides it touches, such as UFR."""
    return add(*((AXES[side], 1) for side in name))


class Cube:
    def __init__(self, moves=""):
        around = (-1, 0, 1)
        self.pieces = [
            {"at": at, "stickers": {n: color for n, color in FACES if dot(n, at) == 1}}
            for at in ((x, y, z) for x in around for y in around for z in around)
            if any(at)
        ]
        self.turn(moves)

    @staticmethod
    def parse(move):
        axis = AXES.get(move[0]) or WHOLE[move[0]]
        quarters = {"": 1, "'": -1, "2": 2}[move[1:]]
        return axis, -quarters * math.pi / 2, lambda at: move[0] in WHOLE or dot(at, axis) == 1

    def turn(self, moves):
        for move in moves.split():
            axis, angle, moved = self.parse(move)
            place = lambda v: tuple(round(n) for n in spin(v, axis, angle))
            for piece in self.pieces:
                if moved(piece["at"]):
                    piece["at"] = place(piece["at"])
                    piece["stickers"] = {place(n): color for n, color in piece["stickers"].items()}
        return self

    def color(self, piece, side):
        """The color a piece, such as UF, shows on a side."""
        return next(p for p in self.pieces if p["at"] == where(piece))["stickers"][AXES[side]]

    def solved(self):
        return all(len({p["stickers"][n] for p in self.pieces if n in p["stickers"]}) == 1 for n in AXES.values())

    def draw(self, only=None, move=None, progress=0, scale=50):
        """SVG of the cube. Pieces outside `only` are gray. `move` is shown part of the way, with an arrow."""
        yaw, pitch = 0.75, 0.6
        eye = (math.sin(yaw) * math.cos(pitch), math.sin(pitch), math.cos(yaw) * math.cos(pitch))
        right = (math.cos(yaw), 0, -math.sin(yaw))
        up = cross(eye, right)
        point = lambda v: (dot(v, right) * scale, -dot(v, up) * scale)
        text = lambda p: " ".join(f"{n:.1f}".removesuffix(".0") for n in p)
        axis, angle, moved = self.parse(move or "U")
        lit = None if only is None else {where(name) for name in only.split()}

        layer = lambda p: dot(p["at"], axis) * (1 if dot(axis, eye) > 0 else -1)
        place_for = lambda p: (lambda v: spin(v, axis, angle * progress)) if progress and moved(p["at"]) else (lambda v: v)
        svg = []
        for piece in sorted(self.pieces, key=lambda p: (layer(p), dot(place_for(p)(p["at"]), eye))):
            place = place_for(piece)
            for normal, _ in FACES:
                out = place(normal)
                if dot(out, eye) < 0.001:
                    continue
                u = place((normal[1], normal[2], normal[0]))
                v = cross(out, u)
                middle = add((place(piece["at"]), 1), (out, 0.5))
                quad = lambda size: [
                    point(add((middle, 1), (u, a * size), (v, b * size))) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))
                ]
                svg.append(
                    f'<path fill="{INK}" stroke="{INK}" stroke-width="{scale * 0.09:g}" stroke-linejoin="round" '
                    f'd="M{"L".join(map(text, quad(0.5)))}Z"/>'
                )
                color = piece["stickers"].get(normal)
                if not color:
                    continue
                corners = quad(0.42)
                near = lambda a, b: text((a[0] + (b[0] - a[0]) * 0.2, a[1] + (b[1] - a[1]) * 0.2))
                path = "".join(
                    f"{'L' if i else 'M'}{near(c, corners[i - 1])}Q{text(c)} {near(c, corners[(i + 1) % 4])}"
                    for i, c in enumerate(corners)
                )
                svg.append(f'<path fill="{color if lit is None or piece["at"] in lit else DIM}" d="{path}Z"/>')
        if move:
            svg.append(self._arrow(axis, angle, eye, point, text))
        return (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-125 -130 250 260" width="250" height="260">'
            + "".join(svg)
            + "</svg>\n"
        )

    @staticmethod
    def _arrow(axis, angle, eye, point, text):
        # An arc around the turning side, on the half that faces the viewer.
        facing = add((eye, 1), (axis, -dot(axis, eye)))
        length = math.sqrt(dot(facing, facing))
        facing = tuple(n / length for n in facing)
        way = math.copysign(1, angle)
        arc = [point(add((spin(facing, axis, way * (i / 20 - 0.5) * 1.5), 2.05), (axis, 1.15))) for i in range(21)]
        (ax, ay), (bx, by) = arc[-3], arc[-1]
        size = math.hypot(bx - ax, by - ay)
        dx, dy = (bx - ax) / size, (by - ay) / size
        head = [(bx - 17 * dx + s * 17 * dy, by - 17 * dy - s * 17 * dx) for s in (-1, 1)]
        d = f"M{'L'.join(map(text, arc))}M{text(head[0])}L{text(arc[-1])}L{text(head[1])}"
        line = f'<path fill="none" stroke-linecap="round" stroke-linejoin="round" d="{d}"'
        return f'{line} stroke="#fff" stroke-width="17"/>{line} stroke="#087fe3" stroke-width="9"/>'
