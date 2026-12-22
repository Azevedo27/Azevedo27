"""Converte male_/female_anatomy_mobile.glb (pacote npm ecorche-body 0.3.2) no formato leve do app.
Uso: python3 converter_modelo.py male_anatomy_mobile.glb ../app/modelo/corpo.bin
     python3 converter_modelo.py female_anatomy_mobile.glb ../app/modelo/corpo-feminino.bin
O corpo é ampliado para a perna medir 0,881 m: assim as poses de movimentos.js servem para os dois.
Muda: posições em 16 bits, sombras em 1 byte e uma máscara suave para cada um dos 10 grupos musculares."""
import json, struct, sys
import numpy as np
b = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', b[12:16])[0]
g = json.loads(b[20:20 + n]); B = b[28 + n:]
T = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5125: np.uint32}; N = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def acc(i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t = T[a['componentType']]; c = N[a['type']]
    return np.frombuffer(B, t, a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
prim = g['meshes'][0]['primitives'][0]; at = prim['attributes']
P, Nm, C, J, W, M = (acc(at[k]) for k in ('POSITION', 'NORMAL', 'COLOR_0', 'JOINTS_0', 'WEIGHTS_0', '_MUSCLE'))
pele = g['skins'][0]; IB = acc(pele['inverseBindMatrices']).reshape(-1, 4, 4)
osso = {g['nodes'][q]['name']: np.linalg.inv(IB[j].T)[:3, 3] for j, q in enumerate(pele['joints'])}
comp = lambda a, b: np.linalg.norm(osso[a] - osso[b])
esc = .881 / (comp('Thigh_L', 'Shin_L') + comp('Shin_L', 'Foot_L')); P = P * esc
NOMES = {'q': 'Pelvis', 'lomb': 'Spine_Lower', 'torax': 'Spine_Upper', 'pesc': 'Neck', 'cab': 'Head', 'clav': 'Clavicle_L', 'o': 'UpperArm_L', 'cot': 'ForeArm_L', 'pun': 'Hand_L',
  'prox': 'Fingers_Proximal_L', 'dist': 'Fingers_Distal_L', 'pol': 'Thumb_L', 'h': 'Thigh_L', 'joe': 'Shin_L', 'tor': 'Foot_L'}
rep = {k: [round(float(x), 4) for x in osso[n] * esc] for k, n in NOMES.items()}
F = acc(prim['indices']).reshape(-1, 3); M = M[:, 0].astype(int); nv = len(P); assert nv < 65536

# Cada id do atlas aparece como par direito/esquerdo; os dois lados entram no mesmo grupo.
nomes = {m['id']: m['name'] for m in json.load(open(sys.argv[1].rsplit('/', 1)[0] + '/muscles.json'))['muscles']}
REGRAS = [('peito', ['pectoralis']), ('costas', ['trapezius', 'Latissimus', 'Teres', 'Infraspinatus', 'Longissimus', 'Iliocostalis']),
  ('ombros', ['deltoid']), ('biceps', ['biceps brachii', 'Brachialis']), ('triceps', ['triceps brachii']),
  ('quadriceps', ['Rectus femoris', 'Vastus', 'Sartorius']), ('posterior', ['biceps femoris', 'Semimembranosus', 'Semitendinosus']),
  ('gluteos', ['Gluteus']), ('panturrilha', ['gastrocnemius', 'Soleus']), ('abdomen', ['abdominis', 'abdominal oblique'])]
mask = np.zeros((nv, 10), np.float32); outro = np.zeros(nv, bool)
for i, nome in nomes.items():
    q = [k for k, (_, r) in enumerate(REGRAS) if any(x in nome for x in r) and not (k == 9 and 'pectoralis' in nome)]
    if q: mask[M == i, q[0]] = 1
    elif 'Skin' not in nome: outro |= M == i
# Solda vértices repetidos, preenche falhas do mapa e suaviza as bordas pela vizinhança.
_, inv = np.unique(np.round(P * 1e4).astype(int), axis=0, return_inverse=True); inv = inv.ravel(); nw = inv.max() + 1
w = np.zeros((nw, 10), np.float32); np.maximum.at(w, inv, mask); fixo = np.zeros(nw, bool); fixo[inv[outro]] = True
E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); E = inv[E]; E = np.concatenate([E, E[:, ::-1]])
E = np.unique(E[E[:, 0] != E[:, 1]], axis=0); grau = np.bincount(E[:, 0], minlength=nw)[:, None]
def media(x):
    s = np.zeros_like(x); np.add.at(s, E[:, 0], x[E[:, 1]]); return s / np.maximum(grau, 1)
print('cobertura inicial', dict(zip([r[0] for r in REGRAS], w.sum(0).astype(int))))
for _ in range(14):
    w = .4 * w + .6 * media(w)
w = np.clip((w - .28) / .3, 0, 1)
for _ in range(4): w = .5 * w + .5 * media(w)
mask = w[inv]
lo, hi = P.min(0), P.max(0); q = np.round((P - lo) / (hi - lo) * 65535).astype('<u2')
nn = np.round(Nm / np.linalg.norm(Nm, axis=1, keepdims=True) * 127).astype('i1')
pw = np.round(W * 255).astype(int); pw[np.arange(nv), pw.argmax(1)] += 255 - pw.sum(1)
blocos = [q.tobytes(), F.astype('<u2').tobytes(), nn.tobytes(), J.astype('u1').tobytes(), pw.astype('u1').tobytes(), C[:, 1].tobytes(), np.round(mask * 255).astype('u1').tobytes()]
cab = json.dumps({'v': nv, 'f': len(F), 'min': lo.tolist(), 'max': hi.tolist(), 'rep': rep, 'grupos': [r[0] for r in REGRAS],
  'credito': 'Mapa muscular: Z-Anatomy / BodyParts3D, CC BY-SA 4.0. Corpo: MakeHuman, CC0. Adaptado de ecorche-body.'}).encode()
cab += b' ' * (-(len(cab) + 4) % 4)
open(sys.argv[2], 'wb').write(struct.pack('<I', len(cab)) + cab + b''.join(blocos))
print(nv, len(F), len(cab) + sum(map(len, blocos)))
