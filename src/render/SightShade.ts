import * as THREE from 'three'
import { VISION } from '../data/vision'
import type { GameState, Vec2 } from '../sim/state'
import { castSight } from '../sim/vision'

const RAYS = 720
const RANGE = 30

/**
 * Oscurece lo que el jugador no ve. Guarda cuántos metros se ven en cada
 * dirección y cada punto del mundo se compara con ese dato al pintarse.
 */
export class SightShade {
  private readonly distances = new Float32Array(RAYS)
  private readonly texture = new THREE.DataTexture(this.distances, RAYS, 1, THREE.RedFormat, THREE.FloatType)
  private readonly uniforms = {
    sightMap: { value: this.texture },
    sightViewer: { value: new THREE.Vector3() },
  }

  update(state: Readonly<GameState>, viewer: Vec2, facing: number): void {
    castSight(state, viewer, RANGE, this.distances)
    this.texture.needsUpdate = true
    this.uniforms.sightViewer.value.set(viewer.x, viewer.z, facing)
  }

  /** Hace que un material respete el cono de visión. */
  apply(material: THREE.Material): void {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vSight;')
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vec4 sightPosition = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            sightPosition = instanceMatrix * sightPosition;
          #endif
          vSight = (modelMatrix * sightPosition).xz;`,
        )
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec2 vSight;
          uniform highp sampler2D sightMap;
          uniform vec3 sightViewer;
          float sightRay(float index, float reach) {
            float limit = texelFetch(sightMap, ivec2(int(mod(index, ${RAYS}.0)), 0), 0).r;
            return 1.0 - smoothstep(limit + 0.3, limit + 0.5, reach);
          }
          float sightLight() {
            vec2 offset = vSight - sightViewer.xy;
            float reach = length(offset);
            float angle = atan(offset.x, offset.y);
            float ray = angle / 6.2831853 * ${RAYS}.0 + ${RAYS}.0 - 0.5;
            float open = mix(sightRay(floor(ray), reach), sightRay(floor(ray) + 1.0, reach), fract(ray));
            float turn = abs(mod(angle - sightViewer.z + 9.4247780, 6.2831853) - 3.1415927);
            float cone = 1.0 - smoothstep(${rad(VISION.halfAngleDegrees - 6)}, ${rad(VISION.halfAngleDegrees + 6)}, turn);
            float near = 1.0 - smoothstep(${(VISION.nearRadius - 0.6).toFixed(2)}, ${(VISION.nearRadius + 0.6).toFixed(2)}, reach);
            return mix(0.5, 1.0, open * max(cone, near));
          }`,
        )
        .replace('#include <fog_fragment>', 'gl_FragColor.rgb *= sightLight();\n#include <fog_fragment>')
    }
  }
}

const rad = (degrees: number): string => ((degrees * Math.PI) / 180).toFixed(4)
