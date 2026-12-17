---
title: Bajo acoplamiento
slug: bajo-acoplamiento
category: grasp
kind: pattern
summary: Asigna las responsabilidades de modo que las clases dependan de tan pocas clases, y de tan poco sobre ellas, como el diseño lo permita.
aliases:
  - Low Coupling
tags:
  - grasp
  - coupling
  - modularity
  - dependency-management
related:
  - alta-cohesión
  - experto-en-información
  - indirección
  - variaciones-protegidas
  - ley-de-deméter
  - principio-de-inversión-de-dependencias
  - ocultamiento-de-información
  - cirugía-de-escopeta
---
# Bajo acoplamiento

## Resumen

El Bajo acoplamiento es el principio GRASP (General Responsibility Assignment Software Patterns) que te pide elegir, entre las formas posibles de asignar una responsabilidad, la que crea las dependencias más escasas y más débiles entre las clases. El [acoplamiento](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) mide con qué fuerza está conectado un elemento con otros, cuánto sabe de ellos o cuánto depende de ellos. Tener menos significa que los cambios se quedan en su lugar, que las clases son más fáciles de entender por separado y que las partes se pueden reutilizar y probar sin arrastrar al resto del sistema.

## Intención

Mantener bajos el número y la fuerza de las dependencias entre los elementos del diseño, para que un cambio en un elemento obligue a la menor cantidad posible de cambios en otros lugares. Larman lo trata como un principio evaluativo: lo aplicas para comparar diseños alternativos, no como una receta que produce uno.

## Problema

Un sistema de inventario para una cadena de ferreterías tiene un trabajo nocturno que vuelve a pedir existencias. Su clase `ReorderJob` tiene este aspecto:

```typescript
class ReorderJob {
  async run() {
    const pg = new PgClient(process.env.DATABASE_URL!);
    const rows = await pg.query("SELECT * FROM stock s JOIN products p ON p.sku = s.sku WHERE s.on_hand < p.reorder_point");
    for (const row of rows) {
      const qty = row.reorder_point * 2 - row.on_hand;
      if (row.supplier_code === "ACME") await new AcmeSoapClient().placeOrder(row.sku, qty);
      else await new FastenCoRestClient(process.env.FASTENCO_KEY!).order({ item: row.sku, count: qty });
      await new SmtpMailer("smtp.internal").send("purchasing@example.com", `Reordered ${qty} of ${row.sku}`);
    }
  }
}
```

Esta sola clase conoce el driver de la base de datos, el esquema SQL de dos tablas, la fórmula de reabastecimiento, dos protocolos de proveedores, el servidor de correo y la dirección del equipo de compras. Cuando cambia el esquema de la base de datos, se rompe. Cuando un proveedor cambia su API, se rompe. Cuando compras quiere un mensaje de Slack en lugar de un correo, se rompe. No puedes probar la fórmula de reabastecimiento sin una base de datos y dos sandboxes de proveedores. Cada uno de esos cambios además se propaga a todas las demás clases escritas con el mismo estilo: el smell de la [Cirugía de escopeta](../cirugía-de-escopeta/), y el síntoma que define el alto acoplamiento.

## Contexto y fuerzas

- **Las dependencias son inevitables.** Los objetos colaboran conociéndose entre sí. Un diseño con cero acoplamiento no hace nada útil.
- **Algunas dependencias son estables, otras volátiles.** Depender de la biblioteca estándar del lenguaje es barato. Depender del SDK de un proveedor, de un esquema de base de datos o de una clase interna de otro equipo es caro.
- **Los tipos de acoplamiento difieren en fuerza.** Conocer el nombre de un tipo es más débil que llamar a sus métodos, que es más débil que leer sus campos, que es más débil que heredar de él o compartir con él estado global mutable.
- **Desacoplar tiene un coste.** Las interfaces, los eventos y los adaptadores agregan indirección, archivos y conceptos. Demasiado de eso hace el código difícil de seguir.
- **Otros principios tiran en sentido contrario.** Poner el comportamiento con los datos ([Experto en información](../experto-en-información/)) normalmente reduce el acoplamiento, pero dividir clases para enfocarlas ([Alta cohesión](../alta-cohesión/)) puede aumentar el número de conexiones.

## Solución

Cuando asignes una responsabilidad, compara las alternativas por cuánto acoplan y prefiere la que agrega las dependencias más escasas y más débiles, sobre todo hacia cosas que probablemente cambien. En la práctica:

- **Dale el trabajo a la clase que ya conoce los datos**, para que nadie más tenga que meterse a buscarlos. El Experto y el Bajo acoplamiento normalmente coinciden.
- **Depende de interfaces estrechas que te pertenecen** en lugar de clases concretas de infraestructura, para que los detalles volátiles queden detrás de una frontera estable (el [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/)).
- **Pasa los datos que una función necesita**, no todo el grafo de objetos que resulta contenerlos.
- **Habla solo con tus colaboradores inmediatos**, siguiendo la [Ley de Deméter](../ley-de-deméter/), en lugar de navegar cadenas de detalles internos de otros objetos.
- **Oculta las decisiones de diseño** dentro del módulo que las toma, según el [ocultamiento de información](https://en.wikipedia.org/wiki/Information_hiding) de Parnas.
- **Crea los objetos donde ya existe acoplamiento** (ver [Creador](../creador/)) e inyecta el resto.

La literatura clásica de diseño estructurado da un vocabulario para la fuerza. De la más fuerte (la peor) a la más débil: acoplamiento de contenido (meterse en los detalles internos de otro módulo), acoplamiento común (datos globales compartidos), acoplamiento de control (pasar banderas que dirigen la lógica de otro módulo), acoplamiento de estampado (pasar un registro completo cuando se necesita una parte) y acoplamiento de datos (pasar solo los valores necesarios). Trabajos posteriores agregaron distinciones más finas, sobre todo la [connascencia](https://en.wikipedia.org/wiki/Connascence), un vocabulario para los tipos de acoplamiento que introdujo Meilir Page-Jones en los años noventa.

## Estructura

```mermaid
classDiagram
    class ReorderJob {
        +run() Promise~ReorderSummary~
    }
    class StockLevels {
        <<interface>>
        +belowReorderPoint() Promise~StockItem[]~
    }
    class SupplierOrders {
        <<interface>>
        +place(supplierCode, sku, quantity) Promise~string~
    }
    class Notifier {
        <<interface>>
        +notify(summary) Promise~void~
    }
    class ReorderPolicy {
        +quantityFor(item) number
    }
    ReorderJob --> StockLevels
    ReorderJob --> SupplierOrders
    ReorderJob --> Notifier
    ReorderJob --> ReorderPolicy
    StockLevels <|.. PostgresStockLevels
    SupplierOrders <|.. SupplierRouter
    Notifier <|.. EmailNotifier
```

`ReorderJob` ahora depende de tres interfaces pequeñas y de una clase de política simple, todas definidas por el propio módulo de inventario. Las implementaciones concretas dependen de las interfaces, no al revés. Un cambio de esquema toca `PostgresStockLevels`; un cambio de proveedor toca el enrutador o un adaptador; un canal de notificación nuevo es un `Notifier` nuevo.

## Ejemplo

```typescript
interface StockItem { sku: string; supplierCode: string; onHand: number; reorderPoint: number }

interface StockLevels { belowReorderPoint(): Promise<StockItem[]> }
interface SupplierOrders { place(supplierCode: string, sku: string, quantity: number): Promise<string> }
interface Notifier { notify(summary: ReorderSummary): Promise<void> }

interface ReorderSummary { placed: { sku: string; quantity: number; reference: string }[]; failed: string[] }

// Pure rule: data coupling only. Takes the values it needs, returns a number.
class ReorderPolicy {
  constructor(private readonly targetMultiplier = 2) {}

  quantityFor(item: Pick<StockItem, "onHand" | "reorderPoint">): number {
    return Math.max(0, item.reorderPoint * this.targetMultiplier - item.onHand);
  }
}

class ReorderJob {
  constructor(
    private readonly stock: StockLevels,
    private readonly suppliers: SupplierOrders,
    private readonly notifier: Notifier,
    private readonly policy: ReorderPolicy,
  ) {}

  async run(): Promise<ReorderSummary> {
    const summary: ReorderSummary = { placed: [], failed: [] };
    for (const item of await this.stock.belowReorderPoint()) {
      const quantity = this.policy.quantityFor(item);
      if (quantity === 0) continue;
      try {
        const reference = await this.suppliers.place(item.supplierCode, item.sku, quantity);
        summary.placed.push({ sku: item.sku, quantity, reference });
      } catch {
        summary.failed.push(item.sku);
      }
    }
    await this.notifier.notify(summary);
    return summary;
  }
}
```

Las diferencias entre proveedores quedan contenidas en un enrutador que mapea un código de proveedor a un adaptador. Solo los adaptadores conocen el protocolo de cada proveedor:

```typescript
interface SupplierAdapter { order(sku: string, quantity: number): Promise<string> }

class SupplierRouter implements SupplierOrders {
  constructor(private readonly adapters: ReadonlyMap<string, SupplierAdapter>) {}

  place(supplierCode: string, sku: string, quantity: number): Promise<string> {
    const adapter = this.adapters.get(supplierCode);
    if (!adapter) return Promise.reject(new Error(`no adapter for supplier ${supplierCode}`));
    return adapter.order(sku, quantity);
  }
}
```

La raíz de composición es el único lugar que conoce cada clase concreta:

```typescript
const job = new ReorderJob(
  new PostgresStockLevels(pool),
  new SupplierRouter(new Map([["ACME", new AcmeAdapter(acmeConfig)], ["FASTENCO", new FastenCoAdapter(fastenCoKey)]])),
  new EmailNotifier(mailer, "purchasing@example.com"),
  new ReorderPolicy(2),
);
await job.run();
```

Y una prueba no necesita base de datos, proveedor ni servidor de correo:

```typescript
const sent: ReorderSummary[] = [];
const testJob = new ReorderJob(
  { belowReorderPoint: async () => [{ sku: "BOLT-M8", supplierCode: "ACME", onHand: 30, reorderPoint: 100 }] },
  { place: async (_code, sku, qty) => `PO-${sku}-${qty}` },
  { notify: async (s) => { sent.push(s); } },
  new ReorderPolicy(2),
);
const result = await testJob.run();
// result.placed[0] => { sku: "BOLT-M8", quantity: 170, reference: "PO-BOLT-M8-170" }
```

Cuenta lo que sabe ahora cada clase. `ReorderPolicy` conoce dos números. `ReorderJob` conoce cuatro abstracciones que le pertenecen. Cada adaptador conoce un sistema externo. La clase original lo sabía todo.

## Cuándo usarlo

- Siempre, como un lente al comparar dos formas de asignar una responsabilidad. Es un criterio de desempate que rara vez hace daño aplicar.
- Un cambio en un área sigue obligando a editar clases sin relación.
- Las clases no se pueden probar unitariamente sin bases de datos, redes o relojes reales.
- El código atraviesa cadenas de objetos (`a.b().c().d`) o lee los campos de otras clases para tomar decisiones.
- Un estado mutable compartido, global o a nivel de módulo, se lee y se escribe desde muchos lugares.
- Los módulos de distintos equipos dependen de los detalles internos de los otros, así que los equipos no pueden publicar de forma independiente.

## Cuándo no usarlo

- La dependencia es hacia algo estable y fundamental: la biblioteca estándar del lenguaje, un tipo de colección maduro, un framework bien establecido con el que te comprometiste. Ocultar `Array` o `Date` detrás de interfaces agrega coste y ningún beneficio.
- Dos clases siempre cambian juntas y pertenecen al mismo concepto. Forzar una interfaz entre ellas oculta su relación real; fusiónalas o mantenlas en un solo módulo.
- El código es un script de vida corta, un prototipo o una migración de una sola vez donde no se esperan cambios.
- Desacoplar requeriría interfaces especulativas para una variación que nadie ha pedido. Eso es [Generalidad especulativa](../generalidad-especulativa/).
- Bucles internos críticos para el rendimiento donde la indirección de las interfaces o los eventos tiene un coste medido.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los cambios se quedan en su lugar; menos efectos en cadena | Más interfaces, adaptadores y código de cableado |
| Las clases son más fáciles de entender por separado | Seguir una solicitud de punta a punta significa saltar entre más archivos |
| Las unidades se pueden probar con falsos simples | Los diseños sobreabstraídos ocultan lo que el sistema realmente hace |
| Las partes se pueden reutilizar y reemplazar de forma independiente | La indirección puede oscurecer las características de rendimiento |
| Los equipos pueden trabajar y publicar de forma más independiente | Empujar el acoplamiento hacia abajo a veces solo lo mueve a la configuración o al cableado en tiempo de ejecución |

La tensión central es que el acoplamiento no es un mal que haya que eliminar sino un coste que hay que gastar con sabiduría. Parte del acoplamiento es el propósito del diseño: un pedido debe conocer sus líneas. El Bajo acoplamiento te pide gastar ese presupuesto en cosas estables y en relaciones que reflejan el dominio, y evitar gastarlo en detalles volátiles o en conocimiento incidental. Combínalo con la Alta cohesión: los dos juntos describen módulos fuertes por dentro y sueltos entre sí.

## Notas de implementación

- **Mide las dependencias, no solo las clases.** Las herramientas de análisis estático informan del acoplamiento aferente y eferente (cuántos dependen de un módulo y de cuántos depende él). Un módulo con valores altos en ambos es frágil y central.
- **Fíjate en la fuerza, no solo en la cantidad.** Cinco llamadas a través de una interfaz estrecha son mejores que un acceso directo a un campo de los detalles internos de otro módulo.
- **Haz tuyas las interfaces de las que dependes.** Define `StockLevels` en el módulo de inventario, no en el módulo de base de datos. Eso mantiene la flecha de dependencia apuntando hacia la política estable.
- **Los eventos reducen el acoplamiento temporal y de llamadas.** Publicar «existencias pedidas de nuevo» en lugar de llamar directamente a compras permite que aparezcan listeners nuevos sin cambiar al publicador, a costa de un rastreo más difícil.
- **No ocultes el acoplamiento en variables globales.** Un localizador de servicios o un registro global elimina las importaciones visibles pero conserva el acoplamiento, ahora invisible. Prefiere parámetros explícitos en el constructor.
- **Usa la [Indirección](../indirección/) y las [Variaciones protegidas](../variaciones-protegidas/) de forma deliberada.** Son los mecanismos de GRASP para reducir el acoplamiento en un punto de cambio específico.

## Usos conocidos

- La filosofía Unix de programas pequeños que se comunican mediante flujos de texto es un ejercicio a gran escala de acoplamiento de datos.
- Las arquitecturas de plugins en editores como Visual Studio Code exponen una API de extensión estrecha para que las extensiones no dependan de los detalles internos del editor.
- Los puertos y adaptadores ([Arquitectura hexagonal](../arquitectura-hexagonal/)) estructuran aplicaciones enteras en torno al principio de que el dominio depende solo de interfaces que le pertenecen.

## Patrones relacionados

- [Alta cohesión](../alta-cohesión/): su principio compañero; un módulo cohesivo tiende a necesitar menos conexiones con el exterior.
- [Experto en información](../experto-en-información/): poner el comportamiento con sus datos normalmente reduce el acoplamiento.
- [Indirección](../indirección/): introduce un objeto intermedio para desacoplar a otros dos.
- [Variaciones protegidas](../variaciones-protegidas/): reduce el acoplamiento específicamente en los puntos de cambio previstos.
- [Ley de Deméter](../ley-de-deméter/): una regla concreta que limita el acoplamiento estructural entre objetos.
- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): hace que la política de alto nivel sea independiente de los detalles de bajo nivel.
- [Ocultamiento de información](../ocultamiento-de-información/): la idea fundacional de Parnas; las decisiones ocultas no pueden acoplar otros módulos a ellas.
- [Cirugía de escopeta](../cirugía-de-escopeta/): el code smell que señala un alto acoplamiento.

## Referencias y lecturas adicionales

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3.ª edición, Prentice Hall, 2004. El Bajo acoplamiento como principio evaluativo de GRASP.
- W. P. Stevens, G. J. Myers y L. L. Constantine, «Structured Design», *IBM Systems Journal*, vol. 13, núm. 2, 1974. El artículo que introdujo el acoplamiento y la cohesión como medidas de diseño.
- Edward Yourdon y Larry L. Constantine, *Structured Design: Fundamentals of a Discipline of Computer Program and Systems Design*, Prentice Hall, 1979. El tratamiento en forma de libro, incluidos los niveles de acoplamiento.
- David L. Parnas, «On the Criteria To Be Used in Decomposing Systems into Modules», *Communications of the ACM*, 1972. <https://doi.org/10.1145/361598.361623>
- Vlad Khononov, *Balancing Coupling in Software Design: Universal Design Principles for Architecting Modular Software Systems*, Addison-Wesley, 2024.
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. La inversión de dependencias y las métricas de acoplamiento de paquetes.
- Wikipedia, «Coupling (computer programming)». <https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
- Wikipedia, «GRASP (object-oriented design)». <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
