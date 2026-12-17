---
title: Acoplamiento secuencial
slug: acoplamiento-secuencial
category: anti-patterns
kind: anti-pattern
summary: Una clase solo funciona si los llamadores invocan sus métodos en un orden particular, y nada en su interfaz les dice cuál es ese orden.
aliases:
  - Acoplamiento temporal
  - Sequential Coupling
  - Temporal Coupling
tags:
  - api-design
  - coupling
  - object-oriented-design
  - encapsulation
related:
  - estado-de-tipo
  - constructor
  - método-plantilla
  - la-adquisición-de-recursos-es-inicialización
  - máquina-de-estados-finitos
  - campo-temporal
  - diseño-por-contrato
  - interfaz-fluida
---
# Acoplamiento secuencial

## Resumen

El acoplamiento secuencial es un objeto cuyos métodos se deben llamar en un orden fijo (`init()` antes de `load()`, `open()` antes de `write()`, `close()` antes de `submit()`) mientras que su interfaz te deja llamar a cualquiera de ellos en cualquier momento. El orden vive en la documentación, en la cabeza de los autores originales o en una excepción que se dispara en tiempo de ejecución. Cada llamador debe redescubrir el protocolo, y el compilador no puede ayudar, porque para el sistema de tipos cualquier secuencia es legal.

## También conocido como

Acoplamiento temporal (Temporal Coupling), el nombre que usan Andrew Hunt y David Thomas en *The Pragmatic Programmer* y Mark Seemann, quien lo llama un olor de diseño en el diseño de API (interfaz de programación de aplicaciones). Ten cuidado: en los sistemas distribuidos, «acoplamiento temporal» más a menudo significa que dos servicios deben estar disponibles al mismo tiempo para que una solicitud tenga éxito. Ese es un problema distinto con curas distintas ([Mensajería](../mensajería/) asíncrona, colas). Esta página trata del orden de las llamadas dentro de un objeto o módulo.

## Síntomas

- **Métodos llamados `init`, `setup`, `begin`, `start`, `open`, `prepare` o `configure`.** La definición de Wikipedia señala estos prefijos como la pista clásica. Un método público `initialize()` casi siempre significa que el constructor no terminó el trabajo.
- **Errores en tiempo de ejecución sobre el estado.** «Connection not open», «Not initialized», «Call prepare() first», «Builder already consumed». El objeto conoce el orden; solo que no lo puede expresar en tipos.
- **Campos que aceptan nulos que un método asigna y otro lee.** Un campo que es `undefined` hasta que se ejecuta `connect()`, protegido por `if (!this.socket) throw`, es el olor de [Campo temporal](../campo-temporal/) y el mecanismo del acoplamiento secuencial.
- **Mal comportamiento silencioso en lugar de errores.** La variante peor no lanza nada: llamar a `flush()` antes de `open()` no hace nada, y los datos se pierden. La analogía de Wikipedia es un coche que no choca cuando pisas el acelerador sin encender el motor; simplemente no se mueve.
- **Secuencias de llamadas copiadas y pegadas.** Cada llamador tiene las mismas cinco líneas en el mismo orden, porque ese es el único orden que funciona. Esas líneas son el protocolo, escrito una vez por llamador.
- **Pruebas que preparan los objetos paso a paso** y se rompen cuando alguien reordena la preparación.

## Causas

- **Construcción en dos fases.** Los frameworks y los patrones más antiguos que requieren un constructor sin argumentos acompañado de setters o de un método `init` empujan el trabajo real de construcción a una llamada separada.
- **Preparación asíncrona.** Los constructores en TypeScript no pueden ser `async`, así que a una clase que necesita una conexión de red le crece un `await client.connect()` que los llamadores deben recordar.
- **Envolver directamente un protocolo con estado.** Los descriptores de archivos, las transacciones de bases de datos, los terminales de pago y las colas de impresión tienen ciclos de vida reales. Exponer cada paso del protocolo como un método público refleja el protocolo de red en lugar de diseñar una API.
- **Crecimiento incremental.** Una clase empieza con un método. Un segundo método necesita algo de preparación, así que se añade un `prepare()` «por ahora». Después un `finish()` para limpiar.
- **Optimizar para la flexibilidad.** Los autores exponen cada paso para que los llamadores avanzados los puedan intercalar, y cada llamador ordinario paga por ello.

## Consecuencias

- **Los bugs se mueven del tiempo de compilación al tiempo de ejecución.** El orden es una precondición (en términos de [Diseño por contrato](../diseño-por-contrato/)) que ningún tipo verifica. El mal uso sale a la luz en producción, a veces como pérdida de datos en lugar de una excepción.
- **Los llamadores quedan acoplados a la máquina de estados interna del objeto.** Cambiar el protocolo (añadir un paso obligatorio `authenticate()`, por ejemplo) rompe en silencio a cada llamador que no lo conoce.
- **Fugas de recursos.** Si `close()` debe seguir a `open()`, cualquier llamador que lance una excepción entre ambos deja escapar una conexión, un descriptor de archivo o un bloqueo, a menos que cada llamador escriba el mismo `try`/`finally`.
- **La descubribilidad sufre.** El autocompletado ofrece todos los métodos en todo momento, así que un desarrollador nuevo no tiene forma de aprender el orden a partir del código mismo.
- **Riesgos de concurrencia.** Dos llamadores que comparten un objeto pueden intercalar pasos, así que el `begin()` de un llamador se topa con el `commit()` del otro.

## Ejemplo

Un servicio de almacén genera etiquetas de envío a través de la API de una empresa de mensajería. La empresa de mensajería requiere abrir un lote, añadir envíos, cerrar el lote (lo que fija los precios) y después enviarlo. La clase cliente refleja esos pasos.

```typescript
interface Shipment { orderId: string; weightGrams: number; postalCode: string }
interface CarrierHttp {
  post<T>(path: string, body: unknown): Promise<T>;
}

export class LabelBatchClient {
  private accountId?: string;
  private batchId?: string;
  private closed = false;

  constructor(private readonly http: CarrierHttp) {}

  configure(accountId: string): void {
    this.accountId = accountId;
  }

  async open(): Promise<void> {
    if (!this.accountId) throw new Error("configure() must be called before open()");
    const res = await this.http.post<{ batchId: string }>("/batches", { accountId: this.accountId });
    this.batchId = res.batchId;
  }

  async add(shipment: Shipment): Promise<void> {
    if (!this.batchId) throw new Error("Batch not open");
    if (this.closed) throw new Error("Batch already closed");
    await this.http.post(`/batches/${this.batchId}/shipments`, shipment);
  }

  async close(): Promise<void> {
    if (!this.batchId) throw new Error("Batch not open");
    await this.http.post(`/batches/${this.batchId}/close`, {});
    this.closed = true;
  }

  async submit(): Promise<string[]> {
    // Forgot to check "closed"; the carrier rejects it with an opaque 409.
    const res = await this.http.post<{ labelUrls: string[] }>(`/batches/${this.batchId}/submit`, {});
    return res.labelUrls;
  }
}

// Every caller must know the dance.
async function printNightlyLabels(http: CarrierHttp, shipments: Shipment[]): Promise<string[]> {
  const client = new LabelBatchClient(http);
  client.configure("ACME-WEST");
  await client.open();
  for (const s of shipments) await client.add(s); // if this throws, the batch stays open on the carrier side
  await client.close();
  return client.submit();
}
```

La clase tiene cinco métodos públicos y exactamente una forma correcta de llamarlos. `submit()` antes de `close()` devuelve un confuso HTTP 409 de la empresa de mensajería. Una excepción en el bucle `for` deja un lote abierto del lado de la empresa de mensajería, que cuenta contra un límite diario. Un segundo llamador que reutiliza el mismo cliente después de `submit()` recibe «Batch already closed» de `add()`. Nada en las firmas sugiere nada de esto.

## Solución refactorizada

Hay tres curas complementarias. Elige la más ligera que quite de los llamadores la carga del orden.

**1. Haz la preparación obligatoria en la construcción.** Los valores obligatorios van en los parámetros del constructor, y la preparación asíncrona va en una fábrica estática, así que un objeto que existe ya se puede usar. Eso quita `configure()` y `open()` del protocolo.

**2. Codifica los estados restantes en tipos.** Cada paso devuelve un objeto nuevo que expone solo las operaciones válidas en el siguiente estado. Esta es la técnica de [Estado de tipo](../estado-de-tipo/), relacionada con un [Constructor](../constructor/) por etapas. Un lote abierto tiene `add()` y `close()`; un lote cerrado solo tiene `submit()`. Los órdenes equivocados ya no compilan.

**3. Encárgate de la secuencia en lugar del llamador.** Cuando la mayoría de los llamadores quieren la misma secuencia completa, ofrece una sola función que la ejecute, con la limpieza garantizada. Esta es la idea de «ejecutar alrededor» detrás de [Método plantilla](../método-plantilla/) y de [La adquisición de recursos es inicialización](../la-adquisición-de-recursos-es-inicialización/): el llamador aporta la parte variable y la API aporta el orden.

```typescript
interface Shipment { orderId: string; weightGrams: number; postalCode: string }
interface CarrierHttp { post<T>(path: string, body: unknown): Promise<T> }

export class OpenBatch {
  private constructor(private readonly http: CarrierHttp, readonly batchId: string) {}

  static async open(http: CarrierHttp, accountId: string): Promise<OpenBatch> {
    const res = await http.post<{ batchId: string }>("/batches", { accountId });
    return new OpenBatch(http, res.batchId);
  }

  async add(shipment: Shipment): Promise<void> {
    await this.http.post(`/batches/${this.batchId}/shipments`, shipment);
  }

  async close(): Promise<ClosedBatch> {
    await this.http.post(`/batches/${this.batchId}/close`, {});
    return new ClosedBatch(this.http, this.batchId);
  }

  async abandon(): Promise<void> {
    await this.http.post(`/batches/${this.batchId}/cancel`, {});
  }
}

export class ClosedBatch {
  constructor(private readonly http: CarrierHttp, readonly batchId: string) {}

  async submit(): Promise<string[]> {
    const res = await this.http.post<{ labelUrls: string[] }>(`/batches/${this.batchId}/submit`, {});
    return res.labelUrls;
  }
}

// The common case: one call, ordering and cleanup handled inside.
export async function createLabels(
  http: CarrierHttp,
  accountId: string,
  shipments: readonly Shipment[],
): Promise<string[]> {
  const batch = await OpenBatch.open(http, accountId);
  try {
    for (const s of shipments) await batch.add(s);
  } catch (err) {
    await batch.abandon();
    throw err;
  }
  const closed = await batch.close();
  return closed.submit();
}

// Usage
declare const http: CarrierHttp;
const urls = await createLabels(http, "ACME-WEST", [
  { orderId: "ord-881", weightGrams: 1_200, postalCode: "94107" },
  { orderId: "ord-882", weightGrams: 450, postalCode: "10001" },
]);
console.log(`Printed ${urls.length} labels`);

// Advanced callers still get control, but the types enforce the order:
// (await OpenBatch.open(http, "ACME-WEST")).submit();  // compile error: no 'submit' on OpenBatch
```

La máquina de estados sigue existiendo, porque el protocolo de la empresa de mensajería tiene una, pero ahora es visible en los tipos: `OpenBatch` y `ClosedBatch` son los estados, y los métodos son las transiciones. No hay campos que acepten nulos ni verificaciones de «no está abierto», porque no se puede construir un `OpenBatch` que no esté abierto. La mayoría de los llamadores nunca ven los estados; llaman a `createLabels`.

En TypeScript 5.2 o posterior con la biblioteca `esnext.disposable` disponible, también puedes implementar `Symbol.asyncDispose` en `OpenBatch` y dejar que los llamadores escriban `await using batch = await OpenBatch.open(...)`, para que la limpieza se ejecute de forma automática al salir del ámbito. Esa es la forma a nivel de lenguaje de RAII (la adquisición de recursos es inicialización).

## Cuándo usarlo

Algunos requisitos de orden son aceptables e incluso esperados:

- **Protocolos de ciclo de vida muy conocidos.** `open`/`read`/`close` en los archivos y `begin`/`commit`/`rollback` en las transacciones de bases de datos son tan familiares que una envoltura delgada que los exponga está bien, sobre todo cuando también existe un ayudante de más alto nivel.
- **Bloques de construcción de bajo nivel detrás de una fachada más segura.** Un driver puede exponer los pasos crudos si el punto de entrada público de la biblioteca se encarga de la secuencia.
- **Hooks del ciclo de vida de un framework.** Los componentes de UI (interfaz de usuario) con callbacks `mount` y `unmount` están acoplados secuencialmente, pero es el framework, no la aplicación, quien los llama en orden. El [Principio de Hollywood](../principio-de-hollywood/) hace que esto sea seguro.
- **Código crítico para el rendimiento** donde asignar un objeto nuevo por cada transición de estado es mediblemente demasiado caro, y la API es interna con pocos llamadores.

## Cuándo no usarlo

- **Cuando el objeto es una API pública o de uso amplio.** Cada llamador paga por el protocolo, y cada cambio del protocolo rompe a algunos de ellos.
- **Cuando un paso faltante falla en silencio.** La pérdida de datos o las operaciones que no hacen nada son peores que las excepciones; rediseña para que el orden equivocado no pueda ocurrir.
- **Cuando los pasos retienen recursos.** Las conexiones, los bloqueos y los descriptores de archivos necesitan una limpieza garantizada, lo que significa una API que se encargue de la secuencia.
- **Cuando el orden existe solo porque la construcción se dividió.** Si `init()` solo termina lo que empezó el constructor, únelos.
- **Cuando todos los llamadores repiten la misma secuencia.** Escríbela una vez como una función y deja que los llamadores la usen.

## Patrones relacionados

- [Estado de tipo](../estado-de-tipo/): la cura a nivel de tipos; cada estado es un tipo distinto con solo sus operaciones válidas.
- [Constructor](../constructor/): un constructor por etapas o por pasos convierte un orden de construcción obligatorio en tipos, y un solo `build()` reemplaza los setters dispersos.
- [Método plantilla](../método-plantilla/): la refactorización clásica para el acoplamiento secuencial; el algoritmo base se encarga del orden y las subclases llenan los pasos.
- [La adquisición de recursos es inicialización](../la-adquisición-de-recursos-es-inicialización/): ata la preparación y la limpieza a la vida del objeto para que los llamadores no puedan olvidar ninguna de las dos.
- [Máquina de estados finitos](../máquina-de-estados-finitos/): hace explícito el protocolo oculto cuando los estados son muchos o las transiciones están guiadas por datos.
- [Campo temporal](../campo-temporal/): el olor de código de los campos válidos solo entre ciertas llamadas, el mecanismo usual detrás del acoplamiento secuencial.
- [Diseño por contrato](../diseño-por-contrato/): nombra el orden como una precondición; útil para documentarlo, aunque solo los tipos lo pueden imponer antes del tiempo de ejecución.
- [Interfaz fluida](../interfaz-fluida/): las llamadas encadenadas pueden esconder el orden (bueno) o crear cadenas obligatorias largas (malo); combínala con el estado de tipo para obtener la versión buena.

## Referencias y lecturas adicionales

- Wikipedia, «Sequential coupling». <https://en.wikipedia.org/wiki/Sequential_coupling>
- Andrew Hunt y David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999. La sección sobre el acoplamiento temporal y el diseño para la concurrencia.
- Mark Seemann, «Design Smell: Temporal Coupling», blog ploeh, 24 de mayo de 2011. Parte de su serie sobre el diseño de API poka-yoke (a prueba de errores). <https://blog.ploeh.dk/2011/05/24/DesignSmellTemporalCoupling/>
- Robert E. Strom y Shaula Yemini, «Typestate: A Programming Language Concept for Enhancing Software Reliability», *IEEE Transactions on Software Engineering*, 1986. El origen del estado de tipo.
- Wikipedia, «Typestate analysis». <https://en.wikipedia.org/wiki/Typestate_analysis>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Template Method y Builder.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. Los constructores para objetos con muchos parámetros, y los problemas de la construcción en dos fases.
- Bertrand Meyer, *Object-Oriented Software Construction*, 2.ª edición, Prentice Hall, 1997. Las precondiciones y los invariantes de clase como el contrato que un llamador debe respetar.
- Documentación de TypeScript, «TypeScript 5.2 release notes», para las declaraciones `using` y la gestión explícita de recursos. <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
