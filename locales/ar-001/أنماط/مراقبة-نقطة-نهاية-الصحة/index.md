---
title: مراقبة نقطة نهاية الصحة
slug: مراقبة-نقطة-نهاية-الصحة
category: resilience
kind: pattern
summary: اكشف نقاط نهاية مخصصة تبلّغ إن كانت نسخة الخدمة حية وجاهزة، حتى تستطيع موازنات الحمل، والمنسّقات، والمراقبة التصرف بناءً على صحتها.
aliases:
  - مراقبة نقطة نهاية الصحة
  - واجهة فحص الصحة
  - فحص الصحة
  - Health Endpoint Monitoring
  - Health Check API
  - Health Check
tags:
  - observability
  - operations
  - microservices
  - cloud
related:
  - نبضة-القلب
  - المراقبة-الاصطناعية
  - قاطع-الدائرة
  - التدهور-الرشيق
  - التخلص-من-الحمل
  - تجاوز-الفشل
  - مؤقت-المراقبة
  - الإشارات-الذهبية
---
# مراقبة نقطة نهاية الصحة

## ملخص

نقطة نهاية الصحة عنوان URL صغير، مثل `/health/ready`، تكشفه خدمة حتى يستطيع شيء خارجها أن يسأل «هل أنت بخير؟» تستخدم موازنات الحمل الإجابة لتوجيه الحركة، وتستخدمها المنسّقات لإعادة تشغيل النسخ أو استبدالها، وتستخدمها أنظمة المراقبة لإطلاق التنبيهات. والنمط بسيط البدء وسهل الخطأ على نحو مدهش، لأن فحصًا سيئ التصميم قد يحوّل مشكلة صغيرة إلى انقطاع على مستوى الأسطول.

## أسماء أخرى

واجهة فحص الصحة (Health Check API، الاسم الذي يستخدمه Chris Richardson على microservices.io)، وفحص الصحة (health check)، ومجسّا الحياة والجاهزية (liveness and readiness probes).

## الغرض

تمكين البنية التحتية والمشغّلين من كشف نسخ الخدمات غير السليمة سريعًا وتلقائيًا، بجعل كل نسخة تبلّغ عن صحتها بطريقة رخيصة، ومحددة جيدًا، وقابلة للقراءة آليًا.

## المشكلة

تعمل خدمة مخزون اثنتي عشرة نسخة خلف موازن حمل. تفقد نسخة مجمع اتصالات قاعدة بياناتها بعد تقطع شبكي: كل طلب يخفق الآن بعد انتظار 5 ثوانٍ، لكن العملية لا تزال تعمل والمنفذ لا يزال مفتوحًا. وفحص موازن الحمل الافتراضي اتصال TCP، الذي ينجح، فتواصل النسخة تلقي جزء من اثني عشر من الحركة. ويخفق نحو 8 بالمئة من طلبات المخزون لساعتين حتى يلاحظ أحد النمط في السجلات.

يضيف الفريق نقطة نهاية `/health` تستعلم قاعدة البيانات، والذاكرة المؤقتة، وخدمة التسعير، ووسيط الرسائل، وتُرجع `500` إن أخفق أيٌّ منها. وبعد أسبوع تتعرض خدمة التسعير لانقطاع قصير. فتخفق كل نسخ المخزون في فحص صحتها في اللحظة نفسها. ويزيل موازن الحمل النسخ الاثنتي عشرة كلها، ويبدأ المنسّق بإعادة تشغيلها في حلقة. فيتعطل المخزون تمامًا لأن اعتمادية كان يستطيع العيش بدونها كانت غير متاحة لفترة وجيزة.

الإخفاقان يأتيان من الفجوة نفسها: لا تعريف واضح لما يعنيه «سليم» لهذه النسخة، ومن ينبغي أن يتصرف بناءً على الإجابة.

## السياق والقوى المؤثرة

- **التشغيل ليس كالعمل.** قد تكون عملية حية، ومستمعة، وعديمة الفائدة.
- **يسأل المستهلكون المختلفون أسئلة مختلفة.** يريد المنسّق معرفة إن كان سيعيد تشغيل العملية. ويريد موازن الحمل معرفة إن كان سيرسل إليها الحركة. ويريد الإنسان التفاصيل.
- **تخفق الاعتماديات المشتركة للجميع دفعة واحدة.** الفحص الذي يتضمن اعتمادية مشتركة قد يُخرج الأسطول كله من الدوران في آن.
- **تعمل الفحوص باستمرار.** المجسّات من عدة موازنات حمل كل بضع ثوانٍ تضيف حملًا حقيقيًا، خصوصًا إن استعلم كل مجس قاعدة بيانات.
- **قد تكذب فحوص الصحة في الاتجاهين.** سطحية جدًا فتفوّت إخفاقات حقيقية؛ وعميقة جدًا فتبلّغ عن نسخ سليمة أنها معطوبة.
- **قد تسرّب بيانات الصحة معلومات.** أرقام الإصدارات، وأسماء المضيفات، وتفاصيل الاعتماديات مفيدة للمهاجمين.

## الحل

اكشف نقاط نهاية منفصلة تجيب عن أسئلة منفصلة، واجعل كلًّا منها رخيصة ومحددة.

- **الحياة** (`/health/live`): «هل هذه العملية قادرة على إحراز تقدم؟» لا تفحص إلا الشروط داخل العملية: حلقة الأحداث مستجيبة، ولم يُسجَّل خطأ داخلي قاتل. ولا تفحص الاعتماديات أبدًا. فإن أخفقت، يعيد المنسّق تشغيل العملية.
- **الجاهزية** (`/health/ready`): «هل ينبغي أن تتلقى هذه النسخة الحركة الآن؟» تفحص ما تحتاجه هذه النسخة لخدمة الطلبات: انتهى الإقلاع، وحُمّلت التهيئة، ومجمعات اتصالاتها قابلة للاستخدام، ولا تُغلق. وتفحص الاعتماديات الصلبة المحلية للنسخة وتتجنب المشتركة اللينة. فإن أخفقت، يكف موازن الحمل عن التوجيه إلى النسخة، لكن لا شيء يعيد تشغيلها.
- **الإقلاع** (اختياري): «هل انتهت التهيئة؟» يعطي الخدمات بطيئة الإقلاع وقتًا قبل بدء فحوص الحياة.
- **الصحة المفصّلة** (`/health`، محمية): تقرير كامل عن كل مكوّن واعتمادية، للوحات التحكم والبشر، لا يُستخدم أبدًا لقرارات التوجيه.

المشاركون:

- **نسخة الخدمة**: تستضيف نقاط النهاية والفحوص.
- **فحوص الصحة**: دوال صغيرة تختبر كلٌّ منها مكوّنًا واحدًا، بمهلة ونتيجة نجاح، أو تحذير، أو إخفاق.
- **مجمّع الصحة**: يشغّل الفحوص، ويخزّن النتائج مؤقتًا لفترة وجيزة، ويجمعها في حالة كلية.
- **المجسّات**: موازنات الحمل، والمنسّقات مثل Kubernetes، والمراقبة الخارجية.
- **المستجيبون**: الأنظمة التي تتصرف بناءً على النتيجة بالتوجيه، أو إعادة التشغيل، أو التنبيه.

يتعلق هذا النمط بنسخة تبلّغ عن حالتها حين تُسأل. و[نبضة القلب](../نبضة-القلب/) القريب القائم على الدفع، حيث تعلن عقدة دوريًا أنها حية. و[المراقبة الاصطناعية](../المراقبة-الاصطناعية/) تشغّل رحلات مستخدم واقعية من الخارج، مختبرةً النظام كله لا نسخة واحدة. و[مؤقت المراقبة](../مؤقت-المراقبة/) يعيد تشغيل مكوّن يكف عن الإشارة إلى التقدم، وهو ما يحققه مجس حياة مع منسّق.

## البنية

```mermaid
flowchart LR
    LB[Load balancer] -->|GET /health/ready every 5s| S[Service instance]
    O[Orchestrator] -->|GET /health/live every 10s| S
    M[Monitoring] -->|GET /health with token| S
    S --> A[Health aggregator]
    A --> C1[Event loop check]
    A --> C2[DB pool check]
    A --> C3[Cache check]
    A --> C4[Pricing service check]
```

يسأل كل مجس سؤاله. ويشغّل المجمّع الفحوص في الخلفية أو عند الطلب بذاكرة مؤقتة قصيرة، فتكون المجسّات رخيصة. وتنظر الحياة فقط إلى الحالة داخل العملية. وتضيف الجاهزية مجمع قاعدة بيانات النسخة. وتتضمن نقطة النهاية المفصّلة كل شيء، بما فيه خدمة التسعير، وتبلّغ عنها تحذيرًا لا إخفاقًا، لأن المخزون يستطيع خدمة الطلبات بلا أسعار طازجة.

## مثال

يشغّل المجمّع أدناه الفحوص المسجلة بالتوازي بمهل، ويخزّن النتائج مؤقتًا حتى تبقى المجسّات المتكررة رخيصة، ويكشف ثلاث نقاط نهاية بدلالات مختلفة. ويتبع تنسيق الاستجابة بنية `application/health+json` من مسودة الإنترنت في IETF «Health Check Response Format for HTTP APIs».

```typescript
import { createServer, type ServerResponse } from "node:http";
import { monitorEventLoopDelay } from "node:perf_hooks";

type Status = "pass" | "warn" | "fail";
type Scope = "liveness" | "readiness" | "detail";

interface CheckResult {
  status: Status;
  observedValue?: number;
  observedUnit?: string;
  output?: string;
  time: string;
}

interface HealthCheck {
  name: string;
  scope: Scope; // the narrowest endpoint this check belongs to
  critical: boolean; // fail versus warn when the check does not pass
  timeoutMs: number;
  run: () => Promise<Omit<CheckResult, "time">>;
}

const SCOPE_ORDER: Record<Scope, number> = { liveness: 0, readiness: 1, detail: 2 };

export class HealthAggregator {
  private readonly checks: HealthCheck[] = [];
  private cache = new Map<string, { result: CheckResult; at: number }>();
  private shuttingDown = false;

  constructor(private readonly cacheTtlMs = 2_000) {}

  register(check: HealthCheck): this {
    this.checks.push(check);
    return this;
  }

  beginShutdown(): void {
    this.shuttingDown = true; // readiness fails first, so traffic drains before exit
  }

  async evaluate(scope: Scope): Promise<{ status: Status; checks: Record<string, CheckResult[]> }> {
    const selected = this.checks.filter((c) => SCOPE_ORDER[c.scope] <= SCOPE_ORDER[scope]);
    const results = await Promise.all(selected.map(async (c) => [c, await this.runCached(c)] as const));

    let status: Status = "pass";
    if (scope !== "liveness" && this.shuttingDown) status = "fail";
    for (const [check, result] of results) {
      if (result.status === "fail" && check.critical) status = "fail";
      else if (result.status !== "pass" && status === "pass") status = "warn";
    }
    const checks = Object.fromEntries(results.map(([c, r]) => [c.name, [r]]));
    return { status, checks };
  }

  private async runCached(check: HealthCheck): Promise<CheckResult> {
    const hit = this.cache.get(check.name);
    if (hit && Date.now() - hit.at < this.cacheTtlMs) return hit.result;

    let result: CheckResult;
    try {
      const outcome = await Promise.race([
        check.run(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`timed out after ${check.timeoutMs} ms`)), check.timeoutMs),
        ),
      ]);
      result = { ...outcome, status: outcome.status === "fail" && !check.critical ? "warn" : outcome.status, time: new Date().toISOString() };
    } catch (error) {
      result = { status: check.critical ? "fail" : "warn", output: String(error), time: new Date().toISOString() };
    }
    this.cache.set(check.name, { result, at: Date.now() });
    return result;
  }
}
```

الآن توصله خدمة المخزون. فحص حلقة الأحداث هو فحص الحياة الوحيد. ومجمع قاعدة البيانات فحص جاهزية حرج. ولا تظهر خدمة التسعير إلا في التقرير المفصّل، تحذيرًا غير حرج.

```typescript
const loopDelay = monitorEventLoopDelay({ resolution: 20 });
loopDelay.enable();

const health = new HealthAggregator()
  .register({
    name: "eventloop:delay",
    scope: "liveness",
    critical: true,
    timeoutMs: 100,
    run: async () => {
      const p99Ms = loopDelay.percentile(99) / 1e6;
      loopDelay.reset();
      return { status: p99Ms < 2_000 ? "pass" : "fail", observedValue: p99Ms, observedUnit: "ms" };
    },
  })
  .register({
    name: "postgres:connections",
    scope: "readiness",
    critical: true,
    timeoutMs: 500,
    run: async () => {
      await db.query("SELECT 1");
      return { status: "pass", observedValue: db.idleCount, observedUnit: "idle connections" };
    },
  })
  .register({
    name: "pricing:responseTime",
    scope: "detail",
    critical: false,
    timeoutMs: 1_000,
    run: async () => {
      const started = performance.now();
      const response = await fetch("https://pricing.internal/health/ready");
      return { status: response.ok ? "pass" : "fail", observedValue: performance.now() - started, observedUnit: "ms" };
    },
  });

function send(res: ServerResponse, body: { status: Status } & Record<string, unknown>): void {
  res.writeHead(body.status === "fail" ? 503 : 200, {
    "content-type": "application/health+json",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(body));
}

createServer(async (req, res) => {
  switch (req.url) {
    case "/health/live":
      return send(res, { status: (await health.evaluate("liveness")).status });
    case "/health/ready":
      return send(res, { status: (await health.evaluate("readiness")).status });
    case "/health":
      if (req.headers.authorization !== `Bearer ${process.env.HEALTH_TOKEN}`) {
        res.writeHead(401).end();
        return;
      }
      return send(res, { ...(await health.evaluate("detail")), version: "1", releaseId: process.env.RELEASE_ID });
    default:
      res.writeHead(404).end();
  }
}).listen(8081);

process.on("SIGTERM", () => {
  health.beginShutdown();
  setTimeout(() => process.exit(0), 15_000); // let the load balancer notice and drain
});

declare const db: { query(sql: string): Promise<unknown>; idleCount: number };
```

بضع تفاصيل تحمل التصميم. يحوّل انقطاع التسعير التقرير المفصّل إلى `warn` لكنه لا يمس الجاهزية أبدًا، فيبقى الأسطول في الدوران. ولا تُرجع نقاط نهاية المجسّات العامة إلا حالة، بينما يتطلب التقرير الكامل رمزًا. وعند الإغلاق، تخفق الجاهزية أولًا بينما تبقى الحياة خضراء، فيصرّف موازن الحمل الاتصالات قبل خروج العملية.

في Kubernetes، توجّه `livenessProbe` إلى `/health/live` بعتبة إخفاق سخية و`readinessProbe` إلى `/health/ready` بعتبة أضيق. وتأخذ موازنات الحمل السحابية مسار الجاهزية هدفًا لفحص صحتها.

## متى تستخدمه

- حين تعمل النسخ خلف موازن حمل أو شبكة خدمات تستطيع التوجيه حول غير السليمة منها.
- حين يدير منسّق عملياتك ويستطيع إعادة تشغيلها أو استبدالها.
- حين قد تكون عملية حية لكنها عاجزة عن الخدمة، مثلًا بعد فقدان مجمع اتصالات أو دخول جمود.
- حين تحتاج رؤية متسقة قابلة للقراءة آليًا لصحة النسخ والاعتماديات للوحات التحكم والتنبيه.
- حين تنشر باستراتيجيات متدحرجة أو زرقاء خضراء تنتظر جاهزية النسخ الجديدة.

## متى لا تستخدمه

- مراقبتك الوحيدة. فنقاط نهاية الصحة ترى نسخة واحدة من الداخل؛ و[المراقبة الاصطناعية](../المراقبة-الاصطناعية/) و[الإشارات الذهبية](../الإشارات-الذهبية/) تُظهر ما يختبره المستخدمون.
- لفحص الاعتماديات المشتركة اللينة من مجسّات الجاهزية أو الحياة. فذلك يحوّل تقطع اعتمادية إلى انقطاع على مستوى الأسطول.
- لمهام الدفعات قصيرة العمر أو الدوال بلا خوادم حيث تتتبع المنصة أصلًا نجاح الاستدعاءات ولا حركة لتوجيهها.
- بفحوص مكلفة مع كل مجس، مثل تشغيل استعلام حقيقي على جدول كبير. خزّن النتائج مؤقتًا أو افحص وكلاء أرخص بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُزال النسخ غير السليمة أو يُعاد تشغيلها تلقائيًا | قد تزيل الفحوص سيئة النطاق نسخًا سليمة، أو كلها دفعة واحدة |
| تمكّن النشرات المتدحرجة الآمنة والإغلاق الرشيق | تضيف المجسّات حملًا وقد تكون بذاتها مصدر إخفاق |
| تعطي رؤية قياسية قابلة للقراءة آليًا للصحة | قد تبلّغ الفحوص السطحية عن السلامة بينما يرى المستخدمون أخطاء |
| تفصل «أعد تشغيلي» عن «لا ترسل إليّ حركة» | قد تسرّب نقاط النهاية المفصّلة معلومات داخلية إن كُشفت علنًا |
| رخيصة الإضافة بدعم الأطر | يتطلب ضبط الفواصل والعتبات عناية وحوادث حقيقية |

التوتر المحوري بين العمق ونطاق الانفجار. الفحص العميق يلتقط مشكلات حقيقية أكثر، وكل اعتمادية يتضمنها سبب إضافي لإخفاق الأسطول كله في فحوصه دفعة واحدة. وإرشاد Amazon أن تفتح عند الإخفاق: حين تبدو كل نسخة في مجموعة غير سليمة، ينبغي أن يواصل موازن الحمل التوجيه إليها كلها لا إلى لا شيء، لأن الإخفاق الشامل أرجح أن يكون فحصًا سيئًا من انقطاع شامل. أبقِ قرارات التوجيه على الإشارات المحلية الخاصة بالنسخة، وادفع صحة الاعتماديات إلى لوحات التحكم والتنبيهات حيث يستطيع إنسان أو [قاطع الدائرة](../قاطع-الدائرة/) التصرف بناءً عليها بسياق أكثر.

## ملاحظات التنفيذ

- **لا تعد التشغيل أبدًا لإخفاق اعتمادية.** إعادة تشغيل عملية لأن قاعدة بياناتها معطلة لا تفعل إلا إضافة حمل إقلاع إلى قاعدة البيانات.
- **استخدم عتبات حياة سخية.** العملية المشغولة تحت الحمل ليست ميتة. وإعادة تشغيلها أثناء قفزة تقلل السعة حين تحتاجها أكثر، وقد تتتالى.
- **أبقِ المجسّات خارج إسقاط الحمل.** عامل طلبات المجسّات حرجة في [التخلص من الحمل](../التخلص-من-الحمل/)، أو قدّمها على منفذ منفصل، حتى لا تبدو نسخة مشغولة ميتة.
- **بلّغ عن التدهور منفصلًا.** الخدمة في وضع [التدهور الرشيق](../التدهور-الرشيق/) لا تزال تخدم؛ بلّغ `warn`، لا `fail`.
- **خزّن الفحوص مؤقتًا وحدّها.** أعطِ كل فحص مهلة وخزّن النتائج مؤقتًا لثانية أو اثنتين.
- **احمِ نقطة النهاية المفصّلة.** اشترط المصادقة أو اربطها بشبكة داخلية.
- **اختبر سيناريوهات الإخفاق.** اكسر اعتمادية في بيئة الاختبار المرحلي وتأكد من أي نقاط النهاية تتغير وماذا تفعل البنية التحتية بعد ذلك.

## استخدامات معروفة

- مجسّات الحياة، والجاهزية، والإقلاع في Kubernetes.
- نقطة نهاية `health` في Spring Boot Actuator، بمجموعتي الحياة والجاهزية.
- برمجية فحوص الصحة الوسيطة في ASP.NET Core، بترشيح قائم على الوسوم لنقاط نهاية منفصلة.
- بروتوكول فحص الصحة في gRPC، `grpc.health.v1.Health`.
- موازنات الحمل السحابية مثل AWS Elastic Load Balancing وAzure Load Balancer، التي لا توجّه إلا إلى الأهداف التي تجتاز فحوص الصحة المهيأة.

## أنماط ذات صلة

- [نبضة القلب](../نبضة-القلب/): إشارات حياة قائمة على الدفع، تُستخدم كثيرًا داخل العناقيد بدلًا من الاستطلاع.
- [المراقبة الاصطناعية](../المراقبة-الاصطناعية/): تختبر رحلات المستخدم من الخارج، مكمّلةً الفحوص على مستوى النسخة.
- [قاطع الدائرة](../قاطع-الدائرة/): يتفاعل مع إخفاق الاعتمادية وقت الاستدعاء؛ انشر حالته في التقرير المفصّل.
- [التدهور الرشيق](../التدهور-الرشيق/): ينبغي أن تبلّغ النسخ المتدهورة `warn` وتبقى في الدوران.
- [التخلص من الحمل](../التخلص-من-الحمل/): يجب ألا يُسقط المجسّات التي تُبقي النسخة في الدوران.
- [تجاوز الفشل](../تجاوز-الفشل/): فحوص الصحة عادةً ما يطلقه.
- [مؤقت المراقبة](../مؤقت-المراقبة/): يعيد تشغيل مكوّن يكف عن إحراز تقدم، الدور الذي يؤديه مجس الحياة.
- [الإشارات الذهبية](../الإشارات-الذهبية/): المقاييس الموجهة للمستخدم التي لا تستطيع فحوص الصحة استبدالها.

## المراجع وقراءات إضافية

- Microsoft، «Health Endpoint Monitoring pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/health-endpoint-monitoring>
- Chris Richardson، «Pattern: Health Check API»، microservices.io. <https://microservices.io/patterns/observability/health-check-api.html>
- Chris Richardson، *Microservices Patterns*، Manning، 2018. <https://www.manning.com/books/microservices-patterns>
- David Yanacek، «Implementing health checks»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/implementing-health-checks/>
- توثيق Kubernetes، «Configure Liveness, Readiness and Startup Probes». <https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- Irakli Nadareishvili، «Health Check Response Format for HTTP APIs»، IETF Internet-Draft (منتهية، ليست RFC). <https://datatracker.ietf.org/doc/draft-inadarei-api-health-check/>
- توثيق gRPC، «Health Checking». <https://grpc.io/docs/guides/health-checking/>
- Microsoft، «Health checks in ASP.NET Core». <https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/health-checks>
- التوثيق المرجعي لـSpring Boot، «Endpoints» (Actuator). <https://docs.spring.io/spring-boot/reference/actuator/endpoints.html>
