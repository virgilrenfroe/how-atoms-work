export function makeQuarkLevel(THREE, opts = {}) {
  const {
    view = { type: "nucleon", kind: "p" },
    compact = false,
    reducedMotion = false,
    labels,
    radius = 1
  } = opts;

  const group = new THREE.Group();
  group.name = "QuarkLevel";
  group.scale.setScalar(radius);

  const CYAN = 0x65e7ee;
  const LAVENDER = 0xb3b9e9;
  const CORAL = 0xfa777c;
  const PORCELAIN = 0xeff5ff;
  const TAU = Math.PI * 2;

  const vec = (...values) => new THREE.Vector3(...values);
  const resources = new Set();
  const sprites = [];
  const beads = [];
  const strands = [];
  const shimmers = [];

  let root;
  let sphere;
  let elapsed = 0;
  let firstFrame = true;
  let disposed = false;

  function own(resource) {
    resources.add(resource);
    return resource;
  }

  function physical(color, properties = {}) {
    return own(new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0.12,
      roughness: 0.23,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.85,
      ...properties
    }));
  }

  function mesh(parent, geometry, material) {
    const object = new THREE.Mesh(geometry, material);
    parent.add(object);
    return object;
  }

  function subgroup(parent) {
    const object = new THREE.Group();
    parent.add(object);
    return object;
  }

  function label(parent, text, color, position, height, maxWidth) {
    if (typeof labels !== "function") return;

    const sprite = labels(text, color);
    if (!sprite) return;

    const aspect = Math.abs(sprite.scale.x / (sprite.scale.y || 1)) || 1;
    const width = Math.min(maxWidth, height * aspect);

    sprite.scale.set(width, width / aspect, 1);
    sprite.position.copy(position);
    sprite.renderOrder = 20;

    parent.add(sprite);
    sprites.push(sprite);

    return sprite;
  }

  function fresnel(parent, size, color, intensity, power, order) {
    const material = own(new THREE.ShaderMaterial({
      uniforms: {
        tint: { value: new THREE.Color(color) },
        intensity: { value: intensity },
        power: { value: power }
      },
      vertexShader: `
        varying vec3 vNormalView;
        varying vec3 vEye;

        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vEye = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 tint;
        uniform float intensity;
        uniform float power;
        varying vec3 vNormalView;
        varying vec3 vEye;

        void main() {
          float facing = clamp(
            dot(normalize(vNormalView), normalize(vEye)),
            0.0, 1.0
          );
          float rim = pow(1.0 - facing, power);
          gl_FragColor = vec4(tint, intensity * rim);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }));

    const object = mesh(parent, sphere, material);
    object.scale.setScalar(size);
    object.renderOrder = order;
    return object;
  }

  function glow(parent, size, color, opacity) {
    const material = own(new THREE.ShaderMaterial({
      uniforms: {
        tint: { value: new THREE.Color(color) },
        alpha: { value: opacity }
      },
      vertexShader: `
        varying vec2 vUV;

        void main() {
          vUV = uv;
          vec4 center = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float scale = length(modelMatrix[0].xyz);
          center.xy += position.xy * scale;
          gl_Position = projectionMatrix * center;
        }
      `,
      fragmentShader: `
        varying vec2 vUV;
        uniform vec3 tint;
        uniform float alpha;

        void main() {
          float d = length(vUV - 0.5) * 2.0;
          float falloff = exp(-4.8 * d * d)
                        * (1.0 - smoothstep(0.72, 1.0, d));
          gl_FragColor = vec4(tint, alpha * falloff);
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    }));

    const object = mesh(
      parent,
      own(new THREE.PlaneGeometry(1, 1)),
      material
    );

    object.scale.setScalar(size);
    object.renderOrder = 2;
    return object;
  }

  function shell(parent, tint) {
    const glass = physical(tint, {
      metalness: 0,
      roughness: 0.14,
      clearcoat: 1,
      clearcoatRoughness: 0.095,
      ior: 1.46,
      transparent: true,
      opacity: 0.105,
      depthWrite: false,
      side: THREE.FrontSide,
      envMapIntensity: 1.05,
      sheen: 0.23,
      sheenColor: new THREE.Color(PORCELAIN),
      sheenRoughness: 0.38
    });

    const outer = mesh(parent, sphere, glass);
    outer.renderOrder = 5;

    if (!compact) {
      const inner = mesh(parent, sphere, physical(tint, {
        transparent: true,
        opacity: 0.045,
        depthWrite: false,
        side: THREE.BackSide,
        metalness: 0,
        roughness: 0.32,
        clearcoat: 0.42
      }));

      inner.scale.setScalar(0.985);
      inner.renderOrder = 1;
    }

    fresnel(parent, 1.002, tint, 0.55, 2.8, 6);

    if (!compact) {
      fresnel(parent, 1.004, PORCELAIN, 0.28, 8.0, 7);
    }
  }

  function quarkColor(id) {
    return ["u", "c", "t"].includes(id) ? CYAN : LAVENDER;
  }

  function bead(parent, id, position, size, options = {}) {
    const {
      anti = false,
      opacity = 1,
      drift = 0.022
    } = options;

    const color = quarkColor(id);
    const node = subgroup(parent);
    node.position.copy(position);

    const material = physical(color, {
      metalness: 0.17,
      roughness: 0.19,
      clearcoat: 0.95,
      clearcoatRoughness: 0.12,
      sheen: 0.28,
      sheenColor: new THREE.Color(PORCELAIN),
      sheenRoughness: 0.34,
      emissive: new THREE.Color(color),
      emissiveIntensity: 0.15,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity === 1
    });

    const body = mesh(node, sphere, material);
    body.scale.setScalar(size);
    body.renderOrder = opacity < 1 ? 3 : 0;

    if (!compact || opacity === 1) {
      glow(node, size * 3.65, color, 0.21 * opacity);
    }

    if (!compact) {
      fresnel(node, size * 1.012, color, 0.24 * opacity, 3.2, 4);
    }

    if (anti) {
      const ring = mesh(
        node,
        own(new THREE.TorusGeometry(
          size * 1.22,
          size * 0.037,
          compact ? 6 : 10,
          compact ? 48 : 80
        )),
        physical(PORCELAIN, {
          metalness: 0.26,
          roughness: 0.2,
          emissive: new THREE.Color(PORCELAIN),
          emissiveIntensity: 0.28,
          transparent: opacity < 1,
          opacity,
          depthWrite: opacity === 1
        })
      );

      ring.rotation.set(0.36, -0.24, 0.16);
      ring.renderOrder = 4;
    }

    const record = {
      node,
      base: position.clone(),
      phase: beads.length * 2.39996 + 0.4,
      drift
    };

    beads.push(record);
    return record;
  }

  function strand(parent, start, end, options = {}) {
    const {
      thickness = 0.024,
      winding = 2.15,
      amplitude = 0.053,
      opacity = 1,
      standalone = false,
      phase = strands.length * 1.67
    } = options;

    const segments = standalone
      ? (compact ? 72 : 128)
      : (compact ? 32 : 56);

    const sides = compact ? 6 : 9;
    const columns = sides + 1;
    const count = (segments + 1) * columns;

    const geometry = own(new THREE.BufferGeometry());
    const positions = new Float32Array(count * 3);
    const normals = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const uvs = new Float32Array(count * 2);
    const indices = [];

    const cyan = new THREE.Color(CYAN);
    const lavender = new THREE.Color(LAVENDER);
    const white = new THREE.Color(PORCELAIN);
    const tint = new THREE.Color();

    for (let row = 0; row <= segments; row++) {
      const fraction = row / segments;

      tint.copy(cyan).lerp(lavender, fraction);
      tint.lerp(white, standalone ? 0.7 : 0.18);

      for (let side = 0; side <= sides; side++) {
        const index = row * columns + side;

        tint.toArray(colors, index * 3);
        uvs[index * 2] = fraction;
        uvs[index * 2 + 1] = side / sides;

        if (row < segments && side < sides) {
          const next = index + columns;
          indices.push(
            index, index + 1, next,
            next, index + 1, next + 1
          );
        }
      }
    }

    const positionAttribute = new THREE.BufferAttribute(positions, 3);
    const normalAttribute = new THREE.BufferAttribute(normals, 3);

    positionAttribute.setUsage(THREE.DynamicDrawUsage);
    normalAttribute.setUsage(THREE.DynamicDrawUsage);

    geometry.setAttribute("position", positionAttribute);
    geometry.setAttribute("normal", normalAttribute);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(indices);

    const material = physical(0xffffff, {
      vertexColors: true,
      metalness: 0.17,
      roughness: 0.24,
      clearcoat: 0.78,
      emissive: new THREE.Color(0x83c7e6),
      emissiveIntensity: standalone ? 0.38 : 0.24,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity === 1
    });

    const tube = mesh(parent, geometry, material);
    tube.frustumCulled = false;

    const shimmer = own(new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        phase: { value: phase },
        intensity: { value: opacity * (standalone ? 0.65 : 0.48) },
        width: { value: thickness * (compact ? 0.32 : 0.62) },
        cyan: { value: cyan },
        lavender: { value: lavender }
      },
      vertexShader: `
        uniform float width;
        varying vec2 vUV;
        varying vec3 vNormalView;
        varying vec3 vEye;

        void main() {
          vUV = uv;
          vec3 expanded = position + normal * width;
          vec4 mv = modelViewMatrix * vec4(expanded, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vEye = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float time;
        uniform float phase;
        uniform float intensity;
        uniform vec3 cyan;
        uniform vec3 lavender;
        varying vec2 vUV;
        varying vec3 vNormalView;
        varying vec3 vEye;

        void main() {
          float facing = abs(dot(
            normalize(vNormalView),
            normalize(vEye)
          ));

          float wave = 0.5 + 0.5 * cos(
            12.56637 * vUV.x - time * 1.55 + phase
          );

          float pulse = 0.32 + 0.68 * pow(wave, 3.0);
          float edge = pow(1.0 - facing, 1.6);
          vec3 color = mix(cyan, lavender, vUV.x);
          color = mix(color, vec3(0.88, 0.95, 1.0), pulse * 0.42);

          gl_FragColor = vec4(
            color,
            intensity * (0.22 + 0.78 * edge) * pulse
          );
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    }));

    const light = mesh(parent, geometry, shimmer);
    light.frustumCulled = false;
    light.renderOrder = 3;
    shimmers.push(shimmer);

    const points = Array.from({ length: segments + 1 }, () => vec());
    const axis = vec();
    const across = vec();
    const depth = vec();
    const tangent = vec();
    const normal = vec();
    const binormal = vec();
    const radial = vec();
    const reference = vec();
    const previous = vec();

    function rebuild(time) {
      const from = start.node.position;
      const to = end.node.position;

      axis.subVectors(to, from).normalize();
      reference.set(0, 0, 1);

      if (Math.abs(axis.z) > 0.94) {
        reference.set(0, 1, 0);
      }

      across.crossVectors(axis, reference).normalize();
      depth.crossVectors(axis, across).normalize();

      for (let row = 0; row <= segments; row++) {
        const fraction = row / segments;
        const envelope = Math.sin(Math.PI * fraction);
        const angle = TAU * winding * fraction + phase
          + 0.095 * Math.sin(time * 0.75 + phase);

        const waveRadius = amplitude * (
          standalone
            ? Math.pow(Math.max(0, envelope), 0.43)
            : envelope
        );

        points[row]
          .copy(from)
          .lerp(to, fraction)
          .addScaledVector(across, waveRadius * Math.cos(angle))
          .addScaledVector(depth, waveRadius * Math.sin(angle))
          .addScaledVector(
            across,
            (standalone ? 0.05 : 0.035) * envelope
          );
      }

      previous.copy(across);

      for (let row = 0; row <= segments; row++) {
        tangent.subVectors(
          points[Math.min(segments, row + 1)],
          points[Math.max(0, row - 1)]
        ).normalize();

        normal.copy(previous)
          .addScaledVector(tangent, -previous.dot(tangent));

        if (normal.lengthSq() < 0.00001) {
          normal.crossVectors(tangent, depth);
        }

        normal.normalize();
        binormal.crossVectors(tangent, normal).normalize();
        previous.copy(normal);

        const fraction = row / segments;
        const width = thickness * (
          1 + 0.055 * Math.sin(TAU * 3 * fraction + phase)
        );

        for (let side = 0; side <= sides; side++) {
          const angle = TAU * side / sides;
          const index = row * columns + side;

          radial.copy(normal)
            .multiplyScalar(Math.cos(angle))
            .addScaledVector(binormal, Math.sin(angle));

          normalAttribute.setXYZ(index, radial.x, radial.y, radial.z);

          positionAttribute.setXYZ(
            index,
            points[row].x + radial.x * width,
            points[row].y + radial.y * width,
            points[row].z + radial.z * width
          );
        }
      }

      positionAttribute.needsUpdate = true;
      normalAttribute.needsUpdate = true;
    }

    rebuild(0);
    strands.push({ rebuild });
  }

  function nucleon(parent, proton, atlas = false) {
    const assembly = subgroup(parent);
    const tint = proton ? CORAL : LAVENDER;
    const ids = proton ? ["u", "u", "d"] : ["u", "d", "d"];

    if (atlas) assembly.scale.setScalar(0.77);

    shell(assembly, tint);

    const positions = [
      vec(-0.43, 0.235, 0.105),
      vec(0.425, 0.255, -0.085),
      vec(0.025, -0.415, 0.145)
    ];

    const labelPositions = [
      vec(-0.465, 0.625, 0.31),
      vec(0.465, 0.64, 0.31),
      vec(0.025, -0.795, 0.31)
    ];

    const particles = ids.map((id, index) => {
      const particle = bead(
        assembly,
        id,
        positions[index],
        compact ? 0.225 : 0.215
      );

      label(
        assembly,
        id === "u" ? "u  +2/3" : "d  −1/3",
        quarkColor(id),
        labelPositions[index],
        compact ? 0.155 : 0.128,
        compact ? 0.74 : 0.66
      );

      return particle;
    });

    for (let index = 0; index < 3; index++) {
      strand(
        assembly,
        particles[index],
        particles[(index + 1) % 3],
        {
          thickness: compact ? 0.029 : 0.025,
          winding: 2.25,
          amplitude: 0.058,
          phase: index * TAU / 3
        }
      );
    }

    label(
      assembly,
      proton
        ? "p = uud · +1e · baryon"
        : "n = udd · 0 · baryon",
      tint,
      vec(0, -1.18, 0.07),
      compact ? 0.17 : 0.145,
      1.88
    );
  }

  function singleQuark(parent, id) {
    const sizes = {
      u: 0.31,
      d: 0.32,
      s: 0.345,
      c: 0.375,
      b: 0.405,
      t: 0.45
    };

    const size = sizes[id];

    bead(parent, id, vec(0, 0.075, 0), size, {
      drift: 0.018
    });

    label(
      parent,
      `${id} quark`,
      quarkColor(id),
      vec(0, -0.59, 0.08),
      compact ? 0.18 : 0.15,
      1.16
    );
  }

  function gluon(parent) {
    const assembly = subgroup(parent);
    assembly.rotation.set(-0.23, 0.19, 0.38);

    const start = { node: { position: vec(-0.73, 0, 0) } };
    const end = { node: { position: vec(0.73, 0, 0) } };

    strand(assembly, start, end, {
      standalone: true,
      thickness: compact ? 0.052 : 0.046,
      amplitude: 0.215,
      winding: 3.35,
      phase: 0.3
    });

    for (const [point, tint] of [
      [start.node.position, CYAN],
      [end.node.position, LAVENDER]
    ]) {
      const terminal = mesh(assembly, sphere, physical(PORCELAIN, {
        metalness: 0.12,
        roughness: 0.18,
        emissive: new THREE.Color(tint),
        emissiveIntensity: 0.48
      }));

      terminal.position.copy(point);
      terminal.scale.setScalar(0.049);

      const light = glow(assembly, 0.27, tint, 0.25);
      light.position.copy(point);
    }
  }

  function meson(parent, id) {
    if (id === "pi0") {
      const pairs = [
        { flavor: "u", offset: 0.135, depth: 0.105, opacity: 0.76 },
        { flavor: "d", offset: -0.135, depth: -0.105, opacity: 0.58 }
      ];

      for (const pair of pairs) {
        const left = bead(
          parent,
          pair.flavor,
          vec(-0.405, pair.offset, pair.depth),
          0.235,
          { opacity: pair.opacity, drift: 0.012 }
        );

        const right = bead(
          parent,
          pair.flavor,
          vec(0.405, pair.offset, pair.depth),
          0.235,
          { anti: true, opacity: pair.opacity, drift: 0.012 }
        );

        strand(parent, left, right, {
          thickness: 0.021,
          amplitude: 0.042,
          winding: 1.7,
          opacity: pair.opacity,
          phase: pair.offset > 0 ? 0 : Math.PI
        });
      }

      return;
    }

    const flavors = {
      pip: ["u", "d"],
      pim: ["d", "u"],
      kp: ["u", "s"]
    };

    const [quark, antiquark] = flavors[id];

    const left = bead(
      parent,
      quark,
      vec(-0.47, 0.085, 0.065),
      0.255
    );

    const right = bead(
      parent,
      antiquark,
      vec(0.47, 0.085, -0.065),
      antiquark === "s" ? 0.275 : 0.255,
      { anti: true }
    );

    strand(parent, left, right, {
      thickness: compact ? 0.032 : 0.028,
      winding: 2.25,
      amplitude: 0.07
    });

    label(
      parent,
      `${quark} quark`,
      quarkColor(quark),
      vec(-0.52, -0.43, 0.12),
      compact ? 0.16 : 0.135,
      0.86
    );

    label(
      parent,
      `${antiquark} antiquark`,
      quarkColor(antiquark),
      vec(0.54, -0.43, 0.12),
      compact ? 0.16 : 0.135,
      1.01
    );
  }

  function clearView() {
    for (const sprite of sprites) {
      sprite.removeFromParent();
    }

    sprites.length = 0;
    beads.length = 0;
    strands.length = 0;
    shimmers.length = 0;

    if (root) {
      root.removeFromParent();
      root.clear();
      root = null;
    }

    for (const resource of resources) {
      resource.dispose();
    }

    resources.clear();
    sphere = null;
  }

  function setView(next = { type: "nucleon", kind: "p" }) {
    if (disposed) return;

    const { type, kind, id } = next;

    const valid =
      (type === "nucleon" && ["p", "n"].includes(kind)) ||
      (type === "atlas" && (
        (kind === "quark" && ["u", "d", "c", "s", "t", "b"].includes(id)) ||
        kind === "gluon" ||
        (kind === "meson" && ["pip", "pim", "pi0", "kp"].includes(id)) ||
        (kind === "baryon" && ["bp", "bn"].includes(id))
      ));

    if (!valid) {
      throw new RangeError(`Unsupported quark view: ${type}/${kind}/${id ?? ""}`);
    }

    clearView();

    root = subgroup(group);
    sphere = own(new THREE.SphereGeometry(
      1,
      compact ? 24 : 40,
      compact ? 18 : 30
    ));

    elapsed = 0;
    firstFrame = true;

    if (type === "nucleon") {
      nucleon(root, kind === "p");
    } else if (kind === "quark") {
      singleQuark(root, id);
    } else if (kind === "gluon") {
      gluon(root);
    } else if (kind === "meson") {
      meson(root, id);
    } else if (kind === "baryon") {
      nucleon(root, id === "bp", true);
    }
  }

  function update(t, dt) {
    if (disposed) return;

    if (firstFrame) {
      firstFrame = false;
      return;
    }

    if (reducedMotion || !Number.isFinite(dt) || dt <= 0) return;

    elapsed += Math.min(dt, 0.1);

    const time = elapsed;

    for (const particle of beads) {
      const { node, base, phase, drift } = particle;

      node.position.set(
        base.x + drift * (
          Math.sin(time * 0.67 + phase) - Math.sin(phase)
        ),
        base.y + drift * 0.78 * (
          Math.cos(time * 0.81 + phase) - Math.cos(phase)
        ),
        base.z + drift * 0.65 * (
          Math.sin(time * 0.53 + phase * 1.4)
          - Math.sin(phase * 1.4)
        )
      );
    }

    for (const link of strands) {
      link.rebuild(time);
    }

    for (const material of shimmers) {
      material.uniforms.time.value = time;
    }
  }

  function dispose() {
    if (disposed) return;
    clearView();
    disposed = true;
  }

  setView(view);

  return { group, update, setView, dispose };
}
