/* Hellcat Drive — hollow metal. An exhaust's end is an open tube, and a tube drawn from the outside only shows as half a
   pipe: look into it and the far wall isn't there. Every bare metal part of a vehicle is drawn on its inside as well, sooty
   and dull there, so whatever's open - tailpipes, stacks, headers, roll bars - has a wall all the way round and a dark
   bore. */
(function (root) {
  'use strict';
  const METAL = /polish|chrome|header|steel|^alu|cast|rust|^ti$|brass|copper|pipe|exhaust|silver|iron|zinc|spring/i, NOT = /glass|lens|lamp|mirror|screen|decal|livery/i;
  const wanted = (n, m) => m.isMeshStandardMaterial && !m.transparent && !m.alphaTest && !NOT.test(n) && (METAL.test(n) || (!n && m.metalness > 0.5));
  function lay(THREE, m) {
    if (m.userData.hollow || m.side !== THREE.FrontSide) return; m.userData.hollow = true;
    m.side = THREE.DoubleSide; if (m.shadowSide === null || m.shadowSide === undefined) m.shadowSide = THREE.BackSide;          // (its shadow as before)
    const was = m.onBeforeCompile, key = m.customProgramCacheKey;
    m.onBeforeCompile = function (sh, r) {
      was.call(this, sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
  if (!gl_FrontFacing) { diffuseColor.rgb = diffuseColor.rgb * 0.1 + 0.004; roughnessFactor = 0.92; metalnessFactor *= 0.15; }`)
        .replace('#include <opaque_fragment>', `if (!gl_FrontFacing) outgoingLight *= 0.3;
#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = function () { return key.call(this) + '|hollow'; }; m.needsUpdate = true;
  }
  function dress(THREE, model) {
    const M = model.materials || {}, seen = new Set();
    for (const n in M) if (M[n] && M[n].isMaterial) { seen.add(M[n]); if (wanted(n, M[n])) lay(THREE, M[n]); }
    model.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && !seen.has(m)) { seen.add(m); if (wanted('', m)) lay(THREE, m); } });
    return model;
  }
  root.HCHollow = { dress };
})(typeof self !== 'undefined' ? self : this);
