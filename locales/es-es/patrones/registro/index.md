---
title: Registro
slug: registro
category: enterprise-application
kind: pattern
summary: Un objeto bien conocido que otros objetos usan para encontrar objetos y servicios comunes cuando pasarlos de forma explícita no es práctico.
aliases:
  - Registry
tags:
  - poeaa
  - object-lookup
  - global-state
  - testing
related:
  - localizador-de-servicios
  - singleton
  - inyección-de-dependencias
  - almacenamiento-local-de-hilo
  - datos-globales
  - mapa-de-identidad
  - interfaz-separada
  - registro-de-servicios
---
# Registro

## Resumen

Un registro es un lugar bien conocido, al que se puede llegar desde cualquier parte, donde el código busca objetos y servicios compartidos: el reloj, la tabla de impuestos, la configuración del inquilino actual, el mapa de identidad de esta solicitud. Cambia el paso explícito de parámetros por comodidad. Hecho con cuidado, con una interfaz estrecha, un alcance explícito y una forma de sustituir su contenido en las pruebas, mantiene simple el código profundo. Hecho sin cuidado, es una variable global con un nombre más bonito.

## Intención

Darles a los objetos una forma única y conocida de encontrar colaboradores comunes que no pueden recibir cómodamente mediante sus constructores o los parámetros de sus métodos, manteniendo esa búsqueda reemplazable y con alcance definido.

## Problema

Imagina un modelo de dominio de facturación. En lo profundo, `InvoiceLine.taxCents()` necesita la tabla de impuestos regional, e `Invoice.issue()` necesita la hora actual y el servicio de tipos de cambio. Las facturas las crean la capa web, un proceso nocturno de facturación, una importación de CSV y una consola de administración. Algunas las reconstruye desde la base de datos un mapeador que no sabe nada de impuestos.

Si cada colaborador viaja por parámetro, la tabla de impuestos tiene que ir de pasajera por el controlador, el servicio, la fábrica, el mapeador, la factura y finalmente la línea. Cada capa la lleva solo para pasarla. Peor aún, los objetos reconstituidos por el código de persistencia no tienen un lugar natural para recibirla: el mapeador también necesitaría la tabla de impuestos, únicamente para dársela a las líneas que construye.

Así que la gente recurre al atajo: un `const taxTable = loadTaxTable()` a nivel de módulo que todos los archivos importan. Funciona hasta la primera prueba que necesita otra tasa de impuestos, el primer despliegue multiinquilino donde cada inquilino tiene su propia tabla, o la primera vez que dos solicitudes concurrentes necesitan distintas instantáneas de tipos de cambio. La global no puede variar por alcance, y las pruebas empiezan a filtrarse estado entre sí.

## Contexto y fuerzas

- **Algunos colaboradores se necesitan en todas partes y en lo profundo.** Los relojes, la configuración, los datos de referencia y el contexto por solicitud son ejemplos clásicos.
- **Encadenar parámetros es ruidoso.** Pasar un valor por cinco capas que no lo usan oscurece cada firma del camino.
- **Algunos objetos no los crea tu código.** Los objetos reconstruidos por un ORM o un deserializador no pueden recibir fácilmente argumentos en el constructor.
- **Las dependencias ocultas duelen.** Una clase que recurre en silencio a una global es más difícil de entender, reutilizar y probar que una que declara lo que necesita.
- **El alcance importa.** Algunas búsquedas son de todo el proceso, otras por solicitud o por hilo, otras por sesión de usuario.
- **Las pruebas deben poder sustituir.** Cualquier búsqueda que no pueda sobrescribirse en una prueba terminará haciendo una prueba lenta o inestable.

## Solución

Crea un objeto registro con métodos explícitos y tipados para cada cosa que contiene, como `Registry.clock()` y `Registry.taxTable()`, y haz que el registro mismo sea accesible mediante un punto de acceso estático bien conocido. Detrás de los métodos estáticos, delega en una instancia del registro, para que la instancia pueda intercambiarse como un todo: una para producción, una para una prueba, una por solicitud o por inquilino.

La descripción de Fowler en *Patterns of Enterprise Application Architecture* (PoEAA) enfatiza tres decisiones:

- **Interfaz.** Prefiere métodos explícitos, con nombre y tipados, sobre un `get("taxTable")` genérico. Los métodos explícitos documentan lo que contiene el registro y permiten que el compilador verifique a quienes llaman.
- **Alcance.** Decide si los datos son de todo el proceso, con alcance de hilo (o, en JavaScript, con alcance de un contexto asíncrono) o con alcance de sesión. El punto de acceso oculta esa decisión a quienes llaman.
- **Sustitución.** Guarda los datos en una instancia, no en campos estáticos, para que las pruebas y los contextos especiales puedan instalar una instancia distinta.

Los participantes son:

- **Registro**: la búsqueda bien conocida con sus accesores tipados.
- **Instancia del registro**: el objeto que contiene las referencias reales para un alcance.
- **Mecanismo de alcance**: lo que elige la instancia actual, como un valor por defecto de todo el proceso o un contexto por solicitud.
- **Clientes**: el código que le pide al registro lo que necesita.

Fowler es franco en que un registro es un último recurso: recomienda primero pasar los objetos por parámetros o llegar a ellos mediante otros objetos, y usar un registro solo cuando eso no sea práctico. Un [Localizador de servicios](../localizador-de-servicios/) es un registro especializado en servicios, normalmente indexado por interfaz; la [Inyección de dependencias](../inyección-de-dependencias/) es la alternativa que elimina por completo la búsqueda.

## Estructura

```mermaid
classDiagram
    class Registry {
        <<static access point>>
        +clock()$ Clock
        +taxTable()$ TaxTable
        +exchangeRates()$ ExchangeRates
        +install(instance)$
        +runScoped(instance, fn)$
    }
    class RegistryInstance {
        -clock: Clock
        -taxTable: TaxTable
        -exchangeRates: ExchangeRates
        +with(overrides) RegistryInstance
    }
    class Invoice
    class InvoiceLine
    Registry --> RegistryInstance : current scope
    Invoice ..> Registry : looks up clock
    InvoiceLine ..> Registry : looks up tax table
```

Los clientes llaman a accesores estáticos de `Registry`. Cada accesor encuentra la `RegistryInstance` actual (la que está ligada a la solicitud actual si existe, y si no, la del proceso por defecto) y devuelve el objeto solicitado. Las pruebas y los manejadores de solicitudes instalan una instancia distinta o le dan alcance sin tocar el código cliente.

## Ejemplo

El ejemplo usa `AsyncLocalStorage` de Node.js para darle a cada solicitud su propio alcance de registro, con un valor por defecto de todo el proceso por debajo. Las clases del dominio son TypeScript simple.

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

export interface Clock { now(): Date }
export interface TaxTable { rateFor(region: string, category: string): number }
export interface ExchangeRates { rate(from: string, to: string): number }

interface Services {
  readonly clock: Clock;
  readonly taxTable: TaxTable;
  readonly exchangeRates: ExchangeRates;
}

export class RegistryInstance {
  constructor(private readonly services: Services) {}

  get clock(): Clock { return this.services.clock; }
  get taxTable(): TaxTable { return this.services.taxTable; }
  get exchangeRates(): ExchangeRates { return this.services.exchangeRates; }

  with(overrides: Partial<Services>): RegistryInstance {
    return new RegistryInstance({ ...this.services, ...overrides });
  }
}

const scope = new AsyncLocalStorage<RegistryInstance>();
let processDefault: RegistryInstance | undefined;

export const Registry = {
  install(instance: RegistryInstance): void {
    processDefault = instance;
  },

  runScoped<T>(instance: RegistryInstance, fn: () => T): T {
    return scope.run(instance, fn);
  },

  current(): RegistryInstance {
    const instance = scope.getStore() ?? processDefault;
    if (!instance) throw new Error("Registry used before Registry.install() was called");
    return instance;
  },

  clock: (): Clock => Registry.current().clock,
  taxTable: (): TaxTable => Registry.current().taxTable,
  exchangeRates: (): ExchangeRates => Registry.current().exchangeRates,
};
```

El código de dominio pide lo que necesita en el punto de uso. La tabla de impuestos no viaja por cada constructor:

```typescript
export class InvoiceLine {
  constructor(
    readonly description: string,
    readonly category: "standard" | "food" | "digital",
    readonly netCents: number,
  ) {}

  taxCents(region: string): number {
    return Math.round(this.netCents * Registry.taxTable().rateFor(region, this.category));
  }
}

export class Invoice {
  private issuedAt?: Date;

  constructor(readonly number: string, readonly region: string, readonly lines: readonly InvoiceLine[]) {}

  get totalCents(): number {
    return this.lines.reduce((sum, line) => sum + line.netCents + line.taxCents(this.region), 0);
  }

  issue(): void {
    if (this.issuedAt) throw new Error(`Invoice ${this.number} was already issued`);
    this.issuedAt = Registry.clock().now();
  }

  get issuedOn(): Date | undefined { return this.issuedAt; }
}
```

Al arrancar, la aplicación instala el registro de producción. Por solicitud, puede darle alcance a una variante, por ejemplo, para un inquilino cuya tabla de impuestos es distinta:

```typescript
declare function loadTaxTable(tenant: string): TaxTable;
declare const liveRates: ExchangeRates;

const systemClock: Clock = { now: () => new Date() };
const production = new RegistryInstance({
  clock: systemClock,
  taxTable: loadTaxTable("default"),
  exchangeRates: liveRates,
});
Registry.install(production);

async function handleIssueInvoice(tenant: string, invoice: Invoice): Promise<number> {
  const tenantRegistry = production.with({ taxTable: loadTaxTable(tenant) });
  return Registry.runScoped(tenantRegistry, async () => {
    invoice.issue();
    return invoice.totalCents; // every lookup inside sees this tenant's table
  });
}
```

Las pruebas se ejecutan dentro de su propio alcance, así que nada se filtra entre ellas, incluso cuando se ejecutan de forma concurrente:

```typescript
const fixedClock: Clock = { now: () => new Date("2026-03-01T09:00:00Z") };
const flatTax: TaxTable = { rateFor: () => 0.2 };

Registry.runScoped(production.with({ clock: fixedClock, taxTable: flatTax }), () => {
  const invoice = new Invoice("INV-7", "EU-DE", [new InvoiceLine("Kettle", "standard", 5_000)]);
  invoice.issue();
  console.assert(invoice.totalCents === 6_000);
  console.assert(invoice.issuedOn?.toISOString() === "2026-03-01T09:00:00.000Z");
});
```

Compáralo con la versión con [Inyección de dependencias](../inyección-de-dependencias/): `new InvoiceLine(description, category, netCents, taxTable)` e `invoice.issue(clock)`. Esa versión es más explícita y no necesita registro, y para los servicios de aplicación deberías preferirla. El registro se gana su lugar donde los objetos se construyen lejos del código que conoce a los colaboradores, como las líneas que reconstruye un mapeador.

## Cuándo usarlo

- Muchos objetos, a menudo en lo profundo de un modelo de dominio, necesitan los mismos pocos colaboradores (reloj, datos de referencia, configuración), y pasarlos por cada constructor tocaría docenas de firmas sin ganar nada.
- Los objetos los crea código que no controlas, como un ORM o un deserializador, así que la inyección por constructor es incómoda o imposible.
- Necesitas contexto por solicitud o por inquilino (la persona usuaria actual, la configuración del inquilino, un [Mapa de identidad](../mapa-de-identidad/) con alcance de solicitud) disponible sin pasar un parámetro de contexto por todas partes.
- Estás trabajando en código heredado lleno de globales y quieres un primer paso hacia la sustituibilidad: encauza las globales a través de un registro y luego reemplázalas por inyección una por una.

## Cuándo no usarlo

- Tus objetos los crea una raíz de composición o un contenedor de inyección de dependencias. Inyecta los colaboradores; un registro solo ocultaría dependencias que el contenedor ya puede proporcionar.
- En el código de una biblioteca. Una biblioteca que recurre a un registro global le impone su propio ciclo de vida y su propia configuración a cada aplicación que la usa.
- Cuando solo una o dos clases necesitan al colaborador. Pásalo como parámetro.
- Como bolsa para estado mutable compartido en el que escriben muchas partes del sistema. Eso son [Datos globales](../datos-globales/) y [Estado mutable compartido](../estado-mutable-compartido/) con nombre de patrón.
- Cuando necesitas descubrir las ubicaciones de red de las instancias de un servicio. Eso es un [Registro de servicios](../registro-de-servicios/), un patrón distinto con la misma palabra en su nombre.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Elimina los parámetros que existen solo para pasarse | Las dependencias se vuelven ocultas; la firma de una clase ya no te dice lo que necesita |
| Funciona para objetos creados por frameworks, mapeadores o deserializadores | El código falla en tiempo de ejecución, no de compilación, cuando el registro no está inicializado |
| Un solo lugar para intercambiar implementaciones para pruebas o inquilinos | Es fácil abusar de él como cajón de sastre de estado global |
| El alcance (proceso, solicitud, inquilino) se decide en un solo lugar | Los mecanismos de alcance como el contexto asíncrono agregan sobrecarga y pueden perderse en algunos callbacks |
| Un paso práctico para alejarse de las globales en bruto en código heredado | Reutilizar una clase en otro sitio implica llevarse el registro |

La tensión central está entre la comodidad y lo explícito. Los parámetros hacen visible cada dependencia, pero pueden convertir las firmas en ruido; un registro elimina ese ruido y oculta la dependencia junto con él. Usa el registro para un número pequeño de colaboradores ubicuos y mayormente de solo lectura, dale accesores explícitos y tipados, y mantén clara su historia de alcance y sustitución. Si la lista de cosas en tu registro sigue creciendo, es una señal para moverte hacia la inyección de dependencias.

## Notas de implementación

- **Los accesores explícitos le ganan a las claves de cadena.** `Registry.taxTable()` se puede descubrir y verificar por tipos; `Registry.get("taxTable")` no.
- **Guarda los datos en una instancia.** Los campos estáticos no pueden intercambiarse como unidad. Una instancia reemplazable permite que las pruebas, los inquilinos y las solicitudes vean cada uno un conjunto consistente.
- **Elige el alcance de forma deliberada.** Los registros de todo el proceso son adecuados para datos de referencia inmutables. Los datos con alcance de solicitud necesitan [Almacenamiento local de hilo](../almacenamiento-local-de-hilo/) en runtimes con hilos o un mecanismo de contexto asíncrono como `AsyncLocalStorage` en Node.js.
- **Falla de forma ruidosa cuando no esté inicializado.** Un mensaje de error claro es mejor que un `TypeError` sobre `undefined` tres llamadas después.
- **Prefiere contenidos que se lean más de lo que se escriben.** Un registro que entrega objetos inmutables, o efectivamente inmutables, es mucho más seguro que uno cuyo contenido cambia mientras se ejecutan las solicitudes.
- **Evita las sorpresas de la creación perezosa.** Si un accesor crea su objeto en el primer uso, debe ser seguro ante la concurrencia y no debe ocultar E/S costosa dentro de una llamada de apariencia inocente.
- **No dejes que se convierta en un cementerio de [Singleton](../singleton/).** Un registro a menudo se implementa con un punto de acceso singleton, pero su valor viene de ser reemplazable. Si las pruebas no pueden intercambiar el contenido, has perdido el beneficio principal.
- **Planifica una salida.** Cuando las dependencias de una clase se vuelven estables y pocas, muévelas a parámetros del constructor y quita sus llamadas al registro.

## Usos conocidos

- El módulo estándar `logging` de Python mantiene un registro de loggers con nombre: `logging.getLogger("billing")` devuelve el mismo objeto logger desde cualquier parte del proceso.
- `java.sql.DriverManager` de Java mantiene un registro de los drivers JDBC cargados y encuentra uno que acepte una URL de conexión dada.
- Los navegadores exponen un `CustomElementRegistry` mediante `window.customElements`, donde los scripts registran y buscan definiciones de elementos personalizados por nombre de etiqueta.
- La Java Naming and Directory Interface (JNDI) servía como registro para las fuentes de datos y los componentes empresariales en los servidores de aplicaciones Java EE.
- El cliente de Prometheus para Node.js (`prom-client`) ofrece un registro de métricas por defecto en el que se registran los recolectores y del que lee el endpoint de métricas.

## Patrones relacionados

- [Localizador de servicios](../localizador-de-servicios/): un registro especializado en buscar implementaciones de servicios, normalmente por interfaz; las mismas ventajas y desventajas, a menudo más pronunciadas.
- [Singleton](../singleton/): a menudo se usa para implementar el punto de acceso del registro; un registro agrega contenido reemplazable y alcance encima.
- [Inyección de dependencias](../inyección-de-dependencias/): la alternativa explícita; prefiérela donde controles la creación de objetos.
- [Almacenamiento local de hilo](../almacenamiento-local-de-hilo/): el mecanismo habitual para los registros con alcance de hilo o de solicitud.
- [Datos globales](../datos-globales/): el mal olor en que se convierte un registro cuando su contenido es mutable y no tiene alcance.
- [Mapa de identidad](../mapa-de-identidad/): normalmente se llega a él mediante un registro con alcance de solicitud para que todo el código de una unidad de trabajo comparta un solo mapa.
- [Interfaz separada](../interfaz-separada/): un registro es una forma de encontrar la implementación de una interfaz separada sin importarla.
- [Registro de servicios](../registro-de-servicios/): un patrón de sistemas distribuidos para descubrir instancias de servicios en la red, sin relación a pesar del nombre parecido.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. La entrada original del catálogo, «Registry». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Registry», resumen del catálogo en martinfowler.com. <https://martinfowler.com/eaaCatalog/registry.html>
- Martin Fowler, «Inversion of Control Containers and the Dependency Injection pattern», martinfowler.com, 2004. Compara los localizadores de servicios y la inyección de dependencias. <https://martinfowler.com/articles/injection.html>
- Mark Seemann, «Service Locator is an Anti-Pattern», blog ploeh, 2010. El argumento más fuerte contra el acceso por búsqueda. <https://blog.ploeh.dk/2010/02/03/ServiceLocatorisanAnti-Pattern/>
- Mark Seemann y Steven van Deursen, *Dependency Injection Principles, Practices, and Patterns*, Manning, 2019.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. «Singleton», incluida su discusión de un registro de singletons.
- Documentación de Node.js, «Asynchronous context tracking» (`AsyncLocalStorage`). <https://nodejs.org/api/async_context.html>
- Documentación de Python, «logging: Logging facility for Python». <https://docs.python.org/3/library/logging.html>
- Wikipedia, «Service locator pattern». <https://en.wikipedia.org/wiki/Service_locator_pattern>
