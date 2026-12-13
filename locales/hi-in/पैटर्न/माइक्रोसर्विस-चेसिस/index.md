---
title: माइक्रोसर्विस चेसिस
slug: माइक्रोसर्विस-चेसिस
category: microservices
kind: pattern
summary: हर सर्विस को चाहिए cross-cutting plumbing (कॉन्फ़िगरेशन, logging, स्वास्थ्य जाँचें, metrics, tracing, shutdown) एक साझा framework में रखें ताकि सर्विस कोड बिज़नेस लॉजिक पर ध्यान दे सके।
aliases:
  - माइक्रोसर्विस चेसिस
  - माइक्रोसर्विस ढाँचा
  - सर्विस चेसिस
  - सर्विस डिफ़ॉल्ट
  - Microservice Chassis
  - Service Chassis
  - Service Defaults
tags:
  - microservices
  - cross-cutting-concerns
  - observability
  - platform-engineering
related:
  - सर्विस-टेम्पलेट
  - एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - डिस्ट्रिब्यूटेड-ट्रेसिंग
  - लॉग-एग्रीगेशन
  - एप्लिकेशन-मेट्रिक्स
  - साइडकार
  - सर्विस-मेश
---
# माइक्रोसर्विस चेसिस

## सारांश

एक माइक्रोसर्विस चेसिस एक library या framework है जिस पर हर सर्विस बनती है, और जो सभी सर्विसों द्वारा साझा [cross-cutting चिंताओं](https://en.wikipedia.org/wiki/Cross-cutting_concern) को संभालता है: कॉन्फ़िगरेशन loading, संरचित logging, स्वास्थ्य जाँचें, metrics, trace प्रसार, और सुरुचिपूर्ण shutdown। टीमें बिज़नेस लॉजिक लिखती हैं; चेसिस plumbing देता है, सुसंगत और upgrade योग्य रूप से, एक साधारण निर्भरता के रूप में।

## अन्य नाम

सर्विस चेसिस (Service Chassis)। कुछ प्लेटफ़ॉर्म इसी विचार को “सर्विस डिफ़ॉल्ट” (service defaults) कहते हैं (उदाहरण के लिए, डॉटनेट एस्पायर का ServiceDefaults परियोजना)।

## उद्देश्य

दोहराव वाले infrastructure कोड को एक बार पैकेज करके एक नई सर्विस शुरू करना और संचालित करना सस्ता और एकरूप बनाएँ, ताकि हर सर्विस को एक जैसा परिचालन व्यवहार मिले और सुधार एक version वृद्धि के ज़रिए उन सब तक पहुँचें।

## समस्या

आपकी कंपनी के पास 40 सर्विसें हैं और वह हर महीने कुछ जोड़ रही है। हर एक को production में जाने से पहले वही मुट्ठी भर चीज़ें चाहिए: environment variables और एक secrets भंडार से कॉन्फ़िगरेशन पढ़ें, एक request ID के साथ JSON log करें, `/health/live` और `/health/ready` उजागर करें, request गिनती और latencies प्रकाशित करें, downstream कॉलों को trace headers दें, और shutdown पर in-flight requests ख़ाली करें।

साझा कोड के बिना, हर टीम यह स्वयं लिखती है। आप 40 थोड़े अलग log प्रारूपों के साथ रह जाते हैं, इसलिए आपके log प्लेटफ़ॉर्म में queries को विशेष मामले चाहिए। आधी सर्विसें trace headers आगे बढ़ाना भूल जाती हैं, इसलिए traces बीच में टूटते हैं। तीन सर्विसें requests पूरे किए बिना `SIGTERM` पर crash होती हैं, और हर तैनाती त्रुटियों का एक उछाल उत्पन्न करती है। जब सुरक्षा टीम आपसे authorization headers log करना बंद करने को कहती है, तो आप 40 pull requests खोलते हैं।

लागत केवल दोहराया प्रयास नहीं है। यह है कि आपके बेड़े का परिचालन व्यवहार केवल उसकी सबसे कम सावधान सर्विस जितना अच्छा है, और उसे सुधारना एक निर्भरता अपडेट के बजाय एक परियोजना है।

## संदर्भ और प्रभावी कारक

- **हर सर्विस को एक जैसी plumbing चाहिए।** चिंताओं की सूची लंबी है, और हर एक को सही करने में वास्तविक ज्ञान लगता है (signal संचालन, trace context प्रारूप, metric नामकरण)।
- **बेड़े में सुसंगतता का मूल्य है।** एकरूप logs, metrics, और स्वास्थ्य endpoints dashboards, alerts, और on-call काम को बहुत आसान बनाते हैं।
- **टीमें स्वायत्तता चाहती हैं।** एक भारी, राय-युक्त framework एक पिंजरे जैसा लग सकता है और टीमों को धीमा कर सकता है।
- **साझा कोड सर्विसों को जोड़ता है।** एक तोड़ने वाला चेसिस release समन्वित upgrades को मजबूर कर सकता है, जिनसे बचना microservices का उद्देश्य है।
- **बहुभाषी बेड़े काम को गुणा करते हैं।** एक चेसिस प्रति भाषा है; तीन भाषाओं का मतलब बनाने और बनाए रखने को तीन चेसिस।
- **कुछ चिंताएँ प्रक्रिया से बाहर जा सकती हैं।** एक [साइडकार](../साइडकार/) या [सर्विस मेश](../सर्विस-मेश/) बिना किसी library के ट्रैफ़िक-स्तर चिंताएँ संभाल सकता है।

## समाधान

प्रति भाषा एक framework बनाएँ (या अपनाएँ) जिसे हर सर्विस अपनी नींव के रूप में उपयोग करे। चेसिस startup और shutdown का मालिक है, और बदलने वाले हिस्सों के लिए छोटे, अच्छे नाम वाले hooks उजागर करता है: routes, तत्परता के लिए जाँचने को निर्भरताएँ, और सर्विस-विशिष्ट कॉन्फ़िगरेशन।

सामान्य प्रतिभागी:

- **चेसिस library**: versioned और आपकी package registry में प्रकाशित। यह कॉन्फ़िगरेशन loading, एक logger, एक metrics registry, tracing, स्वास्थ्य endpoints, त्रुटि संचालन, और जीवनचक्र प्रबंधन देती है।
- **सर्विस कोड**: routes और तत्परता जाँचें पंजीकृत करता है, और typed कॉन्फ़िगरेशन पढ़ता है। यह कभी स्वयं environment variables parse नहीं करता या signal handlers स्थापित नहीं करता।
- **प्लेटफ़ॉर्म परंपराएँ**: चेसिस प्लेटफ़ॉर्म के साथ समझौतों को encode करता है, जैसे किस port पर सुनना है, स्वास्थ्य endpoint paths, log field नाम, और shutdown grace अवधि।

क्रिस रिचर्डसन सामान्य चिंताओं को [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/), logging, स्वास्थ्य जाँचें, metrics, [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/), और service discovery के रूप में सूचीबद्ध करते हैं। व्यवहार में, एक चेसिस अक्सर एक मौजूदा framework (Spring Boot, Micronaut, Quarkus, Go kit) और एक पतली कंपनी परत है जो आपके डिफ़ॉल्ट सेट करती है।

## संरचना

```mermaid
flowchart TB
    subgraph svc["Inventory service process"]
        code["Business logic: routes, domain code"]
        subgraph chassis["Chassis library (versioned dependency)"]
            cfg["Typed configuration"]
            log["Structured logger + request context"]
            met["Metrics registry"]
            hc["Health endpoints"]
            life["Startup and graceful shutdown"]
        end
        code --> chassis
    end
    chassis --> logs[(Log platform)]
    chassis --> mon[(Metrics backend)]
    lb[Load balancer / orchestrator] --> hc
```

सर्विस कोड चेसिस के ऊपर बैठता है और उसमें कॉल करता है। चेसिस सर्विस की ओर से बाहरी दुनिया से बात करता है: यह logs और metrics भेजता है, orchestrator की स्वास्थ्य जाँचों का उत्तर देता है, और समाप्ति signals संभालता है। चेसिस version upgrade करना बिज़नेस कोड को छुए बिना यह सारा व्यवहार बदलता है।

## उदाहरण

यहाँ Node.js सर्विसों के लिए एक संक्षिप्त चेसिस है, केवल standard library के विरुद्ध लिखा गया। यह कॉन्फ़िगरेशन लोड और मान्य करता है, एक JSON logger बनाता है जो `AsyncLocalStorage` के ज़रिए स्वचालित रूप से request ID शामिल करता है, requests गिनता है, स्वास्थ्य endpoints सेवा देता है, और `SIGTERM` पर connections ख़ाली करता है।

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

type Level = "debug" | "info" | "warn" | "error";
const requestContext = new AsyncLocalStorage<{ requestId: string }>();

export interface Logger {
  log(level: Level, message: string, fields?: Record<string, unknown>): void;
}

function createLogger(service: string, version: string): Logger {
  return {
    log(level, message, fields = {}) {
      const ctx = requestContext.getStore();
      process.stdout.write(
        JSON.stringify({ ts: new Date().toISOString(), level, service, version, requestId: ctx?.requestId, message, ...fields }) + "\n",
      );
    },
  };
}

export type ConfigSpec<T> = { [K in keyof T]: (raw: string | undefined) => T[K] };

export const env = {
  string: (fallback?: string) => (raw: string | undefined): string => {
    const value = raw ?? fallback;
    if (value === undefined) throw new Error("missing required setting");
    return value;
  },
  int: (fallback?: number) => (raw: string | undefined): number => {
    const value = raw === undefined ? fallback : Number.parseInt(raw, 10);
    if (value === undefined || Number.isNaN(value)) throw new Error("expected an integer");
    return value;
  },
};

function loadConfig<T>(spec: ConfigSpec<T>): T {
  const result = {} as T;
  const errors: string[] = [];
  for (const key of Object.keys(spec) as (keyof T & string)[]) {
    const envName = key.replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase();
    try {
      result[key] = spec[key](process.env[envName]);
    } catch (error) {
      errors.push(`${envName}: ${(error as Error).message}`);
    }
  }
  if (errors.length > 0) throw new Error(`Invalid configuration: ${errors.join("; ")}`);
  return result;
}

export type Handler<C> = (req: IncomingMessage, ctx: { config: C; logger: Logger }) => Promise<{ status: number; body: unknown }>;

export interface ServiceDefinition<C> {
  name: string;
  version: string;
  config: ConfigSpec<C>;
  routes: Record<string, Handler<C>>; // key: "GET /path"
  readinessChecks?: Record<string, () => Promise<void>>;
  shutdownGraceMs?: number;
}

export async function startService<C extends { port: number }>(def: ServiceDefinition<C>): Promise<void> {
  const logger = createLogger(def.name, def.version);
  const config = loadConfig(def.config);
  const counts = new Map<string, number>();
  let draining = false;

  const send = (res: ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  };

  const server = createServer((req, res) => {
    const requestId = req.headers["x-request-id"]?.toString() ?? randomUUID();
    res.setHeader("x-request-id", requestId);
    requestContext.run({ requestId }, async () => {
      const path = (req.url ?? "/").split("?")[0];
      if (path === "/health/live") return send(res, 200, { status: "up" });
      if (path === "/health/ready") {
        if (draining) return send(res, 503, { status: "draining" });
        const results = await Promise.allSettled(
          Object.entries(def.readinessChecks ?? {}).map(async ([n, check]) => { await check(); return n; }),
        );
        const failed = results.filter((r) => r.status === "rejected").length;
        return send(res, failed ? 503 : 200, { status: failed ? "down" : "up" });
      }
      if (path === "/metrics") return send(res, 200, Object.fromEntries(counts));

      const key = `${req.method} ${path}`;
      const handler = def.routes[key];
      const started = performance.now();
      try {
        const result = handler ? await handler(req, { config, logger }) : { status: 404, body: { error: "not found" } };
        send(res, result.status, result.body);
        counts.set(`${key} ${result.status}`, (counts.get(`${key} ${result.status}`) ?? 0) + 1);
      } catch (error) {
        logger.log("error", "unhandled error", { route: key, error: (error as Error).message });
        send(res, 500, { error: "internal error", requestId });
      } finally {
        logger.log("info", "request", { route: key, ms: Math.round(performance.now() - started) });
      }
    });
  });

  const shutdown = (signal: string) => {
    if (draining) return;
    draining = true;
    logger.log("info", "shutting down", { signal });
    server.close(() => process.exit(0));
    server.closeIdleConnections();
    setTimeout(() => process.exit(1), def.shutdownGraceMs ?? 20_000).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));

  await new Promise<void>((resolve) => server.listen(config.port, resolve));
  logger.log("info", "started", { port: config.port });
}
```

चेसिस पर बनी एक सर्विस में अपने लॉजिक के सिवा लगभग कुछ नहीं होता:

```typescript
import { startService, env } from "@acme/service-chassis";
import { Pool } from "./db.js"; // the service's own data access

interface InventoryConfig { port: number; databaseUrl: string; lowStockThreshold: number }

// Created before startService runs; the chassis still validates DATABASE_URL at startup.
const pool = new Pool(process.env.DATABASE_URL ?? "");

await startService<InventoryConfig>({
  name: "inventory",
  version: process.env.APP_VERSION ?? "dev",
  config: { port: env.int(8080), databaseUrl: env.string(), lowStockThreshold: env.int(5) },
  readinessChecks: { database: () => pool.ping() },
  routes: {
    "GET /stock/low": async (_req, { config, logger }) => {
      const rows = await pool.query<{ sku: string; onHand: number }>(
        "select sku, on_hand as \"onHand\" from stock where on_hand < $1",
        [config.lowStockThreshold],
      );
      logger.log("debug", "low stock query", { count: rows.length });
      return { status: 200, body: rows };
    },
  },
});
```

जब प्लेटफ़ॉर्म टीम बाद में metrics को OpenTelemetry पर बदलती है या संवेदनशील log fields का संपादन जोड़ती है, तो inventory टीम `@acme/service-chassis` बढ़ाती है और फिर से तैनात करती है। कोई route बदलाव नहीं।

## कब उपयोग करें

- आप एक ही भाषा में मुट्ठी भर से अधिक सर्विसें चलाते हैं, या चलाने की योजना बनाते हैं।
- आपकी संचालन टीम बेड़े में एकरूप logs, metrics, और स्वास्थ्य endpoints पर निर्भर है।
- नई सर्विसें इतनी बार बनती हैं कि setup समय मायने रखता है।
- आपके पास एक प्लेटफ़ॉर्म टीम है, या आप उसे वित्त-पोषित कर सकते हैं, जो चेसिस को एक उत्पाद के रूप में release notes और समर्थन के साथ स्वामित्व में रखेगी।
- कॉन्फ़िगरेशन सत्यापन, request context, और सुरुचिपूर्ण shutdown जैसी चिंताएँ प्रक्रिया के अंदर रहती हैं और infrastructure को सौंपी नहीं जा सकतीं।

## कब उपयोग न करें

- आपके पास दो या तीन सर्विसें हैं। कुछ दर्जन पंक्तियाँ कॉपी करना एक framework बनाए रखने से सस्ता है।
- आपकी सर्विसें कई भाषाओं में लिखी हैं और कोई हर एक के लिए एक चेसिस बनाए नहीं रख सकता। इसके बजाय चिंताओं को एक [साइडकार](../साइडकार/) या [सर्विस मेश](../सर्विस-मेश/) से प्रक्रिया के बाहर धकेलें, और in-process हिस्से को न्यूनतम रखें।
- चेसिस domain लॉजिक, साझा डेटा मॉडल, या दूसरी टीमों की सर्विसों के लिए client libraries ढोना शुरू करेगा। यह इसे एक वितरित monolith के साझा kernel में बदलता है।
- एक स्थापित framework पहले से उचित डिफ़ॉल्ट के साथ आपकी ज़रूरतें कवर करता है। एक समानांतर बनाने के बजाय उसे हल्के से लपेटें।
- आप पीछे-संगतता के लिए प्रतिबद्ध नहीं हो सकते। बार-बार तोड़ने वाले बदलावों वाला एक चेसिस टीमों में क़दम मिलाकर upgrades को मजबूर करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| नई सर्विसें production-तैयार plumbing के साथ तेज़ी से शुरू होती हैं | प्रति भाषा एक चेसिस; बहुभाषी बेड़े कई गुना भुगतान करते हैं |
| बेड़े में एकरूप logs, metrics, स्वास्थ्य, और shutdown | साझा निर्भरता सर्विसों के upgrade कार्यक्रमों को जोड़ती है |
| सुधार और बेहतरियाँ एक version वृद्धि के ज़रिए फैलती हैं | एक फूले, राय-युक्त framework में बढ़ने का जोखिम |
| कठिनाई से अर्जित परिचालन ज्ञान को एक बार encode करता है | टीमें शायद न समझें कि चेसिस उनके लिए क्या करता है |
| नियमित कोड के लिए समीक्षा बोझ घटाता है | upgrades के लिए अभी भी हर सर्विस को फिर से build और तैनात करना होता है |

केंद्रीय तनाव लाभ-उठाव बनाम युग्मन है। एक चेसिस एक प्लेटफ़ॉर्म टीम को भारी लाभ-उठाव देता है: एक बदलाव, हर सर्विस बेहतर। वही तंत्र हर सर्विस को उस टीम के release निर्णयों से जोड़ता है। चेसिस को infrastructure पर केंद्रित रखें, [semantic versioning](https://en.wikipedia.org/wiki/Semantic_versioning) का सख़्ती से पालन करें, एक साथ कम से कम दो major versions का समर्थन करें, और उसमें कभी बिज़नेस अवधारणाएँ न डालें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **चेसिस बनाम template।** एक चेसिस एक निर्भरता है जिसे आप upgrade करते हैं; एक [सर्विस टेम्पलेट](../सर्विस-टेम्पलेट/) source कोड है जिसे आप एक बार कॉपी करते हैं। दोनों उपयोग करें: template एक नई सर्विस बनाता है जो पहले से चेसिस पर निर्भर है।
- **डिफ़ॉल्ट को override योग्य बनाएँ।** हर राय (port, grace अवधि, log स्तर) का एक उचित डिफ़ॉल्ट और एक बचाव मार्ग होना चाहिए।
- **इसे छोटा रखें।** चेसिस को इससे मापें कि सर्विस कोड को उसके बारे में कितना कम जानना पड़ता है। बड़ी transitive निर्भरताएँ खींचने से बचें।
- **upgrades को स्वचालित करें।** निर्भरता अपडेट bots और एक बेड़ा dashboard जो दिखाता है कि कौन सी सर्विसें कौन सा चेसिस version चलाती हैं, upgrades को नियमित काम में बदलते हैं।
- **अनुबंध को टेस्ट करें, आंतरिक हिस्सों को नहीं।** एक test suite जो एक नमूना सर्विस boot करता है और स्वास्थ्य paths, log fields, और shutdown व्यवहार जाँचता है, 40 सर्विसों तक पहुँचने से पहले regressions पकड़ता है।
- **तय करें कि क्या प्रक्रिया से बाहर जाता है।** पुनःप्रयास, mutual TLS, और ट्रैफ़िक metrics अक्सर एक mesh में बेहतर फ़िट होते हैं; कॉन्फ़िगरेशन typing, request context, और domain metrics को चेसिस में रहना होगा।

## ज्ञात उपयोग

- स्प्रिंग बूट और स्प्रिंग क्लाउड मानक जावा चेसिस हैं, externalized कॉन्फ़िगरेशन, Actuator के ज़रिए स्वास्थ्य और metrics, और service discovery एकीकरण देते हुए।
- गो किट स्वयं को गो में microservices के लिए एक toolkit के रूप में वर्णित करता है, logging, metrics, tracing, और transport चिंताओं को कवर करते हुए।
- माइक्रोनॉट, क्वार्कस, और ड्रॉपविज़र्ड जावा पारिस्थितिकी तंत्र में वही भूमिका निभाते हैं।
- डॉटनेट एस्पायर एक ServiceDefaults परियोजना उत्पन्न करता है जो हर सर्विस पर साझा telemetry, स्वास्थ्य जाँचें, और लचीलापन डिफ़ॉल्ट लागू करती है।

## संबंधित पैटर्न

- [सर्विस टेम्पलेट](../सर्विस-टेम्पलेट/): एक सर्विस शुरू करने के लिए एक बार कॉपी किया गया; चेसिस वह निर्भरता है जिसे वह template खींचता है।
- [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/): एक चेसिस द्वारा दी गई मुख्य सुविधाओं में से एक।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): चेसिस एक बेड़ा-व्यापी प्रारूप में स्वास्थ्य endpoints उजागर करता है।
- [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/), [लॉग एग्रीगेशन](../लॉग-एग्रीगेशन/), और [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/): अवलोकनीयता चिंताएँ जिन्हें चेसिस सुसंगत रूप से लागू करता है।
- [साइडकार](../साइडकार/): कुछ चेसिस चिंताओं को एक अलग प्रक्रिया में ले जाता है, जो भाषाओं में काम करता है।
- [सर्विस मेश](../सर्विस-मेश/): sidecars का एक बेड़ा जो नेटवर्क-स्तर चिंताएँ संभालता है, चेसिस को जो करना है उसे घटाते हुए।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, *Microservices Patterns: With examples in Java*, Manning, 2018, अध्याय 11, “Developing production-ready services”। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Microservice chassis”, microservices.io। <https://microservices.io/patterns/microservice-chassis.html>
- Chris Richardson, “Pattern: Externalized configuration”, microservices.io। <https://microservices.io/patterns/externalized-configuration.html>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, दूसरा संस्करण, O'Reilly, 2021।
- Adam Wiggins, “The Twelve-Factor App”। <https://12factor.net/>
- Spring, “Spring Boot” परियोजना पृष्ठ। <https://spring.io/projects/spring-boot>
- Go kit दस्तावेज़ीकरण। <https://gokit.io/>
- Microsoft, “.NET Aspire service defaults”। <https://aspire.dev/fundamentals/service-defaults/>
- Node.js दस्तावेज़ीकरण, “Asynchronous context tracking”। <https://nodejs.org/api/async_context.html>
