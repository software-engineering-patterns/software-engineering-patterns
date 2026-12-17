---
title: Procesos secuenciales comunicantes
slug: procesos-secuenciales-comunicantes
category: concurrency
kind: pattern
summary: Estructura un programa concurrente como procesos secuenciales independientes que no comparten estado y se coordinan solo enviando valores por canales.
aliases:
  - Canales
  - Comparte memoria comunicando
  - Communicating Sequential Processes
  - CSP
  - Channels
  - Share memory by communicating
tags:
  - message-passing
  - channels
  - pipelines
  - process-calculus
related:
  - modelo-de-actores
  - productor-consumidor
  - contrapresión
  - tuberías-y-filtros
  - concurrencia-estructurada
  - estado-mutable-compartido
  - futuro-y-promesa
  - consumidores-en-competencia
---
# Procesos secuenciales comunicantes

## Resumen

Los procesos secuenciales comunicantes (CSP, por sus siglas en inglés) construyen un programa concurrente a partir de pequeños procesos secuenciales que nunca comparten memoria. Se coordinan enviando valores por canales: un envío espera hasta que un receptor toma el valor (o hasta que un búfer acotado tiene espacio), y una recepción espera hasta que llega un valor. El canal se vuelve la unidad de sincronización, así que los pipelines, la distribución y la concentración salen de un puñado de piezas simples.

## También conocido como

CSP; «canales» (channels) en la charla cotidiana de programación. La comunidad de Go resume el estilo como «No te comuniques compartiendo memoria; en cambio, comparte memoria comunicando» (Share memory by communicating).

## Intención

Reemplazar los candados alrededor de los datos compartidos con comunicación explícita, para que cada pieza de código concurrente sea un ciclo secuencial simple y cada interacción entre piezas sea visible como un envío o una recepción sobre un canal con nombre.

## Problema

Un servicio de procesamiento de pedidos recibe pedidos desde un extremo HTTP, envía cada uno a una API de puntuación de fraude y luego lo envía o lo retiene para revisión manual. La entrada llega en ráfagas: un correo de marketing puede traer 2,000 pedidos en un minuto. La API de fraude es lenta (unos 300 ms por llamada) y el contrato permite como máximo cuatro llamadas concurrentes.

La primera versión mete los pedidos en un arreglo compartido, y un conjunto de temporizadores sondea el arreglo, revisa un contador de llamadas de fraude en curso y mete los resultados en un segundo arreglo para la preparación de pedidos. El código funciona en un día tranquilo. Durante la ráfaga, el primer arreglo crece sin límite porque nada le dice a la entrada que vaya más lento. Dos sondeadores de vez en cuando toman el mismo pedido porque el paso de «tomar del arreglo» y el paso de «marcar como tomado» están separados por un `await`. El apagado es una adivinanza: el proceso espera cinco segundos y espera que los arreglos estén vacíos. Cada uno de estos errores vive en el código de coordinación, no en la lógica de negocio, y el código de coordinación está embarrado en tres módulos.

## Contexto y fuerzas

- **Las etapas van a velocidades distintas.** Un productor rápido que alimenta a un consumidor lento necesita una forma de frenar, o la memoria paga la diferencia.
- **La concurrencia debe limitarse.** Las APIs externas, las bases de datos y los CPUs tienen límites de capacidad que debes respetar.
- **Las colas compartidas necesitan bloqueo cuidadoso.** Las carreras de «revisar y luego tomar» aparecen cada vez que varios workers comparten una estructura mutable.
- **El apagado debe ser ordenado.** Cada elemento en curso debería terminar, y cada etapa debería enterarse de que ya no viene más entrada.
- **El código secuencial es fácil de leer.** Un ciclo que recibe, procesa y envía es algo que cualquiera del equipo puede seguir.
- **La coordinación debería ser visible.** Quieres ver la estructura de comunicación del sistema, no reconstruirla a partir de banderas y contadores.

## Solución

El artículo de 1978 de Tony Hoare, «Communicating Sequential Processes», propuso que la entrada y la salida son primitivas básicas de programación y que la composición paralela de procesos secuenciales es la forma fundamental de estructurar la concurrencia. En el artículo, los procesos se nombraban entre sí directamente y la comunicación era un encuentro síncrono. Trabajos posteriores (el libro de 1985 de Hoare, el lenguaje occam y, con el tiempo, Newsqueak, Limbo y Go) hicieron del canal un valor de primera clase que los procesos comparten, que es la forma que usa la mayoría de las personas desarrolladoras hoy. La teoría continúa como un [cálculo de procesos](https://en.wikipedia.org/wiki/Process_calculus) con herramientas que pueden revisar los diseños en busca de interbloqueos.

El patrón de trabajo tiene unas cuantas reglas:

- **Los procesos** son código secuencial: un ciclo que recibe de algunos canales y envía a otros. Tienen su propio estado local y no comparten nada.
- **Los canales** llevan valores entre procesos. Un canal *sin búfer* es un encuentro: quien envía espera hasta que un receptor toma el valor. Un canal *con búfer* de capacidad *n* permite que quien envía se adelante *n* elementos y luego lo bloquea, lo que es [Contrapresión](../contrapresión/) integrada.
- **Cerrar** un canal les dice a los receptores que ya no vendrán más valores. Los receptores vacían lo que está en el búfer y luego se detienen, lo que te da un apagado limpio gratis.
- **La elección** (el `select` de Go, heredado de los comandos con guarda de Hoare) permite que un proceso espere en varios canales a la vez y proceda con el que esté listo primero, que es como se expresan los tiempos de espera y la cancelación.

Los participantes son los procesos, los canales entre ellos y el código de cableado que crea los canales, arranca los procesos y cierra las salidas cuando terminan los procesos que las alimentan.

Vale la pena decir con claridad la diferencia con el [Modelo de actores](../modelo-de-actores/). Un actor tiene una identidad y un buzón, y cualquiera con su dirección puede enviarle de forma asíncrona. Un proceso CSP es anónimo; lo que tiene identidad es el canal, y muchos procesos pueden leer de o escribir en el mismo canal. Los actores enfatizan *quién* recibe; CSP enfatiza *la conexión* y la sincronización que implica.

## Estructura

```mermaid
flowchart LR
    I[Intake process] -- "orders (capacity 100)" --> W1[Fraud scorer 1]
    I -- orders --> W2[Fraud scorer 2]
    I -- orders --> W3[Fraud scorer 3]
    I -- orders --> W4[Fraud scorer 4]
    W1 -- "scored (capacity 20)" --> F[Fulfillment process]
    W2 -- scored --> F
    W3 -- scored --> F
    W4 -- scored --> F
```

El proceso de entrada envía cada pedido a un canal `orders` con búfer. Cuatro procesos de puntuación reciben del mismo canal, así que cada pedido va exactamente a uno de ellos, lo que da distribución sin ningún paso de «marcar como tomado». Todos los procesos de puntuación envían a un solo canal `scored` (concentración) que vacía un único proceso de preparación de pedidos. Cuando la API es lenta, los búferes de `scored` y `orders` se llenan, y los envíos de la entrada empiezan a esperar: la desaceleración viaja río arriba por sí sola. Cuando la entrada termina, cierra `orders`; los procesos de puntuación salen de sus ciclos después de que el búfer se vacía; cuando todos terminan, el código de cableado cierra `scored`, y la preparación de pedidos termina.

## Ejemplo

JavaScript no tiene canales integrados, pero uno correcto cabe en una página. Esta versión admite canales sin búfer y con búfer, semántica de cierre e iteración con `for await`.

```typescript
export class ChannelClosedError extends Error {
  constructor() {
    super("send on closed channel");
    this.name = "ChannelClosedError";
  }
}

interface WaitingSender<T> {
  value: T;
  resolve: () => void;
  reject: (error: Error) => void;
}

export class Channel<T> implements AsyncIterable<T> {
  private readonly buffer: T[] = [];
  private readonly receivers: Array<(result: IteratorResult<T, undefined>) => void> = [];
  private readonly senders: WaitingSender<T>[] = [];
  private closed = false;

  constructor(private readonly capacity = 0) {}

  send(value: T): Promise<void> {
    if (this.closed) return Promise.reject(new ChannelClosedError());
    const receiver = this.receivers.shift();
    if (receiver) {
      receiver({ value, done: false }); // rendezvous: hand over directly
      return Promise.resolve();
    }
    if (this.buffer.length < this.capacity) {
      this.buffer.push(value);
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => this.senders.push({ value, resolve, reject }));
  }

  receive(): Promise<IteratorResult<T, undefined>> {
    if (this.buffer.length > 0) {
      const value = this.buffer.shift() as T;
      const sender = this.senders.shift();
      if (sender) {
        this.buffer.push(sender.value); // a waiting sender takes the freed slot
        sender.resolve();
      }
      return Promise.resolve({ value, done: false });
    }
    const sender = this.senders.shift();
    if (sender) {
      sender.resolve();
      return Promise.resolve({ value: sender.value, done: false });
    }
    if (this.closed) return Promise.resolve({ value: undefined, done: true });
    return new Promise((resolve) => this.receivers.push(resolve));
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    for (const receiver of this.receivers.splice(0)) receiver({ value: undefined, done: true });
    for (const sender of this.senders.splice(0)) sender.reject(new ChannelClosedError());
  }

  async *[Symbol.asyncIterator](): AsyncIterator<T> {
    for (;;) {
      const result = await this.receive();
      if (result.done) return;
      yield result.value;
    }
  }
}
```

Con los canales a la mano, el pipeline de pedidos son tres pequeños ciclos secuenciales y unas cuantas líneas de cableado. Cada ciclo se lee como código de un solo hilo.

```typescript
interface Order { id: string; customerId: string; totalCents: number }
interface ScoredOrder extends Order { riskScore: number }

declare function scoreOrder(order: Order): Promise<number>; // calls the fraud API
declare function ship(order: ScoredOrder): Promise<void>;
declare function holdForReview(order: ScoredOrder): Promise<void>;

export async function runOrderPipeline(
  incoming: AsyncIterable<Order>,
  fraudWorkers = 4,
): Promise<{ shipped: number; held: number }> {
  const orders = new Channel<Order>(100);
  const scored = new Channel<ScoredOrder>(20);

  const intake = (async () => {
    try {
      for await (const order of incoming) await orders.send(order); // waits when the buffer is full
    } finally {
      orders.close();
    }
  })();

  const scorers = Array.from({ length: fraudWorkers }, async () => {
    for await (const order of orders) {
      const riskScore = await scoreOrder(order);
      await scored.send({ ...order, riskScore });
    }
  });
  const scoringDone = Promise.all(scorers).finally(() => scored.close());

  const fulfillment = (async () => {
    let shipped = 0;
    let held = 0;
    for await (const order of scored) {
      if (order.riskScore < 0.8) {
        await ship(order);
        shipped++;
      } else {
        await holdForReview(order);
        held++;
      }
    }
    return { shipped, held };
  })();

  await Promise.all([intake, scoringDone]);
  return fulfillment;
}
```

Mira lo que falta. No hay un contador «en curso», porque existen exactamente cuatro ciclos de puntuación y cada uno maneja un pedido a la vez. No hay sondeo, porque las recepciones esperan. No hay temporizador de apagado, porque el cierre se propaga en cascada desde la entrada hasta la preparación de pedidos. Y la memoria se mantiene acotada a unos 120 pedidos en los búferes, sin importar qué tan grande sea la ráfaga.

## Cuándo usarlo

- El trabajo fluye por etapas (analizar, enriquecer, puntuar, guardar) que van a velocidades distintas y necesitan búferes acotados entre ellas.
- Necesitas un número fijo de workers concurrentes que extraen de una fuente compartida, con cada elemento manejado exactamente una vez.
- El apagado y el vaciado deben ser predecibles: terminar lo que está en curso y luego detenerse.
- Quieres expresar los tiempos de espera, la cancelación y «lo que llegue primero» como esperar en varios canales.
- Quieres que la estructura de comunicación del sistema sea lo bastante explícita para dibujarla, revisarla o incluso verificarla con modelos.

## Cuándo no usarlo

- Cada pieza de estado tiene un dueño natural al que muchas partes no relacionadas deben dirigirse por nombre, como un carrito de compras por cliente. El [Modelo de actores](../modelo-de-actores/) encaja mejor.
- El trabajo es una sola solicitud que se distribuye en unas cuantas llamadas y se une; los combinadores de [Futuro y promesa](../futuro-y-promesa/) son más simples que los canales.
- La comunicación debe cruzar fronteras de proceso o de máquina con durabilidad. Usa un broker de mensajes; los canales en memoria lo pierden todo en una caída.
- Los datos compartidos son una caché de mayormente lecturas o un contador. Un candado, un atómico o la [Copia en escritura](../copia-en-escritura/) son menos código que un proceso dueño del contador.
- El diseño necesita muchos canales con esperas entrelazadas complejas. Los canales sin búfer facilitan construir ciclos que se interbloquean.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada proceso es código secuencial fácil de leer y probar | Los ciclos de canales pueden interbloquearse, y el entorno de ejecución quizá solo lo detecte cuando todo se detiene |
| Los canales acotados dan contrapresión sin maquinaria extra | Los búferes demasiado chicos serializan las etapas; los demasiado grandes esconden la sobrecarga |
| Cerrar canales da un apagado limpio y en cascada | Los errores necesitan canales explícitos o una señal de cancelación compartida; no se propagan solos |
| La distribución y la concentración no necesitan candados ni banderas de «tomado» | Fugas al estilo de las goroutines: un proceso bloqueado para siempre en un canal que nadie lee |
| El grafo de comunicación es explícito y puede analizarse formalmente | La elección sobre muchos canales (`select`) es difícil de implementar bien sin soporte del entorno de ejecución |

La tensión central está entre la sincronización explícita y el acoplamiento oculto. CSP hace visible cada punto de coordinación como un envío o una recepción, lo que es un gran avance frente a los candados dispersos por las estructuras de datos. Esa explicitud también significa que un envío bloqueado es una espera real, y que un receptor olvidado es un cuelgue real. Mantén acíclicos los grafos cuando puedas, dale a cada canal exactamente un responsable de cerrarlo (el proceso o el código de cableado dueño de sus productores) y trata la cancelación como una entrada de primera clase de cada ciclo.

## Notas de implementación

- **Un responsable de cerrar por canal.** Cierra un canal desde el lado productor, y solo cuando todos los productores hayan terminado, como hace `scoringDone` arriba. Los receptores nunca deberían cerrar.
- **Propaga los errores a propósito.** Si `scoreOrder` lanza un error, ese proceso de puntuación se detiene mientras los demás continúan, y si todos se detienen, la entrada espera para siempre en un canal lleno. El código de producción debería pasarle un `AbortSignal` a cada proceso y cerrar o vaciar los canales al abortar, que es lo que automatizan los alcances de la [Concurrencia estructurada](../concurrencia-estructurada/).
- **Elige los tamaños de búfer con intención.** Cero significa entrega al mismo paso. Un búfer pequeño suaviza las variaciones. Un búfer grande es una cola, y las colas necesitan monitoreo.
- **`select` requiere cuidado.** Implementar `select` correctamente significa registrar interés en varios canales y retirarse de todos los demás en cuanto uno se dispara. Usa una biblioteca o un entorno de ejecución que lo proporcione en lugar de poner promesas a competir, lo que puede perder valores.
- **Prefiere pasar la propiedad.** Envía un valor y deja de usarlo. En los lenguajes con montículos compartidos, enviar un objeto mutable y seguir modificándolo reintroduce las carreras de datos.
- **Prueba con búferes diminutos.** Ejecutar las pruebas con capacidad cero o uno saca a la luz las suposiciones de orden y los interbloqueos que esconden los búferes grandes.

## Usos conocidos

- Las goroutines, los canales y `select` de Go, el sistema de estilo CSP más usado hoy.
- occam y el transputer de Inmos, que implementaban los canales CSP en enlaces de hardware.
- La biblioteca core.async de Clojure, que trajo los canales al estilo de Go a la JVM y a ClojureScript.
- `Channel` y `select` de las corrutinas de Kotlin.
- `std::sync::mpsc` de Rust y el crate crossbeam-channel.
- El verificador de refinamiento FDR, que verifica modelos CSP de sistemas concurrentes y críticos para la seguridad.

## Patrones relacionados

- [Modelo de actores](../modelo-de-actores/): paso de mensajes con actores con nombre y buzones asíncronos, donde CSP usa procesos anónimos y canales compartidos.
- [Productor-consumidor](../productor-consumidor/): un búfer acotado entre productores y consumidores; un canal con búfer es exactamente ese búfer.
- [Contrapresión](../contrapresión/): los canales acotados la implementan de forma natural bloqueando a quienes envían.
- [Tuberías y filtros](../tuberías-y-filtros/): el estilo arquitectónico que los pipelines de CSP realizan dentro de un proceso.
- [Consumidores en competencia](../consumidores-en-competencia/): la versión de sistema de mensajería de varios procesos de puntuación que leen un canal.
- [Concurrencia estructurada](../concurrencia-estructurada/): alcances que cancelan y unen juntos a todos los procesos de un pipeline.
- [Estado mutable compartido](../estado-mutable-compartido/): la alternativa que CSP está diseñado para evitar.
- [Futuro y promesa](../futuro-y-promesa/): resultados de una sola vez, donde un canal lleva una secuencia.

## Referencias y lecturas adicionales

- C. A. R. Hoare, «Communicating Sequential Processes», *Communications of the ACM*, 21(8), 1978. <https://doi.org/10.1145/359576.359585>
- C. A. R. Hoare, *Communicating Sequential Processes*, Prentice Hall International, 1985.
- A. W. Roscoe, *The Theory and Practice of Concurrency*, Prentice Hall, 1997.
- Alan A. A. Donovan y Brian W. Kernighan, *The Go Programming Language*, Addison-Wesley, 2015. Los capítulos 8 y 9 cubren las goroutines, los canales y las variables compartidas.
- Andrew Gerrand, «Share Memory By Communicating», The Go Blog, 2010. <https://go.dev/blog/codelab-share>
- The Go Authors, «Effective Go», sección «Concurrency». <https://go.dev/doc/effective_go>
- Rob Pike, «Concurrency is not Parallelism», charla en Heroku Waza, 2012. <https://go.dev/talks/2012/waza.slide>
- Wikipedia, «Communicating sequential processes». <https://en.wikipedia.org/wiki/Communicating_sequential_processes>
