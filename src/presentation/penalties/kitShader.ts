import { Filter, UniformGroup } from 'pixi.js';
import type { KitColors } from '../../themes/penaltyArt';

const rgb = (hex: string): Float32Array => new Float32Array([1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255));

/** One local pass per athlete. Cyan/magenta/green encode shirt/shorts/socks in
 * the Blender source; luminance, skin, gloves, boots and transparency are preserved. */
export function createKitShader() {
  const uniforms = new UniformGroup({ uShirt: { value: rgb('#ffffff'), type: 'vec3<f32>' },
    uShorts: { value: rgb('#182438'), type: 'vec3<f32>' }, uSocks: { value: rgb('#ffffff'), type: 'vec3<f32>' } });
  const filter = Filter.from({ gl: {
    vertex: `in vec2 aPosition; out vec2 vTextureCoord;
      uniform vec4 uInputSize; uniform vec4 uOutputFrame; uniform vec4 uOutputTexture;
      void main(){ vec2 p=aPosition*uOutputFrame.zw+uOutputFrame.xy;
        p.x=p.x*(2.0/uOutputTexture.x)-1.0;
        p.y=p.y*(2.0*uOutputTexture.z/uOutputTexture.y)-uOutputTexture.z;
        gl_Position=vec4(p,0.0,1.0); vTextureCoord=aPosition*(uOutputFrame.zw*uInputSize.zw); }`,
    fragment: `in vec2 vTextureCoord; out vec4 finalColor; uniform sampler2D uTexture;
      uniform vec3 uShirt; uniform vec3 uShorts; uniform vec3 uSocks;
      void main(){ vec4 tex=texture(uTexture,vTextureCoord);
        vec3 c=tex.rgb/max(tex.a,0.0001); float light=max(max(c.r,c.g),c.b);
        vec3 n=c/max(light,0.0001);
        float shirt=smoothstep(0.10,0.45,min(n.g,n.b)-n.r);
        float shorts=smoothstep(0.10,0.45,min(n.r,n.b)-n.g);
        float socks=smoothstep(0.12,0.50,n.g-max(n.r,n.b));
        vec3 replacement=uShirt*shirt+uShorts*shorts+uSocks*socks;
        float mask=clamp(shirt+shorts+socks,0.0,1.0);
        vec3 result=c*(1.0-mask)+replacement*light;
        finalColor=vec4(result*tex.a,tex.a); }`,
  }, resources: { kitUniforms: uniforms } });
  return { filter, set: (kit: KitColors): void => {
    uniforms.uniforms.uShirt.set(rgb(kit.shirt)); uniforms.uniforms.uShorts.set(rgb(kit.shorts)); uniforms.uniforms.uSocks.set(rgb(kit.socks));
  } };
}
