---
title: Estabilidad estática
slug: estabilidad-estática
category: resilience
kind: pattern
summary: Diseña un sistema para que, cuando falle una dependencia, siga haciendo exactamente lo que ya estaba haciendo, sin necesidad de hacer cambios, llamar a un plano de control o pasar a un modo especial de recuperación.
aliases:
  - Diseño estáticamente estable
  - Static Stability
  - Statically Stable Design
tags:
  - availability
  - cloud
  - control-plane
  - fault-isolation
related:
  - degradación-elegante
  - alternativa-de-respaldo
  - conmutación-por-error
  - estado-estable
  - arquitectura-basada-en-celdas
  - mamparo
  - caché-lateral
  - configuración-externalizada
---
# Estabilidad estática

## Resumen

Un sistema estáticamente estable sigue funcionando con normalidad cuando una de sus dependencias falla, sin necesidad de cambiar nada para arreglárselas. La capacidad ya está aprovisionada, la configuración ya es local y nada en el camino de las solicitudes espera a la parte que falló. El comportamiento en el momento de la falla es el mismo que el comportamiento de todos los días, así que no hay un camino de recuperación que rara vez se ejercite y que pueda sorprenderte a la mitad de un incidente.

## También conocido como

Diseño estáticamente estable (statically stable design). El término viene de Amazon Web Services, donde se usa en la Amazon Builders' Library y en el AWS Well-Architected Framework (buena práctica REL11-BP05, «Use static stability to prevent bimodal behavior»).

## Intención

Eliminar la necesidad de *actuar* durante una falla. Lo que sea que el sistema tendría que hacer para sobrevivir a una interrupción (agregar capacidad, obtener configuración, elegir un camino nuevo), hazlo de antemano, de forma continua, para que la interrupción no lo requiera.

## Problema

Un servicio de preparación de pedidos de pedidos decide qué almacén envía cada pedido. Las reglas viven en un servicio de configuración: las regiones se asignan a almacenes, los almacenes tienen horas de corte, algunos están deshabilitados temporalmente. Cada instancia de preparación de pedidos le pide al servicio de configuración las reglas de enrutamiento al arrancar y las guarda en caché durante cinco minutos.

Dos cosas salen mal la misma tarde. Primero, el servicio de configuración tiene un mal despliegue y empieza a devolver errores. La caché de cada instancia de preparación de pedidos expira en cinco minutos, cada consulta se convierte en una llamada remota fallida y el enrutamiento de pedidos se detiene. Segundo, una [zona de disponibilidad](https://en.wikipedia.org/wiki/Availability_zone) (un centro de datos aislado dentro de una región de la nube) se cae, llevándose un tercio de la flota de preparación de pedidos. El grupo de autoescalado intenta lanzar instancias de reemplazo en las zonas restantes, pero la API de lanzamiento de instancias del proveedor de la nube está bajo una carga pesada por cada otro cliente que hace lo mismo, y las instancias nuevas tardan cuarenta minutos en aparecer. Cuando por fin arrancan, no pueden iniciar, porque el arranque requiere el servicio de configuración.

En ambos casos, el sistema tenía un plan para la falla, y el plan requería hacer algo en el peor momento posible: llamar a una dependencia que también estaba deteriorada, o aprovisionar capacidad mientras todos los demás aprovisionaban capacidad. El camino de recuperación era un modo de operación distinto del camino de todos los días, y fue el que se rompió.

## Contexto y fuerzas

- **Los planos de control están menos disponibles que los planos de datos.** Los sistemas que crean, configuran y escalan recursos (el [plano de control](https://en.wikipedia.org/wiki/Control_plane)) son más complejos y cambian con más frecuencia que los sistemas que atienden el tráfico (el plano de datos). También son los sistemas a los que todos recurren durante un incidente.
- **Las acciones de recuperación están correlacionadas.** Cuando una zona falla, cada inquilino que está en ella reacciona a la vez. La capacidad que planeas adquirir de forma reactiva puede no estar ahí.
- **Los caminos de código que rara vez se usan no están probados.** Una alternativa de respaldo que se ejecuta una vez al año no se ha ejercitado bajo carga real, con datos reales, con la versión actual del código.
- **El comportamiento bimodal es peligroso.** Un sistema que se comporta de una forma normalmente y de otra bajo estrés puede caer en el segundo modo y amplificar la falla original.
- **Aprovisionar de antemano cuesta dinero.** Mantener suficiente capacidad inactiva para perder una zona, o copiar un conjunto de datos completo a cada instancia, es un gasto real.
- **Lo desactualizado a menudo está bien.** Para muchas decisiones, la configuración de hace diez minutos es mucho mejor que no tener configuración en absoluto.

## Solución

Identifica cada dependencia cuya falla forzaría a tu sistema a cambiar lo que está haciendo, y arregla las cosas para que el cambio sea innecesario. Tres técnicas hacen la mayor parte del trabajo.

- **Aprovisiona de antemano para la falla que esperas.** Si te ejecutas en tres zonas y quieres sobrevivir a perder una, ejecuta suficiente capacidad en cada zona para que dos zonas puedan cargar con toda la carga: el 50 por ciento del pico por zona, o el 150 por ciento en total. No dependas del autoescalado ni de una llamada al plano de control para compensar la diferencia.
- **Mantén el plano de datos independiente del plano de control.** Empuja la configuración y el estado a los componentes que atienden, guarda localmente la última copia buena conocida (en memoria y en disco) y atiende desde ella. Una interrupción del plano de control entonces significa «no hay cambios por un rato», no «no hay servicio».
- **Prefiere activo-activo a activo-en espera.** Si cada réplica ya está atendiendo tráfico, perder una es un cambio de carga, no un cambio de modo. Una réplica en espera que debe promoverse, calentarse o reconfigurarse durante una interrupción es un camino de recuperación que puede fallar.

Los participantes son:

- **Plano de datos**: los componentes que atienden las solicitudes. Deben poder seguir atendiendo usando solo el estado local.
- **Plano de control**: los componentes que cambian el plano de datos (despliegues, escalado, configuración). Su falla debería congelar el sistema en su lugar, no detenerlo.
- **Último estado bueno conocido**: una copia local completa y validada de lo que necesita el plano de datos, refrescada continuamente y persistida entre reinicios.
- **Margen aprovisionado de antemano**: capacidad guardada en reserva para que perder un dominio de falla no necesite recursos nuevos.

Es fácil confundir la estabilidad estática con sus vecinos. La [Alternativa de respaldo](../alternativa-de-respaldo/) y la [Degradación elegante](../degradación-elegante/) cambian a un comportamiento distinto cuando algo falla; la estabilidad estática intenta asegurar que no haya nada a qué cambiar. La [Conmutación por error](../conmutación-por-error/) mueve el tráfico a una réplica en espera en el momento de la falla; la estabilidad estática prefiere que esa réplica ya estuviera atendiendo. El [Estado estable](../estado-estable/), de *Release It!* de Michael Nygard, trata de ejecutarse indefinidamente sin intervención humana (purgar registros, acotar cachés), una meta relacionada pero distinta. Y una caché del patrón [Caché lateral](../caché-lateral/) que obtiene los datos ante un fallo de caché sigue dependiendo de la fuente en el momento de la falla; una copia estáticamente estable contiene el conjunto de datos completo.

## Estructura

```mermaid
flowchart TB
    subgraph CP[Control plane]
        Cfg[Routing config service]
    end
    subgraph AZ1[Zone A: 50% of peak]
        F1[Fulfillment instances] --- S1[(Local snapshot)]
    end
    subgraph AZ2[Zone B: 50% of peak]
        F2[Fulfillment instances] --- S2[(Local snapshot)]
    end
    subgraph AZ3[Zone C: 50% of peak]
        F3[Fulfillment instances] --- S3[(Local snapshot)]
    end
    Cfg -. "periodic full snapshot (async)" .-> F1
    Cfg -. "periodic full snapshot (async)" .-> F2
    Cfg -. "periodic full snapshot (async)" .-> F3
    LB[Load balancer] --> F1
    LB --> F2
    LB --> F3
```

Las solicitudes fluyen del balanceador de carga a las instancias de preparación de pedidos en las tres zonas, y cada instancia responde desde su instantánea local. El servicio de configuración empuja o atiende instantáneas completas en segundo plano; si falla, las líneas punteadas se quedan en silencio y nada en el camino de las solicitudes lo nota. Si una zona falla, las dos restantes ya tienen suficiente capacidad para toda la carga, así que no hay que lanzar nada.

## Ejemplo

Este componente en TypeScript guarda las reglas de enrutamiento del servicio de preparación de pedidos. El camino de las solicitudes (`warehousesFor`) es síncrono y puramente local. Los refrescos ocurren en segundo plano, obtienen la instantánea completa cada vez (una forma de trabajo constante que se comporta igual si cambió una regla o ninguna), validan antes de adoptarla y la persisten en disco para que una instancia reiniciada pueda atender aunque el servicio de configuración esté caído.

```typescript
import { readFile, rename, writeFile } from "node:fs/promises";

export interface RoutingSnapshot {
  version: number;
  generatedAt: string;
  routes: Record<string, string[]>; // region -> warehouse IDs in preference order
}

function isRoutingSnapshot(value: unknown): value is RoutingSnapshot {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Partial<RoutingSnapshot>;
  return (
    typeof v.version === "number" &&
    typeof v.generatedAt === "string" &&
    typeof v.routes === "object" && v.routes !== null &&
    Object.values(v.routes).every((ids) => Array.isArray(ids) && ids.every((id) => typeof id === "string"))
  );
}

export interface StableRoutingOptions {
  fetchSnapshot: (signal: AbortSignal) => Promise<unknown>;
  cachePath: string;
  refreshIntervalMs: number;
  fetchTimeoutMs: number;
  minRegions: number; // refuse snapshots that look truncated
}

export class StableRoutingTable {
  private snapshot: RoutingSnapshot | undefined;
  private lastSuccessfulRefresh = 0;

  constructor(private readonly options: StableRoutingOptions) {}

  /** Loads the last known good copy, then tries the control plane once. */
  async initialize(): Promise<void> {
    this.snapshot = await this.loadFromDisk();
    await this.refresh();
    if (!this.snapshot) throw new Error("no routing snapshot on disk or from the config service");
  }

  /** Background refresh; failures leave the current snapshot in place. */
  startRefreshing(signal: AbortSignal): void {
    const timer = setInterval(() => void this.refresh(), this.options.refreshIntervalMs);
    signal.addEventListener("abort", () => clearInterval(timer), { once: true });
  }

  /** The data plane: local, synchronous, never calls the control plane. */
  warehousesFor(region: string): readonly string[] {
    if (!this.snapshot) throw new Error("routing table not initialized");
    return this.snapshot.routes[region] ?? this.snapshot.routes["default"] ?? [];
  }

  get stalenessMs(): number {
    return Date.now() - this.lastSuccessfulRefresh;
  }

  private async refresh(): Promise<void> {
    try {
      const candidate = await this.options.fetchSnapshot(AbortSignal.timeout(this.options.fetchTimeoutMs));
      if (!isRoutingSnapshot(candidate)) throw new Error("malformed routing snapshot");
      if (Object.keys(candidate.routes).length < this.options.minRegions) {
        throw new Error(`snapshot has only ${Object.keys(candidate.routes).length} regions`);
      }
      if (this.snapshot && candidate.version < this.snapshot.version) return; // never move backward
      this.snapshot = candidate;
      this.lastSuccessfulRefresh = Date.now();
      await this.saveToDisk(candidate);
    } catch (error) {
      console.warn("routing refresh failed; keeping last known good snapshot", error);
    }
  }

  private async loadFromDisk(): Promise<RoutingSnapshot | undefined> {
    try {
      const parsed: unknown = JSON.parse(await readFile(this.options.cachePath, "utf8"));
      return isRoutingSnapshot(parsed) ? parsed : undefined;
    } catch {
      return undefined;
    }
  }

  private async saveToDisk(snapshot: RoutingSnapshot): Promise<void> {
    const temporary = `${this.options.cachePath}.tmp`;
    await writeFile(temporary, JSON.stringify(snapshot));
    await rename(temporary, this.options.cachePath); // atomic replace
  }
}
```

La mitad de capacidad del patrón es aritmética, y vale la pena codificarla para que nadie «optimice» el margen hasta desaparecerlo en una revisión de costos.

```typescript
/** Instances needed per zone so that losing some zones still leaves enough for peak load. */
export function instancesPerZone(peakRps: number, rpsPerInstance: number, zones: number, zonesLost = 1): number {
  if (zones <= zonesLost) throw new Error("cannot survive losing every zone");
  const totalNeeded = Math.ceil(peakRps / rpsPerInstance);
  return Math.ceil(totalNeeded / (zones - zonesLost));
}

// 3,000 requests/s at peak, 100 per instance, 3 zones: 15 per zone (45 total, 150%).
const perZone = instancesPerZone(3_000, 100, 3);
```

Usar la tabla de enrutamiento en el servicio de preparación de pedidos se ve así. Fíjate en que el manejador de solicitudes no tiene ningún `await` sobre nada que pertenezca al plano de control.

```typescript
interface Order { id: string; shippingRegion: string }
declare function reserveAt(warehouseId: string, order: Order): Promise<boolean>;
declare function recordMetric(name: string, value: number): void;

const routing = new StableRoutingTable({
  fetchSnapshot: async (signal) => (await fetch("https://config.internal/routing/v1/snapshot", { signal })).json(),
  cachePath: "/var/lib/fulfillment/routing.json",
  refreshIntervalMs: 30_000,
  fetchTimeoutMs: 5_000,
  minRegions: 20,
});

await routing.initialize();
const stop = new AbortController();
routing.startRefreshing(stop.signal);
setInterval(() => recordMetric("routing.staleness_ms", routing.stalenessMs), 10_000);
recordMetric("fulfillment.instances_per_zone_target", perZone);

export async function routeOrder(order: Order): Promise<string> {
  for (const warehouseId of routing.warehousesFor(order.shippingRegion)) {
    if (await reserveAt(warehouseId, order)) return warehouseId;
  }
  throw new Error(`no warehouse could take order ${order.id}`);
}
```

Cuando el servicio de configuración falla, `routing.staleness_ms` sube y se dispara una alerta, pero los pedidos siguen enrutándose con las últimas reglas buenas. Cuando una zona falla, las otras dos ya cargan con la carga. Cuando una instancia se reinicia durante cualquiera de las dos interrupciones, lee su instantánea del disco y atiende de inmediato.

## Cuándo usarlo

- Tu servicio depende de un plano de control, un servicio de configuración o un almacén de metadatos que no está en el presupuesto de disponibilidad crítico del camino de las solicitudes.
- Te ejecutas en varios dominios de falla (zonas, regiones, racks) y quieres sobrevivir a perder uno sin correr a buscar capacidad.
- La recuperación hoy depende del autoescalado, de un script de conmutación por error o de una acción de una persona operadora que ocurriría justo cuando todos los demás hacen lo mismo.
- La configuración o los metadatos un poco desactualizados son aceptables durante minutos u horas.
- El servicio es fundamental, así que su interrupción se propagaría en cascada a muchos otros.

## Cuándo no usarlo

- Los datos deben ser frescos para ser correctos: revocaciones de autorización, saldos de cuentas, conteos de inventario hasta la última unidad. Atender datos desactualizados es un error de corrección; diseña para la consistencia fuerte y acepta el costo en disponibilidad.
- El conjunto de datos es demasiado grande o demasiado sensible para copiarlo a cada nodo que atiende. Considera la [Arquitectura basada en celdas](../arquitectura-basada-en-celdas/) para que cada celda guarde una porción más pequeña.
- El costo del margen permanente supera el costo de la interrupción que evita, como una herramienta interna que se usa en horario laboral.
- El sistema es temprano y cambia rápido. Recurre primero a la [Conmutación por error](../conmutación-por-error/) o a la [Degradación elegante](../degradación-elegante/), más simples, e invierte en la estabilidad estática una vez que el grafo de dependencias se asiente.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| No hay un modo de falla especial: el camino de recuperación es el camino de todos los días, ejercitado constantemente | El margen permanente (a menudo del 50 por ciento o más) cuesta dinero todos los días |
| Sobrevive a las interrupciones del plano de control y a la escasez de capacidad correlacionada | Atiende configuración o metadatos desactualizados durante las interrupciones |
| Recuperación más rápida, porque no hay que aprovisionar ni promover nada | Las copias locales necesitan validación, versionado y persistencia segura |
| Más fácil de razonar y de probar que la lógica de alternativas condicional | La configuración mala también se propaga y persiste; necesitas una forma de revertirla |
| Limita el radio de impacto cuando se combina con celdas y zonas | Requiere disciplina para mantener las llamadas al plano de control fuera de los caminos de las solicitudes |

La tensión central está entre la eficiencia y la previsibilidad. Cada técnica de este patrón gasta recursos de antemano (capacidad inactiva, datos duplicados, tráfico constante de refresco) para evitar tomar decisiones durante una falla. Eso es un desperdicio en un buen día y justo lo correcto en uno malo. La AWS Builders' Library argumenta que vale la pena porque los sistemas que cambian de modo bajo estrés tienden a fallar en ese modo, y porque los momentos en que más necesitas actuar son los momentos en que actuar es más difícil.

## Notas de implementación

- **Audita el camino de las solicitudes.** Lista cada llamada remota que hace una solicitud. Cualquier llamada a un plano de control, un servicio de metadatos o un almacén de configuración es un error de estabilidad estática hasta que se demuestre lo contrario.
- **Valida antes de adoptar.** Una instantánea truncada o vacía que reemplaza a una buena es peor que no tener actualización. Revisa tamaños, esquemas y versiones, y nunca retrocedas.
- **Persiste la última copia buena conocida.** Las cachés en memoria desaparecen al reiniciar, que es justo cuando las necesitas. Escribe de forma atómica (archivo temporal, luego renombrar).
- **Alerta sobre la desactualización.** Atender datos desactualizados en silencio es como una interrupción de dos horas del plano de control se vuelve una desviación de configuración de dos días. Emite una métrica de desactualización.
- **Haz trabajo constante donde sea práctico.** Obtener la instantánea completa en un horario fijo, en lugar de reaccionar a notificaciones de cambio, significa que el sistema se comporta de forma idéntica en condiciones normales y anormales. Consulta el artículo de Colm MacCárthaigh en la Builders' Library sobre el trabajo constante.
- **Prueba quitando dependencias.** En un [Día de simulacro](../día-de-simulacro/) o con la [Ingeniería del caos](../ingeniería-del-caos/), bloquea el servicio de configuración y termina las instancias de una zona, y confirma que las tasas de error y la latencia no cambien.
- **Inicia las instancias sin el plano de control.** Las dependencias en el arranque son un hueco común: el servicio funciona bien sin su servicio de configuración, pero no puede iniciar sin él.

## Usos conocidos

- Amazon EC2 separa su plano de control (lanzar y modificar instancias) de su plano de datos (las instancias en ejecución y la red), así que las instancias en ejecución siguen funcionando cuando el plano de control está deteriorado.
- El AWS Well-Architected Framework recomienda aprovisionar de antemano la capacidad entre zonas de disponibilidad en lugar de depender del escalado durante la falla de una zona.
- Los nodos de Kubernetes siguen ejecutando sus pods existentes cuando el servidor de API no está disponible; el clúster no puede cambiar, pero sigue atendiendo.
- Los proxies Envoy conservan su última configuración recibida cuando el servidor de gestión (el plano de control xDS) es inalcanzable.
- Los resolvedores DNS que implementan el RFC 8767 atienden registros en caché expirados cuando no se puede llegar a los servidores autoritativos.

## Patrones relacionados

- [Degradación elegante](../degradación-elegante/): reduce la funcionalidad ante una falla; la estabilidad estática apunta a que no haya ningún cambio.
- [Alternativa de respaldo](../alternativa-de-respaldo/): cambia a una alternativa en el momento de la falla, justo el cambio de modo que la estabilidad estática evita.
- [Conmutación por error](../conmutación-por-error/): se mueve a una réplica en espera cuando falla la primaria; un diseño activo-activo y aprovisionado de antemano hace de la conmutación por error un no-evento.
- [Estado estable](../estado-estable/): mantiene un sistema en ejecución indefinidamente sin intervención; complementario.
- [Arquitectura basada en celdas](../arquitectura-basada-en-celdas/): limita cuántos datos y cuánta capacidad debe guardar cada unidad estáticamente estable.
- [Mamparo](../mamparo/): aísla recursos para que una falla no pueda agotar a otros.
- [Caché lateral](../caché-lateral/): una caché bajo demanda que todavía necesita su fuente ante un fallo, a diferencia de una instantánea local completa.
- [Configuración externalizada](../configuración-externalizada/): de dónde viene la configuración; la estabilidad estática decide cómo sobrevivir a su ausencia.

## Referencias y lecturas adicionales

- Becky Weiss y Mike Furr, «Static stability using Availability Zones», Amazon Builders' Library. <https://aws.amazon.com/builders-library/static-stability-using-availability-zones/>
- Amazon Web Services, «REL11-BP05 Use static stability to prevent bimodal behavior», AWS Well-Architected Framework, Reliability Pillar. <https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_withstand_component_failures_static_stability.html>
- Amazon Web Services, «Static stability», whitepaper *AWS Fault Isolation Boundaries*. <https://docs.aws.amazon.com/whitepapers/latest/aws-fault-isolation-boundaries/static-stability.html>
- Jacob Gabrielson, «Avoiding fallback in distributed systems», Amazon Builders' Library. <https://aws.amazon.com/builders-library/avoiding-fallback-in-distributed-systems/>
- Colm MacCárthaigh, «Reliability, constant work, and a good cup of coffee», Amazon Builders' Library. <https://aws.amazon.com/builders-library/reliability-and-constant-work/>
- D. Lawrence, W. Kumari y P. Sood, «Serving Stale Data to Improve DNS Resiliency», RFC 8767, IETF, 2020. <https://www.rfc-editor.org/rfc/rfc8767>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
