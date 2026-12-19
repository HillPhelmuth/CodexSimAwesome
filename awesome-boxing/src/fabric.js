import * as T from 'three'

// Angle on a garment panel remains invariant when its vertices are sewn
// to the moving waistband. This prevents folds sliding across the thighs.
export function fabric(atlas, id, section) {
  const material = new T.MeshStandardMaterial({
    roughness: section === 'shoe' ? 0.57 : 0.42,
    metalness: section === 'shoe' ? 0.025 : 0.105,
    side: T.DoubleSide,
  })
  material.customProgramCacheKey = () => section
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { kitAtlas: { value: atlas }, corner: { value: id } })
    shader.vertexShader =
      'varying vec3 cloth;varying vec2 garment;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      cloth=position;
      garment=uv;
    `,
      )
    shader.fragmentShader =
      `
      varying vec3 cloth;
      varying vec2 garment;
      uniform sampler2D kitAtlas;
      uniform float corner;
      vec3 sampleKit(vec2 pt){return texture2D(kitAtlas,pt/1254.).rgb;}
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      float arc=6.283185*garment.x;
      ${patterns[section]}
      vec3 cell=fract(floor(cloth*980.)*.1031);
      cell+=dot(cell,cell.yzx+33.33);
      float pore=fract((cell.x+cell.y)*cell.z);
      float value=dot(diffuseColor.rgb,vec3(.27,.60,.13));
      diffuseColor.rgb*=.93+.14*pore;
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      roughnessFactor+=(pore-.5)*.11;
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      vec2 weave=vec2(-dFdx(value),dFdy(value))/max(value,.064);
      normal=normalize(normal+vec3(clamp(weave,vec2(-.35),vec2(.35))*.31,0.));
    `,
        )
  }
  return material
}

const patterns = {
  shoe: `
    float h=clamp((.16-cloth.y)/.222,0.,1.);
    float u=clamp(181.+cloth.z*1620.,87.,235.+smoothstep(.43,.89,h)*335.);
    float v=mix(730.,1169.,h);
    vec3 side=sampleKit(vec2(u,v));
    float toe=smoothstep(.066,.197,cloth.z);
    vec3 front=sampleKit(vec2(937.+cloth.x*1140.,mix(721.,1152.,min(.99,h+toe*.17))));
    float facing=smoothstep(.55,.92,cos(arc));
    diffuseColor.rgb=mix(side,front,facing)*.67;
  `,
  belt: `
    float u=126.+375.*fract(garment.x*3.);
    float h=clamp((.193-cloth.y)/.093,0.,1.);
    vec3 gatherColor=sampleKit(vec2(u+corner*627.,mix(13.,95.,h)));
    diffuseColor.rgb=gatherColor*mix(.78,1.5,corner)+mix(vec3(.049,.001,.002),vec3(.003,.008,.037),corner);
  `,
  leg: `
    float down=1.-garment.y;
    float inside=.5+.5*sin(arc);
    float u=124.+inside*144.-57.*down;
    float v=109.+467.*down;
    vec3 drape=sampleKit(vec2(u+corner*627.,v));
    float luma=dot(drape,vec3(.25,.6,.15));
    vec3 satin=mix(vec3(.008,.009,.013),vec3(.103,.10,.093),corner);
    diffuseColor.rgb=satin+drape*mix(.54,.34,corner);
    float band=abs(abs(fract(garment.x)-.5)-.25);
    vec3 stripe=mix(vec3(.29,.007,.011),vec3(.005,.02,.081),corner);
    float trim=max(1.-smoothstep(.0015,.0035,abs(band-.037)),1.-smoothstep(.024,.027,band));
    trim=max(trim,smoothstep(.923,.93,down));
    diffuseColor.rgb=mix(diffuseColor.rgb,stripe*(.46+luma*.6),trim);
    diffuseColor.rgb*=.67+.33*smoothstep(-.01,.085,down);
  `,
}
