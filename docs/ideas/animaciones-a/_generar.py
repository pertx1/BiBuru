# Generador de las 50 microanimaciones de BiBuru (docs/ideas/animaciones-a).
import os, re, calendar, random
OUT = "/home/user/BiBuru/docs/ideas/animaciones-a"
os.makedirs(OUT, exist_ok=True)

T = {"suave": "cubic-bezier(.2,.8,.2,1)", "muelle": "cubic-bezier(.34,1.56,.64,1)", "seno": "cubic-bezier(.45,0,.55,1)",
     "lineal": "linear", "ease": "ease-in-out", "entra": "cubic-bezier(.4,0,1,1)", "pasos": "steps(1,end)"}

def expand(css):
    def rep(m):
        name, dur, tim, delay = m.groups()
        return f"animation:{name} {dur} {T.get(tim, tim)} infinite both;animation-delay:calc({delay} - var(--snap));"
    return re.sub(r"@A (\S+) (\S+) (\S+) (\S+);", rep, css)

P = {
 "check": '<path d="M20 6 9 17l-5-5"/>',
 "home": '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
 "tareas": '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
 "cal": '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/>',
 "barras": '<path d="M3 3v18h18"/><path d="M8 17v-5M13 17V8M18 17v-9"/>',
 "mas": '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
 "caja": '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
 "camion": '<path d="M2 6h12v10H2z"/><path d="M14 9h4l3 3v4h-7"/><circle cx="6.5" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/>',
 "campana": '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
 "plus": '<path d="M12 5v14M5 12h14"/>',
 "luna": '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
 "sol": '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 "wifioff": '<path d="M12 20h.01M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.8M19 12.9a10 10 0 0 0-2.3-1.6M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8A15 15 0 0 0 11 5M2 2l20 20"/>',
 "wifi": '<path d="M12 20h.01M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 14 0M2 8.8a15 15 0 0 1 20 0"/>',
 "enviar": '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
 "chispa": '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 3v4M17 5h4"/>',
 "repite": '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
 "reloj": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 "deshacer": '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-4"/>',
 "sube": '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
 "aviso": '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
 "asa": '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
 "der": '<path d="m9 18 6-6-6-6"/>', "izq": '<path d="m15 18-6-6 6-6"/>',
 "noticias": '<path d="M4 4h13v16H6a2 2 0 0 1-2-2z"/><path d="M17 8h3v10a2 2 0 0 1-2 2"/><path d="M8 8h5M8 12h5M8 16h5"/>',
 "insta": '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
 "monedero": '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5"/><path d="M16 14h.01"/>',
 "diana": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 "nota": '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
 "idea": '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V16h8v-1.3A7 7 0 0 0 12 2z"/>',
 "euro": '<path d="M4 10h12M4 14h9"/><path d="M19 6a7.7 7.7 0 0 0-5.2-2A7.9 7.9 0 0 0 6 12c0 4.4 3.5 8 7.8 8 2 0 3.8-.8 5.2-2"/>',
 "bandeja": '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>',
 "ajustes": '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
 "video": '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m22 8-6 4 6 4z"/>',
 "hucha": '<path d="M5 11a7 6 0 0 1 13-2h2v4l-2 1a7 6 0 0 1-3 3v3h-3v-2H9v2H6v-3.5A6 6 0 0 1 5 11z"/><path d="M15 10h.01"/>',
 "busca": '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
}
def ic(name, size=22, cls="ic", sw=1.75):
    return f'<svg class="{cls}" width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{P[name]}</svg>'

def buru(size, cls="", lids=True, eyes=False):
    inner = '<img src="../_compartido/buru.webp" alt="">'
    if eyes:
        inner += '<i class="tapa i"></i><i class="tapa d"></i><span class="mirada"><i class="ojo i"></i><i class="ojo d"></i></span>'
    elif lids:
        inner += '<i class="par i"></i><i class="par d"></i>'
    return f'<div class="buru {cls}" style="--s:{size}px"><div class="cuerpo">{inner}</div></div>'

def caja(cls=""):
    return f'<span class="caja {cls}"><i></i>{ic("check", 16, "ck", 2.4)}</span>'

BASE = """
:root{--muelle:cubic-bezier(.34,1.56,.64,1);--suave:cubic-bezier(.2,.8,.2,1);--seno:cubic-bezier(.45,0,.55,1);--snap:0s;--linea:rgb(11 22 64/.1)}
body{display:flex;flex-direction:column;height:100vh;overflow:hidden;padding:50px 20px 22px}
body.noche{background:var(--fondo-noche);color:#e9f0ff;--muted:#a9b8ea;--linea:rgb(255 255 255/.12)}
body.noche .resalte,body.noche .pie code{color:#8fb0ff}
body.noche .cristal{background:linear-gradient(135deg,rgb(255 255 255/.2),rgb(255 255 255/.04) 45%,rgb(255 255 255/.1)),rgb(30 56 140/.32);border-color:rgb(255 255 255/.18);box-shadow:inset 0 1px 0 rgb(255 255 255/.28),0 18px 40px -18px rgb(0 0 0/.7)}
.cab{flex:none;position:relative;z-index:5}
.cab .n{display:inline-block;font-size:13px;color:var(--muted);padding:3px 10px;border-radius:999px;background:rgb(255 255 255/.32);border:1px solid rgb(255 255 255/.6);margin-bottom:10px}
body.noche .cab .n{background:rgb(255 255 255/.08);border-color:rgb(255 255 255/.18)}
.cab h1{font-size:30px;line-height:1.08}
.cab p{margin:8px 0 0;font-size:16px;line-height:1.4;color:var(--muted);max-width:33ch}
.escena{flex:1;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;min-height:0;width:100%}
.pie{flex:none;position:relative;z-index:5;font:12.5px/1.45 var(--mono);color:var(--muted);text-align:center;margin-top:8px}
.pie code{color:var(--biburu);font:inherit}
.ic{flex:none;display:block}
.parado *,.parado *::before,.parado *::after{animation-play-state:paused!important}
/* Buru */
.buru{position:relative;width:var(--s);height:var(--s);transform-origin:50% 82%}
.buru .cuerpo{position:absolute;inset:0;transform:translateX(11%)}
.buru img{width:100%;height:100%;display:block}
.buru .par{position:absolute;top:18.6%;width:6.6%;height:10.4%;border-radius:30% 30% 55% 55%/30% 30% 70% 70%;background:linear-gradient(180deg,#b9cdf0,#a7bfea 80%,#93aee3);box-shadow:inset 0 -1.5px 0 rgb(30 64 170/.45);transform:scaleY(0);transform-origin:50% 0}
.buru .par.i{left:25.4%}.buru .par.d{left:45.6%}
.buru .tapa{position:absolute;top:17.8%;width:8.4%;height:12%;border-radius:45%;background:#b2c8ee;filter:blur(1.6px)}
.buru .tapa.i{left:24.6%}.buru .tapa.d{left:44.7%}
.buru .mirada{position:absolute;inset:0}
.buru .ojo{position:absolute;top:19.5%;width:5.1%;height:8.6%;border-radius:999px;background:#fff;box-shadow:0 0 calc(var(--s)*.02) calc(var(--s)*.008) rgb(255 255 255/.9),0 0 calc(var(--s)*.05) rgb(150 205 255/.9)}
.buru .ojo.i{left:26.2%}.buru .ojo.d{left:46.4%}
.suelo{width:calc(var(--s,160px)*.5);height:14px;border-radius:50%;background:radial-gradient(closest-side,rgb(25 81 252/.35),transparent);margin-top:-6px}
/* piezas comunes */
.fila{display:flex;align-items:center;gap:14px;padding:14px 16px;min-height:58px;font-size:16px}
.fila .t{flex:1;min-width:0;position:relative}
.fila small{display:block;color:var(--muted);font-size:13.5px;margin-top:2px}
.caja{flex:none;position:relative;width:26px;height:26px;border-radius:9px;border:1.75px solid var(--bruma);display:grid;place-items:center;color:#fff}
.caja i{position:absolute;inset:-1.75px;border-radius:9px;background:linear-gradient(180deg,#5c9bff,#1951fc);transform:scale(0)}
.caja .ck{position:relative;opacity:0}
.caja.hecha i{transform:scale(1)}.caja.hecha .ck{opacity:1}
.raya{position:absolute;left:-2px;right:-2px;top:50%;height:2px;margin-top:-1px;border-radius:2px;background:currentColor;transform:scaleX(0);transform-origin:0 50%}
.chip{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:6px 12px;font-size:14px;font-weight:600;background:rgb(255 255 255/.45);border:1px solid rgb(255 255 255/.7);white-space:nowrap}
.chip.azul{background:linear-gradient(180deg,#5c9bff,#1951fc);color:#fff;border-color:transparent}
.chip.verde{background:rgb(11 138 99/.14);color:#0a6e4f;border-color:rgb(11 138 99/.25)}
.chip.rojo{background:rgb(217 45 74/.12);color:#b4203b;border-color:rgb(217 45 74/.25)}
body.noche .chip{background:rgb(255 255 255/.1);border-color:rgb(255 255 255/.2)}
body.noche .chip.verde{color:#6fe0b6;background:rgb(11 138 99/.25)}
body.noche .chip.rojo{color:#ff9aac;background:rgb(217 45 74/.22)}
.dedo{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:rgb(255 255 255/.5);border:1.5px solid rgb(255 255 255/.95);box-shadow:0 8px 20px -6px rgb(25 81 252/.6);pointer-events:none;z-index:20}
.lbl{font-size:13.5px;color:var(--muted)}
.cifra{font-family:var(--display);font-weight:600;letter-spacing:-.02em}
"""

D = []
def add(**k): D.append(k)

# ---------------------------------------------------------------- BURU VIVO
add(slug="buru-respira", t='Buru <span class="resalte">respira</span>', p="Un latido lento para que Inicio se sienta vivo aunque no pase nada.",
 snap="1.2s", key=".buru-respira · @keyframes respira (3,2 s)", where="Inicio, cabecera del saludo y estados vacíos (`EmptyState`).",
 css="""
.b1{@A respira 3.2s seno 0s;}
.suelo{@A sombra 3.2s seno 0s;}
@keyframes respira{0%,100%{transform:scale(1,1)}45%{transform:translateY(-3px) scale(.982,1.034)}}
@keyframes sombra{0%,100%{transform:scaleX(1);opacity:1}45%{transform:scaleX(.9);opacity:.7}}
.saludo{padding:18px 20px;width:100%;text-align:center}
.saludo h2{font-size:22px}.saludo p{margin:6px 0 0;color:var(--muted)}
""", body=buru(230, "b1") + '<div class="suelo" style="--s:230px"></div><div class="cristal saludo"><h2>Todo en orden</h2><p>3 tareas para hoy y 2 pedidos sin hacer.</p></div>')

add(slug="buru-parpadea", t='Buru <span class="resalte">parpadea</span>', p="Un párpado encima de cada ojo que baja con scaleY: parpadeo doble cada 4 s.",
 snap="3.25s", key=".par + @keyframes parpadeo (scaleY 0→1, origen arriba)", where="Buru de Inicio, del login y de la pantalla sin conexión; capa `.par` sobre la imagen.",
 css="""
.b2 .par{@A parpadeo 4s ease 0s;}
@keyframes parpadeo{0%,86%{transform:scaleY(0)}89%{transform:scaleY(1)}92%{transform:scaleY(0)}95%{transform:scaleY(1)}98%,100%{transform:scaleY(0)}}
.capas{display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center}
.capas .chip{font-weight:500}
.mini-ojo{width:18px;height:28px;border-radius:999px;background:#fff;box-shadow:0 0 8px #9fd0ff}
.mini-par{width:22px;height:30px;border-radius:30% 30% 55% 55%/30% 30% 70% 70%;background:linear-gradient(180deg,#b9cdf0,#93aee3);box-shadow:inset 0 -2px 0 rgb(30 64 170/.45)}
""", body=buru(250, "b2") + '<div class="capas"><span class="chip"><span class="mini-ojo"></span> ojo de la imagen</span><span class="chip"><span class="mini-par"></span> párpado · scaleY</span></div>')

add(slug="buru-salta", t='Buru <span class="resalte">salta</span> al completar', p="Aplasta, estira y aterriza: premio pequeño por tachar una tarea.",
 snap="0.7s", key=".buru-salta · @keyframes salto (2,8 s; squash & stretch)", where="Tareas: al completar desde la lista o el widget «Tareas de hoy» (Buru de la cabecera).",
 css="""
.b3{@A salto 2.8s suave 0s;}
.suelo{@A sombra3 2.8s suave 0s;}
@keyframes salto{0%,20%{transform:none}25%{transform:scale(1.12,.86)}35%{transform:translateY(-78px) scale(.93,1.08)}45%{transform:translateY(-92px) scale(1)}56%{transform:translateY(0) scale(1.1,.9)}64%{transform:scale(.97,1.03)}72%,100%{transform:none}}
@keyframes sombra3{0%,25%,56%,100%{transform:scaleX(1);opacity:1}45%{transform:scaleX(.55);opacity:.4}}
.lista{width:100%;padding:4px 0}
.lista .fila+.fila{border-top:1px solid var(--linea)}
.on .caja i{@A rellena 2.8s muelle 0s;}
.on .caja .ck{@A aparece 2.8s suave 0s;}
.on .raya{@A tacha 2.8s suave 0s;}
.on .t span{@A apaga 2.8s suave 0s;}
@keyframes rellena{0%,18%{transform:scale(0)}26%,88%{transform:scale(1)}96%,100%{transform:scale(0)}}
@keyframes aparece{0%,20%{opacity:0;transform:scale(.4)}28%,88%{opacity:1;transform:none}96%,100%{opacity:0}}
@keyframes tacha{0%,22%{transform:scaleX(0)}34%,88%{transform:scaleX(1);opacity:1}96%,100%{transform:scaleX(1);opacity:0}}
@keyframes apaga{0%,22%{opacity:1}34%,88%{opacity:.45}100%{opacity:1}}
""", body='<div style="height:100px"></div>' + buru(150, "b3") + '<div class="suelo" style="--s:150px"></div><div class="cristal lista"><div class="fila on">' + caja() + '<div class="t"><span>Enviar los 3 pedidos de hoy</span><i class="raya"></i></div></div><div class="fila">' + caja() + '<div class="t">Pedir DTF de Gatazka</div></div></div>')

add(slug="buru-se-esconde", t='Buru <span class="resalte">se esconde</span>', p="Al bajar por la lista se mete tras el cristal; al parar, se asoma.",
 snap="2.4s", key=".buru-esconde · @keyframes asoma (translateY)", where="Cabecera de Inicio y de Tareas: ligado al scroll (se esconde al bajar, vuelve al parar).",
 css="""
.zona{position:relative;width:100%;height:440px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end}
.zona .buru{position:absolute;left:50%;margin-left:-80px;top:20px;z-index:1;@A asoma 4s suave 0s;}
.panel{position:relative;z-index:2;width:100%;height:300px;overflow:hidden;padding:6px 0}
.scroll{@A desliza 4s suave 0s;}
.scroll .fila+.fila{border-top:1px solid var(--linea)}
@keyframes asoma{0%,10%{transform:none}24%,58%{transform:translateY(92%)}70%{transform:translateY(42%)}78%{transform:translateY(-4%)}86%,100%{transform:none}}
@keyframes desliza{0%,10%{transform:none}30%,70%{transform:translateY(-120px)}86%,100%{transform:none}}
""", body='<div class="zona">' + buru(160) + '<div class="cristal panel"><div class="scroll">' + "".join(
    f'<div class="fila">{caja()}<div class="t">{x}<small>{y}</small></div></div>' for x, y in [
    ("Revisar stock de sudaderas", "Hoy · 10:00"), ("Responder a la tienda de Bilbao", "Hoy"), ("Pagar la cuota de autónomos", "Mañana"),
    ("Diseño nuevo para invierno", "Esta semana"), ("Fotos de producto", "Viernes"), ("Pedir bolsas de envío", "Sin fecha"), ("Factura de noviembre", "Sin fecha")]) + '</div></div></div>')

add(slug="buru-saluda", t='Buru <span class="resalte">saluda</span>', p="Balanceo desde la base y bocadillo con muelle: la bienvenida al abrir la app.",
 snap="0.1s", key=".buru-saluda · @keyframes saludo (rotate desde 50% 82%)", where="Primer inicio de sesión del día y portada `/conoce`; también al terminar el asistente de configuración.",
 css="""
.par-saludo{position:relative;display:flex;flex-direction:column;align-items:center}
.b5{@A saludo 3s ease 0s;}
@keyframes saludo{0%{transform:none}8%{transform:rotate(-8deg)}16%{transform:rotate(7deg)}24%{transform:rotate(-6deg)}32%{transform:rotate(4deg)}40%,100%{transform:none}}
.bocadillo{position:absolute;top:6px;right:-34px;padding:10px 16px;border-radius:20px 20px 20px 6px;font:600 20px var(--display);transform-origin:0 100%;@A bocadillo 3s muelle 0s;}
@keyframes bocadillo{0%,3%{opacity:0;transform:scale(.4)}13%,70%{opacity:1;transform:none}80%,100%{opacity:0;transform:scale(.9)}}
.ondas{position:absolute;right:26px;top:150px;color:var(--cielo);@A ondas 3s ease 0s;}
@keyframes ondas{0%,4%{opacity:0;transform:scale(.7)}12%,32%{opacity:1;transform:none}44%,100%{opacity:0;transform:scale(1.15)}}
.sub{font-size:17px;color:var(--muted);text-align:center}
""", body='<div class="par-saludo">' + buru(240, "b5") + '<div class="cristal bocadillo">¡Hola!</div><svg class="ondas" width="40" height="60" viewBox="0 0 40 60" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M8 14a24 24 0 0 1 0 32"/><path d="M20 6a36 36 0 0 1 0 48"/></svg></div><p class="sub">Buenos días. Tienes <b>3 tareas</b> y <b>1 pedido</b> nuevo.</p>')

add(slug="buru-duerme", t='Buru <span class="resalte">duerme</span>', p="En horas de silencio cierra los ojos, respira despacio y suelta alguna z.",
 noche=True, snap="2s", key=".buru-duerme · @keyframes zeta + respira lenta (4,8 s)", where="Inicio y Ajustes › Avisos mientras están activas las horas de silencio (`profiles.quiet_*`).",
 css="""
.b6{filter:brightness(.88) saturate(.9);@A respira6 4.8s seno 0s;}
.b6 .par{transform:scaleY(1)}
@keyframes respira6{0%,100%{transform:none}50%{transform:translateY(2px) scale(1.025,.975)}}
.nido{position:relative}
.z{position:absolute;left:62%;top:6%;font:600 26px var(--display);color:#bcd5ff;@A zeta 4.8s lineal calc(var(--i)*1.6s);}
@keyframes zeta{0%{opacity:0;transform:translate(0,0) scale(.6)}15%{opacity:1}100%{opacity:0;transform:translate(46px,-110px) scale(1.25) rotate(12deg)}}
.chip.luna{font-weight:500;gap:8px;padding:10px 16px;font-size:15px}
""", body='<div class="nido">' + buru(240, "b6") + ''.join(f'<span class="z" style="--i:{i}">z</span>' for i in range(3)) + '</div><span class="chip luna">' + ic("luna", 18) + 'Silencio hasta las 08:00</span>')

add(slug="buru-mira-al-dedo", t='Buru <span class="resalte">mira</span> al dedo', p="Los ojos siguen el toque: tapa los ojos de la imagen y dibuja unos propios que se mueven.",
 snap="0s", key=".mirada · @keyframes mira (translate de los ojos) + .tapa", where="Login (mira el campo que escribes) y pantalla sin tareas; con `pointermove` en escritorio.",
 css="""
.ojeo{position:relative;width:100%;height:420px;display:grid;place-items:center}
.b7{@A inclina 5s suave 0s;}
.b7 .mirada{@A mira 5s suave 0s;}
.ojeo .dedo{left:50%;top:50%;@A dedo7 5s suave 0s;}
@keyframes mira{0%,15%,100%{transform:translate(-7px,-5px)}25%,40%{transform:translate(7px,-4px)}50%,65%{transform:translate(7px,5px)}75%,90%{transform:translate(-7px,5px)}}
@keyframes inclina{0%,15%,100%{transform:rotate(-3deg)}25%,40%{transform:rotate(3deg)}50%,65%{transform:rotate(2deg)}75%,90%{transform:rotate(-2deg)}}
@keyframes dedo7{0%,15%,100%{transform:translate(-120px,-150px)}25%,40%{transform:translate(120px,-140px)}50%,65%{transform:translate(125px,150px)}75%,90%{transform:translate(-115px,150px)}}
""", body='<div class="ojeo">' + buru(230, "b7", eyes=True) + '<span class="dedo"></span></div>')

add(slug="buru-se-sorprende", t='Buru <span class="resalte">se sorprende</span>', p="Llega un pedido: saltito, ojos grandes y la campana que tiembla.",
 snap="0.3s", key=".buru-sorpresa · @keyframes brinco + ojos (scale 1,3)", where="Widget «Pedidos» de Inicio cuando entra un pedido nuevo mientras la app está abierta.",
 css="""
.grupo{position:relative}
.b8{@A brinco 3.2s suave 0s;}
.b8 .ojo{@A ojos8 3.2s muelle 0s;}
@keyframes brinco{0%,8%{transform:none}12%{transform:scale(1.08,.9)}20%{transform:translateY(-30px) scale(.96,1.05)}30%{transform:scale(1.05,.95)}36%,100%{transform:none}}
@keyframes ojos8{0%,10%{transform:none}16%,50%{transform:scale(1.35)}60%,100%{transform:none}}
.camp{position:absolute;right:-6px;top:8px;width:58px;height:58px;border-radius:50%;display:grid;place-items:center;color:var(--biburu);transform-origin:50% 10%}
.camp svg{@A tiembla 3.2s ease 0s;transform-origin:50% 8%}
@keyframes tiembla{0%,8%,36%,100%{transform:none}12%{transform:rotate(16deg)}17%{transform:rotate(-14deg)}22%{transform:rotate(10deg)}27%{transform:rotate(-6deg)}32%{transform:rotate(3deg)}}
.exc{position:absolute;left:4px;top:30px;font:700 40px var(--display);color:var(--biburu);@A exc 3.2s muelle 0s;}
@keyframes exc{0%,12%{opacity:0;transform:scale(.3) rotate(-20deg)}20%,52%{opacity:1;transform:rotate(-12deg)}62%,100%{opacity:0;transform:scale(.8) rotate(-12deg)}}
.nuevo{display:flex;align-items:center;gap:12px;padding:14px 18px;@A llega 3.2s suave 0s;}
.nuevo b{font-family:var(--display);font-size:18px}
@keyframes llega{0%,14%{opacity:0;transform:translateY(16px)}26%,88%{opacity:1;transform:none}96%,100%{opacity:0}}
""", body='<div class="grupo">' + buru(220, "b8", eyes=True) + '<span class="cristal camp">' + ic("campana", 28) + '</span><span class="exc">!</span></div><div class="cristal nuevo">' + ic("caja", 24) + '<div>Pedido nuevo<br><b class="num">32,00 €</b></div></div>')

add(slug="buru-sin-conexion", t='Buru <span class="resalte">sin conexión</span>', p="Se apaga el color y se mece; al volver la red recupera el azul y da un brinco.",
 snap="1s", key=".buru-offline · filter: grayscale + @keyframes vuelve", where="Pantalla offline del service worker y aviso de capturas en cola (barra inferior).",
 css="""
.b9{@A apagado 5s suave 0s;}
.b9 .par{@A medio 5s suave 0s;}
@keyframes apagado{0%,48%{filter:grayscale(.85) brightness(1.04);transform:rotate(-3deg)}24%{filter:grayscale(.85) brightness(1.04);transform:rotate(3deg)}54%{filter:none;transform:scale(1.08,.9)}62%{filter:none;transform:translateY(-26px) scale(.96,1.05)}70%{filter:none;transform:scale(1.04,.96)}76%,94%{filter:none;transform:none}100%{filter:grayscale(.85) brightness(1.04);transform:rotate(-3deg)}}
@keyframes medio{0%,48%,100%{transform:scaleY(.45)}54%,94%{transform:scaleY(0)}}
.estado{position:relative;height:44px;width:280px}
.estado .chip{position:absolute;left:50%;top:0;translate:-50% 0;padding:10px 16px;font-size:15px}
.e-off{@A eoff 5s suave 0s;}.e-on{@A eon 5s suave 0s;}
@keyframes eoff{0%,48%,100%{opacity:1;transform:none}54%,94%{opacity:0;transform:translateY(-8px)}}
@keyframes eon{0%,48%,100%{opacity:0;transform:translateY(8px)}54%,94%{opacity:1;transform:none}}
.e-off svg{@A late 1.2s ease 0s;}
@keyframes late{0%,100%{opacity:1}50%{opacity:.35}}
""", body=buru(230, "b9") + '<div class="estado"><span class="chip e-off">' + ic("wifioff", 18) + '2 capturas esperando red</span><span class="chip verde e-on">' + ic("check", 18) + 'Enviadas a la bandeja</span></div>')

add(slug="buru-piensa", t='Buru <span class="resalte">piensa</span>', p="Mientras la IA trabaja: ladea la cabeza, tres gotas rebotan y la frase cambia.",
 noche=True, snap="0.5s", key=".buru-piensa · @keyframes ladea + gotas + frase", where="Resumen del día con IA en Inicio, «Reordenar vídeos con IA» y análisis de vídeos en Favoritos.",
 css="""
.b10{@A ladea 2.4s seno 0s;}
@keyframes ladea{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}
.gotas{display:flex;gap:10px;margin-bottom:-6px}
.gotas i{width:14px;height:14px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#8fb0ff 55%,#3d86ff);box-shadow:0 0 12px rgb(92 200 255/.7);@A rebota 1.2s ease calc(var(--i)*.15s);}
@keyframes rebota{0%,60%,100%{transform:none;opacity:.6}30%{transform:translateY(-12px);opacity:1}}
.frases{position:relative;height:26px;width:300px;text-align:center;font-size:18px}
.frases span{position:absolute;inset:0;@A frase 7.2s suave calc(var(--i)*2.4s);}
@keyframes frase{0%{opacity:0;transform:translateY(8px)}5%,28%{opacity:1;transform:none}33%,100%{opacity:0;transform:translateY(-8px)}}
""", body='<div class="gotas">' + "".join(f'<i style="--i:{i}"></i>' for i in range(3)) + '</div>' + buru(220, "b10") + '<div class="frases">' + "".join(f'<span style="--i:{i}">{x}</span>' for i, x in enumerate(["Leyendo tus pedidos…", "Sumando los gastos…", "Escribiendo el resumen…"])) + '</div>')

add(slug="buru-gira", t='Buru <span class="resalte">gira</span> de alegría', p="Objetivo conseguido: se agacha, da una vuelta en el aire y suelta chispas.",
 snap="1.3s", key=".buru-gira · @keyframes pirueta + .chispa", where="Objetivos: al cruzar el 100 % (detalle del objetivo y widget de objetivo en Inicio).",
 css="""
.giro{position:relative;margin-top:40px}
.b11{@A pirueta 3s suave 0s;}
@keyframes pirueta{0%,8%{transform:none}14%{transform:scale(1.1,.88)}24%{transform:translateY(-70px) scale(.95,1.05)}42%{transform:translateY(-96px) rotate(360deg)}55%{transform:translateY(0) rotate(360deg) scale(1.1,.9)}64%,100%{transform:rotate(360deg)}}
.chisp{position:absolute;left:50%;top:50%;color:var(--biburu);@A chisp 3s muelle 0s;}
@keyframes chisp{0%,46%{opacity:0;transform:translate(var(--x),var(--y)) scale(0)}58%{opacity:1;transform:translate(var(--x),var(--y)) scale(1.15) rotate(30deg)}80%,100%{opacity:0;transform:translate(var(--x),calc(var(--y) - 16px)) scale(.6) rotate(60deg)}}
.meta{padding:16px 20px;text-align:center}
.meta b{display:block;font:600 22px var(--display)}
.meta span{color:var(--muted)}
""", body='<div class="giro">' + buru(200, "b11") + "".join(f'<span class="chisp" style="--x:{x}px;--y:{y}px">{ic("chispa", s)}</span>' for x, y, s in [(-150, -60, 28), (110, -90, 22), (120, 30, 30), (-140, 60, 22), (-40, -150, 20), (60, -150, 26)]) + '</div><div class="cristal meta"><b>Objetivo conseguido</b><span>100 pedidos en diciembre</span></div>')

add(slug="buru-guardando", t='Buru en el botón <span class="resalte">Guardar</span>', p="El texto sube, un Buru diminuto salta mientras guarda y deja paso al «Guardado».",
 snap="0.8s", key=".boton-estado · @keyframes capa-texto / capa-buru / capa-hecho", where="Botón principal de formularios largos (pedido, gasto) mientras espera la Server Action.",
 css="""
.form{width:100%;padding:20px;display:flex;flex-direction:column;gap:14px}
.campo{border-radius:12px;padding:12px 14px;background:rgb(255 255 255/.5);border:1px solid rgb(255 255 255/.8);font-size:16px}
.campo small{display:block;font-size:13px;color:var(--muted)}
.boton{position:relative;overflow:hidden;width:100%;display:block}
.boton>span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:8px}
.c-texto{@A ctexto 3.2s suave 0s;}.c-buru{@A cburu 3.2s suave 0s;}.c-hecho{@A checho 3.2s muelle 0s;}
.boton{@A pulsa 3.2s suave 0s;}
@keyframes pulsa{0%,12%,22%,100%{transform:none}15%{transform:scale(.96)}}
@keyframes ctexto{0%,14%{opacity:1;transform:none}22%,90%{opacity:0;transform:translateY(-18px)}100%{opacity:1;transform:none}}
@keyframes cburu{0%,16%{opacity:0;transform:translateY(18px)}24%,62%{opacity:1;transform:none}70%,100%{opacity:0;transform:translateY(-18px)}}
@keyframes checho{0%,66%{opacity:0;transform:scale(.6)}74%,88%{opacity:1;transform:none}96%,100%{opacity:0}}
.c-buru .buru{@A hop 0.6s ease 0s;}
@keyframes hop{0%,100%{transform:scale(1.08,.92)}50%{transform:translateY(-7px) scale(.96,1.04)}}
""", body='<div class="cristal form"><div class="campo"><small>Cliente</small>Tienda de Bilbao</div><div class="campo"><small>Importe</small><span class="num">148,00 €</span></div><button class="tecla boton"><span class="c-texto">Guardar pedido</span><span class="c-buru">' + buru(40, lids=False) + 'Guardando…</span><span class="c-hecho">' + ic("check", 20) + 'Guardado</span></button></div>')

# ---------------------------------------------------------------- TAREAS
add(slug="tachar-tarea", t='Tachar una <span class="resalte">tarea</span>', p="La casilla se llena con muelle, la raya cruza el texto y la fila se va; la de abajo sube.",
 snap="0.7s", key=".caja i (scale) + .raya (scaleX) + @keyframes sale / sube", where="Lista de `/tareas`, widget «Tareas de hoy» y tareas rápidas de `/proyectos/[id]`.",
 css="""
.lista{width:100%;padding:6px 0;overflow:hidden}
.lista .fila{border-top:1px solid var(--linea)}.lista .fila:first-child{border-top:0}
.r2 .caja i{@A ll13 3.4s muelle 0s;}
.r2 .caja .ck{@A ck13 3.4s suave 0s;}
.r2 .raya{@A ra13 3.4s suave 0s;}
.r2 .t span{@A ap13 3.4s suave 0s;}
.r2{@A sale13 3.4s suave 0s;}
.r3,.r4{@A sube13 3.4s suave 0s;}
@keyframes ll13{0%,14%{transform:scale(0)}22%,86%{transform:scale(1)}88%,100%{transform:scale(0)}}
@keyframes ck13{0%,17%{opacity:0;transform:scale(.3) rotate(-20deg)}26%,86%{opacity:1;transform:none}88%,100%{opacity:0}}
@keyframes ra13{0%,21%{transform:scaleX(0)}33%,86%{transform:scaleX(1)}88%,100%{transform:scaleX(0)}}
@keyframes ap13{0%,22%{opacity:1}32%,86%{opacity:.45}88%,100%{opacity:1}}
@keyframes sale13{0%,48%{opacity:1;transform:none}60%,86%{opacity:0;transform:translateX(40px)}88%{opacity:0;transform:none}100%{opacity:1}}
@keyframes sube13{0%,56%{transform:none}68%,86%{transform:translateY(-58px)}88%,100%{transform:none}}
""", body='<div class="cristal lista">' + "".join(f'<div class="fila {c}">{caja()}<div class="t"><span>{x}</span><i class="raya"></i><small>{y}</small></div></div>' for c, x, y in [
    ("r1", "Llamar a la imprenta", "Hoy · 09:30"), ("r2", "Enviar los pedidos de Bizum", "Hoy"), ("r3", "Subir el reel de invierno", "Hoy · 18:00"), ("r4", "Revisar gastos de la semana", "Hoy")]) + '</div>')

add(slug="deslizar-completar", t='Deslizar para <span class="resalte">completar</span>', p="La fila sigue al dedo y descubre el verde; el check crece al pasar el umbral.",
 snap="0.8s", key=".swipe-fila · @keyframes arrastra + .fondo-hecho svg (scale)", where="`SwipeRow` de Tareas: sustituye el corte seco actual por seguimiento del dedo y umbral con rebote.",
 css="""
.pila{width:100%;display:flex;flex-direction:column;gap:12px}
.carril{position:relative;border-radius:20px;overflow:hidden}
.fondo{position:absolute;inset:0;border-radius:20px;background:linear-gradient(90deg,#0b8a63,#18b383);color:#fff;display:flex;align-items:center;gap:10px;padding:0 22px;font-weight:600}
.fondo svg{@A ckgrande 3.2s muelle 0s;}
.carril .cristal{position:relative;@A arrastra 3.2s suave 0s;}
.carril .dedo{left:70px;top:50%;@A dedo14 3.2s suave 0s;}
@keyframes arrastra{0%,10%{transform:none;opacity:1}40%{transform:translateX(62%)}52%,84%{transform:translateX(105%);opacity:1}85%{opacity:0;transform:none}100%{opacity:1;transform:none}}
@keyframes ckgrande{0%,12%{transform:scale(.6);opacity:.5}36%{transform:scale(1.25);opacity:1}44%,100%{transform:scale(1)}}
@keyframes dedo14{0%,8%{opacity:0;transform:none}12%{opacity:1;transform:none}40%{opacity:1;transform:translateX(220px)}48%,100%{opacity:0;transform:translateX(250px)}}
.pista{font-size:14px;color:var(--muted);text-align:center}
""", body='<div class="pila"><div class="cristal fila">' + caja() + '<div class="t">Preparar etiquetas de envío<small>Hoy</small></div></div><div class="carril"><div class="fondo">' + ic("check", 30, sw=2.2) + 'Hecha</div><div class="cristal fila">' + caja() + '<div class="t">Pedir camisetas blancas L<small>Hoy · prioridad alta</small></div></div><span class="dedo"></span></div><div class="cristal fila">' + caja() + '<div class="t">Contestar a Lur Diseño<small>Mañana</small></div></div></div><p class="pista">Desliza a la derecha para completar · a la izquierda para posponer</p>')

add(slug="subtareas", t='Subtareas que se <span class="resalte">suman</span>', p="Cada casilla que marcas enciende su tramo de la barra: el avance se ve sin leer números.",
 snap="1.6s", key=".tramo (scaleX) sincronizado con .caja i · retraso por --i", where="Detalle de tarea `/tareas/[id]` (tabla `subtasks`) y fila de la lista con progreso.",
 css="""
.ficha{width:100%;padding:18px 18px 8px}
.ficha h2{font-size:21px}
.tramos{display:flex;gap:6px;margin:12px 0 6px}
.tramos span{flex:1;height:8px;border-radius:99px;background:rgb(25 81 252/.12);overflow:hidden}
.tramos i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#5c9bff,#1951fc);transform-origin:0 50%;@A tramo 5s suave calc(var(--i)*.55s);}
.ficha .fila{padding:11px 0;min-height:50px;border-top:1px solid var(--linea)}
.sub .caja i{@A ll15 5s muelle calc(var(--i)*.55s);}
.sub .caja .ck{@A ck15 5s suave calc(var(--i)*.55s);}
.sub .t{@A ap15 5s suave calc(var(--i)*.55s);}
@keyframes ll15{0%,6%{transform:scale(0)}12%,80%{transform:scale(1)}86%,100%{transform:scale(0)}}
@keyframes ck15{0%,8%{opacity:0}14%,80%{opacity:1}86%,100%{opacity:0}}
@keyframes ap15{0%,8%{opacity:1}14%,80%{opacity:.5}86%,100%{opacity:1}}
@keyframes tramo{0%,8%{transform:scaleX(0)}18%,80%{transform:scaleX(1)}86%,100%{transform:scaleX(0)}}
""", body='<div class="cristal ficha"><span class="lbl">Tarea · hoy</span><h2>Preparar la feria del sábado</h2><div class="tramos">' + "".join(f'<span><i style="--i:{i}"></i></span>' for i in range(4)) + '<span></span></div>' + "".join(
    f'<div class="fila sub" style="--i:{i}">{caja()}<div class="t">{x}</div></div>' for i, x in enumerate(["Imprimir carteles de precios", "Cargar 40 camisetas", "Datáfono con batería", "Cambio en monedas"])) + '<div class="fila">' + caja() + '<div class="t">Montar el expositor</div></div></div>')

add(slug="posponer", t='Posponer a <span class="resalte">mañana</span>', p="Desliza a la izquierda, aparece el reloj y la tarjeta baja sola a la sección de mañana.",
 snap="0.5s", key=".pospone · @keyframes a-manana (translate en dos fases)", where="`SwipeRow` de Tareas (gesto izquierdo) y acción «Posponer» del detalle.",
 css="""
.cols{width:100%;display:flex;flex-direction:column;gap:10px;position:relative}
.cols h3{font-size:15px;color:var(--muted);font-family:var(--body);font-weight:600;margin:6px 4px 0}
.hueco{height:58px;border-radius:20px;border:1.5px dashed rgb(25 81 252/.25)}
.carril{position:relative;border-radius:20px;z-index:3;overflow:hidden;@A baja 3.6s suave 0s;}
.fondo{position:absolute;inset:0;border-radius:20px;background:linear-gradient(270deg,#3d86ff,#5cc8ff);color:#fff;display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:0 20px;font-weight:600;@A fondo16 3.6s suave 0s;}
.carril .cristal{position:relative;@A izq16 3.6s suave 0s;}
.fecha{position:relative;display:inline-block;width:90px;height:18px}
.fecha i{position:absolute;inset:0;font-style:normal}
.f1{@A f1 3.6s suave 0s;}.f2{@A f2 3.6s suave 0s;}
@keyframes izq16{0%,8%{transform:none}26%{transform:translateX(-38%)}34%,86%{transform:none}100%{transform:none}}
@keyframes fondo16{0%,30%{opacity:1}36%,100%{opacity:0}}
@keyframes baja{0%,32%{transform:none;opacity:1}52%{transform:translateY(252px) scale(.98)}58%,86%{transform:translateY(240px)}90%{transform:translateY(240px);opacity:0}91%{transform:none;opacity:0}100%{opacity:1}}
@keyframes f1{0%,40%,100%{opacity:1}46%,90%{opacity:0}}
@keyframes f2{0%,40%,100%{opacity:0}46%,90%{opacity:1}}
""", body='<div class="cols"><h3>Hoy</h3><div class="cristal fila">' + caja() + '<div class="t">Llamar a la gestoría<small>Hoy · 12:00</small></div></div><div class="carril"><div class="fondo">' + ic("reloj", 22) + 'Mañana</div><div class="cristal fila">' + caja() + '<div class="t">Fotos de las sudaderas<small class="fecha"><i class="f1">Hoy</i><i class="f2">Mañana · 15/12</i></small></div></div></div><div class="cristal fila">' + caja() + '<div class="t">Cerrar caja de la semana<small>Hoy</small></div></div><h3>Mañana</h3><div class="cristal fila">' + caja() + '<div class="t">Ir a correos<small>Mañana · 15/12</small></div></div><div class="hueco"></div></div>')

add(slug="tarea-recurrente", t='La siguiente <span class="resalte">repetición</span>', p="Al completar una tarea que se repite, la próxima cae desde arriba con su fecha nueva.",
 snap="1.6s", key=".repite svg (rotate 360) + @keyframes cae / baja-hecha", where="Lista de Tareas al completar una tarea con `repeat` (la crea `completeTask` con `spawned_from_id`).",
 css="""
.caja2{width:100%;display:flex;flex-direction:column;gap:10px}
.nueva{@A cae 3.6s suave 0s;}
.vieja{@A bajah 3.6s suave 0s;}
.vieja .caja i{@A ll17 3.6s muelle 0s;}.vieja .caja .ck{@A ck17 3.6s suave 0s;}.vieja .raya{@A ra17 3.6s suave 0s;}
.rep{display:inline-flex;align-items:center;gap:6px;color:var(--biburu);font-size:13.5px;font-weight:600}
.nueva .rep svg{@A gira17 3.6s suave 0s;}
@keyframes ll17{0%,8%{transform:scale(0)}16%,90%{transform:scale(1)}96%,100%{transform:scale(0)}}
@keyframes ck17{0%,10%{opacity:0}18%,90%{opacity:1}96%,100%{opacity:0}}
@keyframes ra17{0%,14%{transform:scaleX(0)}26%,90%{transform:scaleX(1)}96%,100%{transform:scaleX(0)}}
@keyframes bajah{0%,30%{transform:translateY(-68px);opacity:1}44%,90%{transform:none;opacity:.5}96%,100%{transform:translateY(-68px);opacity:1}}
@keyframes cae{0%,34%{transform:translateY(-40px);opacity:0}50%{transform:translateY(4px);opacity:1}56%,90%{transform:none;opacity:1}96%,100%{opacity:0}}
@keyframes gira17{0%,38%{transform:none}62%,100%{transform:rotate(360deg)}}
.hechas{font-size:14px;color:var(--muted);margin:4px 4px 0}
""", body='<div class="caja2"><div class="cristal fila nueva">' + caja() + '<div class="t">Revisar stock<small><span class="rep">' + ic("repite", 15) + 'Cada lunes</span> · 21/12/2026</small></div></div><div class="cristal fila vieja">' + caja() + '<div class="t"><span>Revisar stock</span><i class="raya"></i><small>Cada lunes · 14/12/2026</small></div></div><p class="hechas">La serie sigue: deshacer borra la nueva si aún está pendiente.</p></div>')

# ---------------------------------------------------------------- CIFRAS Y OBJETIVOS
random.seed(7)
shards = []
for i in range(22):
    import math
    a = -math.pi / 2 + (random.random() - .5) * math.pi * 1.5
    r = 110 + random.random() * 90
    shards.append((round(math.cos(a) * r), round(math.sin(a) * r * .9), random.randint(-260, 260), random.choice([9, 11, 13, 16, 18]), i % 3))
add(slug="confeti-cristal", t='Confeti de <span class="resalte">cristal</span>', p="Al llegar al objetivo saltan esquirlas translúcidas que giran y caen con gravedad.",
 snap="0.5s", key=".esquirla · @keyframes estalla (translate + rotate, var --x --y --r)", where="Objetivos al llegar al 100 %, hucha «conseguida» en Ahorro y cierre de la Revisión semanal.",
 css="""
.foco{position:relative;width:100%}
.obj{padding:20px;text-align:center;@A late18 2.8s muelle 0s;}
@keyframes late18{0%,4%{transform:none}10%{transform:scale(1.05)}18%,100%{transform:none}}
.obj b{display:block;font:600 40px var(--display);color:var(--biburu)}
.obj p{margin:4px 0 14px;color:var(--muted)}
.barra{height:12px;border-radius:99px;background:linear-gradient(90deg,#5c9bff,#1951fc);box-shadow:0 0 18px rgb(61 134 255/.6)}
.esq{position:absolute;left:50%;top:40%;width:var(--w);height:var(--w);margin:calc(var(--w)/-2);border-radius:3px;z-index:5;@A estalla 2.8s suave 0s;}
.esq.k0{background:linear-gradient(135deg,rgb(255 255 255/.95),rgb(255 255 255/.35));border:1px solid #fff;box-shadow:0 4px 10px -4px rgb(25 81 252/.5)}
.esq.k1{background:linear-gradient(135deg,#8fd4ff,#3d86ff);opacity:.9}
.esq.k2{background:linear-gradient(135deg,#bcd5ff,#1951fc);border-radius:50% 0}
@keyframes estalla{0%{opacity:0;transform:translate(0,0) rotate(0) scale(.2)}4%{opacity:1}32%{opacity:1;transform:translate(var(--x),var(--y)) rotate(var(--r)) scale(1)}100%{opacity:0;transform:translate(calc(var(--x)*1.25),calc(var(--y) + 300px)) rotate(calc(var(--r)*2.2)) scale(.8)}}
""", body='<div class="foco"><div class="cristal obj"><span class="lbl">Objetivo de diciembre</span><b class="num">100 / 100</b><p>pedidos enviados</p><div class="barra"></div></div>' + "".join(
    f'<i class="esq k{k}" style="--x:{x}px;--y:{y}px;--r:{r}deg;--w:{w}px"></i>' for x, y, r, w, k in shards) + '</div>')

digits = "4286"; dec = "40"
def rollo(d, i):
    return f'<span class="col" style="--n:{d};--i:{i}"><span class="rollo">' + "".join(f"<i>{k % 10}</i>" for k in range(20)) + "</span></span>"
add(slug="cifra-cuenta", t='La cifra <span class="resalte">sube contando</span>', p="Cada dígito rueda como un cuentakilómetros: solo transform, sin repintar el texto.",
 snap="2s", key=".col .rollo · @keyframes rueda (translateY calc(var(--n)·-1em))", where="Resumen financiero de Inicio, Estadísticas y `resumen_negocio` al cambiar de periodo.",
 css="""
.kpi{width:100%;padding:24px 20px;text-align:center}
.grande{display:flex;justify-content:center;align-items:baseline;font:600 62px/1 var(--display);letter-spacing:-.03em;margin:10px 0 12px}
.col{display:inline-block;height:1em;overflow:hidden}
.rollo{display:flex;flex-direction:column;@A rueda 4s suave calc(var(--i)*90ms);}
.rollo i{font-style:normal;height:1em;display:block}
.sep{display:inline-block}
.eur{font-size:.6em;margin-left:.12em}
@keyframes rueda{0%,6%{transform:translateY(0)}52%,88%{opacity:1;transform:translateY(calc((10 + var(--n))*-1em))}94%{opacity:0;transform:translateY(calc((10 + var(--n))*-1em))}95%{opacity:0;transform:translateY(0)}100%{opacity:1}}
.dif{@A dif19 4s muelle 0s;}
@keyframes dif19{0%,48%{opacity:0;transform:translateY(10px) scale(.9)}58%,88%{opacity:1;transform:none}96%,100%{opacity:0}}
""", body='<div class="cristal kpi"><span class="lbl">Ingresos de diciembre</span><div class="grande">' + rollo(4, 0) + '<span class="sep">.</span>' + rollo(2, 1) + rollo(8, 2) + rollo(6, 3) + '<span class="sep">,</span>' + rollo(4, 4) + rollo(0, 5) + '<span class="eur">€</span></div><span class="chip verde dif">' + ic("sube", 16) + '+12 % frente a noviembre</span></div>')

add(slug="objetivos-llenan", t='Objetivos que se <span class="resalte">llenan</span>', p="Las barras crecen una tras otra con un leve rebote y un brillo que las recorre al final.",
 snap="1s", key=".relleno (scaleX var(--p)) + ::after brillo (translateX)", where="Widget «Objetivos» de Inicio y lista de `/objetivos` (progreso calculado al leer).",
 css="""
.obs{width:100%;padding:18px 20px;display:flex;flex-direction:column;gap:18px}
.ob .top{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:8px}
.ob b{font-weight:600}.ob .num{color:var(--muted);font-size:14px}
.pista2{height:12px;border-radius:99px;background:rgb(25 81 252/.12);overflow:hidden}
.relleno{height:100%;border-radius:99px;background:linear-gradient(90deg,#5c9bff,#1951fc);transform-origin:0 50%;transform:scaleX(var(--p));position:relative;overflow:hidden;@A llena 3.6s suave calc(var(--i)*.15s);}
.relleno::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgb(255 255 255/.75),transparent);transform:translateX(-100%);@A brillo 3.6s suave calc(var(--i)*.15s);}
@keyframes llena{0%,5%{transform:scaleX(0)}34%{transform:scaleX(calc(var(--p)*1.04))}42%,88%{transform:scaleX(var(--p));opacity:1}96%{opacity:0;transform:scaleX(var(--p))}100%{opacity:0;transform:scaleX(0)}}
@keyframes brillo{0%,40%{transform:translateX(-100%)}60%,100%{transform:translateX(100%)}}
""", body='<div class="cristal obs">' + "".join(
    f'<div class="ob"><div class="top"><b>{n}</b><span class="num">{v}</span></div><div class="pista2"><div class="relleno" style="--p:{p};--i:{i}"></div></div></div>' for i, (n, v, p) in enumerate([
        ("Facturar 6.000 € este mes", "4.286 / 6.000 €", .71), ("Vender 100 camisetas", "83 / 100", .83), ("Publicar 12 reels", "5 / 12", .42), ("Ahorro para la DTF", "1.250 / 1.500 €", .83)])) + '</div>')

add(slug="grafico-dibuja", t='El gráfico se <span class="resalte">dibuja</span>', p="Una cortina doble revela la línea, luego aparece el área y los puntos saltan en orden.",
 snap="1.1s", key=".barrido / .barrido>div (translateX opuestos) + .punto (scale)", where="Gráficos mensuales de Inicio (`finance-summary`, `sales-monthly`) y Estadísticas al entrar en pantalla.",
 css="""
.graf{width:100%;padding:18px 16px 14px}
.graf .cifra{font-size:30px;margin:2px 0 10px}
.lienzo{position:relative;height:170px}
.lienzo svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.area{@A area21 4.4s suave 0s;}
@keyframes area21{0%,30%{opacity:0;transform:translateY(10px)}50%,88%{opacity:1;transform:none}96%,100%{opacity:0}}
.barrido{position:absolute;inset:-6px;overflow:hidden;@A cortina 4.4s seno 0s;}
.barrido>div{position:absolute;inset:6px;@A cortina2 4.4s seno 0s;}
@keyframes cortina{0%{transform:translateX(-100%)}40%,88%{transform:none;opacity:1}96%{opacity:0}100%{opacity:0;transform:translateX(-100%)}}
@keyframes cortina2{0%{transform:translateX(100%)}40%,100%{transform:none}}
.punto{position:absolute;width:12px;height:12px;margin:-6px;border-radius:50%;background:#fff;border:3px solid var(--biburu);@A punto 4.4s muelle calc(var(--i)*70ms);}
@keyframes punto{0%,38%{transform:scale(0)}46%,88%{transform:scale(1)}96%,100%{transform:scale(0)}}
.burbuja{position:absolute;right:0;top:-8px;padding:6px 10px;border-radius:12px;font:600 14px var(--mono);transform-origin:80% 100%;@A burb 4.4s muelle 0s;}
@keyframes burb{0%,50%{opacity:0;transform:scale(.6) translateY(6px)}58%,88%{opacity:1;transform:none}96%,100%{opacity:0}}
.ejes{display:flex;justify-content:space-between;font-size:13px;color:var(--muted);margin-top:8px}
""", body=(lambda pts: '<div class="cristal graf"><span class="lbl">Beneficio · últimos 6 meses</span><div class="cifra num">1.932,10 €</div><div class="lienzo"><svg viewBox="0 0 320 170" preserveAspectRatio="none"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1951fc" stop-opacity=".35"/><stop offset="1" stop-color="#1951fc" stop-opacity="0"/></linearGradient></defs><path class="area" d="M' + " L".join(f"{x},{y}" for x, y in pts) + ' L320,170 L0,170Z" fill="url(#g)"/></svg><div class="barrido"><div><svg viewBox="0 0 320 170" preserveAspectRatio="none"><path d="M' + " L".join(f"{x},{y}" for x, y in pts) + '" fill="none" stroke="#1951fc" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg></div></div>' + "".join(f'<i class="punto" style="left:{x/3.2}%;top:{y/1.7}%;--i:{i}"></i>' for i, (x, y) in enumerate(pts)) + '<span class="cristal burbuja num">+18 %</span></div><div class="ejes"><span>jul</span><span>ago</span><span>sep</span><span>oct</span><span>nov</span><span>dic</span></div></div>')([(0, 120), (64, 96), (128, 110), (192, 70), (256, 82), (320, 34)]))

add(slug="barras-crecen", t='Barras que <span class="resalte">crecen</span>', p="Los meses suben desde la base uno tras otro; el actual, en azul, termina con su cifra.",
 noche=True, snap="0.25s", key=".barra (scaleY desde abajo, retraso --i · 80 ms)", where="Estadísticas › mes a mes, widget «Ventas por mes» y Revisión mensual.",
 css="""
.panel{width:100%;padding:20px 18px 14px}
.panel h2{font-size:20px}
.cols{display:flex;align-items:flex-end;gap:12px;height:220px;margin-top:18px;position:relative}
.cols div{flex:1;display:flex;flex-direction:column;align-items:center;gap:8px;height:100%;justify-content:flex-end}
.b{width:100%;height:var(--h);border-radius:10px 10px 4px 4px;background:linear-gradient(180deg,rgb(255 255 255/.4),rgb(255 255 255/.14));border:1px solid rgb(255 255 255/.25);transform-origin:50% 100%;@A crece 3.6s muelle calc(var(--i)*80ms);}
.b.act{background:linear-gradient(180deg,#5c9bff,#1951fc);border-color:rgb(255 255 255/.4);box-shadow:0 0 24px rgb(61 134 255/.55)}
.cols span{font-size:13px;color:var(--muted)}
@keyframes crece{0%{transform:scaleY(0)}22%,88%{transform:scaleY(1);opacity:1}96%{opacity:0;transform:scaleY(1)}100%{opacity:0;transform:scaleY(0)}}
.valor{position:absolute;right:0;top:-6px;font:600 15px var(--mono);@A val22 3.6s muelle 0s;}
@keyframes val22{0%,30%{opacity:0;transform:translateY(10px)}40%,88%{opacity:1;transform:none}96%,100%{opacity:0}}
""", body='<div class="cristal panel"><span class="lbl">Ventas por mes</span><h2>Diciembre va por delante</h2><div class="cols"><span class="valor">6.240 €</span>' + "".join(
    f'<div><i class="b{" act" if i == 5 else ""}" style="--h:{h}%;--i:{i}"></i><span>{m}</span></div>' for i, (m, h) in enumerate([("jul", 42), ("ago", 30), ("sep", 55), ("oct", 61), ("nov", 70), ("dic", 86)])) + '</div></div>')

add(slug="comparar-periodo", t='Comparar con el <span class="resalte">anterior</span>', p="Al activar «Comparar», las barras fantasma de la semana pasada se levantan detrás.",
 snap="1.2s", key=".fantasma (translateY + opacity) + .delta (scale muelle)", where="Inicio con `?comparar=1` y Estadísticas: interruptor de periodo anterior.",
 css="""
.cmp{width:100%;padding:18px 16px}
.cab2{display:flex;justify-content:space-between;align-items:center;gap:8px}
.tog{position:relative;overflow:hidden}
.tog .rell{position:absolute;inset:0;border-radius:999px;background:linear-gradient(180deg,#5c9bff,#1951fc);@A tog23 4s muelle 0s;}
.tog span{position:relative}
.tog .w{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;@A togt 4s suave 0s;}
@keyframes tog23{0%,8%{transform:scale(0);opacity:0}16%,88%{transform:none;opacity:1}96%,100%{opacity:0}}
@keyframes togt{0%,10%{opacity:0}16%,88%{opacity:1}96%,100%{opacity:0}}
.sem{display:flex;align-items:flex-end;gap:10px;height:170px;margin-top:18px}
.sem div{flex:1;height:100%;position:relative;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px}
.sem .a{position:absolute;left:-3px;right:-3px;bottom:22px;height:var(--a);border-radius:8px;border:1.5px dashed rgb(25 81 252/.45);background:rgb(255 255 255/.25);@A fantasma 4s suave calc(var(--i)*60ms);}
.sem .c{position:relative;width:100%;height:var(--c);border-radius:8px;background:linear-gradient(180deg,#5c9bff,#1951fc)}
.sem span{font-size:13px;color:var(--muted)}
@keyframes fantasma{0%,14%{opacity:0;transform:translateY(16px)}30%,88%{opacity:1;transform:none}96%,100%{opacity:0}}
.delta{margin-top:14px;@A delta 4s muelle 0s;}
@keyframes delta{0%,34%{opacity:0;transform:scale(.6)}44%,88%{opacity:1;transform:none}96%,100%{opacity:0}}
""", body='<div class="cristal cmp"><div class="cab2"><div><span class="lbl">Ventas · esta semana</span><div class="cifra num" style="font-size:28px">1.184,00 €</div></div><span class="chip tog"><span>Comparar</span><span class="rell"></span><span class="w">Comparar</span></span></div><div class="sem">' + "".join(
    f'<div><i class="a" style="--a:{a}%;--i:{i}"></i><i class="c" style="--c:{c}%"></i><span>{d}</span></div>' for i, (d, a, c) in enumerate([("L", 40, 52), ("M", 55, 48), ("X", 30, 44), ("J", 48, 70), ("V", 62, 78), ("S", 50, 66), ("D", 22, 30)])) + '</div><span class="chip verde delta">' + ic("sube", 16) + '+18 % frente a la semana pasada</span></div>')

add(slug="kpi-gira", t='La tarjeta que se <span class="resalte">gira</span>', p="Un toque voltea la cifra en 3D para ver el mes anterior; otro la devuelve.",
 snap="1.15s", key=".volteo (rotateY 180° con perspective, backface-visibility)", where="Tarjetas finas del Resumen financiero (Inicio y Resumen del negocio).",
 css="""
.escena{perspective:900px}
.vol{position:relative;width:100%;height:230px;transform-style:preserve-3d;@A voltea 4.4s suave 0s;}
.cara{position:absolute;inset:0;backface-visibility:hidden;padding:24px;display:flex;flex-direction:column;justify-content:space-between}
.cara.atras{transform:rotateY(180deg)}
.cara .cifra{font-size:46px}
.cara p{margin:0;color:var(--muted)}
@keyframes voltea{0%,24%{transform:none}38%{transform:rotateY(190deg)}44%,70%{transform:rotateY(180deg)}84%{transform:rotateY(-10deg)}90%,100%{transform:none}}
.escena .dedo{left:50%;top:50%;@A toca24 4.4s suave 0s;}
@keyframes toca24{0%,16%{opacity:0;transform:translateY(40px)}22%{opacity:1;transform:none}25%{transform:scale(.8)}30%,100%{opacity:0;transform:none}}
.pista{font-size:14px;color:var(--muted)}
""", body='<div class="vol"><div class="cristal cara"><span class="lbl">Beneficio · diciembre</span><div class="cifra num">1.932,10 €</div><p>Toca para ver noviembre</p></div><div class="cristal cara atras"><span class="lbl">Beneficio · noviembre</span><div class="cifra num">1.637,40 €</div><p>Diciembre va un 18 % por encima</p></div></div><span class="dedo"></span><p class="pista">rotateY + perspective: la profundidad la pone el navegador.</p>')

# ---------------------------------------------------------------- CRISTAL E INTERFAZ
add(slug="cristal-refleja", t='El cristal <span class="resalte">refleja</span> la luz', p="Al inclinar el móvil la tarjeta se ladea y el reflejo corre en sentido contrario.",
 snap="0.9s", key=".brillo-cristal::after (translateX) + rotateX/rotateY por deviceorientation", where="Tarjetas grandes de Inicio (Resumen financiero, Ahorro) y portada `/conoce`; desactivado con reduced-motion.",
 css="""
.escena{perspective:800px}
.tarj{position:relative;width:100%;height:300px;padding:24px;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;@A ladea25 5s seno 0s;}
.tarj::after{content:"";position:absolute;inset:-40% -60%;background:linear-gradient(105deg,transparent 40%,rgb(255 255 255/.85) 50%,transparent 60%);mix-blend-mode:soft-light;@A reflejo 5s seno 0s;}
.tarj .cifra{font-size:44px}
.tarj p{margin:6px 0 0;color:var(--muted)}
.tarj .buru{position:absolute;right:-10px;top:-6px}
@keyframes ladea25{0%,100%{transform:none}25%{transform:rotateX(9deg) rotateY(-13deg)}50%{transform:rotateX(-7deg) rotateY(11deg)}75%{transform:rotateX(6deg) rotateY(7deg)}}
@keyframes reflejo{0%,100%{transform:translateX(-10%)}25%{transform:translateX(30%)}50%{transform:translateX(-35%)}75%{transform:translateX(15%)}}
.movil{color:var(--biburu);@A movil 5s seno 0s;}
@keyframes movil{0%,100%{transform:none}25%{transform:rotate(-14deg)}50%{transform:rotate(12deg)}75%{transform:rotate(7deg)}}
""", body='<div class="cristal tarj">' + buru(150, "") + '<span class="lbl">Ahorro total</span><div class="cifra num">3.480,00 €</div><p>4 huchas · la más cerca, Lisboa al 73 %</p></div><svg class="movil" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/></svg>')

add(slug="boton-se-hunde", t='El botón <span class="resalte">se hunde</span>', p="Pulsar baja el botón 2 px y lo encoge un 4 %; al soltar rebota y deja una onda.",
 snap="0.06s", key=".tecla:active (scale .96 translateY 2px, 120 ms) + .onda", where="`.key-primary` y botones de `src/components/ui/button.tsx` (`active:` con transición de transform).",
 css="""
.demo{display:flex;flex-direction:column;gap:22px;width:100%;align-items:center}
.btn{position:relative;width:100%;overflow:hidden;font-size:17px;@A hunde 2.2s suave 0s;}
.btn .sombra{position:absolute;inset:0;border-radius:inherit;background:rgb(3 14 80/.25);opacity:0;@A sombra26 2.2s suave 0s;}
.btn .onda{position:absolute;left:58%;top:50%;width:120px;height:120px;margin:-60px;border-radius:50%;background:rgb(255 255 255/.45);opacity:0;@A onda 2.2s suave 0s;}
@keyframes hunde{0%,15%{transform:none}20%,28%{transform:translateY(2px) scale(.96)}36%{transform:scale(1.02)}44%,100%{transform:none}}
@keyframes sombra26{0%,15%{opacity:0}20%,28%{opacity:1}40%,100%{opacity:0}}
@keyframes onda{0%,20%{opacity:0;transform:scale(.2)}24%{opacity:1}60%,100%{opacity:0;transform:scale(3.4)}}
.demo .dedo{left:58%;top:28px;@A dedo26 2.2s suave 0s;}
@keyframes dedo26{0%{opacity:0;transform:translateY(50px)}14%{opacity:1;transform:none}20%,28%{transform:scale(.86)}38%{opacity:1;transform:none}52%,100%{opacity:0;transform:translateY(40px)}}
.sec{position:relative;width:auto;padding:0 28px;min-height:48px;border-radius:999px;font:600 16px var(--body);color:var(--biburu);@A hunde 2.2s suave .9s;}
.tabla{font:13px/1.6 var(--mono);color:var(--muted);text-align:center}
""", body='<div class="demo" style="position:relative"><button class="tecla btn"><span class="sombra"></span><span class="onda"></span><span style="position:relative">Guardar pedido</span></button><span class="dedo"></span><button class="cristal sec">Cancelar</button><p class="tabla">pulsar 120 ms · soltar 380 ms con muelle<br>solo transform y opacity</p></div>')

tabs = [("home", "Inicio"), ("tareas", "Tareas"), ("caja", "Pedidos"), ("cal", "Agenda"), ("mas", "Más")]
act = {0: "0%,20%{opacity:1}25%,95%{opacity:0}100%{opacity:1}", 2: "0%,20%{opacity:0}25%,45%{opacity:1}50%,100%{opacity:0}",
       4: "0%,45%{opacity:0}50%,70%{opacity:1}75%,100%{opacity:0}", 1: "0%,70%{opacity:0}75%,95%{opacity:1}100%{opacity:0}", 3: "0%,100%{opacity:0}"}
add(slug="capsula-pestanas", t='La cápsula que se <span class="resalte">desliza</span>', p="Al cambiar de pestaña la cápsula azul viaja con muelle y el icono se enciende al llegar.",
 snap="1.3s", key=".capsula (translateX en % de su ancho) + .on (opacity)", where="Barra inferior (`BottomNav`) y barra lateral de escritorio; mismo patrón para las pestañas de negocio (`business-tabs.tsx`).",
 css="""
.escena{justify-content:space-between}
.pagina{position:relative;width:100%;height:120px}
.pagina h2{position:absolute;left:0;right:0;top:20px;text-align:center;font-size:34px;@A tit 6s suave calc(var(--i)*1.5s);}
@keyframes tit{0%{opacity:0;transform:translateY(12px)}5%,22%{opacity:1;transform:none}25%,100%{opacity:0;transform:translateY(-12px)}}
.barra{position:relative;width:100%;padding:6px;border-radius:999px;display:flex}
.capsula{position:absolute;left:6px;top:6px;bottom:6px;width:calc((100% - 12px)/5);border-radius:999px;background:linear-gradient(180deg,#5c9bff,#1951fc 60%,#1440d0);box-shadow:inset 0 1.5px 0 rgb(255 255 255/.55),0 8px 18px -8px rgb(25 81 252/.9);@A viaja 6s lineal 0s;}
@keyframes viaja{0%,20%{transform:translateX(0);animation-timing-function:cubic-bezier(.34,1.3,.64,1)}25%,45%{transform:translateX(200%);animation-timing-function:cubic-bezier(.34,1.3,.64,1)}50%,70%{transform:translateX(400%);animation-timing-function:cubic-bezier(.34,1.3,.64,1)}75%,95%{transform:translateX(100%);animation-timing-function:cubic-bezier(.34,1.3,.64,1)}100%{transform:translateX(0)}}
.tab{position:relative;flex:1;height:58px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:11.5px;font-weight:600;color:var(--muted)}
.tab .on{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;color:#fff}
"""+ "".join(f".t{i} .on{{@A on{i} 6s suave 0s;}}@keyframes on{i}{{{act[i]}}}" for i in range(5)) , body='<div class="pagina">' + "".join(f'<h2 style="--i:{i}">{n}</h2>' for i, n in enumerate(["Inicio", "Pedidos", "Más", "Tareas"])) + '</div><nav class="cristal barra"><span class="capsula"></span>' + "".join(
    f'<span class="tab t{i}">{ic(n, 22)}{l}<span class="on">{ic(n, 22)}{l}</span></span>' for i, (n, l) in enumerate(tabs)) + '</nav>')

add(slug="esqueletos-cristal", t='Esqueletos de <span class="resalte">cristal</span>', p="Mientras carga, bloques de cristal con un brillo que pasa; luego el contenido aparece encima.",
 snap="0.2s", key=".hueso::after (translateX, 1,2 s) + .real (opacity + translateY)", where="`loading.tsx` de cada sección y `Suspense` de los widgets de Inicio (`WidgetBoundary`).",
 css="""
.lista{width:100%;display:flex;flex-direction:column;gap:12px}
.item{position:relative;height:78px}
.item>div{position:absolute;inset:0;display:flex;align-items:center;gap:14px;padding:0 16px}
.esq{@A esq28 3.6s suave 0s;}
.real{@A real28 3.6s suave calc(var(--i)*70ms);}
@keyframes esq28{0%,52%{opacity:1}60%,90%{opacity:0}100%{opacity:1}}
@keyframes real28{0%,54%{opacity:0;transform:translateY(8px)}64%,88%{opacity:1;transform:none}94%,100%{opacity:0}}
.hueso{position:relative;overflow:hidden;border-radius:10px;background:rgb(255 255 255/.42);border:1px solid rgb(255 255 255/.7)}
.hueso::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 20%,rgb(255 255 255/.9) 50%,transparent 80%);transform:translateX(-100%);@A pasa 1.2s ease 0s;}
@keyframes pasa{0%{transform:translateX(-100%)}100%{transform:translateX(100%)}}
.av{width:46px;height:46px;border-radius:14px;flex:none}
.ln{display:flex;flex-direction:column;gap:8px;flex:1}
.l1{height:14px;width:70%}.l2{height:12px;width:45%}
.icono{width:46px;height:46px;border-radius:14px;display:grid;place-items:center;background:rgb(25 81 252/.1);color:var(--biburu);flex:none}
.real b{display:block;font-weight:600}.real small{color:var(--muted);font-size:14px}
.real .num{margin-left:auto;font-weight:600}
""", body='<div class="lista">' + "".join(
    f'<div class="cristal item"><div class="esq"><span class="hueso av"></span><span class="ln"><span class="hueso l1"></span><span class="hueso l2"></span></span></div><div class="real" style="--i:{i}"><span class="icono">{ic(n, 22)}</span><span><b>{a}</b><small>{b}</small></span><span class="num">{c}</span></div></div>'
    for i, (n, a, b, c) in enumerate([("caja", "Pedido #1042", "Sin hacer · hoy", "48,00 €"), ("caja", "Pedido #1041", "Hecho · ayer", "32,00 €"), ("camion", "Pedido #1040", "Enviado · 12/12", "96,50 €"), ("caja", "Pedido #1039", "Enviado · 11/12", "24,00 €")])) + '</div>')

add(slug="hoja-sube", t='La hoja que <span class="resalte">sube</span>', p="El fondo se encoge y oscurece mientras la hoja de cristal sube con un muelle corto.",
 snap="1.2s", key=".hoja (translateY 100%→0, muelle) + .tras (scale .94) + .velo (opacity)", where="`Sheet` de `src/components/ui` (alta rápida de gasto, filtros, `variant=\"panel\"` en móvil).",
 css="""
body{padding-bottom:0}
.escena{justify-content:flex-start;padding-top:6px}
.tras{width:100%;display:flex;flex-direction:column;gap:10px;transform-origin:50% 0;@A tras29 4s suave 0s;}
@keyframes tras29{0%,12%,92%,100%{transform:none}30%,74%{transform:scale(.94)}}
.velo{position:fixed;inset:0;background:rgb(11 22 64/.32);opacity:0;@A velo 4s suave 0s;}
@keyframes velo{0%,12%,92%,100%{opacity:0}28%,74%{opacity:1}}
.hoja{position:fixed;left:0;right:0;bottom:0;padding:10px 20px 28px;border-radius:28px 28px 0 0;background:var(--glass-sheen),rgb(255 255 255/.7);backdrop-filter:blur(30px) saturate(2);border:1px solid rgb(255 255 255/.8);box-shadow:var(--glass-edge),0 -20px 40px -20px rgb(25 81 252/.5);display:flex;flex-direction:column;gap:14px;@A hoja29 4s lineal 0s;}
@keyframes hoja29{0%,12%{transform:translateY(105%);animation-timing-function:cubic-bezier(.2,.9,.3,1.12)}30%,74%{transform:none;animation-timing-function:cubic-bezier(.5,0,.9,.4)}88%,100%{transform:translateY(105%)}}
.asa{width:40px;height:5px;border-radius:9px;background:rgb(11 22 64/.2);margin:0 auto 4px}
.hoja h2{font-size:22px}
.campo{border-radius:12px;padding:10px 14px;background:rgb(255 255 255/.6);border:1px solid rgb(255 255 255/.9)}
.campo small{display:block;font-size:13px;color:var(--muted)}
.campo .num{font-size:24px;font-weight:600}
.chips{display:flex;gap:8px;flex-wrap:wrap}
.tecla{width:100%}
""", body='<div class="tras">' + "".join(f'<div class="cristal fila"><div class="t">{a}<small>{b}</small></div><span class="num">{c}</span></div>' for a, b, c in [("Envíos Correos", "12/12/2026 · Camisetas", "18,40 €"), ("Tinta DTF", "10/12/2026 · Camisetas", "64,00 €"), ("Hosting", "01/12/2026 · Generales", "9,99 €"), ("Bolsas kraft", "28/11/2026 · Tienda", "22,50 €")]) + '</div><div class="velo"></div><div class="hoja"><span class="asa"></span><h2>Gasto nuevo</h2><div class="campo"><small>Importe</small><span class="num">24,90 €</span></div><div class="chips"><span class="chip azul">Camisetas</span><span class="chip">Tienda</span><span class="chip">Generales</span></div><button class="tecla">Guardar gasto</button></div>')

add(slug="aviso-cae", t='El aviso que <span class="resalte">cae</span>', p="Baja desde arriba con un rebote mínimo; la línea inferior mide el tiempo para deshacer.",
 snap="1s", key=".toast (translateY -140%→0) + .cuenta (scaleX 1→0 lineal)", where="`ToastProvider` (popover sobre los `<dialog>`), en todos los «Deshacer» de borrar y completar.",
 css="""
.escena{justify-content:flex-start;padding-top:10px}
.toast{position:relative;z-index:3;width:100%;padding:12px 12px 12px 16px;display:flex;align-items:center;gap:12px;overflow:hidden;@A cae30 4.4s lineal 0s;}
@keyframes cae30{0%,8%{transform:translateY(-160%);opacity:0;animation-timing-function:cubic-bezier(.2,.9,.3,1.15)}18%,80%{transform:none;opacity:1;animation-timing-function:cubic-bezier(.5,0,.9,.4)}88%,100%{transform:translateY(-160%);opacity:0}}
.toast .ok{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;color:#fff;background:#0b8a63;flex:none}
.toast .t{flex:1;font-size:15px}
.toast .t small{display:block;color:var(--muted);font-size:13px}
.toast .chip{color:var(--biburu)}
.cuenta{position:absolute;left:0;right:0;bottom:0;height:3px;background:var(--biburu);transform-origin:0 50%;@A cuenta 4.4s lineal 0s;}
@keyframes cuenta{0%,18%{transform:scaleX(1)}80%,100%{transform:scaleX(0)}}
.lista{width:100%;padding:4px 0;margin-top:8px}
.lista .fila+.fila{border-top:1px solid var(--linea)}
.lista .fila.off .t{opacity:.45}
.lista .fila.off .raya{transform:scaleX(1)}
""", body='<div class="cristal toast"><span class="ok">' + ic("check", 18, sw=2.4) + '</span><span class="t">Tarea completada<small>Enviar presupuesto a Lur</small></span><span class="chip">' + ic("deshacer", 16) + 'Deshacer</span><i class="cuenta"></i></div><div class="cristal lista"><div class="fila off">' + caja("hecha") + '<div class="t">Enviar presupuesto a Lur<i class="raya"></i></div></div><div class="fila">' + caja() + '<div class="t">Revisar stock de sudaderas</div></div><div class="fila">' + caja() + '<div class="t">Subir fotos a la web</div></div></div>')

add(slug="tirar-refrescar", t='Tirar para <span class="resalte">refrescar</span>', p="La lista baja con el dedo, Buru crece y se estira; al soltar rebota mientras carga.",
 snap="1s", key=".ptr-buru (scale + scaleY) + .ptr-lista (translateY) · @keyframes tira", where="`PullToRefresh` del layout: Buru sustituye al indicador circular.",
 css="""
.escena{justify-content:flex-start}
.zona{position:relative;width:100%;flex:1;overflow:hidden}
.zona .buru{position:absolute;left:50%;top:6px;margin-left:-38px;transform-origin:50% 0;@A tirab 4s suave 0s;}
@keyframes tirab{0%,8%{opacity:0;transform:scale(.3)}34%{opacity:1;transform:scale(1,1.18)}40%{transform:scale(1.06,.92)}46%{transform:translateY(-10px)}52%{transform:none}58%{transform:translateY(-10px)}64%{transform:none}70%{transform:translateY(-10px)}76%{transform:none;opacity:1}84%,100%{opacity:0;transform:scale(.3)}}
.textos{position:absolute;left:0;right:0;top:92px;text-align:center;font-size:14px;color:var(--muted)}
.textos span{position:absolute;left:0;right:0}
.tx1{@A tx1 4s suave 0s;}.tx2{@A tx2 4s suave 0s;}
@keyframes tx1{0%,18%{opacity:0}26%,36%{opacity:1}40%,100%{opacity:0}}
@keyframes tx2{0%,38%{opacity:0}42%,74%{opacity:1}80%,100%{opacity:0}}
.lista{position:relative;z-index:2;display:flex;flex-direction:column;gap:10px;@A tiral 4s suave 0s;}
@keyframes tiral{0%,8%{transform:none}34%{transform:translateY(128px)}40%,76%{transform:translateY(118px)}86%,100%{transform:none}}
.zona .dedo{left:50%;top:180px;@A dedo31 4s suave 0s;}
@keyframes dedo31{0%,6%{opacity:0;transform:none}10%{opacity:1;transform:none}34%{opacity:1;transform:translateY(128px)}40%,100%{opacity:0;transform:translateY(128px)}}
""", body='<div class="zona">' + buru(76, "") + '<div class="textos"><span class="tx1">Suelta para actualizar</span><span class="tx2">Actualizando…</span></div><div class="lista">' + "".join(
    f'<div class="cristal fila"><div class="t">{a}<small>{b}</small></div><span class="num">{c}</span></div>' for a, b, c in [("Pedido #1042", "Sin hacer · Instagram", "48,00 €"), ("Pedido #1041", "Hecho · web", "32,00 €"), ("Pedido #1040", "Enviado", "96,50 €"), ("Pedido #1039", "Enviado", "24,00 €"), ("Pedido #1038", "Enviado", "61,00 €")]) + '</div><span class="dedo"></span></div>')

sel = {0: "0%,30%{opacity:1;transform:none}33%,97%{opacity:0;transform:scale(.6)}100%{opacity:1;transform:none}",
       2: "0%,33%{opacity:0;transform:scale(.6)}38%,63%{opacity:1;transform:none}66%,100%{opacity:0;transform:scale(.6)}",
       1: "0%,66%{opacity:0;transform:scale(.6)}71%,96%{opacity:1;transform:none}99%,100%{opacity:0;transform:scale(.6)}", 3: "0%,100%{opacity:0}"}
add(slug="chips-filtro", t='Chips de filtro que se <span class="resalte">encienden</span>', p="El azul nace desde el centro del chip con muelle y la lista se recoloca con un fundido corto.",
 snap="0.3s", key=".chip .rell (scale .6→1 + opacity, muelle 240 ms)", where="Filtros de `/tareas?f=`, filtros de Pedidos (estado, pago) y categorías de Favoritos.",
 css="""
.escena{justify-content:flex-start;padding-top:20px}
.chips{display:flex;gap:8px;flex-wrap:wrap;width:100%}
.cf{position:relative;padding:10px 16px;font-size:15px}
.cf .rell{position:absolute;inset:-1px;border-radius:999px;background:linear-gradient(180deg,#5c9bff,#1951fc);color:#fff;display:flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 8px 18px -8px rgb(25 81 252/.9)}
""" + "".join(f".c{i} .rell{{@A sel{i} 4.8s muelle 0s;}}@keyframes sel{i}{{{sel[i]}}}" for i in range(4)) + """
.lista{width:100%;padding:4px 0;@A refresca 1.6s suave 0s;}
.lista .fila+.fila{border-top:1px solid var(--linea)}
@keyframes refresca{0%{opacity:.25;transform:translateY(8px)}14%,100%{opacity:1;transform:none}}
""", body='<div class="chips">' + "".join(f'<span class="chip cf c{i}">{x}<span class="rell">{ic("check", 15, sw=2.4)}{x}</span></span>' for i, x in enumerate(["Hoy", "Semana", "Bandeja", "Sin fecha"])) + '</div><div class="cristal lista">' + "".join(f'<div class="fila">{caja()}<div class="t">{a}<small>{b}</small></div></div>' for a, b in [("Llamar a la imprenta", "Hoy · 09:30"), ("Subir el reel de invierno", "Hoy · 18:00"), ("Pedir bolsas kraft", "Miércoles"), ("Fotos de producto", "Viernes")]) + '</div>')

add(slug="interruptor-muelle", t='Interruptor con <span class="resalte">muelle</span>', p="La bola se estira al salir, cruza y se asienta; el carril se tiñe de azul por debajo.",
 noche=True, snap="0.3s", key=".bola (translateX + scaleX 1,3 a mitad) + .carril-on (opacity)", where="`Switch` de Ajustes (avisos, horas de silencio, módulo de producción) y ajustes de widgets.",
 css="""
.ajustes{width:100%;padding:6px 0}
.ajustes .fila+.fila{border-top:1px solid var(--linea)}
.sw{position:relative;width:52px;height:32px;border-radius:999px;background:rgb(255 255 255/.14);border:1px solid rgb(255 255 255/.2);flex:none}
.sw .on{position:absolute;inset:-1px;border-radius:999px;background:linear-gradient(180deg,#5c9bff,#1951fc);@A swon 3.6s suave calc(var(--i)*.3s);}
.sw .bola{position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 3px 8px rgb(0 0 0/.35);transform-origin:0 50%;@A bola 3.6s lineal calc(var(--i)*.3s);}
@keyframes bola{0%,10%{transform:none;animation-timing-function:cubic-bezier(.3,0,.6,1)}15%{transform:translateX(6px) scaleX(1.3)}21%{transform:translateX(20px);animation-timing-function:cubic-bezier(.34,1.56,.64,1)}26%,60%{transform:translateX(20px);animation-timing-function:cubic-bezier(.3,0,.6,1)}66%{transform:translateX(12px) scaleX(1.3)}72%,100%{transform:none}}
@keyframes swon{0%,12%{opacity:0}22%,62%{opacity:1}70%,100%{opacity:0}}
""", body='<div class="cristal ajustes">' + "".join(f'<div class="fila"><div class="t">{a}<small>{b}</small></div><span class="sw" style="--i:{i}"><i class="on"></i><i class="bola"></i></span></div>' for i, (a, b) in enumerate([("Avisos de tareas", "A la hora de cada tarea"), ("Resumen de noticias", "Cada día a las 08:00"), ("Horas de silencio", "De 23:00 a 08:00"), ("Aviso de ahorro", "Último día del mes")])) + '</div>')

items = [("barras", "Revisión"), ("diana", "Objetivos"), ("hucha", "Ahorro"), ("noticias", "Noticias"), ("nota", "Notas"), ("caja", "Stock"), ("insta", "Redes"), ("ajustes", "Ajustes")]
add(slug="menu-mas", t='El menú <span class="resalte">Más</span> se despliega', p="Los accesos brotan desde el botón en cascada de 35 ms: se entiende de dónde vienen.",
 snap="1s", key=".menu-mas (scale desde abajo a la derecha) + .acceso (retraso --i · 35 ms)", where="Pestaña «Más» de la barra inferior (secciones fuera de la barra: Revisión, Objetivos, Ahorro…).",
 css="""
.escena{justify-content:flex-end}
.panel{width:100%;padding:16px;display:grid;grid-template-columns:repeat(4,1fr);gap:10px 6px;transform-origin:88% 110%;@A panel34 3.6s suave 0s;}
@keyframes panel34{0%,8%{opacity:0;transform:scale(.6) translateY(30px)}24%,80%{opacity:1;transform:none}90%,100%{opacity:0;transform:scale(.6) translateY(30px)}}
.acc{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:13px;font-weight:600;@A acc 3.6s muelle calc((7 - var(--i))*35ms);}
.acc span{width:54px;height:54px;border-radius:18px;display:grid;place-items:center;background:rgb(255 255 255/.55);border:1px solid #fff;color:var(--biburu)}
@keyframes acc{0%,12%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.4)}26%,80%{opacity:1;transform:none}88%,100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.4)}}
.barra{width:100%;padding:6px;border-radius:999px;display:flex;margin-top:14px}
.barra .tab{flex:1;height:52px;display:grid;place-items:center;color:var(--muted)}
.barra .tab.mas{color:#fff;border-radius:999px;background:linear-gradient(180deg,#5c9bff,#1951fc);box-shadow:inset 0 1.5px 0 rgb(255 255 255/.5)}
""", body='<div class="cristal panel">' + "".join(f'<div class="acc" style="--i:{i};--dx:{(3 - i % 4) * 22 + 20}px;--dy:{(1 - i // 4) * 40 + 60}px"><span>{ic(n, 24)}</span>{l}</div>' for i, (n, l) in enumerate(items)) + '</div><nav class="cristal barra">' + "".join(f'<span class="tab">{ic(n, 22)}</span>' for n in ["home", "tareas", "caja", "cal"]) + '<span class="tab mas">' + ic("mas", 22) + '</span></nav>')

add(slug="campo-error", t='Un campo que dice <span class="resalte">no</span>', p="Si el importe no vale, el campo tiembla 400 ms y el mensaje baja; al corregir, check verde.",
 snap="0.3s", key=".campo.error (@keyframes tiembla translateX ±8 px) + .msg (translateY)", where="Formularios validados con Zod (gasto, pedido, objetivo): en el primer error al enviar.",
 css="""
.form{width:100%;padding:20px;display:flex;flex-direction:column;gap:12px}
.form label{font-size:14px;font-weight:600}
.campo{position:relative;border-radius:12px;padding:14px;background:rgb(255 255 255/.6);border:1.5px solid rgb(255 255 255/.9);font:600 22px var(--mono);@A tiembla35 4s lineal 0s;}
.campo .borde{position:absolute;inset:-1.5px;border-radius:12px;border:2px solid var(--malo);opacity:0;@A borde35 4s suave 0s;}
.campo .bien{position:absolute;inset:-1.5px;border-radius:12px;border:2px solid var(--bueno);opacity:0;@A bien35 4s suave 0s;}
.v1,.v2{position:absolute;left:14px;top:50%;translate:0 -50%}
.v1{@A v1 4s suave 0s;}.v2{@A v2 4s suave 0s;}
.ok35{position:absolute;right:12px;top:50%;margin-top:-14px;width:28px;height:28px;border-radius:50%;background:var(--bueno);color:#fff;display:grid;place-items:center;@A ok35 4s muelle 0s;}
@keyframes tiembla35{0%,12%{transform:none}14%{transform:translateX(-8px)}16.5%{transform:translateX(8px)}19%{transform:translateX(-6px)}21.5%{transform:translateX(5px)}24%{transform:translateX(-2px)}26%,100%{transform:none}}
@keyframes borde35{0%,12%{opacity:0}14%,56%{opacity:1}60%,100%{opacity:0}}
@keyframes bien35{0%,60%{opacity:0}64%,90%{opacity:1}96%,100%{opacity:0}}
@keyframes v1{0%,58%{opacity:1}62%,94%{opacity:0}100%{opacity:1}}
@keyframes v2{0%,58%{opacity:0;transform:translateY(6px)}62%,94%{opacity:1;transform:none}100%{opacity:0}}
@keyframes ok35{0%,62%{opacity:0;transform:scale(.3)}70%,92%{opacity:1;transform:none}98%,100%{opacity:0}}
.msg{display:flex;gap:8px;align-items:center;color:var(--malo);font-size:14.5px;@A msg 4s suave 0s;}
@keyframes msg{0%,14%{opacity:0;transform:translateY(-8px)}22%,56%{opacity:1;transform:none}62%,100%{opacity:0;transform:translateY(-4px)}}
.form .tecla{@A hunde35 4s suave 0s;}
@keyframes hunde35{0%,8%,13%,100%{transform:none}10%{transform:translateY(2px) scale(.96)}}
""", body='<div class="cristal form"><label>Importe del gasto</label><div class="campo"><i class="borde"></i><i class="bien"></i><span class="v1">24,9x €</span><span class="v2">24,90 €</span><span class="ok35">' + ic("check", 16, sw=2.6) + '</span>&nbsp;</div><div class="msg">' + ic("aviso", 18) + 'Escribe un importe, por ejemplo 24,90</div><button class="tecla">Guardar gasto</button></div>')

fab = [("tareas", "Tarea"), ("nota", "Nota"), ("euro", "Gasto"), ("idea", "Idea")]
add(slug="mas-a-cruz", t='El + que se vuelve <span class="resalte">×</span>', p="Gira 45° con muelle y suelta las opciones de captura en escalera desde el propio botón.",
 snap="1s", key=".fab svg (rotate 45°) + .op (translate + scale, retraso --i · 40 ms)", where="Botón + de captura opcional de la barra inferior (`show_capture_button`).",
 css="""
.escena{justify-content:flex-end;align-items:flex-end}
.velo{position:fixed;inset:0;background:rgb(188 213 255/.55);backdrop-filter:blur(6px);opacity:0;@A velo36 3.6s suave 0s;}
@keyframes velo36{0%,8%,88%,100%{opacity:0}22%,78%{opacity:1}}
.ops{position:relative;display:flex;flex-direction:column;align-items:flex-end;gap:12px;margin-bottom:16px;margin-right:4px}
.op{display:flex;align-items:center;gap:12px;font-weight:600;font-size:16px;transform-origin:100% 100%;@A op36 3.6s muelle calc((3 - var(--i))*40ms);}
.op span{width:50px;height:50px;border-radius:50%;display:grid;place-items:center;color:var(--biburu);background:rgb(255 255 255/.85);border:1px solid #fff;box-shadow:0 8px 18px -10px rgb(25 81 252/.7)}
@keyframes op36{0%,10%{opacity:0;transform:translateY(calc((4 - var(--i))*30px)) scale(.4)}26%,78%{opacity:1;transform:none}88%,100%{opacity:0;transform:translateY(calc((4 - var(--i))*30px)) scale(.4)}}
.fab{position:relative;width:64px;height:64px;padding:0;display:grid;place-items:center}
.fab svg{@A gira36 3.6s muelle 0s;}
@keyframes gira36{0%,10%{transform:none}22%,78%{transform:rotate(135deg)}88%,100%{transform:none}}
""", body='<div class="velo"></div><div class="ops">' + "".join(f'<div class="op" style="--i:{i}">{l}<span>{ic(n, 22)}</span></div>' for i, (n, l) in enumerate(fab)) + '</div><button class="tecla fab">' + ic("plus", 28, sw=2.2) + '</button>')

def mini(cls):
    return f'<div class="pant {cls}"><div class="cab3"><b>Inicio</b><span class="interr"><i class="sol">{ic("sol", 18)}</i><i class="lun">{ic("luna", 18)}</i></span></div><div class="cr"><span class="lbl">Beneficio · diciembre</span><div class="cifra num">1.932,10 €</div></div><div class="cr fila2"><span class="cr-c">{ic("tareas", 20)}</span><span>3 tareas para hoy</span></div><div class="cr fila2"><span class="cr-c">{ic("caja", 20)}</span><span>2 pedidos sin hacer</span></div>{buru(110, "bm")}</div>'
add(slug="claro-a-noche", t='De Cristal a <span class="resalte">Noche</span>', p="El sol gira hasta luna, una onda sale del interruptor y la pantalla funde al azul profundo.",
 snap="1.3s", key=".tema-noche (opacity) + .onda-tema (scale) + .sol/.lun (rotate)", where="Interruptor de tema en Ajustes › Apariencia (`next-themes`); hoy cambia en seco.",
 css="""
.marco{position:relative;width:100%;height:500px;border-radius:30px;overflow:hidden;box-shadow:0 20px 50px -24px rgb(25 81 252/.6)}
.pant{position:absolute;inset:0;padding:22px 18px;display:flex;flex-direction:column;gap:12px;background:var(--fondo-claro)}
.pant.n{background:var(--fondo-noche);color:#e9f0ff;--muted:#a9b8ea;@A noche37 5s suave 0s;}
@keyframes noche37{0%,28%{opacity:0}42%,78%{opacity:1}92%,100%{opacity:0}}
.cab3{display:flex;justify-content:space-between;align-items:center}
.cab3 b{font:600 26px var(--display)}
.interr{position:relative;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:rgb(255 255 255/.5);border:1px solid #fff;color:var(--biburu)}
.n .interr{background:rgb(255 255 255/.1);border-color:rgb(255 255 255/.25);color:#bcd5ff}
.interr i{position:absolute;display:grid}
.sol{@A sol37 5s suave 0s;}.lun{@A lun37 5s suave 0s;}
@keyframes sol37{0%,26%{opacity:1;transform:none}38%,80%{opacity:0;transform:rotate(90deg) scale(.5)}92%,100%{opacity:1;transform:none}}
@keyframes lun37{0%,28%{opacity:0;transform:rotate(-90deg) scale(.5)}40%,78%{opacity:1;transform:none}90%,100%{opacity:0;transform:rotate(-90deg) scale(.5)}}
.cr{border-radius:20px;padding:14px 16px;background:var(--glass-sheen),var(--glass-fill);border:1px solid rgb(255 255 255/.7);box-shadow:var(--glass-edge)}
.n .cr{background:linear-gradient(135deg,rgb(255 255 255/.18),rgb(255 255 255/.04)),rgb(30 56 140/.35);border-color:rgb(255 255 255/.18);box-shadow:inset 0 1px 0 rgb(255 255 255/.25)}
.cr .cifra{font-size:30px}
.fila2{display:flex;align-items:center;gap:12px}
.cr-c{color:var(--biburu)}.n .cr-c{color:#8fb0ff}
.bm{margin:auto auto 0}
.n .bm{filter:brightness(.92)}
.onda-tema{position:absolute;right:40px;top:44px;width:60px;height:60px;margin:-30px;border-radius:50%;background:radial-gradient(circle,rgb(5 12 46/.6),rgb(5 12 46/0) 70%);opacity:0;z-index:3;@A onda37 5s suave 0s;}
@keyframes onda37{0%,28%{opacity:0;transform:scale(.2)}32%{opacity:1}46%,100%{opacity:0;transform:scale(18)}}
""", body='<div class="marco">' + mini("d") + mini("n") + '<i class="onda-tema"></i></div>')

add(slug="widgets-entran", t='Inicio <span class="resalte">entra</span> en cascada', p="Los widgets suben 18 px y aparecen con 70 ms de diferencia: la vista llega ordenada.",
 snap="0.15s", key=".widget (@keyframes entra, retraso --i · 70 ms)", where="`HomeGrid` de Inicio y Resumen del negocio al cargar (solo la primera vez por sesión).",
 css="""
.escena{justify-content:flex-start;padding-top:6px}
.rej{width:100%;display:grid;grid-template-columns:1fr 1fr;gap:12px}
.w{padding:14px 16px;min-height:96px;display:flex;flex-direction:column;justify-content:space-between;@A entra38 4s suave calc(var(--i)*70ms);}
.w.ancho{grid-column:span 2}
.w .cifra{font-size:26px}
.w .ic{color:var(--biburu)}
@keyframes entra38{0%{opacity:0;transform:translateY(18px) scale(.97)}14%,86%{opacity:1;transform:none}94%,100%{opacity:0;transform:translateY(-6px)}}
.mini-barras{display:flex;align-items:flex-end;gap:5px;height:44px}
.mini-barras i{flex:1;border-radius:5px;background:rgb(25 81 252/.2)}
.mini-barras i:last-child{background:linear-gradient(180deg,#5c9bff,#1951fc)}
.hucha-b{height:8px;border-radius:9px;background:rgb(25 81 252/.12);overflow:hidden}
.hucha-b i{display:block;height:100%;width:73%;background:linear-gradient(90deg,#5c9bff,#1951fc);border-radius:9px}
""", body='<div class="rej"><div class="cristal w ancho" style="--i:0"><span class="lbl">Beneficio · diciembre</span><div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px"><div class="cifra num">1.932,10 €</div><div class="mini-barras" style="width:120px">' + "".join(f'<i style="height:{h}%"></i>' for h in [40, 30, 55, 61, 70, 86]) + '</div></div></div><div class="cristal w" style="--i:1">' + ic("tareas", 22) + '<div><div class="cifra">3</div><span class="lbl">tareas hoy</span></div></div><div class="cristal w" style="--i:2">' + ic("caja", 22) + '<div><div class="cifra">2</div><span class="lbl">pedidos sin hacer</span></div></div><div class="cristal w" style="--i:3">' + ic("campana", 22) + '<div><div class="cifra">18:00</div><span class="lbl">reel programado</span></div></div><div class="cristal w" style="--i:4">' + ic("euro", 22) + '<div><div class="cifra num">96 €</div><span class="lbl">te deben</span></div></div><div class="cristal w ancho" style="--i:5"><span class="lbl">Hucha · Viaje a Lisboa</span><div class="cifra num">880 / 1.200 €</div><div class="hucha-b"><i></i></div></div></div>')

add(slug="reordenar-widgets", t='Reordenar <span class="resalte">arrastrando</span>', p="La tarjeta se levanta al cogerla por el asa; las demás se apartan para dejarle sitio.",
 snap="1.3s", key=".arrastrada (scale 1,04 + rotate 1,5° + sombra en ::after) + .aparta (translateY)", where="Editar Inicio y Resumen del negocio (`@dnd-kit` con asa `touch-none`); también el Calendario.",
 css="""
.pila{position:relative;width:100%;height:330px}
.w{position:absolute;left:0;right:0;height:96px;padding:0 16px;display:flex;align-items:center;gap:14px}
.w .asa{color:var(--muted)}
.w b{font-weight:600;display:block}.w small{color:var(--muted)}
.w1{top:0;z-index:3;@A coge 4.4s suave 0s;}
.w1::after{content:"";position:absolute;inset:0;border-radius:20px;box-shadow:0 30px 50px -20px rgb(25 81 252/.75);opacity:0;@A sombra39 4.4s suave 0s;}
.w2{top:112px;@A aparta2 4.4s suave 0s;}
.w3{top:224px;@A aparta3 4.4s suave 0s;}
@keyframes coge{0%,10%{transform:none;opacity:1}18%{transform:scale(1.04) rotate(1.5deg)}50%{transform:translateY(224px) scale(1.04) rotate(1.5deg)}58%,86%{transform:translateY(224px);opacity:1}92%{transform:translateY(224px);opacity:0}93%{transform:none;opacity:0}100%{opacity:1}}
@keyframes sombra39{0%,10%,58%,100%{opacity:0}18%,50%{opacity:1}}
@keyframes aparta2{0%,24%{transform:none;opacity:1}34%,86%{transform:translateY(-112px);opacity:1}92%{transform:translateY(-112px);opacity:0}93%{transform:none;opacity:0}100%{opacity:1}}
@keyframes aparta3{0%,38%{transform:none;opacity:1}48%,86%{transform:translateY(-112px);opacity:1}92%{transform:translateY(-112px);opacity:0}93%{transform:none;opacity:0}100%{opacity:1}}
.pila .dedo{left:34px;top:48px;@A dedo39 4.4s suave 0s;}
@keyframes dedo39{0%,4%{opacity:0;transform:none}10%{opacity:1;transform:scale(.86)}50%{opacity:1;transform:translateY(224px) scale(.86)}58%,100%{opacity:0;transform:translateY(224px)}}
.hecho{font-size:14px;color:var(--muted)}
""", body='<div class="pila">' + "".join(f'<div class="cristal w w{i+1}">{ic("asa", 22, "ic asa")}<span><b>{a}</b><small>{b}</small></span></div>' for i, (a, b) in enumerate([("Resumen financiero", "Tamaño grande"), ("Tareas de hoy", "Tamaño mediano"), ("Ahorro", "Tamaño grande")])) + '<span class="dedo"></span></div><p class="hecho">Mantén el asa · arrastra · suelta</p>')

def mes(y, m, nombre, marcas, hoy=None):
    first = calendar.weekday(y, m, 1); n = calendar.monthrange(y, m)[1]
    cells = ['<i></i>'] * first + [f'<i class="{"hoy" if d == hoy else ""}{" pt" if d in marcas else ""}">{d}</i>' for d in range(1, n + 1)]
    return f'<div class="mes"><h3>{nombre}</h3><div class="dias">' + "".join(f'<b>{x}</b>' for x in "LMXJVSD") + "".join(cells) + '</div></div>'
add(slug="cambiar-mes", t='Pasar de <span class="resalte">mes</span>', p="El mes actual se aparta un 30 % y se funde; el siguiente entra desde el lado del dedo.",
 snap="1.85s", key=".mes (translateX ±30 % + opacity) · dirección según el gesto", where="Calendario (`/calendario`), vista mensual, y selector de fecha de tareas.",
 css="""
.cal{width:100%;padding:18px 14px;position:relative;overflow:hidden;height:380px}
.nav{display:flex;justify-content:space-between;color:var(--biburu);position:absolute;top:18px;left:14px;right:14px;z-index:2}
.mes{position:absolute;left:14px;right:14px;top:18px}
.mes h3{text-align:center;font-size:20px;height:26px;margin-bottom:12px}
.dias{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center}
.dias b{font-size:12px;color:var(--muted);font-weight:600;padding-bottom:4px}
.dias i{font-style:normal;height:40px;display:grid;place-items:center;border-radius:12px;font-size:15px;position:relative}
.dias i.pt::after{content:"";position:absolute;bottom:5px;width:5px;height:5px;border-radius:50%;background:var(--biburu)}
.dias i.hoy{background:linear-gradient(180deg,#5c9bff,#1951fc);color:#fff;font-weight:600}
.dias i.hoy::after{background:#fff}
.m1{@A m1 5.2s suave 0s;}.m2{@A m2 5.2s suave 0s;}
@keyframes m1{0%,38%{opacity:1;transform:none}48%,86%{opacity:0;transform:translateX(-30%)}88%{opacity:0;transform:translateX(30%)}98%,100%{opacity:1;transform:none}}
@keyframes m2{0%,36%{opacity:0;transform:translateX(30%)}48%,86%{opacity:1;transform:none}96%,100%{opacity:0;transform:translateX(-30%)}}
.cal .dedo{left:78%;top:230px;@A dedo40 5.2s suave 0s;}
@keyframes dedo40{0%,30%{opacity:0;transform:none}34%{opacity:1;transform:none}46%{opacity:1;transform:translateX(-170px)}52%,100%{opacity:0;transform:translateX(-190px)}}
""", body='<div class="cristal cal"><div class="nav">' + ic("izq", 24) + ic("der", 24) + '</div><div class="m1">' + mes(2026, 12, "diciembre 2026", {3, 9, 14, 18, 22, 24, 31}, 14) + '</div><div class="m2">' + mes(2027, 1, "enero 2027", {4, 6, 15, 20, 29}) + '</div><span class="dedo"></span></div>')

# ---------------------------------------------------------------- NEGOCIO Y DINERO
add(slug="hucha-se-llena", t='La hucha se <span class="resalte">llena</span>', p="Las monedas caen, el agua sube un escalón con cada una y su superficie ondula sin parar.",
 snap="0.5s", key=".agua (translateY) + .ola (rotate continuo) + .moneda (translateY)", where="Ahorro (`/ahorro`): al «Apartar» en una hucha, y widget `savings` de Inicio.",
 css="""
.tarro{position:relative;width:190px;height:240px;border-radius:44px 44px 56px 56px;overflow:hidden;margin-top:70px}
.agua{position:absolute;left:0;right:0;top:0;bottom:0;@A sube41 4.4s suave 0s;}
.agua .ola{position:absolute;left:50%;top:0;width:420px;height:420px;margin-left:-210px;border-radius:42%;background:linear-gradient(180deg,rgb(92 200 255/.85),#1951fc 40%);@A ola 6s lineal 0s;}
@keyframes ola{to{transform:rotate(360deg)}}
@keyframes sube41{0%,10%{transform:translateY(62%)}22%,30%{transform:translateY(54%)}42%,50%{transform:translateY(46%)}62%,88%{transform:translateY(38%)}96%,100%{transform:translateY(62%)}}
.tarro .brillo{position:absolute;inset:0;border-radius:inherit;background:linear-gradient(115deg,rgb(255 255 255/.6),transparent 35%,transparent 70%,rgb(255 255 255/.25));pointer-events:none}
.zona{position:relative}
.mon{position:absolute;left:50%;top:0;width:40px;height:40px;margin-left:-20px;border-radius:50%;display:grid;place-items:center;font:700 17px var(--display);color:var(--biburu);background:radial-gradient(circle at 35% 30%,#fff,#dbe8ff 60%,#a9c3f5);box-shadow:inset 0 -2px 0 rgb(25 81 252/.25),0 6px 12px -6px rgb(25 81 252/.7);z-index:3;@A cae41 4.4s entra calc(var(--i)*.88s);}
@keyframes cae41{0%{opacity:0;transform:translateY(-30px) rotate(0)}4%{opacity:1}18%{opacity:1;transform:translateY(150px) rotate(200deg)}22%,100%{opacity:0;transform:translateY(170px) rotate(220deg) scale(.7)}}
.datos{text-align:center}
.datos .cifra{font-size:34px;position:relative;height:40px;width:240px}
.datos .cifra span{position:absolute;inset:0}
.k1{@A k1 4.4s suave 0s;}.k2{@A k2 4.4s suave 0s;}
@keyframes k1{0%,56%,100%{opacity:1;transform:none}62%,94%{opacity:0;transform:translateY(-10px)}}
@keyframes k2{0%,56%,100%{opacity:0;transform:translateY(10px)}62%,94%{opacity:1;transform:none}}
""", body='<div class="zona">' + "".join(f'<span class="mon" style="--i:{i}">€</span>' for i in range(3)) + '<div class="cristal tarro"><div class="agua"><i class="ola"></i></div><i class="brillo"></i></div></div><div class="datos"><span class="lbl">Viaje a Lisboa</span><div class="cifra num"><span class="k1">830 / 1.200 €</span><span class="k2">880 / 1.200 €</span></div></div>')

add(slug="pedido-enviado", t='El pedido pasa a <span class="resalte">enviado</span>', p="La furgoneta recorre el tramo, el último punto se enciende y el estado cambia con un saltito.",
 snap="0.9s", key=".tramo-on (scaleX) + .furgo (translateX) + .estado (scale muelle)", where="Detalle de pedido (`?abrir=`) y edición masiva «Marcar como enviado» en la lista de Pedidos.",
 css="""
.ped{width:100%;padding:20px}
.top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.top h2{font-size:22px}
.top p{margin:4px 0 0;color:var(--muted)}
.estado{position:relative;width:104px;height:32px}
.estado .chip{position:absolute;right:0;top:0}
.e1{@A e1 4.4s suave 0s;}.e2{@A e2 4.4s muelle 0s;}
@keyframes e1{0%,44%{opacity:1;transform:none}50%,90%{opacity:0;transform:scale(.8)}100%{opacity:1}}
@keyframes e2{0%,46%{opacity:0;transform:scale(.6)}54%{opacity:1;transform:scale(1.12)}60%,90%{opacity:1;transform:none}96%,100%{opacity:0}}
.pasos{position:relative;display:flex;justify-content:space-between;margin:42px 6px 8px}
.linea{position:absolute;left:12px;right:12px;top:11px;height:3px;border-radius:3px;background:rgb(25 81 252/.15)}
.l1{position:absolute;left:12px;width:calc(50% - 12px);top:11px;height:3px;background:var(--biburu)}
.l2{position:absolute;left:50%;width:calc(50% - 12px);top:11px;height:3px;background:var(--biburu);transform-origin:0 50%;@A tramo42 4.4s seno 0s;}
@keyframes tramo42{0%,14%{transform:scaleX(0)}46%,90%{transform:scaleX(1);opacity:1}96%,100%{opacity:0;transform:scaleX(1)}}
.paso{position:relative;display:flex;flex-direction:column;align-items:center;gap:8px;font-size:13px;color:var(--muted);width:24px}
.paso span{white-space:nowrap}
.paso i{width:24px;height:24px;border-radius:50%;background:linear-gradient(180deg,#5c9bff,#1951fc);box-shadow:0 0 0 4px rgb(25 81 252/.15)}
.paso.ult i{background:rgb(255 255 255/.7);border:2px solid rgb(25 81 252/.3);position:relative}
.paso.ult i::after{content:"";position:absolute;inset:-2px;border-radius:50%;background:linear-gradient(180deg,#5c9bff,#1951fc);@A punto42 4.4s muelle 0s;}
@keyframes punto42{0%,44%{transform:scale(0)}52%,90%{transform:scale(1);opacity:1}96%,100%{opacity:0}}
.furgo{position:absolute;left:50%;top:-34px;margin-left:-14px;color:var(--biburu);@A furgo 4.4s seno 0s;}
@keyframes furgo{0%,14%{transform:translateX(0);opacity:1}46%{transform:translateX(calc(50vw - 48px))}52%,100%{opacity:0;transform:translateX(calc(50vw - 30px))}}
.furgo svg{@A bache 0.3s ease 0s;}
@keyframes bache{0%,100%{transform:none}50%{transform:translateY(-1.5px)}}
""", body='<div class="cristal ped"><div class="top"><div><span class="lbl">Pedido #1042 · Instagram</span><h2>2 × Camiseta negra M</h2><p class="num">48,00 € · pagado</p></div><span class="estado"><span class="chip e1">Hecho</span><span class="chip azul e2">' + ic("check", 15, sw=2.4) + 'Enviado</span></span></div><div class="pasos"><i class="linea"></i><i class="l1"></i><i class="l2"></i><span class="furgo">' + ic("camion", 28) + '</span><div class="paso"><i></i><span>Sin hacer</span></div><div class="paso"><i></i><span>Hecho</span></div><div class="paso ult"><i></i><span>Enviado</span></div></div></div>')

add(slug="cobro-recibido", t='Cobro <span class="resalte">recibido</span>', p="Una moneda gira hasta el pedido, la etiqueta voltea de «Sin pagar» a «Pagado» y la deuda baja.",
 snap="0.8s", key=".moneda (rotateY + translate) + .et (rotateX ±90°)", where="Pedidos: selector de estado de pago y «Quién me debe» (`order_payments`, `restorePayments`).",
 css="""
.escena{perspective:700px}
.deuda{width:100%;padding:16px 20px;display:flex;justify-content:space-between;align-items:center}
.deuda .val{position:relative;width:120px;height:34px;text-align:right}
.deuda .val span{position:absolute;right:0;top:0;font:600 26px var(--display)}
.d1{@A d1 4.4s suave 0s;}.d2{@A d2 4.4s suave 0s;}
@keyframes d1{0%,40%,100%{opacity:1;transform:none}46%,92%{opacity:0;transform:translateY(-10px)}}
@keyframes d2{0%,40%,100%{opacity:0;transform:translateY(10px)}46%,92%{opacity:1;transform:none}}
.ped{width:100%;padding:6px 0;position:relative}
.ped .fila+.fila{border-top:1px solid var(--linea)}
.ets{position:relative;width:104px;height:32px;perspective:300px}
.ets .chip{position:absolute;right:0;top:0;backface-visibility:hidden}
.et1{@A et1 4.4s suave 0s;}.et2{@A et2 4.4s suave 0s;}
@keyframes et1{0%,34%{transform:none}40%,94%{transform:rotateX(90deg)}100%{transform:none}}
@keyframes et2{0%,40%{transform:rotateX(-90deg)}46%,92%{transform:none}98%,100%{transform:rotateX(-90deg)}}
.mon{position:absolute;right:30px;top:16px;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;font:700 16px var(--display);color:var(--biburu);background:radial-gradient(circle at 35% 30%,#fff,#dbe8ff 60%,#a9c3f5);box-shadow:0 6px 12px -6px rgb(25 81 252/.7);z-index:4;@A mon43 4.4s suave 0s;}
@keyframes mon43{0%,6%{opacity:0;transform:translate(-60px,170px) rotateY(0)}12%{opacity:1}34%{opacity:1;transform:translate(0,0) rotateY(720deg) scale(.9)}40%,100%{opacity:0;transform:translate(0,0) rotateY(720deg) scale(.4)}}
""", body='<div class="cristal deuda"><span><span class="lbl">Quién me debe</span><br><b>3 pedidos</b></span><span class="val num"><span class="d1">96,00 €</span><span class="d2">72,00 €</span></span></div><div class="cristal ped"><span class="mon">€</span><div class="fila"><div class="t">Pedido #1037<small>Tienda de Bilbao · 24,00 €</small></div><span class="ets"><span class="chip rojo et1">Sin pagar</span><span class="chip verde et2">' + ic("check", 15, sw=2.4) + 'Pagado</span></span></div><div class="fila"><div class="t">Pedido #1033<small>Ane · 48,00 €</small></div><span class="chip rojo">Sin pagar</span></div><div class="fila"><div class="t">Pedido #1029<small>Feria Durango · 24,00 €</small></div><span class="chip rojo">Sin pagar</span></div></div>')

add(slug="stock-bajo", t='Stock bajo <span class="resalte">mínimo</span>', p="La cifra tiembla, «Pedir ya» late con un anillo y aparece sola la tarea para pedir.",
 noche=True, snap="0.9s", key=".pedir-ya::before (anillo scale 1→1,7 + opacity) + .tiembla", where="Stock (`/stock`), Producción y widget de stock; la tarea la crea `syncStockTasks`.",
 css="""
.art{width:100%;padding:18px 20px}
.art .top{display:flex;justify-content:space-between;align-items:center;gap:10px}
.art h2{font-size:21px}
.quedan{display:flex;align-items:baseline;gap:10px;margin-top:12px}
.quedan .cifra{font-size:56px;color:#ff9aac;display:inline-block;@A tiembla44 3.6s lineal 0s;}
@keyframes tiembla44{0%,8%,22%,100%{transform:none}10%{transform:rotate(-9deg)}13%{transform:rotate(8deg)}16%{transform:rotate(-6deg)}19%{transform:rotate(3deg)}}
.quedan span{color:var(--muted)}
.pedir{position:relative}
.pedir::before{content:"";position:absolute;inset:-1px;border-radius:999px;border:2px solid #ff9aac;@A anillo 1.2s suave 0s;}
@keyframes anillo{0%{opacity:.8;transform:scale(1)}100%{opacity:0;transform:scale(1.6,1.9)}}
.tarea{width:100%;@A llega44 3.6s suave 0s;}
@keyframes llega44{0%,28%{opacity:0;transform:translateX(40px)}40%,88%{opacity:1;transform:none}96%,100%{opacity:0}}
.tarea .alta{color:#ff9aac;font-weight:600}
""", body='<div class="cristal art"><div class="top"><div><span class="lbl">Camisetas · stock</span><h2>Camiseta blanca L</h2></div><span class="chip rojo pedir">' + ic("aviso", 15) + 'Pedir ya</span></div><div class="quedan"><span class="cifra">2</span><span>disponibles · mínimo 5 · 3 reservadas</span></div></div><div class="cristal fila tarea">' + caja() + '<div class="t">Pedir camiseta blanca L<small><span class="alta">Prioridad alta</span> · hoy · creada sola</small></div></div>')

add(slug="gasto-repartido", t='Un gasto se <span class="resalte">reparte</span>', p="El importe se divide en tres fichas que vuelan a cada negocio; cada uno suma su parte.",
 snap="0.8s", key=".parte (translate var --x --y) + .negocio (scale al llegar)", where="Gastos generales con reparto (`expense_splits`): al guardar un gasto repartido.",
 css="""
.mapa{position:relative;width:100%;height:440px}
.origen{position:absolute;left:50%;top:30px;translate:-50% 0;padding:14px 20px;text-align:center;@A origen 4s suave 0s;}
.origen b{display:block;font:600 28px var(--display)}
@keyframes origen{0%,12%{transform:none}18%{transform:scale(.94)}26%,100%{transform:none}}
.parte{position:absolute;left:50%;top:96px;margin-left:-44px;width:88px;text-align:center;z-index:3;@A vuela45 4s suave calc(var(--i)*60ms);}
@keyframes vuela45{0%,14%{opacity:0;transform:scale(.7)}18%{opacity:1;transform:scale(1)}42%{opacity:1;transform:translate(var(--x),220px)}50%,100%{opacity:0;transform:translate(var(--x),240px) scale(.8)}}
.negs{position:absolute;left:0;right:0;bottom:30px;display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.neg{padding:14px 8px;text-align:center;@A llega45 4s muelle calc(var(--i)*60ms);}
.neg b{display:block;font-size:15px}
.neg .num{font-size:14px;color:var(--muted);position:relative;display:block;height:20px}
.neg .num span{position:absolute;left:0;right:0}
.a1{@A a1 4s suave calc(var(--i)*60ms);}.a2{@A a2 4s suave calc(var(--i)*60ms);}
@keyframes llega45{0%,40%{transform:none}46%{transform:scale(1.07)}54%,100%{transform:none}}
@keyframes a1{0%,42%,100%{opacity:1}46%,94%{opacity:0}}
@keyframes a2{0%,42%,100%{opacity:0}46%,94%{opacity:1;color:var(--biburu)}}
.lineas{position:absolute;inset:0;width:100%;height:100%;color:rgb(25 81 252/.25)}
""", body='<div class="mapa"><svg class="lineas" viewBox="0 0 350 440" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="4 6"><path d="M175 120 C175 220 58 250 58 330"/><path d="M175 120 V330"/><path d="M175 120 C175 220 292 250 292 330"/></svg><div class="cristal origen"><span class="lbl">Gasto general · hosting</span><b class="num">90,00 €</b></div>' + "".join(f'<span class="chip azul parte num" style="--i:{i};--x:{x}px">30,00 €</span>' for i, x in enumerate([-117, 0, 117])) + '<div class="negs">' + "".join(f'<div class="cristal neg" style="--i:{i}"><b>{n}</b><span class="num"><span class="a1">{a}</span><span class="a2">{b}</span></span></div>' for i, (n, a, b) in enumerate([("Camisetas", "212,40 €", "242,40 €"), ("Tazas", "88,00 €", "118,00 €"), ("Diseño", "40,00 €", "70,00 €")])) + '</div></div>')

add(slug="captura-en-cola", t='Captura que <span class="resalte">espera</span> y se envía', p="Sin red, la nota queda en cola con su nube tachada; al volver, vuela a la bandeja.",
 snap="1.4s", key=".en-cola (translateY + opacity) + .vuela (translate + scale .3) + .bandeja (scale)", where="Captura rápida (`enqueue` en IndexedDB → `captureItem`) y marca de pendientes en la barra inferior.",
 css="""
.escena{justify-content:flex-start;padding-top:10px}
.arriba{width:100%;display:flex;justify-content:space-between;align-items:center}
.red{position:relative;width:170px;height:34px}
.red .chip{position:absolute;left:0;top:0}
.r1{@A r1 4.8s suave 0s;}.r2{@A r2 4.8s suave 0s;}
@keyframes r1{0%,46%,100%{opacity:1}50%,94%{opacity:0}}
@keyframes r2{0%,46%,100%{opacity:0}50%,94%{opacity:1}}
.band{position:relative;width:52px;height:52px;border-radius:16px;display:grid;place-items:center;color:var(--biburu);@A band46 4.8s muelle 0s;}
@keyframes band46{0%,66%{transform:none}70%{transform:scale(1.18)}78%,100%{transform:none}}
.badge{position:absolute;right:-6px;top:-6px;width:22px;height:22px;border-radius:50%;background:var(--malo);color:#fff;font:700 12px var(--body);display:grid;place-items:center;@A badge 4.8s muelle 0s;}
@keyframes badge{0%,66%{transform:scale(0)}72%,92%{transform:none}98%,100%{transform:scale(0)}}
.entrada{width:100%;display:flex;gap:8px;align-items:center;padding:8px 8px 8px 16px;margin-top:20px}
.entrada span{flex:1;font-size:16px;@A texto46 4.8s suave 0s;}
@keyframes texto46{0%,4%{opacity:0}10%,16%{opacity:1}20%,100%{opacity:0}}
.entrada .tecla{min-height:44px;width:44px;padding:0;display:grid;place-items:center}
.cola{width:100%;margin-top:6px}
.cola .lbl{display:block;margin:4px 4px 8px}
.item{display:flex;align-items:center;gap:12px;padding:14px 16px;@A cola46 4.8s suave 0s;}
.item .nube{color:var(--muted);@A late46 1s ease 0s;}
@keyframes late46{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes cola46{0%,18%{opacity:0;transform:translateY(-40px) scale(.96)}28%,52%{opacity:1;transform:none}68%,100%{opacity:0;transform:translate(130px,-150px) scale(.3)}}
""", body='<div class="arriba"><span class="red"><span class="chip r1">' + ic("wifioff", 16) + 'Sin conexión</span><span class="chip verde r2">' + ic("wifi", 16) + 'Conectado</span></span><span class="cristal band">' + ic("bandeja", 26) + '<i class="badge">1</i></span></div><div class="cristal entrada"><span>Llamar al proveedor de DTF</span><button class="tecla">' + ic("enviar", 20) + '</button></div><div class="cola"><span class="lbl">Pendiente de enviar</span><div class="cristal item"><span class="nube">' + ic("wifioff", 20) + '</span><span>Llamar al proveedor de DTF</span></div></div>')

add(slug="aviso-push", t='El aviso <span class="resalte">llega</span>', p="En la pantalla bloqueada el aviso baja con muelle y el Buru del icono da un saltito.",
 noche=True, snap="0.65s", key=".push (translateY -130 %→0, muelle) + .icono-buru (translateY)", where="Notificaciones push del service worker (`sw.js`): vista previa en Ajustes › Avisos.",
 css="""
.escena{justify-content:flex-start;padding-top:10px}
.hora{text-align:center}
.hora small{font-size:17px;color:var(--muted)}
.hora b{display:block;font:500 86px/1 var(--display);letter-spacing:-.03em;margin-top:4px}
.avisos{position:relative;width:100%;margin-top:28px;height:200px}
.push{position:absolute;left:0;right:0;top:0;padding:14px;display:flex;gap:12px;border-radius:24px}
.push.nueva{z-index:2;@A baja47 4.4s lineal 0s;}
@keyframes baja47{0%,8%{opacity:0;transform:translateY(-140%) scale(.96);animation-timing-function:cubic-bezier(.2,.9,.3,1.15)}22%,84%{opacity:1;transform:none;animation-timing-function:cubic-bezier(.5,0,.9,.4)}94%,100%{opacity:0;transform:translateY(-140%)}}
.push.vieja{top:86px;transform:scale(.94);opacity:.55;@A empuja 4.4s suave 0s;}
@keyframes empuja{0%,10%,92%,100%{transform:translateY(-82px) scale(.94);opacity:.55}22%,84%{transform:scale(.94);opacity:.55}}
.app{width:44px;height:44px;border-radius:12px;display:grid;place-items:center;flex:none;background:linear-gradient(180deg,#e5efff,#bcd5ff);overflow:hidden}
.nueva .app .buru{@A brinca47 4.4s suave 0s;}
@keyframes brinca47{0%,22%,40%,100%{transform:none}28%{transform:translateY(-6px) scale(.95,1.06)}34%{transform:scale(1.08,.92)}}
.push .t{flex:1;font-size:15px}
.push .t b{font-weight:600}
.push .t small{float:right;color:var(--muted);font-size:13px}
.push .t p{margin:2px 0 0;color:var(--muted);font-size:14.5px}
""", body='<div class="hora"><small>lunes, 14 de diciembre</small><b>08:30</b></div><div class="avisos"><div class="cristal push vieja"><span class="app">' + buru(36, lids=False) + '</span><div class="t"><small>7:00</small><b>Noticias de hoy</b><p>8 titulares de tus fuentes.</p></div></div><div class="cristal push nueva"><span class="app">' + buru(38, lids=False) + '</span><div class="t"><small>ahora</small><b>Pedir camiseta blanca L</b><p>Quedan 2 y el mínimo es 5. Tarea para hoy.</p></div></div></div>')

add(slug="publicacion-sale", t='La publicación <span class="resalte">sale</span>', p="A su hora, el avión de papel despega de la tarjeta y la etiqueta pasa a «Publicada».",
 snap="1.2s", key=".avion (translate + rotate + opacity) + .etiqueta (crossfade con scale)", where="Redes › Contenido y Calendario: cuando el cron publica (`processPost`) o con «Publicar ahora».",
 css="""
.post{position:relative;width:100%;padding:14px;display:flex;gap:14px;@A post48 4.4s muelle 0s;}
@keyframes post48{0%,26%{transform:none}30%{transform:scale(.97)}38%,100%{transform:none}}
.mini{width:96px;height:120px;border-radius:14px;flex:none;background:radial-gradient(80% 60% at 30% 20%,#5cc8ff,transparent),linear-gradient(160deg,#3d86ff,#1e3fb2);display:grid;place-items:center;overflow:hidden}
.post .t{flex:1;display:flex;flex-direction:column;gap:8px;min-width:0}
.post b{font-size:17px}
.post p{margin:0;color:var(--muted);font-size:14.5px}
.et{position:relative;height:32px}
.et .chip{position:absolute;left:0;top:0}
.p1{@A p1 4.4s suave 0s;}.p2{@A p2 4.4s muelle 0s;}
.p1 svg{@A aguja 4.4s suave 0s;}
@keyframes aguja{0%,10%{transform:none}26%,100%{transform:rotate(360deg)}}
@keyframes p1{0%,34%,100%{opacity:1;transform:none}40%,92%{opacity:0;transform:scale(.8)}}
@keyframes p2{0%,38%{opacity:0;transform:scale(.6)}46%,92%{opacity:1;transform:none}98%,100%{opacity:0}}
.avion{position:absolute;right:20px;bottom:18px;color:var(--biburu);z-index:3;@A avion 4.4s suave 0s;}
@keyframes avion{0%,26%{opacity:0;transform:scale(.6)}30%{opacity:1;transform:none}56%{opacity:1;transform:translate(70px,-190px) rotate(-18deg) scale(.9)}64%,100%{opacity:0;transform:translate(90px,-240px) rotate(-24deg) scale(.6)}}
.estela{position:absolute;right:46px;bottom:40px;width:120px;height:200px;color:rgb(25 81 252/.35);@A estela 4.4s suave 0s;}
@keyframes estela{0%,30%{opacity:0}40%,58%{opacity:1}72%,100%{opacity:0}}
.cola{width:100%;display:flex;flex-direction:column;gap:10px}
.cola .fila{padding:12px 16px}
""", body='<div class="cristal post"><span class="mini">' + buru(84, lids=False) + '</span><div class="t"><span class="lbl">Instagram · reel</span><b>Nueva colección de invierno</b><p>Hoy · 18:00 · Camisetas</p><div class="et"><span class="chip p1">' + ic("reloj", 15) + 'Programada</span><span class="chip verde p2">' + ic("check", 15, sw=2.4) + 'Publicada</span></div></div><svg class="estela" viewBox="0 0 120 200" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 7" stroke-linecap="round"><path d="M10 190 C40 140 70 90 110 10"/></svg><span class="avion">' + ic("enviar", 30) + '</span></div><div class="cola"><div class="cristal fila"><div class="t">Detrás de las tazas<small>TikTok · mañana 13:00</small></div><span class="chip">' + ic("reloj", 15) + '15/12</span></div><div class="cristal fila"><div class="t">Sorteo de Navidad<small>Instagram · viernes 19:30</small></div><span class="chip">' + ic("reloj", 15) + '18/12</span></div></div>')

add(slug="noticias-abanico", t='Las noticias se <span class="resalte">reparten</span>', p="Llegan apiladas como un mazo y se abren en lista con giros pequeños: el día cabe de un vistazo.",
 noche=True, snap="0.8s", key=".noticia (rotate + translateY por --i desde el mazo)", where="Noticias (`/noticias`): al abrir el resumen del día recién generado.",
 css="""
.mazo{position:relative;width:100%;height:470px}
.nt{position:absolute;left:0;right:0;top:50%;height:132px;margin-top:-66px;padding:14px;display:flex;gap:12px;@A abre49 4.8s suave calc(var(--i)*70ms);}
.nt .img{width:90px;height:100%;border-radius:12px;flex:none;background:var(--g)}
.nt .t{display:flex;flex-direction:column;gap:6px;min-width:0}
.nt b{font-size:16px;line-height:1.25}
.nt small{color:var(--muted);font-size:13px}
@keyframes abre49{0%,10%{transform:rotate(var(--r)) translateY(calc(var(--i)*-6px))}30%,84%{transform:translateY(var(--y))}96%,100%{transform:rotate(var(--r)) translateY(calc(var(--i)*-6px))}}
""", body='<div class="mazo">' + "".join(f'<div class="cristal nt" style="--i:{i};--y:{y}px;--r:{r}deg;--g:{g};z-index:{3-i}"><span class="img"></span><div class="t"><small>{m}</small><b>{tt}</b><small>Nota 4/5 · hace {h} h</small></div></div>' for i, (y, r, g, m, tt, h) in enumerate([
    (-150, 0, "linear-gradient(160deg,#5cc8ff,#1951fc)", "El País · Economía", "La campaña de Navidad adelanta las compras en el pequeño comercio", 2),
    (0, -5, "linear-gradient(160deg,#8fb0ff,#1e3fb2)", "Xataka", "Instagram cambia cómo cuenta las visualizaciones de los reels", 4),
    (150, 4, "linear-gradient(160deg,#bcd5ff,#2875fb)", "Expansión · Pymes", "Verifactu: qué cambia en las facturas de autónomos en 2027", 5)])) + '</div>')

words = "Hoy tienes 3 pedidos sin hacer y 2 tareas con aviso. Ayer entraron 148,00 € y gastaste 32,50 € en envíos. Si apartas 50 € hoy, el viaje a Lisboa llega en febrero.".split(" ")
add(slug="ia-escribe", t='La IA <span class="resalte">escribe</span>', p="Las palabras aparecen de una en una, desenfocadas y subiendo 4 px: se lee mientras llega.",
 snap="0.6s", key=".palabra (opacity + filter blur + translateY, retraso --i · 55 ms)", where="Resumen del día y sugerencia de Inicio (`ai_home_notes`), resumen de Revisión y propuestas de la bandeja.",
 css="""
.res{width:100%;padding:20px}
.quien{display:flex;align-items:center;gap:10px;margin-bottom:12px}
.quien b{font-weight:600}
.quien .buru{flex:none}
.res p{margin:0;font-size:19px;line-height:1.5}
.pal{display:inline-block;@A pal 5.5s suave calc(var(--i)*55ms);}
@keyframes pal{0%{opacity:0;filter:blur(6px);transform:translateY(4px)}6%,86%{opacity:1;filter:none;transform:none}94%,100%{opacity:0;filter:blur(4px)}}
.acciones{display:flex;gap:8px;margin-top:16px;@A acc50 5.5s suave 0s;}
@keyframes acc50{0%,36%{opacity:0;transform:translateY(8px)}44%,86%{opacity:1;transform:none}94%,100%{opacity:0}}
.acciones .chip.azul{padding:10px 16px}
""", body='<div class="cristal res"><div class="quien">' + buru(44, lids=False) + '<div><b>Resumen de hoy</b><br><span class="lbl">Buru · hace un momento</span></div></div><p>' + " ".join(f'<span class="pal" style="--i:{i}">{w}</span>' for i, w in enumerate(words)) + '</p><div class="acciones"><span class="chip azul">Apartar 50 €</span><span class="chip">Ver pedidos</span></div></div>')

assert len(D) == 50, len(D)

def page(i, d):
    n = f"{i:03d}"
    cls = ' class="noche"' if d.get("noche") else ""
    css = expand(BASE + d["css"])
    title = re.sub(r"<[^>]+>", "", d["t"])
    pie = d["key"].split(" ")[0]
    return f'''<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{n} · {title}</title>
<link rel="stylesheet" href="../_compartido/marca.css">
<style>{css}</style></head>
<body{cls} style="--snap:{d.get('snap','0s')}">
<header class="cab"><span class="n num">{n}</span><h1>{d["t"]}</h1><p>{d["p"]}</p></header>
<main class="escena">{d["body"]}</main>
<footer class="pie"><code>{pie}</code> · ?parado congela el fotograma</footer>
<script>if(/parado/.test(location.search))document.documentElement.classList.add("parado")</script>
</body></html>
'''

for f in os.listdir(OUT):
    if re.match(r"^\d{3}-.*\.(html|jpg)$", f): os.remove(os.path.join(OUT, f))
names = []
for i, d in enumerate(D, 1):
    fn = f"{i:03d}-{d['slug']}.html"; names.append((fn, d))
    open(os.path.join(OUT, fn), "w").write(page(i, d))

# Galería
cards = "".join(f'<a class="m" href="{fn}"><span class="v"><iframe src="{fn}" loading="lazy" tabindex="-1" title="{fn}"></iframe></span><span class="et"><b>{fn[:3]}</b> {re.sub(r"<[^>]+>", "", d["t"])}</span></a>' for fn, d in names)
open(os.path.join(OUT, "index.html"), "w").write(f'''<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Microanimaciones · BiBuru</title>
<link rel="stylesheet" href="../_compartido/marca.css">
<style>
body{{padding:28px 16px 48px}}
header{{max-width:1200px;margin:0 auto 22px}}
h1{{font-size:34px}} header p{{color:var(--muted);margin:6px 0 0;max-width:60ch}}
.rej{{max-width:1200px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(176px,1fr));gap:16px}}
.m{{display:flex;flex-direction:column;gap:6px;color:inherit;text-decoration:none}}
.v{{position:relative;display:block;width:100%;aspect-ratio:390/844;border-radius:18px;overflow:hidden;border:1px solid rgb(255 255 255/.7);box-shadow:var(--glass-shadow)}}
.v iframe{{position:absolute;left:0;top:0;width:390px;height:844px;border:0;transform-origin:0 0;transform:scale(var(--k,.45));pointer-events:none}}
.et{{font-size:14px;line-height:1.3}} .et b{{font-family:var(--mono);color:var(--biburu);font-weight:600}}
</style></head><body>
<header><h1>50 <span class="resalte">microanimaciones</span> para BiBuru</h1><p>Todas en bucle a la vez. Pulsa una para verla grande; añade <code>?parado</code> a la dirección para congelarla. Solo transform, opacity y filter.</p></header>
<div class="rej">{cards}</div>
<script>
const fit=()=>document.querySelectorAll(".v").forEach(v=>v.style.setProperty("--k",v.clientWidth/390));
addEventListener("resize",fit);fit();
</script>
</body></html>
''')

# LEEME
lines = ["# Microanimaciones para BiBuru (animaciones-a)", "",
 "50 microanimaciones, cada una en su HTML de 390×844 en bucle sobre el fondo de cristal. `index.html` las enseña todas a la vez.",
 "", "Reglas que cumplen todas: solo `transform`, `opacity` y (en 3 casos) `filter`; nunca `transition: all` ni animar tamaño o posición;",
 "curvas `cubic-bezier(.2,.8,.2,1)` (suave), `cubic-bezier(.34,1.56,.64,1)` (muelle) y `cubic-bezier(.45,0,.55,1)` (seno);",
 "interacciones de 150–600 ms dentro de bucles más largos para que se vean. Con `prefers-reduced-motion` (regla de `marca.css`) queda",
 "el estado final quieto. Cada página acepta `?parado` para congelar el fotograma; la captura sale de un fotograma intermedio gracias a",
 "`--snap` (retraso negativo común a todas las animaciones de la página).", "",
 "Para copiar a la app: las `@keyframes` y la clase indicada están en el `<style>` de cada archivo; los nombres de clase de aquí son",
 "propuestas (no existen aún en `globals.css`).", "",
 "| Nº | Nombre | Idea | Dónde iría en la app | Clase / keyframes clave |", "|---|---|---|---|---|"]
for fn, d in names:
    lines.append(f"| {fn[:3]} | [{re.sub(r'<[^>]+>', '', d['t'])}]({fn}) | {d['p']} | {d['where']} | `{d['key']}` |")
lines += ["", "## Mis 5 favoritas", "",
 "1. **002 Buru parpadea**: una capa de párpado con `scaleY` da vida a la imagen fija sin redibujar a Buru; cuesta casi nada y se nota mucho.",
 "2. **019 La cifra sube contando**: cuentakilómetros solo con `translateY` en columnas de dígitos; cero repintado de texto y encaja con Red Hat Mono.",
 "3. **003 Buru salta al completar**: aplastar-estirar-aterrizar sincronizado con la casilla y la raya: la recompensa justa para tachar.",
 "4. **027 La cápsula que se desliza**: la barra inferior es lo que más se toca; la cápsula con muelle hace que todo parezca una sola pieza de cristal.",
 "5. **031 Tirar para refrescar con Buru**: convierte un gesto técnico en un momento de marca (Buru se estira y rebota mientras carga).",
 "", "## Notas", "",
 "- `_generar.py` regenera las 50 páginas, la galería y este LEEME desde una sola lista (las piezas comunes van inline en cada HTML).",
 "- 007 y 008 tapan los ojos de la imagen con un parche difuminado y dibujan ojos propios: funciona a 220 px; en tamaños pequeños mejor usar solo el párpado (002).",
 "- 025 (inclinación) y 007 (mirar al dedo) en la app dependerían de `deviceorientation` / `pointermove`; aquí se simulan con keyframes."]
open(os.path.join(OUT, "LEEME.md"), "w").write("\n".join(lines) + "\n")
print("ok", len(names))
