// aKind: 0 portrait, 1 projector rings, 2 rising light
export const vertexShader = /* glsl */ `
  attribute vec3 aScatter;
  attribute vec3 aHeart;
  attribute vec3 aColor;
  attribute float aSeed;
  attribute float aKind;

  uniform float uTime, uAssemble, uHeart, uDust, uSlice, uScale, uSize, uBurst, uPointerOn, uPhotoColor;
  uniform vec2 uPointer, uBurstAt;
  uniform vec3 uTintA, uTintB;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    float lum = dot(aColor, vec3(0.299, 0.587, 0.114));
    vec3 tint = mix(uTintA, uTintB, smoothstep(0.15, 0.95, lum));
    float size = uSize * (0.95 + aSeed * 0.2);
    float alpha;
    vec3 col;

    if (aKind < 0.5) {
      // scanned into existence from the feet up
      float line = -2.1 + uAssemble * 4.4;
      float t = smoothstep(0.0, 0.7, line - position.y - aSeed * 0.25);

      // depth layers, pulled apart
      float layer = floor(clamp(lum, 0.0, 0.999) * 5.0);
      p.z += (layer - 2.0) * 0.55 * uSlice;

      float beat = pow(max(0.0, sin(uTime * 4.0)), 8.0) * uHeart;
      p = mix(p, aHeart * (1.0 + beat * 0.07), uHeart);
      vec3 dust = aScatter;
      float a = uTime * (0.1 + aSeed * 0.2);
      dust.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * dust.xz;
      p = mix(p, dust, uDust);
      p = mix(vec3(position.x * 0.1, -2.1, 0.0), p, t);

      // particles part around her finger
      vec2 away = p.xy - uPointer;
      float near = smoothstep(0.5, 0.0, length(away)) * uPointerOn;
      p.xy += normalize(away + 0.0001) * near * 0.18;
      p.z += near * 0.4;

      // tap: shockwave plus a short glitch
      float wave = exp(-pow((length(p.xy - uBurstAt) - uBurst * 3.2) * 5.0, 2.0)) * (1.0 - uBurst);
      p.z += wave * 0.6;
      float band = floor(p.y * 9.0);
      p.x += step(0.7, fract(sin(band * 91.7 + floor(uTime * 24.0)) * 437.5)) * (1.0 - uBurst) * 0.22 * sin(band);

      float beam = exp(-pow((p.y - line) * 9.0, 2.0)) * step(uAssemble, 0.995);
      float scan = pow(0.5 + 0.5 * sin(p.y * 40.0 - uTime * 5.0), 4.0);
      col = mix(tint * (0.22 + lum * 0.72), aColor * 0.9, uPhotoColor);
      col = mix(col, mix(uTintA, uTintB, aSeed), max(uHeart, uDust));
      col *= 0.82 + scan * 0.4;
      col += uTintB * (beam * 1.4 + wave + near * 0.6);
      alpha = mix(0.66, 0.9, max(uHeart, uDust)) * t;
    } else if (aKind < 1.5) {
      float a = uTime * (aSeed > 0.5 ? 0.25 : -0.15);
      p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
      col = mix(uTintA, uTintB, aSeed * 0.6);
      alpha = 0.8;
      size = 0.022 + aSeed * 0.014;
    } else {
      float rise = fract(aSeed + uTime * (0.05 + aSeed * 0.08));
      p.y += rise * 2.6;
      p.xz *= 1.0 + rise * 0.3;
      col = uTintA;
      alpha = (1.0 - rise) * 0.35;
      size = 0.02 + aSeed * 0.02;
    }

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = size * uScale / -mv.z;
    vColor = col;
    vAlpha = alpha;
  }
`;

export const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.12, d);
    if (a < 0.01) discard;
    gl_FragColor = vec4(vColor, a * vAlpha);
  }
`;
