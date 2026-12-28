"""Bake the original Breakwater art, movement clips and matching deck catalog.
Run with Python 3 + numpy. No DCC, network or runtime mesh generation needed.
"""
import json
import math as m
import struct
from pathlib import Path
from random import Random
import numpy as np

ROOT = Path(__file__).resolve().parents[1] / "study-session-games/breakwater-rush-3d-playcanvas"
OUT = ROOT / 'assets'
OUT.mkdir(exist_ok=True)
navy, ink, blue, sea = '17314c','0b2140','166b95','13b9bf'
mint, coral, gold, white = '58f8df','ff543d','ffba37','fff7df'
sand, wood, dark = 'f5bc76','cb7344','7b4232'
tau = 2*m.pi
catalog = {}

class Model:
    def __init__(self):
        self.d = dict(asset={'version':'2.0'}, scene=0, scenes=[{'nodes':[0]}],
                      nodes=[{'name':'Set','children':[]}], meshes=[], accessors=[],
                      bufferViews=[], materials=[{'name':'Harbor','pbrMetallicRoughness':
                      {'metallicFactor':0,'roughnessFactor':1}}])
        self.buf=bytearray()
        self.parts={}
        self.joint=0
        self.bones=[]

    def part(self,name):
        self.v,self.col,self.tri,self.joints=self.parts.setdefault(name,([],[],[],[]))

    def face(self,color,*points):
        # Bake sunlight per face for the faceted art style.
        a,b,c=map(np.array,points[:3])
        n=np.cross(b-a,c-a)
        light=.76+.23*np.dot(n,[-.36,.85,.38])/max(.00001,np.linalg.norm(n))
        rgb=[min(255,round(int(color[i:i+2],16)*light)) for i in (0,2,4)]+[255]
        k=len(self.v)
        self.v.extend(points)
        self.col.extend([rgb]*len(points))
        self.joints.extend([[self.joint,0,0,0]]*len(points))
        for j in range(2,len(points)):
            self.tri.extend((k,k+j-1,k+j))

    def block(self,x,y,z,w,h,d,color):
        p=[(x+i*w*.5,y+j*h*.5,z+k*d*.5) for k in (-1,1) for j in (-1,1) for i in (-1,1)]
        for ids in [(0,2,3,1),(4,5,7,6),(0,4,6,2),(1,3,7,5),(2,6,7,3),(0,1,5,4)]:
            self.face(color,*(p[i] for i in ids))

    def drum(self,x,y,z,r,h,color,n=10,top=None):
        def ring(y,r):
            return [(x+m.cos(i*tau/n)*r,y,z+m.sin(i*tau/n)*r) for i in range(n)]
        a,b=ring(y-h/2,r),ring(y+h/2,r if top is None else top)
        self.face(color,*a)
        self.face(color,*reversed(b))
        for i in range(n):
            self.face(color,a[i-1],b[i-1],b[i],a[i])

    def bone(self,name,pos,parent=0):
        self.joint=len(self.bones)
        self.bones.append(pos)
        base=self.bones[parent-1] if parent else (0,0,0)
        self.d['nodes'][parent].setdefault('children',[]).append(self.joint+1)
        self.d['nodes'].append(dict(name=name,translation=[a-b for a,b in zip(pos,base)]))
        return self.joint+1

    def acc(self,values,shape,dtype='<f4',bounds=False):
        data=np.array(values,dtype=dtype)
        views,acc=self.d['bufferViews'],self.d['accessors']
        self.buf.extend(bytes(-len(self.buf)%4))
        view=dict(buffer=0,byteOffset=len(self.buf),byteLength=data.nbytes)
        self.buf.extend(data.tobytes())
        props=dict(bufferView=len(views),componentType={'<f4':5126,'<u2':5123,'u1':5121}[dtype],
                   count=len(values),type=shape)
        if bounds:
            props.update(min=data.min(0).reshape(-1).tolist(),max=data.max(0).reshape(-1).tolist())
        views.append(view)
        acc.append(props)
        return len(acc)-1

    def save(self,key):
        d=self.d
        for name,(v,col,tri,joints) in self.parts.items():
            assert len(v)<65535
            attrs=dict(POSITION=self.acc(v,'VEC3',bounds=True),COLOR_0=self.acc(col,'VEC4','u1'))
            d['accessors'][attrs['COLOR_0']]['normalized']=True
            node=dict(name=name,mesh=len(d['meshes']))
            if self.bones:
                attrs.update(JOINTS_0=self.acc(joints,'VEC4','<u2'),
                             WEIGHTS_0=self.acc([[1,0,0,0]]*len(v),'VEC4'))
                node['skin']=0
                matrices=[]
                for pos in self.bones:
                    mat=np.eye(4)
                    mat[3,:3]=-np.array(pos)
                    matrices.append(mat.flatten())
                d['skins']=[dict(inverseBindMatrices=self.acc(matrices,'MAT4'),
                                 joints=list(range(1,len(self.bones)+1)),skeleton=1)]
            d['meshes'].append(dict(name=name,primitives=[dict(attributes=attrs,material=0,
                                                indices=self.acc(tri,'SCALAR','<u2'))]))
            d['nodes'][0]['children'].append(len(d['nodes']))
            d['nodes'].append(node)
        self.buf.extend(bytes(-len(self.buf)%4))
        d['buffers']=[{'byteLength':len(self.buf)}]
        js=json.dumps(d,separators=(',',':')).encode()
        js+=b' '*(-len(js)%4)
        data=struct.pack('<4sIIII',b'glTF',2,28+len(js)+len(self.buf),len(js),0x4e4f534a)+js
        data+=struct.pack('<II',len(self.buf),0x004e4942)+self.buf
        (OUT/(key+'.glb')).write_bytes(data)
        bounds={}
        for mesh in d['meshes']:
            pos=d['accessors'][mesh['primitives'][0]['attributes']['POSITION']]
            bounds[mesh['name']]=[pos['min'],pos['max']]
        section=int(key[-1]) if key.startswith('section') else 0
        assert key not in catalog
        catalog[key]=dict(path='assets/'+key+'.glb',revision=1 if key=='courier' else 2,section=section,
            tier={'harbor':'full','harbor-lite':'low'}.get(key,'shared'),
            fallback='harbor-lite' if key=='harbor' else None,
            dependencies=['courier'] if section else [],required=not key.startswith('harbor'),
            material='Harbor',bytes=len(data),bufferBytes=len(self.buf),nodes=list(self.parts),
            localPivot=[0,0,0],bounds=bounds,clips=[a['name'] for a in d.get('animations',[])])

def runner():
    a=Model()
    a.part('Courier')
    b,c=a.block,a.drum
    hip=a.bone('Pelvis',(0,.82,0))
    b(0,.83,0,.39,.23,.27,navy)
    body=a.bone('Vest',(0,.92,0),hip)
    b(0,1.12,0,.48,.44,.31,coral)
    b(0,1.18,.16,.47,.075,.026,white)
    b(0,1,.164,.48,.055,.03,ink)
    for side in [-1,1]:
        b(side*.17,1.29,0,.07,.145,.34,gold)
    b(0,1.095,.205,.215,.285,.095,navy)
    b(0,1.11,.261,.15,.045,.016,mint)
    b(0,1.33,0,.24,.14,.22,'a0573c')
    head=a.bone('Helmet',(0,1.37,0),body)
    c(0,1.49,0,.181,.245,'bc6749')
    c(0,1.535,0,.21,.17,ink,12)
    c(0,1.615,0,.23,.13,gold,12,.176)
    c(0,1.685,0,.173,.055,gold,12,.11)
    b(0,1.55,-.157,.34,.117,.12,blue)
    b(0,1.55,.204,.21,.046,.02,white)
    for side in [-1,1]:
        b(.203*side,1.477,0,.074,.152,.13,gold)
        upper=a.bone('Sleeve'+str(side),(.288*side,1.275,0),body)
        b(.293*side,1.15,0,.151,.31,.174,blue)
        b(.293*side,1.238,0,.153,.06,.18,white)
        a.bone('Glove'+str(side),(.293*side,1.016,0),upper)
        b(.293*side,.922,0,.133,.235,.15,ink)
        b(.293*side,.807,0,.15,.133,.155,gold)
        thigh=a.bone('Thigh'+str(side),(.121*side,.81,0),hip)
        b(.121*side,.635,0,.183,.384,.218,navy)
        a.bone('Leg'+str(side),(.121*side,.454,0),thigh)
        b(.121*side,.29,0,.152,.34,.167,blue)
        b(.121*side,.32,0,.153,.065,.17,mint)
        b(.121*side,.104,-.048,.191,.167,.313,coral)
        b(.121*side,.039,-.048,.2,.077,.326,white)
    # Local X rotations for the torso, helmet, arms and legs. No root motion.
    clips={'Idle':(1.8,[(-4,3,6,10,0,-3,-6,10,0,-3),(-1,0,-4,8,0,-3,4,8,0,-3)]),
           'Run':(.62,[(-13,9,-50,57,45,-26,46,65,-32,-29),(-9,7,0,70,10,-9,0,80,1,-88),
                        (-13,9,46,65,-32,-29,-50,57,45,-26),(-9,7,0,80,1,-88,0,70,10,-9)]),
           'Takeoff':(.18,[(-20,12,-43,57,30,-50,70,30,45,-78),(-14,12,-25,45,4,-24,110,10,70,-78)]),
           'Flight':(.7,[(-10,5,-44,50,26,-63,111,17,60,-54),(-5,12,12,28,42,-54,58,40,18,-42)]),
           'Land':(.2,[(-26,15,-25,30,18,-50,-30,30,22,-55),(-6,3,5,10,0,-5,-5,10,0,-5)]),
           'Stumble':(.4,[(20,3,100,30,-35,-34,77,30,15,-25),(-30,15,20,40,48,-76,84,40,5,-42)]),
           'Rescue':(.55,[(6,-9,133,15,27,-52,156,5,-22,-20),(8,-10,159,8,-12,-10,127,21,23,-52)])}
    d=a.d
    d['animations']=[]
    for name,(duration,frames) in clips.items():
        if name not in ('Takeoff','Land'):
            frames.append(frames[0])
        time=a.acc(np.linspace(0,duration,len(frames)),'SCALAR',bounds=True)
        channels,samplers=[],[]
        for i in range(10):
            angles=[m.radians(f[i])/2 for f in frames]
            values=[[m.sin(v),0,0,m.cos(v)] for v in angles]
            samplers.append(dict(input=time,output=a.acc(values,'VEC4')))
            channels.append(dict(sampler=i,target=dict(node=i+2,path='rotation')))
        d['animations'].append(dict(name=name,channels=channels,samplers=samplers))
    a.save('courier')

def harbor(detail):
    a=Model()
    b,c=a.block,a.drum
    rng=Random(893)
    a.part('Water')
    b(0,-1.72,-62,260,.24,245,'0babc4')
    a.part('Ripple')
    for _ in range(415 if detail else 150):
        b(rng.uniform(-29,29),-1.585,rng.uniform(-151,6),rng.uniform(.22,2),.01,.058,
          rng.choice(['48d9df','a1f6ed','179cbd']))
    a.part('Coast')
    for side in [-1,1]:
        for j in range(25):
            x,z=side*rng.uniform(20,35),6-j*6
            c(x,.15,z,rng.uniform(4,8),rng.uniform(3,9),'37869a',7,2.5)
            c(x,2,z,3.7,3.8,'4bb48e',7,1.1)
            if detail:
                c(x,4.6,z,.64,3.6,'0e8077',6,.03)
        for k in range(30):
            x,z=side*rng.uniform(7,11),2-k*4
            c(x,-1.45,z,.38,.65,coral,8,.23)
            c(x,-1.18,z,.26,.13,white,8)
            c(x,-1.00,z,.12,.26,gold,8)
        for k in range(6):
            x,z=side*rng.uniform(7,50),-145-rng.uniform(0,12)
            c(x,2,z,12,rng.uniform(7,18),'68b7bc',7,.22)
    for j in range(28):
        x,y,z=rng.uniform(-60,60),rng.uniform(7,21),rng.uniform(-165,-45)
        b(x,y,z,12,1.3,4,'e5ffff')
        b(x+1,y+1,z,5,1.6,3,'ffffff')
    # Harbor beacon and two distant sails.
    c(-6,-.8,-134,6,4,'477685',9,4.6)
    for i in range(5):
        c(-6,2+i*1.7,-134,1.96-i*.16,1.7,[white,coral][i%2],14,1.8-i*.16)
    c(-6,9.86,-134,1.72,.37,ink,14)
    c(-6,10.7,-134,1,1.4,'ffde6c',14)
    c(-6,11.85,-134,1.55,1.1,coral,14,.06)
    for x,z in [(10,-23),(-14,-12),(-9,-54),(13,-69),(-10,-95),(10,-119)]:
        b(x,-1.28,z,3,.62,1.1,navy)
        b(x,.98,z,.10,4.1,.10,wood)
        a.face(white,(x+.06,-.78,z),(x+1.65,-.78,z),(x+.06,3,z))
        a.face(gold,(x-1.45,-.77,z),(x-.08,-.77,z),(x-.08,2.38,z))
    a.part('Shadow')
    c(0,0,0,.37,.008,'254464',14)
    a.part('Guide')
    c(0,0,0,.28,.035,mint,12)
    a.part('Drop')
    b(0,0,0,.095,.28,.09,'c5ffff')
    a.part('Trail')
    b(0,0,0,.176,.018,.27,white)
    a.save('harbor' if detail else 'harbor-lite')

def deck(a,x,z,w,d,take=None,edge=sea):
    b=a.block
    b(x,-.44,z,w,.72,d,navy)
    b(x,-.25,z,w+.035,.22,d+.035,edge)
    b(x,-.065,z,w,.13,d,sand)
    for j in [-1,1]:
        b(x+j*(w/2-.085),.012,z,.17,.024,d,edge)
    for k in range(1,round(d/.48)):
        b(x,.002,z-d/2+d*k/round(d/.48),w-.36,.004,.022,wood)
    if take is not None:
        for k in range(-4,5):
            b(x+k*w*.093,.012,-take,.06*w,.022,.16,white)
    # Inset landing diamond, baked into the platform mesh.
    v=z+d*.29
    a.face(mint,(x-.22,.017,v),(x,.017,v+.23),(x+.22,.017,v),(x,.017,v-.23))

def section(n):
    a=Model()
    b,c=a.block,a.drum
    a.part('Course')
    deck(a,0,-2,6,4,[2.99,None,3.08,None,None][n-1])
    deck(a,0,-22,6,4,edge=gold)
    for sign in [-1,1]:
        x=sign*2.67
        b(x,1.68,-21,.23,3.52,.25,ink)
        b(x,1.69,-21,.27,1.67,.28,mint)
        for k in range(3):
            b(x,.31+k*.19,-21,.3,.1,.3,white)
        for j in [0,1,2]:
            c(sign*2.85,.12,-j*1.58-.3,.137,.88,navy)
            c(sign*2.85,.59,-j*1.58-.3,.145,.13,white)
    a.part('Finish')
    b(0,3.59,-21,5.65,.44,.32,navy)
    for i in range(22):
        b((i-10.5)*.25,3.6,-20.82,.25,.25,.05,white if i%2 else ink)
    a.part('Beacon')
    for j in [-1,1]:
        c(j*2.68,4.25,-21,.37,.84,gold,8,.14)
        b(j*2.68,4.17,-21,.28,.21,.88,white)
    a.part('Course')
    if n==1:
        for x,start,end,mark in steps:
            deck(a,x,-(start+end)*.5,4.4,end-start,mark,coral)
    if n==2:
        deck(a,0,-12,4.4,16,11.3)
        c(-3.4,-.27,-12,.68,2.55,coral)
        c(-3.4,1.05,-12,.73,.26,gold)
        # Mark the sweep boundary with a dashed arc on the deck.
        for i in range(-10,11):
            x=-3.4+6.4*m.cos(.1*i)
            if abs(x)<2.16:
                b(x,.016,-12+6.4*m.sin(.1*i),.19,.018,.22,coral)
        a.part('Spar')
        b(3.2,0,0,6.4,.28,.28,coral)
        for j in range(8):
            b(.6+j*.78,0,0,.22,.30,.30,white)
        b(6.25,0,0,.3,.31,.31,gold)
    if n==3:
        for j in range(2):
            a.part('Course')
            z=8.5+7*j
            b(0,-1.5,-z,7,.08,.22,mint)
            a.part('Ferry'+str(j))
            deck(a,0,0,3.2,5,1.6,blue)
            a.part('Arrow'+str(j))
            b(-.16,.018,0,1,.017,.18,navy)
            a.face(navy,(.29,.032,-.31),(.29,.032,.31),(.78,.032,0))
            a.part('Ferry'+str(j))
            for side in [-1,1]:
                b(side*1.65,-.2,0,.18,.27,4.8,gold)
    if n==4:
        deck(a,0,-12,3.6,16)
        for j in range(2):
            x,z=(-1+2*j)*2.3,-8-6*j
            b(x,.45,z,.58,1.8,2.25,navy)
            for i in range(5):
                b(x,.1+i*.25,z,.68,.105,1.98,blue)
            for i in range(4):
                b(0,.013,z-.8+i*.5,3.39,.02,.12,gold)
            a.part('Wind'+str(j))
            for i in range(4):
                b(0,.42+.2*i,0,3.72,.055,.08,white)
            a.part('Flag'+str(j))
            b(0,0,0,.9,.25,.26,coral)
            b(0,0,0,.27,.26,.27,white)
            a.part('Course')
    if n==5:
        deck(a,0,-6.2,4.4,4.4)
        deck(a,0,-16.2,5,7.6,15.32)
        b(0,.025,-7.95,4.4,.048,.9,mint)
        for i in range(-3,4):
            x=i*.56
            a.face(blue,(x-.22,.055,-7.76),(x+.22,.055,-7.76),(x,.055,-8.21))
        for side in (-1,1):
            b(side*2.43,1.8,-17.2,.12,3.6,.12,navy)
        for side in (-1,1):
            b(side*2.43,3.6,-17.2,.35,.15,.35,gold)
        a.part('Hurdle')
        b(0,.275,-17.2,5,.55,.25,coral)
        for i in range(-4,5):
            b(i*.54,.28,-17.2,.19,.56,.26,white)
    a.save('section'+str(n))

steps=[[-.6,5.6,9.2,8.12],[.6,11,14.6,13.52],[0,16.4,18.4,17.84]]
runner()
harbor(True)
harbor(False)
for i in range(1,6):
    section(i)
assert set(catalog)=={'courier','harbor','harbor-lite',*('section'+str(i) for i in range(1,6))}
assert catalog['courier']['clips']==['Idle','Run','Takeoff','Flight','Land','Stumble','Rescue']
assert catalog['harbor']['nodes']==catalog['harbor-lite']['nodes']
assert abs(catalog['section2']['bounds']['Spar'][1][0]-6.4)<.001
for item in catalog.values():
    assert all(dep in catalog for dep in item['dependencies'])
    if item['fallback']:
        assert catalog[item['fallback']]['fallback'] is None
(ROOT/'src/catalog.js').write_text('// Generated by the offline art build.\nexport const assets = '+
        json.dumps(catalog,indent=2)+';\nexport const steps = '+json.dumps(steps)+';\n')
