import * as T from 'three'
import { clamp, mix, rand, height } from './mountain.js'

// Fixed-rate emission is independent of draw frequency. A grain or puff keeps
// travelling from the point where the edge ejected it, even through a reversal.
export function powder(scene, focus) {
  const count = 1152
  const g = new T.BufferGeometry()
  function attr(name, n) {
    const buffer = new T.BufferAttribute(new Float32Array(n * count), n)
    buffer.setUsage(T.DynamicDrawUsage)
    g.setAttribute(name, buffer)
    return buffer
  }
  const pos = attr('position', 3),
    velocity = attr('velocity', 3),
    info = attr('info', 4)
  const uniforms = {
    clock: { value: 0 },
    heightPx: { value: 0 },
    focus: { value: focus },
    tint: { value: new T.Color() },
  }
  const m = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
    uniform float clock,heightPx;
    uniform vec4 focus;
    attribute vec3 velocity;
    attribute vec4 info;
    varying float opacity,haze,seed;
    void main(){
      float t=clock-info.x;
      float life=t/max(.001,info.y);
      haze=step(.1,info.z);
      seed=fract(info.w*71.);
      vec3 point=position+velocity*t;
      point.y-=mix(4.905,1.48,haze)*t*t;
      vec4 eye=viewMatrix*vec4(point,1.);
      float dist=-eye.z;
      float alpha=smoothstep(.9,2.85,dist)*(1.-smoothstep(.21,1.,life));
      vec3 centre=(viewMatrix*vec4(focus.xyz,1.)).xyz;
      float gap=length(eye.xy-centre.xy*dist/max(.1,-centre.z));
      alpha*=mix(.12,1.,smoothstep(.27,.94,gap));
      opacity=alpha*info.w;
      gl_Position=projectionMatrix*eye;
      float size=info.z*(1.+2.3*haze*life);
      gl_PointSize=clamp(.5*heightPx*projectionMatrix[1][1]*size/max(.2,dist),1.,mix(6.,168.,haze));
      if(t<0.||life>=1.||opacity<.003)gl_Position=vec4(2.,2.,2.,1.);
    }`,
    fragmentShader: `
    varying float opacity,haze,seed;
    uniform vec3 tint;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      q.x+=q.y*(seed-.5)*.5;
      float radius=length(q*vec2(1.,1.16+seed*.5));
      float edge=1.-smoothstep(.15,1.,radius);
      float mist=pow(max(0.,1.-dot(q,q)),2.6)*(.81+.19*sin(6.*q.x+seed*21.)*cos(7.*q.y));
      gl_FragColor=vec4(tint,opacity*mix(edge,mist,haze));
      #include <colorspace_fragment>
    }`,
  })
  const pts = new T.Points(g, m)
  pts.frustumCulled = false
  scene.add(pts)
  const day = new T.Color(0xe2edf9),
    pink = new T.Color(0xf4d9d0)
  let cursor = 0,
    last,
    tick = 0
  function emit(p, x, s, age) {
    if (p.air || p.ride || p.rail >= 0) return
    const speed = clamp(p.speed / 14),
      soft = p.kind === 3 ? 1 - 0.68 * p.pack : 0
    const load = p.load ?? p.edge
    const shear = clamp(
      0.55 * Math.abs(load) + 0.25 * Math.abs(p.edge) + 0.4 * Math.abs(load - p.edge) + p.brake,
    )
    const impulse = clamp(0.9 * p.impact + 0.38 * Number(p.fall > 0))
    const power = clamp((0.046 + 0.36 * soft + 0.56 * shear + impulse) * speed + 0.33 * p.impact)
    const amount = power * [0.72, 0.42, 0.69, 1][p.kind]
    const volume = amount * 23
    const n = Math.floor(volume + rand(tick * 51))
    if (!n) return
    const dir = p.fall ? Math.atan2(p.vx || 0, p.vs || 0.01) : p.dir
    const dx = Math.sin(dir),
      ds = Math.cos(dir)
    const floor = height(x, s)
    for (let j = 0; j < n; j++) {
      const i = cursor++ % count,
        k = tick * 361 + j * 13
      const mist = j % 4 === 0 && p.kind !== 1
      const weight = rand(k + 1),
        loft = rand(k + 2),
        spray = rand(k + 3)
      const outside = clamp(0.5 - 0.44 * load - 0.27 * p.edge + 0.27 * p.brake, 0.04, 0.96)
      const side = rand(k + 4) < outside ? 1 : -1
      const along = 0.13 + weight * 0.58
      const across = side * (0.12 + spray * 0.16)
      const lat = side * (0.38 + spray * (1.45 + shear * 4.2 + soft + impulse * 3.1))
      const forward = p.speed * (mist ? 0.21 : 0.38) * weight - 0.72
      const up =
        (mist ? 0.14 : 0.48) +
        loft * (0.6 + soft * 1.39 + shear * 1.65 + impulse * 2.4) * (mist ? 0.52 : 1)
      pos.setXYZ(
        i,
        x - along * dx + across * ds,
        floor + 0.07 - along * Math.tan(p.pitch),
        -s + along * ds + across * dx,
      )
      velocity.setXYZ(
        i,
        forward * dx + lat * ds,
        up + forward * Math.tan(p.pitch),
        -forward * ds + lat * dx,
      )
      info.setXYZW(
        i,
        age,
        mist ? 0.55 + 0.37 * loft : 0.29 + 0.4 * loft,
        mist ? 0.29 + weight * 0.46 : 0.009 + 0.029 * weight ** 2,
        mist ? 0.054 + power * 0.082 : 0.31 + 0.52 * rand(k + 7),
      )
    }
  }
  return (p, sh, dusk, snap) => {
    const now = p.age
    if (
      snap ||
      !last ||
      now < last.age ||
      now - last.age > 0.25 ||
      Math.hypot(p.x - last.x, p.s - last.s) > 10
    ) {
      tick = Math.floor(now * 60)
      cursor = 0
      last = { age: now, x: p.x, s: p.s }
    }
    const prev = cursor
    while (tick <= now * 60) {
      const at = tick / 60
      const f = clamp((at - last.age) / (now - last.age || 1))
      emit(p, mix(last.x, p.x, f), mix(last.s, p.s, f), at)
      tick++
    }
    last = { age: now, x: p.x, s: p.s }
    if (cursor !== prev) pos.needsUpdate = velocity.needsUpdate = info.needsUpdate = true
    g.setDrawRange(0, Math.min(count, cursor))
    uniforms.clock.value = now
    uniforms.heightPx.value = sh
    uniforms.tint.value.copy(day).lerp(pink, dusk * 0.72)
  }
}
