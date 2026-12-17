---
title: Fachada envolvente
slug: fachada-envolvente
category: object-oriented-design
kind: pattern
summary: Encapsula una API de bajo nivel basada en funciones (como las llamadas al sistema operativo) dentro de clases pequeñas, cohesivas y seguras en tipos que gestionan por ti los manejadores, los errores y la limpieza.
aliases:
  - Wrapper Facade
tags:
  - posa
  - encapsulation
  - portability
  - resource-management
related:
  - fachada
  - adaptador
  - pasarela
  - proxy
  - ocultamiento-de-información
  - capa-anticorrupción
  - módulo
---
# Fachada envolvente

## Resumen

Una fachada envolvente toma una API de bajo nivel que no es orientada a objetos (llamadas en bruto al sistema operativo, una biblioteca de C, un binding nativo con manejadores enteros y códigos de error) y envuelve las funciones relacionadas y los datos que comparten en una pequeña clase con una interfaz segura en tipos. La clase es dueña del manejador, convierte los códigos de error en excepciones y garantiza la limpieza. A diferencia de una [Fachada](../fachada/) clásica, no oculta un subsistema grande detrás de uno más simple; le da a un grupo de funciones primitivas una piel segura, portable y con forma de objeto, método por método. El patrón viene de *Pattern-Oriented Software Architecture, Volume 2* (POSA2) y del toolkit ACE (ADAPTIVE Communication Environment), donde las fachadas envolventes de sockets, hilos, mutex y archivos forman la capa inferior del framework.

## Intención

Encapsular las funciones y los datos que ofrece una API existente que no es orientada a objetos dentro de interfaces de clase orientadas a objetos más concisas, robustas, portables, mantenibles y cohesivas.

## Problema

Imagina un servicio de almacén que lleva en el disco local un diario de solo añadir con los movimientos de existencias, para poder reconstruir su estado después de una caída. Por durabilidad usa la API de archivos de bajo nivel de Node.js, basada en descriptores: `openSync` devuelve un entero, `writeSync` recibe ese entero, `fsyncSync` lo vacía a disco, `closeSync` lo libera.

La primera versión está escrita en línea en tres lugares: el registrador de movimientos, el trabajo nocturno de compactación y una herramienta de soporte que reproduce el diario. Cada uno abre el archivo con una cadena de banderas ligeramente distinta (`"a"`, `"a+"`, `"as"`), y uno olvida hacer `fsync`, así que un corte de luz pierde los últimos segundos de movimientos. El trabajo de compactación fuga un descriptor cada vez que una escritura lanza un error, porque la llamada a `closeSync` está después de la escritura en lugar de en un `finally`. Después de unas semanas en producción el proceso llega al límite de archivos abiertos del sistema operativo y se cae a las 3 de la madrugada

Nada en ninguna llamada individual estaba mal. El problema es que la API te entrega un entero desnudo y una lista de reglas («siempre cierra», «haz fsync antes de confirmar», «la escritura puede ser parcial», «estas banderas significan estas cosas») y confía en que cada llamador las siga. Los enteros no saben que son descriptores de archivo, el compilador no puede distinguir un descriptor de un recuento de bytes y nada ata la limpieza a la adquisición. En otras plataformas las reglas vuelven a ser distintas, lo que hace de cada uso en línea un error de portabilidad esperando a ocurrir.

## Contexto y fuerzas

- **Las API de bajo nivel son poderosas e implacables.** Exponen exactamente lo que ofrecen el sistema operativo o la biblioteca, incluida cada forma de usarlo mal.
- **Los manejadores no tienen tipo.** Un descriptor de archivo, un socket y un semáforo son todos enteros; confundirlos compila sin problema.
- **Los errores llegan de formas inconsistentes.** Códigos de retorno, valores de `errno`, resultados centinela o excepciones con códigos específicos de cada plataforma.
- **La limpieza debe estar garantizada.** Los manejadores fugados son invisibles hasta que se llega a un límite, y entonces son catastróficos.
- **Portabilidad.** El mismo concepto (un archivo, un mutex, un socket) tiene llamadas distintas en plataformas distintas.
- **Eficiencia.** Envolver no debe agregar una sobrecarga significativa; estas llamadas a menudo están en rutas críticas.
- **Todavía necesitas el poder.** Ocultar por completo la API de bajo nivel hace imposibles los usos avanzados.

## Solución

Para cada grupo cohesivo de funciones de bajo nivel que operan sobre el mismo tipo de manejador, escribe una clase. La clase guarda el manejador como estado privado, expone un método por cada operación con significado, traduce los errores a excepciones (o a tipos de resultado) en un solo lugar y ata la liberación del manejador a la vida del objeto. Mantén delgado el envoltorio: los cuerpos de los métodos son cortos, en su mayoría llamadas de reenvío, para que el envoltorio agregue seguridad y no política.

Los participantes son:

- **Funciones**: la API de bajo nivel existente, como `open`, `write`, `fsync` y `close`.
- **Fachada envolvente**: una o más clases que encapsulan cada una un grupo de funciones relacionadas y el manejador que comparten. Sus métodos reenvían a las funciones, verifican los resultados y gestionan el manejador.
- **Cliente**: el código de la aplicación que usa la fachada envolvente en lugar de las funciones en bruto.

POSA2 lista varias actividades de implementación que hacen funcionar el patrón: agrupar las funciones en clases cohesivas, elegir un mecanismo de manejo de errores, definir los tipos que la API de bajo nivel deja implícitos y decidir qué salidas de emergencia de bajo nivel conservar. En los lenguajes con limpieza determinista esto también significa aplicar el modismo de [la adquisición de recursos es inicialización](https://en.wikipedia.org/wiki/Resource_acquisition_is_initialization) (RAII); TypeScript se acerca con la gestión explícita de recursos (declaraciones `using` y `Symbol.dispose`), introducida en TypeScript 5.2.

## Estructura

```mermaid
classDiagram
    class JournalFile {
        -fd: number
        -closed: boolean
        +openForAppend(path, options)$ JournalFile
        +append(data) void
        +sync() void
        +size() number
        +close() void
        +[Symbol.dispose]() void
    }
    class FileSystemError {
        +code: string
        +path: string
        +operation: string
    }
    class fs {
        <<low-level API>>
        +openSync(path, flags) number
        +writeSync(fd, buffer, offset, length) number
        +fsyncSync(fd) void
        +fstatSync(fd) Stats
        +closeSync(fd) void
    }
    class MovementRecorder {
        +record(movement) void
    }
    MovementRecorder ..> JournalFile : uses
    JournalFile ..> fs : forwards to
    JournalFile ..> FileSystemError : throws
```

Los clientes como el registrador de movimientos solo ven `JournalFile`. Cada uno de sus métodos reenvía a una o dos llamadas de bajo nivel, verifica el resultado y lanza un `FileSystemError` uniforme si falla. El descriptor nunca sale de la clase, así que no se puede confundir con otro entero, usar después de cerrarse ni fugar.

## Ejemplo

La fachada envolvente de abajo encapsula cinco funciones basadas en descriptores del módulo `node:fs` de Node.js. Maneja las escrituras parciales, hace explícitas las elecciones de banderas mediante un objeto de opciones tipado, convierte los errores una vez y soporta `using` para que el descriptor siempre se libere.

```typescript
import { openSync, writeSync, fsyncSync, fstatSync, closeSync, constants } from "node:fs";

const { O_WRONLY, O_APPEND, O_CREAT, O_SYNC } = constants;

export class FileSystemError extends Error {
  constructor(
    readonly operation: string,
    readonly path: string,
    readonly code: string,
    cause: unknown,
  ) {
    super(`${operation} failed for ${path}: ${code}`, { cause });
    this.name = "FileSystemError";
  }
}

export interface AppendOptions {
  /** Flush every write to stable storage before returning. */
  durable: boolean;
  /** Create the file if it does not exist. */
  create: boolean;
}

export class JournalFile implements Disposable {
  private closed = false;

  private constructor(private readonly fd: number, readonly path: string) {}

  static openForAppend(path: string, options: AppendOptions): JournalFile {
    // Bit flags replace the error-prone string modes; O_SYNC is POSIX-specific.
    const flags = O_WRONLY | O_APPEND | (options.create ? O_CREAT : 0) | (options.durable ? O_SYNC : 0);
    const fd = JournalFile.call("open", path, () => openSync(path, flags, 0o640));
    return new JournalFile(fd, path);
  }

  append(data: string | Uint8Array): void {
    const buffer = typeof data === "string" ? Buffer.from(data, "utf8") : Buffer.from(data);
    let offset = 0;
    while (offset < buffer.length) {
      // writeSync may write fewer bytes than asked; loop until done.
      offset += this.guarded("write", () => writeSync(this.fd, buffer, offset, buffer.length - offset));
    }
  }

  sync(): void {
    this.guarded("fsync", () => fsyncSync(this.fd));
  }

  size(): number {
    return this.guarded("fstat", () => fstatSync(this.fd).size);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    JournalFile.call("close", this.path, () => closeSync(this.fd));
  }

  [Symbol.dispose](): void {
    this.close();
  }

  private guarded<T>(operation: string, fn: () => T): T {
    if (this.closed) throw new FileSystemError(operation, this.path, "EBADF", new Error("file is closed"));
    return JournalFile.call(operation, this.path, fn);
  }

  private static call<T>(operation: string, path: string, fn: () => T): T {
    try {
      return fn();
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? "UNKNOWN";
      throw new FileSystemError(operation, path, code, error);
    }
  }
}
```

El código cliente ahora se lee como el dominio al que sirve. El descriptor, las cadenas de banderas, el bucle de escrituras parciales y la traducción de errores desaparecen de la vista, y `using` libera el archivo aun cuando escapa una excepción:

```typescript
interface StockMovement {
  sku: string;
  delta: number;
  reason: "receipt" | "pick" | "adjustment";
  at: string;
}

export function recordMovements(journalPath: string, movements: readonly StockMovement[]): number {
  using journal = JournalFile.openForAppend(journalPath, { durable: true, create: true });
  for (const movement of movements) {
    journal.append(JSON.stringify(movement) + "\n");
  }
  return journal.size(); // closed automatically when the function exits, even on error
}

try {
  const bytes = recordMovements("/var/lib/warehouse/movements.jsonl", [
    { sku: "PALLET-7", delta: 40, reason: "receipt", at: new Date().toISOString() },
    { sku: "PALLET-7", delta: -3, reason: "pick", at: new Date().toISOString() },
  ]);
  console.log(`journal is now ${bytes} bytes`);
} catch (error) {
  if (error instanceof FileSystemError && error.code === "ENOSPC") {
    alertOperations("Warehouse journal disk is full");
  }
  throw error;
}

declare function alertOperations(message: string): void;
```

La declaración `using` requiere TypeScript 5.2 o posterior con la biblioteca `esnext.disposable` (o un ajuste `lib` que la incluya) y un entorno de ejecución que ofrezca `Symbol.dispose`, como las versiones recientes de Node.js. Donde no estén disponibles, un `try`/`finally` alrededor del cuerpo con un `close()` explícito da la misma garantía.

Dos detalles importan. Primero, sigue siendo delgado: `append`, `sync`, `size` y `close` corresponden cada uno a una función de bajo nivel, así que cualquiera que conozca la API subyacente puede predecir lo que hace el envoltorio. Segundo, no es un objeto de dominio. No sabe nada de movimientos de existencias; eso pertenece al código de arriba, que es donde viviría una [Pasarela](../pasarela/) o un repositorio más ricos.

## Cuándo usarlo

- Tu código llama a un sistema operativo, a una biblioteca de C o a un binding nativo que usa manejadores en bruto, banderas y códigos de error.
- La misma secuencia de bajo nivel (abrir, configurar, usar, liberar) se repite en varios lugares y sigue saliendo sutilmente mal.
- Necesitas que una base de código se ejecute en varias plataformas cuyas API de bajo nivel difieren.
- Quieres que las fugas de recursos sean imposibles por construcción y no por revisión de código.
- Estás construyendo un framework cuyas capas superiores nunca deberían ver un manejador en bruto, como ACE construye su reactor y su aceptador encima de envoltorios de sockets y eventos.

## Cuándo no usarlo

- La API ya es orientada a objetos y segura. Envolver el `FileHandle` basado en promesas de Node.js en otra clase con los mismos métodos agrega una capa y nada más.
- Quieres simplificar todo un subsistema en unas cuantas operaciones de alto nivel. Eso es una [Fachada](../fachada/), a la que se le permite ocultar y combinar muchas llamadas.
- Necesitas que una interfaz existente se ajuste a otra distinta que tu código espera. Eso es un [Adaptador](../adaptador/).
- Quieres traducir el modelo de un sistema externo al lenguaje de tu dominio. Eso es una [Pasarela](../pasarela/) o una [Capa anticorrupción](../capa-anticorrupción/), que llevan un significado de dominio que una fachada envolvente evita a propósito.
- Usas la llamada de bajo nivel en exactamente un lugar. Una función bien comentada basta hasta que aparezca un segundo llamador.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Manejadores seguros en tipos; el mal uso falla en tiempo de compilación o con un error claro | Una capa más que aprender y mantener |
| Limpieza garantizada mediante la vida del objeto o `using` | Los envoltorios se quedan atrás de la API subyacente cuando esta agrega funcionalidades |
| Un solo lugar para traducir errores y manejar peculiaridades como las escrituras parciales | Los envoltorios delgados tientan a la gente a agregar política, convirtiéndolos en envoltorios gruesos y con opiniones |
| Portar es más fácil: solo cambia el envoltorio por plataforma | Ocultar el manejador puede bloquear usos avanzados a menos que ofrezcas una salida de emergencia |
| Las capas superiores se vuelven más simples y se pueden probar contra una interfaz pequeña | Una pequeña sobrecarga por llamada, normalmente despreciable |

La tensión central está entre la seguridad y la transparencia. Cuanto más impone el envoltorio (siempre fsync, siempre cerrar, nunca exponer el descriptor), más seguros y simples se vuelven quienes lo usan, y más difícil es hacer algo que quien escribió el envoltorio no anticipó. Mantén delgadas y predecibles las fachadas envolventes, refleja las operaciones subyacentes y empuja la política (retención, formatos, reintentos) hacia las capas de arriba.

## Notas de implementación

- **Agrupa por manejador, no por archivo de encabezado.** Una clase por tipo de recurso (archivo, socket, mutex, proceso) mantiene cohesivo cada envoltorio.
- **Traduce los errores en exactamente una función.** El auxiliar privado `call` de arriba es el único lugar que sabe cómo informa de los fallos la API subyacente.
- **Haz irrepresentables los estados inválidos.** Un constructor privado más una fábrica estática significan que un `JournalFile` siempre tiene un descriptor abierto hasta que se cierra.
- **Haz idempotente el cierre.** Los errores de doble cierre son comunes; protegerse con una bandera evita cerrar un número de descriptor que el sistema operativo quizá ya reutilizó.
- **Ofrece una salida de emergencia con cuidado.** Si quienes llaman de verdad necesitan el manejador en bruto (por ejemplo, para pasarlo a otra biblioteca nativa), exponlo mediante un método con un nombre claro y documenta los riesgos.
- **No ocultes el comportamiento bloqueante.** Si las llamadas envueltas son síncronas, dilo en los nombres o en la documentación; en Node.js, las llamadas síncronas de archivos bloquean el bucle de eventos.
- **Prueba con inyección de fallos.** Inyecta un módulo de bajo nivel falso que devuelva escrituras cortas, `ENOSPC` y errores al estilo de `EINTR` para demostrar que el envoltorio los maneja.

## Usos conocidos

- Las fachadas envolventes del toolkit ACE (`ACE_SOCK_Stream`, `ACE_Thread_Mutex`, `ACE_Process` y otras) sobre las llamadas al sistema de POSIX y Win32, de las que POSA2 destiló el patrón.
- La clase `FileHandle` de `fs/promises` de Node.js envuelve descriptores de archivo enteros, soporta la liberación asíncrona en versiones recientes y informa de los errores de manera uniforme.
- `java.io.FileOutputStream` y `java.net.Socket` de Java envuelven descriptores nativos y los cierran mediante `AutoCloseable`.
- `SafeHandle` y `FileStream` de .NET envuelven manejadores de Win32 y de POSIX con liberación garantizada.
- `std::thread` y `std::mutex` de la biblioteca estándar de C++ envuelven las API de hilos de la plataforma con RAII.

## Patrones relacionados

- [Fachada](../fachada/): simplifica todo un subsistema; una fachada envolvente envuelve un grupo de funciones más o menos con un método por función y agrega seguridad más que simplificación.
- [Adaptador](../adaptador/): convierte una interfaz en otra que espera un cliente; una fachada envolvente crea una interfaz de objetos donde no existía ninguna.
- [Pasarela](../pasarela/): envuelve un recurso externo con una interfaz en los términos de la aplicación; a menudo se ubica encima de fachadas envolventes.
- [Capa anticorrupción](../capa-anticorrupción/): traduce entre modelos de dominio; una capa mucho más gruesa que una fachada envolvente.
- [Proxy](../proxy/): ocupa el lugar de un objeto con la misma interfaz; una fachada envolvente envuelve funciones, no objetos.
- [Ocultamiento de información](../ocultamiento-de-información/): el envoltorio oculta la representación del manejador y las diferencias entre plataformas.
- [Módulo](../módulo/): en los lenguajes sin clases, un módulo con estado privado puede desempeñar el papel de fachada envolvente.

## Referencias y lecturas adicionales

- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. La descripción canónica de Wrapper Facade. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt, «Wrapper Facade: A Structural Pattern for Encapsulating Functions within Classes», *C++ Report*, 1999.
- Douglas C. Schmidt y Stephen D. Huston, *C++ Network Programming, Volume 1: Mastering Complexity with ACE and Patterns*, Addison-Wesley, 2001. Aplica las fachadas envolventes a los sockets, los hilos y la sincronización.
- The ADAPTIVE Communication Environment (ACE). <https://www.dre.vanderbilt.edu/~schmidt/ACE.html>
- Documentación de Node.js, «File system». <https://nodejs.org/api/fs.html>
- Notas de la versión 5.2 de TypeScript, «using Declarations and Explicit Resource Management». <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
- Wikipedia, «Resource acquisition is initialization». <https://en.wikipedia.org/wiki/Resource_acquisition_is_initialization>
