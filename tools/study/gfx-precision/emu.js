/* Same frozen moment, several "GPUs": the shader hook adds a uEmu switch to every fragment shader.
   0 as here (32 bit)  1 depth read as 16 bit (what lowp sampler2D uD gives)  2 every colour/reflection/picture read + depth 16 bit
   3 = 2 + screen-space hashes computed in 16 bit   4 = 2 + world position and view vector 16 bit   5 = as 0 but shadow rotation from a proper integer hash
   6 = as 0, no depth of field   7 = as 0, no grain */
exports.init = `(() => { const P = WebGL2RenderingContext.prototype, ss = P.shaderSource, up = P.useProgram; window.EMU = 0;
  const DEF = 'uniform float uEmu;float H1(float x){return unpackHalf2x16(packHalf2x16(vec2(x,0.))).x;}vec2 H2(vec2 v){return unpackHalf2x16(packHalf2x16(v));}vec3 H3(vec3 v){return vec3(H2(v.xy),H1(v.z));}vec4 H4(vec4 v){return vec4(H2(v.xy),H2(v.zw));}vec4 S4(vec4 v){return uEmu>1.5&&uEmu<4.5?H4(v):v;}float D1(float d){return uEmu>.5&&uEmu<4.5?H1(d):d;}\\n' +
   'float hh16(vec2 p){p=H2(p);p=fract(H2(p*H2(vec2(123.34,456.21))));p=H2(p+H1(H1(p.x*H1(p.x+45.32))+H1(p.y*H1(p.y+45.32))));return fract(H1(p.x*p.y));}\\n' +
   'float hpcg(vec2 q){uvec2 v=uvec2(q);v=v*1664525u+1013904223u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;return float(v.x>>8u)/16777216.;}\\n';
  P.shaderSource = function (sh, src) { if (!/gl_Position/.test(src) && /precision highp float;/.test(src) && /void main\\(\\)\\{./.test(src) && !/void main\\(\\)\\{\\}/.test(src)) {
      let s = src;
      s = s.replace('lin(texture(uD,p).r)', 'lin(D1(texture(uD,p).r))').replace(/texture\\((u[ABC]),((?:[^()]|\\((?:[^()]|\\([^()]*\\))*\\))*)\\)/g, 'S4(texture($1,$2))');
      s = s.replace('textureLod(uRefl,uv,rough*7.)', 'S4(textureLod(uRefl,uv,rough*7.))').replace(/texture\\(uMap,((?:[^()]|\\((?:[^()]|\\([^()]*\\))*\\))*)\\)/g, 'S4(texture(uMap,$1))');
      s = s.replace('a=hash21(gl_FragCoord.xy)*6.28', 'a=(uEmu>4.5&&uEmu<5.5?hpcg(gl_FragCoord.xy):uEmu>2.5&&uEmu<3.5?hh16(gl_FragCoord.xy):hash21(gl_FragCoord.xy))*6.28');
      s = s.replace('c+=(h(uv*uRes+fract(uTime)*61.)-.5)*uGrain;', 'c+=uEmu>6.5?vec3(0):vec3(((uEmu>2.5&&uEmu<3.5?fract(H1(H1(sin(H1(dot(H2(uv*uRes+fract(uTime)*61.),H2(vec2(12.9898,78.233))))))*43758.5)):h(uv*uRes+fract(uTime)*61.))-.5)*uGrain);');
      s = s.replace('if(uDof>0.){', 'if(uDof>0.&&!(uEmu>5.5&&uEmu<6.5)){');
      if (/layout\\(location=0\\) out vec4 oC/.test(s)) { const k = s.indexOf('struct Surf'), m = s.indexOf('void main(){if(uClip'); s = s.slice(0, m) + 'void main(){vec3 vW=vW;if(uEmu>3.5&&uEmu<4.5)vW=H3(vW);if(uClip' + s.slice(m + 'void main(){if(uClip'.length); }
      src = s.replace('precision highp float;', 'precision highp float;' + DEF); }
    return ss.call(this, sh, src); };
  P.useProgram = function (p) { up.call(this, p); if (p) { if (p.__e === undefined) p.__e = this.getUniformLocation(p, 'uEmu'); if (p.__e) this.uniform1f(p.__e, window.EMU); } };
  window.addEventListener('DOMContentLoaded', () => { const of = TF.flash; window.FL = []; TF.flash = (...a) => { FL.push(a); if (FL.length > 24) FL.shift(); of(...a); };
    /* settle one real frame, then redraw that same moment as many times as wanted */
    window.FREEZE = () => { FL.length = 0; TF.debug.draw(); window.FZ = FL.slice(); }; window.AGAIN = e => { window.EMU = e; FZ.forEach(a => of(...a)); TF.gl.render(0); }; });
})();`;
