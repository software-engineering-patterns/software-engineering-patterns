---
title: Separación de responsabilidades
slug: separación-de-responsabilidades
category: principles
kind: principle
summary: Divide un sistema de modo que cada parte se ocupe de una sola preocupación, lo que te permite razonar sobre ella, cambiarla y probarla sin tener todas las demás en la cabeza.
aliases:
  - SoC
  - Separation of Concerns
tags:
  - modularity
  - architecture
  - design
  - maintainability
related:
  - principio-de-responsabilidad-única
  - ocultamiento-de-información
  - arquitectura-en-capas
  - modelo-vista-controlador
  - arquitectura-hexagonal
  - alta-cohesión
  - módulo
  - objeto-dios
---
# Separación de responsabilidades

## Resumen

La Separación de responsabilidades (SoC, por sus siglas en inglés; en inglés, *separation of concerns*) dice que un problema complejo debería dividirse en preocupaciones distintas, aspectos o asuntos que se pueden entender y gestionar cada uno por sí solo. En el software, eso normalmente significa mantener cosas como las reglas de negocio, la persistencia, la presentación, el transporte y la seguridad en partes separadas del código, conectadas mediante interfaces estrechas. La recompensa es que puedes pensar en una cosa a la vez, que es la única forma en que las personas gestionan sistemas grandes.

## Enunciado

Un enunciado de trabajo, siguiendo a Dijkstra:

> Estudia y atiende cada aspecto de un problema de forma aislada, en aras de su propia consistencia, sabiendo que es solo uno de los aspectos; luego estructura el sistema de modo que cada preocupación viva en un lugar propio.

Una «preocupación» es cualquier razón distinta que alguien tiene para que le importe una parte de un sistema: qué descuento recibe un cliente fiel, cómo se guarda un pedido, cómo se muestra un precio, quién puede verlo, lo rápido que carga la página. El principio te pide organizar el código para que esas razones no estén enredadas en las mismas líneas.

## Origen

Edsger W. Dijkstra introdujo la frase en su ensayo de 1974 «On the Role of Scientific Thought» (EWD 447). Citando una carta que le había escrito a un colega, describió el pensamiento inteligente como la disposición a «estudiar a fondo un aspecto de la materia de forma aislada, en aras de su propia consistencia, sabiendo todo el tiempo que uno se ocupa solo de uno de los aspectos». Y continuó:

> Sabemos que un programa debe ser correcto y podemos estudiarlo solo desde ese punto de vista; también sabemos que debería ser eficiente y podemos estudiar su eficiencia otro día, por así decirlo.

Llamó a esto «la separación de preocupaciones», que, «aunque no sea perfectamente posible, es aun así la única técnica disponible para ordenar eficazmente los propios pensamientos» que él conocía.

Fíjate en que el sentido original de Dijkstra trataba del pensamiento, no de archivos y carpetas. Las preocupaciones que separaba eran cualidades como la corrección y la eficiencia. La ingeniería de software pronto aplicó la idea a la estructura de los programas. El artículo de David Parnas de 1972 sobre la descomposición de sistemas en módulos, que introdujo el [Ocultamiento de información](../ocultamiento-de-información/), dio un criterio concreto de dónde deberían ir las fronteras de los módulos. Los sistemas operativos en capas, el patrón [Modelo-vista-controlador](../modelo-vista-controlador/) de Smalltalk-80 y la separación de la estructura HTML de la presentación CSS en la web son todas aplicaciones de la misma idea.

En los años noventa, investigadores de Xerox PARC dirigidos por Gregor Kiczales notaron que algunas preocupaciones, como los logs, las transacciones y la seguridad, se niegan a quedarse en un solo módulo: atraviesan muchos. Su artículo de 1997 «Aspect-Oriented Programming» llamó a estas [preocupaciones transversales](https://en.wikipedia.org/wiki/Cross-cutting_concern) y propuso soporte del lenguaje para separarlas, lo que dio forma a herramientas como AspectJ.

## Explicación

La [separación de responsabilidades](https://en.wikipedia.org/wiki/Separation_of_concerns) funciona porque la memoria de trabajo humana es pequeña. Si una función mezcla el cálculo de impuestos, SQL, los códigos de estado HTTP y el escapado de HTML, no puedes cambiar la regla de impuestos sin leer las otras tres, y no puedes probar la regla de impuestos sin una base de datos y un servidor web. Sepáralas, y cada pieza se vuelve lo bastante pequeña para entenderse por completo.

Las preocupaciones se pueden separar a lo largo de varios ejes:

- **Por capa técnica.** La presentación, la lógica de aplicación, las reglas de dominio y el acceso a datos, como en una [Arquitectura en capas](../arquitectura-en-capas/).
- **Por capacidad de negocio.** La facturación, los envíos y el catálogo son dueños cada uno de su propio código y de sus propios datos.
- **Por calidad o aspecto.** La corrección, el rendimiento, la seguridad y la observabilidad gestionados en lugares o pasadas distintos. El middleware y los decoradores son herramientas comunes aquí.
- **Por tiempo.** El análisis, la validación, el cálculo y la salida como fases separadas de un pipeline.
- **Por punto de vista.** Documentos o modelos distintos para interesados distintos, como en los modelos de vistas de arquitectura.

El eje importa. Separar por capa hace fácil cambiar la base de datos y difícil cambiar una funcionalidad de punta a punta, porque cada funcionalidad toca cada capa. Separar por capacidad hace lo contrario. La mayoría de los sistemas maduros combinan ambos: capacidades en el nivel superior y capas dentro de cada una.

La SoC es la madre de varios principios más específicos. El [Principio de responsabilidad única](../principio-de-responsabilidad-única/) la aplica a las clases y los módulos, definiendo una preocupación como una fuente de solicitudes de cambio. El Ocultamiento de información la aplica a las decisiones de diseño, poniendo cada decisión que probablemente cambie detrás de una interfaz. La [Alta cohesión](../alta-cohesión/) mide hasta qué punto se ciñe un módulo a su preocupación.

## Ejemplo

Una tienda en línea tiene un endpoint que hace un pedido. Aquí hay una versión en la que cada preocupación está tejida en un solo manejador:

```typescript
// Everything in one place: HTTP, validation, pricing, persistence, and email.
async function placeOrderHandler(req: Request): Promise<Response> {
  const body = await req.json() as { customerId?: string; items?: { sku: string; qty: number }[] };
  if (!body.customerId || !body.items?.length) {
    return new Response(JSON.stringify({ error: "invalid order" }), { status: 400 });
  }
  let total = 0;
  for (const item of body.items) {
    const row = await db.query("SELECT price_cents FROM products WHERE sku = $1", [item.sku]);
    total += row.price_cents * item.qty;
  }
  const loyal = (await db.query("SELECT tier FROM customers WHERE id = $1", [body.customerId])).tier === "gold";
  if (loyal) total = Math.round(total * 0.9);
  const { id } = await db.query("INSERT INTO orders (customer_id, total_cents) VALUES ($1, $2) RETURNING id", [body.customerId, total]);
  await smtp.send(body.customerId, `Order ${id} confirmed: $${(total / 100).toFixed(2)}`);
  return new Response(JSON.stringify({ id, total }), { status: 201 });
}

declare const db: { query(sql: string, params: unknown[]): Promise<any> };
declare const smtp: { send(customerId: string, text: string): Promise<void> };
```

Para probar el descuento del nivel oro, necesitas una base de datos con productos y clientes y un stub de SMTP. Para cambiar a otra base de datos, debes editar el código de precios. Para añadir un segundo punto de entrada, digamos un consumidor de colas que hace pedidos de un socio, tienes que copiarlo todo.

Aquí está el mismo comportamiento con las preocupaciones separadas:

```typescript
// Domain: pure pricing rules, no I/O.
export type LoyaltyTier = "standard" | "gold";
export interface PricedLine { readonly sku: string; readonly qty: number; readonly unitPriceCents: number }

export function orderTotalCents(lines: readonly PricedLine[], tier: LoyaltyTier): number {
  const subtotal = lines.reduce((sum, line) => sum + line.unitPriceCents * line.qty, 0);
  return tier === "gold" ? Math.round(subtotal * 0.9) : subtotal;
}

// Ports: what the application needs from the outside world.
export interface Catalog { unitPriceCents(sku: string): Promise<number> }
export interface Customers { tierOf(customerId: string): Promise<LoyaltyTier> }
export interface Orders { save(customerId: string, totalCents: number): Promise<string> }
export interface Notifier { orderConfirmed(customerId: string, orderId: string, totalCents: number): Promise<void> }

// Application: orchestrates one use case.
export interface PlaceOrder { customerId: string; items: readonly { sku: string; qty: number }[] }

export class OrderService {
  constructor(
    private readonly catalog: Catalog,
    private readonly customers: Customers,
    private readonly orders: Orders,
    private readonly notifier: Notifier,
  ) {}

  async place(command: PlaceOrder): Promise<{ id: string; totalCents: number }> {
    const lines = await Promise.all(
      command.items.map(async (item) => ({ ...item, unitPriceCents: await this.catalog.unitPriceCents(item.sku) })),
    );
    const totalCents = orderTotalCents(lines, await this.customers.tierOf(command.customerId));
    const id = await this.orders.save(command.customerId, totalCents);
    await this.notifier.orderConfirmed(command.customerId, id, totalCents);
    return { id, totalCents };
  }
}

// Transport: HTTP parsing and status codes only.
export function placeOrderHttp(service: OrderService) {
  return async (req: Request): Promise<Response> => {
    const body = (await req.json()) as Partial<PlaceOrder>;
    if (!body.customerId || !body.items?.length) {
      return Response.json({ error: "invalid order" }, { status: 400 });
    }
    const result = await service.place({ customerId: body.customerId, items: body.items });
    return Response.json(result, { status: 201 });
  };
}

// Usage in a test: the pricing rule needs nothing but numbers.
console.log(orderTotalCents([{ sku: "MUG-01", qty: 2, unitPriceCents: 12_50 }], "gold")); // 2250
```

Hay más código, y ese es un coste real. A cambio, cada parte responde a una sola preocupación. La regla de descuento es una función pura que puedes probar en un milisegundo. Los adaptadores de base de datos y de correo (no se muestran) implementan `Catalog`, `Customers`, `Orders` y `Notifier` y se pueden reemplazar de forma independiente. Un consumidor de colas puede llamar a `OrderService.place` sin tocar HTTP. Esta disposición es el núcleo de la [Arquitectura hexagonal](../arquitectura-hexagonal/), que es una forma sistemática de separar la lógica de aplicación de su entorno técnico.

## Cuándo usarlo

- Cuando una sola función o un solo módulo mezcla reglas de negocio con E/S como bases de datos, HTTP, archivos o mensajería.
- Cuando no puedes probar una regla sin levantar infraestructura.
- Cuando distintas personas o equipos son dueños de distintos aspectos de la misma funcionalidad, como el diseño, el backend y los datos.
- Cuando un aspecto cambia con un calendario distinto al de los otros, por ejemplo reglas de precios que cambian cada mes mientras el almacenamiento cambia cada año.
- Cuando la misma lógica debe ser accesible desde varios puntos de entrada: una API, una herramienta de línea de comandos, un consumidor de colas, un trabajo programado.
- Cuando necesidades transversales como los logs, la autorización o los reintentos se copian y pegan en muchos manejadores.

## Cuándo no usarlo

- En scripts y prototipos pequeños, donde la separación pesaría más que el código que organiza.
- Cuando las «preocupaciones» en realidad no son independientes, así que dividirlas solo produce interfaces parlanchinas y cambios de escopeta entre archivos.
- Para crear capas que solo pasan los datos sin añadir decisiones, lo que añade indirección sin separación.
- Cuando separar por un eje (capas técnicas) dispersaría cada cambio de funcionalidad por toda la base de código y una división por capacidad de negocio serviría mejor.
- Cuando el rendimiento exige que las preocupaciones se fusionen, como un bucle crítico donde la validación, el cálculo y la salida deben ocurrir en una sola pasada. Aísla esa fusión y documéntala.

## Cómo aplicar el principio

- **Nombra primero las preocupaciones.** Antes de escribir código, lista las distintas razones por las que existe el código. Cada nombre es un candidato a módulo o función.
- **Mantén puro el núcleo.** Empuja la E/S hacia los bordes y mantén las reglas de negocio en funciones que reciben valores y devuelven valores. Esta es la separación más eficaz en la mayoría de las aplicaciones.
- **Define interfaces estrechas entre las preocupaciones.** Una preocupación debería ver a otra solo mediante una interfaz pequeña con la forma de su propósito, como los puertos del ejemplo.
- **Elige el eje principal a propósito.** Decide si tu estructura de nivel superior sigue las capacidades de negocio o las capas técnicas, y sé consistente.
- **Gestiona las preocupaciones transversales de forma central.** Usa middleware, decoradores o interceptores para los logs, la autenticación, las métricas y los reintentos en lugar de repetirlos en cada manejador.
- **Compruébalo con un cambio.** Elige un cambio plausible («cambiamos de proveedor de correo», «el descuento del nivel oro pasa a 15 %») y cuenta los archivos que toca. Si la respuesta es «muchos», las preocupaciones están enredadas.

## Mal uso y límites

El mal uso más común es la ceremonia sin separación: un controlador que llama a un servicio que llama a un manager que llama a un repositorio, cada uno solo reenviando los mismos datos. Las capas existen, pero las preocupaciones siguen mezcladas dentro de la que haga el trabajo real. La separación se mide por qué decisiones viven dónde, no por cuántas capas hay.

Un segundo fallo es separar cosas que cambian juntas. Si cada campo nuevo debe añadirse a una entidad de base de datos, un objeto de dominio, un objeto de transferencia de datos, un modelo de vista y un esquema de validación, el sistema está separado por tecnología pero acoplado por funcionalidad. A veces la cura es fusionar capas, o rebanar por funcionalidad.

Algunas preocupaciones se resisten a la separación. Kiczales y sus colegas mostraron que los logs, las transacciones y la seguridad tienden a atravesar cualquier estructura modular, y el propio Dijkstra señaló que la separación «no es perfectamente posible». Herramientas como el middleware y los decoradores ayudan; la programación orientada a aspectos completa puede ayudar más, a costa de hacer más difícil de seguir el flujo de control. Acepta que queda algo de enredo, y mantenlo visible.

Por último, la separación tiene un coste de rendimiento y de coordinación. Cada frontera es un lugar donde los datos se copian, se traducen o se envían por la red. Dentro de un proceso ese coste es pequeño; entre servicios puede dominar. No conviertas una frontera de preocupación en una frontera de red a menos que tengas otra razón para hacerlo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada parte se puede entender, probar y cambiar por sí sola | Más archivos, tipos e interfaces que recorrer |
| Las reglas de negocio se pueden probar sin infraestructura | Pueden aparecer capas delgadas que solo pasan datos cuando se exagera la separación |
| Las preocupaciones pueden evolucionar y reemplazarse de forma independiente | Los cambios de funcionalidad pueden abarcar varios módulos cuando se divide por capa técnica |
| El trabajo se puede repartir entre personas y equipos | Algunas preocupaciones son transversales y nunca se separan con limpieza |
| La misma lógica puede servir a varios puntos de entrada | Las fronteras añaden traducción y, a través de redes, latencia |

La tensión central está entre la separación y la cohesión del cambio. Cada división ayuda a los cambios que se quedan dentro de una parte y perjudica a los que cruzan partes. Elige tus fronteras en torno a los cambios que esperas con más frecuencia: si las reglas de precios cambian cada semana, aíslalas; si cada funcionalidad toca juntos el almacenamiento y la visualización, mantenlos cerca. La buena separación trata menos del número de partes que de trazar las líneas donde el sistema de verdad se dobla.

## Patrones relacionados

- [Principio de responsabilidad única](../principio-de-responsabilidad-única/): la SoC aplicada a las clases y los módulos, con «preocupación» definida como una fuente de cambio.
- [Ocultamiento de información](../ocultamiento-de-información/): el criterio para trazar las fronteras de los módulos: oculta cada decisión cambiable detrás de una interfaz.
- [Arquitectura en capas](../arquitectura-en-capas/): la separación por capa técnica a la escala del sistema.
- [Arquitectura hexagonal](../arquitectura-hexagonal/): separa la lógica de aplicación de toda la E/S mediante puertos y adaptadores.
- [Modelo-vista-controlador](../modelo-vista-controlador/): la separación clásica de las preocupaciones de la interfaz de usuario.
- [Alta cohesión](../alta-cohesión/): una medida de hasta qué punto se mantiene un módulo dentro de su preocupación.
- [Módulo](../módulo/): la unidad que encierra una preocupación separada.
- [Objeto dios](../objeto-dios/): el antipatrón que resulta cuando las preocupaciones se amontonan en una sola clase.

## Referencias y lecturas adicionales

- Edsger W. Dijkstra, «On the Role of Scientific Thought» (EWD 447), 1974; publicado en *Selected Writings on Computing: A Personal Perspective*, Springer-Verlag, 1982. <https://www.cs.utexas.edu/~EWD/transcriptions/EWD04xx/EWD447.html>
- David L. Parnas, «On the Criteria To Be Used in Decomposing Systems into Modules», *Communications of the ACM* 15(12), 1972. <https://doi.org/10.1145/361598.361623>
- Gregor Kiczales, John Lamping, Anurag Mendhekar, Chris Maeda, Cristina Lopes, Jean-Marc Loingtier y John Irwin, «Aspect-Oriented Programming», *ECOOP '97*, Lecture Notes in Computer Science, Springer, 1997. <https://doi.org/10.1007/BFb0053381>
- Carlo Ghezzi, Mehdi Jazayeri y Dino Mandrioli, *Fundamentals of Software Engineering*, 2.ª edición, Prentice Hall, 2003.
- Martin Fowler, «PresentationDomainDataLayering», martinfowler.com, 2015. <https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017.
- Alistair Cockburn, «Hexagonal Architecture», 2005. <https://alistair.cockburn.us/hexagonal-architecture/>
- Wikipedia, «Separation of concerns». <https://en.wikipedia.org/wiki/Separation_of_concerns>
- Wikipedia, «Separation of presentation and content». <https://en.wikipedia.org/wiki/Separation_of_presentation_and_content>
