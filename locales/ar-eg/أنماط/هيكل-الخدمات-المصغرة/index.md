---
title: هيكل الخدمات المصغرة
slug: هيكل-الخدمات-المصغرة
category: microservices
kind: pattern
summary: ضع السباكة الشاملة التي تحتاجها كل خدمة (التهيئة، والتسجيل، وفحوص الصحة، والمقاييس، والتتبع، والإغلاق) في إطار مشترك حتى تركّز شيفرة الخدمة على منطق العمل.
aliases:
  - هيكل الخدمة المصغرة
  - هيكل الخدمة
  - افتراضيات الخدمة
  - Microservice Chassis
  - Service Chassis
  - Service Defaults
tags:
  - microservices
  - cross-cutting-concerns
  - observability
  - platform-engineering
related:
  - قالب-الخدمة
  - التهيئة-الخارجية
  - مراقبة-نقطة-نهاية-الصحة
  - التتبع-الموزع
  - تجميع-السجلات
  - مقاييس-التطبيق
  - الحاوية-الجانبية
  - شبكة-الخدمات
---
# هيكل الخدمات المصغرة

## ملخص

هيكل الخدمة المصغرة مكتبة أو إطار تُبنى عليه كل خدمة، ويعالج [الشواغل الشاملة](https://en.wikipedia.org/wiki/Cross-cutting_concern) التي تتشاركها كل الخدمات: تحميل التهيئة، والتسجيل المهيكل، وفحوص الصحة، والمقاييس، ونشر التتبع، والإغلاق الرشيق. تكتب الفرق منطق العمل؛ ويزوّد الهيكل السباكة، باتساق وقابلية للترقية، اعتماديةً عادية.

## أسماء أخرى

هيكل الخدمة (Service Chassis). وتسمي بعض المنصات الفكرة نفسها «افتراضيات الخدمة» (service defaults، مثلًا مشروع ServiceDefaults في .NET Aspire).

## الغرض

جعل بدء خدمة جديدة وتشغيلها رخيصًا وموحدًا بتحزيم شيفرة البنية التحتية المتكررة مرة واحدة، حتى تحصل كل خدمة على السلوك التشغيلي نفسه وتصل التحسينات إليها كلها عبر رفع إصدار.

## المشكلة

لدى شركتك 40 خدمة وتضيف بضعًا كل شهر. وتحتاج كلٌّ منها الحفنة نفسها من الأشياء قبل أن تذهب إلى الإنتاج: قراءة التهيئة من متغيرات البيئة ومخزن أسرار، وتسجيل JSON بمعرّف طلب، وكشف `/health/live` و`/health/ready`، ونشر أعداد الطلبات وتأخيراتها، وتمرير ترويسات التتبع إلى الاستدعاءات اللاحقة، وتصريف الطلبات الجارية عند الإغلاق.

بلا شيفرة مشتركة، يكتب كل فريق هذا بنفسه. فينتهي بك الأمر بـ40 صيغة سجلات مختلفة قليلًا، فتحتاج الاستعلامات في منصة سجلاتك حالات خاصة. وينسى نصف الخدمات نشر ترويسات التتبع، فتنكسر التتبعات في المنتصف. وتنهار ثلاث خدمات عند `SIGTERM` دون إنهاء الطلبات، وينتج كل نشر دفقة أخطاء. وحين يطلب فريق الأمن منك التوقف عن تسجيل ترويسات التفويض، تفتح 40 طلب سحب.

التكلفة ليست جهدًا مكررًا فقط. إنها أن السلوك التشغيلي لأسطولك جيد فقط بقدر أقل خدماته عناية، وتحسينه مشروع بدلًا من تحديث اعتمادية.

## السياق والقوى المؤثرة

- **تحتاج كل خدمة السباكة نفسها.** قائمة الشواغل طويلة، وإصابة كلٍّ منها تتطلب معرفة حقيقية (معالجة الإشارات، وصيغ سياق التتبع، وتسمية المقاييس).
- **للاتساق قيمة عبر الأسطول.** السجلات، والمقاييس، ونقاط نهاية الصحة الموحدة تجعل لوحات المعلومات، والتنبيهات، والمناوبة أسهل بكثير.
- **تريد الفرق الاستقلالية.** قد يبدو الإطار الثقيل كثير الآراء قفصًا ويبطئ الفرق.
- **الشيفرة المشتركة تقرن الخدمات.** قد يفرض إصدار هيكل كاسر ترقيات منسقة، وهو ما يُفترض أن تتجنبه الخدمات المصغرة.
- **الأساطيل متعددة اللغات تضاعف العمل.** الهيكل لكل لغة؛ وثلاث لغات تعني ثلاثة هياكل للبناء والصون.
- **بعض الشواغل يمكن أن تنتقل خارج العملية.** تستطيع [الحاوية الجانبية](../الحاوية-الجانبية/) أو [شبكة الخدمات](../شبكة-الخدمات/) معالجة الشواغل على مستوى الحركة بلا أي مكتبة إطلاقًا.

## الحل

ابنِ (أو اعتمد) إطارًا واحدًا لكل لغة تستخدمه كل خدمة أساسًا. ويملك الهيكل الإقلاع والإغلاق، ويكشف خطافات صغيرة جيدة التسمية للأجزاء التي تتفاوت: المسارات، والاعتماديات التي تُفحص للجاهزية، والتهيئة الخاصة بالخدمة.

المشاركون النموذجيون:

- **مكتبة الهيكل**: مُصدرة ومنشورة في سجل حزمك. وتوفر تحميل التهيئة، ومسجّلًا، وسجل مقاييس، وتتبعًا، ونقاط نهاية صحة، ومعالجة أخطاء، وإدارة دورة الحياة.
- **شيفرة الخدمة**: تسجّل المسارات وفحوص الجاهزية، وتقرأ تهيئة مُنمَّطة. ولا تحلل متغيرات البيئة أو تثبّت معالجات الإشارات بنفسها أبدًا.
- **اتفاقيات المنصة**: يرمّز الهيكل الاتفاقات مع المنصة، مثل المنفذ الذي يُستمع عليه، ومسارات نقاط نهاية الصحة، وأسماء حقول السجلات، وفترة سماح الإغلاق.

يسرد Chris Richardson الشواغل النموذجية بأنها [التهيئة الخارجية](../التهيئة-الخارجية/)، والتسجيل، وفحوص الصحة، والمقاييس، و[التتبع الموزع](../التتبع-الموزع/)، واكتشاف الخدمات. وعمليًا، كثيرًا ما يكون الهيكل إطارًا قائمًا (Spring Boot، أو Micronaut، أو Quarkus، أو Go kit) زائد طبقة رقيقة للشركة تضبط افتراضياتك.

## البنية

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

تقع شيفرة الخدمة فوق الهيكل وتستدعيه. ويتحدث الهيكل إلى العالم الخارجي نيابة عن الخدمة: يشحن السجلات والمقاييس، ويجيب عن فحوص صحة المنسّق، ويعالج إشارات الإنهاء. وترقية إصدار الهيكل تغيّر كل هذا السلوك دون لمس شيفرة العمل.

## مثال

إليك هيكلًا مضغوطًا لخدمات Node.js، مكتوبًا مقابل المكتبة القياسية فقط. يحمّل التهيئة ويتحقق منها، وينشئ مسجّل JSON يتضمن معرّف الطلب تلقائيًا عبر `AsyncLocalStorage`، ويعد الطلبات، ويخدم نقاط نهاية الصحة، ويصرّف الاتصالات عند `SIGTERM`.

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

الخدمة المبنية على الهيكل لا تحوي تقريبًا إلا منطقها:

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

حين يحوّل فريق المنصة لاحقًا المقاييس إلى OpenTelemetry أو يضيف تنقيح حقول السجلات الحساسة، يرفع فريق المخزون `@acme/service-chassis` ويعيد النشر. بلا تغييرات في المسارات.

## متى تستخدمه

- حين تشغّل، أو تخطط لتشغيل، أكثر من حفنة خدمات باللغة نفسها.
- حين يعتمد فريق العمليات لديك على سجلات، ومقاييس، ونقاط نهاية صحة موحدة عبر الأسطول.
- حين تُنشأ خدمات جديدة كثيرًا بما يكفي لأن يهم وقت الإعداد.
- حين يكون لديك، أو تستطيع تمويل، فريق منصة سيملك الهيكل منتجًا، بملاحظات إصدار ودعم.
- حين تعيش شواغل مثل التحقق من التهيئة، وسياق الطلب، والإغلاق الرشيق داخل العملية ولا يمكن تفويضها للبنية التحتية.

## متى لا تستخدمه

- حين يكون لديك خدمتان أو ثلاث. فنسخ بضع عشرات من الأسطر أرخص من صون إطار.
- حين تُكتب خدماتك بلغات كثيرة ولا يستطيع أحد صون هيكل لكلٍّ منها. ادفع الشواغل خارج العملية بـ[الحاوية الجانبية](../الحاوية-الجانبية/) أو [شبكة الخدمات](../شبكة-الخدمات/) بدلًا من ذلك، وأبقِ الجزء داخل العملية في حده الأدنى.
- حين سيبدأ الهيكل حمل منطق نطاق، أو نماذج بيانات مشتركة، أو مكتبات عملاء لخدمات فرق أخرى. فذلك يحوّله إلى النواة المشتركة لمتراصّ موزع.
- حين يغطي إطار راسخ أصلًا احتياجاتك بافتراضيات معقولة. غلّفه بخفة بدلًا من بناء إطار موازٍ.
- حين لا تستطيع الالتزام بالتوافق مع الخلف. فالهيكل بتغييرات كاسرة متكررة يفرض ترقيات متزامنة عبر الفرق.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تبدأ الخدمات الجديدة سريعًا بسباكة جاهزة للإنتاج | هيكل لكل لغة؛ تدفع الأساطيل متعددة اللغات عدة مرات |
| سجلات، ومقاييس، وصحة، وإغلاق موحدة عبر الأسطول | الاعتمادية المشتركة تقرن جداول ترقية الخدمات |
| تُطرح الإصلاحات والتحسينات عبر رفع إصدار | خطر النمو إلى إطار منتفخ كثير الآراء |
| يرمّز المعرفة التشغيلية المكتسبة بصعوبة مرة واحدة | قد لا تفهم الفرق ما يفعله الهيكل لها |
| يقلل عبء المراجعة للشيفرة الروتينية | لا تزال الترقيات تحتاج أن تعيد كل خدمة البناء والنشر |

التوتر المحوري الرافعة مقابل الاقتران. يعطي الهيكل فريق المنصة رافعة هائلة: تغيير واحد، وكل خدمة تتحسن. والآلية نفسها تقرن كل خدمة بقرارات إصدار ذلك الفريق. أبقِ الهيكل مركّزًا على البنية التحتية، واتبع [الترقيم الدلالي للإصدارات](https://en.wikipedia.org/wiki/Semantic_versioning) بصرامة، وادعم إصدارين رئيسيين على الأقل في وقت واحد، ولا تضع مفاهيم العمل فيه أبدًا.

## ملاحظات التنفيذ

- **الهيكل مقابل القالب.** الهيكل اعتمادية ترقّيها؛ و[قالب الخدمة](../قالب-الخدمة/) شيفرة مصدرية تنسخها مرة واحدة. استخدم الاثنين: ينشئ القالب خدمة جديدة تعتمد أصلًا على الهيكل.
- **اجعل الافتراضيات قابلة للتجاوز.** ينبغي أن يكون لكل رأي (المنفذ، وفترة السماح، ومستوى السجلات) افتراضي معقول ومخرج للطوارئ.
- **أبقِه صغيرًا.** قِس الهيكل بمدى قلة ما يجب أن تعرفه شيفرة الخدمة عنه. وتجنب جلب اعتماديات متعدية كبيرة.
- **أتمت الترقيات.** تحوّل روبوتات تحديث الاعتماديات ولوحة أسطول تُظهر أي الخدمات تشغّل أي إصدار هيكل الترقيات إلى عمل روتيني.
- **اختبر العقد، لا الداخل.** مجموعة اختبارات تُقلع خدمة نموذجية وتفحص مسارات الصحة، وحقول السجلات، وسلوك الإغلاق تمسك التراجعات قبل أن تبلغ 40 خدمة.
- **قرر ما ينتقل خارج العملية.** كثيرًا ما تلائم إعادات المحاولة، وTLS المتبادل، ومقاييس الحركة الشبكة أفضل؛ ويجب أن يبقى تنميط التهيئة، وسياق الطلب، ومقاييس النطاق في الهيكل.

## استخدامات معروفة

- Spring Boot وSpring Cloud هما الهيكل المرجعي لـJava، يوفران التهيئة المُخرَجة، والصحة والمقاييس عبر Actuator، وتكاملات اكتشاف الخدمات.
- يصف Go kit نفسه بأنه عدة أدوات للخدمات المصغرة بـGo، تغطي شواغل التسجيل، والمقاييس، والتتبع، والنقل.
- تملأ Micronaut وQuarkus وDropwizard الدور نفسه في منظومة Java.
- يولّد .NET Aspire مشروع ServiceDefaults يطبق افتراضيات القياس، وفحوص الصحة، والمرونة المشتركة على كل خدمة.

## أنماط ذات صلة

- [قالب الخدمة](../قالب-الخدمة/): يُنسخ مرة لبدء خدمة؛ والهيكل هو الاعتمادية التي يجلبها ذلك القالب.
- [التهيئة الخارجية](../التهيئة-الخارجية/): إحدى الميزات المحورية التي يوفرها الهيكل.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): يكشف الهيكل نقاط نهاية الصحة بصيغة على مستوى الأسطول.
- [التتبع الموزع](../التتبع-الموزع/)، و[تجميع السجلات](../تجميع-السجلات/)، و[مقاييس التطبيق](../مقاييس-التطبيق/): شواغل قابلية الرصد التي ينفذها الهيكل باتساق.
- [الحاوية الجانبية](../الحاوية-الجانبية/): تنقل بعض شواغل الهيكل إلى عملية منفصلة، تعمل عبر اللغات.
- [شبكة الخدمات](../شبكة-الخدمات/): أسطول من العربات الجانبية يتولى الشواغل على مستوى الشبكة، فيقلّص ما يجب أن يفعله الهيكل.

## المراجع وقراءات إضافية

- Chris Richardson، *Microservices Patterns: With examples in Java*، Manning، 2018، الفصل 11، «Developing production-ready services». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: Microservice chassis»، microservices.io. <https://microservices.io/patterns/microservice-chassis.html>
- Chris Richardson، «Pattern: Externalized configuration»، microservices.io. <https://microservices.io/patterns/externalized-configuration.html>
- Sam Newman، *Building Microservices: Designing Fine-Grained Systems*، الطبعة الثانية، O'Reilly، 2021.
- Adam Wiggins، «The Twelve-Factor App». <https://12factor.net/>
- Spring، صفحة مشروع «Spring Boot». <https://spring.io/projects/spring-boot>
- توثيق Go kit. <https://gokit.io/>
- Microsoft، «.NET Aspire service defaults». <https://aspire.dev/fundamentals/service-defaults/>
- توثيق Node.js، «Asynchronous context tracking». <https://nodejs.org/api/async_context.html>
