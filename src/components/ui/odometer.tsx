import { cn } from "@/lib/utils";

/**
 * Cifra de rodillo (animaciones-a/019, -b/093): cada dígito rueda de 0 a su valor como un cuentakilómetros, con un leve
 * escalón de derecha a izquierda. Solo `transform` (CSS puro: vale en componentes de servidor y sin JS); con reduced-motion
 * se ve la cifra final. Recibe el texto ya formateado («1.486 €», «−12,50 €», «38,2 mil»); los lectores de pantalla leen el texto.
 */
export function Odometer({ value, className }: { value: string; className?: string }) {
  const chars = [...value];
  let fromRight = 0;
  const cols = chars.map((ch, i) => ({ ch, key: i })).reverse().map((c) => ({ ...c, i: /\d/.test(c.ch) ? fromRight++ : -1 })).reverse();
  return (
    <span className={cn("inline-block", className)}>
      <span className="sr-only">{value}</span>
      <span className="odo" aria-hidden>
        {cols.map(({ ch, key, i }) => (/\d/.test(ch)
          ? <span key={key} className="odo-col"><span className="odo-reel" style={{ "--n": Number(ch), "--i": i } as React.CSSProperties}>{DIGITS}</span></span>
          : <span key={key} className="odo-ch" data-ch={ch} />))}
      </span>
    </span>
  );
}

// Los dígitos y signos se pintan con ::before (attr): así innerText / copiar dan solo la cifra limpia del sr-only.
const DIGITS = Array.from({ length: 10 }, (_, d) => <span key={d} data-ch={d} />);
