import { Vector2, Vector3, Vector4 } from 'three'
import { mat } from './mesh.js'
import { sculpt } from './anatomy.js'

// Both photographic atlases use four views, with a 627 px square for each.
// All mapping uses undeformed rest coordinates, including in the fragment stage.
const common = `
uniform vec4 injury, cuts;
uniform vec3 pulse;
uniform float eyeY, wet, red, hide;
varying vec3 skinP,worldP;
uniform vec3 fistLeft,fistRight;
`
const vertex = `
#include <begin_vertex>
skinP = anatomy - vec3(0.,eyeY,0.);
float swelling = skinP.x > 0. ? injury.x : injury.y;
vec3 malar = vec3(abs(skinP.x)-.036,skinP.y+.013,skinP.z-.142);
float displacement = swelling*.009*exp(-dot(malar,malar)*850.);
vec3 strike = skinP - vec3(pulse.x,pulse.y,.13);
float dist = length(strike);
displacement += .009*sin(dist*94.-pulse.z*43.)*exp(-pulse.z*11.-dist*7.);
transformed += normal*displacement;
`
const helpers = `
uniform sampler2D faces, physiques;
float grain(vec3 p) {
  vec3 a=fract(p*.1031);
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
vec3 readSkin(sampler2D atlas, vec2 px, float view) {
  vec2 uv = (clamp(px,vec2(4.),vec2(622.))+vec2(view,1.-red)*627.)/1254.;
  return texture2D(atlas,uv).rgb;
}
float sq(float v) {return v*v;}
// Align the front and profile independently through the pupils and the jaw.
// Overlap on the cheek plane avoids placing any seam across animated features.
vec3 portrait(vec3 p) {
  float x=abs(p.x);
  float y=p.y+2.;
  float z=p.z+(1.-red)*3.;
  float h = 279. + (y>0. ? -2.33*y : -2.46*y);
  h+= (1.-red)*min(y+70.,0.)*.41;
  float nose=smoothstep(131.,161.,z)*exp(-sq((y+38.)/17.));
  float u = p.x*(2.53+.28*nose);
  float wide = 163.-.008*sq(max(0.,y-48.))-.002*sq(min(0.,y+33.));
  vec2 front=vec2(323.+clamp(u,-wide,wide),clamp(h,23.,561.-(1.-red)*29.));
  float profileX=mix(845.,870.,red) + (z-49.)*mix(2.29,2.04,red);
  float profileY=h-3.+(1.-red)*(1.-smoothstep(10.,54.,abs(z-45.)))*26.;
  // Keep the profile lookup inside the scalp silhouette.
  float zmn=718.+.008*sq(max(y-29.,0.));
  float zmx=1103.-.006*sq(max(y-46.,0.));
  vec2 side=vec2(clamp(profileX,zmn,zmx)-627.,clamp(profileY,25.,523.));
  vec3 a=readSkin(faces,front,0.);
  vec3 b=readSkin(faces,side,1.);
  float w=smoothstep(43.,67.,x);
  w=max(w,1.-smoothstep(79.,128.,z));
  w=max(w,smoothstep(61.,96.,y)*.8);
  return mix(a,b,w);
}
vec3 athlete(vec3 p) {
  float x=abs(p.x), d=-p.y;
  float s=sign(p.x);
  float z=p.z;
  // Register the sternum, pectoral fold, navel and spine. Restrict the
  // outer edges to the skin in each view, away from the studio backdrop.
  float halfWidth=mix(174.,132.,smoothstep(268.,383.,d));
  float reach=min(halfWidth,61.+max(0.,d-111.)*1.34);
  float height=clamp(315.+(d-300.)*1.31,12.,526.);
  float u=min(x*1.116,reach);
  vec2 front=vec2(317.+s*u,height);
  vec2 rear=vec2(314.-s*u,height-12.);
  // Separate projection along the upper arm from deltoid to elbow. The
  // transition follows the armpit crease of the rig in its bind pose.
  float lengthwise=(x-185.)*.66+(d-229.)*.75;
  float radius=(x-185.)*.75-(d-229.)*.66;
  float arm=smoothstep(144.,213.,x)*smoothstep(154.,201.,d);
  float armX=209.+clamp(lengthwise,-35.,265.)*.221+radius*.52+(z-16.)*.076;
  float armY=197.+lengthwise*1.07-radius*.24-(z-16.)*.165;
  armY-=max(0.,lengthwise-238.)*.57;
  vec2 upper=vec2(314.+s*clamp(armX,176.,295.),clamp(armY,152.,545.));
  vec3 a=readSkin(physiques,front,0.);
  vec3 b=readSkin(physiques,rear,1.);
  vec3 upperA=readSkin(physiques,upper,0.);
  vec3 upperB=readSkin(physiques,vec2(627.-upper.x,upper.y),1.);
  float side=smoothstep(-31.,75.,z);
  vec3 rgb=mix(mix(b,a,side),mix(upperB,upperA,side),arm);
  vec3 skinTone=mix(vec3(.41,.164,.088),vec3(.295,.108,.055),red);
  float gray=1.-smoothstep(.073,.21,(rgb.r-rgb.b)/max(.002,rgb.r));
  float neck=(1.-smoothstep(158.,227.,d));
  float border=smoothstep(117.,177.,x)*(1.-arm);
  return mix(rgb,skinTone,clamp(neck*.88+border*.6+gray,0.,1.));
}
`
const color = `
#include <color_fragment>
vec3 p=skinP;
float x=abs(p.x);
float front=smoothstep(.07,.13,p.z);
if (hide>.5 && p.y>-.142 && x<.15) discard;
float dust=grain(floor(p*1700.));
vec3 rest=p*1000.;
float headMask=smoothstep(-131.,-88.,rest.y)* (1.-smoothstep(77.,108.,rest.x*sign(rest.x)));
float faceMask=max(headMask,smoothstep(83.,133.,rest.z)*smoothstep(-127.,-109.,rest.y));
float bodyMask=smoothstep(-620.,-489.,rest.y)*(1.-smoothstep(338.,432.,abs(rest.x)));
vec3 tint=mix(vec3(.533,.483,.46),vec3(.342,.286,.265),red);
vec3 portraitColor=portrait(rest);
vec3 bodyColor=athlete(rest);
float occipital=1.-smoothstep(-.011,.048,p.z);
float scalp=max(smoothstep(.035,.074,p.y),occipital*smoothstep(-.06,.02,p.y));
float taper=.055*smoothstep(.06,.137,p.z)+.039*smoothstep(-.014,.059,p.z)-.031;
float cropped=smoothstep(taper-.019,taper+.034,p.y+.012*(dust-.5));
float rear=1.-smoothstep(-.016,.038,p.z);
vec3 shadowHair=vec3(.004,.003,.003)+dust*.014;
vec3 nape=mix(tint*mix(vec3(.41,.161,.091),vec3(.245,.083,.042),red),shadowHair,cropped);
portraitColor=mix(portraitColor,nape/max(tint,vec3(.01)),rear);
portraitColor=mix(portraitColor,shadowHair, .71*cropped*(1.-smoothstep(.045,.129,p.z)));
float beard=red*smoothstep(-.041,.005,-p.y-.04)*smoothstep(.052,.107,p.z)*(1.-smoothstep(.048,.087,x));
float hair=max(scalp,beard*(1.-smoothstep(.009,.06,dot(portraitColor,vec3(.25,.64,.11)))));
vec3 rawSkin=mix(diffuseColor.rgb,bodyColor*tint,bodyMask);
// Maintain similar skin value down to the wrist and soften texture stretching
// on the outer arm where the frontal and rear views meet.
float arms=smoothstep(.183,.259,x);
vec3 tone=mix(vec3(.184,.069,.035),vec3(.113,.034,.017),red);
float veins=sin(p.y*48.+sin(p.x*90.)+sin(p.z*28.))*sin(p.x*37.+sin(p.z*81.));
rawSkin=mix(rawSkin,tone*(.92+.14*dust+.087*veins),.48*arms);
float elbows=smoothstep(.274,.386,x);
rawSkin=mix(rawSkin,tone*(.84+.31*dust+.07*veins),elbows*.31);
vec3 faceColor=portraitColor*tint*1.18;
faceColor+=vec3(.006,.003,.002);
float earRegion=(1.-smoothstep(.019,.037,abs(p.z-.046)))*(1.-smoothstep(.027,.052,abs(p.y+.006)));
faceColor=mix(faceColor,diffuseColor.rgb*.73,earRegion);
float orbit=exp(-sq((x-.031)/.029)-sq((p.y-.003)/.021))*front;
faceColor=mix(faceColor,diffuseColor.rgb,.22*orbit);
faceColor+=vec3(.012,.005,.003)*orbit;
diffuseColor.rgb=mix(rawSkin,faceColor,faceMask);
// Keep the eyeball and inner mouth surfaces independent from the face tint.
float lid = exp(-sq((x-.030)/.014)-sq((p.y+.002)/.0045))*front;
diffuseColor.rgb*=1.-.47*lid;
float bruise=(p.x>0.?injury.z:injury.w);
vec2 q=vec2(x-.039,p.y+.013);
float mask=exp(-dot(q,q)*670.)*front;
diffuseColor.rgb*=mix(vec3(1.),vec3(.44,.117,.296),bruise*mask);
float split=p.x>0.?cuts.x:cuts.y;
float blood=p.x>0.?cuts.z:cuts.w;
float gash=(1.-smoothstep(.001,.004,length(vec2((x-.048)*.14,p.y-.012+.31*(x-.05)+dust*.0009))))*split;
float trickle=(1.-smoothstep(.0011,.0034,abs(x-.051+.002*sin(p.y*115.)+p.y*.061)))*step(p.y,.012)*smoothstep(-.12*blood,-.12*blood+.008,p.y)*blood;
float wound=max(gash,trickle)*front;
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.002,.002),wound);
diffuseColor.rgb*=.945+.11*dust;
// Irregular individual droplets stay in bind space while the character moves.
vec3 cell=p*155.;
vec3 cube=floor(cell);
vec3 center=vec3(grain(cube),grain(cube+41.),grain(cube+13.));
vec3 drop=fract(cell)-(.23+.54*center);
float lens=1.-smoothstep(.016,.059,dot(drop,drop));
float sweat=lens*smoothstep(.69-.25*wet,.97-.19*wet,grain(cube+4.))*(1.-hair)*bodyMask;
`
const roughness = `
#include <roughnessmap_fragment>
roughnessFactor=clamp(.454-.153*wet+.102*(dust-.5)-.132*sweat+.32*hair-.14*wound,.13,.78);
`
const shading = `
#include <normal_fragment_maps>
// Resolve pores, fine creases and sweat against the live studio key light.
float luma=dot(diffuseColor.rgb,vec3(.35,.55,.1));
vec2 relief=vec2(dFdx(luma),dFdy(luma)) / max(.036,luma);
normal=normalize(normal+vec3(clamp(relief,vec2(-.45),vec2(.45))*vec2(-.187,.187)+drop.xy*sweat*2.65,0.));
`
const finish = `
float grazing=1.-max(dot(normal,normalize(vViewPosition)),0.);
float sky=smoothstep(-.38,.86,normal.y);
float rim=pow(grazing,3.)*(.07+.93*sky)*(.3+.7*wet);
float highlight=pow(max(0.,dot(normal,normalize(vec3(-.4,.58,.72)))),12.);
float water=sweat*wet*(.019+highlight*.61+rim*.66);
float closeGlove=min(distance(worldP,fistLeft),distance(worldP,fistRight));
float occlusion=1.-.53*(1.-smoothstep(.07,.225,closeGlove));
float underChin=exp(-sq((p.y+.137)/.052)-sq(p.x/.094))*smoothstep(.024,.122,p.z);
outgoingLight*=occlusion*(1.-.26*underChin);
vec3 soft=diffuseColor.rgb*vec3(.15,.086,.081)*grazing;
outgoingLight+=soft+vec3(.69,.82,1.)*(water+.147*rim*(1.-hair*.64));
#include <opaque_fragment>
`

export function skin(geometry, base, normal, id, height, maps) {
  sculpt(geometry, height, id)
  const m = mat(id ? 0xd4b7a4 : 0xcdb6ab, 0.42, 0, {
    map: base,
    normalMap: normal,
    normalScale: new Vector2(0.51, 0.51),
  })
  const u = {
    fistLeft: { value: new Vector3() },
    fistRight: { value: new Vector3() },
    injury: { value: new Vector4() },
    cuts: { value: new Vector4() },
    pulse: { value: new Vector3() },
    wet: { value: 0 },
    eyeY: { value: height },
    red: { value: 1 - id },
    hide: { value: 0 },
    faces: { value: maps.faces },
    physiques: { value: maps.physiques },
  }
  m.userData.uniforms = u
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u)
    shader.vertexShader =
      common +
      'attribute vec3 anatomy;\n' +
      shader.vertexShader
        .replace('#include <begin_vertex>', vertex)
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nworldP=(modelMatrix*vec4(transformed,1.)).xyz;',
        )
    shader.fragmentShader =
      common +
      helpers +
      shader.fragmentShader
        .replace('#include <color_fragment>', color)
        .replace('#include <roughnessmap_fragment>', roughness)
        .replace('#include <normal_fragment_maps>', shading)
        .replace('#include <opaque_fragment>', finish)
  }
  return m
}
