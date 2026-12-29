/* init-script builders: each returns text that runs before the page's scripts */
exports.probe = `(() => { const P = WebGL2RenderingContext.prototype; window.PX = { on: false, cb: null };
  const da = P.drawArrays; let armed = false; const bf = P.bindFramebuffer;
  P.drawArrays = function (m, a, n) { if (PX.on && m === this.TRIANGLES && n === 3 && !PX.busy) { PX.on = false; PX.busy = true; const g = this; const at = g.getParameter(g.ACTIVE_TEXTURE), fb = g.getParameter(g.FRAMEBUFFER_BINDING); g.activeTexture(g.TEXTURE0); const t = g.getParameter(g.TEXTURE_BINDING_2D); if (!PX.f) PX.f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, PX.f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); const w = TF.gl.pw, h = TF.gl.ph; if (!PX.buf || PX.buf.length !== w * h * 4) PX.buf = new Float32Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.FLOAT, PX.buf); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, null, 0); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.activeTexture(at); PX.busy = false; } return da.call(this, m, a, n); }; })();`;
/* mark every pow() with a negative base and every NaN/Inf output. norm: extra relative error put into normalize() to stand for GPUs with a 2-ulp inversesqrt */
exports.mark = (norm = 0, sq = 0, intOk = 0) => `(() => { const P = WebGL2RenderingContext.prototype, ss = P.shaderSource; window.SITES = []; 
  P.shaderSource = function (sh, src) { if (/void main/.test(src) && /layout\\(location=0\\) out vec4 oC/.test(src)) {
      const name = src; let body = src; const id0 = SITES.length; const head = body.indexOf('struct Surf');
      body = body.slice(0, head) + 'float gBad=-1.;float PW(float id,float x,float y){if(x<0.${sq ? '' : intOk ? '&&fract(y)!=0.' : '&&y!=2.'})gBad=id;return y==2.?x*x:pow(max(x,0.),y);}\\n' + body.slice(head).replace(/\\bpow\\(/g, (m, off, all) => { const id = SITES.length; SITES.push(all.slice(Math.max(0, off - 40), off + 60).replace(/\\n/g, ' ')); return 'PW(' + id + '.,'; });
      ${norm ? `body = body.replace('float gBad=-1.;', 'float gBad=-1.;vec2 NZ(vec2 v){return normalize(v);}vec3 NZ(vec3 v){return v*(inversesqrt(dot(v,v))*(1.+${norm.toExponential()}));}\\n'); { const k = body.indexOf('vec2 NZ(vec2 v)'); const e = body.indexOf('\\n', k); body = body.slice(0, e) + body.slice(e).replace(/\\bnormalize\\(/g, 'NZ('); }` : ''}
      /* outputs */
      body = body.replace('if(uMR.w>.5){oC=vec4((s.alb+s.emit)*s.alpha,s.alpha);return;}', 'if(uMR.w>.5){oC=vec4((s.alb+s.emit)*s.alpha,s.alpha);if(gBad>-.5)oC=vec4(gBad,0.,60000.,1.);if(any(isnan(oC))||any(isinf(oC)))oC=vec4(2000.,0.,60000.,1.);return;}');
      body = body.replace('oC=vec4(c*s.alpha,s.alpha);}', 'oC=vec4(c*s.alpha,s.alpha);if(gBad>-.5)oC=vec4(gBad,0.,60000.,1.);if(any(isnan(oC))||any(isinf(oC)))oC=vec4(2000.,1.,60000.,1.);}');
      src = body; }
    return ss.call(this, sh, src); }; })();`;
/* a GPU whose pow(negative, y) is NaN (constant exponent 2 assumed folded to x*x). prop: 0 = min(NaN,40) gives 40, 1 = NaN survives min() */
exports.nan = (norm = 0, prop = 0) => `(() => { const P = WebGL2RenderingContext.prototype, ss = P.shaderSource; P.shaderSource = function (sh, src) {
    if (/layout\\(location=0\\) out vec4 oC/.test(src)) { const h = src.indexOf('struct Surf'); src = src.slice(0, h) + 'uniform float uZz;float NW(float x,float y){if(y==2.)return x*x;if(x<0.)return uintBitsToFloat(0x7fc00000u+uint(uZz));return pow(max(x,0.),y);}vec2 NZ(vec2 v){return normalize(v);}vec3 NZ(vec3 v){return v*(inversesqrt(dot(v,v))*(1.+${norm.toExponential()}));}\\n' + src.slice(h).replace(/\\bpow\\(/g, 'NW(')${norm ? `.replace(/\\bnormalize\\(/g, 'NZ(')` : ''}; }
    ${prop ? `if (/uniform float uTh;/.test(src)) src = src.replace('c=min(c,vec4(40.));', 'if(any(isnan(c))){o=vec4(uintBitsToFloat(0x7fc00000u+uint(uTh*0.)));return;}c=min(c,vec4(40.));');` : ''}
    return ss.call(this, sh, src); }; })();`;
/* 16-bit sampler results, as a phone gives for a sampler2D without a precision word. what: 'depth' only, or 'all' texture reads */
exports.half = (what = 'depth') => `(() => { const P = WebGL2RenderingContext.prototype, ss = P.shaderSource; const DEF = 'float H1(float x){return unpackHalf2x16(packHalf2x16(vec2(x,0.))).x;}vec4 H4(vec4 v){vec2 a=unpackHalf2x16(packHalf2x16(v.xy)),b=unpackHalf2x16(packHalf2x16(v.zw));return vec4(a,b);}\\n';
  P.shaderSource = function (sh, src) { const put = s => s.replace(/(precision highp float;)/, '$1' + DEF);
    if (/uniform sampler2D uA,uB,uC,uD;/.test(src)) { src = put(src); src = src.replace('lin(texture(uD,p).r)', 'lin(H1(texture(uD,p).r))'); if ('${what}' === 'all') src = src.replace(/texture\\((u[ABC]),([^;]*?)\\)\\.(rgb|r|b)/g, 'H4(texture($1,$2)).$3'); }
    else if ('${what}' === 'all' && /layout\\(location=0\\) out vec4 oC/.test(src)) { src = put(src); src = src.replace(/textureLod\\(uRefl,uv,rough\\*7\\.\\)/g, 'H4(textureLod(uRefl,uv,rough*7.))').replace(/texture\\(uMap,((?:[^()]|\\([^()]*\\)|\\((?:[^()]|\\([^()]*\\))*\\))*)\\)/g, 'H4(texture(uMap,$1))'); }
    else if ('${what}' === 'all' && /uniform sampler2D uA/.test(src)) { src = put(src); src = src.replace(/texture\\((u[AB]),((?:[^()]|\\([^()]*\\))*)\\)/g, 'H4(texture($1,$2))'); }
    return ss.call(this, sh, src); }; })();`;
/* no float render targets */
exports.nofloat = `(() => { const P = WebGL2RenderingContext.prototype, ge = P.getExtension; P.getExtension = function (n) { return /color_buffer/.test(n) ? null : ge.call(this, n); }; })();`;
