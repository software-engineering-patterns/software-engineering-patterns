---
title: Mapa de contextos
slug: mapa-de-contextos
category: domain-driven-design
kind: pattern
summary: Documenta cada contexto delimitado y las relaciones reales entre ellos, incluido quién depende de quién y cómo se traducen los modelos.
aliases:
  - Mapeo de contextos
  - Context Map
  - Context Mapping
tags:
  - domain-modeling
  - strategic-design
  - integration
  - team-organization
related:
  - contexto-delimitado
  - lenguaje-ubicuo
  - capa-anticorrupción
  - núcleo-compartido
  - cliente-proveedor
  - conformista
  - servicio-de-host-abierto
  - lenguaje-publicado
---
# Mapa de contextos

## Resumen

Un mapa de contextos es una descripción de todos los contextos delimitados que intervienen en un sistema (consulta [Contexto delimitado](../contexto-delimitado/)) y de las relaciones entre ellos: qué contexto está aguas arriba, cuál aguas abajo, dónde se comparten los modelos, dónde se traducen y cómo cooperan los equipos. Registra el territorio como es, no como alguien quisiera que fuera. Suele ser un diagrama más unas cuantas oraciones por relación, y cada vez más un archivo legible por máquina que las pruebas pueden revisar.

## También conocido como

Mapeo de contextos (Context Mapping), que nombra la actividad de dibujar y mantener el mapa.

## Intención

Hacer explícitas las fronteras entre los modelos, y las relaciones políticas y técnicas a través de esas fronteras, para que los equipos puedan ver dónde ocurre la traducción, quién puede cambiar qué y qué riesgos vienen de depender de otros equipos.

## Problema

Una empresa de logística tiene una docena de equipos. Cada uno ha hecho un buen trabajo de modelado dentro de su propia área. Luego un proyecto para ofrecer entregas el mismo día toca Pedidos, Rutas, Flota, Facturación y un proveedor externo de mapas, y nadie puede responder preguntas simples. ¿Rutas usa directamente la clase `Address` del equipo de Pedidos, o la suya propia? Si Pedidos renombra un campo, ¿quién se rompe? ¿La API de Flota es algo a lo que Rutas puede pedirle cambios, o debe aceptar lo que recibe? ¿El modelo de datos del proveedor de mapas se está filtrando en el código de Rutas?

Las respuestas existen, dispersas en la cabeza de las personas. Algunas están mal. El equipo de Rutas cree que tiene un acuerdo con Flota para obtener un campo nuevo el próximo trimestre; el equipo de Flota nunca ha oído hablar de él. Facturación importa en silencio una biblioteca de Pedidos, así que está acoplada mucho más fuerte de lo que nadie piensa. El modelo de cada equipo es consistente internamente, pero el sistema en su conjunto es un paisaje sin mapa, y los proyectos de integración siguen tropezando con las mismas dependencias ocultas.

El problema no son las fronteras en sí. Es que su naturaleza es invisible, así que la planificación, la estimación y la evaluación de riesgos descansan sobre conjeturas.

## Contexto y fuerzas

- **Los contextos no son independientes.** Los sistemas reales necesitan datos y comportamiento unos de otros, así que cada frontera tiene una relación que la cruza.
- **Las relaciones son en parte técnicas y en parte organizacionales.** Que puedas pedirle un cambio a otro equipo depende de las prioridades, los presupuestos y el poder, no solo de las API.
- **Las decisiones de aguas arriba se propagan aguas abajo.** Un contexto del que otros dependen les da forma, lo reconozca o no cualquiera de los dos lados.
- **Los mapas honestos son incómodos.** Admitir «somos conformistas con el sistema ERP» o «esta parte es una gran bola de lodo» puede sentirse como admitir un fracaso.
- **Los mapas se desactualizan.** Las fronteras y las relaciones cambian con las reorganizaciones, los proveedores nuevos y la refactorización.
- **Las personas necesitan un vocabulario compartido para las relaciones.** Sin nombres para los tipos de relación, cada discusión empieza desde cero.

## Solución

La receta de Evans, en paráfrasis: identifica cada modelo en juego y dale un nombre a cada contexto delimitado, como parte del [Lenguaje ubicuo](../lenguaje-ubicuo/). Luego describe los puntos de contacto entre ellos, delineando una traducción explícita para cualquier comunicación y destacando cualquier cosa compartida. Mapea el terreno existente; deja las transformaciones para después.

Cada relación tiene una dirección. El contexto **aguas arriba** influye en el de aguas abajo: sus cambios pueden romper u obligar a cambios aguas abajo. El contexto **aguas abajo** depende de él. El catálogo de patrones de relación de Evans, ampliado en su *Domain-Driven Design Reference* de 2015, te da nombres para las formas comunes:

- **[Asociación](../asociación/)**: dos equipos tienen éxito o fracasan juntos, así que coordinan de cerca la planificación y la integración.
- **[Núcleo compartido](../núcleo-compartido/)**: dos contextos comparten una parte pequeña del modelo, acordada explícitamente, que solo se cambia con el consentimiento de ambos equipos.
- **[Cliente-proveedor](../cliente-proveedor/)**: las necesidades del equipo de aguas abajo se toman en cuenta en la planificación del equipo de aguas arriba, con prioridades negociadas y pruebas de aceptación.
- **[Conformista](../conformista/)**: el equipo de aguas abajo adopta el modelo de aguas arriba tal como es, porque no tiene influencia para cambiarlo y la traducción no vale el coste.
- **[Capa anticorrupción](../capa-anticorrupción/)**: el equipo de aguas abajo construye una capa traductora para mantener el modelo de aguas arriba fuera del suyo.
- **[Servicio de host abierto](../servicio-de-host-abierto/)**: el contexto de aguas arriba ofrece un protocolo bien definido a todos los consumidores en lugar de integraciones a la medida.
- **[Lenguaje publicado](../lenguaje-publicado/)**: un formato de intercambio compartido y documentado (a menudo usado con el servicio de host abierto), como un esquema de la industria.
- **[Caminos separados](../caminos-separados/)**: los contextos no se integran en absoluto, porque el beneficio no justifica el coste.
- **[Gran bola de lodo](../gran-bola-de-lodo/)**: una parte del sistema con modelos mezclados e inconsistentes; traza una frontera a su alrededor y no dejes que se extienda.

Los participantes son los contextos, los equipos dueños, las relaciones (cada una con dirección y patrón) y los mecanismos de integración (API, eventos, bibliotecas compartidas, traductores). El mapa mismo es el artefacto, guardado donde los equipos lo vean.

## Estructura

```mermaid
flowchart LR
    Orders["Orders (core)"]
    Routing["Routing (core)"]
    Fleet["Fleet"]
    Billing["Billing"]
    Maps["Mapping provider (external)"]
    ERP["Legacy ERP"]

    Orders -- "U / D: Open Host Service + Published Language" --> Routing
    Fleet -- "U / D: Customer-Supplier" --> Routing
    Maps -- "U / D: Anti-Corruption Layer in Routing" --> Routing
    Orders -- "U / D: Shared Kernel (Money, Address)" --- Billing
    ERP -- "U / D: Conformist" --> Billing
```

Las flechas apuntan de aguas arriba a aguas abajo. Cada etiqueta nombra el patrón de relación y, donde es útil, dónde vive la traducción. El mapa muestra de un vistazo que Rutas tiene tres dependencias aguas arriba y se protege del proveedor externo con una capa anticorrupción, y que Facturación es conformista con el ERP, lo cual es un riesgo conocido que vale la pena discutir. Es un bosquejo vivo, no una especificación formal; el consejo de Brandolini es dibujar lo que es cierto hoy, con defectos incluidos.

## Ejemplo

Un diagrama en una wiki se pudre. Muchos equipos ahora guardan el mapa como datos en el repositorio, generan diagramas a partir de él y añaden una prueba de arquitectura que falla cuando el código adquiere una dependencia que el mapa no declara. El ejemplo muestra ese enfoque en TypeScript.

```typescript
// architecture/context-map.ts
export type ContextName = "orders" | "routing" | "fleet" | "billing" | "mapsProvider" | "erp";

export type Relationship =
  | { kind: "partnership"; between: [ContextName, ContextName] }
  | { kind: "sharedKernel"; between: [ContextName, ContextName]; sharedModule: string }
  | { kind: "customerSupplier"; upstream: ContextName; downstream: ContextName }
  | { kind: "conformist"; upstream: ContextName; downstream: ContextName }
  | { kind: "anticorruptionLayer"; upstream: ContextName; downstream: ContextName; translatorModule: string }
  | { kind: "openHostService"; upstream: ContextName; downstream: ContextName; publishedLanguage?: string }
  | { kind: "separateWays"; between: [ContextName, ContextName] };

export interface BoundedContextInfo {
  owner: string;
  subdomain: "core" | "supporting" | "generic";
  external?: boolean;
}

export const contexts: Record<ContextName, BoundedContextInfo> = {
  orders: { owner: "team-checkout", subdomain: "core" },
  routing: { owner: "team-dispatch", subdomain: "core" },
  fleet: { owner: "team-fleet", subdomain: "supporting" },
  billing: { owner: "team-finance", subdomain: "supporting" },
  mapsProvider: { owner: "vendor", subdomain: "generic", external: true },
  erp: { owner: "it-operations", subdomain: "generic", external: true },
};

export const relationships: Relationship[] = [
  { kind: "openHostService", upstream: "orders", downstream: "routing", publishedLanguage: "orders-events-v2" },
  { kind: "customerSupplier", upstream: "fleet", downstream: "routing" },
  { kind: "anticorruptionLayer", upstream: "mapsProvider", downstream: "routing", translatorModule: "routing/acl/maps" },
  { kind: "sharedKernel", between: ["orders", "billing"], sharedModule: "shared-kernel/money-address" },
  { kind: "conformist", upstream: "erp", downstream: "billing" },
];
```

Una pequeña función responde «¿puede el contexto A depender del contexto B?» a partir del mapa, y una prueba de arquitectura la ejecuta contra el grafo real de importaciones. El grafo de importaciones vendría de una herramienta como un analizador de dependencias; aquí se pasa directamente.

```typescript
// architecture/check-dependencies.ts
import { relationships, type ContextName, type Relationship } from "./context-map";

export interface ImportEdge {
  fromContext: ContextName;
  toContext: ContextName;
  fromFile: string;
}

function permits(rel: Relationship, edge: ImportEdge): boolean {
  switch (rel.kind) {
    case "partnership":
    case "sharedKernel":
      return rel.between.includes(edge.fromContext) && rel.between.includes(edge.toContext);
    case "anticorruptionLayer":
      // Only the translator module may touch the upstream model.
      return rel.downstream === edge.fromContext && rel.upstream === edge.toContext
        && edge.fromFile.startsWith(rel.translatorModule);
    case "customerSupplier":
    case "conformist":
    case "openHostService":
      return rel.downstream === edge.fromContext && rel.upstream === edge.toContext;
    case "separateWays":
      return false;
  }
}

export function undeclaredDependencies(edges: ImportEdge[]): ImportEdge[] {
  return edges.filter(
    (edge) => edge.fromContext !== edge.toContext && !relationships.some((rel) => permits(rel, edge)),
  );
}

export function toMermaid(): string {
  const lines = ["flowchart LR"];
  for (const rel of relationships) {
    if ("upstream" in rel) lines.push(`  ${rel.upstream} -- "${rel.kind}" --> ${rel.downstream}`);
    else lines.push(`  ${rel.between[0]} -- "${rel.kind}" --- ${rel.between[1]}`);
  }
  return lines.join("\n");
}
```

La prueba convierte el mapa en una barrera de protección. Cuando alguien en Rutas importa los tipos del SDK del proveedor de mapas fuera de la capa anticorrupción, o Facturación empieza a llamar a Flota, la compilación falla con un mensaje que dice qué relación falta.

```typescript
// architecture/context-map.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { undeclaredDependencies, type ImportEdge } from "./check-dependencies";

test("code dependencies match the context map", () => {
  const edges: ImportEdge[] = [
    { fromContext: "routing", toContext: "orders", fromFile: "routing/inbound/order-events.ts" },
    { fromContext: "routing", toContext: "mapsProvider", fromFile: "routing/acl/maps/geocoder.ts" },
    { fromContext: "routing", toContext: "mapsProvider", fromFile: "routing/domain/route-planner.ts" },
    { fromContext: "billing", toContext: "fleet", fromFile: "billing/fuel-surcharge.ts" },
  ];

  const violations = undeclaredDependencies(edges).map((e) => `${e.fromFile} -> ${e.toContext}`);

  assert.deepEqual(violations, [
    "routing/domain/route-planner.ts -> mapsProvider", // provider model leaking past the ACL
    "billing/fuel-surcharge.ts -> fleet",              // relationship nobody declared
  ]);
});
```

La prueba se muestra a propósito con fallos, para que veas lo que detecta. Cada violación abre una conversación en lugar de ser un error: o el código está mal, o el mapa está desactualizado y los equipos necesitan acordar una relación nueva. Ese es el valor real de un mapa de contextos. Convierte las dependencias implícitas en decisiones explícitas.

## Cuándo usarlo

- Existe más de un contexto delimitado, sobre todo cuando pertenecen a equipos distintos.
- Estás planificando un proyecto de integración, una migración o una descomposición, y necesitas saber dónde están los riesgos y los costes de traducción.
- Las personas nuevas en el equipo, quienes hacen arquitectura o quienes gestionan siguen preguntando «¿quién depende de quién?».
- Te integras con sistemas externos o heredados y necesitas decidir si conformarte, traducir o mantenerte aparte.
- Los equipos tienen acuerdos ocultos o disputados sobre quién cambia qué para quién.

## Cuándo no usarlo

- Un sistema de un solo equipo con un contexto delimitado; no hay nada que mapear.
- Como un dibujo de arquitectura objetivo que ignora el estado actual. Empieza con un mapa honesto de hoy, luego dibuja un mapa futuro aparte si lo necesitas.
- Como un artefacto empresarial pesado mantenido por un grupo de arquitectura aparte. Un mapa que los equipos dueños no editan se desactualiza rápido.
- Como sustituto de hablar. El mapa registra acuerdos; no los crea.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Hace visibles el acoplamiento y los puntos de traducción | Cuesta esfuerzo construirlo con honestidad y mantenerlo al día |
| Les da a los equipos nombres compartidos para los tipos de relación | Las realidades organizacionales pueden ser incómodas de poner por escrito |
| Saca a la luz riesgos como las dependencias conformistas de sistemas aguas arriba volátiles | Los diagramas simplifican de más relaciones que varían según la funcionalidad |
| Guía las decisiones sobre capas anticorrupción, núcleos compartidos y estructura de equipos | Un mapa desactualizado engaña más que no tener mapa |
| Puede revisarse automáticamente cuando se guarda como código | Los mapas revisados por máquina necesitan herramientas que entiendan la disposición de tus módulos |

La tensión central está entre la precisión y el coste. Un mapa de contextos solo es útil cuando dice la verdad, incluidas las verdades incómodas sobre el poder y los sistemas heredados, y la verdad sigue cambiando. Mantén el mapa pequeño, cerca del código, en manos de los equipos que aparecen en él y revisado cada vez que cambia una relación. Un mapa burdo y actual le gana a uno preciso y obsoleto.

## Notas de implementación

- **Mapea lo que es, no lo que debería ser.** Evans es explícito en esto: describe primero el terreno existente, y planifica las transformaciones después.
- **Registra la dirección de cada relación.** Las etiquetas «U» y «D» (upstream y downstream, aguas arriba y aguas abajo) son la anotación individual más útil.
- **Anota los puntos de traducción.** Muestra dónde vive una [Capa anticorrupción](../capa-anticorrupción/) y dónde se usa un [Lenguaje publicado](../lenguaje-publicado/).
- **Anota también las relaciones entre equipos.** Cliente-proveedor y conformista describen la dinámica de los equipos tanto como el código. Si un sistema clave aguas arriba no responde, el mapa debería decirlo.
- **Combínalo con la clasificación de subdominios.** Marcar los contextos como centrales, de apoyo o genéricos (consulta [Dominio central](../dominio-central/)) muestra dónde las relaciones conformistas son aceptables y dónde son peligrosas.
- **Usa talleres.** Las sesiones de mapeo de contextos con representantes de cada equipo, a menudo después de un [Event Storming](../event-storming/), sacan a la luz las relaciones rápidamente.
- **Existen herramientas.** Context Mapper proporciona un lenguaje específico de dominio para los mapas de contextos y genera diagramas; DDD Crew publica una hoja de referencia gratuita de mapeo de contextos.

## Usos conocidos

- *Domain-Driven Design* de Evans introdujo los mapas de contextos junto con los patrones de relación; el *Domain-Driven Design Reference* de 2015 añadió Partnership y Big Ball of Mud al catálogo.
- El artículo de Alberto Brandolini en InfoQ popularizó el mapeo de contextos como una actividad práctica y apta para talleres.
- Context Mapper, un framework de modelado de código abierto, proporciona un DSL (lenguaje específico de dominio) para los mapas de contextos y genera diagramas a partir de él.
- El repositorio context-mapping de DDD Crew en GitHub proporciona una tarjeta de referencia muy usada de los patrones de relación.

## Patrones relacionados

- [Contexto delimitado](../contexto-delimitado/): los nodos del mapa.
- [Lenguaje ubicuo](../lenguaje-ubicuo/): los nombres de los contextos y de las relaciones pasan a formar parte del vocabulario compartido.
- [Capa anticorrupción](../capa-anticorrupción/): una relación aguas abajo que traduce un modelo ajeno.
- [Núcleo compartido](../núcleo-compartido/): una relación donde dos contextos comparten la propiedad de una parte pequeña del modelo.
- [Cliente-proveedor](../cliente-proveedor/): un equipo aguas arriba que planifica teniendo en cuenta las necesidades de aguas abajo.
- [Conformista](../conformista/): un equipo aguas abajo que adopta sin cambios el modelo de aguas arriba.
- [Servicio de host abierto](../servicio-de-host-abierto/) y [Lenguaje publicado](../lenguaje-publicado/): un sistema aguas arriba que ofrece un protocolo y un formato a todos los consumidores.
- [Caminos separados](../caminos-separados/) y [Asociación](../asociación/): los dos extremos de ninguna integración y coordinación total.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 14, «Maintaining Model Integrity». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Alberto Brandolini, «Strategic Domain Driven Design with Context Mapping», InfoQ, 2009. <https://www.infoq.com/articles/ddd-contextmapping/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 3, «Context Maps». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016. <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021.
- DDD Crew, «Context Mapping», GitHub. <https://github.com/ddd-crew/context-mapping>
- Documentación de Context Mapper, «Context Map». <https://contextmapper.org/docs/context-map/>
- Microsoft, «Use domain analysis to model microservices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
