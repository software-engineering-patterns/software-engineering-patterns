---
title: Módulo
slug: módulo
category: object-oriented-design
kind: pattern
summary: Agrupa el estado y las funciones relacionados detrás de una unidad con nombre que expone una API pública pequeña y mantiene privado todo lo demás.
aliases:
  - Patrón módulo
  - Módulo revelador
  - Module
  - Module Pattern
  - Revealing Module
tags:
  - javascript
  - encapsulation
  - information-hiding
  - code-organization
related:
  - ocultamiento-de-información
  - singleton
  - fachada
  - inyección-de-dependencias
  - alta-cohesión
  - bajo-acoplamiento
  - módulo-de-dominio
  - interfaz-separada
---
# Módulo

## Resumen

Un módulo empaqueta estado y comportamiento relacionados en una unidad, le da un nombre a esa unidad y decide de forma explícita qué partes puede tocar el resto del programa. Todo lo que no se exporta se queda privado, así que quienes llaman dependen de una superficie pequeña y deliberada en lugar de los detalles de implementación. En JavaScript el patrón empezó como un truco con closures (una función que se invoca de inmediato y devuelve un objeto); hoy los módulos de ECMAScript te dan lo mismo como característica del lenguaje, y las preguntas de diseño son las mismas.

## También conocido como

Patrón módulo (Module Pattern); Módulo revelador (Revealing Module), una variante popularizada por Christian Heilmann en la que todas las funciones se definen de forma privada y el objeto devuelto solo mapea nombres públicos hacia ellas.

## Intención

Darle a una pieza de funcionalidad cohesiva un hogar único y con nombre, con una frontera clara entre su interfaz pública y su implementación privada, para que pueda cambiar por dentro sin romper a quienes la llaman y sin contaminar el ámbito global.

## Problema

Imagina el front end de un panel de inventario escrito antes de que tu equipo adoptara cualquier estructura. Un archivo llamado `stock.js` declara un objeto global `cache`, una marca de tiempo global `lastSync` y una docena de funciones: `loadStock`, `reserve`, `release`, `formatQuantity`, `syncWithWarehouse`. Un segundo archivo, escrito por otra persona, también declara un `cache` global para las imágenes de los productos. Según el orden de los scripts, uno sobrescribe en silencio al otro, y la vista de existencias empieza a mostrar URL de imágenes como cantidades.

Aun sin choques de nombres, nada impide que la página de informes escriba `cache["SKU-1"] = 0` directamente para «arreglar» un fallo de visualización. Ahora la caché no coincide con el almacén, las reservas se calculan sobre una ficción, y cuando intentas convertir la caché en un `Map` con expiración, descubres otros cuatro archivos que hurgan en sus detalles internos. Cada función es en la práctica pública, así que cada función forma parte de un contrato implícito que nunca aceptaste.

Lo que necesitas es una forma de decir «este es el componente de existencias, estas tres funciones son la forma de usarlo y todo lo demás es mío». Esa frontera es de lo que trata el [ocultamiento de información](https://en.wikipedia.org/wiki/Information_hiding), y el patrón Módulo es su expresión más directa en código.

## Contexto y fuerzas

- **Los espacios de nombres compartidos chocan.** En un solo ámbito global (scripts del navegador, un archivo único grande, un anfitrión de plugins), dos piezas de código pueden elegir el mismo nombre.
- **Quienes llaman se aferran a todo lo que pueden alcanzar.** Si el estado interno es alcanzable, alguien lo leerá o lo escribirá, y no podrás cambiarlo sin ir a buscarlos.
- **Las cosas relacionadas van juntas.** Las funciones que comparten estado y cambian por las mismas razones son más fáciles de entender una junto a otra, que es la [Alta cohesión](../alta-cohesión/).
- **Las superficies públicas pequeñas son más baratas de mantener estables.** Cada nombre exportado es una promesa; menos promesas significan más libertad para refactorizar.
- **El estado a nivel de módulo es en la práctica un singleton.** Un módulo se evalúa una vez por programa (por realm), así que cualquier estado que guarde lo comparten todos los que lo importan, lo cual es cómodo y también una fuente de acoplamiento oculto y de contaminación entre pruebas.
- **Las pruebas quieren costuras.** Un módulo completamente cerrado es difícil de probar de forma aislada a menos que diseñes sus dependencias para que se pasen desde fuera.

## Solución

Crea un ámbito que solo el código propio del módulo pueda ver, define dentro de él el estado y los auxiliares del módulo, y entrega al mundo exterior un solo objeto (o un conjunto de exportaciones con nombre) que contenga solo lo que quienes llaman deben usar.

Históricamente, JavaScript no tenía ámbito de módulo, así que el patrón usaba un [closure](https://en.wikipedia.org/wiki/Closure_(computer_programming)) dentro de una [expresión de función invocada de inmediato](https://en.wikipedia.org/wiki/Immediately_invoked_function_expression) (IIFE):

```typescript
const StockModule = (() => {
  const cache = new Map<string, number>(); // private
  function load(sku: string): number { return cache.get(sku) ?? 0; }
  return { load }; // public
})();
```

Desde ES2015, cada archivo es un módulo: las declaraciones de nivel superior son privadas a menos que se exporten, y el módulo se evalúa una vez sin importar cuántos archivos lo importen. Los participantes son:

- **Módulo**: la unidad misma, con un nombre (una variable, una ruta de archivo o un nombre de paquete) y un ámbito privado.
- **Miembros privados**: estado y funciones auxiliares visibles solo dentro del módulo.
- **Interfaz pública**: las funciones, los tipos y los valores exportados; lo único que quienes llaman pueden usar.
- **Clientes**: el código que importa o referencia el módulo y usa solo su interfaz pública.
- **Dependencias**: otros módulos que el módulo importa, idealmente pocos y apuntando en una sola dirección, lo que mantiene el [Bajo acoplamiento](../bajo-acoplamiento/).

Un buen módulo se define por lo que oculta, como argumentó David Parnas en 1972: pon cada decisión de diseño que probablemente cambie (un formato de datos, una política de caché, una API externa) dentro de exactamente un módulo.

## Estructura

```mermaid
classDiagram
    class StockModule {
        <<module>>
        -cache: Map
        -inFlight: Map
        -lastSyncAt: number
        -fetchLevels(skus)
        -isStale(sku)
        +getAvailable(sku) Promise~number~
        +reserve(sku, qty) Promise~Reservation~
        +onLowStock(listener) Unsubscribe
    }
    class InventoryPage {
    }
    class CheckoutPage {
    }
    class WarehouseClient {
        <<module>>
        +fetchLevels(skus)
    }
    InventoryPage ..> StockModule : imports public API
    CheckoutPage ..> StockModule : imports public API
    StockModule ..> WarehouseClient : imports
```

Ambas páginas importan el módulo de existencias y ven solo `getAvailable`, `reserve` y `onLowStock`. La caché, el mapa de solicitudes en curso y la regla de caducidad son privados, así que el módulo puede pasar de sondeo a server-sent events, o de un `Map` a IndexedDB, sin que ninguna de las dos páginas lo note. El módulo a su vez depende de un cliente del almacén a través de la interfaz pública de ese cliente.

## Ejemplo

Este es el módulo de existencias como un módulo ES moderno de TypeScript. Fíjate en lo que no se exporta: la caché, la eliminación de duplicados en las solicitudes concurrentes, la política de caducidad y la lista de listeners.

```typescript
// stock.ts
import { fetchStockLevels, postReservation } from "./warehouse-client.js";

export interface Reservation {
  id: string;
  sku: string;
  quantity: number;
  expiresAt: Date;
}

export type LowStockListener = (sku: string, available: number) => void;

const STALE_AFTER_MS = 30_000;
const LOW_STOCK_THRESHOLD = 5;

interface CacheEntry { available: number; fetchedAt: number }

const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<number>>();
const listeners = new Set<LowStockListener>();

function isStale(entry: CacheEntry | undefined): boolean {
  return !entry || Date.now() - entry.fetchedAt > STALE_AFTER_MS;
}

function store(sku: string, available: number): void {
  cache.set(sku, { available, fetchedAt: Date.now() });
  if (available <= LOW_STOCK_THRESHOLD) {
    for (const listener of listeners) listener(sku, available);
  }
}

async function refresh(sku: string): Promise<number> {
  const pending = inFlight.get(sku);
  if (pending) return pending; // collapse concurrent lookups into one request

  const request = fetchStockLevels([sku])
    .then((levels) => {
      const available = levels[sku] ?? 0;
      store(sku, available);
      return available;
    })
    .finally(() => inFlight.delete(sku));

  inFlight.set(sku, request);
  return request;
}

export async function getAvailable(sku: string): Promise<number> {
  const entry = cache.get(sku);
  return isStale(entry) ? refresh(sku) : entry!.available;
}

export async function reserve(sku: string, quantity: number): Promise<Reservation> {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new RangeError("quantity must be a positive integer");
  }
  const reservation = await postReservation({ sku, quantity });
  const current = cache.get(sku);
  if (current) store(sku, current.available - quantity);
  return { ...reservation, expiresAt: new Date(reservation.expiresAt) };
}

export function onLowStock(listener: LowStockListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
```

Los clientes importan solo lo que necesitan, y el compilador rechaza cualquier intento de llegar a los detalles internos:

```typescript
// checkout-page.ts
import { getAvailable, reserve, onLowStock } from "./stock.js";

const stopWatching = onLowStock((sku, available) => {
  showBanner(`${sku} is almost gone: only ${available} left`);
});

async function addToCart(sku: string, quantity: number): Promise<void> {
  const available = await getAvailable(sku);
  if (available < quantity) {
    showBanner(`Sorry, only ${available} in stock`);
    return;
  }
  const reservation = await reserve(sku, quantity);
  cart.add({ sku, quantity, reservationId: reservation.id });
}

// import { cache } from "./stock.js";
// error TS2459: Module '"./stock.js"' declares 'cache' locally, but it is not exported.

declare function showBanner(message: string): void;
declare const cart: { add(line: { sku: string; quantity: number; reservationId: string }): void };
```

El estado a nivel de módulo lo comparten todos los que lo importan, lo cual es justo lo correcto para una caché y justo lo incorrecto para las pruebas que necesitan una nueva. Cuando necesites varias instancias independientes, o quieras inyectar el cliente del almacén, convierte el módulo en una fábrica que devuelva la misma forma pública desde un closure:

```typescript
// stock-factory.ts
export interface WarehouseClient {
  fetchStockLevels(skus: string[]): Promise<Record<string, number>>;
}

export interface StockService {
  getAvailable(sku: string): Promise<number>;
}

export function createStockService(warehouse: WarehouseClient, staleAfterMs = 30_000): StockService {
  const cache = new Map<string, { available: number; fetchedAt: number }>();

  return {
    async getAvailable(sku) {
      const hit = cache.get(sku);
      if (hit && Date.now() - hit.fetchedAt <= staleAfterMs) return hit.available;
      const levels = await warehouse.fetchStockLevels([sku]);
      const available = levels[sku] ?? 0;
      cache.set(sku, { available, fetchedAt: Date.now() });
      return available;
    },
  };
}

// In a test: a fresh instance with a fake dependency, no network, no shared state.
const service = createStockService({ fetchStockLevels: async () => ({ "SKU-42": 7 }) });
console.log(await service.getAvailable("SKU-42")); // 7
```

La forma de fábrica es el patrón de módulo revelador con sus dependencias pasadas desde fuera, que es simple [Inyección de dependencias](../inyección-de-dependencias/).

## Cuándo usarlo

- Tienes un grupo de funciones y estado que cambian juntos y quieres presentarlos al resto del código como una sola cosa con nombre.
- Es probable que los detalles internos (una caché, un formato de datos, una política de reintentos, un cliente de terceros) cambien y quieres exactamente un lugar para cambiarlos.
- El código comparte un ámbito global (scripts clásicos del navegador, anfitriones de scripting incrustados, userscripts) y necesitas evitar los choques de nombres.
- Quieres que el lenguaje o el bundler hagan cumplir las fronteras: los nombres no exportados no se pueden importar, y las exportaciones sin usar se pueden eliminar con tree-shaking.
- Necesitas un servicio único por programa, como un lector de configuración o un registro de métricas, y la evaluación única natural de un módulo es más simple que una clase [Singleton](../singleton/).

## Cuándo no usarlo

- Necesitas muchas instancias independientes con su propio estado. Usa una clase o una función fábrica, no variables a nivel de módulo.
- El módulo guardaría estado mutable que las pruebas deben reiniciar entre casos. Prefiere una fábrica con dependencias inyectadas, o mantén el módulo sin estado.
- Estás trazando fronteras en un modelo de dominio. Eso es el [Módulo de dominio](../módulo-de-dominio/) del diseño guiado por el dominio, una agrupación conceptual de conceptos del dominio, que puede abarcar varios módulos de código.
- El «módulo» sería un cajón de sastre (`utils.ts`) de auxiliares sin relación. Una frontera de módulo alrededor de código sin relación te da un nombre y ninguna cohesión.
- Estás recurriendo a una IIFE en código que ya se ejecuta como módulos ES o CommonJS. El archivo ya es un módulo; el envoltorio agrega anidamiento y nada más.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Superficie pública clara; los detalles internos pueden cambiar libremente | Los miembros privados no se pueden parchear ni extender desde fuera, aun cuando quisieras |
| Sin choques de nombres globales | El estado a nivel de módulo lo comparten todos los que lo importan, como un singleton oculto |
| Fomenta la cohesión: el código relacionado vive en un solo lugar | Las importaciones fijas hacen incómoda la sustitución en las pruebas sin una fábrica o sin simular módulos |
| Las herramientas hacen cumplir las fronteras y eliminan las exportaciones sin usar | Demasiados módulos diminutos dispersan una idea en muchos archivos |
| La evaluación ocurre una vez, lo que es una forma barata de guardar recursos compartidos | Las importaciones circulares entre módulos pueden exponer bindings inicializados a medias |

La tensión central está entre el encapsulamiento y la flexibilidad. Cuanto más oculta un módulo, más libremente puedes cambiarlo, y menos pueden adaptarlo quienes lo llaman a necesidades que no previste. Haz la interfaz pública pequeña e intencional, pon detrás de una fábrica el estado que varía por llamador o por prueba, y trata cada exportación como un compromiso.

## Notas de implementación

- **Prefiere los módulos ES a las IIFE.** En TypeScript y el JavaScript moderno, un archivo es un módulo. Usa la forma IIFE solo en entornos que ejecutan scripts simples.
- **Exporta tipos y funciones, no estado mutable.** Las exportaciones de los módulos ES son bindings vivos, pero quienes importan no pueden reasignarlos. Exporta funciones que lean y cambien el estado, nunca el estado mismo.
- **Cuidado con las importaciones circulares.** Un ciclo entre módulos puede dejar que un módulo se ejecute antes de que el otro haya inicializado sus bindings, lo que provoca `ReferenceError` o `undefined` al arrancar. Rompe los ciclos con un tercer módulo o con una [Interfaz separada](../interfaz-separada/).
- **Usa un archivo barril (`index.ts`) a propósito.** Reexportar la API pública de un paquete desde un archivo hace visible la frontera, pero los barriles que reexportan todo anulan el propósito y pueden hacer más lentos los bundlers.
- **Haz cumplir las fronteras a nivel de paquete.** El campo `exports` de `package.json` restringe qué archivos pueden importar los de fuera, lo que convierte los archivos internos en verdaderamente privados.
- **Mantén los efectos secundarios fuera de la evaluación del módulo.** Un módulo que abre conexiones o lee archivos en cuanto se importa es difícil de probar y hace más lento el arranque. Exporta una función `init` o una fábrica.
- **Prueba a través de la API pública.** Si necesitas exportar algo «para las pruebas», normalmente es señal de que el módulo quiere que se le pase una dependencia.

## Usos conocidos

- Los módulos de ECMAScript (`import` y `export`), estandarizados en ES2015 y soportados de forma nativa por los navegadores y Node.js.
- CommonJS (`module.exports` y `require`) en Node.js, donde el cargador envuelve cada archivo en un ámbito de función.
- jQuery y muchas bibliotecas de finales de la década de 2000 se distribuían como una IIFE que adjuntaba un nombre al objeto global.
- Los cargadores Asynchronous Module Definition (AMD) como RequireJS formalizaron el patrón para los navegadores antes de que existieran los módulos nativos.
- Los módulos de Python, los paquetes de Go y los módulos de Rust ofrecen la misma frontera entre público y privado a nivel del lenguaje.

## Patrones relacionados

- [Ocultamiento de información](../ocultamiento-de-información/): el principio que implementa el patrón Módulo; un módulo existe para ocultar una decisión de diseño.
- [Singleton](../singleton/): un módulo con estado es un singleton de facto, normalmente uno más simple que una clase con una instancia estática.
- [Fachada](../fachada/): la API pública de un módulo a menudo actúa como fachada sobre varios auxiliares o submódulos internos.
- [Inyección de dependencias](../inyección-de-dependencias/): la forma de fábrica de un módulo recibe sus dependencias como parámetros, lo que lo hace fácil de probar.
- [Alta cohesión](../alta-cohesión/) y [Bajo acoplamiento](../bajo-acoplamiento/): las cualidades que te dicen dónde trazar las fronteras de los módulos.
- [Módulo de dominio](../módulo-de-dominio/): una agrupación de conceptos del dominio nombrada en el lenguaje ubicuo; relacionada en espíritu, distinta en propósito.
- [Interfaz separada](../interfaz-separada/): coloca una interfaz en un módulo y su implementación en otro, rompiendo los ciclos de dependencias.

## Referencias y lecturas adicionales

- Addy Osmani, *Learning JavaScript Design Patterns*, O'Reilly Media, 2012; 2.ª edición, 2023. Trata los patrones Module y Revealing Module y su paso a los módulos ES.
- David L. Parnas, «On the Criteria To Be Used in Decomposing Systems into Modules», *Communications of the ACM* 15(12), 1972. El argumento fundacional de los módulos como unidades de ocultamiento de información. <https://doi.org/10.1145/361598.361623>
- Douglas Crockford, *JavaScript: The Good Parts*, O'Reilly Media, 2008. Popularizó los closures como la forma de obtener estado privado en JavaScript.
- MDN Web Docs, «JavaScript modules». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules>
- Manual de TypeScript, «Modules». <https://www.typescriptlang.org/docs/handbook/2/modules.html>
- Documentación de Node.js, «Modules: Packages», para el campo `exports`. <https://nodejs.org/api/packages.html>
- Wikipedia, «Module pattern». <https://en.wikipedia.org/wiki/Module_pattern>
