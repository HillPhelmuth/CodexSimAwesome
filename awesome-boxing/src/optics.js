import * as T from 'three'

// Separate the stands from the ring optically. A small HDR buffer keeps
// subpixel bulbs bright while a disk-shaped aperture defocuses the gallery.
// The near geometry retains hardware MSAA, and never bleeds into the blur.
export function auditorium(renderer, ring) {
  const background = new T.Scene()
  background.background = new T.Color(0x090c12)
  background.fog = new T.FogExp2(0x131a22, 0.048)
  const ambient = new T.HemisphereLight(0xfff6f3, 0x9398a9, 1.91)
  const overhead = new T.DirectionalLight(0xffeede, 2.1)
  overhead.position.set(0, 5, -2)
  background.add(ambient, overhead)
  const target = new T.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType,
  })
  const aperture = new T.Vector2()
  const screen = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { gallery: { value: target.texture }, aperture: { value: aperture } },
      depthWrite: false,
      vertexShader: `
      varying vec2 pixel;
      void main(){
        pixel=uv;
        gl_Position=vec4(position.xy,1.,1.);
      }`,
      fragmentShader: `
      uniform sampler2D gallery;
      uniform vec2 aperture;
      varying vec2 pixel;
      void main(){
        vec3 light=texture2D(gallery,pixel).rgb;
        vec2 r=vec2(.28,0.);
        for(int i=0;i<20;i++){
          light+=texture2D(gallery,pixel+aperture*r).rgb;
          r=mat2(-.73737,.67549,-.67549,-.73737)*r*1.068;
        }
        vec2 offset=pixel-.5;
        light*= (1.-dot(offset,offset)*.95)/21.;
        gl_FragColor=vec4(light,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  )
  screen.frustumCulled = false
  screen.renderOrder = 100
  ring.add(screen)
  // Subtle lens falloff and fine grain apply to the broadcast picture only.
  const film = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      transparent: true,
      vertexShader: screen.material.vertexShader,
      fragmentShader: `
      varying vec2 pixel;
      void main(){
        vec2 q=pixel-.5;
        float fall=smoothstep(.075,.52,dot(q,q));
        vec3 p=fract(vec3(gl_FragCoord.xyx)*.1031);
        p+=dot(p,p.yzx+33.33);
        float grain=fract((p.x+p.y)*p.z);
        gl_FragColor=vec4(vec3(.02,.027,.042)+.011*grain,.24*fall+.026*grain);
      }`,
    }),
  )
  film.renderOrder = 900
  film.frustumCulled = false
  ring.add(film)
  return {
    background,
    render(cam, quality, blur) {
      const h = Math.round(433 * quality)
      const w = Math.round(h * cam.aspect)
      target.setSize(w, h)
      aperture.set(blur / cam.aspect, blur)
      renderer.setRenderTarget(target)
      renderer.render(background, cam)
      renderer.setRenderTarget(null)
    },
    dispose() {
      target.dispose()
    },
  }
}

// A sparse reflection environment is more legible on wet skin, leather and
// eyes than an even wash of specular light. Radiance concentrated into strips.
export function lightBanks(renderer) {
  const env = new T.Scene()
  const geometry = new T.PlaneGeometry(1, 1)
  const panels = []
  for (let i = 0; i < 12; i++) {
    const side = (i * Math.PI) / 6
    const high = i % 2 === 0
    const brightness = high ? 9 : 3.5
    const color = new T.Color(high ? 0xf2f8ff : 0xffd6be).multiplyScalar(brightness)
    const material = new T.MeshBasicMaterial({ color, side: T.DoubleSide })
    const o = new T.Mesh(geometry, material)
    o.position.set(Math.sin(side) * 6, high ? 5.5 : 2.2, Math.cos(side) * 6)
    o.scale.set(high ? 2.12 : 1.38, high ? 0.58 : 0.27, 1)
    o.lookAt(0, 0, 0)
    env.add(o)
    panels.push(material)
  }
  const pmrem = new T.PMREMGenerator(renderer)
  const reflections = pmrem.fromScene(env, 0.02, 0.1, 20, { size: 128 })
  pmrem.dispose()
  geometry.dispose()
  panels.forEach((m) => m.dispose())
  return reflections
}
