import * as THREE from "three";
import { twoDToPlaneVertex } from "../utils/math.js";

export function createNavMeshBuilder(deps) {
  const {
    planes,
    objects,
    navMeshLines,
    navMeshPolys,
    NAV_MESH_ENABLED = true,
    NAV_TRIANGLE_AREA_EPS = 0.001,
    collectPlaneObstaclePolygons,
    polygonArea2D,
    triangleArea2D,
    triangleIntersectsAnyHole,
    triangulatePolygon,
    navMeshTriangles,
    navMeshDirtyRef,
    tmpNavPoint2D,
    tmpNavPlaneLocal,
    tmpNavWorldPoint
  } = deps;

  function planeVertexToNavPoint(vertex, target = tmpNavPoint2D) {
    if (!vertex) return null;
    target.x = vertex.x || 0;
    target.y = -(vertex.z || 0);
    return target;
  }

  function navPointToPlaneLocal(point, plane, target = tmpNavPlaneLocal) {
    if (!plane?.root || !point) return null;
    const vertex = twoDToPlaneVertex(point);
    target.set(vertex.x, -vertex.z, 0);
    return target;
  }

  function navPointToWorldOnPlane(point, plane, target = tmpNavWorldPoint) {
    if (!plane?.root || !point) return null;
    const local = navPointToPlaneLocal(point, plane, tmpNavPlaneLocal);
    plane.root.localToWorld(target.copy(local));
    return target;
  }

  function buildNavPolygonForPlane(plane) {
    const polygon = [];
    if (!plane?.polygon?.length) return polygon;
    plane.polygon.forEach(vertex => {
      if (!vertex) return;
      const navPoint = planeVertexToNavPoint(vertex, tmpNavPoint2D);
      polygon.push({ x: navPoint.x, y: navPoint.y });
    });
    return polygon;
  }

  function buildNavPolygonForObject(object) {
    if (!object?.polygon?.length) return null;
    const polygon = [];
    object.polygon.forEach(vertex => {
      if (!vertex) return;
      const navPoint = planeVertexToNavPoint(vertex, tmpNavPoint2D);
      polygon.push({ x: navPoint.x, y: navPoint.y });
    });
    return polygon;
  }

  function ensureCounterClockwisePolygon(points = []) {
    if (!points.length) return [];
    const area = polygonArea2D(points);
    if (area >= 0) {
      return points.map(pt => ({ x: pt.x, y: pt.y }));
    }
    const reversed = points.slice().reverse();
    return reversed.map(pt => ({ x: pt.x, y: pt.y }));
  }

  function ensureClockwisePolygon(points = []) {
    if (!points.length) return [];
    const area = polygonArea2D(points);
    if (area <= 0) {
      return points.map(pt => ({ x: pt.x, y: pt.y }));
    }
    const reversed = points.slice().reverse();
    return reversed.map(pt => ({ x: pt.x, y: pt.y }));
  }

  function triangulatePolygonWithHoles(outer = [], holes = []) {
    if (!outer?.length) return [];
    const contour = ensureCounterClockwisePolygon(outer).map(pt => new THREE.Vector2(pt.x, pt.y));
    const holeVectors = [];
    const combined = contour.slice();
    holes
      .filter(hole => hole && hole.length >= 3)
      .forEach(hole => {
        const holeVecs = ensureClockwisePolygon(hole).map(pt => new THREE.Vector2(pt.x, pt.y));
        holeVectors.push(holeVecs);
        combined.push(...holeVecs);
      });
    const triangles = THREE.ShapeUtils.triangulateShape(contour, holeVectors);
    return triangles.map(indices => indices.map(index => ({ x: combined[index].x, y: combined[index].y })));
  }

  function buildNavMeshAdjacency(triangles = []) {
    const adjacencyMap = new Map();
    function normalizeEdge(a, b) {
      if (a.x < b.x || (a.x === b.x && a.y <= b.y)) return `${a.x},${a.y}|${b.x},${b.y}`;
      return `${b.x},${b.y}|${a.x},${a.y}`;
    }
    triangles.forEach((tri, index) => {
      const entry = tri;
      entry.neighbors = entry.neighbors || [];
      const edges = [
        normalizeEdge(entry.vertices[0], entry.vertices[1]),
        normalizeEdge(entry.vertices[1], entry.vertices[2]),
        normalizeEdge(entry.vertices[2], entry.vertices[0])
      ];
      edges.forEach(edgeKey => {
        const list = adjacencyMap.get(edgeKey) || [];
        list.push(index);
        adjacencyMap.set(edgeKey, list);
      });
    });
    adjacencyMap.forEach(list => {
      if (list.length === 2) {
        const [aIdx, bIdx] = list;
        const a = triangles[aIdx];
        const b = triangles[bIdx];
        if (a && b && !a.neighbors.includes(b)) a.neighbors.push(b);
        if (a && b && !b.neighbors.includes(a)) b.neighbors.push(a);
      }
    });
  }

  function buildNavMesh() {
    const clearGroup = group => {
      group.children.slice().forEach(child => {
        child.geometry?.dispose?.();
        child.material?.dispose?.();
        group.remove(child);
      });
    };
    clearGroup(navMeshLines);
    clearGroup(navMeshPolys);
    navMeshTriangles.length = 0;
    navMeshDirtyRef.value = false;
    if (!NAV_MESH_ENABLED) return navMeshTriangles;

    console.log("[NavMesh] Build start", {
      planes: planes.map(p => ({
        id: p.id,
        name: p.name,
        verts: p.polygon?.length || 0
      }))
    });

    planes.forEach(plane => {
      const basePolygon = buildNavPolygonForPlane(plane);
      if (!basePolygon || basePolygon.length < 3) {
        console.warn("[NavMesh] Plane skipped (invalid polygon)", {
          planeId: plane?.id,
          name: plane?.name,
          polygon: basePolygon
        });
        return;
      }
      const polygon = ensureCounterClockwisePolygon(basePolygon);
      const rawObstacles = collectPlaneObstaclePolygons(plane, objects, buildNavPolygonForObject);
      const obstaclePolygons = rawObstacles
        .map(hole => ensureClockwisePolygon(hole))
        .filter(hole => hole && hole.length >= 3);

      let triangleList = null;
      let usedHoleTriangulation = false;
      try {
        console.log("[NavMesh] Triangulation start", {
          planeId: plane?.id,
          name: plane?.name,
          polygon,
          polygonArea: polygonArea2D(polygon),
          obstacles: obstaclePolygons.map(hole => ({
            points: hole,
            area: polygonArea2D(hole)
          }))
        });
        triangleList = triangulatePolygonWithHoles(polygon, obstaclePolygons);
        usedHoleTriangulation = !!triangleList?.length;
      } catch (error) {
        console.error("[NavMesh] Triangulation error", {
          planeId: plane?.id,
          name: plane?.name,
          polygon,
          obstacles: obstaclePolygons,
          polygonArea: polygonArea2D(polygon),
          error
        });
        triangleList = null;
      }

      if (!triangleList || !triangleList.length) {
        console.warn("[NavMesh] Hole triangulation failed, using outer polygon only", {
          planeId: plane?.id,
          name: plane?.name,
          polygon,
          obstacles: obstaclePolygons
        });
        try {
          const fallbackPolygon = ensureCounterClockwisePolygon(basePolygon);
          triangleList = triangulatePolygon(fallbackPolygon);
          console.debug("[NavMesh] Fallback triangulation result", {
            planeId: plane?.id,
            fallbackTriangles: triangleList?.length || 0,
            fallbackPolygon
          });
        } catch (fallbackError) {
          console.error("[NavMesh] Outer triangulation error", {
            planeId: plane?.id,
            name: plane?.name,
            error: fallbackError
          });
          triangleList = [];
        }
        usedHoleTriangulation = false;
      }

      console.log("[NavMesh] Triangulate result", {
        planeId: plane?.id,
        triangles: triangleList?.length || 0,
        polygon,
        obstacles: obstaclePolygons,
        triangleList
      });

      const effectiveObstacles = usedHoleTriangulation ? [] : obstaclePolygons;
      if (!triangleList || !triangleList.length) {
        console.warn("[NavMesh] No triangles generated", {
          planeId: plane?.id,
          name: plane?.name,
          polygon,
          obstacles: obstaclePolygons,
          area: polygonArea2D(polygon)
        });
        return;
      }

      triangleList.forEach(tri => {
        const area = triangleArea2D(tri);
        if (area <= NAV_TRIANGLE_AREA_EPS) return;
        const centroid = {
          x: (tri[0].x + tri[1].x + tri[2].x) / 3,
          y: (tri[0].y + tri[1].y + tri[2].y) / 3
        };
        const navVertices = tri.map(pt => ({ x: pt.x, y: pt.y }));
        if (triangleIntersectsAnyHole(navVertices, effectiveObstacles, centroid)) {
          return;
        }
        const worldVertices = navVertices.map(pt => {
          const world = navPointToWorldOnPlane({ x: pt.x, y: pt.y }, plane, new THREE.Vector3());
          return world ? world.clone() : new THREE.Vector3();
        });
        const triEntry = {
          id: navMeshTriangles.length + 1,
          plane,
          vertices: navVertices,
          worldVertices,
          centroid,
          neighbors: []
        };
        navMeshTriangles.push(triEntry);
        const triGeometry = new THREE.BufferGeometry().setFromPoints([
          worldVertices[0],
          worldVertices[1],
          worldVertices[2],
          worldVertices[0]
        ]);
        const triMaterial = new THREE.LineBasicMaterial({
          color: 0x00ffea,
          transparent: true,
          opacity: 0.35,
          depthWrite: false,
          depthTest: false
        });
        const triLine = new THREE.Line(triGeometry, triMaterial);
        navMeshLines.add(triLine);
        const filledGeometry = new THREE.BufferGeometry().setFromPoints([
          worldVertices[0],
          worldVertices[1],
          worldVertices[2]
        ]);
        filledGeometry.setIndex([0, 1, 2]);
        const filledMaterial = new THREE.MeshBasicMaterial({
          color: 0x00ffea,
          transparent: true,
          opacity: 0.15,
          side: THREE.DoubleSide,
          depthWrite: false,
          depthTest: false
        });
        const triMesh = new THREE.Mesh(filledGeometry, filledMaterial);
        navMeshPolys.add(triMesh);
      });
    });

    console.log("[NavMesh] Debug objects summary", {
      lineSegments: navMeshLines.children.length,
      filledPolys: navMeshPolys.children.length
    });
    buildNavMeshAdjacency(navMeshTriangles);
    return navMeshTriangles;
  }

  return {
    buildNavMesh,
    buildNavMeshAdjacency,
    navPointToWorldOnPlane,
    navPointToPlaneLocal,
    planeVertexToNavPoint,
    buildNavPolygonForPlane,
    buildNavPolygonForObject,
    ensureCounterClockwisePolygon,
    ensureClockwisePolygon,
    triangulatePolygonWithHoles
  };
}
