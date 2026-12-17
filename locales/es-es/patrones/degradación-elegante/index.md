---
title: Degradación elegante
slug: degradación-elegante
category: resilience
kind: pattern
summary: Diseña el sistema para que mantenga funcionando sus funciones más importantes, con calidad o funcionalidades reducidas, cuando partes de él fallan o cuando se queda corto de capacidad.
aliases:
  - Modo degradado
  - Apagón parcial
  - Graceful Degradation
  - Degraded Mode
  - Brownout
tags:
  - fault-tolerance
  - availability
  - overload
  - product-design
related:
  - alternativa-de-respaldo
  - descarte-de-carga
  - interruptor-automático
  - interruptor-de-funcionalidades
  - estabilidad-estática
  - mejora-progresiva
  - monitorización-de-extremos-de-salud
  - objetivo-de-nivel-de-servicio
---
# Degradación elegante

## Resumen

La degradación elegante significa que un sistema pierde capacidades en un orden planificado en lugar de fallar todo a la vez. Cuando una dependencia se rompe o la carga excede la capacidad, el sistema apaga o simplifica sus funcionalidades menos importantes, para que el trabajo central (recibir pedidos, reproducir vídeo, enviar mensajes) siga funcionando. Es una decisión de diseño tomada de antemano, entre ingenieros y personas dueñas del producto, y no una reacción improvisada durante un incidente.

## También conocido como

Modo degradado (degraded mode), modo de funcionalidad reducida. Cuando lo dispara la carga en lugar de un fallo, a menudo se le llama brownout (apagón parcial), por el [término eléctrico](https://en.wikipedia.org/wiki/Brownout_(electricity)) para una reducción deliberada del voltaje que evita un apagón total.

## Intención

Preservar el servicio esencial bajo un fallo parcial o una sobrecarga clasificando las funcionalidades por importancia, definiendo cómo es cada una en una forma reducida, y cambiando entre niveles de servicio de forma deliberada y observable.

## Problema

Un sitio de entradas vende asientos para un concierto popular. La venta abre a las 10:00, y el tráfico sube a veinte veces su nivel normal en un minuto. Cada página hace mucho: sugerencias personalizadas de eventos, un mapa de asientos en vivo, eventos vistos recientemente, una caja de búsqueda con un ranking tolerante a errores tipográficos y un panel de mercancía relacionada. Cada funcionalidad hace consultas a la base de datos y llamadas a servicios.

A las 10:01 se satura el clúster de búsqueda, luego el servicio de recomendaciones, luego la base de datos compartida. Todas las funcionalidades se hacen lentas juntas, porque cada una compite por los mismos recursos. Para las 10:03 nadie puede completar una compra. Las funcionalidades que generan dinero y las que decoran la página fallaron como una sola unidad, porque el sistema no tenía noción de que algunas importan más.

Si el equipo hubiera decidido de antemano que durante una venta el sitio solo necesita las páginas de eventos, el mapa de asientos y el checkout, podría haber apagado todo lo demás a las 10:00 y atendido a tres veces más compradores con el mismo hardware.

## Contexto y fuerzas

- **Las funcionalidades tienen distinto valor.** El checkout es esencial; las recomendaciones son algo bueno de tener. El sistema debería conocer la diferencia.
- **Los fallos son parciales.** En un sistema distribuido, normalmente algún componente está degradado. El comportamiento de todo o nada convierte fallos pequeños en interrupciones totales.
- **La sobrecarga es un fallo de capacidad.** Reducir el coste de cada solicitud puede rescatar un servicio con la misma eficacia que añadir máquinas, y mucho más rápido.
- **Los modos degradados rara vez se usan.** Los caminos de código que rara vez se ejercitan son propensos a errores, así que un plan de degradación que nunca se prueba puede no funcionar.
- **Las personas usuarias lo notan.** Una experiencia degradada debería ser honesta y coherente, no una página con widgets rotos e indicadores de carga que nunca se detienen.
- **Alguien tiene que decidir.** Apagar funcionalidades tiene implicaciones de producto, de ingresos y legales; los ingenieros por sí solos no deberían inventar el orden de prioridad durante un incidente.

## Solución

Trata la degradación como una funcionalidad del sistema con su propio diseño.

1. **Clasifica las funcionalidades.** Clasifica cada capacidad como crítica, importante u opcional, junto con las personas dueñas del producto. Para cada una, define una forma degradada: atendida desde caché, simplificada, hecha de solo lectura, diferida u oculta.
2. **Define niveles de servicio.** Agrupa las formas degradadas en un número pequeño de niveles con nombre, por ejemplo `normal`, `reduced`, `essential` y `emergency`. Cada nivel lista qué funcionalidades están encendidas, simplificadas o apagadas.
3. **Elige los disparadores.** Los niveles cambian de forma automática a partir de señales (latencia, tasa de errores, profundidad de la cola, CPU, salud de las dependencias según los interruptores automáticos) y de forma manual mediante controles de operación, como el [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) usado como [interruptor de emergencia](https://en.wikipedia.org/wiki/Kill_switch).
4. **Haz que las funcionalidades consulten el nivel.** Cada funcionalidad le pregunta a un controlador central si debe ejecutarse, y cómo.
5. **Recupérate con cuidado.** Sube un nivel a la vez, con histéresis, para que el sistema no oscile entre niveles.

Los participantes son:

- **Controlador de degradación**: guarda el nivel actual, evalúa las señales y aplica las anulaciones de las personas operadoras.
- **Señales**: mediciones de salud y de carga que impulsan los cambios automáticos.
- **Políticas de funcionalidad**: reglas por funcionalidad que asignan cada nivel a un comportamiento.
- **Alternativas de respaldo**: los mecanismos por llamada que producen resultados reducidos, descritos en [Alternativa de respaldo](../alternativa-de-respaldo/).
- **Controles de operación**: una forma de forzar un nivel durante incidentes o eventos planificados.

La degradación elegante está por encima de varios otros patrones. Una [Alternativa de respaldo](../alternativa-de-respaldo/) gestiona una llamada fallida; la degradación elegante decide, para todo el sistema, qué funcionalidades pueden reducirse y en qué orden. El [Descarte de carga](../descarte-de-carga/) rechaza solicitudes completas cuando el servicio está sobrecargado; la degradación elegante reduce el coste de cada solicitud para que haya que rechazar menos. La [Mejora progresiva](../mejora-progresiva/) es la contraparte en la interfaz de usuario que parte de una experiencia básica y añade funcionalidades cuando el navegador las admite, mientras que la degradación elegante parte de la experiencia completa y quita funcionalidades cuando el sistema no puede costearlas.

## Estructura

```mermaid
stateDiagram-v2
    [*] --> Normal
    Normal --> Reduced: latency or errors above threshold
    Reduced --> Essential: still above threshold, or dependency down
    Essential --> Emergency: operator override
    Emergency --> Essential: operator releases
    Essential --> Reduced: healthy for 5 minutes
    Reduced --> Normal: healthy for 5 minutes
```

El controlador baja rápido cuando las señales son malas y sube despacio cuando se recuperan. Las funcionalidades leen el nivel actual en cada solicitud. En `normal`, todo se ejecuta. En `reduced`, las funcionalidades opcionales se atienden desde caché o se ocultan. En `essential`, solo se ejecuta el flujo central. En `emergency`, las personas operadoras congelaron el sistema a su huella segura más pequeña, como la navegación de solo lectura más el checkout.

## Ejemplo

El controlador de abajo evalúa unas cuantas señales, baja de inmediato cuando cruzan los umbrales, sube un nivel a la vez después de un periodo tranquilo y respeta una anulación de las personas operadoras.

```typescript
export const LEVELS = ["normal", "reduced", "essential", "emergency"] as const;
export type ServiceLevel = (typeof LEVELS)[number];

export interface HealthSignals {
  p99LatencyMs: number;
  errorRate: number;         // 0..1 over the last minute
  cpuUtilization: number;    // 0..1
  openCircuits: ReadonlySet<string>;
}

export interface DegradationOptions {
  latencyBudgetMs: number;
  errorRateBudget: number;
  cpuBudget: number;
  criticalDependencies: readonly string[];
  recoveryQuietPeriodMs: number;
  onChange?: (from: ServiceLevel, to: ServiceLevel, reason: string) => void;
  now?: () => number;
}

export class DegradationController {
  private level: ServiceLevel = "normal";
  private override: ServiceLevel | undefined;
  private lastBadAt = 0;
  private lastStepUpAt = 0;
  private readonly now: () => number;

  constructor(private readonly options: DegradationOptions) {
    this.now = options.now ?? Date.now;
  }

  get current(): ServiceLevel {
    return this.override ?? this.level;
  }

  atLeast(level: ServiceLevel): boolean {
    return LEVELS.indexOf(this.current) >= LEVELS.indexOf(level);
  }

  setOverride(level: ServiceLevel | undefined, operator: string): void {
    const before = this.current;
    this.override = level;
    if (before !== this.current) this.options.onChange?.(before, this.current, `override by ${operator}`);
  }

  evaluate(signals: HealthSignals): void {
    const target = this.targetFor(signals);
    const now = this.now();
    const currentIndex = LEVELS.indexOf(this.level);
    const targetIndex = LEVELS.indexOf(target.level);

    if (targetIndex > currentIndex) {
      this.lastBadAt = now;
      this.move(target.level, target.reason); // degrade immediately
    } else if (targetIndex < currentIndex) {
      const quiet = now - Math.max(this.lastBadAt, this.lastStepUpAt);
      if (quiet >= this.options.recoveryQuietPeriodMs) {
        this.lastStepUpAt = now;
        this.move(LEVELS[currentIndex - 1], "recovered"); // recover one step at a time
      }
    } else if (targetIndex > 0) {
      this.lastBadAt = now;
    }
  }

  private targetFor(s: HealthSignals): { level: ServiceLevel; reason: string } {
    const o = this.options;
    if (o.criticalDependencies.some((d) => s.openCircuits.has(d))) {
      return { level: "essential", reason: "critical dependency unavailable" };
    }
    const overBudget = [
      s.p99LatencyMs > o.latencyBudgetMs,
      s.errorRate > o.errorRateBudget,
      s.cpuUtilization > o.cpuBudget,
    ].filter(Boolean).length;
    if (overBudget >= 2) return { level: "essential", reason: "multiple budgets exceeded" };
    if (overBudget === 1) return { level: "reduced", reason: "one budget exceeded" };
    return { level: "normal", reason: "healthy" };
  }

  private move(to: ServiceLevel, reason: string): void {
    if (to === this.level) return;
    const before = this.current;
    this.level = to;
    if (before !== this.current) this.options.onChange?.(before, this.current, reason);
  }
}
```

Las funcionalidades consultan al controlador. La página de evento de abajo conserva el mapa de asientos y el botón de compra en cada nivel, atiende sugerencias en caché en `reduced` y quita por completo los paneles opcionales en `essential`.

```typescript
const degradation = new DegradationController({
  latencyBudgetMs: 750,
  errorRateBudget: 0.02,
  cpuBudget: 0.85,
  criticalDependencies: ["inventory", "payments"],
  recoveryQuietPeriodMs: 5 * 60_000,
  onChange: (from, to, reason) => log.warn({ from, to, reason }, "service level changed"),
});

setInterval(async () => degradation.evaluate(await collectSignals()), 5_000);

interface EventPage {
  eventId: string;
  seatMap: SeatMap;
  suggestions: EventSummary[] | null;
  merchandise: Product[] | null;
  notice?: string;
}

async function renderEventPage(eventId: string, userId: string): Promise<EventPage> {
  const seatMap = await inventory.seatMap(eventId); // critical at every level

  let suggestions: EventSummary[] | null = null;
  if (!degradation.atLeast("reduced")) suggestions = await recommender.forUser(userId, eventId);
  else if (!degradation.atLeast("essential")) suggestions = await suggestionCache.popular(eventId);

  const merchandise = degradation.atLeast("reduced") ? null : await merch.forEvent(eventId);

  return {
    eventId,
    seatMap,
    suggestions,
    merchandise,
    notice: degradation.atLeast("essential")
      ? "We are experiencing very high demand. Some features are temporarily unavailable."
      : undefined,
  };
}

// During an incident or a planned on-sale, operators can force a level.
degradation.setOverride("essential", "on-call: concert on-sale 10:00");

interface SeatMap { sections: unknown[] }
interface EventSummary { id: string; title: string }
interface Product { sku: string; name: string }
declare const inventory: { seatMap(eventId: string): Promise<SeatMap> };
declare const recommender: { forUser(userId: string, eventId: string): Promise<EventSummary[]> };
declare const suggestionCache: { popular(eventId: string): Promise<EventSummary[]> };
declare const merch: { forEvent(eventId: string): Promise<Product[]> };
declare function collectSignals(): Promise<HealthSignals>;
declare const log: { warn(fields: object, message: string): void };
```

La página degradada es coherente: muestra un aviso claro, las funcionalidades restantes funcionan por completo y nada espera a un servicio que el sistema ya decidió saltarse. Saltarse por completo las llamadas, en lugar de hacerlas y descartar los resultados, es lo que libera capacidad para el checkout.

## Cuándo usarlo

- Tu producto tiene funcionalidades de importancia claramente distinta que comparten infraestructura.
- Los picos de tráfico son predecibles (ventas, lanzamientos, transmisiones) o impredecibles pero sobrevivibles con menos trabajo por solicitud.
- Varias dependencias son opcionales y pueden fallar sin volver inútil el flujo central.
- Operas servicios de cara a las personas usuarias con metas de disponibilidad, como un [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/), que se miden sobre el recorrido central.
- Las personas operadoras necesitan una palanca rápida y segura durante los incidentes que sea menos drástica que una página de interrupción total.

## Cuándo no usarlo

- Cuando cada función es esencial y una respuesta parcial es incorrecta, como en un sistema de compensación de pagos o un controlador de seguridad; ahí, falla con claridad o conmuta a otro sitio.
- Cuando un modo reducido violaría obligaciones legales, contractuales o de seguridad, como saltarse las revisiones de fraude o el registro de auditoría para ahorrar capacidad.
- En sistemas pequeños con una o dos funcionalidades, donde una [Alternativa de respaldo](../alternativa-de-respaldo/) en la única dependencia opcional basta y un controlador de niveles es una carga extra.
- Cuando el equipo no puede probar ni ensayar los modos degradados. Un plan de degradación sin probar puede fallar peor que no tener plan.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Mantiene disponible la función central del negocio ante fallos y sobrecargas | Requiere decisiones de producto y un acuerdo continuo sobre las prioridades |
| Libera capacidad mucho más rápido que escalar horizontalmente | Los modos degradados son caminos de código que necesitan pruebas, simulacros y mantenimiento |
| Les da a las personas operadoras una palanca segura y ensayada durante los incidentes | Las personas usuarias ven un producto menor, lo que puede costar participación o ingresos |
| Hace explícitas y visibles las prioridades de las funcionalidades | Los disparadores automáticos pueden oscilar o degradar sin necesidad si están mal ajustados |
| Contiene los fallos parciales en lugar de amplificarlas | Las interacciones entre niveles y funcionalidades pueden ser difíciles de razonar |

La tensión central está entre la riqueza y la resiliencia. Cada funcionalidad que puedes apagar es una funcionalidad que debe funcionar en dos modos, y cada nivel que añades es un estado más que probar. Mantén pequeño el número de niveles, clasifica las funcionalidades con las personas dueñas del producto antes del incidente y no durante él, y ensaya las transiciones. Un plan de degradación que se ejercitó en un [Día de simulacro](../día-de-simulacro/) vale mucho más que uno elaborado que solo existe en un documento de diseño.

## Notas de implementación

- **Sáltate el trabajo, no lo descartes.** El beneficio de capacidad viene de no hacer la llamada. Una funcionalidad que se ejecuta y luego oculta su resultado no ahorra nada.
- **Añade histéresis.** Degrada rápido y recupérate despacio, un nivel a la vez, con un periodo tranquilo entre pasos.
- **Expón el nivel.** Publícalo como métrica, inclúyelo en los detalles de la [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/) y alerta cuando cambie. No marques la instancia como no sana solo porque está degradada; ese es el punto de degradar.
- **Decide el alcance.** Los niveles pueden ser por instancia, por región o globales. Los niveles globales necesitan un almacén de configuración compartido, y aun así deberían recurrir a un valor predeterminado local seguro cuando ese almacén es inalcanzable, que es la [Estabilidad estática](../estabilidad-estática/) aplicada al propio controlador.
- **Prefiere los sustitutos en caché y estáticos.** Las formas degradadas deberían depender de menos infraestructura, no de más.
- **Ensaya.** Fuerza cada nivel en staging y en producción durante ventanas de poco tráfico, y confirma que la página sea coherente y que los ahorros sean reales.

## Usos conocidos

- El libro de SRE de Google describe atender resultados degradados, como buscar en una porción más pequeña de un índice o usar datos en caché, como respuesta a la sobrecarga.
- Netflix diseña sus servicios para que la personalización y otras funcionalidades no esenciales puedan fallar sin detener la reproducción, usando alternativas de respaldo e interruptores automáticos.
- El AWS Well-Architected Framework recomienda convertir las dependencias duras en dependencias suaves mediante la degradación elegante.
- El Azure Well-Architected Framework de Microsoft incluye la degradación elegante entre sus estrategias de autopreservación para la fiabilidad.
- Muchos sitios de comercio y de entradas ejecutan modos «lite» planificados durante los eventos de venta pico, apagando funcionalidades no esenciales mediante feature flags.

## Patrones relacionados

- [Alternativa de respaldo](../alternativa-de-respaldo/): el mecanismo por llamada que produce resultados reducidos para funcionalidades individuales.
- [Descarte de carga](../descarte-de-carga/): rechaza solicitudes completas cuando reducir su coste no basta.
- [Interruptor automático](../interruptor-automático/): detecta las dependencias que fallan y proporciona una señal para cambiar de nivel.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): el mecanismo que usan las personas operadoras para apagar funcionalidades rápido.
- [Estabilidad estática](../estabilidad-estática/): sigue funcionando con el estado existente cuando fallan los sistemas de control.
- [Mejora progresiva](../mejora-progresiva/): la contraparte en la interfaz de usuario que construye a partir de una experiencia básica.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): notifica el estado degradado sin sacar la instancia de servicio.
- [Objetivo de nivel de servicio](../objetivo-de-nivel-de-servicio/): define qué recorridos deben mantenerse disponibles, lo que guía el orden de prioridad.

## Referencias y lecturas adicionales

- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 22, «Addressing Cascading Failures». <https://sre.google/sre-book/addressing-cascading-failures/>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 21, «Handling Overload». <https://sre.google/sre-book/handling-overload/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara y Stephen Thorne (editores), *The Site Reliability Workbook*, O'Reilly, 2018, capítulo 11, «Managing Load». <https://sre.google/workbook/managing-load/>
- AWS Well-Architected Framework, Reliability Pillar, «REL05-BP01 Implement graceful degradation to transform applicable hard dependencies into soft dependencies». <https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_mitigate_interaction_failure_graceful_degradation.html>
- Microsoft, «Architecture strategies for self-healing and self-preservation», Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/reliability/self-preservation>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Jacob Gabrielson, «Avoiding fallback in distributed systems», Amazon Builders' Library. <https://aws.amazon.com/builders-library/avoiding-fallback-in-distributed-systems/>
- Wikipedia, «Fault tolerance». <https://en.wikipedia.org/wiki/Fault_tolerance>
