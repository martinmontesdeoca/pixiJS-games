"""Editable original anatomical models and keyframed pose hierarchies."""
import math
import bpy
from mathutils import Vector
from common import material, ellipsoid, segment, cube


class Athlete:
    def __init__(self, name, foreground=False):
        self.name = name
        self.foreground = foreground
        self.parts = {}
        self.objects = []
        self.skin = material(name+' skin', (.48,.27,.15), .46, .08)
        self.shirt = material(name+' shirt chroma', (.006,.65,.65), .69, .14)
        self.shorts = material(name+' shorts chroma', (.65,.006,.65), .73, .12)
        self.socks = material(name+' socks chroma', (.015,.6,.015), .84, .18)
        self.boot = material(name+' leather boots', (.016,.023,.03), .32, .08)
        self.white = material(name+' gloves and trim', (.78,.82,.8), .65, .06)
        self.hair = material(name+' hair', (.018,.012,.008), .88, .15)
        root = bpy.data.objects.new(name+' pose root', None)
        bpy.context.scene.collection.objects.link(root)
        self.root = root
        self.objects.append(root)
        for side in ['L','R']:
            for part, mat, radius in [('thighSkin',self.skin,.12),('thigh',self.shorts,.13),('shin',self.skin,.085),('sock',self.socks,.081),('upperArm',self.shirt,.087),('forearm',self.skin,.065)]:
                self.parts[side+part] = self.add(segment(name+' '+side+part,(0,0,0),(0,0,1),radius,mat))
            self.parts[side+'knee'] = self.add(ellipsoid(name+' knee',(0,0,0),(.087,.08,.085),self.skin))
            self.parts[side+'glove'] = self.add(ellipsoid(name+' goalkeeper glove',(0,0,0),(.085,.055,.13),self.white))
            shoe = self.add(ellipsoid(name+' '+side+' boot',(0,0,0),(.09,.2,.075),self.boot))
            self.parts[side+'shoe'] = shoe
            for name,offset,shape,mat in [('sole',(0,-.02,-.65),(1.02,1.02,.18),self.white),('tongue',(0,-.05,.7),(.5,.65,.18),self.boot)]:
                detail=self.add(ellipsoid(name,(0,0,0),shape,mat))
                detail.parent=shoe
                detail.location=offset
            for i in range(4):
                finger=self.add(ellipsoid(name+' glove finger',(0,0,0),(.19,.9,.65),self.white))
                finger.parent=self.parts[side+'glove']
                finger.location=(-.6+i*.4,0,-.75)
            for i in range(4):
                lace = self.add(cube(name+' boot laces',(0,0,0),(.13,.012,.012),self.white,.003))
                lace.parent = shoe
                lace.location = (0,-.15+i*.22,.8)
                lace.scale = (1/.09,1/.2,1/.075)
        self.parts['torso'] = self.add(ellipsoid(name+' fitted jersey',(0,0,1.26),(.25,.15,.34),self.shirt))
        self.parts['pelvis'] = self.add(ellipsoid(name+' shorts waistband',(0,0,.94),(.21,.145,.17),self.shorts))
        self.parts['head'] = self.add(ellipsoid(name+' head',(0,-.008,1.75),(.102,.105,.14),self.skin))
        self.parts['neck'] = self.add(ellipsoid(name+' neck',(0,0,1.58),(.055,.055,.09),self.skin))
        self.add(ellipsoid(name+' hair cap',(0,.015,1.83),(.103,.095,.07),self.hair))
        self.add(ellipsoid(name+' nose',(0,-.112,1.76),(.024,.035,.044),self.skin))
        for x in [-.043,.043]:
            self.add(ellipsoid(name+' eye',(x,-.104,1.788),(.019,.009,.009),self.white))
            self.add(ellipsoid(name+' iris',(x,-.113,1.788),(.008,.004,.007),self.hair))
            self.add(ellipsoid(name+' eyebrow',(x,-.102,1.809),(.023,.01,.006),self.hair))
            self.add(ellipsoid(name+' ear',(math.copysign(.102,x),0,1.76),(.018,.027,.04),self.skin))
        self.add(ellipsoid(name+' mouth',(0,-.105,1.698),(.032,.006,.006),self.hair))
        # Collar and seams retain white highlights when kit colors are replaced in GLSL.
        self.add(ellipsoid(name+' collar',(0,-.07,1.53),(.077,.065,.015),self.white))
        if foreground:
            for key in ['LupperArm','RupperArm','Lforearm','Rforearm','Lglove','Rglove','head','neck']:
                self.parts[key].hide_render = True
            for obj in self.objects:
                if any(word in obj.name for word in ['hair','nose','eye','iris','ear','mouth','collar']):
                    obj.hide_render = True

    def add(self, obj):
        obj.parent = self.root
        self.objects.append(obj)
        return obj

    def limb(self, key, start, end, radius):
        obj = self.parts[key]
        a,b = Vector(start),Vector(end)
        obj.location = (a+b)/2
        obj.scale = (radius,radius,(b-a).length/2+radius*.55)
        obj.rotation_euler = (b-a).to_track_quat('Z','Y').to_euler()

    def pose(self, kind, progress, frame):
        self.root.location = (0,-.35,0)
        self.root.rotation_euler = (0,0,0)
        if self.foreground:
            self.strike(progress)
        else:
            self.keep(kind, progress)
        for obj in self.objects:
            obj.keyframe_insert(data_path='location',frame=frame)
            obj.keyframe_insert(data_path='rotation_euler',frame=frame)
            obj.keyframe_insert(data_path='scale',frame=frame)

    def keep(self, kind, progress):
        amount = math.sin(min(1,progress*1.45)*math.pi/2) if kind != 'idle' else 0
        low = 'low' in kind
        if 'left' in kind:
            self.root.location.x = -1.45*amount
            self.root.location.z = (.10 if low else .6)*math.sin(amount*math.pi/2)
            self.root.rotation_euler.y = -1.28*amount
        elif 'center' in kind and not low:
            self.root.location.z = .27*math.sin(amount*math.pi/2)
        crouch = 1-amount*.28 if low and 'center' in kind else 1
        for side,sign in [('L',-1),('R',1)]:
            hip=(sign*.12,0,.94*crouch)
            knee=(sign*(.2+amount*.08),-.075,.5*crouch)
            ankle=(sign*.25,-.04,.09)
            self.limb(side+'thighSkin',hip,knee,.115)
            self.limb(side+'thigh',hip,Vector(hip).lerp(Vector(knee),.56),.14)
            self.limb(side+'shin',knee,ankle,.082)
            sock_start=Vector(ankle).lerp(Vector(knee),.76)
            self.limb(side+'sock',sock_start,ankle,.084)
            self.parts[side+'knee'].location=knee
            self.parts[side+'shoe'].location=(ankle[0],-.13,.07)
            shoulder=(sign*.22,0,1.45*crouch)
            raised=amount if kind != 'idle' else 0
            elbow=(sign*(.42-.26*raised),-.04,(1.11+.62*raised)*crouch)
            hand=(sign*(.40-.32*raised),-.10,(.94+1.16*raised)*crouch)
            if low:
                hand=(sign*.15,-.24,.65)
                elbow=(sign*.35,-.1,.93)
            self.limb(side+'upperArm',shoulder,elbow,.088)
            self.limb(side+'forearm',elbow,hand,.064)
            self.parts[side+'glove'].location=hand
        if kind=='idle':
            self.root.location.z=math.sin(progress*math.pi*2)*.012

    def strike(self, progress):
        self.root.location=(0,0,0)
        contact=.34
        if progress<=contact:
            t=progress/contact
            ankle=Vector((1.85,-.15,-.58)).lerp(Vector((.35,-.1,-.70)),t*t)
            knee=Vector((1.55,-.08,.48)).lerp(Vector((.88,-.28,.18)),t)
        else:
            t=min(1,(progress-contact)/.66)
            ankle=Vector((.35,-.1,-.70)).lerp(Vector((-.20,.4,.15)),math.sin(t*math.pi/2))
            knee=Vector((.88,-.28,.18)).lerp(Vector((.72,.1,.72)),t)
        for side,hip,knee_pos,foot in [('R',(1.65,0,1.5),knee,ankle),('L',(1.95,.2,1.5),(1.4,.15,.20),(1.18,.2,-1.10))]:
            self.limb(side+'thighSkin',hip,knee_pos,.17)
            self.limb(side+'thigh',hip,Vector(hip).lerp(Vector(knee_pos),.46),.22)
            self.limb(side+'shin',knee_pos,foot,.13)
            self.limb(side+'sock',Vector(foot).lerp(Vector(knee_pos),.8),foot,.134)
            self.parts[side+'knee'].location=knee_pos
            self.parts[side+'knee'].scale=(.105,.105,.105)
            self.parts[side+'shoe'].location=Vector(foot)+Vector((0,-.08,-.05))
            self.parts[side+'shoe'].scale=(.15,.34,.12)
            self.parts[side+'shoe'].rotation_euler=(.2,-.3,-.9 if side=='R' else -.4)
        self.parts['pelvis'].location=(1.85,0,1.5)
        self.parts['pelvis'].scale=(.35,.23,.3)
        self.parts['torso'].location=(1.85,0,1.98)
        self.parts['torso'].scale=(.4,.24,.32)
