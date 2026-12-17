---
title: Infraestructura como código
slug: infraestructura-como-código
category: devops
kind: pattern
summary: Define servidores, redes y servicios en la nube en archivos fuente bajo control de versiones que las herramientas aplican automáticamente, en lugar de configurarlos a mano.
aliases:
  - Infraestructura programable
  - Infrastructure as Code
  - IaC
  - Programmable Infrastructure
tags:
  - devops
  - automation
  - cloud
  - configuration-management
related:
  - infraestructura-inmutable
  - gitops
  - políticas-como-código
  - servidor-fénix
  - servidor-copo-de-nieve
  - pipeline-de-despliegue
  - configuración-externalizada
  - sellos-de-despliegue
---
# Infraestructura como código

## Resumen

La infraestructura como código (IaC, por sus siglas en inglés) significa describir tus servidores, redes, bases de datos, colas y permisos en archivos fuente, mantener esos archivos bajo control de versiones y dejar que una herramienta cree y cambie la infraestructura real para que coincida con ellos. Las definiciones reciben el mismo trato que el código de la aplicación: revisión, pruebas y entrega automatizada. La consola y la sesión de SSH dejan de ser la forma de cambiar producción.

## También conocido como

IaC. Kief Morris y otras personas también hablan de «infraestructura programable» (Programmable Infrastructure) o «infraestructura como software» cuando las definiciones se escriben en un lenguaje de propósito general.

## Intención

Hacer que la infraestructura sea reproducible, revisable y repetible convirtiéndola en texto que las máquinas ejecutan, para que cualquier entorno se pueda reconstruir a partir de su definición y cada cambio quede registrado.

## Problema

Imagina un equipo que opera un servicio de pedidos en tres entornos: desarrollo, staging y producción. Cada uno se construyó a mano a lo largo de dos años. Alguien creó la base de datos de producción desde la consola de la nube con un tamaño de instancia más grande y la recuperación a un punto en el tiempo encendida. Staging recibió una instancia más pequeña y nadie recuerda si las copias de seguridad están activas. El timeout de visibilidad de una cola se subió en producción durante un incidente y nunca se anotó. Las reglas del firewall se añadieron un ticket a la vez.

Ahora un regulador le pide al equipo que levante la misma pila en una segunda región. Nadie puede decir con exactitud qué es «la misma pila». La única especificación es el sistema en ejecución, y leerla de vuelta desde la consola es lento y propenso a errores. Cuando un bug de staging no se reproduce, el equipo sospecha de las diferencias entre entornos pero no puede listarlas. Cuando un ingeniero junior borra por accidente un grupo de seguridad, la recuperación depende de la memoria de alguien.

Cada uno de esos entornos se ha convertido en un [Servidor copo de nieve](../servidor-copo-de-nieve/) a la escala de toda una cuenta: único, frágil e imposible de recrear con confianza. La causa de fondo es que la fuente de verdad es el sistema en vivo, y el sistema en vivo no se explica a sí mismo.

## Contexto y fuerzas

- **Los recursos en la nube se crean con llamadas a una API.** Si una persona puede hacer clic en un botón para crear una base de datos, un programa puede hacer la misma llamada, más rápido y de forma más consistente.
- **Los entornos deberían coincidir.** Las pruebas en staging valen solo tanto como staging se parezca a producción.
- **Los cambios necesitan un rastro de auditoría.** Los equipos de seguridad y de cumplimiento quieren saber quién cambió qué, cuándo y por qué.
- **El trabajo manual no escala.** Diez servicios en tres entornos y dos regiones son sesenta pilas; hacer eso a mano garantiza la deriva.
- **La recuperación debe ser rápida.** Después de una caída o de perder una cuenta, reconstruir a partir de una definición es mucho más rápido que reconstruir de memoria.
- **La infraestructura tiene estado.** Las bases de datos guardan datos y los nombres DNS se referencian en otros sitios, así que «borrar y recrear» no siempre es aceptable. Las herramientas tienen que calcular cambios cuidadosos e incrementales.
- **Las definiciones también se pudren.** El código que nadie ejecuta con regularidad se aleja de la realidad igual que las wikis.

## Solución

Escribe la infraestructura deseada como archivos de definición y haz responsable a una herramienta de hacer converger el entorno real hacia ellos. Las definiciones suelen ser [declarativas](https://en.wikipedia.org/wiki/Declarative_programming): declaras que debe existir una cola con una cola de mensajes muertos y un límite de cinco reintentos, no la secuencia de llamadas a la API para crearla. La herramienta compara la definición con lo que existe, produce un plan de creaciones, actualizaciones y borrados, y aplica ese plan. Aplicar la misma definición dos veces no debería cambiar nada la segunda vez; esa propiedad es la [idempotencia](https://en.wikipedia.org/wiki/Idempotence), y es lo que hace seguro volver a aplicar.

Después trata esos archivos como cualquier otro código. Mantenlos bajo [control de versiones](https://en.wikipedia.org/wiki/Version_control). Revisa los cambios en pull requests, con el plan generado adjunto. Ejecuta verificaciones automatizadas. Entrégalos mediante un [Pipeline de despliegue](../pipeline-de-despliegue/), promoviendo el mismo cambio de desarrollo a staging y a producción. Parametriza de forma explícita las diferencias entre entornos (tamaños de instancia, número de réplicas, nombres de dominio), para que todo lo demás sea idéntico por construcción.

Los participantes son:

- **Archivos de definición**: la fuente de verdad, escrita en un lenguaje de dominio específico (el HCL de Terraform, Azure Bicep, las plantillas de CloudFormation) o en un lenguaje de propósito general (AWS CDK, Pulumi).
- **Parámetros del entorno**: el conjunto pequeño y explícito de valores que legítimamente difieren entre entornos.
- **Herramienta de aprovisionamiento**: lee las definiciones, lee el estado actual, calcula un plan y lo aplica mediante la API del proveedor.
- **Registro de estado**: lo que la herramienta cree que existe, ya sea un archivo de estado que la herramienta mantiene o el registro propio del proveedor, usado para calcular las diferencias.
- **Pipeline**: ejecuta la validación, las pruebas y los planes en cada cambio, y aplica los cambios aprobados.
- **Control de versiones**: la historia de cada cambio y el lugar donde ocurre la revisión.

## Estructura

```mermaid
flowchart LR
    Dev[Engineer] -->|pull request| Repo[(Version control)]
    Repo --> Pipeline[Pipeline: validate, test, plan]
    Pipeline -->|plan for review| Reviewer[Reviewer]
    Reviewer -->|approve| Apply[Apply plan]
    State[(State record)] --> Pipeline
    Apply -->|API calls| Cloud[Cloud environment]
    Apply --> State
    Cloud -->|current state| Pipeline
```

Una persona ingeniera cambia una definición y abre un pull request. El pipeline valida la sintaxis, ejecuta pruebas unitarias contra las definiciones sintetizadas y calcula un plan comparando el estado deseado con el estado registrado y el real. Quienes revisan leen el código y el plan juntos, lo que importa porque un cambio de una línea puede implicar reemplazar una base de datos. Una vez aprobado, el pipeline aplica el plan mediante la API del proveedor y actualiza el registro de estado. Nadie necesita acceso de escritura a la consola de producción para el trabajo rutinario.

## Ejemplo

Este ejemplo usa el AWS Cloud Development Kit (CDK), que te permite escribir las definiciones en TypeScript. Las mismas ideas se aplican a Terraform, Pulumi o Bicep. La pila define un servicio de procesamiento de pedidos: una tabla, una cola con una cola de mensajes muertos y una función, con las diferencias entre entornos capturadas en un solo objeto de configuración tipado.

```typescript
import { App, CfnOutput, Duration, RemovalPolicy, Stack, Tags, type StackProps } from "aws-cdk-lib";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as sqs from "aws-cdk-lib/aws-sqs";
import type { Construct } from "constructs";

export interface OrdersSettings {
  stage: "dev" | "staging" | "prod";
  handlerMemoryMb: number;
  maxReceiveCount: number;
  retainData: boolean;
}

export interface OrdersStackProps extends StackProps {
  settings: OrdersSettings;
}

export class OrdersStack extends Stack {
  constructor(scope: Construct, id: string, props: OrdersStackProps) {
    super(scope, id, props);
    const { settings } = props;

    const orders = new dynamodb.Table(this, "Orders", {
      partitionKey: { name: "orderId", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: settings.retainData ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
    });

    const deadLetters = new sqs.Queue(this, "OrderEventsDlq", {
      retentionPeriod: Duration.days(14),
      encryption: sqs.QueueEncryption.SQS_MANAGED,
    });

    const events = new sqs.Queue(this, "OrderEvents", {
      visibilityTimeout: Duration.seconds(60),
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      deadLetterQueue: { queue: deadLetters, maxReceiveCount: settings.maxReceiveCount },
    });

    const handler = new lambda.Function(this, "PlaceOrder", {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: "index.handler",
      code: lambda.Code.fromAsset("dist/place-order"),
      memorySize: settings.handlerMemoryMb,
      timeout: Duration.seconds(10),
      environment: {
        ORDERS_TABLE: orders.tableName,
        ORDER_EVENTS_QUEUE_URL: events.queueUrl,
      },
    });

    // Least privilege, expressed in code instead of a hand-edited policy.
    orders.grantReadWriteData(handler);
    events.grantSendMessages(handler);

    Tags.of(this).add("service", "orders");
    Tags.of(this).add("stage", settings.stage);
    new CfnOutput(this, "OrderEventsQueueUrl", { value: events.queueUrl });
  }
}

// The only differences between environments live here, in one reviewed place.
const environments: Record<OrdersSettings["stage"], OrdersSettings> = {
  dev: { stage: "dev", handlerMemoryMb: 256, maxReceiveCount: 3, retainData: false },
  staging: { stage: "staging", handlerMemoryMb: 512, maxReceiveCount: 5, retainData: false },
  prod: { stage: "prod", handlerMemoryMb: 1024, maxReceiveCount: 5, retainData: true },
};

const app = new App();
for (const settings of Object.values(environments)) {
  new OrdersStack(app, `orders-${settings.stage}`, {
    env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: "eu-west-1" },
    settings,
  });
}
```

Como la definición es código ordinario, puedes hacerle pruebas unitarias antes de que algo toque la nube. Estas pruebas usan la biblioteca de aserciones del CDK para comprobar la plantilla sintetizada.

```typescript
import { App } from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { OrdersStack } from "./orders-stack";

function synth(stage: "dev" | "prod"): Template {
  const app = new App();
  const stack = new OrdersStack(app, `test-${stage}`, {
    settings: { stage, handlerMemoryMb: 256, maxReceiveCount: 5, retainData: stage === "prod" },
  });
  return Template.fromStack(stack);
}

describe("OrdersStack", () => {
  it("routes poison messages to a dead-letter queue", () => {
    synth("dev").resourceCountIs("AWS::SQS::Queue", 2);
  });

  it("never deletes production order data when the stack is removed", () => {
    const tables = synth("prod").findResources("AWS::DynamoDB::Table");
    for (const table of Object.values(tables)) {
      expect(table.DeletionPolicy).toBe("Retain");
    }
  });
});
```

En el pipeline, `cdk diff` produce el plan para revisión y `cdk deploy` lo aplica. Levantar la pila en una segunda región se convierte en un cambio de una línea al valor `env`, revisado como cualquier otro.

## Cuándo usarlo

- Operas sobre una plataforma de nube o de virtualización donde la infraestructura se crea mediante APIs.
- Necesitas más de un entorno, o más de una copia de un entorno, y deben coincidir.
- Los auditores, los equipos de seguridad o tus propias revisiones de incidentes necesitan una historia de los cambios a la infraestructura.
- Quieres recuperarte de perder un entorno, una cuenta o una región reconstruyendo en lugar de reconstituir.
- Varios equipos comparten una plataforma y necesitan una forma revisable de pedir y hacer cambios.

## Cuándo no usarlo

- Para un experimento de una sola vez que vas a borrar dentro de una hora. Hacer clic es más rápido, siempre que de verdad se borre.
- Para recursos que tus herramientas no pueden gestionar bien (algunos appliances heredados, licencias o hardware), donde un [Manual de operaciones](../manual-de-operaciones/) documentado es más honesto que un script que funciona a medias.
- Cuando nadie va a ejecutar el código con regularidad. Una definición aplicada por última vez hace un año es un documento histórico, no infraestructura como código.
- Como sustituto de entender la plataforma. El código que envuelve un diseño de red mal entendido reproduce fielmente el malentendido.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los entornos son reproducibles y consistentes por construcción | Esfuerzo inicial para aprender las herramientas y codificar los entornos existentes |
| Cada cambio se revisa y queda registrado en el control de versiones | Los archivos de estado y la deriva añaden sus propios modos de fallo |
| Recuperarse significa volver a ejecutar código en lugar de recordar pasos | Un cambio malo ahora puede romper muchos entornos rápido |
| Las pruebas y el análisis estático detectan errores antes de que se entreguen | Los planes pueden esconder reemplazos destructivos detrás de diferencias inocentes |
| Las definiciones documentan el sistema con precisión | Las abstracciones sobre los proveedores tienen fugas, y actualizar las herramientas cuesta trabajo |

La tensión central está entre la velocidad de un solo cambio y la seguridad de todos los cambios. Editar una configuración en la consola lleva treinta segundos; escribir, revisar y aplicar código lleva más. La recompensa llega la segunda, la décima y la centésima vez, y con los incidentes que nunca ocurren porque el cambio se revisó y el entorno se podía reconstruir. Los equipos obtienen el beneficio solo cuando se comprometen por completo: si las ediciones en la consola por fuera del código siguen siendo normales, el código y el mundo divergen, y el código se convierte en un riesgo porque la gente confía en él mientras miente.

## Notas de implementación

- **Detecta la deriva.** Ejecuta un plan de forma programada y alerta cuando no esté vacío. Una diferencia inesperada significa que alguien cambió el mundo por fuera del código. [GitOps](../gitops/) lleva esto más lejos con un bucle de reconciliación continua.
- **Lee los planes con cuidado.** Algunos cambios de propiedades fuerzan el reemplazo de un recurso. Haz que los reemplazos de recursos con estado (bases de datos, buckets, zonas DNS) hagan fallar el pipeline a menos que se permitan de forma explícita, idealmente mediante [Políticas como código](../políticas-como-código/).
- **Mantén las pilas pequeñas.** Divide las definiciones por ciclo de vida y por propiedad: la red cambia rara vez, los recursos de la aplicación cambian a diario. Las pilas pequeñas dan un radio de impacto pequeño y planes rápidos.
- **Protege el estado.** Si tu herramienta guarda un archivo de estado, almacénalo de forma remota con bloqueo, cifrado y versionado. Nunca lo subas al repositorio; puede contener secretos.
- **Mantén los secretos fuera de las definiciones.** Referencia un almacén de secretos en su lugar; consulta [Gestión de secretos](../gestión-de-secretos/).
- **Elige lo declarativo donde puedas.** Los scripts imperativos que llaman APIs en secuencia son IaC en el sentido estrecho, pero rara vez gestionan bien «ya existe» o «creado a medias».
- **Combínala con la inmutabilidad.** La IaC describe la infraestructura; la [Infraestructura inmutable](../infraestructura-inmutable/) decide que los servidores construidos a partir de ella se reemplacen en lugar de modificarse.
- **Prueba en varios niveles.** Las pruebas unitarias sobre las plantillas sintetizadas son rápidas. Las pruebas de integración que crean un entorno de vida corta y ejecutan pruebas de humo son más lentas y detectan sorpresas específicas del proveedor.

## Usos conocidos

- HashiCorp Terraform y su fork de código abierto OpenTofu usan definiciones en HCL con un flujo de planificar y aplicar sobre muchos proveedores.
- AWS CloudFormation y el AWS CDK definen recursos de AWS; el CDK sintetiza plantillas de CloudFormation a partir de TypeScript y otros lenguajes.
- Las plantillas de Azure Resource Manager y Bicep hacen lo mismo para Azure.
- Pulumi te permite escribir las definiciones en TypeScript, Python, Go y lenguajes de .NET.
- Las herramientas de gestión de configuración como Ansible, Chef y Puppet aplican a los servidores configuración definida en código, la mitad más antigua de la familia IaC.

## Patrones relacionados

- [Infraestructura inmutable](../infraestructura-inmutable/): se construye sobre la IaC reemplazando los servidores en lugar de cambiarlos en su lugar.
- [Servidor fénix](../servidor-fénix/): usa la IaC para reconstruir los servidores con regularidad, lo que demuestra que las definiciones están completas.
- [GitOps](../gitops/): un modelo de operación específico para la IaC en el que agentes extraen y reconcilian de forma continua el estado deseado desde Git.
- [Políticas como código](../políticas-como-código/): reglas automatizadas que revisan los cambios de IaC antes de aplicarlos.
- [Servidor copo de nieve](../servidor-copo-de-nieve/): el antipatrón que la IaC existe para prevenir.
- [Pipeline de despliegue](../pipeline-de-despliegue/): el mecanismo de entrega para los cambios de infraestructura, igual que para los cambios de aplicación.
- [Sellos de despliegue](../sellos-de-despliegue/): la IaC hace práctico producir copias idénticas de una pila.
- [Configuración externalizada](../configuración-externalizada/): la contraparte del lado de la aplicación, que mantiene las diferencias entre entornos fuera del build.

## Referencias y lecturas adicionales

- Kief Morris, *Infrastructure as Code: Dynamic Systems for the Cloud Age*, 2.ª edición, O'Reilly Media, 2020. El tratamiento estándar con la extensión de un libro.
- Martin Fowler, «InfrastructureAsCode», martinfowler.com, 2016. <https://martinfowler.com/bliki/InfrastructureAsCode.html>
- Martin Fowler, «SnowflakeServer», martinfowler.com, 2012. <https://martinfowler.com/bliki/SnowflakeServer.html>
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. El capítulo 11 trata la gestión de la infraestructura y los entornos. <https://martinfowler.com/books/continuousDelivery.html>
- Microsoft, «What is infrastructure as code (IaC)?», Microsoft Learn. <https://learn.microsoft.com/en-us/devops/deliver/what-is-infrastructure-as-code>
- AWS, «What is the AWS CDK?», AWS Cloud Development Kit Developer Guide. <https://docs.aws.amazon.com/cdk/v2/guide/home.html>
- HashiCorp, documentación de Terraform. <https://developer.hashicorp.com/terraform/docs>
- Gene Kim, Jez Humble, Patrick Debois, John Willis y Nicole Forsgren, *The DevOps Handbook*, 2.ª edición, IT Revolution, 2021. <https://itrevolution.com/product/the-devops-handbook-second-edition/>
- Wikipedia, «Infrastructure as code». <https://en.wikipedia.org/wiki/Infrastructure_as_code>
