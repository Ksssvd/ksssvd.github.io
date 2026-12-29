/**
 * Solid Liquid-Silk Iridescent Music Orb (WebGL Shader)
 * Uses smooth organic wandering attractors + drifting warp angles so the silk
 * colors glide, swirl, cross paths, and change direction unpredictably—never
 * repeating a fixed loop—while staying 100% solid, creamy, and saturated.
 */
(function () {
  function initMusicOrb() {
    var wrap = document.querySelector(".music-orb-wrap");
    if (!wrap) return;

    var canvas = document.createElement("canvas");
    canvas.className = "music-orb-canvas";
    canvas.setAttribute("aria-hidden", "true");
    wrap.innerHTML = "";
    wrap.appendChild(canvas);

    var gl =
      canvas.getContext("webgl", { alpha: true, antialias: true }) ||
      canvas.getContext("experimental-webgl", { alpha: true, antialias: true });

    if (!gl) {
      var fallback = document.createElement("div");
      fallback.className = "music-orb-fallback";
      wrap.innerHTML = "";
      wrap.appendChild(fallback);
      return;
    }

    var vsSrc = `
      attribute vec2 aPos;
      varying vec2 vUv;
      void main() {
        vUv = aPos * 0.5 + 0.5;
        gl_Position = vec4(aPos, 0.0, 1.0);
      }
    `;

    var fsSrc = `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uEnergy;
      uniform vec2 uC1;
      uniform vec2 uC2;
      uniform vec2 uC3;
      uniform vec2 uC4;
      uniform float uWarpAngle;
      uniform float uFoldAngle;
      uniform vec2 uWarpPhase;

      mat2 rot2(float a) {
        float c = cos(a);
        float s = sin(a);
        return mat2(c, -s, s, c);
      }

      // Smooth multi-axis liquid warp whose orientation drifts organically over time
      vec2 liquidWarp(vec2 p) {
        vec2 rp = rot2(uWarpAngle) * p;
        vec2 w = p;
        vec2 delta = vec2(
          0.25 * sin(rp.y * 2.05 + uWarpPhase.x) + 0.14 * cos(rp.x * 1.75 - uWarpPhase.y),
          0.25 * cos(rp.x * 1.95 - uWarpPhase.y) + 0.14 * sin(rp.y * 1.85 + uWarpPhase.x * 0.8)
        );
        w += rot2(-uWarpAngle * 0.6) * delta;
        return w;
      }

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float mask = 1.0 - smoothstep(0.97, 1.0, r);
        if (mask <= 0.001) {
          gl_FragColor = vec4(0.0);
          return;
        }

        // Subtle spherical lens curvature for plush 3D fullness
        float z = sqrt(max(0.0, 1.0 - r * r));
        vec2 sp = p * (0.86 + 0.22 * (1.0 - z));
        vec2 wp = liquidWarp(sp);

        // Exact saturated palette calibrated from reference orb
        vec3 cobalt     = vec3(0.247, 0.506, 1.000); // #3F81FF
        vec3 skyCyan    = vec3(0.040, 0.785, 0.990); // #0AC8FC
        vec3 deepViolet = vec3(0.320, 0.090, 0.980); // #5217FA
        vec3 periwinkle = vec3(0.490, 0.443, 1.000); // #7D71FF
        vec3 satinPink  = vec3(1.000, 0.460, 0.792); // #FF75CA
        vec3 softPearl  = vec3(0.960, 0.950, 1.000); // #F5F2FF

        // Smooth Gaussian lobes driven by organically wandering 2D attractors
        float wCyan   = exp(-1.20 * dot(wp - uC1, wp - uC1));
        float wPink   = exp(-1.12 * dot(wp - uC2, wp - uC2));
        float wViolet = exp(-1.32 * dot(wp - uC3, wp - uC3));
        float wPearl  = exp(-2.25 * dot(wp - uC4, wp - uC4));

        // Drifting base gradient orientation (never locked to one diagonal)
        vec2 baseDir = vec2(cos(uFoldAngle), sin(uFoldAngle));
        float diag = clamp(0.5 + 0.55 * dot(wp, baseDir), 0.0, 1.0);
        vec3 col = mix(cobalt, periwinkle, diag);

        // Blend dense silk color lobes smoothly (zero hollow/black gaps)
        col = mix(col, skyCyan,    clamp(wCyan * 0.96, 0.0, 1.0));
        col = mix(col, satinPink,  clamp(wPink * 0.96, 0.0, 1.0));
        col = mix(col, deepViolet, clamp(wViolet * 0.86, 0.0, 1.0));

        // Sweeping luminous silk fold along drifting angle
        vec2 foldAxis = rot2(uFoldAngle * 1.15) * wp;
        float waveBand = sin(foldAxis.x * 2.5 + foldAxis.y * 1.6 - uTime * 0.85);
        float silkSheen = smoothstep(0.35, 0.98, waveBand) * (0.28 + 0.12 * uEnergy);
        col = mix(col, softPearl, clamp(wPearl * 0.54 + silkSheen, 0.0, 0.70));

        // Plush 3D solid-sphere shading
        float coreBoost = 0.96 + 0.12 * z;
        col *= coreBoost;

        float rim = pow(1.0 - z, 3.0);
        col += mix(skyCyan, satinPink, diag) * rim * (0.16 + 0.10 * uEnergy);

        col = clamp(col, 0.0, 1.0);
        gl_FragColor = vec4(col * mask, mask);
      }
    `;

    function compile(type, src) {
      var sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    }

    var prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    var posLoc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    var locs = {
      uTime: gl.getUniformLocation(prog, "uTime"),
      uEnergy: gl.getUniformLocation(prog, "uEnergy"),
      uC1: gl.getUniformLocation(prog, "uC1"),
      uC2: gl.getUniformLocation(prog, "uC2"),
      uC3: gl.getUniformLocation(prog, "uC3"),
      uC4: gl.getUniformLocation(prog, "uC4"),
      uWarpAngle: gl.getUniformLocation(prog, "uWarpAngle"),
      uFoldAngle: gl.getUniformLocation(prog, "uFoldAngle"),
      uWarpPhase: gl.getUniformLocation(prog, "uWarpPhase"),
    };

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var rect = wrap.getBoundingClientRect();
      var size = Math.max(70, Math.round((rect.width || 70) * dpr));
      if (canvas.width !== size || canvas.height !== size) {
        canvas.width = size;
        canvas.height = size;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    resize();
    window.addEventListener("resize", resize);

    var reduceMotion =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Smooth wandering 2D spring-attractor for each silk color lobe
    function createWanderer(maxR) {
      var a = Math.random() * Math.PI * 2;
      var r = (0.3 + Math.random() * 0.55) * maxR;
      return {
        x: Math.cos(a) * r,
        y: Math.sin(a) * r,
        vx: 0,
        vy: 0,
        tx: Math.cos(a + 1.2) * r,
        ty: Math.sin(a + 1.2) * r,
        timer: 0.4 + Math.random() * 1.4,
        maxR: maxR,
      };
    }

    function pickTarget(w) {
      var a = Math.random() * Math.PI * 2;
      var r = (0.25 + Math.random() * 0.75) * w.maxR;
      w.tx = Math.cos(a) * r;
      w.ty = Math.sin(a) * r;
      w.timer = 0.7 + Math.random() * 1.6;
    }

    function stepWanderer(w, dt, speedScale) {
      var sdt = dt * speedScale;
      w.timer -= sdt;
      if (w.timer <= 0) pickTarget(w);

      // Gentle damped spring toward wandering target (silky organic curves)
      var stiffness = 2.4;
      var damping = 2.1;
      var ax = (w.tx - w.x) * stiffness - w.vx * damping;
      var ay = (w.ty - w.y) * stiffness - w.vy * damping;
      w.vx += ax * sdt;
      w.vy += ay * sdt;
      w.x += w.vx * sdt;
      w.y += w.vy * sdt;

      // Softly keep inside sphere bounds
      var dist = Math.hypot(w.x, w.y);
      if (dist > w.maxR * 1.1) {
        w.x = (w.x / dist) * w.maxR * 1.1;
        w.y = (w.y / dist) * w.maxR * 1.1;
      }
    }

    // Smooth angular wanderer so warp & sheen sweep direction randomly reverses/curves
    function createAngleDrift() {
      return {
        angle: Math.random() * Math.PI * 2,
        vel: (Math.random() - 0.5) * 0.8,
        targetVel: (Math.random() - 0.5) * 1.1,
        timer: 1.0 + Math.random() * 1.8,
      };
    }

    function stepAngleDrift(d, dt, speedScale) {
      var sdt = dt * speedScale;
      d.timer -= sdt;
      if (d.timer <= 0) {
        d.targetVel = (Math.random() - 0.5) * 1.5;
        d.timer = 1.0 + Math.random() * 2.2;
      }
      d.vel += (d.targetVel - d.vel) * Math.min(1, sdt * 1.4);
      d.angle += d.vel * sdt;
    }

    var w1 = createWanderer(0.72); // Cyan
    var w2 = createWanderer(0.74); // Pink
    var w3 = createWanderer(0.68); // Deep Violet
    var w4 = createWanderer(0.56); // Pearl Highlight

    var warpDrift = createAngleDrift();
    var foldDrift = createAngleDrift();

    var phaseX = Math.random() * 20;
    var phaseY = Math.random() * 20;
    var phaseDirX = Math.random() < 0.5 ? 1 : -1;
    var phaseDirY = Math.random() < 0.5 ? 1 : -1;
    var phaseFlipTimer = 1.8 + Math.random() * 2.5;

    var simTime = Math.random() * 10;
    var energy = 0.0;
    var last = performance.now();

    function draw(now) {
      var dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      var card = document.getElementById("music-card");
      var isPlaying = Boolean(card && card.classList.contains("is-playing"));
      var targetEnergy = isPlaying ? 1.0 : 0.0;
      energy += (targetEnergy - energy) * Math.min(1, dt * 4.0);

      var speed = isPlaying ? 2.6 : 1.15;
      if (!reduceMotion) {
        simTime += dt * speed;
        stepWanderer(w1, dt, speed);
        stepWanderer(w2, dt, speed);
        stepWanderer(w3, dt, speed);
        stepWanderer(w4, dt, speed);
        stepAngleDrift(warpDrift, dt, speed * 0.7);
        stepAngleDrift(foldDrift, dt, speed * 0.65);

        phaseFlipTimer -= dt * speed;
        if (phaseFlipTimer <= 0) {
          if (Math.random() < 0.5) phaseDirX = -phaseDirX;
          else phaseDirY = -phaseDirY;
          phaseFlipTimer = 1.6 + Math.random() * 2.6;
        }
        phaseX += dt * speed * 0.55 * phaseDirX;
        phaseY += dt * speed * 0.48 * phaseDirY;
      }

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(locs.uTime, simTime);
      gl.uniform1f(locs.uEnergy, energy);
      gl.uniform2f(locs.uC1, w1.x, w1.y);
      gl.uniform2f(locs.uC2, w2.x, w2.y);
      gl.uniform2f(locs.uC3, w3.x, w3.y);
      gl.uniform2f(locs.uC4, w4.x, w4.y);
      gl.uniform1f(locs.uWarpAngle, warpDrift.angle);
      gl.uniform1f(locs.uFoldAngle, foldDrift.angle);
      gl.uniform2f(locs.uWarpPhase, phaseX, phaseY);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      if (!reduceMotion) {
        requestAnimationFrame(draw);
      }
    }

    requestAnimationFrame(draw);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initMusicOrb);
  } else {
    initMusicOrb();
  }
})();
