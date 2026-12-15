import type { GeomEntity, Point } from "@/lib/pdf/types";

type Bounds = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

export function geometryBounds(geometry: GeomEntity[]): Bounds | null {
  const linePoints = geometry.flatMap(linePointsOf);
  return boundsOf(keepPlan(linePoints));
}

function linePointsOf(entity: GeomEntity): Point[] {
  if (entity.kind === "line") {
    return [entity.a, entity.b];
  }
  if (entity.kind === "polyline") {
    return entity.points;
  }
  return [];
}

function keepPlan(points: Point[]) {
  let current = points;
  for (let pass = 0; pass < 4; pass += 1) {
    const next = dropDistantSide(current);
    if (next.length === current.length) {
      return current;
    }
    current = next;
  }
  return current;
}

function dropDistantSide(points: Point[]) {
  if (points.length < 4) {
    return points;
  }
  const box = boundsOf(points);
  if (!box) {
    return points;
  }
  const xSpan = box.maxX - box.minX;
  const ySpan = box.maxY - box.minY;
  const axis: "x" | "y" = xSpan >= ySpan ? "x" : "y";
  const span = Math.max(xSpan, ySpan);
  const sorted = [...points].sort((a, b) => a[axis] - b[axis]);
  let gap = 0;
  let at = -1;
  for (let i = 1; i < sorted.length; i += 1) {
    const size = sorted[i][axis] - sorted[i - 1][axis];
    if (size > gap) {
      gap = size;
      at = i;
    }
  }
  if (at < 0 || gap < span * 0.35) {
    return points;
  }
  const left = sorted.slice(0, at);
  const right = sorted.slice(at);
  if (left.length * 2 >= points.length && right.length * 2 >= points.length) {
    return points;
  }
  const minority = left.length <= right.length ? left : right;
  const majority = left.length <= right.length ? right : left;
  if (minority.length > Math.max(2, majority.length * 0.15)) {
    return points;
  }
  return majority;
}

function boundsOf(points: Point[]): Bounds | null {
  if (!points.length) {
    return null;
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
      continue;
    }
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  if (!Number.isFinite(minX)) {
    return null;
  }
  return { minX, minY, maxX, maxY };
}
