---
title: Contratos dirigidos por el consumidor
slug: contratos-dirigidos-por-el-consumidor
category: microservices
kind: pattern
summary: Deja que cada consumidor declare, como pruebas ejecutables, exactamente lo que necesita de un proveedor, y haz que el proveedor verifique todas esas expectativas en su propia compilación antes de entregar.
aliases:
  - Pruebas de contratos dirigidos por el consumidor
  - CDC
  - Consumer-Driven Contracts
  - Consumer-Driven Contract Testing
tags:
  - testing
  - api-evolution
  - microservices
  - continuous-delivery
  - integration
related:
  - lector-tolerante
  - versionado-de-api
  - cliente-proveedor
  - stub-de-prueba
  - doble-de-prueba
  - entrega-continua
  - servicio-de-host-abierto
  - expandir-y-contraer
---
# Contratos dirigidos por el consumidor

## Resumen

Con los contratos dirigidos por el consumidor, cada consumidor de un servicio escribe las solicitudes que hace y las partes de las respuestas de las que depende, como un contrato legible por máquinas producido por sus propias pruebas. El proveedor ejecuta el contrato de cada consumidor contra su implementación real en su pipeline de compilación. El proveedor entonces sabe, antes de desplegar, si un cambio rompe a alguien, y es libre de cambiar todo lo que ningún consumidor usa.

## También conocido como

Pruebas de contratos dirigidos por el consumidor (Consumer-Driven Contract Testing), o CDC. En las herramientas, al archivo de contrato individual a menudo se le llama un «pact», por la herramienta más usada.

## Intención

Darle a un proveedor una imagen precisa y ejecutable de cómo lo usan de verdad sus consumidores, para que pueda hacer evolucionar su interfaz de forma rápida y segura sin entornos de pruebas de punta a punta ni publicaciones al mismo paso.

## Problema

Tu servicio de inventario expone `GET /v2/stock/{sku}`. Cinco servicios lo llaman: el checkout, la tienda, el tablero del almacén, un proceso de reabastecimiento y el feed del marketplace. El equipo de inventario quiere reestructurar la respuesta, porque el campo plano `available` ya no tiene sentido ahora que las existencias se dividen entre almacenes.

¿Qué campos pueden cambiar? Nadie lo sabe. El documento OpenAPI lista cada campo que produce el proveedor, lo que no dice nada de cuáles leen los consumidores. El equipo pregunta en el chat. Tres equipos responden; dos están ocupados. Entregan un martes, y el feed del marketplace, que resultó leer `available` y el no documentado `lastCountedAt`, empieza a publicar existencias en cero a un socio.

La corrección habitual es un entorno compartido de punta a punta donde los seis servicios se despliegan juntos y una suite de pruebas de integración se ejecuta contra ellos. Ese entorno es lento, inestable y constantemente roto por el cambio a medio terminar de alguien más. Las pruebas ahí te dicen que algo se rompió, días después, sin decirte quién ni por qué. Peor aún, empujan a los equipos de vuelta a publicar juntos, que es de lo que querías escapar al pasar a microservicios.

## Contexto y fuerzas

- **El proveedor no puede ver el código de sus consumidores.** Su documentación describe lo que ofrece, no lo que se usa.
- **Los consumidores usan subconjuntos distintos.** Cada uno depende de unos cuantos campos y comportamientos; juntos dependen de buena parte de la interfaz, pero ninguno por sí solo.
- **El despliegue independiente es la meta.** Cualquier red de seguridad que requiera desplegar todo junto lo socava.
- **Las pruebas de punta a punta son caras.** Son lentas de ejecutar, difíciles de mantener estables y malas para ubicar la falla.
- **Los mocks derivan.** Un consumidor que prueba contra su propio stub del proveedor escrito a mano puede pasar para siempre mientras el proveedor real ya cambió.
- **Los equipos necesitan una conversación, no solo una barrera.** Una falla de contrato debería iniciar una charla entre dos equipos con nombre, no bloquear una publicación de forma misteriosa.

## Solución

Convierte las expectativas de cada consumidor en un artefacto contra el que prueban ambos lados.

1. **El consumidor escribe pruebas de interacción** contra un stub del proveedor. Cada prueba describe una solicitud, el estado del proveedor que supone («el SKU TOOL-0042 tiene 12 unidades») y la respuesta mínima que necesita el consumidor. Ejecutar las pruebas ejercita el código cliente real del consumidor y graba las interacciones como un archivo de contrato.
2. **El contrato se comparte** mediante un broker o un repositorio, etiquetado con la versión y la rama del consumidor.
3. **El proveedor verifica cada contrato** en su propia compilación: un verificador reproduce cada solicitud grabada contra el proveedor real, después de ponerlo en el estado nombrado, y revisa que la respuesta cumpla las expectativas del consumidor.
4. **El despliegue queda condicionado** a la verificación. Antes de que cualquiera de los dos lados despliegue, pregunta si la versión que está por publicar es compatible con las versiones que ya se ejecutan en el entorno destino.

Ian Robinson, quien describió el patrón en 2006, distinguió tres tipos de contrato. Un contrato del proveedor es lo que ofrece el proveedor, completo y autoritativo. Un contrato del consumidor es la rebanada de la que depende un consumidor, y es incompleto por diseño. Un contrato dirigido por el consumidor es la unión de todos los contratos de los consumidores, que le dice al proveedor con precisión qué obligaciones debe mantener. Cualquier cosa fuera de esa unión puede cambiar libremente.

Los participantes son:

- **Consumidor**: es dueño de sus expectativas y de las pruebas que las producen.
- **Proveedor**: es dueño de la implementación y ejecuta la verificación contra cada contrato.
- **Contrato**: las interacciones grabadas: solicitudes, estados del proveedor y matchers de respuesta.
- **Broker**: guarda los contratos y los resultados de verificación por versión, y responde «¿es seguro desplegar?».
- **Estados del proveedor**: ganchos de preparación con nombre que ponen los datos del proveedor en la situación que supone cada interacción.

Este patrón se combina de forma natural con el [Lector tolerante](../lector-tolerante/). Un lector tolerante ignora lo que no usa; un contrato dirigido por el consumidor publica lo que sí usa. Juntos permiten que un proveedor cambie con confianza cualquier cosa fuera de la unión de los contratos de los consumidores. Los contratos dirigidos por el consumidor también son distintos de las revisiones basadas en esquemas dirigidas por el proveedor (validar las respuestas contra un documento OpenAPI), que confirman que el proveedor coincide con su propia descripción pero no dicen nada de lo que necesitan los consumidores. Y complementan el [Versionado de API](../versionado-de-api/): los contratos te dicen cuándo un cambio rompe a alguien, y el versionado es una forma de entregarlo de todos modos.

## Estructura

```mermaid
sequenceDiagram
    participant CT as Consumer test suite
    participant Stub as Provider stub
    participant B as Contract broker
    participant PV as Provider verifier
    participant P as Real provider
    CT->>Stub: exercise client code
    Stub-->>CT: canned responses
    CT->>B: publish contract (consumer version)
    PV->>B: fetch contracts for relevant consumer versions
    PV->>P: set provider state, replay each request
    P-->>PV: real responses
    PV->>B: publish verification result
    Note over B: can-i-deploy checks the compatibility matrix
```

Las pruebas del consumidor se ejecutan contra un stub generado a partir de las expectativas que declaran, así que el lado del consumidor se mantiene rápido y aislado. Esas mismas expectativas se vuelven el contrato. Del lado del proveedor, el verificador extrae cada contrato relevante y lo reproduce contra el servicio real. El broker registra qué versiones del consumidor son compatibles con qué versiones del proveedor, y los pipelines de despliegue consultan esa matriz.

## Ejemplo

Este ejemplo usa Pact JS, la implementación más común para TypeScript, con el ejecutor de pruebas integrado de Node. Primero el cliente del consumidor, escrito como un lector tolerante que solo lee dos campos:

```typescript
// checkout/src/inventory-client.ts
export interface StockLevel {
  sku: string;
  available: number;
}

export class InventoryClient {
  constructor(private readonly baseUrl: string) {}

  async stockFor(sku: string): Promise<StockLevel | null> {
    const response = await fetch(`${this.baseUrl}/v2/stock/${encodeURIComponent(sku)}`, {
      headers: { Accept: "application/json" },
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`inventory returned ${response.status}`);
    const body = (await response.json()) as { sku?: unknown; available?: unknown };
    if (typeof body.sku !== "string" || typeof body.available !== "number") {
      throw new Error("unreadable stock response");
    }
    return { sku: body.sku, available: body.available };
  }
}
```

La prueba del consumidor declara las interacciones y ejecuta el cliente real contra el servidor mock de Pact. Cuando las pruebas pasan, Pact escribe el archivo de contrato.

```typescript
// checkout/test/inventory-client.pact.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { PactV3, MatchersV3 } from "@pact-foundation/pact";
import { InventoryClient } from "../src/inventory-client.js";

const { integer, string } = MatchersV3;

const pact = new PactV3({
  consumer: "checkout",
  provider: "inventory",
  dir: path.resolve("pacts"),
});

describe("InventoryClient contract", () => {
  it("reads the available quantity for a stocked SKU", async () => {
    pact
      .given("SKU TOOL-0042 has 12 units available")
      .uponReceiving("a stock request for a stocked SKU")
      .withRequest({ method: "GET", path: "/v2/stock/TOOL-0042", headers: { Accept: "application/json" } })
      .willRespondWith({
        status: 200,
        headers: { "Content-Type": "application/json" },
        body: { sku: string("TOOL-0042"), available: integer(12) }, // only what checkout reads
      });

    await pact.executeTest(async (mockServer) => {
      const stock = await new InventoryClient(mockServer.url).stockFor("TOOL-0042");
      assert.deepEqual(stock, { sku: "TOOL-0042", available: 12 });
    });
  });

  it("treats an unknown SKU as absent", async () => {
    pact
      .given("SKU NOPE-0000 does not exist")
      .uponReceiving("a stock request for an unknown SKU")
      .withRequest({ method: "GET", path: "/v2/stock/NOPE-0000", headers: { Accept: "application/json" } })
      .willRespondWith({ status: 404 });

    await pact.executeTest(async (mockServer) => {
      assert.equal(await new InventoryClient(mockServer.url).stockFor("NOPE-0000"), null);
    });
  });
});
```

Los matchers importan. `integer(12)` dice «cualquier entero, por ejemplo 12», así que el proveedor puede devolver 7 sin fallar la verificación. El cuerpo lista solo `sku` y `available`; el proveedor puede agregar, renombrar o quitar cualquier otro campo sin romper el contrato del checkout.

Del lado del proveedor, el pipeline del equipo de inventario verifica cada contrato relevante contra una instancia que se ejecuta localmente:

```typescript
// inventory/test/verify-contracts.test.ts
import { it } from "node:test";
import { Verifier } from "@pact-foundation/pact";
import { startServer } from "../src/server.js";
import { testDatabase } from "./support/test-database.js";

it("honors every consumer contract", async () => {
  const server = await startServer({ port: 0, database: testDatabase });
  try {
    await new Verifier({
      provider: "inventory",
      providerBaseUrl: server.url,
      pactBrokerUrl: process.env.PACT_BROKER_BASE_URL,
      pactBrokerToken: process.env.PACT_BROKER_TOKEN,
      providerVersion: process.env.GIT_COMMIT,
      providerVersionBranch: process.env.GIT_BRANCH,
      consumerVersionSelectors: [{ mainBranch: true }, { deployedOrReleased: true }],
      publishVerificationResult: process.env.CI === "true",
      stateHandlers: {
        "SKU TOOL-0042 has 12 units available": async () => {
          await testDatabase.reset();
          await testDatabase.stock.insert({ sku: "TOOL-0042", warehouse: "EU-1", onHand: 12, reserved: 0 });
        },
        "SKU NOPE-0000 does not exist": async () => {
          await testDatabase.reset();
        },
      },
    }).verifyProvider();
  } finally {
    await server.close();
  }
});
```

Ahora el equipo de inventario puede reestructurar la respuesta con confianza. Si conserva `sku` y `available` (quizá calculando `available` a partir del nuevo desglose por almacén), el contrato del checkout pasa. Si el feed del marketplace también hubiera publicado un contrato, la verificación habría señalado su dependencia de `lastCountedAt` antes de la publicación del martes, nombrando al equipo con el cual hablar. Antes de cada despliegue, ambos pipelines ejecutan la revisión `can-i-deploy` del broker contra el entorno destino.

## Cuándo usarlo

- Varios equipos son dueños de servicios que se llaman entre sí por HTTP o mensajería y despliegan de forma independiente.
- Un proveedor quiere hacer evolucionar su interfaz pero no sabe de qué partes dependen los consumidores.
- Los entornos compartidos de punta a punta son lentos, inestables o un cuello de botella para las publicaciones.
- Los consumidores y los proveedores están dentro de una organización, así que se les puede pedir a los consumidores que escriban y publiquen contratos.
- Quieres stubs de consumidor que no puedan derivar del proveedor real, porque el proveedor los verifica.

## Cuándo no usarlo

- El proveedor es una API pública con consumidores desconocidos o externos que no publicarán contratos. Usa reglas de compatibilidad del lado del proveedor, el [Versionado de API](../versionado-de-api/) y revisiones de esquemas en su lugar.
- Un solo equipo es dueño de ambos lados y los despliega juntos; las pruebas de integración ordinarias son más simples.
- La interacción está dominada por comportamiento complejo y con estado (flujos largos, tiempos) que los contratos de solicitud y respuesta describen mal.
- Los consumidores escribirían contratos que codifican toda la respuesta del proveedor, convirtiendo los contratos en una copia frágil del esquema del proveedor. Corrige primero ese hábito, o los contratos bloquearán cada cambio.
- No hay voluntad organizacional para actuar ante las fallas. Un contrato fallido sin dueño y sin conversación es ruido.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El proveedor aprende exactamente de qué campos y comportamientos dependen los consumidores | Requiere que cada equipo consumidor escriba y mantenga pruebas de contrato |
| Los cambios que rompen compatibilidad se atrapan en la compilación del proveedor, antes del despliegue | Los estados del proveedor necesitan código de preparación y datos de prueba cuidadosos |
| Elimina la mayor parte de la necesidad de entornos compartidos de punta a punta | Los contratos prueban la interfaz, no el comportamiento de negocio de punta a punta |
| Los stubs del consumidor se verifican contra el proveedor real, así que no pueden derivar | Los contratos sobreespecificados acoplan a los consumidores a detalles incidentales |
| Permite el despliegue independiente con una matriz de compatibilidad clara | Necesita herramientas e infraestructura (un broker, barreras en el pipeline) |

La tensión central está entre la precisión y el acoplamiento. Los contratos son valiosos porque registran con precisión lo que necesitan los consumidores; se vuelven dañinos cuando los consumidores registran más de lo que necesitan, y en ese punto el proveedor queda atado a cada detalle de la respuesta de hoy. Resuélvelo con disciplina del lado del consumidor: afirma solo sobre los campos que tu código lee, usa matchers basados en tipos en lugar de valores exactos y mantén cada interacción enfocada en un comportamiento.

## Notas de implementación

- **Escribe los contratos a partir del código cliente real del consumidor.** Los contratos generados al ejercitar el cliente real no pueden reclamar dependencias que el código no tiene.
- **Usa matchers, no valores literales,** excepto donde el valor exacto sea el punto (un enum de estatus, un código de error).
- **Nombra los estados del proveedor en términos de negocio** y mantén pequeña su preparación. Son la parte más difícil de mantener.
- **Verifica contra las versiones correctas del consumidor.** Revisa los contratos de la rama principal del consumidor y de las versiones desplegadas actualmente, para que no te bloqueen ramas abandonadas ni rompas lo que se está ejecutando.
- **Condiciona los despliegues, no las fusiones.** La mayoría de los equipos dejan que un contrato fallido bloquee el despliegue a producción mientras todavía permiten el trabajo en las ramas de funcionalidades.
- **Trata las fallas como conversaciones.** Un contrato fallido nombra a un consumidor. Habla con ese equipo: a menudo el consumidor puede dejar de depender del campo, o el proveedor puede conservarlo con un cambio de [Expandir y contraer](../expandir-y-contraer/).
- **Los contratos no son pruebas funcionales.** Revisan la forma y el significado de las interacciones, no que la aritmética del inventario sea correcta. Conserva las propias pruebas del proveedor para eso.
- **La mensajería también funciona.** Para los eventos, el consumidor declara la forma de mensaje que puede manejar, y el proveedor verifica que su código productor emita un mensaje compatible.

## Usos conocidos

- Pact, creado en realestate.com.au y ahora mantenido por la Pact Foundation, implementa los contratos dirigidos por el consumidor para muchos lenguajes, con el Pact Broker gestionando los contratos y la revisión `can-i-deploy`.
- Spring Cloud Contract admite los contratos dirigidos por el consumidor para servicios de la JVM, generando pruebas del proveedor y stubs del consumidor a partir de las definiciones de contratos.
- El artículo de Ian Robinson surgió del trabajo de arquitectura orientada a servicios en ThoughtWorks, y la idea aparece en *Building Microservices* de Sam Newman como la alternativa recomendada a las pruebas de punta a punta.

## Patrones relacionados

- [Lector tolerante](../lector-tolerante/): el hábito del lado del consumidor que mantiene pequeños los contratos; los contratos hacen visibles las dependencias de un lector tolerante.
- [Versionado de API](../versionado-de-api/): cómo entregar un cambio que los contratos revelan como incompatible.
- [Cliente-proveedor](../cliente-proveedor/): la relación entre equipos que los contratos dirigidos por el consumidor hacen concreta, con las necesidades del cliente río abajo escritas como pruebas.
- [Servicio de host abierto](../servicio-de-host-abierto/): un proveedor diseñado para muchos consumidores; los contratos le dicen qué partes de su protocolo están en uso.
- [Stub de prueba](../stub-de-prueba/): el lado del consumidor se ejecuta contra un stub generado a partir de sus propias expectativas.
- [Doble de prueba](../doble-de-prueba/): la familia más amplia; las pruebas de contratos son lo que mantiene honesto a un doble.
- [Entrega continua](../entrega-continua/): la verificación de contratos es una de las barreras del pipeline de despliegue.
- [Expandir y contraer](../expandir-y-contraer/): la forma habitual de hacer evolucionar una interfaz después de que los contratos muestran quién depende de qué.

## Referencias y lecturas adicionales

- Ian Robinson, «Consumer-Driven Contracts: A Service Evolution Pattern», martinfowler.com, 2006. <https://martinfowler.com/articles/consumerDrivenContracts.html>
- Martin Fowler, «ContractTest», martinfowler.com, 2011. <https://martinfowler.com/bliki/ContractTest.html>
- Pact Foundation, «How Pact works», documentación de Pact. <https://docs.pact.io/getting_started/how_pact_works>
- Pact Foundation, «Pact Broker», documentación de Pact. <https://docs.pact.io/pact_broker>
- Pact Foundation, repositorio de código fuente de Pact JS. <https://github.com/pact-foundation/pact-js>
- Chris Richardson, «Pattern: Consumer-driven contract test», microservices.io. <https://microservices.io/patterns/testing/service-integration-contract-test.html>
- Toby Clemson, «Testing Strategies in a Microservice Architecture», martinfowler.com, 2014. <https://martinfowler.com/articles/microservice-testing/>
- Sam Newman, *Building Microservices*, 2.ª edición, O'Reilly Media, 2021. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Robert Daigneau, *Service Design Patterns*, Addison-Wesley, 2011, que cataloga Consumer-Driven Contract entre sus patrones de evolución de servicios. <https://www.informit.com/store/service-design-patterns-fundamental-design-solutions-9780321544209>
