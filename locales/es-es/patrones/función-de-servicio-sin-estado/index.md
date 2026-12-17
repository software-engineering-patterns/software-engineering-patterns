---
title: Función de servicio sin estado
slug: función-de-servicio-sin-estado
category: ai-and-ml
kind: pattern
summary: Exporta un modelo entrenado como una función que mapea una solicitud a una predicción sin estado por solicitud, y sírvelo detrás de un endpoint web que pueda escalar horizontalmente sin restricciones.
aliases:
  - Endpoint de predicción en línea
  - Modelo como servicio
  - Stateless Serving Function
  - Online prediction endpoint
  - Model-as-a-service
tags:
  - machine-learning
  - model-serving
  - inference
  - scalability
related:
  - servicio-por-lotes
  - predicciones-en-dos-fases
  - versionado-de-modelos
  - transformación
  - almacén-de-características
  - escalado-automático
  - arquitectura-sin-servidor
  - monitorización-de-extremos-de-salud
---
# Función de servicio sin estado

## Resumen

Una función de servicio sin estado convierte un modelo entrenado en una función pura de características de entrada a una predicción, exportada en un formato neutral respecto al lenguaje y hospedada detrás de un endpoint HTTP o gRPC. Los pesos del modelo se cargan una sola vez y nunca cambian mientras se sirve, y ninguna solicitud depende de otra anterior. Eso te permite ejecutar tantas copias idénticas como necesite el tráfico, ponerlas detrás de un balanceador de carga y llamar al modelo desde cualquier lenguaje.

## También conocido como

Endpoint de predicción en línea (online prediction endpoint), endpoint de inferencia en tiempo real, modelo como servicio (model-as-a-service). Los sistemas de servicio como TensorFlow Serving, TorchServe y KServe lo implementan como producto.

## Intención

Hacer que un modelo entrenado se pueda llamar por muchos clientes, en cualquier lenguaje, con baja latencia y escalabilidad horizontal, empaquetándolo como una función [sin estado](https://en.wikipedia.org/wiki/Stateless_protocol) detrás de una interfaz de red.

## Problema

Un equipo de ciencia de datos entrenó un modelo de abandono de clientes en Python. Vive en un notebook: carga un objeto serializado con pickle, llama a `predict` sobre un dataframe y obtiene probabilidades. Ahora lo quieren tres consumidores. La app web de atención al cliente (TypeScript) quiere una puntuación de abandono cuando un agente abre una cuenta. El servicio de correos de retención (Go) la quiere antes de enviar ofertas. Y el backend móvil la quiere para decidir si mostrar un banner de descuento.

El primer intento incrusta el modelo de Python en cada servicio. Eso fracasa de inmediato: dos servicios no son de Python, las dependencias del modelo chocan con las de la app web, y cada actualización del modelo ahora requiere volver a desplegar tres servicios. El segundo intento es una pequeña app de Flask que escribió un científico de datos, que guarda un dataframe global de las solicitudes recientes «para depurar», carga el modelo de forma perezosa en la primera solicitud y se cae a las 50 solicitudes por segundo porque cada proceso solo puede atender una llamada a la vez.

Lo que necesitas es el modelo como servicio: un artefacto, servido por un proceso diseñado para la inferencia, escalado de forma independiente de sus llamadores y actualizado sin tocarlos.

## Contexto y fuerzas

- **El entrenamiento y el servicio tienen necesidades distintas.** El entrenamiento quiere notebooks, máquinas grandes y bibliotecas flexibles. El servicio quiere baja latencia, imágenes pequeñas y un comportamiento predecible.
- **Los consumidores son políglotas.** Clientes escritos en muchos lenguajes necesitan las mismas predicciones; una llamada de red es el denominador común.
- **El tráfico varía.** Las solicitudes se disparan con el horario laboral y las campañas; quieres añadir y quitar réplicas libremente.
- **La inferencia debe ser reproducible.** La misma entrada debería producir la misma salida, sin importar qué réplica la atienda ni qué vino antes.
- **El preprocesamiento debe coincidir con el entrenamiento.** Si el servicio calcula las características de forma distinta al entrenamiento, la precisión se desploma en silencio. Esto es el desfase entre entrenamiento y servicio.
- **Los modelos cambian.** Vas a reentrenar y volver a desplegar a menudo, y los clientes no deberían tener que cambiar cuando lo hagas.
- **Cargar es caro.** Los pesos del modelo pueden tardar segundos o minutos en cargarse, así que los cargas una vez por proceso, no por solicitud.

## Solución

Exporta el modelo, junto con su preprocesamiento, como una sola función con una firma de entrada y salida declarada. Hospeda esa función en un proceso de servicio que la carga al arrancar, la expone por HTTP o gRPC y no guarda ningún estado mutable entre solicitudes. Ejecuta varias réplicas idénticas detrás de un balanceador de carga y escálalas según la demanda.

«Sin estado» se refiere al estado de la gestión de solicitudes. El proceso sí guarda estado: los pesos del modelo y cualquier tabla de consulta. Pero ese estado es de solo lectura después del arranque, idéntico entre réplicas, y solo se reemplaza desplegando una versión nueva. Nada de lo que hace una solicitud afecta a la siguiente. Esa propiedad es lo que hace intercambiables a las réplicas y hace que el servicio sea fácil de escalar, guardar en caché, reintentar y revertir.

Los participantes son:

- **Artefacto del modelo exportado**: el modelo entrenado en un formato portable (TensorFlow SavedModel, ONNX, TorchScript) con una firma declarada: entradas con nombre, tipos, formas y salidas.
- **Preprocesamiento**: las transformaciones de características, preferiblemente exportadas dentro del artefacto o compartidas con el código de entrenamiento, como en el patrón [Transformación](../transformación/).
- **Función de servicio**: el código que valida una solicitud, la convierte a tensores, invoca el modelo y da formato a la respuesta.
- **Runtime de servicio y endpoint**: el servidor HTTP o gRPC, con verificaciones de salud y métricas, empaquetado como contenedor o desplegado en una plataforma sin servidor.
- **Balanceador de carga y escalador automático**: distribuyen las solicitudes y ajustan el número de réplicas.
- **Clientes**: cualquier servicio que envía características y recibe predicciones.

Dos ideas complementarias completan el patrón. Los clientes deberían poder enviar un lote de instancias en una sola solicitud, porque los modelos son mucho más eficientes con lotes. Y las respuestas deberían incluir la versión del modelo, para que cada predicción se pueda rastrear hasta el artefacto que la produjo.

## Estructura

```mermaid
flowchart LR
    subgraph Training
        Train[Training job] --> Export[Export model plus preprocessing with signature]
    end
    Export --> Registry[(Model registry)]
    Registry --> R1[Replica 1: serving function]
    Registry --> R2[Replica 2: serving function]
    Registry --> R3[Replica N: serving function]
    ClientA[Support web app] --> LB[Load balancer]
    ClientB[Email service] --> LB
    ClientC[Mobile backend] --> LB
    LB --> R1
    LB --> R2
    LB --> R3
```

El entrenamiento produce un artefacto con una firma fija y lo publica en un registro. Cada réplica de servicio carga el artefacto al arrancar y queda lista cuando termina la carga. Los clientes solo conocen la URL del endpoint y el esquema de la solicitud. Como cada réplica es idéntica y sin estado, el balanceador de carga puede enviar cualquier solicitud a cualquier sitio, y el escalador automático puede añadir o quitar réplicas en cualquier momento.

## Ejemplo

Este servicio en TypeScript sirve el modelo de abandono exportado a ONNX, usando el paquete `onnxruntime-node` y el servidor HTTP integrado de Node. El preprocesamiento vive en un módulo que el pipeline de entrenamiento también usa para construir sus vectores de características, así que ambos lados calculan las características de la misma forma.

```typescript
// features.ts: shared by the training pipeline and the serving function.
export const PLANS = ["basic", "plus", "pro"] as const;
export type Plan = (typeof PLANS)[number];

export interface CustomerFeatures {
  tenureMonths: number;
  monthlySpendUsd: number;
  supportTickets90d: number;
  daysSinceLastLogin: number;
  plan: Plan;
}

export const FEATURE_WIDTH = 4 + PLANS.length;

export function parseFeatures(value: unknown): CustomerFeatures {
  if (typeof value !== "object" || value === null) throw new TypeError("instance must be an object");
  const v = value as Record<string, unknown>;
  const num = (key: string): number => {
    const n = v[key];
    if (typeof n !== "number" || !Number.isFinite(n) || n < 0) throw new TypeError(`${key} must be a non-negative number`);
    return n;
  };
  if (!PLANS.includes(v.plan as Plan)) throw new TypeError(`plan must be one of ${PLANS.join(", ")}`);
  return {
    tenureMonths: num("tenureMonths"),
    monthlySpendUsd: num("monthlySpendUsd"),
    supportTickets90d: num("supportTickets90d"),
    daysSinceLastLogin: num("daysSinceLastLogin"),
    plan: v.plan as Plan,
  };
}

export function toVector(f: CustomerFeatures): number[] {
  return [
    Math.min(f.tenureMonths, 120) / 120,
    Math.log1p(f.monthlySpendUsd),
    Math.min(f.supportTickets90d, 20),
    Math.min(f.daysSinceLastLogin, 365) / 365,
    ...PLANS.map((p) => (p === f.plan ? 1 : 0)),
  ];
}
```

```typescript
// server.ts: the stateless serving function.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import * as ort from "onnxruntime-node";
import { FEATURE_WIDTH, parseFeatures, toVector, type CustomerFeatures } from "./features.js";

const MAX_INSTANCES = 256;
const MAX_BODY_BYTES = 1_000_000;

class ChurnModel {
  private constructor(
    private readonly session: ort.InferenceSession,
    readonly version: string,
  ) {}

  static async load(path: string, version: string): Promise<ChurnModel> {
    return new ChurnModel(await ort.InferenceSession.create(path), version);
  }

  async predict(instances: readonly CustomerFeatures[]): Promise<number[]> {
    const data = new Float32Array(instances.length * FEATURE_WIDTH);
    instances.forEach((instance, row) => data.set(toVector(instance), row * FEATURE_WIDTH));
    const input = new ort.Tensor("float32", data, [instances.length, FEATURE_WIDTH]);
    const outputs = await this.session.run({ [this.session.inputNames[0]!]: input });
    const probabilities = outputs[this.session.outputNames[0]!]!.data as Float32Array;
    return Array.from(probabilities, (p) => Math.round(p * 10_000) / 10_000);
  }
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) throw new RangeError("request body too large");
    chunks.push(chunk as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

// Loaded once per process; read-only afterward.
const model = await ChurnModel.load(
  process.env.MODEL_PATH ?? "/models/churn/model.onnx",
  process.env.MODEL_VERSION ?? "churn-2026-11-28",
);

const server = createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/healthz") return send(res, 200, { status: "ok", modelVersion: model.version });
  if (req.method !== "POST" || req.url !== "/v1/models/churn:predict") return send(res, 404, { error: "not found" });

  let instances: CustomerFeatures[];
  try {
    const body = (await readJson(req)) as { instances?: unknown };
    if (!Array.isArray(body.instances) || body.instances.length === 0 || body.instances.length > MAX_INSTANCES) {
      return send(res, 400, { error: `instances must be an array of 1 to ${MAX_INSTANCES} items` });
    }
    instances = body.instances.map(parseFeatures);
  } catch (error) {
    return send(res, 400, { error: error instanceof Error ? error.message : "invalid request" });
  }

  try {
    const probabilities = await model.predict(instances);
    send(res, 200, {
      modelVersion: model.version,
      predictions: probabilities.map((churnProbability) => ({ churnProbability })),
    });
  } catch (error) {
    console.error("inference failed", error);
    send(res, 500, { error: "inference failed" });
  }
});

server.listen(Number(process.env.PORT ?? 8080));
process.on("SIGTERM", () => server.close(() => process.exit(0)));
```

Ahora cualquier cliente puede llamar al modelo, en cualquier lenguaje:

```typescript
const response = await fetch("https://ml.internal.example.com/v1/models/churn:predict", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    instances: [
      { tenureMonths: 7, monthlySpendUsd: 49, supportTickets90d: 3, daysSinceLastLogin: 21, plan: "plus" },
    ],
  }),
  signal: AbortSignal.timeout(500),
});
const { modelVersion, predictions } = (await response.json()) as {
  modelVersion: string;
  predictions: { churnProbability: number }[];
};
console.log(modelVersion, predictions[0]?.churnProbability);
```

El servicio no guarda historial de solicitudes, carga el modelo antes de empezar a escuchar, valida la entrada de forma estricta (una entrada mala es un 400, no una predicción extraña), limita el tamaño del lote e informa de la versión del modelo en cada respuesta. El formato de entrada con un array `instances` refleja la convención que usan la API REST de TensorFlow Serving y el protocolo V1 de KServe, lo que mantiene portables a los clientes entre distintas pilas de servicio.

## Cuándo usarlo

- Varias aplicaciones, posiblemente en lenguajes distintos, necesitan predicciones del mismo modelo.
- Las predicciones se necesitan de forma síncrona, dentro de una interacción de la persona usuaria o el camino de una solicitud, típicamente en decenas o cientos de milisegundos.
- El tráfico varía lo suficiente como para que quieras escalar las réplicas hacia arriba y hacia abajo de forma independiente de los servicios que llaman.
- Reentrenas y vuelves a desplegar el modelo a menudo y quieres que esos despliegues no afecten a los clientes.
- Las entradas necesarias para la predicción están disponibles en el momento de la solicitud, ya sea en la solicitud o desde un [Almacén de características](../almacén-de-características/) de baja latencia.

## Cuándo no usarlo

- Necesitas predicciones para millones de registros con un calendario, y nadie espera ninguna en particular. El [Servicio por lotes](../servicio-por-lotes/) es mucho más barato.
- El modelo debe ejecutarse donde no hay una red fiable, como en un dispositivo. Incrústalo ahí, posiblemente como la primera fase de [Predicciones en dos fases](../predicciones-en-dos-fases/).
- La predicción depende del estado acumulado de una sesión, como un modelo de streaming que arrastra estado oculto entre eventos. Guarda el estado en el cliente o en un almacén externo y pásalo como entrada, o usa un procesador de flujos con estado.
- Un modelo pequeño es llamado por un solo servicio en el mismo lenguaje a tasas muy altas. Una llamada a una biblioteca dentro del proceso puede ser más simple y más rápida que un salto por la red.
- Las entradas son enormes (vídeos largos, documentos grandes) y una llamada síncrona agotaría su tiempo de espera. Usa en su lugar una API de trabajos asíncronos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Acceso neutral respecto al lenguaje para cada cliente mediante una API estable | Añade un salto de red y un coste de serialización a cada predicción |
| Las réplicas son intercambiables, así que el escalado, los reintentos y las reversiones son simples | Los arranques en frío son lentos cuando los modelos grandes deben cargarse antes de servir |
| Los despliegues del modelo son independientes de los despliegues de los clientes | La validación de la entrada y el versionado del esquema pasan a ser un contrato público que mantener |
| Las firmas exportadas con el preprocesamiento reducen el desfase entre entrenamiento y servicio | El preprocesamiento que necesita datos externos (agregados, historial) no cabe dentro de la función |
| Encaja con la infraestructura estándar: contenedores, balanceadores de carga, escaladores automáticos, sin servidor | Las réplicas ociosas, sobre todo con GPUs, cuestan dinero incluso cuando el tráfico es bajo |

La tensión central está entre la simplicidad y el estado que de verdad necesita el modelo. Una función pura de la solicitud a la predicción es fácil de escalar y de razonar, pero las características útiles a menudo dependen del historial (los últimos 30 días de actividad de un cliente) que la solicitud no contiene. Meter ese estado en la función rompe la ausencia de estado; hacer que el cliente lo calcule reparte la lógica de las características entre servicios. La solución usual es mantener sin estado la función de servicio y obtener las características basadas en el historial de un almacén compartido y optimizado para lectura, para que todos los clientes y el pipeline de entrenamiento vean los mismos valores.

## Notas de implementación

- **Carga antes de escuchar.** Informa de que está listo solo después de que el modelo se cargó y ejecutó una inferencia de calentamiento, y conecta eso a la [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/) para que el balanceador de carga nunca enrute a una réplica fría.
- **Pon el preprocesamiento dentro del artefacto exportado cuando se pueda.** Si no, comparte un solo módulo de preprocesamiento entre el entrenamiento y el servicio, como en el ejemplo, y prueba que ambos produzcan vectores idénticos para la misma entrada.
- **Acepta lotes y activa el procesamiento por lotes del lado del servidor.** Muchos runtimes pueden agrupar solicitudes concurrentes en un solo lote de tensores para mejorar el rendimiento en los aceleradores, a un pequeño coste de latencia.
- **Versiona todo.** Devuelve la versión del modelo en cada respuesta, mantén desplegables las versiones antiguas y enruta por versión durante los despliegues graduales; ver [Versionado de modelos](../versionado-de-modelos/).
- **Elige la señal de escalado correcta.** El uso de CPU es un mal indicador para la inferencia limitada por GPU. Escala según la concurrencia de solicitudes o la latencia con el [Escalado automático](../escalado-automático/), y mantén un número mínimo de réplicas para evitar los [arranques en frío](https://en.wikipedia.org/wiki/Cold_start_(computing)).
- **Lo sin servidor encaja con los modelos pequeños.** Una [Arquitectura sin servidor](../arquitectura-sin-servidor/) funciona bien para modelos que cargan en uno o dos segundos y reciben tráfico en ráfagas; los modelos grandes funcionan mejor en réplicas siempre encendidas.
- **Devuelve las claves de los clientes.** Deja que los clientes adjunten un identificador a cada instancia y devuélvelo, para que puedan emparejar los resultados con las entradas aunque cambie el orden o se reintente la solicitud.
- **Registra las entradas y las salidas.** Una muestra de solicitudes y predicciones, con un identificador como clave, es lo que después te permite unir las predicciones con la verdad de referencia para la [Evaluación continua del modelo](../evaluación-continua-del-modelo/).

## Usos conocidos

- TensorFlow Serving carga artefactos SavedModel y los expone mediante APIs REST y gRPC, con un endpoint `:predict` que acepta un array `instances`.
- KServe proporciona un protocolo de inferencia estándar y escalado automático (incluido el escalado a cero) para modelos en Kubernetes.
- Los endpoints gestionados como los online endpoints de Azure Machine Learning, los endpoints en tiempo real de Amazon SageMaker y los endpoints de Google Cloud Vertex AI hospedan modelos exportados como servicios escalables y sin estado.
- ONNX Runtime y NVIDIA Triton Inference Server son runtimes muy usados detrás de estos endpoints.
- Clipper, un sistema de investigación de UC Berkeley, exploró el procesamiento por lotes adaptativo y la selección de modelos sobre contenedores de modelos sin estado.

## Patrones relacionados

- [Servicio por lotes](../servicio-por-lotes/): la contraparte fuera de línea, que califica grandes conjuntos de datos con un calendario en lugar de responder solicitudes una por una.
- [Predicciones en dos fases](../predicciones-en-dos-fases/): suele usar una función de servicio sin estado como su fase en la nube.
- [Versionado de modelos](../versionado-de-modelos/): permite que varias versiones de la función se ejecuten lado a lado para los despliegues graduales y la compatibilidad.
- [Transformación](../transformación/): mantiene idéntico el preprocesamiento entre el entrenamiento y el servicio empaquetándolo con el modelo.
- [Almacén de características](../almacén-de-características/): aporta las características basadas en el historial en el momento de la solicitud, para que la función misma pueda seguir sin estado.
- [Escalado automático](../escalado-automático/): ajusta el número de réplicas, lo que la ausencia de estado hace seguro.
- [Arquitectura sin servidor](../arquitectura-sin-servidor/): una opción de hospedaje para funciones de servicio ligeras.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): informa de que está listo solo una vez que el modelo se cargó.

## Referencias y lecturas adicionales

- Valliappa Lakshmanan, Sara Robinson y Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, capítulo 5, «Stateless Serving Function». <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Christopher Olston y colegas, «TensorFlow-Serving: Flexible, High-Performance ML Serving», 2017. <https://arxiv.org/abs/1712.06139>
- Daniel Crankshaw y colegas, «Clipper: A Low-Latency Online Prediction Serving System», USENIX NSDI 2017. <https://www.usenix.org/conference/nsdi17/technical-sessions/presentation/crankshaw>
- TensorFlow, «Serving models» (guía de TFX). <https://www.tensorflow.org/tfx/guide/serving>
- Documentación de KServe. <https://kserve.github.io/website/>
- Documentación de ONNX Runtime. <https://onnxruntime.ai/>
- Microsoft, «Online endpoints for real-time inference», documentación de Azure Machine Learning. <https://learn.microsoft.com/en-us/azure/machine-learning/concept-endpoints-online>
- Chip Huyen, *Designing Machine Learning Systems*, O'Reilly Media, 2022. <https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/>
