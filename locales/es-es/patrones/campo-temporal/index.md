---
title: Campo temporal
slug: campo-temporal
category: code-smells
kind: code-smell
summary: Un campo que guarda un valor con significado solo parte del tiempo, como durante un algoritmo o en un estado, y deja a quienes leen adivinando cuándo pueden confiar en él.
aliases:
  - Temporary Field
tags:
  - refactoring
  - object-oriented-design
  - state
  - class-design
related:
  - extraer-clase
  - reemplazar-función-con-comando
  - introducir-caso-especial
  - haz-irrepresentables-los-estados-ilegales
  - clase-grande
  - lista-de-parámetros-larga
  - objeto-nulo
  - datos-mutables
---
# Campo temporal

## Resumen

Un campo temporal es un campo de instancia que se fija solo en ciertas circunstancias y está vacío, obsoleto o sin significado el resto del tiempo. Esperas que un objeto necesite todos sus campos; cuando algunos importan solo durante una llamada a un método, o solo cuando el objeto está en un estado particular, quienes leen tienen que averiguar cuándo es válido el campo, y el sistema de tipos no los puede ayudar. Martin Fowler y Kent Beck describen el olor en *Refactoring* y recomiendan darles a los campos huérfanos un hogar propio, normalmente una clase nueva cuyos campos siempre sean válidos.

## Síntomas

- Campos declarados opcionales (`field?: T`) o inicializados con `null`, arrays vacíos o valores centinela, que después se rellenan al inicio de un método y que todos los demás métodos ignoran.
- Aserciones de no nulo (`this.currentPosition!`) o verificaciones defensivas `if (!this.x) throw` dispersas por las funciones auxiliares privadas.
- Un comentario como «solo es válido durante `planRoute()`» o «se fija cuando el estado es delivered».
- Un método público que empieza reiniciando varios campos, porque la llamada anterior los dejó sucios.
- Grupos de campos opcionales que están todos presentes o todos ausentes a la vez, según un indicador de estado.
- Métodos que producen resultados distintos según si se llamó antes a algún otro método.

## Por qué perjudica

**El objeto miente sobre su propia forma.** La declaración de un campo promete que el valor es parte del estado del objeto. Un campo temporal rompe esa promesa. Quien ve `DispatchService` ve `route` y `currentPosition` y supone, con razón, que describen el servicio. Describen una llamada en curso.

**Debilita las invariantes.** Una [invariante de clase](https://en.wikipedia.org/wiki/Class_invariant) es una condición que se cumple para un objeto durante toda su vida. Los campos temporales hacen imposible enunciar invariantes simples: «`currentPosition` está fijado» es verdad solo entre dos líneas de un método. Cada función auxiliar tiene que confiar en que se llamó en el momento correcto o volver a verificar.

**Anula al verificador de tipos.** En TypeScript, un campo que a veces es undefined se tiene que tipar como opcional, así que cada lectura necesita una verificación o una aserción. Las aserciones son afirmaciones que el compilador no puede verificar; cuando alguien llama a una función auxiliar desde un lugar nuevo, la afirmación pasa a ser falsa en silencio.

**Se rompe con la reentrada y la concurrencia.** Si el algoritmo pasa a ser asíncrono (digamos que empieza a esperar una API de tiempos de traslado), dos llamadas solapadas sobre la misma instancia van a sobrescribir los campos temporales de la otra. Los servicios compartidos en un servidor web son justo los objetos que reciben llamadas solapadas.

**Esconde un concepto que falta.** Los campos que viajan juntos suelen pertenecer a algo con nombre: una ruta en construcción, un registro de entrega, un intento de pago. Dejarlos dispersos en una clase anfitriona mantiene invisible ese concepto y empuja a la anfitriona hacia la [Clase grande](../clase-grande/).

## Causas

- **Evitar una lista de parámetros larga.** Un algoritmo complejo necesita compartir muchos valores entre sus métodos auxiliares. En lugar de pasarlos todos (una [Lista de parámetros larga](../lista-de-parámetros-larga/)), el autor los guarda en campos. Fowler identifica esta como la causa clásica.
- **Modelar estados con campos opcionales.** Una entidad pasa por un ciclo de vida, y cada etapa añade datos. El cambio más fácil es un campo opcional más en el tipo existente.
- **Guardar en caché a mitad del cálculo.** Un campo guarda un resultado intermedio «para no volver a calcularlo», y nadie lo limpia de forma fiable.
- **Convertir código procedimental en clases.** Las variables locales se convierten en campos cuando una función larga se divide en métodos sin introducir un objeto nuevo que sea su dueño.

## Ejemplo

Un servicio de despacho planifica la ruta de una furgoneta de reparto con una heurística simple del vecino más cercano. Para evitar pasar estado entre las funciones auxiliares, el autor usó campos.

```typescript
interface Position {
  lat: number;
  lng: number;
}

interface Stop extends Position {
  id: string;
  address: string;
}

interface Vehicle {
  id: string;
  depot: Position;
  capacity: number;
}

interface TravelTimeEstimator {
  minutes(from: Position, to: Position): number;
}

class DispatchService {
  // Only meaningful while planRoute() is running.
  private remaining: Stop[] = [];
  private route: Stop[] = [];
  private currentPosition?: Position;

  constructor(private readonly travel: TravelTimeEstimator) {}

  planRoute(vehicle: Vehicle, stops: Stop[]): Stop[] {
    this.remaining = [...stops];
    this.route = [];
    this.currentPosition = vehicle.depot;

    while (this.remaining.length > 0 && this.route.length < vehicle.capacity) {
      const next = this.nearestStop();
      this.route.push(next);
      this.remaining = this.remaining.filter((stop) => stop.id !== next.id);
      this.currentPosition = next;
    }
    return this.route;
  }

  private nearestStop(): Stop {
    const from = this.currentPosition!; // trust that planRoute set it
    return this.remaining.reduce((best, stop) =>
      this.travel.minutes(from, stop) < this.travel.minutes(from, best) ? stop : best,
    );
  }
}
```

Tres de los cuatro campos de la clase son temporales. `DispatchService` probablemente es un singleton de larga vida, así que `route` incluso sobrevive a la llamada y se devuelve por referencia: una llamada posterior vacía y vuelve a rellenar el mismo array que el llamador anterior todavía tiene.

La corrección es [Reemplazar función con comando](../reemplazar-función-con-comando/), una variante de [Extraer clase](../extraer-clase/) para los algoritmos: crea un objeto cuya vida entera es el cálculo de una ruta, para que cada campo sea válido desde la construcción hasta el final.

```typescript
class NearestNeighborRoute {
  private readonly remaining: Map<string, Stop>;
  private readonly route: Stop[] = [];
  private position: Position;

  constructor(
    private readonly vehicle: Vehicle,
    stops: readonly Stop[],
    private readonly travel: TravelTimeEstimator,
  ) {
    this.remaining = new Map(stops.map((stop) => [stop.id, stop]));
    this.position = vehicle.depot;
  }

  build(): Stop[] {
    while (this.remaining.size > 0 && this.route.length < this.vehicle.capacity) {
      const next = this.nearestStop();
      this.route.push(next);
      this.remaining.delete(next.id);
      this.position = next;
    }
    return this.route;
  }

  private nearestStop(): Stop {
    let best: Stop | undefined;
    let bestMinutes = Infinity;
    for (const stop of this.remaining.values()) {
      const minutes = this.travel.minutes(this.position, stop);
      if (minutes < bestMinutes) {
        best = stop;
        bestMinutes = minutes;
      }
    }
    if (!best) throw new Error("nearestStop called with no remaining stops");
    return best;
  }
}

class DispatchService {
  constructor(private readonly travel: TravelTimeEstimator) {}

  planRoute(vehicle: Vehicle, stops: readonly Stop[]): Stop[] {
    return new NearestNeighborRoute(vehicle, stops, this.travel).build();
  }
}

// Usage
declare const travelTimes: TravelTimeEstimator;
declare const van: Vehicle;
declare const todaysStops: Stop[];

const dispatch = new DispatchService(travelTimes);
const route = dispatch.planRoute(van, todaysStops);
console.log(route.map((stop) => stop.address).join(" -> "));
```

`DispatchService` ahora no tiene estado más allá de su dependencia, así que las llamadas concurrentes son seguras, y `position` no necesita ninguna aserción porque el constructor siempre la fija.

La segunda forma común del olor son los campos que dependen del estado en una entidad. Un registro de envío acumula campos opcionales conforme avanza por su ciclo de vida:

```typescript
interface ShipmentRecord {
  id: string;
  status: "pending" | "in_transit" | "delivered";
  carrierTrackingId?: string; // set once in transit
  deliveredAt?: Date;         // set once delivered
  signedBy?: string;          // set once delivered
}
```

Nada impide que un envío `"pending"` cargue un valor `signedBy`, o que a uno `"delivered"` le falte. Una [unión etiquetada](https://en.wikipedia.org/wiki/Tagged_union) hace que cada campo exista exactamente cuando tiene significado:

```typescript
type Shipment =
  | { id: string; status: "pending" }
  | { id: string; status: "in_transit"; carrierTrackingId: string }
  | { id: string; status: "delivered"; carrierTrackingId: string; deliveredAt: Date; signedBy: string };

function describeShipment(shipment: Shipment): string {
  switch (shipment.status) {
    case "pending":
      return "Awaiting pickup";
    case "in_transit":
      return `In transit, tracking ${shipment.carrierTrackingId}`;
    case "delivered":
      return `Delivered ${shipment.deliveredAt.toLocaleDateString("en-US")}, signed by ${shipment.signedBy}`;
  }
}
```

El compilador ahora acota el tipo en cada rama, así que ningún campo se lee nunca cuando podría faltar.

## Refactorizaciones que ayudan

- [Extraer clase](../extraer-clase/): dales a los campos temporales, y a los métodos que los usan, una clase propia cuyas instancias siempre estén completamente inicializadas.
- [Reemplazar función con comando](../reemplazar-función-con-comando/): cuando los campos existen para servir a un algoritmo, convierte el algoritmo en un objeto comando que vive durante una ejecución.
- [Mover función](../mover-función/): después de extraer la clase, mueve a ella cada método que toca los campos.
- [Introducir caso especial](../introducir-caso-especial/): cuando el código se ramifica según si los campos están fijados, proporciona un objeto de caso especial para la situación de «no fijado» en lugar de verificar valores vacíos en todas partes.
- [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/): para los campos que dependen del estado, modela cada estado como su propia variante para que no se puedan construir combinaciones inválidas.

## Cuándo usarlo

Tolerar un campo temporal es razonable cuando:

- Es una caché calculada de forma diferida que siempre es válida cuando se lee, porque un solo getter privado la llena en el primer acceso. Eso es [Inicialización diferida](../inicialización-diferida/), no un campo temporal.
- El objeto es un auxiliar privado de vida corta que ya vive durante exactamente una operación, así que «temporal» y «vida» coinciden.
- Un framework exige que los campos se asignen en un método del ciclo de vida (por ejemplo, el callback de montaje de un componente de UI) y el framework garantiza el orden.
- El perfilado muestra que asignar un objeto comando por llamada importa en un bucle caliente, lo que es raro en la práctica.

## Cuándo no usarlo

Corrige el olor en lugar de tolerarlo cuando:

- El objeto anfitrión es compartido o de larga vida, como un servicio, un controlador o un repositorio que puede recibir llamadas solapadas.
- Las funciones auxiliares necesitan aserciones de no nulo o verificaciones defensivas para leer los campos.
- Aparecieron bugs por valores obsoletos que dejó una llamada anterior.
- Varios campos opcionales dependen de un indicador de estado, así que son posibles las combinaciones inválidas.
- Los campos forman un grupo coherente al que le puedes poner nombre, lo que significa que hay una clase faltante esperando a que la extraigan.

## Patrones relacionados

- [Extraer clase](../extraer-clase/) y [Reemplazar función con comando](../reemplazar-función-con-comando/): las curas principales.
- [Lista de parámetros larga](../lista-de-parámetros-larga/): el olor que los autores a menudo intentan evitar introduciendo campos temporales; un objeto comando resuelve los dos.
- [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/): la corrección guiada por tipos para los campos que dependen del estado.
- [Introducir caso especial](../introducir-caso-especial/) y [Objeto nulo](../objeto-nulo/): reemplazan las verificaciones de «¿está fijado este campo?» con un objeto que se comporta correctamente cuando no lo está.
- [Clase grande](../clase-grande/): los campos temporales son una forma común en que una clase acumula responsabilidades sin relación.
- [Datos mutables](../datos-mutables/): los campos temporales son estado mutable cuya validez depende del momento.
- [Grupos de datos](../grupos-de-datos/): los campos temporales que siempre aparecen juntos a menudo son un grupo disfrazado.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018, capítulo 3, «Bad Smells in Code» (con Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Extract Class», catálogo de Refactoring. <https://refactoring.com/catalog/extractClass.html>
- Martin Fowler, «Introduce Special Case», catálogo de Refactoring. <https://refactoring.com/catalog/introduceSpecialCase.html>
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997. Describe el patrón Method Object, el nombre anterior de convertir en un objeto un método con temporales compartidos.
- Yaron Minsky, «Effective ML Revisited», Jane Street Tech Blog, 2011. Popularizó el consejo de «make illegal states unrepresentable» («haz irrepresentables los estados ilegales»).
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018. Modela los estados del ciclo de vida como tipos separados en lugar de campos opcionales.
- Mika Mäntylä, Jari Vanhanen y Casper Lassenius, «A Taxonomy and an Initial Empirical Study of Bad Smells in Code», Proceedings of the International Conference on Software Maintenance (ICSM), IEEE, 2003.
- Wikipedia, «Class invariant». <https://en.wikipedia.org/wiki/Class_invariant>
- Wikipedia, «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
