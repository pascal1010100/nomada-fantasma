/** Small photographic depth scene; decorative, never geographical data. */
export function createLandscape(canvas: HTMLCanvasElement, image: HTMLImageElement, host: HTMLElement): () => void {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) { canvas.dataset.enhancement = "unavailable"; return () => {}; }
  const vertex = `attribute vec2 a_position; varying vec2 v_uv;
    void main(){v_uv=a_position*.5+.5;gl_Position=vec4(a_position,0.,1.);}`;
  const fragment = `precision mediump float;varying vec2 v_uv;
    uniform sampler2D u_photo;uniform vec2 u_resolution,u_image,u_pointer;uniform float u_time,u_scroll;
    void main(){
      float ca=u_resolution.x/u_resolution.y,ia=u_image.x/u_image.y;
      vec2 fit=vec2(min(1.,ca/ia),min(1.,ia/ca));
      vec2 uv=(v_uv-.5)*fit*.96+.5;
      float depth=.25+.75*smoothstep(.1,.95,v_uv.y);
      uv+=u_pointer*vec2(.009,.006)*depth;
      uv.y+=sin(v_uv.x*9.+u_time*.22)*.0008+u_scroll*.006;
      vec3 col=texture2D(u_photo,uv).rgb;
      float light=exp(-length((v_uv-.5)-u_pointer*.3)*3.5)*.035;
      col+=vec3(.5,.9,.85)*light;
      gl_FragColor=vec4(col,1.);
    }`;
  const shaders: WebGLShader[] = [];
  let program: WebGLProgram | null = null;
  let buffer: WebGLBuffer | null = null;
  let texture: WebGLTexture | null = null;
  let frame = 0;
  let stopped = false;
  let visible = true;
  let last = 0;
  const target = { x: 0, y: 0 };
  const pointer = { x: 0, y: 0 };
  const release = () => {
    shaders.forEach(shader => gl.deleteShader(shader));
    if (program) gl.deleteProgram(program);
    if (buffer) gl.deleteBuffer(buffer);
    if (texture) gl.deleteTexture(texture);
  };
  try {
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("No scene shader");
      shaders.push(shader);
      gl.shaderSource(shader, source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error("Scene shader unavailable");
      return shader;
    };
    program = gl.createProgram();
    if (!program) throw new Error("No scene program");
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Scene unavailable");
    gl.useProgram(program);
    buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(position); gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    gl.uniform1i(gl.getUniformLocation(program, "u_photo"), 0);
    const resolution = gl.getUniformLocation(program, "u_resolution");
    const imageSize = gl.getUniformLocation(program, "u_image");
    const mouse = gl.getUniformLocation(program, "u_pointer");
    const time = gl.getUniformLocation(program, "u_time");
    const scroll = gl.getUniformLocation(program, "u_scroll");
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(host.clientWidth * dpr);
      canvas.height = Math.round(host.clientHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(resolution, canvas.width, canvas.height);
      gl.uniform2f(imageSize, image.naturalWidth, image.naturalHeight);
    };
    const draw = (now: number) => {
      if (stopped || !visible || document.hidden) { frame = 0; return; }
      frame = requestAnimationFrame(draw);
      if (now - last < 33) return;
      last = now;
      pointer.x += (target.x - pointer.x) * .065;
      pointer.y += (target.y - pointer.y) * .065;
      gl.uniform2f(mouse, pointer.x, pointer.y);
      gl.uniform1f(time, now / 1000);
      gl.uniform1f(scroll, Math.max(-1, Math.min(1, host.getBoundingClientRect().top / window.innerHeight)));
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      canvas.dataset.ready = "true";
      canvas.dataset.enhancement = "ready";
    };
    const resume = () => { if (!frame && !stopped && visible && !document.hidden) frame = requestAnimationFrame(draw); };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      target.x = (event.clientX / window.innerWidth - .5) * 2;
      target.y = (.5 - event.clientY / window.innerHeight) * 2;
    };
    const leave = () => { target.x = 0; target.y = 0; };
    const onLoss = (event: Event) => { event.preventDefault(); canvas.dataset.ready = "false"; stopped = true; cancelAnimationFrame(frame); };
    const observer = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      if (!visible) { cancelAnimationFrame(frame); frame = 0; } else resume();
    });
    const sizeObserver = new ResizeObserver(resize);
    observer.observe(host); sizeObserver.observe(host); resize(); resume();
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("mouseleave", leave);
    document.addEventListener("visibilitychange", resume);
    canvas.addEventListener("webglcontextlost", onLoss);
    return () => {
      stopped = true; cancelAnimationFrame(frame);
      observer.disconnect(); sizeObserver.disconnect();
      window.removeEventListener("pointermove", move);
      document.removeEventListener("mouseleave", leave);
      document.removeEventListener("visibilitychange", resume);
      canvas.removeEventListener("webglcontextlost", onLoss);
      canvas.dataset.ready = "false"; release();
    };
  } catch {
    release(); canvas.dataset.ready = "false"; canvas.dataset.enhancement = "fallback";
    return () => {};
  }
}
