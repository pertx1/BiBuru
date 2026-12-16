import Link from "next/link";

export const metadata = { title: "Condiciones de uso" };

/** Página pública (la piden Meta y TikTok al registrar la app). */
export default function TerminosPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 text-sm leading-relaxed">
      <h1 className="mb-1 text-2xl font-semibold">Condiciones de uso de BiBuru</h1>
      <p className="mb-6 text-muted">Última actualización: 17 de diciembre de 2026</p>
      <section className="flex flex-col gap-4">
        <p>BiBuru es una app para ganar dinero en redes: tus pedidos, tu contenido y tu dinero en un sitio, con una ruta paso a paso si empiezas de cero. Al usarla aceptas estas condiciones.</p>
        <ul className="list-disc pl-5">
          <li>Solo pueden usarla las personas con cuenta. Cada persona es responsable de lo que apunta y de lo que publica desde ella.</li>
          <li>Las publicaciones en Instagram y TikTok se hacen en tus propias cuentas y siguiendo las normas de esas plataformas.</li>
          <li>El servicio se ofrece tal cual, sin garantías. Puede cambiar o dejar de estar disponible.</li>
          <li>Puedes dejar de usarlo y borrar tu cuenta cuando quieras.</li>
        </ul>
      </section>
      <section id="estudio" className="mt-8 flex scroll-mt-6 flex-col gap-3">
        <h2 className="text-lg font-semibold">Estudio IA (imágenes y vídeos con IA)</h2>
        <ul className="list-disc pl-5">
          <li>Las imágenes y los vídeos los genera un proveedor externo de modelos de IA (fal.ai) a partir de lo que escribes y, si la subes, de tu foto de partida.</li>
          <li>Uso permitido: contenido para tus redes y tu negocio. No se permite contenido sexual o desnudos, nada con menores, violencia gráfica ni autolesiones, ni suplantar o imitar a personas reales. Las peticiones que lo intenten se rechazan sin gastar créditos y el proveedor aplica además su propio filtro.</li>
          <li>Solo puedes subir fotos tuyas o de personas que te hayan dado permiso; lo confirmas con una casilla y queda registrado. Nunca fotos de menores.</li>
          <li>Eres responsable de lo que generes y publiques. Cuando lo publiques, indica que es contenido generado con IA si la red lo pide; la app lo marca como «Generado con IA» al descargarlo o pasarlo a una publicación.</li>
          <li>Los créditos se compran por recarga (pago único, IVA incluido) y no caducan. No se reembolsan, salvo que una generación falle o la rechace el filtro: entonces los créditos de esa generación vuelven solos a tu saldo.</li>
          <li>Lo generado se guarda 30 días en tu cuenta; después se borra. Descárgalo si lo quieres conservar.</li>
          <li>Los precios en créditos de cada modelo pueden cambiar si cambia el precio del proveedor; siempre verás el coste antes de generar.</li>
        </ul>
      </section>
      <p className="mt-8"><Link href="/privacidad" className="text-accent underline">Política de privacidad</Link></p>
    </main>
  );
}
