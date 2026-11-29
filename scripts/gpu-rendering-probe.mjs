export function installGpuProbe(quality, legacyTimer, profileLayers, shadowTelemetry = false) {
  localStorage.setItem('monopoly-graphics-quality', quality);
  localStorage.setItem('monopoly-audio-muted', 'true');
  let seed = 10425058;
  Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;

  const webgl = WebGL2RenderingContext.prototype;
  const getExtension = webgl.getExtension;
  const getParameter = webgl.getParameter;
  const extension = 'EXT_disjoint_timer_query_webgl2';
  const sync = { calls: 0, ms: 0 };
  webgl.getExtension = function (name) {
    return name === extension && !legacyTimer ? null : getExtension.call(this, name);
  };
  webgl.getParameter = function (name) {
    if (name !== 0x8fbb) return getParameter.call(this, name);
    const start = performance.now();
    try { return getParameter.call(this, name); }
    finally { sync.calls++; sync.ms += performance.now() - start; }
  };

  const shaderLabels = new WeakMap(), programLabels = new WeakMap();
  const targets = new WeakMap(), programs = new WeakMap();
  let measurement;
  if (profileLayers) {
    const shaderSource = webgl.shaderSource, attachShader = webgl.attachShader;
    const useProgram = webgl.useProgram, getUniformLocation = webgl.getUniformLocation, uniform1f = webgl.uniform1f;
    const alphaLocations = new WeakSet();
    webgl.shaderSource = function (shader, source) {
      const label = source.includes('opticalDepth') && source.includes('CLOUD_STEPS') ? 'cloudDeck'
        : source.includes('cloudDisplayLight') && source.includes('uCloud') ? 'cloudBanks'
        : source.includes('uSky') && source.includes('uRadiusSq') ? 'sun'
        : source.includes('uSky') && source.includes('gl_FragColor=texture2D(uSky,vUv)') ? 'sky'
        : source.includes('terrainOpacity') && source.includes('uCoolMist') ? (source.includes('#define DOUBLE_SIDED') ? 'mountains' : 'islets')
        : source.includes('vCascade') && source.includes('float crest') ? 'waterfallSheets'
        : source.includes('vRole') && source.includes('vSeed') && source.includes('float cloud') ? 'waterfallSpray'
        : source.includes('gl_PointSize = size * 25.') ? 'sparkles' : null;
      if (label) shaderLabels.set(shader, label);
      return shaderSource.call(this, shader, source);
    };
    webgl.attachShader = function (program, shader) {
      const label = shaderLabels.get(shader);
      if (label) programLabels.set(program, label);
      return attachShader.call(this, program, shader);
    };
    webgl.useProgram = function (program) {
      programs.set(this, program);
      return useProgram.call(this, program);
    };
    webgl.getUniformLocation = function (program, name) {
      const location = getUniformLocation.call(this, program, name);
      if (location && name === 'alphaTest') alphaLocations.add(location);
      return location;
    };
    webgl.uniform1f = function (location, value) {
      const program = programs.get(this);
      if (program && alphaLocations.has(location)) {
        // SakuraTree3D uses the shared Three.js material with this leaf cutoff.
        if (Math.abs(value - .18) < .00001) programLabels.set(program, 'sakuraLeaves');
        else if (programLabels.get(program) === 'sakuraLeaves') programLabels.delete(program);
      }
      return uniform1f.call(this, location, value);
    };
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const draw = webgl[name];
      webgl[name] = function (...args) {
        const state = measurement;
        const label = targets.get(this) ? 'shadow' : programLabels.get(programs.get(this));
        if (state?.context !== this || !label) return draw.apply(this, args);
        state.draws[label] = (state.draws[label] ?? 0) + 1;
        if (name.endsWith('Instanced')) state.instances[label] = (state.instances[label] ?? 0) + args.at(-1);
        // Individual draws of the chosen layer are summed by rendered frame.
        const query = label === state.label && state.frames % 4 === 0 ? startQuery(state) : null;
        try { return draw.apply(this, args); }
        finally { if (query) finishQuery(state, query); }
      };
    }
  }
  if (profileLayers || shadowTelemetry) {
    const bindFramebuffer = webgl.bindFramebuffer, clear = webgl.clear;
    webgl.bindFramebuffer = function (target, buffer) {
      if (target === this.FRAMEBUFFER || target === this.DRAW_FRAMEBUFFER) targets.set(this, buffer);
      return bindFramebuffer.call(this, target, buffer);
    };
    webgl.clear = function (mask) {
      const state = measurement;
      if (state?.context === this) {
        if (!state.cleared) {
          state.cleared = true;
          if (state.label === 'frame' && state.frames % 4 === 0) state.frameQuery = startQuery(state);
        }
        if (targets.get(this) && mask & this.DEPTH_BUFFER_BIT) state.shadowPasses++;
      }
      return clear.call(this, mask);
    };
  }

  function startQuery(state) {
    if (!state.timer || state.pending.length >= 96) return null;
    const query = state.context.createQuery();
    if (!query) return null;
    state.context.beginQuery(state.timer.TIME_ELAPSED_EXT, query);
    return query;
  }
  function finishQuery(state, query) {
    state.context.endQuery(state.timer.TIME_ELAPSED_EXT);
    state.pending.push({ query, frame: state.frames });
  }
  function drain(state) {
    const gl = state.context;
    while (state.pending.length && gl.getQueryParameter(state.pending[0].query, gl.QUERY_RESULT_AVAILABLE)) {
      const { query, frame } = state.pending.shift();
      state.times[frame] = (state.times[frame] ?? 0) + gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(query);
    }
  }

  window.gpuProbe = {
    sync,
    start(label) {
      const context = document.querySelector('canvas[data-engine]').getContext('webgl2');
      const timer = label === 'shadows' ? null : getExtension.call(context, extension);
      const state = { label, context, timer, frames: 0, pending: [], times: {}, draws: {}, instances: {}, shadowPasses: 0 };
      measurement = state;
      state.unobserve = window.__graphicsAudit.observeRender(() => {
        if (state.frameQuery) finishQuery(state, state.frameQuery);
        state.frameQuery = null;
        state.cleared = false;
        state.frames++;
      });
      if (timer) state.poll = setInterval(() => drain(state), 175);
    },
    async stop() {
      const state = measurement;
      measurement = undefined;
      state.unobserve();
      clearInterval(state.poll);
      const deadline = performance.now() + 2500;
      while (state.pending.length && performance.now() < deadline) {
        await new Promise(resolve => setTimeout(resolve, 80));
        drain(state);
      }
      for (const { query } of state.pending) state.context.deleteQuery(query);
      // Check for resets once after the window. Normal pacing runs use no timer.
      const disjoint = state.timer ? getParameter.call(state.context, state.timer.GPU_DISJOINT_EXT) : false;
      return { frames: state.frames, timer: !!state.timer, disjoint, draws: state.draws, instances: state.instances, shadowPasses: state.shadowPasses,
        droppedQueries: state.pending.length, samples: disjoint ? [] : Object.values(state.times) };
    },
  };
}
