import { describe, expect, it } from "vitest";
import {
  blockedRedirect, defaultTabsFor, featuresFor, filterLayout, hiddenWidgetGroups, isSectionActive, moreFor, searchKindAllowed, sectionsFor, sidebarFor, SIMPLE_TABS, visibleTabs, widgetAllowed,
} from "./features";
import { DEFAULT_LAYOUT } from "./home/layout";
import { DEFAULT_TABS, moreSections, SECTIONS } from "./home/nav";

const owner = featuresFor({ owner: true });
const other = featuresFor({ owner: false });

describe("featuresFor", () => {
  it("el dueño lo tiene todo y la barra de siempre", () => {
    expect(owner).toMatchObject({ news: true, favorites: true, iphoneWidgets: true, claude: true, projects: true, production: true, ownerTools: true, ruta: false, learn: false, simpleNav: false });
  });
  it("las demás cuentas: sin Noticias, Favoritos, widgets de iPhone, Claude, Proyectos ni herramientas del dueño", () => {
    expect(other).toMatchObject({ news: false, favorites: false, iphoneWidgets: false, claude: false, projects: false, production: false, ownerTools: false, ruta: true, learn: true, simpleNav: true });
  });
});

describe("el dueño no ve ningún cambio", () => {
  it("mismas secciones, mismos nombres y sin «Crear»", () => {
    const s = sectionsFor(owner);
    expect(s.map((x) => x.key)).toEqual(SECTIONS.filter((x) => x.key !== "crear" && x.key !== "ruta" && x.key !== "aprender").map((x) => x.key));
    expect(s.every((x) => x.label === SECTIONS.find((y) => y.key === x.key)!.label && x.match.length === 1 && !x.icon)).toBe(true);
  });
  it("misma barra por defecto, misma barra guardada y mismo «Más»", () => {
    expect(defaultTabsFor(owner)).toEqual(DEFAULT_TABS);
    expect(visibleTabs(null, owner, 5)).toEqual(DEFAULT_TABS);
    expect(visibleTabs(["noticias", "favoritos", "proyectos"], owner, 5)).toEqual(["noticias", "favoritos", "proyectos"]);
    for (const tabs of [DEFAULT_TABS, ["tareas", "negocios"], ["ajustes"]] as const) {
      expect(moreFor([...tabs], owner).map((s) => s.key)).toEqual(moreSections([...tabs]).filter((s) => s.key !== "ruta" && s.key !== "aprender").map((s) => s.key));
    }
  });
  it("misma barra lateral, en el mismo orden", () => {
    const side = sidebarFor(owner);
    expect(side.secondary).toEqual([]);
    expect(side.primary.map((s) => s.label)).toEqual(["Inicio", "Asistente", "Bandeja", "Tareas", "Calendario", "Negocios", "Proyectos", "Noticias", "Redes", "Ahorro", "Notas", "Favoritos", "Ajustes"]);
  });
  it("ninguna ruta bloqueada, todos los widgets y el buscador entero", () => {
    for (const p of ["/noticias", "/proyectos/abc", "/api/google/connect", "/"]) expect(blockedRedirect(p, owner)).toBeNull();
    expect(hiddenWidgetGroups(owner)).toEqual(["ruta"]);
    expect(filterLayout(DEFAULT_LAYOUT, owner)).toEqual(DEFAULT_LAYOUT);
    expect(widgetAllowed("ruta", owner)).toBe(false); // Ruta no es para el dueño: ni widget ni sección
    expect(sectionsFor(owner).map((s) => s.key)).not.toContain("ruta");
    expect(sectionsFor(owner).map((s) => s.key)).not.toContain("aprender"); // Aprender tampoco: ni sección ni «Más»
    expect(searchKindAllowed("video", owner)).toBe(true);
  });
});

describe("cuentas que no son del dueño", () => {
  it("sin Noticias, Favoritos ni Proyectos; Negocios se llama «Vender» y existe «Crear»", () => {
    const s = sectionsFor(other);
    const keys = s.map((x) => x.key);
    expect(keys).not.toContain("noticias");
    expect(keys).not.toContain("favoritos");
    expect(keys).not.toContain("proyectos");
    expect(s.find((x) => x.key === "negocios")).toMatchObject({ label: "Vender", href: "/negocios", icon: "store" });
    expect(s.find((x) => x.key === "crear")).toMatchObject({ label: "Crear", href: "/redes", match: ["/redes", "/calendario", "/bio", "/ofertas"] });
  });
  it("barra simple de 5 + «Más», sin pisar lo elegido (solo se quita lo que no tiene)", () => {
    expect(SIMPLE_TABS).toEqual(["inicio", "negocios", "crear", "tareas", "ruta"]);
    expect(visibleTabs(null, other, 5)).toEqual(SIMPLE_TABS);
    // Con el botón + caben 4: Ruta (la última) pasa a «Más».
    expect(visibleTabs(null, other, 4)).toEqual(["inicio", "negocios", "crear", "tareas"]);
    expect(moreFor(visibleTabs(null, other, 4), other).map((s) => s.key)).toContain("ruta");
    // Aprender: en «Más» y en la barra lateral; se puede poner en la barra inferior.
    expect(moreFor(visibleTabs(null, other, 5), other).map((s) => s.key)).toContain("aprender");
    expect(visibleTabs(["inicio", "aprender"], other, 5)).toEqual(["inicio", "aprender"]);
    expect(visibleTabs(["inicio", "aprender"], featuresFor({ owner: true }), 5)).toEqual(["inicio"]);
    expect(visibleTabs(["inicio", "noticias", "redes", "notas"], other, 5)).toEqual(["inicio", "redes", "notas"]);
    expect(visibleTabs(["noticias", "favoritos"], other, 5)).toEqual(SIMPLE_TABS);
  });
  it("«Crear» cuenta como activa en Redes y en Calendario", () => {
    const crear = sectionsFor(other).find((x) => x.key === "crear")!;
    expect(isSectionActive("/redes", crear)).toBe(true);
    expect(isSectionActive("/calendario", crear)).toBe(true);
    expect(isSectionActive("/redes/publicar", crear)).toBe(true);
    expect(isSectionActive("/tareas", crear)).toBe(false);
  });
  it("«Más» no repite lo que ya va dentro de Crear y lleva siempre Ajustes", () => {
    const more = moreFor(SIMPLE_TABS, other).map((s) => s.key);
    expect(more).not.toContain("redes");
    expect(more).not.toContain("calendario");
    expect(more).not.toContain("crear");
    expect(more).not.toContain("noticias");
    expect(more).toContain("ajustes");
    expect(more).toContain("notas");
  });
  it("barra lateral simplificada: Inicio · Vender · Crear · Tareas · Ruta y el resto aparte", () => {
    const side = sidebarFor(other);
    expect(side.primary.map((s) => s.label)).toEqual(["Inicio", "Vender", "Crear", "Tareas", "Ruta"]);
    expect(side.secondary.map((s) => s.key)).toEqual(["aprender", "estudio", "bandeja", "notas", "ahorro", "chat", "ajustes"]);
  });
  it("sus URLs van a Inicio (o a Ajustes la conexión de Google)", () => {
    expect(blockedRedirect("/noticias", other)).toBe("/");
    expect(blockedRedirect("/favoritos", other)).toBe("/");
    expect(blockedRedirect("/proyectos/123", other)).toBe("/");
    expect(blockedRedirect("/api/google/connect", other)).toBe("/ajustes");
    expect(blockedRedirect("/noticiasx", other)).toBeNull();
    expect(blockedRedirect("/tareas", other)).toBeNull();
    expect(blockedRedirect("/redes", other)).toBeNull();
  });
  it("Inicio y buscador sin Noticias ni vídeos", () => {
    expect(hiddenWidgetGroups(other).sort()).toEqual(["favoritos", "noticias"]);
    expect(widgetAllowed("news-today", other)).toBe(false);
    expect(widgetAllowed("videos-to-watch", other)).toBe(false);
    expect(widgetAllowed("tasks-today", other)).toBe(true);
    expect(widgetAllowed("ruta", other)).toBe(true);
    expect(widgetAllowed("no-existe", other)).toBe(false);
    const types = filterLayout(DEFAULT_LAYOUT, other).map((w) => w.type);
    expect(types).not.toContain("news-today");
    expect(types).not.toContain("videos-to-watch");
    expect(types).toContain("finance-summary");
    expect(searchKindAllowed("video", other)).toBe(false);
    expect(searchKindAllowed("note", other)).toBe(true);
  });
});

describe("Estudio IA", () => {
  const owner = featuresFor({ owner: true });
  const other = featuresFor({ owner: false });
  it("lo tienen todas las cuentas (bandera `studio`)", () => {
    expect(owner.studio).toBe(true);
    expect(other.studio).toBe(true);
    expect(blockedRedirect("/estudio", owner)).toBeNull();
    expect(blockedRedirect("/estudio", other)).toBeNull();
  });
  it("el dueño: solo en «Más»; su barra y su barra lateral no cambian", () => {
    expect(defaultTabsFor(owner)).toEqual(DEFAULT_TABS);
    expect(sidebarFor(owner).primary.map((s) => s.key)).not.toContain("estudio");
    expect(moreFor(visibleTabs(null, owner, 5), owner).map((s) => s.key)).toContain("estudio");
    expect(blockedRedirect("/estudio/admin", owner)).toBeNull();
  });
  it("las demás cuentas: en «Más» y en la barra lateral (además de la pestaña de Crear); sin la administración", () => {
    expect(visibleTabs(null, other, 5)).toEqual(SIMPLE_TABS);
    expect(moreFor(visibleTabs(null, other, 5), other).map((s) => s.key)).toContain("estudio");
    expect(sidebarFor(other).secondary.map((s) => s.key)).toContain("estudio");
    expect(blockedRedirect("/estudio/admin", other)).toBe("/estudio");
  });
});
