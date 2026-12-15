import os, re, json
from PIL import Image, ImageDraw, ImageFont
R="/home/user/BiBuru/docs/ideas"; OUT=R+"/elegir"; CUR="/tmp/claude-0/s/464795731784/scratchpad/onb"
FD="/home/user/BiBuru/docs/ideas/_compartido/fonts/funnel-display-latin-wght-normal.woff2"
def font(s):
    for p in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]:
        if os.path.exists(p): return ImageFont.truetype(p,s)
    return ImageFont.load_default()
F_big,F_small,F_title=font(54),font(17),font(40)
def files(d): return sorted(f for f in os.listdir(f"{R}/{d}") if re.match(r"^\d{3}-.*\.jpg$",f))
ALL={d:files(d) for d in ["onboarding-a","onboarding-b","pantallas-a","pantallas-b","animaciones-a","animaciones-b"]}
def pick(dirs,pred):
    return [(d,f) for d in dirs for f in ALL[d] if pred(f[4:-4], int(f[:3]))]
def kw(*ks): return lambda n,i: any(n.startswith(k) for k in ks)
def rng(*rs): return lambda n,i: any(a<=i<=b for a,b in rs)
O=["onboarding-a","onboarding-b"]; P=["pantallas-a","pantallas-b"]; A=["animaciones-a","animaciones-b"]
G=[
 ("01-onboarding-bienvenida","Onboarding · Bienvenida",["light-01-intro1.png"],pick(O,kw("bienvenida"))),
 ("02-onboarding-nombre","Onboarding · ¿Cómo te llamas?",["light-04-nombre.png"],pick(O,kw("nombre"))),
 ("03-onboarding-para-que","Onboarding · ¿Para qué vas a usar BiBuru?",["light-05-uso.png"],pick(O,kw("uso"))),
 ("04-onboarding-punto","Onboarding · ¿En qué punto estás?",["light-06-punto.png"],pick(O,kw("punto"))),
 ("05-onboarding-si-no","Onboarding · ¿Te identificas? (Sí / No)",["light-07-frase1.png"],pick(O,kw("sino"))),
 ("06-onboarding-pausas","Onboarding · Pausas con Buru",["light-09-pausa.png"],pick(O,kw("pausa"))),
 ("07-onboarding-tipo","Onboarding · Nombre, color y tipo de negocio",["light-10-perfil.png","light-11-tipo.png"],pick(O,kw("tipo","color"))),
 ("08-onboarding-modulos","Onboarding · Módulos",["light-12-modulos.png"],pick(O,kw("modulos"))),
 ("09-onboarding-objetivo","Onboarding · Objetivo",["light-13-objetivo.png"],pick(O,kw("objetivo"))),
 ("10-onboarding-avisos","Onboarding · Avisos",["light-15-avisos.png"],pick(O,kw("avisos"))),
 ("11-onboarding-preparando","Onboarding · Preparando tu BiBuru",["light-16-preparando.png"],pick(O,kw("preparando","montaje"))),
 ("12-onboarding-compromiso","Onboarding · Compromiso",["light-17-promesa.png"],pick(O,kw("compromiso"))),
 ("13-onboarding-final","Onboarding · Final",["light-19-listo.png"],pick(O,kw("final"))),
 ("14-onboarding-negocio-nuevo","Onboarding · Crear otro negocio",[],pick(O,kw("negocio"))),
 ("15-app-inicio","App · Inicio",["light-20-inicio.png"],pick(P,kw("inicio"))),
 ("16-app-tareas","App · Tareas",[],pick(P,kw("tareas"))),
 ("17-app-pedidos","App · Pedidos y cobros",[],pick(P,kw("pedido","quien","debe","cobro"))),
 ("18-app-gastos","App · Gastos y estadísticas",[],pick(P,kw("gasto","estadisticas"))),
 ("19-app-barra","App · Barra inferior y menú",[],pick(P,kw("nav"))),
 ("20-app-contenido","App · Contenido (Kreo)",[],pick(["pantallas-b"],rng((51,62)))),
 ("21-app-redes","App · Redes",[],pick(["pantallas-b"],rng((63,70)))),
 ("22-app-stock","App · Stock",[],pick(["pantallas-b"],kw("stock"))),
 ("23-app-ahorro","App · Ahorro",[],pick(["pantallas-b"],rng((77,82)))),
 ("24-app-notas","App · Notas, captura y búsqueda",[],pick(["pantallas-b"],rng((83,88),(90,90)))),
 ("25-app-ajustes","App · Ajustes y perfil",[],pick(["pantallas-b"],rng((91,95)))),
 ("26-app-vacios","App · Pantallas vacías y errores",[],pick(["pantallas-b"],rng((96,100)))),
 ("27-anim-buru","Animación · Buru",[],pick(A,rng((1,12),(59,61),(96,96)))),
 ("28-anim-tareas","Animación · Tareas",[],pick(A,rng((13,17),(90,91)))),
 ("29-anim-cifras","Animación · Cifras y gráficos",[],pick(A,rng((18,24),(70,70),(92,93),(99,99)))),
 ("30-anim-interfaz","Animación · Botones, hojas y barra",[],pick(A,rng((25,40),(68,69),(82,89),(94,94)))),
 ("31-anim-negocio","Animación · Pedidos, dinero y avisos",[],pick(A,rng((41,50),(95,95)))),
 ("32-anim-onboarding","Animación · Onboarding",[],pick(A,rng((51,58),(62,67),(71,81),(97,98),(100,100)))),
]
used=set(); legend=["# Para elegir\n","Cada imagen es una decisión. Di el número que más te guste (0 = como está hoy en la app).\n"]
TW,TH=300,650; GAP=16; HEAD=90; LAB=70
for slug,title,cur,items in G:
    tiles=[("0" if len(cur)==1 else f"0{'ab'[k]}", f"{CUR}/{c}", "Hoy") for k,c in enumerate(cur)]
    tiles+=[(str(i+1), f"{R}/{d}/{f}", f"{d.split('-')[0][:4]} {f[:3]}") for i,(d,f) in enumerate(items)]
    for d,f in items: used.add((d,f))
    n=len(tiles); cols=min(n,6 if n>10 else 5); rows=(n+cols-1)//cols
    W=GAP+cols*(TW+GAP); H=HEAD+rows*(TH+LAB+GAP)+GAP
    im=Image.new("RGB",(W,H),(8,16,52)); dr=ImageDraw.Draw(im)
    dr.text((GAP,24),f"{int(slug[:2])}  ·  {title}",fill=(255,196,61),font=F_title)
    for i,(lab,path,code) in enumerate(tiles):
        x=GAP+(i%cols)*(TW+GAP); y=HEAD+(i//cols)*(TH+LAB+GAP)
        t=Image.open(path).convert("RGB"); t=t.resize((TW,int(t.height*TW/t.width))).crop((0,0,TW,TH))
        im.paste(t,(x,y))
        col=(255,196,61) if lab.startswith("0") else (92,160,255)
        dr.text((x,y+TH+6),lab,fill=col,font=F_big)
        dr.text((x+90 if len(lab)<3 else x+110,y+TH+30),"como está hoy" if lab.startswith("0") else code,fill=(170,185,230),font=F_small)
    im.save(f"{OUT}/{slug}.jpg",quality=82)
    legend.append(f"\n## {slug}: {title}\n")
    for lab,path,code in tiles: legend.append(f"- {lab}: {'como está hoy' if lab.startswith('0') else os.path.relpath(path,R)}\n")
missing=[(d,f) for d in ALL for f in ALL[d] if (d,f) not in used]
open(f"{OUT}/LEEME.md","w").write("".join(legend))
print(len(G),"imágenes; sin grupo:",missing)
