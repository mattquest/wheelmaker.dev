// The few WebGL2 helpers everything else uses.
export const SCREEN = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
export const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
`;
export const NOISE = `
float h11(float n){return fract(fract(n*.1031)*(n*.1031+33.33)*2.17+n*.0137);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.1;a*=.5;}return s;}
`;

/** Compiles now, reports later: linked() waits for a whole set of them, so they build side by side. */
export function program(gl, vertex, fragment, attributes = []) {
    const id = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(id, shader);
    }
    attributes.forEach((name, i) => gl.bindAttribLocation(id, i, name));
    gl.linkProgram(id);
    const u = {};
    return {
        id, u,
        ready() {
            if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) {
                const logs = gl.getAttachedShaders(id).map((s) => gl.getShaderInfoLog(s)).join("\n");
                throw new Error(`Shader failed: ${gl.getProgramInfoLog(id)}\n${logs}`);
            }
            const count = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS) || 0;
            for (let i = 0; i < count; i++) {
                const name = gl.getActiveUniform(id, i).name;
                u[name] = gl.getUniformLocation(id, name);
            }
        },
    };
}

/** Waits until every program is built, without holding up the page if the browser can say how far they are. After ten seconds it stops asking and holds up the page. */
export async function linked(gl, programs) {
    const soon = gl.getExtension("KHR_parallel_shader_compile"), patience = performance.now() + 10_000;
    while (soon && performance.now() < patience && !gl.isContextLost() && programs.some((p) => !gl.getProgramParameter(p.id, soon.COMPLETION_STATUS_KHR))) await new Promise((next) => setTimeout(next, 16));
    if (gl.isContextLost()) await new Promise(() => {});         // whoever takes up a new canvas starts again from there
    for (const p of programs) p.ready();
}

export function target(gl, w, h, format, { mips = false, wrap = gl.CLAMP_TO_EDGE } = {}) {
    const tex = gl.createTexture(), fbo = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, format, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fbo, w, h };
}
