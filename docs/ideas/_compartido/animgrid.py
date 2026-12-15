import os, subprocess, glob, shutil
from PIL import Image, ImageDraw, ImageFont
S="/tmp/claude-0/s/464795731784/scratchpad"; V=S+"/vid"; FR=S+"/frames"; OUT="/home/user/BiBuru/docs/ideas/elegir"
F=lambda s: ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", s)
FPS, SECS, START = 10, 4.0, 1.2
TW, TH = 240, 520
def r(*rs): return [n for a,b in rs for n in range(a,b+1)]
G=[("27-anim-buru","Animación · Buru",r((1,12),(59,61),(96,96))),
   ("28-anim-tareas","Animación · Tareas",r((13,17),(90,91))),
   ("29-anim-cifras","Animación · Cifras y gráficos",r((18,24),(70,70),(92,93),(99,99))),
   ("30-anim-interfaz","Animación · Botones, hojas y barra",r((25,40),(68,69),(82,89),(94,94))),
   ("31-anim-negocio","Animación · Pedidos, dinero y avisos",r((41,50),(95,95))),
   ("32-anim-onboarding","Animación · Onboarding",r((51,58),(62,67),(71,81),(97,98),(100,100)))]
N=int(FPS*SECS)
def frames(n):
    d=f"{FR}/{n:03d}"
    if not os.path.isdir(d):
        os.makedirs(d)
        subprocess.run(["ffmpeg","-v","error","-ss",str(START),"-t",str(SECS),"-i",f"{V}/{n:03d}.webm","-vf",f"fps={FPS},scale={TW}:-2",f"{d}/%03d.png"],check=True)
    fs=sorted(glob.glob(d+"/*.png"))
    return [fs[min(i,len(fs)-1)] for i in range(N)]
for slug,title,nums in G:
    n=len(nums); cols=6 if n>10 else min(n,5); rows=(n+cols-1)//cols; GAP=12; LAB=50; HEAD=70
    W=GAP+cols*(TW+GAP); H=HEAD+rows*(TH+LAB+GAP)
    W+=W%2; H+=H%2
    fl=[frames(x) for x in nums]
    tmp=f"{S}/grid-{slug}"; shutil.rmtree(tmp,ignore_errors=True); os.makedirs(tmp)
    for k in range(N):
        im=Image.new("RGB",(W,H),(8,16,52)); dr=ImageDraw.Draw(im); dr.text((GAP,18),title,fill=(230,238,255),font=F(34))
        for i,x in enumerate(nums):
            cx=GAP+(i%cols)*(TW+GAP); cy=HEAD+(i//cols)*(TH+LAB+GAP)
            t=Image.open(fl[i][k]).convert("RGB").crop((0,0,TW,TH)); im.paste(t,(cx,cy))
            dr.text((cx,cy+TH+2),str(i+1),fill=(92,160,255),font=F(40)); dr.text((cx+70,cy+TH+16),f"anim {x:03d}",fill=(170,185,230),font=F(15))
        im.save(f"{tmp}/{k:03d}.png")
    subprocess.run(["ffmpeg","-v","error","-y","-framerate",str(FPS),"-i",f"{tmp}/%03d.png","-vf","split[a][b];[a]palettegen=max_colors=200[p];[b][p]paletteuse=dither=bayer:bayer_scale=4",f"{OUT}/{slug}.gif"],check=True)
    subprocess.run(["ffmpeg","-v","error","-y","-framerate",str(FPS),"-i",f"{tmp}/%03d.png","-c:v","libx264","-pix_fmt","yuv420p","-crf","26","-movflags","+faststart",f"{OUT}/{slug}.mp4"],check=True)
    print(slug, n, os.path.getsize(f"{OUT}/{slug}.gif")//1024,"KB gif", os.path.getsize(f"{OUT}/{slug}.mp4")//1024,"KB mp4")
