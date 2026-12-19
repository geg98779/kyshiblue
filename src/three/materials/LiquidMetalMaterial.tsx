"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sound } from "@/lib/sound";

const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/**
 * 液态金属 — Chrome Torus Knot
 *
 * 在 MeshStandardMaterial 上通过 onBeforeCompile 注入，保留 PBR 光照与环境反射：
 *   1. 呼吸位移：低频流动场沿法线缓慢推动顶点，表面像液体一样起伏；用解析梯度同步扰动法线，
 *      让高光跟着起伏流动
 *   2. 指针涟漪：把指针射线投影到雕塑局部坐标，以落点为圆心向外扩散一圈冰蓝光波，
 *      同时轻微推动顶点并倾斜法线
 *   3. 冰蓝边缘光：fresnel 驱动的 rim，让轮廓在深蓝黑背景上更锐利
 *
 * 流动场只用 sin / cos：simplex noise 这类依赖大量 swizzle 与整数取模的函数，
 * 在部分驱动的顶点阶段会被编译出错误结果，这里刻意不用。
 * 空间频率都远低于顶点间距（torus knot 约 0.05），位移幅度有上限，不会撕裂面片。
 */

const VERT_PARS = /* glsl */ `
uniform float uTime;
uniform float uAmp;
uniform vec3  uHit;
uniform float uHitStrength;
varying float vRipple;
varying vec3  vWorldNormal;
varying vec3  vViewDir;

const float RIPPLE_FREQ = 3.2;
const float RIPPLE_SPEED = 2.6;
const float RIPPLE_FALLOFF = 0.35;
const float RIPPLE_AMP = 0.045;

// 有机流动场：三层域扭曲正弦叠加，范围约 [-1, 1]
float liquidField(vec3 p, float t) {
  float a = p.x * 1.3 + t * 0.7 + sin(p.y * 1.1 - t * 0.5);
  float b = p.y * 1.7 - t * 0.6 + sin(p.z * 1.4 + t * 0.4);
  float c = p.z * 2.3 + t * 0.9;
  return 0.5 * sin(a) + 0.35 * sin(b) + 0.15 * sin(c);
}

// liquidField 的解析梯度
vec3 liquidGrad(vec3 p, float t) {
  float ca = cos(p.x * 1.3 + t * 0.7 + sin(p.y * 1.1 - t * 0.5));
  float cb = cos(p.y * 1.7 - t * 0.6 + sin(p.z * 1.4 + t * 0.4));
  float cc = cos(p.z * 2.3 + t * 0.9);
  return vec3(
    0.5 * ca * 1.3,
    0.5 * ca * cos(p.y * 1.1 - t * 0.5) * 1.1 + 0.35 * cb * 1.7,
    0.35 * cb * cos(p.z * 1.4 + t * 0.4) * 1.4 + 0.15 * cc * 2.3
  );
}

float rippleAt(vec3 p) {
  float d = length(p - uHit);
  return sin(d * RIPPLE_FREQ - uTime * RIPPLE_SPEED) * exp(-d * d * RIPPLE_FALLOFF) * uHitStrength;
}
`;

// 总高度场（呼吸 + 涟漪）的解析梯度 → 法线在切平面内倾斜
const VERT_NORMAL = /* glsl */ `
{
  vec3 nBase = normalize(normal);
  vec3 diff = position - uHit;
  float d = max(length(diff), 0.0001);
  vec3 dir = diff / d;
  float env = exp(-d * d * RIPPLE_FALLOFF);
  float ph = d * RIPPLE_FREQ - uTime * RIPPLE_SPEED;
  float dhdd = RIPPLE_AMP * uHitStrength * env * (cos(ph) * RIPPLE_FREQ - sin(ph) * 2.0 * d * RIPPLE_FALLOFF);
  vec3 grad = dir * dhdd + uAmp * liquidGrad(position, uTime);
  vec3 gradT = grad - nBase * dot(grad, nBase);
  objectNormal = normalize(objectNormal - gradT);
}
`;

const VERT_DISPLACE = /* glsl */ `
float breath = liquidField(position, uTime);
vRipple = rippleAt(position);
transformed = position + normalize(normal) * (breath * uAmp + vRipple * RIPPLE_AMP);
`;

const VERT_VARYINGS = /* glsl */ `
vWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
vViewDir = cameraPosition - (modelMatrix * vec4(transformed, 1.0)).xyz;
`;

const FRAG_PARS = /* glsl */ `
uniform vec3 uIce;
uniform vec3 uIndigo;
varying float vRipple;
varying vec3  vWorldNormal;
varying vec3  vViewDir;
`;

const FRAG_COLOR = /* glsl */ `
{
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(vViewDir);
  float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
  gl_FragColor.rgb += mix(uIndigo, uIce, fresnel) * fresnel * 0.5;
  gl_FragColor.rgb += uIce * max(vRipple, 0.0) * 0.85;
}
`;

export default function LiquidMetalMaterial({
  targetRef,
  amp = 0.06,
  ice = "#8BE9FF",
  indigo = "#6C7BFF",
}: {
  /** 挂载该材质的 mesh：用于把指针射线投影到雕塑局部坐标 */
  targetRef?: React.RefObject<THREE.Object3D>;
  /** 呼吸位移幅度；404 页用更大的值表现"扭曲" */
  amp?: number;
  ice?: string;
  indigo?: string;
}) {
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAmp: { value: amp },
      uHit: { value: new THREE.Vector3(0, 0, 9) },
      uHitStrength: { value: 0.3 },
      uIce: { value: new THREE.Color(ice) },
      uIndigo: { value: new THREE.Color(indigo) },
    }),
    [amp, ice, indigo]
  );

  const tools = useMemo(
    () => ({
      raycaster: new THREE.Raycaster(),
      center: new THREE.Vector3(),
      world: new THREE.Vector3(),
      inv: new THREE.Matrix4(),
      last: new THREE.Vector2(0, 0),
      scale: new THREE.Vector3(1, 1, 1),
      quat: new THREE.Quaternion(),
      axis: new THREE.Vector3(),
      strength: 0.3,
    }),
    []
  );

  const onBeforeCompile = useMemo(
    () => (shader: THREE.WebGLProgramParametersWithUniforms) => {
      Object.assign(shader.uniforms, uniforms);

      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${VERT_PARS}`)
        .replace("#include <defaultnormal_vertex>", `${VERT_NORMAL}\n#include <defaultnormal_vertex>`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n${VERT_DISPLACE}`)
        .replace("#include <worldpos_vertex>", `#include <worldpos_vertex>\n${VERT_VARYINGS}`);

      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${FRAG_PARS}`)
        .replace("#include <opaque_fragment>", `#include <opaque_fragment>\n${FRAG_COLOR}`);
    },
    [uniforms]
  );

  useFrame(({ clock, pointer, camera }, delta) => {
    uniforms.uTime.value = clock.getElapsedTime();

    // 指针离雕塑多近（1 = 在雕塑上，0 = 远离）：涟漪声只在雕塑附近出声
    let prox = 0;

    const obj = targetRef?.current;
    if (obj) {
      // 指针射线 → 雕塑中心所在深度 → 转回局部坐标，涟漪圆心跟着鼠标走在雕塑表面
      obj.getWorldPosition(tools.center);
      tools.raycaster.setFromCamera(pointer, camera);
      const { origin, direction } = tools.raycaster.ray;
      const dist = Math.max(tools.world.copy(tools.center).sub(origin).dot(direction), 0.001);
      tools.world.copy(origin).addScaledVector(direction, dist);
      tools.inv.copy(obj.matrixWorld).invert();
      uniforms.uHit.value.copy(tools.world).applyMatrix4(tools.inv);

      // 指针离雕塑多近（1 = 在雕塑上，0 = 远离）：涟漪声只在雕塑附近出声。
      // 环面结 (2,3) 的曲线在局部 xy 平面内：径向最远到 1.65 × 1.5，纵深 ±1.65 × 0.5，
      // 再加上管径 0.5；按世界朝向把这两段投影到屏幕的横 / 纵方向，得到一个随自转变化的椭圆。
      obj.getWorldScale(tools.scale);
      obj.getWorldQuaternion(tools.quat);
      // 某个局部轴在屏幕横 / 纵方向上的投影长度
      const project = (x: number, y: number, z: number, component: "x" | "y") =>
        Math.abs(tools.axis.set(x, y, z).applyQuaternion(tools.quat)[component]);
      const halfW = (2.475 * project(1, 0, 0, "x") + 0.825 * project(0, 0, 1, "x") + 0.5) * tools.scale.x;
      const halfH = (2.475 * project(0, 1, 0, "y") + 0.825 * project(0, 0, 1, "y") + 0.5) * tools.scale.y;
      const dx = (tools.world.x - tools.center.x) / Math.max(halfW, 0.001);
      const dy = (tools.world.y - tools.center.y) / Math.max(halfH, 0.001);
      prox = 1 - smoothstep(0.55, 1, Math.hypot(dx, dy));
    } else {
      uniforms.uHit.value.set(pointer.x * 2.2, pointer.y * 2.0, 0.4);
    }

    // 指针移动越快涟漪越强，静止后回落到"活着"的基线
    const speed = pointer.distanceTo(tools.last);
    tools.last.copy(pointer);
    tools.strength = THREE.MathUtils.lerp(tools.strength, Math.min(1, 0.3 + speed * 18), 0.06);
    uniforms.uHitStrength.value = tools.strength;

    // 涟漪声：强度乘以"离雕塑多近"，在页面空白处快速移动鼠标不会响；
    // 液滴看的是瞬时速度（NDC/秒），所以要把每帧位移除以帧时长
    const velocity = speed / Math.max(delta, 1 / 240);
    sound.ripple(tools.strength, prox, Math.min(delta, 0.1), velocity);
  });

  return (
    <meshStandardMaterial
      color="#D8D8DE"
      metalness={1}
      roughness={0.12}
      envMapIntensity={2.4}
      onBeforeCompile={onBeforeCompile}
    />
  );
}
