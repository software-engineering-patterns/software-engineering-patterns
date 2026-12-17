---
title: Abstracción con fugas
slug: abstracción-con-fugas
category: anti-patterns
kind: anti-pattern
summary: Una abstracción que dice esconder sus detalles subyacentes pero obliga a los llamadores a entenderlos de todos modos para obtener un comportamiento correcto o aceptable.
aliases:
  - Ley de las abstracciones con fugas
  - Leaky Abstraction
  - Law of Leaky Abstractions
tags:
  - abstraction
  - api-design
  - distributed-systems
  - performance
related:
  - ocultamiento-de-información
  - problema-de-consultas-n-1
  - e-s-conversadora
  - fachada-remota
  - repositorio
  - capa-anticorrupción
  - fachada
  - efecto-de-plataforma-interna
---
# Abstracción con fugas

## Resumen

Una abstracción con fugas es una interfaz que promete que puedes ignorar lo que hay debajo de ella, y después rompe esa promesa bajo carga, ante un fallo o en los bordes. El ensayo de 2002 de Joel Spolsky «The Law of Leaky Abstractions» enunció la regla general: «All non-trivial abstractions, to some degree, are leaky» (todas las abstracciones no triviales tienen fugas en algún grado). Las fugas son inevitables; el antipatrón es diseñar como si no lo fueran, de modo que las fugas sorprenden a los llamadores en forma de caídas, desplomes de rendimiento y errores confusos. Las buenas abstracciones admiten en su interfaz sus costes y sus modos de fallo importantes.

## También conocido como

La ley de las abstracciones con fugas, por el ensayo de Spolsky. Entre las ideas muy relacionadas están las [falacias de la computación distribuida](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing), que listan las fugas de «la red es solo una llamada a una función», y la ley de Hyrum, que dice que con suficientes usuarios de cada comportamiento observable de una interfaz va a depender alguien, diga lo que diga el contrato.

## Síntomas

- **«Necesitas saber cómo funciona por debajo».** La documentación de incorporación de una [abstracción](https://en.wikipedia.org/wiki/Abstraction_(computer_science)) incluye una sección sobre sus partes internas, porque de otro modo los llamadores no la pueden usar bien.
- **Rendimiento que depende de detalles invisibles.** Código que parece un bucle sobre una lista en memoria emite una consulta a la base de datos o una solicitud HTTP (Hypertext Transfer Protocol) por elemento.
- **Errores ajenos.** Un método llamado `getCustomer` lanza `ECONNRESET`, un código de interbloqueo de SQL o un estado HTTP 429, ninguno de los cuales mencionaba la interfaz.
- **Rodeos que pasan por fuera de la abstracción.** Los llamadores hacen un cast al tipo concreto, llaman a una salida de emergencia «cruda» o añaden pausas y reintentos fuera de la envoltura.
- **Comportamiento que cambia con la escala.** La abstracción funciona en el portátil del desarrollador y falla en producción con más datos, más latencia o más concurrencia.
- **Los ejemplos clásicos de Spolsky:** TCP (Transmission Control Protocol) presenta un flujo fiable hasta que se desconecta el cable; SQL esconde el plan de consulta hasta que una consulta es mil veces más lenta que otra equivalente; recorrer un array bidimensional por filas en lugar de por columnas cambia la velocidad por la caché.

## Causas

- **Esconder cosas que importan.** La latencia, el fallo parcial, el orden y el coste no son detalles que se puedan abstraer. Una interfaz que los esconde esconde información que los llamadores necesitan.
- **La transparencia de ubicación como objetivo.** «A Note on Distributed Computing» de Waldo, Wyant, Wollrath y Kendall sostuvo que hacer que los objetos remotos parezcan locales es un error, porque la latencia, el acceso a memoria, el fallo parcial y la concurrencia son fundamentalmente distintos.
- **Diseñar a partir del camino feliz.** La interfaz se moldeó alrededor de las llamadas exitosas; los tiempos de espera y los reintentos se atornillaron después.
- **Envolturas genéricas por el gusto de envolver.** Envolver una biblioteca rica en una «más simple» a menudo quita las funcionalidades que necesitas cuando las cosas salen mal, y añade una capa que tiene fugas en ambos sentidos.
- **Optimismo del mapeo objeto-relacional.** Tratar las tablas como grafos de objetos invita sorpresas de carga diferida; Ted Neward llamó a este terreno «el Vietnam de las ciencias de la computación» en su ensayo sobre el [desajuste de impedancia objeto-relacional](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch).

## Consecuencias

- **Desplomes de rendimiento.** El [Problema de consultas N+1](../problema-de-consultas-n-1/) y la [E/S conversadora](../e-s-conversadora/) son resultados típicos de una abstracción que hace que las llamadas remotas parezcan gratis.
- **Gestión de errores frágil.** Los llamadores ignoran los errores desconocidos o los capturan comparando cadenas de capas que se supone que no conocen.
- **Abstracciones que ahorran tiempo al aprender pero cuestan tiempo al depurar.** El punto de Spolsky: la abstracción acelera la escritura del código, pero de todos modos necesitas entender la capa de abajo cuando algo sale mal.
- **Acoplamiento a través de la fuga.** Una vez que los llamadores dependen del comportamiento subyacente, no puedes cambiar la implementación sin romperlos, lo que anula el propósito de la abstracción.
- **Falsa confianza.** Los equipos suponen que un componente es intercambiable porque la interfaz lo dice, y después aprenden lo contrario durante una migración.

## Ejemplo

Un equipo de tienda en línea envolvió la API REST (Representational State Transfer) de su servicio de clientes en un repositorio para que el código de la aplicación «no necesite saber de HTTP»:

```typescript
interface Customer { id: string; name: string; tier: "standard" | "gold" }

export interface CustomerRepository {
  get(id: string): Promise<Customer>;
}

export class HttpCustomerRepository implements CustomerRepository {
  constructor(private readonly baseUrl: string) {}

  async get(id: string): Promise<Customer> {
    const response = await fetch(`${this.baseUrl}/customers/${encodeURIComponent(id)}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as Customer;
  }
}

// Application code, written against the "simple" interface.
export async function goldCustomersWithOpenOrders(
  orders: { customerId: string }[],
  customers: CustomerRepository,
): Promise<Customer[]> {
  const result: Customer[] = [];
  for (const order of orders) {
    const customer = await customers.get(order.customerId); // one network round trip per order
    if (customer.tier === "gold") result.push(customer);
  }
  return result;
}
```

La interfaz parece una búsqueda en un mapa. En producción, un informe sobre 5000 pedidos hace 5000 llamadas HTTP secuenciales de 40 ms cada una: más de tres minutos. Cuando el servicio de clientes limita la tasa de la ráfaga, los llamadores ven `Error: HTTP 429` y no tienen idea de si reintentar. Un cliente inexistente y un servicio inalcanzable salen a la superficie como errores genéricos. No hay tiempo de espera, así que una sola respuesta lenta detiene todo el informe. Cada uno de estos comportamientos viene de la red que la interfaz decía esconder.

## Solución refactorizada

No puedes quitar las fugas, así que haz que las importantes sean parte del contrato. Diseña la interfaz alrededor de los costes reales: operaciones por lotes donde los viajes de ida y vuelta son caros, tiempos de espera y cancelación explícitos, y errores expresados en los términos del llamador con suficiente información para decidir qué hacer.

```typescript
interface Customer { id: string; name: string; tier: "standard" | "gold" }

export type CustomerLookupError =
  | { kind: "not-found"; id: string }
  | { kind: "unavailable"; retryAfterMs?: number }
  | { kind: "timeout"; afterMs: number };

export class CustomerLookupFailed extends Error {
  constructor(readonly detail: CustomerLookupError) { super(`Customer lookup failed: ${detail.kind}`); }
}

export interface CustomerDirectory {
  /** One remote call for up to 500 ids. Missing ids are absent from the map. */
  getMany(ids: readonly string[], options: { timeoutMs: number }): Promise<Map<string, Customer>>;
}

export class HttpCustomerDirectory implements CustomerDirectory {
  static readonly maxBatch = 500;
  constructor(private readonly baseUrl: string) {}

  async getMany(ids: readonly string[], { timeoutMs }: { timeoutMs: number }): Promise<Map<string, Customer>> {
    const unique = [...new Set(ids)];
    const result = new Map<string, Customer>();
    for (let i = 0; i < unique.length; i += HttpCustomerDirectory.maxBatch) {
      const batch = unique.slice(i, i + HttpCustomerDirectory.maxBatch);
      let response: Response;
      try {
        response = await fetch(`${this.baseUrl}/customers:batchGet`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ids: batch }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        if (error instanceof DOMException && error.name === "TimeoutError") {
          throw new CustomerLookupFailed({ kind: "timeout", afterMs: timeoutMs });
        }
        throw new CustomerLookupFailed({ kind: "unavailable" });
      }
      if (response.status === 429 || response.status >= 500) {
        const retryAfter = Number(response.headers.get("retry-after"));
        throw new CustomerLookupFailed({ kind: "unavailable", retryAfterMs: retryAfter ? retryAfter * 1000 : undefined });
      }
      for (const customer of (await response.json()) as Customer[]) result.set(customer.id, customer);
    }
    return result;
  }
}

// Usage: the caller sees the cost model (batching, timeout) and handles failures in its own terms.
export async function goldCustomersWithOpenOrders(
  orders: { customerId: string }[],
  directory: CustomerDirectory,
): Promise<Customer[]> {
  const customers = await directory.getMany(orders.map((o) => o.customerId), { timeoutMs: 2_000 });
  return [...customers.values()].filter((c) => c.tier === "gold");
}
```

El informe ahora hace diez llamadas en lugar de 5000. El nombre `CustomerDirectory` y la firma de `getMany` con un tiempo de espera le dicen a quien lee que esto es una búsqueda remota, no una colección. Los errores son un conjunto pequeño y cerrado con el que el llamador puede actuar: reintentar después de una pausa, informar de un registro que falta o rendirse. Los detalles de HTTP siguen escondidos, que es la parte útil de la abstracción; lo que ya no está escondido es el coste y el comportamiento ante fallos, que los llamadores siempre necesitaron.

Algunas pautas prácticas:

- **Esconde el mecanismo, expón el coste.** Los llamadores no necesitan el formato de red; sí necesitan saber que una llamada es remota, lenta o limitada.
- **Traduce los errores en la frontera.** Una [Capa anticorrupción](../capa-anticorrupción/) o un adaptador debería mapear los errores ajenos a errores del dominio, conservando el original como causa para la depuración.
- **Prefiere las interfaces remotas de grano grueso.** La [Fachada remota](../fachada-remota/) existe precisamente porque las interfaces de grano fino dejan escapar la latencia.
- **Conoce una capa más abajo.** El consejo práctico de Spolsky: de todos modos necesitas aprender qué hay debajo de la abstracción que usas, porque tarde o temprano la vas a depurar.
- **Documenta el comportamiento observable que estás dispuesto a mantener** y pruébalo, porque por la ley de Hyrum los usuarios van a depender del resto de todos modos.

## Cuándo usarlo

Aceptar una fuga conocida es razonable cuando:

- **La interfaz simple cubre casi todos los usos**, y la fuga solo importa a una escala a la que no vas a llegar. Un repositorio local en memoria en una herramienta de línea de comandos puede ignorar sin riesgo las preocupaciones de red.
- **Estás prototipando** y quieres la conveniencia de una interfaz de alto nivel, con un plan para revisarla cuando lleguen las cargas de trabajo reales.
- **La fuga está documentada y monitorizada**, por ejemplo un ORM (mapeo objeto-relacional) usado con registro de consultas y detección de N+1 en las pruebas, para que el equipo detecte el coste antes que las personas usuarias.
- **La alternativa es peor.** Una interfaz perfectamente honesta puede ser tan detallada que deje de ser una abstracción, que es la trampa del [Efecto de plataforma interna](../efecto-de-plataforma-interna/).

## Cuándo no usarlo

- **Cuando la abstracción esconde una frontera de red** detrás de una interfaz de apariencia local y se usa en bucles o en rutas calientes.
- **Cuando los fallos se deben gestionar correctamente**, como los pagos, las reservas de inventario o cualquier cosa que no se deba hacer dos veces.
- **Cuando se espera que la implementación cambie.** Los llamadores acoplados al comportamiento filtrado se van a romper con el cambio.
- **Cuando la latencia o el coste le importan a la persona usuaria**, porque la abstracción va a esconder exactamente la información necesaria para mantenerlos bajos.
- **Cuando el llamador no puede interpretar los errores de la abstracción** sin conocer la implementación.

## Patrones relacionados

- [Ocultamiento de información](../ocultamiento-de-información/): el principio que aplican las abstracciones; una abstracción con fugas esconde las cosas equivocadas, o dice esconder lo que no puede.
- [Problema de consultas N+1](../problema-de-consultas-n-1/): la fuga de rendimiento más común de las abstracciones de acceso a datos.
- [E/S conversadora](../e-s-conversadora/): muchas llamadas remotas pequeñas, a menudo causadas por interfaces de grano fino que parecen locales.
- [Fachada remota](../fachada-remota/): una interfaz de grano grueso diseñada para el uso remoto en lugar de esconder que es remota.
- [Repositorio](../repositorio/): una abstracción útil sobre la persistencia que tiene fugas cuando finge que los almacenes remotos son colecciones en memoria.
- [Capa anticorrupción](../capa-anticorrupción/): traduce el modelo y los errores de otro sistema en la frontera para que no se filtren hacia dentro.
- [Fachada](../fachada/): simplifica un subsistema; una fachada que esconde costes esenciales se convierte en una abstracción con fugas.
- [Efecto de plataforma interna](../efecto-de-plataforma-interna/): el fallo opuesto, donde una abstracción expone tanto que recrea la plataforma que tiene debajo.

## Referencias y lecturas adicionales

- Joel Spolsky, «The Law of Leaky Abstractions», *Joel on Software*, 2002. <https://www.joelonsoftware.com/2002/11/11/the-law-of-leaky-abstractions/>
- Wikipedia, «Leaky abstraction». <https://en.wikipedia.org/wiki/Leaky_abstraction>
- Jim Waldo, Geoff Wyant, Ann Wollrath y Sam Kendall, «A Note on Distributed Computing», informe técnico de Sun Microsystems Laboratories SMLI TR-94-29, 1994.
- Wikipedia, «Fallacies of distributed computing». <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
- Hyrum Wright, «Hyrum's Law». <https://www.hyrumslaw.com/>
- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly Media, 2020. Habla de la ley de Hyrum y de su efecto al cambiar las interfaces.
- Ted Neward, «The Vietnam of Computer Science», 2006. Un ensayo sobre las fugas del mapeo objeto-relacional.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Cubre Remote Facade, Repository y el coste de las interfaces remotas de grano fino.
- David L. Parnas, «On the Criteria to Be Used in Decomposing Systems into Modules», *Communications of the ACM*, 1972. El fundamento del ocultamiento de información. <https://doi.org/10.1145/361598.361623>
