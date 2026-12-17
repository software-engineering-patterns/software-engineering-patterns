---
title: Malla de datos
slug: malla-de-datos
category: data
kind: pattern
summary: Entrega los datos analíticos a los dominios de negocio que los producen, publícalos como productos de datos con dueño en una plataforma compartida de autoservicio y haz cumplir las reglas comunes mediante un gobierno federado y automatizado.
aliases:
  - Arquitectura de datos orientada a dominios
  - Data Mesh
  - Domain-oriented data architecture
tags:
  - data-architecture
  - domain-driven-design
  - governance
  - sociotechnical
related:
  - lago-de-datos
  - lakehouse-de-datos
  - contexto-delimitado
  - equipo-de-plataforma
  - equipo-alineado-al-flujo
  - ley-de-conway
  - contratos-dirigidos-por-el-consumidor
  - lenguaje-publicado
---
# Malla de datos

## Resumen

La malla de datos (Data Mesh) es un enfoque sociotécnico de los datos analíticos en el que cada dominio de negocio es dueño de sus propios datos, los construye y los sirve como productos, en lugar de entregarle los datos crudos a un equipo central de datos. Una plataforma compartida de autoservicio abarata la publicación de un producto de datos, y un grupo de gobierno federado define un número pequeño de reglas globales que la plataforma hace cumplir automáticamente. Es tanto un cambio organizacional como uno técnico.

## También conocido como

Arquitectura de datos orientada a dominios (domain-oriented data architecture). Zhamak Dehghani introdujo el término en 2019 mientras estaba en Thoughtworks.

## Intención

Escalar los datos analíticos junto con la organización poniendo la responsabilidad sobre los datos donde vive el conocimiento de esos datos, mientras se mantienen los datos de todos los dominios encontrables, fiables e interoperables.

## Problema

Imagina una tienda con un equipo central de datos de doce personas ingenieras. Son dueñas del [lago de datos](https://en.wikipedia.org/wiki/Data_lake) y del almacén de datos, y todos los demás equipos dependen de ellas. El equipo de pago cambia la forma en que se registran los descuentos; tres semanas después el cuadro de mando de marketing muestra un pico de ingresos que no es real, porque el pipeline central todavía interpreta el formato antiguo. El equipo de datos se entera por un directivo enfadado. No conocen bien el dominio de pago, así que le preguntan al equipo de pago, que dice que el cambio venía en las notas de la versión.

Mientras tanto, la cola de solicitudes de conjuntos de datos nuevos es de dos meses. El equipo de cumplimiento de pedidos quiere publicar los datos de tiempos de entrega para el equipo de atención al cliente, pero tiene que pasar por el equipo central, que debe aprender qué significa «entregado» en el mundo de cumplimiento (¿entregado a la empresa de mensajería? ¿escaneado en la puerta?). Cada fuente nueva añade más pipelines que solo entiende el equipo central, y el equipo no puede contratar lo bastante rápido.

El cuello de botella es estructural. Las personas que entienden los datos (los equipos de dominio) no son dueñas de ellos en lo analítico, y las personas que son dueñas (el equipo central) no los entienden. Añadir personas ingenieras al equipo central, o comprar un lago más grande, no cambia eso.

## Contexto y fuerzas

- **El conocimiento del dominio está distribuido.** El significado de «pedido», «envío» o «cliente activo» vive en los equipos que construyen esos sistemas.
- **La centralización crea un cuello de botella.** Un solo equipo entre cada productor y cada consumidor se convierte en una cola.
- **Los consumidores necesitan consistencia.** Quienes analizan y unen datos entre dominios necesitan identificadores, formatos y garantías de calidad compartidos.
- **La autonomía genera divergencia.** Sin estándares compartidos, los datos descentralizados se convierten en un pantano de tablas incompatibles.
- **Los equipos de dominio tienen habilidades de datos y tiempo limitados.** Pedirle a cada equipo que opere su propia infraestructura de datos desde cero no es realista.
- **El cumplimiento es global.** Las reglas de privacidad, retención y acceso se aplican en todas partes, sea quien sea el dueño de los datos.

## Solución

La malla de datos descansa en cuatro principios descritos por Dehghani.

1. **Propiedad por dominio.** Los datos analíticos son propiedad del dominio que los produce o que mejor los entiende, alineado con los límites de un [Contexto delimitado](../contexto-delimitado/). El equipo de pago es dueño de los datos analíticos de pago de la misma forma que es dueño del servicio de pago.
2. **Datos como producto.** Cada conjunto de datos publicado es un *producto de datos* con un dueño, consumidores, documentación, un esquema, objetivos de calidad y de frescura, y una política de versionado. Debería ser encontrable, direccionable, fiable, autodescriptivo, interoperable y seguro.
3. **Plataforma de datos de autoservicio.** Un [Equipo de plataforma](../equipo-de-plataforma/) proporciona almacenamiento, pipelines, catálogo, control de acceso y monitorización como caminos pavimentados, para que publicar un producto de datos lleve días, no una persona ingeniera de datos dedicada.
4. **Gobierno computacional federado.** Representantes de los dominios y de la plataforma acuerdan unos cuantos estándares globales (identificadores, clasificación de datos personales, formatos de interoperabilidad), y la plataforma los hace cumplir en código en lugar de mediante comités de revisión.

Los participantes son:

- **Producto de datos**: la unidad de arquitectura. Agrupa código (pipelines), datos, metadatos e infraestructura, y expone *puertos de salida* como tablas, archivos o flujos.
- **Equipo de dominio**: un [Equipo alineado al flujo](../equipo-alineado-al-flujo/) que es dueño de uno o más productos de datos junto con sus servicios operativos.
- **Plataforma**: la capa de autoservicio que aprovisiona los productos de datos, los registra en un catálogo y ejecuta las comprobaciones de políticas.
- **Grupo de gobierno**: un órgano federado que define las políticas globales; no es dueño de datos.
- **Consumidores**: analistas, personas científicas de datos y otros productos de datos que leen los puertos de salida.

Una malla de datos no es una tecnología que se instala. Puedes implementarla sobre un almacén de datos, un [Lakehouse de datos](../lakehouse-de-datos/) o una mezcla; el cambio que la define es quién es dueño de qué y cómo se aplican los estándares.

## Estructura

```mermaid
flowchart TB
    subgraph Checkout domain
        CS[Checkout service] --> CDP[Data product: orders]
    end
    subgraph Fulfillment domain
        FS[Fulfillment service] --> FDP[Data product: shipments]
    end
    subgraph Customer domain
        CDP --> CX[Data product: customer lifetime value]
        FDP --> CX
    end
    PL[Self-serve platform: storage, catalog, policy engine] -.provisions and checks.-> CDP
    PL -.-> FDP
    PL -.-> CX
    GOV[Federated governance] -->|policies as code| PL
    CX --> AN[Analysts and dashboards]
```

Cada dominio publica productos de datos a partir de sus propios sistemas. Los dominios aguas abajo componen productos alineados a la fuente en productos alineados al consumidor, como el valor de vida del cliente. La plataforma aprovisiona cada producto y comprueba cada despliegue frente a las políticas que escribe el grupo de gobierno. Nadie pasa por un equipo central de pipelines.

## Ejemplo

El gobierno computacional significa que las políticas se ejecutan como código contra el descriptor de cada producto de datos. El TypeScript de abajo modela un contrato de producto de datos, un conjunto de políticas globales y la comprobación de la plataforma que bloquea la publicación cuando falla una política.

```typescript
type Classification = "public" | "internal" | "personal" | "sensitive-personal";

interface Column {
  name: string;
  type: "string" | "int64" | "decimal" | "timestamp" | "boolean";
  classification: Classification;
  description: string;
}

interface OutputPort {
  name: string;
  kind: "table" | "stream" | "file";
  schemaVersion: string; // semantic version
  columns: Column[];
}

interface DataProduct {
  id: string;               // globally addressable, for example "checkout.orders"
  domain: string;
  owner: { team: string; email: string };
  description: string;
  outputPorts: OutputPort[];
  freshnessSloMinutes: number;
  retentionDays: number;
  inputs: string[];         // ids of upstream data products
}

interface PolicyResult { policy: string; passed: boolean; message?: string }
type Policy = (product: DataProduct) => PolicyResult;

// Global policies agreed by the federated governance group.
const policies: Policy[] = [
  (p) => ({
    policy: "has-owner",
    passed: p.owner.team.length > 0 && p.owner.email.includes("@"),
  }),
  (p) => ({
    policy: "id-is-domain-scoped",
    passed: p.id.startsWith(`${p.domain}.`),
    message: `id must start with "${p.domain}."`,
  }),
  (p) => {
    const personal = p.outputPorts.flatMap((port) => port.columns)
      .filter((c) => c.classification.endsWith("personal"));
    return {
      policy: "personal-data-retention",
      passed: personal.length === 0 || p.retentionDays <= 730,
      message: `products with personal data may retain at most 730 days (columns: ${personal.map((c) => c.name).join(", ")})`,
    };
  },
  (p) => ({
    policy: "customer-id-convention",
    passed: p.outputPorts.every((port) =>
      port.columns.every((c) => !/customer/i.test(c.name) || c.name === "customer_id"),
    ),
    message: "use the shared customer_id column name so products join across domains",
  }),
  (p) => ({
    policy: "documented-columns",
    passed: p.outputPorts.every((port) => port.columns.every((c) => c.description.trim().length >= 10)),
  }),
];

export function evaluate(product: DataProduct): PolicyResult[] {
  return policies.map((check) => check(product));
}

export async function publish(product: DataProduct, catalog: { register(p: DataProduct): Promise<void> }): Promise<void> {
  const failures = evaluate(product).filter((r) => !r.passed);
  if (failures.length > 0) {
    const detail = failures.map((f) => `- ${f.policy}${f.message ? `: ${f.message}` : ""}`).join("\n");
    throw new Error(`Data product ${product.id} violates governance policies:\n${detail}`);
  }
  await catalog.register(product);
}

// Usage: the checkout team publishes its orders product from its own repository's CI pipeline.
const orders: DataProduct = {
  id: "checkout.orders",
  domain: "checkout",
  owner: { team: "checkout", email: "checkout-team@example.com" },
  description: "One row per paid order, including discounts as applied at checkout.",
  freshnessSloMinutes: 15,
  retentionDays: 730,
  inputs: [],
  outputPorts: [{
    name: "orders_v2",
    kind: "table",
    schemaVersion: "2.1.0",
    columns: [
      { name: "order_id", type: "string", classification: "internal", description: "Checkout order identifier" },
      { name: "customer_id", type: "string", classification: "personal", description: "Shared customer key across domains" },
      { name: "discount_cents", type: "int64", classification: "internal", description: "Total discount applied at checkout" },
      { name: "paid_at", type: "timestamp", classification: "internal", description: "When payment was captured, UTC" },
    ],
  }],
};

await publish(orders, { register: async (p) => console.log(`registered ${p.id}`) });
```

Las políticas son pequeñas, y esa es la idea. El gobierno decide *qué* debe ser verdad (los datos personales tienen una retención acotada, las claves de cliente comparten un nombre); la plataforma ejecuta las comprobaciones en cada cambio; el equipo de dominio decide todo lo demás. La regla `customer-id-convention` es un ejemplo de un [Lenguaje publicado](../lenguaje-publicado/) para las uniones entre dominios. Los cambios incompatibles de esquema se convierten en una versión nueva del puerto de salida, que los consumidores pueden fijar, de forma muy parecida a los [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) para las API.

## Cuándo usarlo

- Tu organización tiene muchos dominios y equipos, y un equipo central de datos se ha convertido en el cuello de botella para los conjuntos de datos nuevos.
- Los equipos de dominio ya son dueños de sus servicios operativos y tienen, o pueden desarrollar, algo de habilidad de ingeniería de datos.
- Los problemas de calidad de datos se remontan a productores que cambian cosas que un equipo central aguas abajo interpreta.
- Puedes financiar un equipo de plataforma de verdad que construya caminos pavimentados para el almacenamiento, los pipelines, la catalogación y el control de acceso.
- La dirección está dispuesta a cambiar la propiedad y los incentivos, no solo las herramientas.

## Cuándo no usarlo

- Tu empresa es pequeña, con uno o dos equipos de producto; un solo almacén de datos bien operado con una propiedad clara es más barato y más rápido.
- Los equipos de dominio no tienen capacidad ni mandato para ser dueños de productos de datos, así que la «propiedad» sería solo de nombre.
- No hay una plataforma de autoservicio ni presupuesto para una; pedirle a cada equipo que construya sus propios pipelines produce un pantano fragmentado.
- Tu problema principal es técnico (consultas lentas, coste de almacenamiento). La malla de datos atiende el escalado organizacional, no el rendimiento de los motores.
- Una regulación central fuerte exige que un solo equipo controle cada conjunto de datos, y el modelo de gobierno no puede federarse.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Quita al equipo central como cuello de botella | Requiere un cambio organizacional significativo y el apoyo de la dirección |
| Los datos son propiedad de las personas que los entienden | Los equipos de dominio asumen habilidades nuevas y guardias |
| La calidad mejora porque los productores rinden cuentas a los consumidores | Esfuerzo duplicado entre dominios si la plataforma es débil |
| Las reglas globales se aplican de forma consistente mediante la automatización | La consistencia entre dominios depende de que el gobierno de verdad acuerde los estándares |
| Escala con el número de dominios | Es difícil medir el éxito; es fácil renombrar los silos existentes y llamarlos malla |

La tensión central está entre la autonomía y la interoperabilidad. Empuja la propiedad hacia los dominios y obtienes velocidad y rendición de cuentas, pero cada dominio modelará los datos a su manera a menos que se sostengan unos cuantos estándares compartidos. Empuja demasiado los estándares y habrás recreado el equipo central como un comité de gobierno. Mantén pocas las políticas globales, hazlas ejecutables e invierte en la plataforma hasta que hacer lo correcto sea también lo más fácil.

## Notas de implementación

- **Empieza con dos o tres dominios.** Elige productores con equipos motivados y consumidores reales. Demuestra la plataforma antes de escalarla.
- **Distingue los productos alineados a la fuente de los alineados al consumidor.** Los productos alineados a la fuente reflejan los hechos de un dominio; los alineados al consumidor (agregados, características) son propiedad del dominio que los necesita.
- **Trata los puertos de salida como API.** Versiona los esquemas, anuncia las deprecaciones y mantén vivas las versiones antiguas durante una ventana definida.
- **Publica objetivos de nivel de servicio.** Los objetivos de frescura, completitud y disponibilidad permiten que los consumidores decidan si depender de un producto.
- **No confundas un catálogo con una malla.** Un catálogo hace encontrables los productos; la propiedad y el gobierno los hacen fiables.
- **Cuidado con la [Ley de Conway](../ley-de-conway/).** Los productos de datos reflejarán los límites de los equipos, así que unos límites de equipo mal trazados producen productos de datos mal trazados.
- **Evita un repositorio central compartido de pipelines.** Si el código de transformación de cada dominio todavía vive en un solo repositorio cuyo dueño es un solo equipo, la propiedad no se movió.

## Usos conocidos

- Zhamak Dehghani desarrolló el enfoque con clientes de Thoughtworks y lo documentó en sus artículos de 2019 y 2020 en martinfowler.com y en su libro de 2022.
- El Cloud Adoption Framework de Microsoft incluye una guía de malla de datos como parte de su escenario de analítica a escala de la nube.
- Plataformas comerciales de lakehouse y almacén de datos como Databricks y Snowflake publican material de referencia para implementar productos de datos y la compartición a nivel de dominio en sus servicios.

## Patrones relacionados

- [Lago de datos](../lago-de-datos/): el repositorio centralizado contra el que reacciona la malla de datos; una malla todavía puede usar el almacenamiento de un lago, particionado por la propiedad de los dominios.
- [Lakehouse de datos](../lakehouse-de-datos/): una capa común de almacenamiento y consulta para la plataforma de autoservicio.
- [Contexto delimitado](../contexto-delimitado/): el límite del diseño guiado por el dominio que normalmente define el dominio de un producto de datos.
- [Equipo de plataforma](../equipo-de-plataforma/): el tipo de equipo que construye la plataforma de datos de autoservicio.
- [Equipo alineado al flujo](../equipo-alineado-al-flujo/): el tipo de equipo que es dueño de los productos de datos del dominio.
- [Ley de Conway](../ley-de-conway/): explica por qué la arquitectura de datos sigue la estructura de los equipos, la observación que la malla de datos pone a trabajar.
- [Lenguaje publicado](../lenguaje-publicado/): identificadores y formatos compartidos que hacen interoperables los productos.
- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): una técnica para evolucionar de forma segura los esquemas de los puertos de salida.

## Referencias y lecturas adicionales

- Zhamak Dehghani, *Data Mesh: Delivering Data-Driven Value at Scale*, O'Reilly Media, 2022. <https://www.oreilly.com/library/view/data-mesh/9781492092384/>
- Zhamak Dehghani, «How to Move Beyond a Monolithic Data Lake to a Distributed Data Mesh», martinfowler.com, 2019. <https://martinfowler.com/articles/data-monolith-to-mesh.html>
- Zhamak Dehghani, «Data Mesh Principles and Logical Architecture», martinfowler.com, 2020. <https://martinfowler.com/articles/data-mesh-principles.html>
- Microsoft, «What is a data mesh?», Cloud Adoption Framework. <https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/scenarios/cloud-scale-analytics/architectures/what-is-data-mesh>
- Matthew Skelton y Manuel Pais, *Team Topologies*, IT Revolution, 2019, para los tipos de equipo de los que depende una malla.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, para los contextos delimitados y los lenguajes publicados.
- Joe Reis y Matt Housley, *Fundamentals of Data Engineering*, O'Reilly Media, 2022, que ubica la malla de datos entre otras arquitecturas de datos. <https://www.oreilly.com/library/view/fundamentals-of-data-engineering/9781098108298/>
- Wikipedia, «Data mesh». <https://en.wikipedia.org/wiki/Data_mesh>
