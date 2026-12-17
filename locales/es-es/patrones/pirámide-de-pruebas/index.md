---
title: Pirámide de pruebas
slug: pirámide-de-pruebas
category: testing
kind: pattern
summary: Equilibra una suite de pruebas automatizadas con muchas pruebas unitarias rápidas y centradas, menos pruebas de integración y solo un puñado de pruebas lentas de extremo a extremo.
aliases:
  - Pirámide de automatización de pruebas
  - Test Pyramid
  - Test Automation Pyramid
  - Testing Pyramid
tags:
  - test-strategy
  - automation
  - continuous-integration
  - feedback
related:
  - cono-de-helado
  - prueba-hermética
  - doble-de-prueba
  - contratos-dirigidos-por-el-consumidor
  - prueba-de-humo
  - prueba-intermitente
  - pipeline-de-despliegue
  - desarrollo-guiado-por-pruebas
---
# Pirámide de pruebas

## Resumen

La pirámide de pruebas es una heurística sobre la forma de una suite de pruebas automatizadas. Escribe muchas pruebas pequeñas y rápidas que verifiquen unidades de lógica de forma aislada, un número menor de pruebas que verifiquen cómo se integra tu código con bases de datos, colas y otros servicios reales, y muy pocas pruebas de extremo a extremo que controlen todo el sistema a través de su interfaz de usuario. La forma se deriva del coste: cuanto más arriba está una prueba, más lenta, más frágil y más cara de diagnosticar resulta.

## También conocido como

Pirámide de automatización de pruebas (test automation pyramid), el nombre que usó Mike Cohn cuando la introdujo. Pirámide de testing (testing pyramid).

## Intención

Obtener retroalimentación rápida y fiable sobre la mayoría de los cambios, sin dejar de demostrar que el sistema ensamblado funciona, empujando cada verificación al nivel más bajo que pueda detectar el bug.

## Problema

El equipo de checkout de una tienda en línea tiene 600 pruebas automatizadas, y 540 de ellas son pruebas de navegador que inician sesión, añaden productos a un carrito y avanzan haciendo clic por el checkout. Se escribieron así porque «prueban lo que ve la persona usuaria», y durante un tiempo detectaron bugs reales. Ahora la suite tarda 70 minutos en ocho máquinas en paralelo. Cada semana fallan unas cuantas pruebas porque una página cargó lento o porque otra ejecución dejó una cuenta de prueba en un estado extraño. Quienes desarrollan vuelven a ejecutar los builds fallidos hasta que pasan. Cuando una prueba falla por una razón real, dice «expected text 'Order confirmed' not found», y alguien pasa una hora descubriendo que cambió una regla de redondeo de impuestos.

El equipo quiere cambiar el motor de descuentos, pero nadie se atreve, porque la única red de seguridad tarda más de una hora en responder y nadie confía en ella cuando lo hace. Añadir más pruebas de navegador empeora cada uno de estos problemas.

Esta forma, ancha arriba y estrecha abajo, es el antipatrón del [Cono de helado](../cono-de-helado/). La pirámide de pruebas es su corrección.

## Contexto y fuerzas

- **La velocidad de la retroalimentación moldea el comportamiento.** Quienes desarrollan ejecutan una suite de 20 segundos antes de cada commit. Una suite de 70 minutos no la ejecutan nunca.
- **La amplitud de una prueba se intercambia con su precisión.** Una [prueba de extremo a extremo](https://en.wikipedia.org/wiki/End-to-end_testing) ejercita todo y por eso, cuando falla, no señala nada en particular. Una prueba unitaria ejercita poco y señala con precisión.
- **La confianza necesita integración real.** Unidades perfectas de forma aislada aún pueden discrepar sobre el nombre de una columna, un formato de fecha o el esquema de un mensaje.
- **Cada dependencia externa añade no determinismo.** Las redes, los relojes, las bases de datos compartidas y los navegadores introducen tiempos y estados que hacen intermitentes las pruebas.
- **El coste de mantenimiento escala con el acoplamiento.** Las pruebas que dependen del layout de la página se rompen cuando el layout cambia, aunque el comportamiento no haya cambiado.
- **Algunos riesgos solo aparecen arriba.** La configuración, el cableado del despliegue y los recorridos entre servicios necesitan al menos unas cuantas pruebas del ensamblado real.

## Solución

Clasifica las pruebas en capas según su alcance, y mantén el número de cada capa inversamente proporcional a su coste. Los nombres exactos de las capas importan menos que el principio, que Ham Vocke resume como escribir pruebas con distinta granularidad y tener menos de ellas cuanto más alto sea su nivel.

Los participantes son:

- **Pruebas unitarias** (la base): prueban una función, una clase o un pequeño grupo de clases, en memoria, sin E/S. Los colaboradores lentos o no deterministas se reemplazan con un [Doble de prueba](../doble-de-prueba/). Miles de ellas se ejecutan en segundos.
- **Pruebas de integración** (el medio): prueban tu código contra una cosa externa real a la vez, como la base de datos a través de tu repositorio, tu cliente HTTP contra una API con stub o con contrato verificado, o tu consumidor de mensajes contra un broker real en un contenedor. Cientos de ellas se ejecutan en minutos.
- **Pruebas de extremo a extremo** (la punta): controlan el sistema desplegado a través de su punto de entrada real, normalmente un navegador o una API pública, a través de varios servicios. Unas cuantas docenas como mucho, que cubren los recorridos que generan dinero o que serían noticia si se rompieran.
- **El pipeline**: ejecuta las capas en orden de velocidad para que las baratas fallen primero. Ver [Pipeline de despliegue](../pipeline-de-despliegue/).

Dos reglas hacen que la forma se mantenga con el tiempo. Primero, empuja las pruebas hacia abajo: si un bug se puede detectar con una prueba unitaria, escribe la prueba unitaria, aunque hayas encontrado el bug a través de la interfaz. Segundo, no dupliques: una prueba de extremo a extremo debería verificar que las piezas están conectadas, no volver a verificar cada regla de negocio que ya cubren las pruebas unitarias.

## Estructura

```mermaid
flowchart TB
    E2E["End-to-end: few, slow, broad<br/>browser or public API, full stack"]
    INT["Integration: some, medium<br/>real database, broker, or contract"]
    UNIT["Unit: many, fast, focused<br/>in memory, no I/O"]
    E2E --- INT
    INT --- UNIT
```

Lee el diagrama desde abajo. Cada capa hacia arriba añade componentes reales y, por lo tanto, confianza sobre el cableado, y cada capa hacia arriba cuesta más por prueba en tiempo de ejecución, intermitencia y esfuerzo de diagnóstico. Un cambio que rompe una regla de negocio debería poner en rojo una prueba unitaria en segundos. Un cambio que rompe una consulta SQL debería poner en rojo una prueba de integración en minutos. Las pruebas de extremo a extremo rara vez deberían ser las primeras en notar algo.

## Ejemplo

Considera una función de cupones en el servicio de checkout. Cada capa de la pirámide prueba una pregunta distinta sobre ella.

En la base, las reglas de precios son funciones puras, así que sus pruebas no necesitan nada más que entradas y salidas. Estas cubren cada regla y cada caso límite.

```typescript
// src/pricing.ts
export interface LineItem {
  sku: string;
  unitPriceCents: number;
  quantity: number;
}

export interface Coupon {
  code: string;
  percentOff: number; // 1..100
  minimumSubtotalCents: number;
}

export function subtotalCents(items: readonly LineItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
}

export function totalCents(items: readonly LineItem[], coupon?: Coupon): number {
  const subtotal = subtotalCents(items);
  if (!coupon || subtotal < coupon.minimumSubtotalCents) return subtotal;
  return subtotal - Math.round((subtotal * coupon.percentOff) / 100);
}
```

```typescript
// test/unit/pricing.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { totalCents, type Coupon, type LineItem } from "../../src/pricing.js";

const beans: LineItem = { sku: "ESP-500", unitPriceCents: 1_800, quantity: 1 };
const welcome: Coupon = { code: "WELCOME10", percentOff: 10, minimumSubtotalCents: 1_500 };

test("applies the coupon percentage to the subtotal", () => {
  assert.equal(totalCents([beans], welcome), 1_620);
});

test("ignores the coupon below its minimum subtotal", () => {
  assert.equal(totalCents([{ ...beans, unitPriceCents: 1_400 }], welcome), 1_400);
});

test("rounds the discount to the nearest cent", () => {
  assert.equal(totalCents([{ ...beans, unitPriceCents: 1_999 }], welcome), 1_799);
});
```

En el medio, la prueba de integración hace una pregunta que las pruebas unitarias no pueden responder: ¿el SQL del repositorio de verdad funciona contra PostgreSQL? Arranca una base de datos desechable en un contenedor con Testcontainers, así que no depende de un entorno compartido.

```typescript
// test/integration/coupon-repository.test.ts
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { PgCouponRepository } from "../../src/coupon-repository.js";

let container: StartedPostgreSqlContainer;
let pool: pg.Pool;

before(async () => {
  container = await new PostgreSqlContainer("postgres:16-alpine").start();
  pool = new pg.Pool({ connectionString: container.getConnectionUri() });
  await pool.query(`
    CREATE TABLE coupons (
      code text PRIMARY KEY,
      percent_off integer NOT NULL CHECK (percent_off BETWEEN 1 AND 100),
      minimum_subtotal_cents integer NOT NULL,
      expires_at timestamptz NOT NULL
    )`);
});

after(async () => {
  await pool.end();
  await container.stop();
});

test("finds an active coupon case-insensitively and skips expired ones", async () => {
  await pool.query(
    `INSERT INTO coupons VALUES
       ('WELCOME10', 10, 1500, '2099-01-01T00:00:00Z'),
       ('SPRING25', 25, 5000, '2020-01-01T00:00:00Z')`,
  );
  const repository = new PgCouponRepository(pool);
  const now = new Date("2026-06-01T12:00:00Z");

  assert.deepEqual(await repository.findActive("welcome10", now), {
    code: "WELCOME10",
    percentOff: 10,
    minimumSubtotalCents: 1_500,
  });
  assert.equal(await repository.findActive("SPRING25", now), undefined);
});
```

En la punta, una prueba de extremo a extremo con Playwright demuestra que las piezas están conectadas: el campo del cupón llega a la API, la API llega a la base de datos y el total que se le muestra al cliente refleja el descuento. No vuelve a probar el redondeo ni los mínimos; esos son de las pruebas unitarias.

```typescript
// e2e/checkout-with-coupon.spec.ts
import { expect, test } from "@playwright/test";

test("a customer can apply a coupon and place an order", async ({ page }) => {
  await page.goto("/products/espresso-beans-500g");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByRole("link", { name: "Cart" }).click();

  await page.getByLabel("Coupon code").fill("WELCOME10");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByTestId("order-total")).toHaveText("$16.20");

  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByRole("heading", { name: "Thank you for your order" })).toBeVisible();
});
```

Para esta sola función, los números podrían ser quince pruebas unitarias, tres pruebas de integración y la única prueba de extremo a extremo de arriba. En el pipeline, la capa unitaria se ejecuta en cada commit en segundos, la capa de integración se ejecuta después en unos minutos, y la capa de extremo a extremo se ejecuta contra un entorno de pruebas desplegado antes de la publicación, seguida de una [Prueba de humo](../prueba-de-humo/) en producción.

## Cuándo usarlo

- Cualquier código con una suite automatizada que se ejecuta en integración continua (CI) y que se espera que crezca.
- Cuando los builds son lentos o intermitentes y la mayoría de las pruebas controlan la interfaz: usa la pirámide como la forma objetivo de un reequilibrio gradual.
- Al planificar la estrategia de pruebas de un servicio nuevo, para acordar de qué se encarga cada capa.
- Al revisar un pull request que añade una prueba de navegador, para preguntar si la verificación pertenece más abajo.
- En equipos que practican el [Desarrollo guiado por pruebas](../desarrollo-guiado-por-pruebas/), que produce de forma natural una base ancha.

## Cuándo no usarlo

- Como cuota. «70 % unitarias, 20 % de integración, 10 % de extremo a extremo» es una regla práctica, y hacerla cumplir numéricamente produce pruebas sin sentido para alcanzar la proporción.
- Para servicios delgados que sobre todo mueven datos entre una base de datos y una API HTTP con poca lógica. Su riesgo vive en la integración, y una suite inclinada hacia las pruebas de integración (a veces dibujada como un panal o un trofeo) encaja mejor.
- Cuando «unitaria» se lee como «una clase, todo lo demás simulado». Las pruebas unitarias muy simuladas pueden pasar mientras el sistema real está roto; la pirámide supone que tus pruebas unitarias prueban comportamiento.
- Para las pruebas exploratorias, de usabilidad y de rendimiento, sobre las que la pirámide no dice nada.
- En sistemas heredados sin costuras, donde la primera red de seguridad tiene que ser de pruebas amplias; empieza con unas cuantas [Pruebas de caracterización](../prueba-de-caracterización/) de alto nivel y empuja hacia abajo conforme refactorices.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Retroalimentación rápida: la mayoría de los fallos salen a la luz en segundos | Los bugs de cableado se pueden colar si la capa del medio es delgada |
| Los fallos señalan la causa | El uso intensivo de dobles de prueba puede acoplar las pruebas a la implementación |
| Menos pruebas intermitentes, porque la mayoría de las pruebas no tienen E/S | Requiere código diseñado para ser comprobable (costuras, dependencias inyectadas) |
| Más baratas de ejecutar y de mantener | La metáfora invita a discutir los nombres de las capas en lugar de los riesgos |
| Fomenta un diseño modular y desacoplado | Menos evidencia directa de que los recorridos de las personas usuarias funcionan de extremo a extremo |

La tensión central está entre la fidelidad y la retroalimentación. Las pruebas que se parecen a producción te dan más confianza por prueba y menos información por fallo, a un precio más alto. Las pruebas que aíslan una unidad te dan velocidad y precisión, pero cada una demuestra menos sobre el todo. La respuesta de la pirámide es comprar la mayor parte de tu confianza a bajo coste en la base, y después gastar un presupuesto pequeño arriba en lo que solo la parte de arriba puede demostrar. Kent Beck y otros han señalado que la forma correcta depende del sistema; la parte duradera de la idea es «empuja cada prueba tan abajo como pueda ir», sea cual sea la silueta que eso produzca.

## Notas de implementación

- **Define las capas por lo que tocan, no por la herramienta.** Los tamaños de prueba pequeño, mediano y grande de Google (un proceso, una máquina, cualquier cosa) son una alternativa útil y sin ambigüedad a discutir qué significa «unitaria».
- **Haz [hermética](../prueba-hermética/) la capa del medio.** Contenedores para bases de datos y brokers, falsos para terceros, nada de entornos compartidos. Esto evita que las pruebas de integración se conviertan en pruebas de extremo a extremo intermitentes disfrazadas.
- **Usa pruebas de contrato entre servicios.** Los [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) reemplazan muchas pruebas de extremo a extremo entre servicios con verificaciones rápidas en cada lado.
- **Empuja los bugs hacia abajo.** Cuando una prueba de extremo a extremo o un incidente de producción revelan un bug, escribe la prueba de nivel más bajo que lo habría detectado antes de corregirlo.
- **Pon en cuarentena y arregla pronto las pruebas intermitentes.** Una [Prueba intermitente](../prueba-intermitente/) en la parte de arriba erosiona la confianza en toda la suite.
- **Vigila los tiempos.** Lleva el registro de la duración de la suite por capa en la CI; una capa unitaria que se va alargando normalmente significa que se coló E/S.

## Usos conocidos

- Mike Cohn introdujo la pirámide (interfaz de usuario, servicio, unidad) en *Succeeding with Agile* y en su blog.
- *Software Engineering at Google* da, como guía muy aproximada, una mezcla de alrededor de un 80 % de pruebas unitarias de alcance estrecho, un 15 % de pruebas de integración de alcance medio y un 5 % de pruebas de extremo a extremo, y el Google Testing Blog ha argumentado contra depender de más de las pruebas de extremo a extremo.
- El sitio de Martin Fowler aloja «The Practical Test Pyramid» de Ham Vocke, una guía muy usada con ejemplos trabajados.
- Las formas alternativas en uso activo incluyen el «testing trophy» de Kent C. Dodds para el código de front-end y el «honeycomb» que describieron ingenieros de Spotify para los microservicios.

## Patrones relacionados

- [Cono de helado](../cono-de-helado/): la pirámide invertida que el patrón corrige.
- [Prueba hermética](../prueba-hermética/): mantiene deterministas las pruebas de cada capa, sobre todo las de integración.
- [Doble de prueba](../doble-de-prueba/): hace posible la base rápida reemplazando a los colaboradores lentos.
- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): una técnica de la capa del medio que reemplaza muchas pruebas de extremo a extremo entre servicios.
- [Prueba de humo](../prueba-de-humo/): unas cuantas verificaciones amplias después del despliegue, por encima de la punta de la pirámide.
- [Prueba intermitente](../prueba-intermitente/): el antipatrón que prospera en una suite pesada arriba.
- [Pipeline de despliegue](../pipeline-de-despliegue/): ejecuta las capas en orden de coste.
- [Desarrollo guiado por pruebas](../desarrollo-guiado-por-pruebas/): una práctica que construye una base ancha como efecto secundario.

## Referencias y lecturas adicionales

- Mike Cohn, *Succeeding with Agile: Software Development Using Scrum*, Addison-Wesley, 2009. <https://www.informit.com/store/succeeding-with-agile-software-development-using-scrum-9780321579362>
- Mike Cohn, «The Forgotten Layer of the Test Automation Pyramid», Mountain Goat Software. <https://www.mountaingoatsoftware.com/agile/the-forgotten-layer-of-the-test-automation-pyramid>
- Ham Vocke, «The Practical Test Pyramid», martinfowler.com, 2018. <https://martinfowler.com/articles/practical-test-pyramid.html>
- Martin Fowler, «TestPyramid», martinfowler.com, 2012. <https://martinfowler.com/bliki/TestPyramid.html>
- Mike Wacker, «Just Say No to More End-to-End Tests», Google Testing Blog, 2015. <https://testing.googleblog.com/2015/04/just-say-no-to-more-end-to-end-tests.html>
- Simon Stewart, «Test Sizes», Google Testing Blog, 2010. <https://testing.googleblog.com/2010/12/test-sizes.html>
- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google*, O'Reilly, 2020, capítulo 11, «Testing Overview». <https://abseil.io/resources/swe-book/html/ch11.html>
- Kent Beck, «On the Diverse And Fantastical Shapes of Testing», martinfowler.com, 2021. <https://martinfowler.com/articles/2021-test-shapes.html>
- Kent C. Dodds, «The Testing Trophy and Testing Classifications». <https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications>
