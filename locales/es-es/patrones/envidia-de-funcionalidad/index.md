---
title: Envidia de funcionalidad
slug: envidia-de-funcionalidad
category: code-smells
kind: code-smell
summary: Una función pasa más tiempo con los datos de otro módulo que con los suyos, así que probablemente vive en el lugar equivocado.
aliases:
  - Feature Envy
tags:
  - refactoring
  - coupling
  - encapsulation
  - object-oriented-design
related:
  - mover-función
  - clase-de-datos
  - modelo-de-dominio-anémico
  - ordena-no-preguntes
  - experto-en-información
  - tráfico-de-información-privilegiada
  - cadenas-de-mensajes
  - ley-de-deméter
---
# Envidia de funcionalidad

## Resumen

La envidia de funcionalidad es el olor de una función que se interesa más en otro módulo que en el que vive. Lee cinco campos de algún otro objeto, llama a tres de sus getters, calcula un resultado a partir de ellos y apenas toca su propia clase. La función quiere vivir con los datos que usa. La cura habitual es simple: muévela ahí, o extrae la parte envidiosa y mueve esa.

## Síntomas

- Un método llama a los getters de otro objeto mucho con más frecuencia de lo que usa `this`. Líneas como `item.onHand - item.reserved` e `item.supplier.leadTimeDays` dominan el cuerpo.
- El método podría ser estático, o una función libre, sin cambiar una línea, porque nunca lee sus propios campos.
- El mismo cálculo sobre los datos de otro objeto aparece en varios llamadores, cada uno un poco distinto, porque el objeto dueño nunca lo ofreció.
- La otra clase es poco más que campos con getters y setters, mientras que la lógica sobre esos campos está repartida en servicios y controladores. Esa clase es una [Clase de datos](../clase-de-datos/), y la envidia de funcionalidad es su compañera natural.
- Cuando la otra clase cambia un campo, tienes que actualizar métodos en clases a las que no debería importarles.
- Las pruebas del método construyen una instancia elaborada de la otra clase y casi nada de la clase bajo prueba.

Las herramientas pueden medir esto. Herramientas de investigación como JDeodorant calculan, para cada método, a cuántos miembros de cada clase accede, y sugieren un Move Method cuando gana una clase ajena. Puedes aplicar el mismo conteo a ojo.

## Por qué perjudica

El propósito de un módulo es mantener juntos los datos y el comportamiento que depende de ellos, detrás de una frontera, para que un cambio en un lugar no se propague a otros. La envidia de funcionalidad rompe esa frontera.

- **Esparce el conocimiento de los detalles internos.** El método envidioso sabe cómo está estructurado otro objeto: qué campos existen, cómo se combinan, qué significan. Cada uno de esos métodos es otro lugar que actualizar cuando esa estructura cambia, lo que lleva directo a la [Cirugía de escopeta](../cirugía-de-escopeta/).
- **Duplica la lógica.** Cuando el dueño no ofrece «cantidad disponible» como una operación, cada cliente la calcula, y las copias se desvían. Uno resta las existencias reservadas, otro se olvida.
- **Debilita el [encapsulamiento](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)).** Para darles soporte a los clientes envidiosos, el dueño tiene que exponer getters para todo, así que no puede imponer invariantes ni cambiar su representación con libertad.
- **Esconde el dominio.** «¿Este artículo necesita reabastecerse?» es una pregunta sobre el artículo. Cuando la respuesta vive en un `ReorderService`, alguien que lee `StockItem` no puede ver qué puede hacer un artículo.
- **Perjudica las pruebas.** La regla solo se puede probar mediante el servicio que la guarda, a menudo con colaboradores extra conectados, en lugar de construir un artículo de inventario y preguntarle.

La heurística que guía es el principio GRASP [Experto en información](../experto-en-información/): asígnale una responsabilidad a la clase que tiene la información necesaria para cumplirla. Una formulación más amable es [Ordena, no preguntes](../ordena-no-preguntes/): en lugar de pedirle sus datos a un objeto y decidir por él, dile lo que necesitas y deja que decida.

## Causas

- **Hábitos procedimentales en una base de código orientada a objetos.** Los datos viven en registros simples, la lógica vive en servicios, y cada servicio se mete en los registros. Este es el [Modelo de dominio anémico](../modelo-de-dominio-anémico/) a escala.
- **Código escrito desde el punto de vista del llamador.** Cuando implementas una funcionalidad en un controlador o en un servicio, el camino más rápido es leer ahí mismo los campos que necesites. Nadie se detiene a preguntar de quién es ese comportamiento.
- **Fronteras de propiedad.** El desarrollador no pudo o no quiso editar la otra clase, quizá porque pertenece a otro equipo o es código generado, así que escribió la lógica de su lado.
- **Código movido a medias.** Una refactorización movió los datos a una clase nueva pero dejó atrás los métodos que los usan.
- **Frameworks que fomentan los modelos pasivos.** Algunas herramientas de persistencia y de serialización funcionan mejor con objetos de datos simples, lo que empuja la lógica hacia los servicios por defecto.

## Ejemplo

Un sistema de almacén decide cuándo reabastecer el inventario. La decisión se toma en un servicio, pero casi todo lo que lee pertenece al artículo de inventario y a su proveedor.

```typescript
interface Supplier {
  name: string;
  leadTimeDays: number;
  minimumOrderQuantity: number;
}

class StockItem {
  constructor(
    public sku: string,
    public onHand: number,
    public reserved: number,
    public averageDailyDemand: number,
    public safetyStockDays: number,
    public supplier: Supplier,
  ) {}
}

class ReorderService {
  constructor(private readonly purchasing: PurchaseOrderGateway) {}

  async reviewStock(items: StockItem[]): Promise<void> {
    for (const item of items) {
      // Every line below is about the item, not about the service.
      const available = item.onHand - item.reserved;
      const coverDays = item.supplier.leadTimeDays + item.safetyStockDays;
      const reorderPoint = Math.ceil(item.averageDailyDemand * coverDays);
      if (available <= reorderPoint) {
        const shortfall = reorderPoint * 2 - available;
        const quantity = Math.max(shortfall, item.supplier.minimumOrderQuantity);
        await this.purchasing.submit({ sku: item.sku, supplier: item.supplier.name, quantity });
      }
    }
  }
}

interface PurchaseOrderGateway {
  submit(order: { sku: string; supplier: string; quantity: number }): Promise<void>;
}
```

Cuenta las referencias: el cuerpo del ciclo lee ocho miembros de `item` y de su proveedor, y toca el estado propio del servicio exactamente una vez, para llamar a `this.purchasing`. Esa línea es el trabajo real del servicio: decidir hacer un pedido y mandarlo. El resto es aritmética del artículo que también aparece, en formas un poco distintas, en el dashboard de inventario y en el trabajo de alertas de existencias bajas.

La refactorización usa [Extraer función](../extraer-función/) para aislar los cálculos envidiosos, y luego [Mover función](../mover-función/) para ponerlos en `StockItem`. El servicio se queda con la parte que de verdad es suya.

```typescript
class StockItem {
  constructor(
    readonly sku: string,
    private onHand: number,
    private reserved: number,
    private readonly averageDailyDemand: number,
    private readonly safetyStockDays: number,
    readonly supplier: Supplier,
  ) {}

  get available(): number {
    return this.onHand - this.reserved;
  }

  get reorderPoint(): number {
    const coverDays = this.supplier.leadTimeDays + this.safetyStockDays;
    return Math.ceil(this.averageDailyDemand * coverDays);
  }

  needsReorder(): boolean {
    return this.available <= this.reorderPoint;
  }

  suggestedOrderQuantity(): number {
    const shortfall = this.reorderPoint * 2 - this.available;
    return Math.max(shortfall, this.supplier.minimumOrderQuantity);
  }

  reserve(quantity: number): void {
    if (quantity > this.available) throw new Error(`Only ${this.available} of ${this.sku} available`);
    this.reserved += quantity;
  }
}

class ReorderService {
  constructor(private readonly purchasing: PurchaseOrderGateway) {}

  async reviewStock(items: StockItem[]): Promise<number> {
    const due = items.filter((item) => item.needsReorder());
    for (const item of due) {
      await this.purchasing.submit({
        sku: item.sku,
        supplier: item.supplier.name,
        quantity: item.suggestedOrderQuantity(),
      });
    }
    return due.length;
  }
}

// Usage
const acme: Supplier = { name: "Acme Fasteners", leadTimeDays: 5, minimumOrderQuantity: 500 };
const bolts = new StockItem("BOLT-M8-40", 320, 60, 40, 2, acme);
console.log(bolts.available, bolts.reorderPoint, bolts.needsReorder()); // 260 280 true

declare const gateway: PurchaseOrderGateway;
const ordered = await new ReorderService(gateway).reviewStock([bolts]);
console.log(`Placed ${ordered} purchase order(s)`);
```

Varias cosas mejoraron a la vez. El dashboard de inventario y el trabajo de alertas pueden llamar a `item.available` y a `item.needsReorder()` en lugar de volver a calcularlos. `onHand` y `reserved` ahora son privados, así que `reserve` puede imponer que nunca reserves más de lo disponible, una invariante imposible de garantizar mientras cualquier servicio podía asignar los campos. Y la regla de reabastecimiento se puede probar de forma unitaria con un solo `StockItem`, sin necesidad de ninguna pasarela.

Fíjate en lo que no se movió. `suggestedOrderQuantity` usa la cantidad mínima de pedido del proveedor, así que podrías preguntar si envidia a `Supplier`. Lee más del artículo que del proveedor, así que el artículo es el mejor hogar. La regla empírica de Fowler para las decisiones divididas: pon la función con el módulo que guarda la mayor parte de los datos que usa, y si eso no es claro, extrae funciones más pequeñas hasta que cada una tenga un hogar obvio.

## Refactorizaciones que ayudan

- [Mover función](../mover-función/): la cura principal. Mueve la función envidiosa a la clase cuyos datos usa.
- [Extraer función](../extraer-función/): cuando solo una parte de una función es envidiosa, extrae primero esa parte, y luego muévela. Este es el caso más común en la práctica.
- [Mover campo](../mover-campo/): a veces los datos son los que están en el lugar equivocado, no la función. Si un campo lo usan sobre todo los métodos de otra clase, mueve el campo en su lugar.
- [Ocultar delegado](../ocultar-delegado/): cuando la envidia llega a través de una cadena (`item.supplier.leadTimeDays`), deja que el objeto más cercano ofrezca la respuesta para que los llamadores dejen de navegar su estructura.
- [Encapsular registro](../encapsular-registro/): convierte primero un registro de datos desnudo en una clase, para que tenga dónde poner el comportamiento que mueves.

## Cuándo usarlo

Estas son las situaciones en las que tolerar el olor es una elección razonable.

- Estás separando de forma deliberada el comportamiento de los datos para que el comportamiento pueda variar de forma independiente. La [Estrategia](../estrategia/) y el [Visitante](../visitante/) ponen la lógica fuera de los objetos sobre los que opera, a propósito. Fowler los nombra como excepciones legítimas: el punto es mantener juntas las cosas que cambian juntas, y a veces el algoritmo cambia con más frecuencia que los datos.
- El objeto de datos es un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/) o una carga útil de API que cruza una frontera. Esos objetos deberían quedarse sin comportamiento; se espera que el código de mapeo y de validación que los lee los «envidie».
- Los datos pertenecen a un módulo que no puedes cambiar, como una biblioteca de terceros o código generado. Una función de extensión o un adaptador pequeño de tu lado es la respuesta práctica.
- El código sigue a propósito un estilo funcional, con registros inmutables y funciones puras agrupadas por módulo. Aquí, una función que lee los campos de un registro es normal; la pregunta se vuelve si vive en el módulo que está junto al tipo de ese registro.
- Código de informes o de presentación que lee muchos campos para darles formato. El formato es responsabilidad del presentador, y empujarlo al objeto de dominio crearía un [Cambio divergente](../cambio-divergente/).

## Cuándo no usarlo

Estas son las situaciones en las que deberías corregir el olor en lugar de vivir con él.

- El mismo cálculo sobre los datos de otro objeto aparece en dos o más lugares, con variaciones.
- El otro objeto tiene invariantes (las existencias no pueden ser negativas, el total de un pedido debe coincidir con sus líneas) que los clientes pueden violar porque manipulan sus campos de forma directa.
- Cambiar un campo de la otra clase obliga a editar servicios sin relación.
- La lógica envidiosa es una regla central del dominio. Las reglas del dominio pertenecen al modelo de dominio, donde quienes leen las buscan.
- Ya estás editando ambas clases para una funcionalidad, así que mover la función cuesta poco y las pruebas van a atrapar los errores.

## Patrones relacionados

- [Clase de datos](../clase-de-datos/): la clase pasiva cuyos datos todos envidian. Los dos olores suelen aparecer juntos y se corrigen juntos.
- [Modelo de dominio anémico](../modelo-de-dominio-anémico/): el antipatrón a nivel de arquitectura donde la envidia de funcionalidad es la norma en toda una capa de dominio.
- [Ordena, no preguntes](../ordena-no-preguntes/) y [Experto en información](../experto-en-información/): las pautas de diseño que evitan el olor.
- [Tráfico de información privilegiada](../tráfico-de-información-privilegiada/): dos módulos que intercambian demasiado conocimiento privado en ambas direcciones. La envidia de funcionalidad es un interés en un solo sentido; el tráfico de información privilegiada es mutuo.
- [Cadenas de mensajes](../cadenas-de-mensajes/) y la [Ley de Deméter](../ley-de-deméter/): navegar grafos de objetos profundos a menudo es un síntoma de envidia hacia un objeto a varios saltos de distancia.
- [Mover función](../mover-función/): la refactorización que resuelve la mayoría de los casos.

## Referencias y lecturas adicionales

- Martin Fowler, con contribuciones de Kent Beck, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, con Kent Beck, John Brant, William Opdyke y Don Roberts, *Refactoring: Improving the Design of Existing Code*, Addison-Wesley, 1999.
- Martin Fowler, «Move Function», catálogo de refactorizaciones. <https://refactoring.com/catalog/moveFunction.html>
- Martin Fowler, «TellDontAsk», martinfowler.com. <https://martinfowler.com/bliki/TellDontAsk.html>
- Craig Larman, *Applying UML and Patterns*, 3.ª edición, Prentice Hall, 2004. Presenta los patrones GRASP, incluido Information Expert.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Strategy y Visitor, las excepciones deliberadas.
- Nikolaos Tsantalis y Alexander Chatzigeorgiou, «Identification of Move Method Refactoring Opportunities», *IEEE Transactions on Software Engineering*, 35(3), 2009. <https://doi.org/10.1109/TSE.2009.1> La investigación detrás de la detección de Feature Envy de JDeodorant.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Wikipedia, «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
