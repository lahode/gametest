// Runtime helpers for navmesh usage (ensure build, caching, debug exports)

export function createNavMeshRuntime(deps) {
  const { triangles, navMeshDirtyRef, buildNavMesh, navMeshLines, navMeshPolys, planes, THREE, customPlanes, NAV_MESH_ENABLED } = deps;
  let navMeshBuildId = 0;

  function invalidateNavMesh() {
    navMeshDirtyRef.value = true;
  }

  function ensureNavMeshBuilt() {
    if (!NAV_MESH_ENABLED) {
      triangles.length = 0;
      return triangles;
    }
    if (navMeshDirtyRef.value || !triangles.length) {
      triangles.length = 0;
      const result = buildNavMesh();
      navMeshBuildId += 1;
      return result;
    }
    return triangles;
  }

  function exposeDebug(windowObj = window) {
    if (typeof windowObj === "undefined") return;
    windowObj.__dumpNavMeshPlane = planeId => {
      const target = Number(planeId);
      const result = triangles
        .filter(tri => !Number.isFinite(target) || tri.plane?.id === target)
        .map(tri => ({
          id: tri.id,
          planeId: tri.plane?.id,
          vertices: tri.worldVertices?.map(v => ({ x: v.x, y: v.y, z: v.z }))
        }));
      console.log("[NavMesh] dump", result);
      return result;
    };
    windowObj.__rebuildNavMesh = () => {
      navMeshDirtyRef.value = true;
      const result = buildNavMesh();
      if (!result.length) {
        console.warn("[NavMesh] Rebuild produced no triangles", {
          planes: customPlanes.map(p => ({
            id: p.id,
            name: p.name,
            verts: p.polygon?.length || 0
          }))
        });
      } else {
        console.info("[NavMesh] rebuilt", result.length, "triangles");
      }
      return result;
    };
  }

  return {
    invalidateNavMesh,
    ensureNavMeshBuilt,
    exposeDebug
  };
}
