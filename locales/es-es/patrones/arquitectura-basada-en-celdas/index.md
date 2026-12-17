---
title: Arquitectura basada en celdas
slug: arquitectura-basada-en-celdas
category: architecture
kind: pattern
summary: Ejecuta muchas copias completas e independientes de una carga de trabajo, llamadas celdas, cada una atendiendo a un subconjunto fijo de clientes detrás de un enrutador delgado, para que cualquier fallo o despliegue defectuoso afecte solo a una celda.
aliases:
  - Arquitectura móvil
  - Arquitectura de celdas
  - Cell-Based Architecture
  - Cellular architecture
  - Cell architecture
tags:
  - resilience
  - blast-radius
  - scalability
  - multitenancy
related:
  - mamparo
  - fragmentación-aleatoria
  - sellos-de-despliegue
  - estabilidad-estática
  - arquitectura-sin-nada-compartido
  - multitenencia
  - vecino-ruidoso
  - fragmentación
---
# Arquitectura basada en celdas

## Resumen

Una arquitectura basada en celdas divide un servicio en muchas instancias idénticas y totalmente independientes llamadas celdas. Cada celda ejecuta la pila completa (cómputo, almacenamiento, colas) y atiende solo a los clientes que tiene asignados, y un enrutador de celdas deliberadamente simple envía cada solicitud a la celda correcta. Así, un error, una sobrecarga, una solicitud venenosa o un despliegue defectuoso puede tumbar como máximo una celda, y el radio de impacto es una fracción de tus clientes en lugar de todos ellos.

## También conocido como

Arquitectura móvil, arquitectura de celdas. AWS usa «cell-based architecture» en su guía Well-Architected. Los [Sellos de despliegue](../sellos-de-despliegue/) de Microsoft son un pariente cercano con un énfasis distinto (ver abajo). No la confundas con la «cell-based reference architecture» de WSO2, que usa «celda» para un grupo de microservicios detrás de una sola pasarela.

## Intención

Contener el impacto de cualquier fallo individual en una fracción acotada y predecible de la carga de trabajo, y escalar agregando celdas de un tamaño conocido y probado en lugar de hacer crecer un solo despliegue cada vez más grande.

## Problema

Imagina una API de pagos que atiende a 20 000 comercios desde un solo despliegue regional: un balanceador de carga, una flota de servidores de aplicaciones, un clúster de base de datos, una cola. Escala horizontalmente y es redundante entre zonas de disponibilidad, así que un servidor muerto no es noticia. Luego un comercio empieza a enviar un lote mal formado que dispara una consulta patológica. La CPU de la base de datos se satura, la latencia de todos los comercios se dispara y toda la región se cae. Al mes siguiente, un cambio de configuración desplegado a la flota tiene un error tipográfico, y de nuevo todos los comercios se ven afectados a la vez.

La redundancia te protegió de los fallos de hardware, pero no de los fallos que de verdad dominan a escala: despliegues defectuosos, errores de configuración, entradas venenosas y la carga de un inquilino que perjudica a todos los demás. Son fallos correlacionados. Golpean a cada réplica porque cada réplica ejecuta el mismo código, la misma configuración y comparte el mismo almacén de datos. Y el despliegue sigue creciendo, así que el siguiente fallo será más grande que la anterior, y estás operando a una escala que nunca has probado.

## Contexto y fuerzas

- **Dominan los fallos correlacionados.** Los cambios de código y de configuración, no los discos que se estropean, causan la mayoría de las grandes caídas.
- **Los componentes compartidos propagan los fallos.** Cualquier base de datos, caché o cola que usan todos los clientes es un camino para que un problema llegue a todos.
- **Escalar más allá de los límites probados es arriesgado.** Los sistemas se comportan distinto a tamaños que nadie ha probado bajo carga.
- **Los clientes tienen tamaños muy distintos.** Unos cuantos inquilinos pesados pueden dominar un despliegue compartido (el problema del [Vecino ruidoso](../vecino-ruidoso/)).
- **Algunos datos y funciones son globales.** La búsqueda de cuentas, la facturación y la autenticación pueden no particionarse limpiamente.
- **Cada copia extra cuesta dinero y esfuerzo operativo.** Muchas celdas pequeñas desperdician capacidad; unas cuantas grandes ofrecen poco aislamiento.

## Solución

Particiona la carga de trabajo por una clave de partición, normalmente el ID del cliente, del inquilino o de la cuenta, y asigna cada clave a exactamente una celda. Cada celda es un despliegue completo y autosuficiente del servicio con sus propios almacenes de datos. Las celdas no comparten nada en tiempo de ejecución y no se llaman entre sí. Pon enfrente un enrutador de celdas que busque la celda de cada solicitud y la reenvíe, y nada más.

Los participantes son:

- **Celda**: una instancia completa e independiente de la carga de trabajo con un tamaño máximo fijo. Las celdas son idénticas en código y configuración (aparte de su identidad) y se despliegan una a la vez.
- **Clave de partición**: la dimensión que se usa para dividir el trabajo, elegida para que casi cada solicitud toque exactamente una clave.
- **Enrutador de celdas**: la capa más delgada posible que mapea una clave de partición a una celda y reenvía la solicitud. No contiene lógica de negocio, porque es el único componente compartido que queda y su fallo afectaría a todas las celdas.
- **Plano de control**: decide la ubicación de las claves nuevas en las celdas, crea y retira celdas, migra claves entre celdas y publica el mapeo que lee el enrutador. Está fuera de la ruta de las solicitudes.
- **Mapeo de celdas**: la tabla de clave de partición a celda, que el enrutador guarda en caché para que las solicitudes sigan fluyendo aunque el plano de control esté caído.

Despliega los cambios celda por celda, empezando con una celda canario de poco tráfico, y espera entre oleadas. Así, un cambio defectuoso daña una celda y se revierte antes de llegar a las demás. Crece agregando celdas, nunca haciendo una celda más grande que el tamaño que has probado.

## Estructura

```mermaid
flowchart TB
    C[Clients] --> RT[Cell router<br/>key to cell lookup]
    CP[Control plane<br/>placement, migration] -. publishes mapping .-> RT
    RT --> C1
    RT --> C2
    RT --> C3
    subgraph C1[Cell 1: merchants A]
      A1[API] --> Q1[Queue] --> W1[Workers]
      A1 --> D1[(Database)]
      W1 --> D1
    end
    subgraph C2[Cell 2: merchants B]
      A2[API] --> Q2[Queue] --> W2[Workers]
      A2 --> D2[(Database)]
      W2 --> D2
    end
    subgraph C3[Cell 3: merchants C]
      A3[API] --> Q3[Queue] --> W3[Workers]
      A3 --> D3[(Database)]
      W3 --> D3
    end
```

Una solicitud llega al enrutador, que busca la celda del comercio en su mapeo en caché y reenvía la solicitud. Dentro de la celda, todo lo que toca la solicitud pertenece a esa celda. El plano de control actualiza el mapeo cuando ubica comercios nuevos o mueve los existentes, pero el enrutador sigue funcionando con su último mapeo conocido si el plano de control no está disponible. Si la celda 2 falla, los comercios de las celdas 1 y 3 ni se enteran.

## Ejemplo

Este enrutador de celdas en TypeScript se ejecuta en el borde de una API de pagos. Mantiene una copia local del mapeo de celdas, la refresca en segundo plano y sigue atendiendo con la última copia buena cuando el refresco falla (una forma de [Estabilidad estática](../estabilidad-estática/)). También gestiona una pieza de coordinación con el plano de control: los comercios que se están migrando entre celdas se pausan brevemente para las escrituras.

```typescript
interface Cell {
  id: string;
  baseUrl: string;
}

type Placement =
  | { state: "active"; cellId: string }
  | { state: "migrating"; fromCellId: string; toCellId: string };

interface CellMapping {
  version: number;
  cells: Record<string, Cell>;
  merchants: Record<string, Placement>;
}

export class UnknownMerchantError extends Error {}
export class MerchantMigratingError extends Error {}

export class CellRouter {
  private mapping: CellMapping | undefined;

  constructor(
    private readonly loadMapping: () => Promise<CellMapping>,
    private readonly onRefreshError: (error: unknown) => void = console.error,
  ) {}

  async start(refreshMs = 15_000): Promise<void> {
    this.mapping = await this.loadMapping(); // must succeed once at boot
    setInterval(() => void this.refresh(), refreshMs).unref?.();
  }

  private async refresh(): Promise<void> {
    try {
      const next = await this.loadMapping();
      if (!this.mapping || next.version > this.mapping.version) this.mapping = next;
    } catch (error) {
      this.onRefreshError(error); // keep routing with the last known mapping
    }
  }

  resolve(merchantId: string, isWrite: boolean): Cell {
    const mapping = this.mapping;
    if (!mapping) throw new Error("router not started");
    const placement = mapping.merchants[merchantId];
    if (!placement) throw new UnknownMerchantError(merchantId);

    if (placement.state === "migrating") {
      if (isWrite) throw new MerchantMigratingError(merchantId);
      return mapping.cells[placement.fromCellId]!; // reads stay on the source until cut-over
    }
    return mapping.cells[placement.cellId]!;
  }

  async forward(request: Request): Promise<Response> {
    const merchantId = request.headers.get("x-merchant-id");
    if (!merchantId) return new Response("missing x-merchant-id", { status: 400 });

    const isWrite = !["GET", "HEAD", "OPTIONS"].includes(request.method);
    try {
      const cell = this.resolve(merchantId, isWrite);
      const url = new URL(request.url);
      const target = new URL(url.pathname + url.search, cell.baseUrl);
      const init: RequestInit & { duplex?: "half" } = {
        method: request.method,
        headers: request.headers,
        body: isWrite ? request.body : undefined,
        duplex: isWrite ? "half" : undefined,
        signal: AbortSignal.timeout(5_000),
      };
      const response = await fetch(target, init);
      const headers = new Headers(response.headers);
      headers.set("x-served-by-cell", cell.id);
      return new Response(response.body, { status: response.status, headers });
    } catch (error) {
      if (error instanceof UnknownMerchantError) return new Response("unknown merchant", { status: 404 });
      if (error instanceof MerchantMigratingError) {
        return new Response("temporarily unavailable", { status: 503, headers: { "retry-after": "5" } });
      }
      throw error;
    }
  }
}
```

Conectarlo es breve, y ese es el punto: el enrutador no tiene lógica de negocio y casi no tiene dependencias.

```typescript
const router = new CellRouter(async () => {
  // In production: a versioned object in highly available storage, written by the control plane.
  const res = await fetch("https://control-plane.internal/cell-mapping.json", { signal: AbortSignal.timeout(2_000) });
  if (!res.ok) throw new Error("mapping fetch failed: " + res.status);
  return (await res.json()) as CellMapping;
});

await router.start();

export default { fetch: (request: Request) => router.forward(request) };
```

Dos decisiones importan más que el código. El mapeo son datos estáticos que el enrutador guarda en caché, así que una caída del plano de control detiene las ubicaciones nuevas y las migraciones, pero no el tráfico. Y el enrutador rechaza las escrituras de un comercio a mitad de migración en lugar de arriesgarse a escribir en dos celdas, cambiando unos segundos de indisponibilidad para un comercio por la corrección.

## Cuándo usarlo

- Operas un servicio multiinquilino donde una caída que afecte a todos los clientes a la vez es inaceptable, y las caídas parciales son sobrevivibles.
- Las solicitudes se particionan limpiamente por cliente, inquilino, cuenta o una clave similar, y las operaciones entre claves son raras.
- Superaste la escala que puedes probar con confianza, y quieres crecer agregando unidades de un tamaño conocido.
- Los despliegues defectuosos y las solicitudes venenosas han causado incidentes en toda la flota en el pasado.
- Unos cuantos inquilinos grandes amenazan la experiencia de todos los demás, y quieres aislarlos en sus propias celdas.

## Cuándo no usarlo

- La carga de trabajo es lo bastante pequeña para que un solo despliegue bien redundante la cubra con margen. Las celdas multiplican el coste operativo.
- No hay una buena clave de partición, o la mayoría de las solicitudes deben tocar datos de muchas claves (grafos sociales, búsqueda global, marketplaces que emparejan a cualquier comprador con cualquier vendedor).
- Tu automatización de despliegue todavía no puede desplegar con seguridad en muchas pilas idénticas. Las celdas sin automatización se vuelven copos de nieve.
- Necesitas un aislamiento fino, dentro del proceso, entre los componentes de un servicio. Un [Mamparo](../mamparo/) es más barato.
- El equipo es pequeño y el riesgo principal es publicar, no el radio de impacto.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los fallos y los despliegues defectuosos afectan una celda, una fracción conocida de los clientes | Muchas copias de cada componente aumentan el coste y la carga operativa |
| Escala agregando celdas probadas en lugar de hacer crecer un sistema de tamaño desconocido | Las funcionalidades entre celdas (búsqueda global, informes, movimientos de cuentas) son difíciles |
| Unidades canario naturales para despliegues seguros por oleadas | El enrutador de celdas y el mapeo son componentes compartidos críticos que hay que mantener diminutos |
| Los inquilinos pesados se pueden aislar en celdas dedicadas | La migración entre celdas es compleja y hay que practicarla |
| Cada celda es lo bastante pequeña para razonar sobre ella y probarla a tamaño completo | La capacidad queda fragmentada; el espacio libre en una celda no puede ayudar a otra |

La tensión central está entre el aislamiento y la eficiencia. Las celdas más pequeñas significan un radio de impacto menor y pruebas más fáciles, pero más copias, más fragmentación y más coste. Las celdas más grandes usan mejor la capacidad, pero traen de vuelta los riesgos de los que intentabas escapar. Elige un tamaño máximo de celda a partir de pruebas de carga, elige el número de celdas para que el fallo de una sea un incidente tolerable, y resiste la tentación de agregar servicios compartidos «solo por comodidad», porque cada uno vuelve a conectar silenciosamente las celdas.

## Notas de implementación

- **Mantén tonto el enrutador.** Solo debería buscar y reenviar. Nada de llamadas a servicios de autenticación, nada de agregación, nada de lógica de funcionalidades. La guía de AWS insiste en mantener esta capa lo más delgada posible.
- **Haz el mapeo estáticamente estable.** Guárdalo en caché en el enrutador, versiónalo y nunca dejes que una caída del plano de control bloquee el plano de datos.
- **Decide qué es global.** Algunas funciones (registro, búsqueda de cuentas por correo) necesitan un índice global para encontrar la celda. Mantén ese índice pequeño, de lectura casi siempre y replicado.
- **Practica la migración.** Mover a un inquilino entre celdas implica copiar datos, ponerse al día con los cambios, un congelamiento breve de escrituras y un cambio del mapeo. Automatízalo y ejecútalo de forma rutinaria, no solo en emergencias.
- **Despliega por oleadas.** Una celda canario, luego un porcentaje pequeño, luego el resto, con reversión automática ante una alarma.
- **Combínala con la Fragmentación aleatoria cuando convenga.** La [Fragmentación aleatoria](../fragmentación-aleatoria/) asigna a cada cliente una combinación aleatoria de workers para que rara vez dos clientes compartan el mismo conjunto, lo que reduce todavía más el impacto correlacionado dentro de las celdas o entre ellas.
- **Supervisa por celda.** Los paneles y las alarmas por celda hacen evidente cuándo una celda no está sana, en lugar de diluir el problema en una media.

## Usos conocidos

- AWS usa diseños basados en celdas en muchos de sus servicios y documenta el enfoque en su whitepaper Well-Architected; Physalia, el almacén de configuración detrás de Amazon EBS, lleva el aislamiento por celdas al extremo con millones de celdas diminutas.
- Slack migró sus servicios más críticos de cara a las personas usuarias a una arquitectura móvil alineada con las zonas de disponibilidad, como se describió en su blog de ingeniería en 2023.
- Salesforce particiona las organizaciones de sus clientes en «pods» que ejecutan cada uno una pila completa, un diseño parecido a las celdas que se cita mucho.
- El Azure Architecture Center de Microsoft documenta el patrón muy relacionado de los Sellos de despliegue.

## Patrones relacionados

- [Sellos de despliegue](../sellos-de-despliegue/): muy cercano; los sellos ponen el énfasis en unidades de escala repetibles y en la ubicación de los inquilinos, y las celdas en contener el radio de impacto y en un enrutador mínimo.
- [Mamparo](../mamparo/): la misma idea de aislamiento dentro de un proceso o servicio; las celdas la aplican a pilas completas.
- [Fragmentación aleatoria](../fragmentación-aleatoria/): reduce con qué frecuencia dos clientes comparten destino; a menudo se usa junto con las celdas.
- [Estabilidad estática](../estabilidad-estática/): la propiedad que necesita el enrutador para seguir funcionando cuando falla el plano de control.
- [Arquitectura sin nada compartido](../arquitectura-sin-nada-compartido/): las celdas son sin nada compartido al nivel de despliegues completos.
- [Fragmentación](../fragmentación/): particiona los datos; las celdas particionan todo, datos y cómputo juntos.
- [Multitenencia](../multitenencia/): las celdas son una forma de ubicar a los inquilinos sobre infraestructura compartida.
- [Vecino ruidoso](../vecino-ruidoso/): el antipatrón que contienen las celdas.

## Referencias y lecturas adicionales

- Amazon Web Services, «Reducing the Scope of Impact with Cell-Based Architecture», whitepaper AWS Well-Architected, 2023. <https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/reducing-scope-of-impact-with-cell-based-architecture.html>
- Marc Brooker, Tao Chen y Fan Ping, «Millions of Tiny Databases», 17th USENIX Symposium on Networked Systems Design and Implementation (NSDI), 2020. <https://www.usenix.org/conference/nsdi20/presentation/brooker>
- Peter Vosshall, «How AWS Minimizes the Blast Radius of Failures» (ARC338), AWS re:Invent, 2018.
- Colm MacCárthaigh, «Workload isolation using shuffle-sharding», Amazon Builders' Library. <https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/>
- Amazon Web Services, «Static stability using Availability Zones», Amazon Builders' Library. <https://aws.amazon.com/builders-library/static-stability-using-availability-zones/>
- Microsoft, «Deployment Stamps pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/deployment-stamp>
- Slack Engineering, «Slack's Migration to a Cellular Architecture», blog de Slack Engineering, 2023. <https://slack.engineering/slacks-migration-to-a-cellular-architecture/>
