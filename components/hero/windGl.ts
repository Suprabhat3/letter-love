// Wind on the painted backdrop, per pixel, on the GPU.
//
// One full-screen quad. Each pixel looks up how much it may move (the weight
// map from backdrop.ts), works out the wind offset there, and samples the art
// from that far upwind. The offset field is smooth everywhere, so the art
// bends like a painting on silk instead of tearing into tiles.
//
// It renders to its own offscreen WebGL canvas, which the 2D scene draws
// twice a frame: the back layer (everything except the front band of the
// meadow), and then, after the characters, the front band alone, so the
// long grass grows in front of their feet.

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5); // top-left origin
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

// highp where the GPU has it: positions run to a few thousand px, and mediump
// can only place those to the nearest 2px or so, which would look blocky.
const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uArt;
uniform sampler2D uWeights;
uniform vec2 uRes;        // device px
uniform float uDpr;
uniform float uTime;
uniform float uTree;      // canopy offset at full weight, CSS px
uniform float uGrass;     // grass offset at full weight, CSS px
uniform vec4 uPointer;    // x, y (CSS px), push (CSS px), radius (CSS px)
uniform float uFront;     // 0: back layer, 1: front band
uniform float uAlpha;

void main() {
  vec2 p = vUv * uRes / uDpr; // CSS px
  vec4 w = texture2D(uWeights, vUv);

  // canopy: the gust, plus a slow shimmer through the leaves
  float tree = w.r * (uTree + sin(uTime * 1.5 + p.x * 0.012 + p.y * 0.008) * 1.4);

  // grass: the gust, plus little waves running across the meadow
  float g = uGrass + sin(uTime * 2.3 + p.x * 0.03) * 2.2 + sin(uTime * 3.7 + p.x * 0.071) * 0.9;
  // the pointer parts the grass: a smooth push away from it
  vec2 d = p - uPointer.xy;
  float f = max(0.0, 1.0 - length(d) / uPointer.w);
  f = f * f * (3.0 - 2.0 * f);
  g += f * (uPointer.z + d.x / uPointer.w * 10.0);
  float grass = w.g * g;

  float dx = tree + grass;
  float dy = w.r * abs(tree) * 0.1 + w.g * abs(grass) * 0.12; // tips dip as they bend

  vec4 c = texture2D(uArt, (p - vec2(dx, dy)) * uDpr / uRes);
  float m = mix(1.0 - w.b, w.b, uFront);
  gl_FragColor = c * m * uAlpha; // premultiplied
}`;

export interface WindUniforms {
  time: number;
  tree: number;
  grass: number;
  pointer: [number, number, number, number];
  alpha: number;
}

export interface WindGl {
  canvas: HTMLCanvasElement;
  /** New art for a new stage size. */
  setArt(art: HTMLCanvasElement, weights: HTMLCanvasElement, dpr: number): void;
  render(u: WindUniforms, front: boolean): void;
  destroy(): void;
}

/** Null when WebGL isn't available; the scene then draws the art unbent. */
export function createWindGl(): WindGl | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", {
    premultipliedAlpha: true,
    alpha: true,
    antialias: false,
    preserveDrawingBuffer: true, // the 2D scene copies it out after each render
  });
  if (!gl) return null;

  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
    return s;
  };
  let prog: WebGLProgram;
  try {
    prog = gl.createProgram()!;
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  } catch {
    return null;
  }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const loc = (n: string) => gl.getUniformLocation(prog, n);
  const U = {
    art: loc("uArt"),
    weights: loc("uWeights"),
    res: loc("uRes"),
    dpr: loc("uDpr"),
    time: loc("uTime"),
    tree: loc("uTree"),
    grass: loc("uGrass"),
    pointer: loc("uPointer"),
    front: loc("uFront"),
    alpha: loc("uAlpha"),
  };

  const texture = (unit: number) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const artTex = texture(0);
  const weightTex = texture(1);
  gl.uniform1i(U.art, 0);
  gl.uniform1i(U.weights, 1);
  let dpr = 1;

  return {
    canvas,
    setArt(art, weights, d) {
      dpr = d;
      canvas.width = art.width;
      canvas.height = art.height;
      gl.viewport(0, 0, art.width, art.height);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, artTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
      // weights are data, not colour: no premultiplying
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, weightTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, weights);
    },
    render(u, front) {
      gl.uniform2f(U.res, canvas.width, canvas.height);
      gl.uniform1f(U.dpr, dpr);
      gl.uniform1f(U.time, u.time);
      gl.uniform1f(U.tree, u.tree);
      gl.uniform1f(U.grass, u.grass);
      gl.uniform4f(U.pointer, ...u.pointer);
      gl.uniform1f(U.front, front ? 1 : 0);
      gl.uniform1f(U.alpha, u.alpha);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    destroy() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
