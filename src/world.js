/** Original handmade relief. Units are model units, not geographic coordinates.
 * X goes right, Y is up, Z is towards the viewer. Batch repeated pieces by shape. */
import * as T from 'three'

const TAU = Math.PI * 2,
  PI = Math.PI
const box = new T.BoxGeometry(),
  cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  cone = new T.ConeGeometry(0.5, 1, 10),
  rock = new T.DodecahedronGeometry(0.5),
  sphere = new T.IcosahedronGeometry(0.5, 1)
const brick = '#ae4f31',
  stone = '#e6dec6',
  cream = '#fcf0ce',
  wine = '#94351f',
  red = '#cf4320',
  gold = '#eca12a',
  ink = '#233c42',
  wood = '#644532',
  pine = '#356650'
const v = (x, y, z) => new T.Vector3(x, y, z)
function rng(n) {
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296
}
function makeWorkshop(root) {
  const shapes = new Map(),
    matrix = new T.Matrix4(),
    rot = new T.Quaternion(),
    local = new T.Object3D(),
    tint = new T.Color()
  let base = new T.Matrix4()
  const set = (x, y, z, angle, f) => {
    const old = base
    base = old.clone().multiply(matrix.makeRotationY(angle).setPosition(x, y, z))
    f()
    base = old
  }
  function part(g, x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0) {
    let a = shapes.get(g)
    if (!a) shapes.set(g, (a = { m: [], c: [] }))
    local.position.set(x, y, z)
    local.scale.set(w, h, d)
    local.rotation.set(rx, ry, rz)
    local.updateMatrix()
    matrix.multiplyMatrices(base, local.matrix)
    matrix.toArray(a.m, a.m.length)
    tint.set(color).toArray(a.c, a.c.length)
  }
  const cube = (x, y, z, w, h, d, c, ry = 0, rx = 0, rz = 0) =>
    part(box, x, y, z, w, h, d, c, rx, ry, rz)
  const cyl = (x, y, z, r, h, c) => part(cylinder, x, y, z, r * 2, h, r * 2, c)
  function rod(a, b, r, c, square = false) {
    const vec = b.clone().sub(a),
      len = vec.length(),
      g = square ? box : cylinder
    rot.setFromUnitVectors(v(0, 1, 0), vec.normalize())
    const e = new T.Euler().setFromQuaternion(rot)
    part(g, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, r, len, r, c, e.x, e.y, e.z)
  }
  function finish() {
    for (const [g, a] of shapes) {
      let mesh = new T.InstancedMesh(
        g,
        new T.MeshStandardMaterial({ roughness: 1, flatShading: true }),
        a.c.length / 3,
      )
      mesh.instanceMatrix.array.set(a.m)
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(a.c), 3)
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.frustumCulled = false
      root.add(mesh)
    }
  }
  return { part, cube, cyl, set, rod, finish }
}
export function sculpt(root) {
  const { cube: B, cyl: C, rod: L, part: P, set, finish } = makeWorkshop(root)
  const R = rng(130265),
    pick = (a) => a[Math.floor(R() * a.length)]
  const texture = (hex, t) => new T.Color(hex).multiplyScalar(t)
  const animals = [],
    boats = [],
    orbit = new T.Group()
  const earth = [],
    uvcolor = [],
    water = [],
    banks = []
  // Mountain terraces around the two arms of the river
  function ellipse(x, z, a, b, w, d) {
    return 1 - ((x - a) / w) ** 2 - ((z - b) / d) ** 2
  }
  function bed(x, z) {
    const channel = 2.52 + 0.97 * Math.cos(z * 0.8) - 0.19 * z
    const wav =
      0.038 * Math.sin(4 * x + z * 3) +
      0.053 * Math.sin(5 * z - x * 1.4) +
      0.018 * Math.sin(8 * x - 7 * z)
    const west = Math.min(
      Math.max(
        ellipse(x, z, -2.31, 0.15, 5.89, 6.55),
        ellipse(x, z, -0.8, -3.5, 4.26, 4.22),
        ellipse(x, z, -5.6, -0.05, 3.02, 3.06),
        ellipse(x, z, -1.7, 3.92, 3.37, 3.24),
      ),
      (channel - x - 1.38) * 0.62,
    )
    const east = Math.min(
      Math.max(ellipse(x, z, 5.49, -0.9, 2.66, 5.94), ellipse(x, z, 6.13, 0.17, 2.58, 3.39)),
      (x - channel - 1.22) * 0.82,
    )
    return Math.max(west, east) + wav
  }
  function soil(x, z) {
    let b = bed(x, z),
      y = 0.31 + Math.max(0, b) * 0.092
    const mountain = (cx, cz, w, d, h) => h * Math.max(0, ellipse(x, z, cx, cz, w, d)) ** 1.6
    y +=
      mountain(-0.35, -3.9, 3.63, 3.62, 1.37) +
      mountain(-3.45, -4.87, 2.23, 2.36, 1.58) +
      mountain(-6.05, -2.96, 2.22, 1.85, 0.87)
    y += mountain(5.96, -2.87, 2.26, 3.47, 1.46) + mountain(7.56, -0.99, 1.45, 1.23, 0.67)
    y += 0.065 * Math.sin(x * 4) * Math.cos(z * 4) + 0.11 * Math.sin(z * 2 + x)
    if (x < -2.09 && z > -2.28 && z < 1.77) y = 0.44
    if (x < 1.5 && z > 1.77) y = 0.36
    if (Math.abs(x + 0.25) < 1.5 && Math.abs(z + 3.48) < 1.42) y = 1.65
    if ((x - 5.93) ** 2 + (z + 2.68) ** 2 < 1.33) y = 1.59
    return -0.13 + Math.min(1, Math.max(0, (b + 0.04) * 8)) * (y + 0.13)
  }
  function tri(arr, a, b, c) {
    arr.push(...a, ...b, ...c)
  }
  const p = [],
    step = 0.158
  for (let i = 0; i <= 118; i++) {
    p[i] = []
    for (let j = 0; j <= 107; j++) {
      const x = (i - 59 + (R() - 0.5) * 0.57) * step,
        z = (j - 54 + (R() - 0.5) * 0.57) * step,
        y = soil(x, z)
      p[i][j] = [x, y, z]
      if (i === 0 || j === 0) continue
      const a = p[i - 1][j - 1],
        b = p[i - 1][j],
        c = p[i][j],
        d = p[i][j - 1]
      for (const Q of [
        [a, b, c],
        [a, c, d],
      ]) {
        const yy = Q.reduce((n, t) => n + t[1], 0) / 3,
          steep = Math.max(...Q.map((t) => t[1])) - Math.min(...Q.map((t) => t[1]))
        const shore = bed(x, z)
        if (yy > -0.11) {
          tri(earth, ...Q)
          const col = texture(
            yy < 0.12
              ? '#d8bc83'
              : steep > 0.235
                ? '#998c70'
                : yy > 1
                  ? '#689059'
                  : z > 1.8
                    ? '#abb36a'
                    : '#93ac5c',
            0.91 + 0.16 * R(),
          )
          for (let k = 0; k < 3; k++) uvcolor.push(col.r, col.g, col.b)
        }
        if (shore < 0.16) {
          const edge =
            ellipse(x, z, -0.2, 0.2, 9.46, 8.04) + 0.036 * Math.sin(x * 2.5) * Math.cos(z * 2)
          if (edge > -0.03) {
            for (const [x1, , z1] of Q) water.push(x1, 0, z1)
            const col = texture(
              shore > -0.13 ? '#77bfae' : shore > -0.28 ? '#4eada3' : '#328e93',
              0.97 + 0.05 * R(),
            )
            for (let k = 0; k < 3; k++) banks.push(col.r, col.g, col.b)
          }
        }
      }
    }
  }
  function terrain(arr, cols) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(arr, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
    g.computeVertexNormals()
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, flatShading: true })
    if (arr === water) {
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader =
          'varying vec2 shore;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nshore = position.xz;',
          )
        shader.fragmentShader =
          'varying vec2 shore;\n' +
          shader.fragmentShader.replace(
            '#include <color_fragment>',
            `
         #include <color_fragment>
         vec2 p=(shore-vec2(-.2,.2))/vec2(9.48,8.03);
         float d=dot(p,p)+.033*sin(shore.x*2.5)*cos(shore.y*2.)+.007*sin(shore.x*4.+shore.y*9.);
         if(d>.962)discard;
         float fade=smoothstep(.72,.98,d);
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.65,.82,.70),fade*.78);
         if(d>.78&&fract(d*20.)>.885)diffuseColor.rgb+=.192;
       `,
          )
      }
    }
    const mesh = new T.Mesh(g, mat)
    mesh.castShadow = arr === earth
    mesh.receiveShadow = true
    root.add(mesh)
  }
  terrain(earth, uvcolor)
  terrain(water, banks)
  // waterline, ripples and pebbles
  for (let j = 0; j < 1180; j++) {
    const x = R() * 18.6 - 9.3,
      z = R() * 16 - 8,
      b = bed(x, z)
    if (b < -0.04 && b > -0.2 && R() > 0.52) {
      const w = 0.08 + R() * 0.38
      P(
        rock,
        x,
        0.026,
        z,
        w,
        0.55 * w,
        w * 0.77,
        pick(['#aaa587', '#c0b799', '#767d6b']),
        R(),
        R() * 2,
      )
    } else if (b < -0.13 && ellipse(x, z, -0.2, 0.2, 9.46, 8.04) > 0.078)
      B(
        x,
        0.012,
        z,
        0.05 + R() * 0.26,
        0.009,
        0.009 + R() * 0.019,
        pick(['#b5dbcc', '#aadacc', '#63b6ab', '#77c3b8']),
        -0.06,
      )
  }
  // Wall foundations and miniature railings
  function terrace(x, y, z, w, d, h, rails = true) {
    B(x, y - h / 2, z, w, h, d, '#bcb095')
    B(x, y, z, w + 0.1, 0.073, d + 0.1, stone)
    B(x, y - 0.118, z, w + 0.04, 0.046, d + 0.04, '#e0d5b8')
    if (!rails) return
    for (let i = 0; i < 4; i++)
      set(x, y, z, (i * PI) / 2, () => {
        const len = i % 2 ? d : w,
          edge = (i % 2 ? w : d) / 2
        let n = Math.ceil(len / 0.215)
        for (let k = 0; k <= n; k++) {
          const xx = (k / n - 0.5) * len
          if (i === 0 && Math.abs(xx) < 0.47) continue
          B(xx, 0.115, edge, 0.052, 0.226, 0.052, cream)
          if (k < n && !(i === 0 && Math.abs(xx + len / n / 2) < 0.49))
            B(xx + len / n / 2, 0.173, edge, len / n, 0.034, 0.043, stone)
        }
      })
  }
  // Curving hip roofs with turned tips, ridge caps and individually radiating tile seams.
  function roof(y, w, h, clr) {
    const half = w / 2,
      N = 18
    const point = (u, t) =>
      v(
        u * half * (1 - t * 0.85),
        y + h * (0.61 * t * t + 0.39 * t + 0.32 * Math.abs(u) ** 3 * (1 - t) ** 3),
        half * (1 - 0.86 * t),
      )
    const positions = []
    for (let n = 0; n < N; n++) {
      const u = (n * 2) / N - 1,
        j = ((n + 1) * 2) / N - 1
      for (let m = 0; m < 4; m++) {
        const q = m / 4,
          e = (m + 1) / 4
        const a = point(u, q).toArray(),
          b = point(j, q).toArray(),
          c = point(j, e).toArray(),
          d = point(u, e).toArray()
        tri(positions, a, b, c)
        tri(positions, a, c, d)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.computeVertexNormals()
    g.setIndex([...Array(positions.length / 3).keys()])
    for (let side = 0; side < 4; side++)
      set(0, 0, 0, (side * PI) / 2, () => {
        P(g, 0, 0, 0, 1, 1, 1, clr)
        for (let i = 0; i <= N; i++) {
          const u = (i * 2) / N - 1,
            ed = i === 0 || i === N
          for (let k = 0; k < 3; k++)
            L(
              point(u, k / 3),
              point(u, (k + 1) / 3),
              ed ? 0.048 : 0.012,
              ed ? '#778b75' : '#52726c',
              true,
            )
          if (i < N) L(point(u, 0), point(((i + 1) * 2) / N - 1, 0), 0.048, '#244440', true)
        }
        const a = point(1, 0)
        L(a, a.clone().add(v(0.055, 0.105, 0.042)), 0.034, '#5a6350', true)
      })
    B(0, y + h, 0, w * 0.16, 0.081, w * 0.16, '#38564e')
  }
  set(-0.18, 1.7, -3.36, -0.21, () => {
    terrace(0, 0.081, 0, 3.2, 2.94, 1.02)
    terrace(0, 0.246, 0, 2.66, 2.43, 0.156, false)
    for (let n = 0; n < 22; n++) B(0, 0.194 - n * 0.067, 1.19 + 0.11 * n, 0.92, 0.202, 0.139, stone)
    for (let side of [-1, 1])
      L(v(side * 0.49, 0.339, 1.21), v(side * 0.49, -1.09, 3.56), 0.095, cream, true)
    for (let i = 0; i < 5; i++) {
      let w = 1.76 - i * 0.183,
        y = 0.26 + i * 0.542,
        h = i === 0 ? 0.531 : 0.365
      if (i) y += 0.166
      B(0, y + h / 2, 0, w, h, w, wood)
      B(0, y + h - 0.016, 0, w + 0.45, 0.125, w + 0.45, red)
      B(0, y + h + 0.063, 0, w + 0.58, 0.054, w + 0.58, '#b58643')
      for (let side = 0; side < 4; side++)
        set(0, 0, 0, (side * PI) / 2, () => {
          for (let n = -3; n <= 3; n++) {
            const x = (n * w) / 6
            B(x, y + h / 2, w * 0.5 + 0.011, 0.05, h, 0.04, '#cc6231')
            C(x, y + h / 2, w * 0.5 + 0.111, 0.038, h + 0.01, wine)
            B(x, y + h - 0.09, w * 0.5 + 0.14, 0.113, 0.085, 0.14, '#ba5825')
            B(x, y + h - 0.135, w * 0.5 + 0.14, 0.06, 0.053, 0.067, cream)
            if (n === 3) continue
            B(x + w / 12, y + h * 0.48, w * 0.5 + 0.018, w / 6 - 0.052, h * 0.411, 0.024, '#293b32')
            if (i) {
              B(x, y + 0.094, w * 0.5 + 0.185, 0.04, 0.195, 0.042, red)
              B(x + w / 12, y + 0.137, w * 0.5 + 0.185, w / 6, 0.025, 0.04, gold)
            }
          }
          if (i === 0) {
            B(0, y + 0.17, w * 0.5 + 0.046, 0.42, 0.34, 0.064, '#342920')
            B(0, y + h - 0.1, w * 0.5 + 0.232, 0.4, 0.15, 0.024, '#173434')
          }
        })
      roof(y + h + 0.044, w + 0.99, i === 4 ? 0.562 : 0.302, '#25494a')
    }
    C(0, 3.75, 0, 0.043, 0.521, gold)
    P(sphere, 0, 3.91, 0, 0.125, 0.135, 0.125, gold)
  })
  function pineTree(x, y, z, h, fall = false) {
    C(x, y + h * 0.21, z, h * 0.033, h * 0.51, wood)
    const green = pick(['#254f42', '#32624b', '#2c5c52', '#306c56', '#3e7251', '#42804c'])
    if (R() < 0.47 && !fall) {
      for (let i = 0; i < 3; i++) {
        const d = h * (0.59 - i * 0.118)
        P(
          cone,
          x,
          y + h * (0.484 + 0.17 * i),
          z,
          d,
          h * (0.52 - i * 0.071),
          d,
          texture(green, 0.96 + i * 0.16),
          0,
          R(),
        )
      }
    } else {
      let color = fall
        ? pick(['#b54520', '#df5925', '#de8f21', '#ecac35', '#a43317'])
        : pick([
            '#57883d',
            '#7d9d38',
            '#96a944',
            '#346f42',
            '#427f4a',
            '#4a6e31',
            '#226342',
            '#809c42',
          ])
      for (let i = 0; i < 7; i++) {
        const t = (i * TAU) / 6,
          ran = i === 6 ? 0 : h * (0.15 + R() * 0.087),
          w = h * (0.27 + R() * 0.223)
        P(
          i % 3 === 0 ? sphere : rock,
          x + ran * Math.cos(t),
          y + h * (i === 6 ? 0.801 : 0.51 + R() * 0.221),
          z + ran * Math.sin(t),
          w,
          w * 1.06,
          w,
          texture(color, 0.75 + R() * 0.44),
          R(),
          t,
        )
      }
    }
  }
  // campus, central arch, clock and two windowed wings
  set(-4.59, 0.47, -0.53, 0.32, () => {
    terrace(0, 0.01, 0.27, 3.82, 2.43, 0.15, false)
    for (let s of [-1, 1]) {
      B(1.09 * s, 0.553, 0, 1.36, 1.18, 0.87, brick)
      for (let j = 0; j < 5; j++)
        for (let k = 0; k < 3; k++) {
          const x = (0.584 + 0.25 * j) * s,
            y = 0.24 + k * 0.342
          B(x, y, 0.44, 0.143, 0.236, 0.042, cream)
          B(x, y, 0.465, 0.109, 0.19, 0.015, ink)
          B(x, y + 0.02, 0.477, 0.11, 0.02, 0.013, cream)
        }
      for (let k = 0; k <= 3; k++) B(1.095 * s, 0.052 + k * 0.349, 0, 1.39, 0.046, 0.901, cream)
      for (let d of [-1, 1]) B(1.085 * s, 1.219, d * 0.237, 1.43, 0.084, 0.59, '#633d2c', 0, d * 0.44)
      B(s * 1.68, 0.71, 0.02, 0.43, 1.367, 1.18, brick)
      B(s * 1.68, 1.407, 0.02, 0.48, 0.11, 1.21, cream)
      for (let j = 0; j < 3; j++) B(s * 1.68, 0.283 + j * 0.386, 0.62, 0.19, 0.232, 0.048, '#35474a')
      for (let j = 0; j < 4; j++) B(1.913 * s, 0.788, 0.431 - 0.251 * j, 0.044, 0.82, 0.146, cream)
    }
    B(0, 0.921, 0, 0.883, 1.79, 1.21, brick)
    for (let y of [0.076, 1.35, 1.726]) B(0, y, 0, 0.936, 0.069, 1.235, cream)
    for (let i = -1; i <= 1; i += 2) {
      B(0.32 * i, 0.68, 0.63, 0.085, 1.341, 0.094, cream)
      B(0.326 * i, 1.56, 0.646, 0.07, 0.324, 0.061, cream)
    }
    B(0, 0.304, 0.628, 0.422, 0.492, 0.06, ink)
    P(cylinder, 0, 0.547, 0.64, 0.431, 0.062, 0.431, ink, PI / 2)
    for (let i = 0; i < 13; i++)
      B(
        Math.cos((PI * i) / 12) * 0.24,
        0.548 + Math.sin((PI * i) / 12) * 0.24,
        0.66,
        0.064,
        0.065,
        0.065,
        cream,
      )
    for (let i = -2; i <= 2; i++) B(i * 0.087, 1.082, 0.629, 0.052, 0.303, 0.061, '#233f44')
    B(0, 2.095, 0, 0.717, 0.751, 0.715, '#bd663b')
    for (let i = 0; i < 4; i++)
      set(0, 0, 0, (i * PI) / 2, () => {
        P(cylinder, 0, 2.13, 0.368, 0.5, 0.052, 0.5, ink, PI / 2)
        P(cylinder, 0, 2.13, 0.391, 0.412, 0.048, 0.412, cream, PI / 2)
        L(v(0, 2.13, 0.423), v(0.099, 2.2, 0.423), 0.025, ink)
        L(v(0, 2.13, 0.423), v(-0.112, 2.25, 0.423), 0.022, ink)
      })
    B(0, 2.472, 0, 0.87, 0.079, 0.872, cream)
    const cap = new T.ConeGeometry(0.615, 0.642, 4)
    P(cap, 0, 2.824, 0, 1, 1, 1, '#2b594e', 0, PI / 4)
    C(0, 3.235, 0, 0.019, 0.31, ink)
    B(0.118, 3.362, 0, 0.241, 0.138, 0.023, red)
    for (let n = 0; n < 5; n++) B(0, 0.07 - n * 0.017, 0.679 + n * 0.12, 0.844, 0.104, 0.132, cream)
    for (let i of [-1, 1])
      for (let j = 0; j < 2; j++)
        pineTree(i * (0.842 + j * 0.51), 0.06, 1.12, 0.638 + j * 0.23, j === 0)
  })
  // A tightly spaced waterfront with awnings and tiled shop roofs
  function shop(x, z, w, h, d, turn) {
    set(x, 0.384, z, turn, () => {
      const wall = pick(['#e5d5ac', '#eac77e', '#f6eacb', '#e7dec9']),
        cl = pick(['#334149', '#384849', '#475a5d', '#7e452f'])
      B(0, h / 2, 0, w, h, d, wall)
      for (let side of [-1, 1]) {
        B(0, h + 0.095, side * d * 0.27, w + 0.121, 0.07, d * 0.63, cl, 0, side * 0.405)
        B(0, h + 0.236, 0, w + 0.161, 0.075, 0.072, '#536066')
        for (let n = -3; n <= 3; n++)
          B(
            (n * w) / 6,
            h + 0.139,
            side * d * 0.268,
            0.019,
            0.019,
            d * 0.632,
            '#626969',
            0,
            side * 0.406,
          )
        B(side * w * 0.438, 0.277, d * 0.55, 0.056, 0.568, 0.061, wood)
        B(side * w * 0.469, h + 0.018, 0, 0.097, 0.296, d + 0.042, wall)
      }
      B(0, 0.277, d * 0.507, w * 0.75, 0.506, 0.024, wood)
      B(0, 0.261, d * 0.531, w * 0.33, 0.455, 0.021, ink)
      B(0, 0.604, d * 0.61, w + 0.049, 0.051, 0.303, cl, 0, 0.21)
      B(0, 0.519, d * 0.652, w * 0.754, 0.147, 0.042, pick([red, '#bc652c', '#dfb44d', '#3d8072']))
      for (let n = 0; n < 3; n++) {
        B(w * (n - 1) * 0.269, 0.52, d * 0.684, 0.023, 0.15, 0.035, cream)
        if (h > 0.87) B(w * (n - 1) * 0.23, 0.837, d * 0.503, 0.13, 0.236, 0.033, ink)
      }
      if (R() < 0.7) P(sphere, w * 0.438, 0.492, d * 0.792, 0.131, 0.167, 0.131, red)
    })
  }
  set(-1.77, 0, 3.55, -0.37, () => {
    B(0, 0.349, 0.24, 4.83, 0.091, 2.75, '#baa886')
    for (let n = 0; n < 24; n++)
      B(n * 0.18 - 2.087, 0.397, 0.01, 0.159, 0.024, 0.65, pick(['#d9c9a9', '#dbcfb6', '#ded6c4']))
    for (let n = 0; n < 5; n++) {
      shop(-1.97 + n * 0.889, -0.619, 0.756, 0.86 + R() * 0.54, 0.85, 0.05)
      if (n !== 1) shop(-1.904 + n * 0.881, 0.883, 0.721, 0.731 + 0.23 * R(), 0.773, 0.027)
    }
    for (let k = -2; k <= 2; k++) {
      B(k, 0.377, 1.695, 0.988, 0.074, 0.242, wood)
      C(k, 0.211, 1.727, 0.052, 0.545, wood)
      C(k, 0.505, 1.727, 0.061, 0.049, stone)
    }
  })
  // Red riveted bridge, railway and a moving train
  const pathY = 1.053
  set(3.828, pathY, 0.968, -0.125, () => {
    B(0, -0.123, 0, 7.728, 0.182, 0.792, '#7b553b')
    for (let n = -3; n <= 3; n++) {
      if (n === 0) continue
      B(n * 1.066, -0.631, 0, 0.303, 1.01, 0.671, '#a69b80')
      B(n * 1.066, -0.277, 0, 0.412, 0.229, 0.801, '#c7bda6')
    }
    for (let n = -29; n <= 29; n++) B(n * 0.13, -0.018, 0, 0.062, 0.063, 0.53, wood)
    for (let side of [-1, 1]) {
      B(0, 0.021, side * 0.131, 7.741, 0.042, 0.037, ink)
      B(0, -0.067, side * 0.402, 7.78, 0.152, 0.043, red)
      const z = side * 0.389
      const sample = (i) => v(i * 0.453, 0.21 + 0.91 * (1 - (i / 6) ** 2), z)
      for (let i = -6; i <= 6; i++) {
        let u = sample(i)
        L(u, v(u.x, 0, z), 0.049, '#a3331b', true)
        if (i === 6) continue
        L(u, sample(i + 1), 0.094, red, true)
        L(i % 2 ? u : sample(i + 1), v((i % 2 ? i + 1 : i) * 0.453, 0.021, z), 0.049, '#d34620', true)
        if (Math.abs(i) < 5) B(u.x, u.y, 0, 0.066, 0.062, 0.796, '#a23217')
      }
    }
  })
  const train = new T.Group(),
    cars = makeWorkshop(train)
  for (let k = -1; k <= 1; k++) {
    const x = k * 1.042
    cars.cube(x, 0.233, 0, 1.009, 0.314, 0.428, '#fff6d6')
    cars.cube(x, 0.079, 0, 0.99, 0.149, 0.372, ink)
    cars.cube(x, 0.168, 0, 1.023, 0.108, 0.435, '#186f6b')
    cars.cube(x, 0.416, 0, 1.026, 0.066, 0.417, '#364544')
    cars.cube(x, 0.474, 0, 0.46, 0.079, 0.267, '#889894')
    for (let n = -3; n <= 3; n++) cars.cube(x + n * 0.133, 0.298, 0, 0.095, 0.111, 0.437, '#19343a')
  }
  cars.finish()
  root.add(train)
  train.rotation.y = -0.125
  // Isolated mountaintop observatory. Tilted armillary, moons and floating debris.
  set(5.913, 1.601, -2.662, 0, () => {
    for (let i = 0; i < 4; i++)
      C(0, i * 0.091, 0, 1.261 - i * 0.172, 0.18, i % 2 === 0 ? stone : '#b8a87b')
    C(0, 0.711, 0, 0.619, 0.814, '#436f71')
    for (let i = 0; i < 12; i++)
      set(0, 0, 0, (i / 12) * TAU, () => B(0, 0.715, 0.608, 0.131, 0.817, 0.112, cream))
    C(0, 1.144, 0, 0.785, 0.142, '#a87337')
    P(sphere, 0, 1.224, 0, 1.414, 0.674, 1.414, '#2d706f')
    C(0, 1.695, 0, 0.064, 0.68, gold)
    for (let i = 0; i < 13; i++) {
      const angle = R() * TAU,
        dist = 1.28 + R() * 0.59,
        sz = 0.11 + R() * 0.29
      P(
        rock,
        Math.cos(angle) * dist,
        0.706 + R() * 2.78,
        Math.sin(angle) * dist,
        sz,
        sz * 1.34,
        sz,
        pick(['#668065', gold, '#b18958']),
        R(),
        R(),
      )
    }
  })
  orbit.position.set(5.913, 3.827, -2.662)
  root.add(orbit)
  for (let i = 0; i < 3; i++) {
    const obj = new T.Mesh(
      new T.TorusGeometry(0.795 + i * 0.198, 0.037, 8, 64),
      new T.MeshStandardMaterial({ color: i === 1 ? '#c85e22' : '#ffc556', roughness: 0.46 }),
    )
    obj.rotation.set(i * 0.782, 0.425 + i * 0.72, 0.61)
    orbit.add(obj)
  }
  const planet = new T.Mesh(
    new T.IcosahedronGeometry(0.482, 2),
    new T.MeshStandardMaterial({ color: '#cb3d1e', flatShading: true }),
  )
  orbit.add(planet)
  // Tree line leaves a clear silhouette around the architecture.
  // Tunnel portals hide the ends of the tracks.
  for (let [x, z, s] of [
    [7.3, 1.395, 1],
    [0.217, 0.51, -1],
  ]) {
    set(x, 0, z, -0.125, () => {
      for (let k = 0; k < 32; k++) {
        const a = R() * TAU,
          sz = 0.386 + R() * 0.43
        let y = 0.475 + R() * 1.193
        P(
          rock,
          s * (0.027 + R() * 0.492),
          y,
          0.588 * Math.cos(a),
          sz,
          sz * 1.21,
          sz,
          pick(['#697450', '#877b56', '#79865a', '#5f724c']),
          R(),
          R(),
        )
      }
      B(-s * 0.35, 1.04, 0, 0.19, 1.046, 0.99, '#a7997e')
      B(-s * 0.469, 1.065, 0, 0.085, 0.766, 0.682, '#242f2c')
      P(cylinder, -s * 0.498, 1.454, 0, 0.682, 0.07, 0.682, '#1e2a27', 0, 0, Math.PI / 2)
      for (let j = 0; j <= 12; j++)
        B(
          -s * 0.522,
          1.457 + 0.396 * Math.sin((PI * j) / 12),
          0.396 * Math.cos((PI * j) / 12),
          0.16,
          0.134,
          0.134,
          stone,
          0,
          (PI * j) / 12,
        )
      for (let j of [-1, 1]) B(-s * 0.525, 1.135, 0.382 * j, 0.135, 0.67, 0.12, stone)
      for (let i = 0; i < 3; i++) pineTree(s * 0.21, 1.755, (i - 1) * 0.406, 0.622 + R() * 0.42)
    })
  }
  const trees = []
  for (let n = 0; n < 4200; n++) {
    const x = R() * 17 - 8.31,
      z = R() * 13.97 - 7.46,
      y = soil(x, z)
    if (y < 0.164 || bed(x, z) < 0.047) continue
    if (
      (Math.abs(x + 4.56) < 2.18 && Math.abs(z + 0.314) < 1.682) ||
      (Math.abs(x + 0.18) < 1.961 && Math.abs(z + 3.38) < 1.87) ||
      (Math.abs(x + 0.55) < 0.79 && z > -3.3 && z < 1.87) ||
      (Math.abs(x + 1.9) < 2.83 && Math.abs(z - 3.6) < 2.26) ||
      (x > -0.45 && Math.abs(z - 0.97) < 0.839) ||
      (x - 5.91) ** 2 + (z + 2.68) ** 2 < 1.88
    )
      continue
    const h = (0.334 + R() * 0.935) * (z >= 1 ? 0.71 : 1)
    if (trees.some((t) => (x - t[0]) ** 2 + (z - t[1]) ** 2 < ((t[2] + h) * 0.256) ** 2)) continue
    trees.push([x, z, h])
    pineTree(x, y - 0.038, z, h, R() < 0.173)
  }
  for (let n = 0; n < 250; n++) {
    const x = R() * 17 - 8.31,
      z = R() * 13.97 - 7.45
    if (bed(x, z) > 0.024 && bed(x, z) < 0.111)
      P(
        rock,
        x,
        0.11,
        z,
        0.41,
        0.285 + R() * 0.37,
        0.464,
        pick(['#9e9777', '#798268', '#b1a98b']),
        R(),
        R(),
      )
  }
  // Two small crafts
  for (let i = 0; i < 2; i++) {
    const group = new T.Group(),
      w = makeWorkshop(group)
    w.part(rock, 0, 0.063, 0, 0.483, 0.318, 1.081, '#654632')
    w.cube(0, 0.162, 0, 0.324, 0.077, 0.606, cream)
    if (i === 0) {
      w.cyl(0, 0.556, 0, 0.02, 0.912, wood)
      let g = new T.BufferGeometry()
      g.setAttribute(
        'position',
        new T.Float32BufferAttribute(
          [
            0, 0.235, -0.03, 0, 0.942, -0.03, 0, 0.235, -0.43, 0, 0.235, -0.03, 0, 0.235, -0.43, 0,
            0.942, -0.03,
          ],
          3,
        ),
      )
      g.computeVertexNormals()
      w.part(g, 0, 0, 0, 1, 1, 1, cream)
      w.part(g, 0, 0, 0, 0.8, 0.91, 0.777, '#cb4923', 0, PI)
    } else {
      w.cube(0, 0.249, 0, 0.281, 0.149, 0.35, ink)
      w.cube(0, 0.36, 0, 0.412, 0.073, 0.506, red)
    }
    w.finish()
    group.rotation.y = 0.94 + i * 1.51
    boats.push(group)
    root.add(group)
  }
  for (let i = 0; i < 6; i++) {
    const bird = new T.Group(),
      w = makeWorkshop(bird)
    for (let side of [-1, 1]) w.rod(v(0, 0, 0), v(side * 0.14, 0.075, -0.031), 0.023, ink, true)
    w.finish()
    animals.push(bird)
    root.add(bird)
  }
  // Bake close contact shadows from crowns and building footprints into the terrain.
  const pa = earth,
    colors = uvcolor
  for (let i = 0; i < pa.length; i += 3) {
    let a = 0,
      x = pa[i],
      z = pa[i + 2]
    for (let t of trees) {
      let d = (x - t[0]) ** 2 + (z - t[1]) ** 2
      if (d < t[2] * t[2] * 0.27) a = Math.max(a, 1 - d / (t[2] * t[2] * 0.27))
    }
    const mul = 1 - 0.62 * a
    colors[i] *= mul
    colors[i + 1] *= mul
    colors[i + 2] *= mul
  }
  root.children[0].geometry.attributes.color.array.set(colors)
  finish()
  return (time) => {
    let dx = 3.82 + 1.234 * Math.sin(0.256 * time - 0.26)
    train.position.set(dx, 1.08, 0.967 + (dx - 3.82) * 0.125)
    orbit.rotation.y = time * 0.19
    boats[0].position.set(
      1.996 + Math.cos(time * 0.192) * 0.545,
      0.014 + Math.sin(time * 2) * 0.024,
      4.568 + Math.sin(time * 0.153) * 0.649,
    )
    boats[1].position.set(
      -5.403 + Math.cos(time * 0.134) * 0.54,
      0.024 + Math.sin(time * 1.5) * 0.03,
      5.268,
    )
    animals.forEach((bird, i) => {
      bird.position.set(
        -4.601 + Math.sin(time * 0.079 + i * 0.129) * 1.719 + i * 0.35,
        3.48 + Math.sin(time * 0.371 + i * 5) * 0.257,
        -4.1 + Math.cos(time * 0.095 + i * 0.124) * 2.2 - i * 0.634,
      )
      bird.rotation.y = time * 0.083 + i * 0.271
      bird.rotation.z = Math.sin(time * 1.8 + i) * 0.179
    })
  }
}
