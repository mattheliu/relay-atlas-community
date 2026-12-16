// Orthographic globe. The visible hemisphere and the hit test use the same inverse projection.
import { rad } from './world-index.js'
const frag = `#version 300 es
precision highp float;
uniform vec4 pose;
uniform vec2 size;
uniform sampler2D tex;
out vec4 result;
void main(){
 vec2 p=(gl_FragCoord.xy-.5*size)/pose.z;
 float rr=dot(p,p);
 if(rr>1.){result=vec4(0.);return;}
 float z=sqrt(max(.0,1.-rr)), ca=cos(pose.x),sa=sin(pose.x);
 float lat=asin(clamp(z*sa+p.y*ca,-1.,1.));
 float lon=pose.y+atan(p.x,z*ca-p.y*sa);
 vec2 uv=vec2(lon*.159154943+.5,.5-lat*.318309886);
 vec3 c=textureLod(tex,uv,max(0.,log2(652./pose.z))).rgb;
 vec2 grid=vec2(lon,lat)*3.819718634;
 vec2 f=abs(fract(grid+.5)-.5)/max(fwidth(grid),vec2(.00005));
 float g=(1.-smoothstep(.0,1.,min(f.x,f.y)))*.2;
 float rim=pow(1.-z,2.);
 float light=clamp(dot(vec3(p,z),vec3(-.36,.43,.82)),0.,1.);
 c=c*(.68+.46*light)+vec3(.022,.020,.007);
 c=mix(c,vec3(.97,.97,.79),g*(1.-rim)*min(1.,pose.w));
 c=mix(c,vec3(.43,.77,.80),.24*rim)+vec3(.20,.18,.13)*pow(rim,2.5);
 c+=.018*(fract(sin(dot(gl_FragCoord.xy,vec2(70.321,23.47)))*43143.52)-.5);
 float alpha=smoothstep(0.,1.3,(1.-sqrt(rr))*pose.z);
 result=vec4(c,alpha);
}`
function engine(canvas, image) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: false,
    antialias: false,
    depth: false,
    preserveDrawingBuffer: true,
  })
  if (!gl) return null
  const program = gl.createProgram()
  function add(type, src) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, src)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
  }
  add(
    gl.VERTEX_SHADER,
    '#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}',
  )
  add(gl.FRAGMENT_SHADER, frag)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  gl.generateMipmap(gl.TEXTURE_2D)
  const a = gl.getUniformLocation(program, 'pose'),
    s = gl.getUniformLocation(program, 'size')
  return (w, h, r, lat, lon, k) => {
    gl.viewport(0, 0, w, h)
    gl.uniform4f(a, lat * rad, lon * rad, r, 2 / k)
    gl.uniform2f(s, w, h)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}
// Software projection for laptops with disabled hardware acceleration.
function software(canvas, img) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const tmp = document.createElement('canvas')
  tmp.width = 2048
  tmp.height = 1024
  const t = tmp.getContext('2d')
  t.drawImage(img, 0, 0, tmp.width, tmp.height)
  const src = t.getImageData(0, 0, 2048, 1024).data
  return (w, h, r, lat, lon) => {
    const target = ctx.createImageData(w, h),
      out = target.data
    const ca = Math.cos(lat * rad),
      sa = Math.sin(lat * rad)
    for (let j = 0; j < h; j++) {
      const y = (h * 0.5 - j - 0.5) / r
      if (Math.abs(y) > 1) continue
      for (let i = 0; i < w; i++) {
        const x = (i + 0.5 - w * 0.5) / r
        if (x * x + y * y > 1) continue
        const z = Math.sqrt(1 - y * y - x * x),
          u = ((Math.atan2(x, z * ca - y * sa) + lon * rad) * 1024) / Math.PI + 1024,
          v = Math.min(1023, 512 - (Math.asin(z * sa + y * ca) * 1024) / Math.PI)
        const idx = 4 * ((Math.floor(u) & 2047) + 2048 * Math.floor(v)),
          o = 4 * (j * w + i)
        const light = 0.72 + 0.42 * Math.max(0, -0.36 * x + 0.43 * y + 0.82 * z)
        for (let a = 0; a < 3; a++) out[o + a] = src[idx + a] * light + 5
        out[o + 3] = 255
      }
    }
    ctx.putImageData(target, 0, 0)
  }
}
export async function sphere(canvas) {
  const image = new Image()
  image.src = 'data:image/webp;base64,EARTH_BASE'
  await image.decode()
  let paint
  try {
    paint = engine(canvas, image)
  } catch {}
  const useCPU = !paint
  if (!paint) {
    const fallback = document.createElement('canvas')
    paint = software(fallback, image)
    if (paint) {
      canvas.replaceWith(fallback)
      canvas = fallback
    }
  }
  if (!paint) return null
  return (width, height, r, lat, lon, zoom) => {
    const pixel = useCPU ? Math.min(1, 710 / width) : Math.min(2, Math.max(1.25, devicePixelRatio))
    const w = Math.round(width * pixel),
      h = Math.round(height * pixel)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    paint(w, h, r * pixel, lat, lon, zoom)
  }
}
