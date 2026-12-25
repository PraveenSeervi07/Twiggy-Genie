"use client";

import * as React from "react";
import Image from "next/image";

/**
 * WebGL/GLSL Liquid Distortion surface for selected featured food photography.
 * Gracefully falls back to crisp Next.js `<Image>` on SSR, coarse pointers,
 * unavailable WebGL contexts, or `prefers-reduced-motion: reduce`.
 */
export function LiquidDistortionImage({
  src,
  alt,
  sizes,
  className = "",
}: {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [webglReady, setWebglReady] = React.useState(false);
  const pointerRef = React.useRef({ x: 0.5, y: 0.5, strength: 0 });

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    let gl: WebGLRenderingContext | null = null;
    try {
      gl = canvas.getContext("webgl", { alpha: true, antialias: true });
    } catch {
      gl = null;
    }
    if (!gl) return;

    const vsSource = `
      attribute vec2 a_pos;
      varying vec2 v_uv;
      void main() {
        v_uv = a_pos * 0.5 + 0.5;
        v_uv.y = 1.0 - v_uv.y;
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    `;
    const fsSource = `
      precision mediump float;
      uniform sampler2D u_tex;
      uniform vec2 u_mouse;
      uniform float u_strength;
      uniform float u_time;
      varying vec2 v_uv;
      void main() {
        float dist = distance(v_uv, u_mouse);
        float wave = sin(dist * 24.0 - u_time * 4.5) * exp(-dist * 5.0) * 0.015 * u_strength;
        vec2 uv = clamp(v_uv + normalize(v_uv - u_mouse + 0.0001) * wave, 0.002, 0.998);
        gl_FragColor = texture2D(u_tex, uv);
      }
    `;

    const compile = (type: number, source: string) => {
      const shader = gl!.createShader(type);
      if (!shader) return null;
      gl!.shaderSource(shader, source);
      gl!.compileShader(shader);
      if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) {
        gl!.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compile(gl.VERTEX_SHADER, vsSource);
    const fs = compile(gl.FRAGMENT_SHADER, fsSource);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const tex = gl.createTexture();
    const img = new window.Image();
    img.crossOrigin = "anonymous";

    let rafId = 0;
    let alive = true;

    img.onload = () => {
      if (!alive || !gl || !canvas) return;
      canvas.width = canvas.clientWidth || 720;
      canvas.height = canvas.clientHeight || 450;
      gl.viewport(0, 0, canvas.width, canvas.height);

      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

      setWebglReady(true);

      const start = performance.now();
      const render = (now: number) => {
        if (!alive || !gl) return;
        pointerRef.current.strength *= 0.96;
        gl.useProgram(program);
        const posLoc = gl.getAttribLocation(program, "a_pos");
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
        gl.uniform2f(
          gl.getUniformLocation(program, "u_mouse"),
          pointerRef.current.x,
          pointerRef.current.y,
        );
        gl.uniform1f(
          gl.getUniformLocation(program, "u_strength"),
          pointerRef.current.strength,
        );
        gl.uniform1f(
          gl.getUniformLocation(program, "u_time"),
          (now - start) / 1000,
        );
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        rafId = window.requestAnimationFrame(render);
      };
      rafId = window.requestAnimationFrame(render);
    };

    img.src = src;

    return () => {
      alive = false;
      window.cancelAnimationFrame(rafId);
    };
  }, [src]);

  return (
    <div
      className={`relative h-full w-full overflow-hidden ${className}`}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current.x = (e.clientX - rect.left) / Math.max(1, rect.width);
        pointerRef.current.y = (e.clientY - rect.top) / Math.max(1, rect.height);
        pointerRef.current.strength = 1;
      }}
    >
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        className={`object-cover transition-opacity duration-300 ${
          webglReady ? "opacity-0" : "opacity-100"
        }`}
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-300 ${
          webglReady ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
