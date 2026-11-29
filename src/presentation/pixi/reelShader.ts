import { Filter } from 'pixi.js';

// Local reel overlay: one pass, premultiplied alpha, no full-screen postprocessing.
export function createReelFilter(): Filter {
  return Filter.from({
    gl: {
      vertex: `
        in vec2 aPosition;
        out vec2 vTextureCoord;
        uniform vec4 uInputSize;
        uniform vec4 uOutputFrame;
        uniform vec4 uOutputTexture;
        void main() {
          vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
          position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
          position.y = position.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
          gl_Position = vec4(position, 0.0, 1.0);
          vTextureCoord = aPosition * (uOutputFrame.zw * uInputSize.zw);
        }
      `,
      fragment: `
        in vec2 vTextureCoord;
        out vec4 finalColor;
        uniform sampler2D uTexture;
        uniform float uTime;
        void main() {
          vec4 color = texture(uTexture, vTextureCoord);
          float sweep = pow(max(0.0, sin(vTextureCoord.y * 12.0 - uTime * 4.0)), 8.0);
          float shimmer = 0.55 + 0.45 * sweep;
          finalColor = color * shimmer;
        }
      `,
    },
    resources: { pulseUniforms: { uTime: { value: 0, type: 'f32' } } },
  });
}
