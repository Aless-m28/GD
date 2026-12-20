p='src/game/renderer3d.ts'
s=open(p).read()
def rep(a,b):
    global s
    assert a in s, a[:90]
    s=s.replace(a,b,1)

rep("  /** v2.1: local best-run ghost (one transparent capsule). */\n  ghost: THREE.Mesh | null;\n  lane: number;","  /** v2.1: local best-run ghost (one transparent capsule). */\n  ghost: THREE.Mesh | null;\n  /** v2.5: panes of glass (one instanced mesh; broken panes are scaled to zero). */\n  glass: { mesh: THREE.InstancedMesh; base: Instance[] } | null;\n  lane: number;")
rep("    // ── Checkpoint arch and finish ring\n    let checkpointRing: THREE.Mesh | null = null;","""    // ── v2.5 glass panes (World XI): translucent crystal walls that vanish when broken.
    let glass: { mesh: THREE.InstancedMesh; base: Instance[] } | null = null;
    if (level.glassWalls && level.glassWalls.length > 0) {
      const glassGeo = new THREE.BoxGeometry(1, 1, 1);
      const glassMat = new THREE.MeshStandardMaterial({ color: theme.accent2, emissive: theme.accent, emissiveIntensity: 0.6, transparent: true, opacity: 0.46, roughness: 0.12, metalness: 0.25 });
      const glassBase: Instance[] = level.glassWalls.map((g) => {
        const p = place(g.x + g.w / 2, g.y + g.h / 2, 1);
        return { x: p.x, y: p.y, z: p.z, sx: g.w * S, sy: g.h * S, sz: 0.8, ry: p.ry };
      });
      const glassMesh = this.instanced(glassGeo, glassMat, glassBase, group, disposables, false, false, false);
      if (glassMesh) glass = { mesh: glassMesh, base: glassBase };
    }

    // ── Checkpoint arch and finish ring
    let checkpointRing: THREE.Mesh | null = null;""")
rep("      ghost,\n      lane: lanes,","      ghost,\n      glass,\n      lane: lanes,")
rep("    // v2.1 floating slabs and tide water follow the beat.","""    // v2.5 glass panes: broken panes shrink out of sight.
    if (sc.glass) {
      const gw = state.level.glassWalls ?? [];
      for (let i = 0; i < sc.glass.base.length; i++) {
        const b = sc.glass.base[i];
        const broken = Boolean(state.brokenGlass[i]);
        this.tmpObj.position.set(b.x, b.y, b.z);
        this.tmpObj.rotation.set(0, b.ry ?? 0, 0);
        this.tmpObj.scale.set(broken ? 0.0001 : b.sx, broken ? 0.0001 : b.sy, b.sz);
        this.tmpObj.updateMatrix();
        sc.glass.mesh.setMatrixAt(i, this.tmpObj.matrix);
      }
      void gw;
      sc.glass.mesh.instanceMatrix.needsUpdate = true;
    }
    // v2.1 floating slabs and tide water follow the beat.""")
open(p,'w').write(s)

p='src/game/look.ts'
s=open(p).read()
s=s.replace("  beffroi: ['#ffe6b0', '#ffc15a', '#7fe0d0'],\n};","  beffroi: ['#ffe6b0', '#ffc15a', '#7fe0d0'],\n  serre: ['#eafff5', '#8df5c4', '#4fd6e8'],\n  jardiniere: ['#fff0f6', '#ff8fb8', '#8df5c4'],\n};")
s=s.replace("  relais: ['#fff3dc', '#ffb04a'],\n};","  relais: ['#fff3dc', '#ffb04a'],\n  vrille: ['#eafff5', '#8df5c4'],\n  petales: ['#fff0f6', '#ffb4d2'],\n};")
s=s.replace("  fondations: ['#ffc15a', '#7fe0d0', '#ffe4b0'],\n};","  fondations: ['#ffc15a', '#7fe0d0', '#ffe4b0'],\n  serres: ['#8df5c4', '#ffb4d2', '#eafff5'],\n};")
open(p,'w').write(s)

p='src/game/museum.ts'
s=open(p).read()
old="""    // X — foundations: pillars, inverted ceiling slab and a bronze bell
    `<path d="M22 152 H138" stroke="${a}" stroke-width="4"/><path d="M22 44 H138" stroke="${a}" stroke-width="4"/><rect x="34" y="44" width="10" height="108" fill="${b}"/><rect x="116" y="44" width="10" height="108" fill="${b}"/><path d="M62 66 Q62 52 78 52 H82 Q98 52 98 66 L104 104 H56Z" fill="${a}"/><circle cx="80" cy="112" r="6" fill="${b}"/><path d="M80 44 V52" stroke="${b}" stroke-width="4"/>`,
  ];"""
new="""    // X — foundations: pillars, inverted ceiling slab and a bronze bell
    `<path d="M22 152 H138" stroke="${a}" stroke-width="4"/><path d="M22 44 H138" stroke="${a}" stroke-width="4"/><rect x="34" y="44" width="10" height="108" fill="${b}"/><rect x="116" y="44" width="10" height="108" fill="${b}"/><path d="M62 66 Q62 52 78 52 H82 Q98 52 98 66 L104 104 H56Z" fill="${a}"/><circle cx="80" cy="112" r="6" fill="${b}"/><path d="M80 44 V52" stroke="${b}" stroke-width="4"/>`,
    // XI — glasshouse: dome of glass, pane and a flowering tendril
    `<path d="M26 148 V84 A54 54 0 0 1 134 84 V148" fill="none" stroke="${a}" stroke-width="5"/><path d="M50 148 V86 A30 30 0 0 1 110 86 V148" fill="none" stroke="${b}" stroke-width="3" opacity=".8"/><path d="M80 44 V148 M26 96 H134 M42 72 H118" stroke="${b}" stroke-width="3" opacity=".7"/><path d="M80 148 Q92 118 108 110 Q98 132 80 148Z" fill="${a}"/><circle cx="108" cy="108" r="8" fill="${b}"/><path d="M66 110 L74 118 M66 118 L74 110" stroke="${b}" stroke-width="3"/>`,
  ];"""
assert old in s
s=s.replace(old,new,1)
old="""    `<path d="M52 64 Q52 42 80 42 Q108 42 108 64 L118 122 H42Z" fill="${accent}"/><circle cx="80" cy="136" r="9" fill="${accent2}"/><path d="M80 42 V28 M60 152 Q80 162 100 152" stroke="${accent2}" stroke-width="5" fill="none"/>`,
  ];"""
new="""    `<path d="M52 64 Q52 42 80 42 Q108 42 108 64 L118 122 H42Z" fill="${accent}"/><circle cx="80" cy="136" r="9" fill="${accent2}"/><path d="M80 42 V28 M60 152 Q80 162 100 152" stroke="${accent2}" stroke-width="5" fill="none"/>`,
    `<path d="M80 156 Q72 110 80 70 Q88 44 104 36" fill="none" stroke="${accent}" stroke-width="6" stroke-linecap="round"/><path d="M80 100 Q52 94 44 70 Q70 72 80 100Z" fill="${accent2}"/><path d="M84 76 Q110 70 120 48 Q94 50 84 76Z" fill="${accent}" opacity=".85"/><circle cx="106" cy="34" r="12" fill="${accent2}"/><circle cx="106" cy="34" r="5" fill="${accent}"/><path d="M52 148 Q80 164 108 148" fill="none" stroke="${accent2}" stroke-width="5"/>`,
  ];"""
assert old in s
s=s.replace(old,new,1)
s=s.replace("// worlds and the six Guardians (inline vector illustrations + creation notes),\n// the 48 tracks (playable, with name and world of origin), the 63 achievements","// worlds and the seven Guardians (inline vector illustrations + creation notes),\n// the 53 tracks (playable, with name and world of origin), the 69 achievements")
open(p,'w').write(s)
print("ok")
