---
title: Ejecución en paralelo
slug: ejecución-en-paralelo
category: microservices
kind: pattern
summary: Ejecuta las implementaciones antigua y nueva lado a lado sobre solicitudes reales de producción, sigue sirviendo el resultado antiguo y compara los dos para demostrar que la nueva es correcta antes de cambiar.
aliases:
  - Comparación en sombra
  - Experimento de Scientist
  - Parallel Run
  - Shadow Comparison
  - Scientist Experiment
tags:
  - migration
  - testing-in-production
  - verification
  - microservices
  - refactoring
related:
  - rama-por-abstracción
  - aplicación-higuera-estranguladora
  - réplica-de-tráfico
  - lanzamiento-oscuro
  - lanzamiento-canario
  - interruptor-de-funcionalidades
  - prueba-de-caracterización
  - pruebas-a-b
---
# Ejecución en paralelo

## Resumen

Una ejecución en paralelo envía la misma entrada real tanto a la implementación existente como a su reemplazo, le devuelve a quien llama la respuesta de la implementación existente y registra si las dos respuestas coinciden. Aprendes cómo se comporta el código nuevo con tráfico genuino de producción, con todos sus datos raros y casos límite, mientras las personas usuarias no ven ningún cambio. Una vez que los desajustes dejan de aparecer, cambias con evidencia en lugar de con esperanza.

## También conocido como

Comparación en sombra (Shadow Comparison). La biblioteca Scientist de GitHub llama a una ejecución en paralelo un «experimento», con el código antiguo como el «control» y el código nuevo como el «candidato», y ese vocabulario se ha extendido mucho. La idea es mucho más antigua que los microservicios: los contadores y los equipos de sistemas de información llevan mucho tiempo practicando la [ejecución en paralelo](https://en.wikipedia.org/wiki/Parallel_running) cuando reemplazan sistemas de nómina o de libro mayor.

## Intención

Verificar que una nueva implementación produce los mismos resultados (o resultados aceptablemente distintos) que la implementación que reemplaza, en condiciones reales de producción, antes de que cualquier persona usuaria dependa de ella.

## Problema

Tu lógica de facturación vive en un monolito de diez años. Calcula los totales por partida, los descuentos, el prorrateo por cambios de plan a mitad de ciclo, los créditos y el redondeo. La estás moviendo a un servicio de facturación nuevo. El código nuevo tiene buenas pruebas unitarias, y esas pruebas pasan. Aun así no confías en él.

La razón es que el código antiguo codifica una década de decisiones que nadie escribió. Una clienta en una región recibe una regla de redondeo de una corrección de errores de 2017. Las cuentas migradas de una empresa adquirida traen códigos de descuento en un formato que el servicio nuevo nunca ha visto. Los prorrateos del 29 de febrero se comportan de una forma de la que depende el equipo de finanzas. Tu suite de pruebas cubre los casos que se te ocurrieron; producción guarda los casos que no. Como lo dijeron las personas ingenieras de GitHub cuando reescribieron su sistema de permisos, el software con errores con el tiempo produce datos con errores, y las pruebas construidas sobre datos de prueba limpios no los ejercitan.

Encender el servicio nuevo para una rebanada pequeña de clientes, como haría un [Lanzamiento canario](../lanzamiento-canario/), significa que algunas facturas reales estarán mal antes de que te des cuenta. Para las facturas, una respuesta equivocada es un ticket de soporte, un reembolso o un problema de cumplimiento. Necesitas ver las respuestas del servicio nuevo sobre datos reales sin que nadie las reciba.

## Contexto y fuerzas

- **La corrección importa más que la velocidad del despliegue.** Los cálculos de dinero, permisos y cumplimiento no pueden estar «casi bien».
- **Las pruebas no pueden cubrir la realidad.** El comportamiento heredado es la especificación de facto, y nadie puede enumerarlo.
- **Los datos de producción son desordenados.** Las entradas reales incluyen anomalías históricas que ningún dato de prueba reproduce.
- **Las personas usuarias no deben notarlo.** La latencia, los errores y los efectos secundarios del código nuevo no deben llegarles durante la verificación.
- **Ejecutar todo dos veces cuesta capacidad.** Duplicar el trabajo de cada solicitud puede ser incosteable.
- **Algunas diferencias son esperadas.** Las marcas de tiempo, los identificadores generados y los errores corregidos diferirán, y la comparación debe tolerarlos sin esconder defectos reales.

## Solución

Llama a ambas implementaciones con la misma entrada. Trata la implementación antigua como la fuente de verdad: su resultado es el que devuelves, y sus errores son los que lanzas. Ejecuta la nueva implementación al lado, atrapa todo lo que lance, dale un presupuesto de tiempo estricto y compara su resultado con el antiguo. Publica el resultado (coincidencia, desajuste, error del candidato, tiempo agotado del candidato) junto con el contexto suficiente para investigar.

Los participantes son:

- **Quien llama**: el código que necesita un resultado. Solo ve el resultado del control.
- **Control**: la implementación existente y de confianza.
- **Candidato**: la nueva implementación en evaluación. Su resultado nunca se devuelve, y sus fallos nunca se propagan.
- **Comparador**: decide si dos resultados son equivalentes. Normaliza o ignora los campos que se espera que difieran, e indica con precisión qué difiere cuando no coinciden.
- **Reportero**: registra los resultados, los tiempos y los detalles de los desajustes, normalmente como métricas más registros muestreados.
- **Muestreador**: decide qué solicitudes se ejecutan en paralelo, para que la carga extra se mantenga dentro del presupuesto.

La mayoría de las ejecuciones en paralelo viven detrás de una costura de [Rama por abstracción](../rama-por-abstracción/): la abstracción ya te da un lugar donde se pueden llamar ambas implementaciones, y la ejecución en paralelo es una tercera implementación de la misma interfaz que envuelve a las otras dos. Newman llama a esa combinación «verify branch by abstraction».

La ejecución en paralelo a menudo se confunde con sus vecinos en el catálogo. La [Réplica de tráfico](../réplica-de-tráfico/) copia las solicitudes a un segundo despliegue a nivel de infraestructura y descarta las respuestas; puede alimentar a un candidato, pero por sí sola no compara nada. Un [Lanzamiento oscuro](../lanzamiento-oscuro/) ejercita funcionalidad nueva en producción mientras la esconde de las personas usuarias, normalmente para probar la carga en lugar de demostrar la equivalencia con una implementación antigua. Un [Lanzamiento canario](../lanzamiento-canario/) les da las respuestas reales de la versión nueva a un subconjunto de personas usuarias. Las [Pruebas A/B](../pruebas-a-b/) sirven deliberadamente comportamientos distintos para comparar resultados de negocio. La ejecución en paralelo es la que tiene como propósito comparar las respuestas de dos implementaciones a entradas idénticas mientras las personas usuarias solo ven la antigua.

## Estructura

```mermaid
sequenceDiagram
    participant Caller
    participant Run as ParallelRun
    participant Control as Legacy invoicing
    participant Candidate as Billing service
    participant Reporter
    Caller->>Run: calculateInvoice(account, period)
    par
        Run->>Control: calculate
        Control-->>Run: control result
    and
        Run->>Candidate: calculate (with timeout)
        Candidate-->>Run: candidate result or error
    end
    Run-->>Caller: control result
    Run->>Reporter: match, mismatch, error, or timeout
```

Quien llama pide una factura. La ejecución en paralelo arranca ambas implementaciones a la vez, así que el candidato no agrega latencia a menos que sea el más lento de los dos, y aun entonces el resultado del control se devuelve en cuanto está listo. La comparación y el informe ocurren fuera del camino de quien llama. Quien llama no puede saber que ocurrió un experimento.

## Ejemplo

El ejecutor genérico de experimentos de abajo trata al control como autoritativo, aísla al candidato detrás de un tiempo de espera y un `try`/`catch`, muestrea el tráfico e informa de forma asíncrona.

```typescript
// experiments/parallel-run.ts
export type Outcome =
  | { kind: "match" }
  | { kind: "mismatch"; differences: string[] }
  | { kind: "candidate-error"; message: string }
  | { kind: "candidate-timeout" }
  | { kind: "control-error" };

export interface ExperimentReport {
  experiment: string;
  outcome: Outcome;
  controlMs: number;
  candidateMs: number | null;
  context: Record<string, string>;
}

export interface ParallelRunOptions<TInput, TResult> {
  name: string;
  control: (input: TInput) => Promise<TResult>;
  candidate: (input: TInput, signal: AbortSignal) => Promise<TResult>;
  compare: (control: TResult, candidate: TResult) => string[]; // empty means equivalent
  context: (input: TInput) => Record<string, string>;
  report: (report: ExperimentReport) => void;
  sampleRate: number;        // 0..1
  candidateTimeoutMs: number;
  random?: () => number;     // injectable for tests
}

type CandidateResult<T> =
  | { ok: true; value: T; ms: number }
  | { ok: false; timedOut: boolean; message: string; ms: number };

export class ParallelRun<TInput, TResult> {
  constructor(private readonly options: ParallelRunOptions<TInput, TResult>) {}

  async run(input: TInput): Promise<TResult> {
    const random = this.options.random ?? Math.random;
    if (random() >= this.options.sampleRate) return this.options.control(input);

    const candidate = this.runCandidate(input); // never rejects
    const started = performance.now();
    try {
      const controlResult = await this.options.control(input);
      const controlMs = performance.now() - started;
      void candidate.then((c) => this.publish(input, controlResult, controlMs, c));
      return controlResult;
    } catch (error) {
      void candidate.then((c) =>
        this.send(input, { kind: "control-error" }, performance.now() - started, c.ms),
      );
      throw error; // the control's failure is the caller's failure, exactly as before
    }
  }

  private async runCandidate(input: TInput): Promise<CandidateResult<TResult>> {
    const started = performance.now();
    const signal = AbortSignal.timeout(this.options.candidateTimeoutMs);
    try {
      const value = await this.options.candidate(input, signal);
      return { ok: true, value, ms: performance.now() - started };
    } catch (error) {
      return {
        ok: false,
        timedOut: signal.aborted,
        message: error instanceof Error ? error.message : String(error),
        ms: performance.now() - started,
      };
    }
  }

  private publish(input: TInput, control: TResult, controlMs: number, c: CandidateResult<TResult>): void {
    let outcome: Outcome;
    if (!c.ok) {
      outcome = c.timedOut ? { kind: "candidate-timeout" } : { kind: "candidate-error", message: c.message };
    } else {
      try {
        const differences = this.options.compare(control, c.value);
        outcome = differences.length === 0 ? { kind: "match" } : { kind: "mismatch", differences };
      } catch (error) {
        outcome = { kind: "candidate-error", message: `comparator failed: ${String(error)}` };
      }
    }
    this.send(input, outcome, controlMs, c.ms);
  }

  private send(input: TInput, outcome: Outcome, controlMs: number, candidateMs: number | null): void {
    try {
      this.options.report({
        experiment: this.options.name,
        outcome,
        controlMs,
        candidateMs,
        context: this.options.context(input),
      });
    } catch {
      // Reporting must never affect the caller.
    }
  }
}
```

Aquí está conectado a la facturación. El comparador ignora los campos que se espera que difieran (IDs de factura generados, marcas de tiempo) y compara el dinero en centavos enteros para que el ruido del punto flotante no pueda producir falsos desajustes.

```typescript
// billing/invoice-experiment.ts
import { ParallelRun } from "../experiments/parallel-run.js";

interface InvoiceRequest { accountId: string; periodStart: string; periodEnd: string }
interface InvoiceLine { code: string; description: string; amountCents: number }
interface Invoice {
  invoiceId: string;
  generatedAt: string;
  currency: string;
  lines: InvoiceLine[];
  totalCents: number;
}

function compareInvoices(control: Invoice, candidate: Invoice): string[] {
  const differences: string[] = [];
  if (control.currency !== candidate.currency) {
    differences.push(`currency: ${control.currency} vs ${candidate.currency}`);
  }
  if (control.totalCents !== candidate.totalCents) {
    differences.push(`totalCents: ${control.totalCents} vs ${candidate.totalCents}`);
  }
  const byCode = new Map(candidate.lines.map((l) => [l.code, l]));
  for (const line of control.lines) {
    const other = byCode.get(line.code);
    if (!other) differences.push(`line ${line.code}: missing in candidate`);
    else if (other.amountCents !== line.amountCents) {
      differences.push(`line ${line.code}: ${line.amountCents} vs ${other.amountCents}`);
    }
    byCode.delete(line.code);
  }
  for (const extra of byCode.keys()) differences.push(`line ${extra}: only in candidate`);
  return differences; // invoiceId, generatedAt, and descriptions are deliberately ignored
}

const invoiceExperiment = new ParallelRun<InvoiceRequest, Invoice>({
  name: "invoice-calculation-v2",
  control: (req) => legacyInvoicing.calculate(req),
  candidate: async (req, signal) => {
    const response = await fetch("http://billing.internal/v1/invoices/preview", {
      method: "POST", // a preview endpoint: computes, persists nothing
      headers: { "content-type": "application/json" },
      body: JSON.stringify(req),
      signal,
    });
    if (!response.ok) throw new Error(`billing preview returned ${response.status}`);
    return (await response.json()) as Invoice;
  },
  compare: compareInvoices,
  context: (req) => ({ accountId: req.accountId, period: `${req.periodStart}..${req.periodEnd}` }),
  report: (r) => {
    metrics.increment(`experiment.${r.experiment}.${r.outcome.kind}`);
    if (r.outcome.kind !== "match") logger.warn("invoice experiment", r);
  },
  sampleRate: 0.25,
  candidateTimeoutMs: 800,
});

export async function calculateInvoice(req: InvoiceRequest): Promise<Invoice> {
  return invoiceExperiment.run(req);
}

declare const legacyInvoicing: { calculate(req: InvoiceRequest): Promise<Invoice> };
declare const metrics: { increment(name: string): void };
declare const logger: { warn(message: string, data: unknown): void };
```

El candidato llama a un extremo de vista previa que calcula una factura sin guardarla. Esa es la decisión de diseño más importante aquí: si el candidato escribiera facturas o cobrara tarjetas, el experimento cobraría dos veces a la clientela. Cuando la tasa de desajustes haya sido cero el tiempo suficiente (digamos, dos ciclos completos de facturación, para que aparezcan tanto los planes mensuales como los anuales), reemplazas `invoiceExperiment.run` con una llamada directa al servicio de facturación, conservando el camino heredado detrás de un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) para una reversión rápida.

## Cuándo usarlo

- Estás reemplazando lógica cuya salida puede compararse directamente: cálculos, precios, permisos, ranking de búsqueda, transformaciones de datos, resultados de consultas.
- El comportamiento heredado es la especificación real y está mal documentado.
- Una respuesta equivocada en producción es lo bastante cara como para que quieras una prueba antes de que cualquier persona usuaria vea el resultado nuevo.
- Puedes hacer al candidato libre de efectos secundarios, o apuntar sus efectos secundarios a un destino inofensivo.
- Tienes la capacidad de ejecutar dos veces una muestra de las solicitudes.

## Cuándo no usarlo

- La operación es sobre todo un efecto secundario (enviar un correo, cobrar una tarjeta, publicar un pedido) y no puedes simular ni redirigir ese efecto para el candidato.
- La nueva implementación está pensada para comportarse distinto, por ejemplo, un algoritmo de recomendaciones rediseñado. Usa las [Pruebas A/B](../pruebas-a-b/) para comparar los resultados en su lugar.
- Los resultados son inherentemente no deterministas (muestreo aleatorio, precios en vivo que cambian al milisegundo) y no puedes normalizarlos para compararlos.
- La carga extra dañaría una dependencia compartida, como una base de datos que ambas implementaciones leen mucho.
- El cambio es pequeño y está bien cubierto por pruebas, así que el experimento costaría más de lo que revela.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Verifica el código nuevo sobre datos reales de producción y casos límite reales | Ejecuta el trabajo dos veces, agregando carga y coste |
| Las personas usuarias no ven ningún cambio de comportamiento durante la verificación | Los efectos secundarios en el candidato pueden causar daño real si no se aíslan |
| Produce evidencia medible (tasa de desajustes, latencia) para la decisión de cambiar | Los comparadores cuestan un esfuerzo real y pueden esconder errores si ignoran demasiado |
| Saca a la luz comportamiento heredado no documentado que las pruebas no vieron | Los desajustes registrados pueden contener datos sensibles que necesitan protección |
| Mide el rendimiento del candidato bajo carga real | Agrega código en el camino crítico que debe ser robusto por sí mismo |

La tensión central está entre la fidelidad y la seguridad. Cuanto más cerca del camino real de producción se ejecute el candidato (datos reales, dependencias reales, escrituras reales), más aprendes, y más daño puede hacer. Resuélvelo manteniendo al candidato de solo lectura o apuntado a recursos sombra, muestreando y haciendo el envoltorio del experimento tan defensivo que ninguna excepción, tiempo agotado o fallo de informe en el candidato pueda llegar nunca a quien llama.

## Notas de implementación

- **Nunca devuelvas el resultado del candidato** mientras verificas. En el momento en que lo haces, estás ejecutando un canario, no una ejecución en paralelo.
- **Aísla los efectos secundarios.** Usa extremos de vista previa o de ensayo, escribe en tablas sombra o inyecta un stub que registre los efectos salientes como el correo. Newman sugiere usar espías para revisar que el candidato habría producido el efecto secundario correcto sin realizarlo.
- **Pon presupuesto al candidato.** Dale un tiempo de espera más corto que el objetivo de latencia de tu propio servicio, y muestrea una fracción de las solicitudes en lugar de todas.
- **Escribe el comparador con cuidado.** Normaliza lo que se espera que difiera (identificadores, marcas de tiempo, orden de colecciones sin orden) y compara todo lo demás con precisión. Reporta qué campos difieren, no solo que difieren.
- **Clasifica los desajustes por categoría.** Agrúpalos por tipo de diferencia. A menudo una causa raíz explica miles de desajustes; a veces el sistema antiguo es el que está mal, y la persona dueña de finanzas o de producto decide qué comportamiento conservar.
- **Cuida la privacidad.** Los registros de desajustes contienen datos de producción. Oculta o tokeniza los campos personales, y aplica las mismas reglas de retención que a los datos de origen.
- **Ejecútalo el tiempo suficiente para ver los ciclos.** Los procesos mensuales, los cierres de trimestre y los cambios de horario de verano solo aparecen si el experimento los abarca.
- **Existen variantes fuera de línea.** Para los sistemas por lotes, puedes ejecutar el pipeline nuevo sobre las entradas de ayer y comparar las salidas, lo que evita por completo las preocupaciones de latencia.

## Usos conocidos

- GitHub construyó Scientist (una biblioteca de Ruby) para reescribir su código de permisos de repositorios y la liberó como código abierto en 2016. Después describió el uso de Scientist para mover la creación de commits de fusión a libgit2 en «Move Fast and Fix Things».
- Scientist se ha portado a otros lenguajes, incluido Scientist.NET para .NET.
- Twitter publicó Diffy, una herramienta que envía la misma solicitud a un candidato y a dos instancias del primario, para poder filtrar el ruido no determinista antes de informar de las diferencias. Ahora se mantiene como el proyecto Open Diffy.
- Las conversiones de sistemas financieros y de nómina han usado la ejecución en paralelo durante décadas, operando los sistemas antiguo y nuevo lado a lado y conciliando las salidas antes de retirar el antiguo.

## Patrones relacionados

- [Rama por abstracción](../rama-por-abstracción/): proporciona la costura donde normalmente vive una ejecución en paralelo, y el interruptor que realiza el cambio final.
- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): mueve la funcionalidad pieza por pieza; una ejecución en paralelo verifica cada pieza antes de cambiarla.
- [Réplica de tráfico](../réplica-de-tráfico/): duplica las solicitudes en la capa de red y descarta la respuesta de la copia; útil para alimentar a un candidato, callada respecto a la corrección.
- [Lanzamiento oscuro](../lanzamiento-oscuro/): ejercita funcionalidad escondida en producción, normalmente para probar la capacidad en lugar de la equivalencia.
- [Lanzamiento canario](../lanzamiento-canario/): el paso después de una ejecución en paralelo, cuando una rebanada de personas usuarias empieza a recibir las respuestas nuevas.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): enciende y apaga el experimento y realiza el cambio final.
- [Prueba de caracterización](../prueba-de-caracterización/): fija el comportamiento heredado con ejemplos grabados fuera de línea; una ejecución en paralelo hace lo mismo contra el tráfico en vivo.
- [Pruebas A/B](../pruebas-a-b/): compara comportamientos deliberadamente distintos por resultado de negocio, la meta opuesta.

## Referencias y lecturas adicionales

- Sam Newman, *Monolith to Microservices*, O'Reilly Media, 2019, capítulo 3 (el patrón Parallel Run, y la variación «verify branch by abstraction»). <https://samnewman.io/books/monolith-to-microservices/>
- Jesse Toth, «Scientist: Measure Twice, Cut Once», The GitHub Blog, 2016. <https://github.blog/2016-02-03-scientist/>
- Vicent Martí, «Move Fast and Fix Things», The GitHub Blog, 2015. <https://github.blog/2015-12-15-move-fast/>
- GitHub, repositorio de código fuente y documentación de Scientist. <https://github.com/github/scientist>
- Repositorio de código fuente de Scientist.NET. <https://github.com/scientistproject/Scientist.net>
- Repositorio de código fuente de Open Diffy. <https://github.com/opendiffy/diffy>
- Martin Fowler, «BranchByAbstraction», martinfowler.com, 2014. <https://martinfowler.com/bliki/BranchByAbstraction.html>
- Microsoft, «Strangler Fig pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig>
- Wikipedia, «Parallel running». <https://en.wikipedia.org/wiki/Parallel_running>
