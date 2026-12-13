---
title: النشر المتدحرج
slug: النشر-المتدحرج
category: devops
kind: pattern
summary: استبدل نسخ خدمة بالإصدار الجديد بضع نسخ في كل مرة، مبقيًا الخدمة قائمة طوال الوقت، وأوقف الطرح حالما تفشل النسخ الجديدة في فحوص صحتها.
aliases:
  - النشر المتدحرج
  - التحديث المتدحرج
  - الترقية المتدحرجة
  - Rolling Deployment
  - Rolling Update
  - Rolling Upgrade
tags:
  - deployment
  - release-engineering
  - zero-downtime
  - kubernetes
related:
  - النشر-الأزرق-والأخضر
  - إصدار-الكناري
  - مراقبة-نقطة-نهاية-الصحة
  - البنية-التحتية-غير-القابلة-للتغيير
  - التوسع-التلقائي
  - خط-أنابيب-النشر
  - خادم-العنقاء
  - مفتاح-الميزة
---
# النشر المتدحرج

## ملخص

يرقّي النشر المتدحرج أسطولًا من النسخ المتطابقة على دفعات صغيرة: أخرج بضع نسخ من موازن الحمل، واستبدلها بالإصدار الجديد، وانتظر حتى تصبح سليمة، وأعدها، وانتقل إلى الدفعة التالية. تبقى الخدمة متاحة طوال الوقت بسعة إضافية قليلة أو معدومة. إنها استراتيجية التحديث الافتراضية في Kubernetes ومعظم مجموعات النسخ السحابية، ولهذا تستخدمها فرق كثيرة دون أن تختارها أبدًا.

## أسماء أخرى

التحديث المتدحرج (Rolling Update، مصطلح Kubernetes)، والترقية المتدحرجة (Rolling Upgrade). ولا يُخلط بـ[الإصدار المتدحرج](https://en.wikipedia.org/wiki/Rolling_release)، وهو نموذج توزيع برمجيات يستلم فيه نظام تشغيل تحديثات مستمرة بدلًا من إصدارات بأرقام.

## الغرض

نشر إصدار جديد دون توقف ودون بيئة كاملة ثانية، بإبقاء معظم السعة في الخدمة بينما يُستبدل عدد محدود من النسخ، والتوقف آليًا إن لم تصبح النسخ الجديدة سليمة.

## المشكلة

تشغّل شركة تذاكر واجهة الحجز البرمجية على 40 نسخة خلف موازن حمل. كانت النشرات تحدث بإيقاف كل النسخ، وتثبيت البناء الجديد، وبدئها مجددًا: انقطاع لخمس دقائق جدولته الفرقة في الثالثة فجرًا أيام الأربعاء. ومع نمو العمل إلى مناطق زمنية أخرى، لم تبقَ ساعة هادئة. نظر الفريق في [النشر الأزرق والأخضر](../النشر-الأزرق-والأخضر/)، لكن مضاعفة 40 نسخة لكل إصدار، عدة مرات يوميًا، كانت أكثر مما تسمح به الميزانية، والمنصة التي يعملون عليها تعرف أصلًا كيف تستبدل النسخ دفعة دفعة.

وهناك أيضًا مشكلة أدق. حين انكسر سكربت النشر القديم في المنتصف (قيمة إعداد سيئة، أو متغير بيئة مفقود)، ترك كل النسخ متوقفة. ما أراده الفريق عملية تجرب الإصدار الجديد على بضع نسخ، وتلاحظ حين تفشل في البدء، وتتوقف هناك، مع 36 نسخة قديمة لا تزال تخدم الحجوزات.

## السياق والقوى المؤثرة

- **يجب أن تكون الإتاحة مستمرة.** لا توجد نافذة صيانة.
- **السعة الاحتياطية محدودة.** تستطيع تحمّل بضع نسخ إضافية أثناء النشر، لا أسطولًا ثانيًا كاملًا.
- **الإصدارات المختلطة لا مفر منها.** طوال مدة الطرح، تخدم النسخ القديمة والجديدة الحركة جنبًا إلى جنب، فيجب أن تكون متوافقة بعضها مع بعض، ومع العملاء، ومع البيانات المشتركة.
- **العمل الجاري مهم.** قد تكون النسخة التي تُزال في منتصف طلبات، أو استطلاعات طويلة، أو مهام خلفية.
- **ينبغي أن توقف الإخفاقات الطرح مبكرًا.** ينبغي ألا يستبدل إصدار جديد ينهار عند البدء الأسطول كله أبدًا.
- **التراجع طرح آخر.** العودة تعني دحرجة الإصدار القديم فوق الجديد، وهذا يستغرق ما استغرقه النشر الأصلي.

## الحل

عامل الأسطول مجموعة من النسخ القابلة للتبادل خلف موازن حمل واستبدله تدريجيًا. معاملان يشكّلان الطرح:

- **الحد الأقصى غير المتاح**: كم نسخة يجوز أن تكون خارج الخدمة في آن. الأقل يعني سعة أكبر أثناء النشر وطرحًا أبطأ.
- **الحد الأقصى للزيادة**: كم نسخة إضافية يجوز إنشاؤها فوق العدد المرغوب. تدعك الزيادة تضيف نسخًا جديدة قبل إزالة القديمة، مبقيًا السعة عند 100 بالمئة أو فوقها، بكلفة قليل من البنية التحتية الإضافية.

لكل دفعة، يبدأ المنسّق نسخًا بالإصدار الجديد (أو يوقف القديمة ويرقّيها)، وينتظر حتى تجتاز فحص جاهزيتها، ويضيفها إلى موازن الحمل، ثم يصرّف النسخ القديمة ويزيلها. وإن لم تصبح النسخ الجديدة جاهزة خلال موعد نهائي، يتوقف الطرح مؤقتًا أو ينعكس، تاركًا معظم الأسطول على الإصدار القديم.

المشاركون:

- **الأسطول**: نسخ متطابقة من الخدمة.
- **موازن الحمل**: يوجّه الحركة فقط إلى النسخ المسجلة والجاهزة.
- **المنسّق**: متحكم Deployment في Kubernetes، أو محدّث مجموعة نسخ سحابية، أو سكربت خط يمشي عبر الدفعات.
- **فحص الجاهزية**: يخبر موازن الحمل والمنسّق متى تستطيع نسخة أخذ الحركة (انظر [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/)).
- **الإيقاف الرشيق**: يدع النسخة المغادرة تنهي العمل الجاري قبل أن تخرج.

مقارنة بجيرانه: يبني [النشر الأزرق والأخضر](../النشر-الأزرق-والأخضر/) بيئة ثانية كاملة ويبدّل دفعة واحدة، فيحتاج سعة أكبر لكنه يتراجع فورًا. ويمسك [إصدار الكناري](../إصدار-الكناري/) حصة صغيرة من الحركة على الإصدار الجديد بينما يُحكم عليه مقابل القديم، فيحدد الدليل الإيقاع. ويحدد إيقاع النشر المتدحرج سلامة النسخ وحدها؛ إنه يثبت أن الإصدار الجديد يبدأ ويجيب مسابير الجاهزية، لا أنه يتصرف بشكل صحيح تحت الحمل. وتضيف فرق كثيرة توقفًا بعد الدفعة الأولى لتحويل التحديث المتدحرج إلى كناري بدائي.

## البنية

```mermaid
flowchart TB
    LB[Load balancer] --> O1[v1]
    LB --> O2[v1]
    LB --> O3[v1]
    LB --> N1[v2 ready]
    N2[v2 starting] -. readiness pending .-> LB
    O4[v1 draining] -. deregistered .-> LB
    Orchestrator[Orchestrator] -- start next batch --> N2
    Orchestrator -- drain and stop --> O4
```

يجمّد الرسم لحظة واحدة في منتصف الطرح. ثلاث نسخ قديمة وواحدة جديدة تخدم الحركة. ونسخة جديدة أخرى تبدأ وستنضم إلى موازن الحمل حالما تبلّغ عن جاهزيتها. ونسخة قديمة أُلغي تسجيلها وتنهي طلباتها الجارية قبل أن تتوقف. ويكرر المنسّق هذا حتى لا تبقى نسخ قديمة، ويتوقف إن لم تصبح نسخة جديدة جاهزة أبدًا.

## مثال

يُضبط معظم النشر المتدحرج في المنصة: في Kubernetes، Deployment بـ`strategy.type: RollingUpdate`، و`maxSurge: 25%`، و`maxUnavailable: 0`، ومسبار جاهزية، و`minReadySeconds`، و`progressDeadlineSeconds`. وما لا تستطيع المنصة فعله جعل تطبيقك يتعاون. تبلّغ الخدمة أدناه عن جاهزيتها بصدق وتتوقف برشاقة، وهذا ما يحوّل التحديث المتدحرج من «جيد في الغالب» إلى صفر طلبات مسقطة.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

type Phase = "starting" | "ready" | "draining";
let phase: Phase = "starting";
let inFlight = 0;

async function initialize(): Promise<void> {
  await connectToDatabase();
  await loadVenueSeatMaps(); // large cache; serving before this is loaded means slow requests
  phase = "ready";
}

const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
  if (req.url === "/healthz/live") {
    res.writeHead(200).end("ok"); // process is alive; do not restart it
    return;
  }
  if (req.url === "/healthz/ready") {
    res.writeHead(phase === "ready" ? 200 : 503).end(phase);
    return;
  }
  inFlight++;
  try {
    await handleBookingRequest(req, res);
  } finally {
    inFlight--;
  }
});

server.keepAliveTimeout = 5_000;

async function shutdown(): Promise<void> {
  phase = "draining"; // readiness now fails, so the load balancer stops sending new requests
  // Endpoint removal propagates asynchronously; keep serving while it does.
  await new Promise((resolve) => setTimeout(resolve, 10_000));
  server.close(); // stop accepting connections
  server.closeIdleConnections();
  const deadline = Date.now() + 20_000;
  while (inFlight > 0 && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  await closeDatabase();
  process.exit(inFlight === 0 ? 0 : 1);
}

process.once("SIGTERM", () => void shutdown());
server.listen(8080, () => void initialize());

declare function connectToDatabase(): Promise<void>;
declare function closeDatabase(): Promise<void>;
declare function loadVenueSeatMaps(): Promise<void>;
declare function handleBookingRequest(req: IncomingMessage, res: ServerResponse): Promise<void>;
```

انتظار الثواني العشر قبل الإغلاق متعمد. حين ينهي Kubernetes حجيرة، يرسل `SIGTERM` ويزيل الحجيرة من نقاط Service في الوقت نفسه تقريبًا، لكن الإزالة تستغرق لحظة لتصل إلى كل موازن حمل ووكيل. والنسخة التي تتوقف عن قبول الاتصالات فورًا تسقط الطلبات التي كانت في طريقها أصلًا.

وحيث لا تقوم منصة بالدحرجة عنك، مثلًا أسطول من الآلات الافتراضية، يكون المنسّق برنامجًا قصيرًا. يستبدل هذا النسخ على دفعات، ولا ينزل أبدًا تحت الحد الأدنى للعدد السليم، ويتوقف عند أول دفعة تفشل.

```typescript
interface Instance { id: string; version: string }

interface Fleet {
  list(): Promise<Instance[]>;
  launch(version: string, count: number): Promise<Instance[]>;
  terminate(id: string): Promise<void>;
}

interface LoadBalancer {
  register(id: string): Promise<void>;
  deregister(id: string, drainSeconds: number): Promise<void>; // resolves after draining
}

interface RolloutOptions {
  version: string;
  batchSize: number;          // acts as max surge: new instances launched before old ones go
  readyTimeoutMs: number;
  drainSeconds: number;
  pauseAfterFirstBatchMs: number;
  isReady: (instance: Instance) => Promise<boolean>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitUntilReady(instances: Instance[], opts: RolloutOptions): Promise<boolean> {
  const deadline = Date.now() + opts.readyTimeoutMs;
  while (Date.now() < deadline) {
    const states = await Promise.all(instances.map(opts.isReady));
    if (states.every(Boolean)) return true;
    await sleep(2_000);
  }
  return false;
}

export async function rollingDeploy(fleet: Fleet, lb: LoadBalancer, opts: RolloutOptions): Promise<void> {
  const old = (await fleet.list()).filter((i) => i.version !== opts.version);
  let batchNumber = 0;

  while (old.length > 0) {
    const batch = old.splice(0, opts.batchSize);
    const fresh = await fleet.launch(opts.version, batch.length);

    if (!(await waitUntilReady(fresh, opts))) {
      await Promise.all(fresh.map((i) => fleet.terminate(i.id)));
      throw new Error(`batch ${batchNumber + 1} never became ready; ${old.length + batch.length} old instances untouched`);
    }

    await Promise.all(fresh.map((i) => lb.register(i.id)));
    await Promise.all(batch.map((i) => lb.deregister(i.id, opts.drainSeconds)));
    await Promise.all(batch.map((i) => fleet.terminate(i.id)));

    batchNumber++;
    console.info(`batch ${batchNumber}: replaced ${batch.map((i) => i.id).join(", ")}`);
    if (batchNumber === 1 && opts.pauseAfterFirstBatchMs > 0) await sleep(opts.pauseAfterFirstBatchMs);
  }
}

// Usage
declare const vmFleet: Fleet;
declare const albTargets: LoadBalancer;

await rollingDeploy(vmFleet, albTargets, {
  version: "booking-api:7.3.0",
  batchSize: 4,
  readyTimeoutMs: 180_000,
  drainSeconds: 30,
  pauseAfterFirstBatchMs: 300_000, // five minutes to look at the first batch before continuing
  isReady: async (instance) => {
    const res = await fetch(`http://${instance.id}.internal:8080/healthz/ready`).catch(() => undefined);
    return res?.ok ?? false;
  },
});
```

إطلاق نسخ جديدة قبل إزالة القديمة يعني ألا تنخفض السعة أبدًا تحت 100 بالمئة، بثمن `batchSize` نسخ إضافية أثناء النشر. وإطلاق نسخ طازجة بدلًا من ترقية القديمة في المكان يتبع [البنية التحتية غير القابلة للتغيير](../البنية-التحتية-غير-القابلة-للتغيير/): لا نسخة أبدًا بترقية نصف مطبقة.

## متى تستخدمه

- تشغّل عدة نسخ متطابقة عديمة الحالة خلف موازن حمل، وتريد نشرات بلا توقف.
- لا تستطيع تحمّل بيئة كاملة ثانية لكل إصدار.
- يستطيع الإصداران القديم والجديد خدمة الحركة بأمان في الوقت نفسه.
- توفر منصتك أصلًا التحديثات المتدحرجة، كما تفعل Deployments في Kubernetes ومجموعات النسخ السحابية.
- المخاطر الرئيسية التي تريد التقاطها إخفاقات البدء: الإعدادات السيئة، والأسرار المفقودة، وحلقات الانهيار.

## متى لا تستخدمه

- حين لا يستطيع إصداران التعايش، مثلًا تغيير كاسر لمخطط قاعدة بيانات مشتركة أو صيغة رسائل دون فترة توافق. استخدم تغييرات التوسيع والتقليص أولًا، أو [النشر الأزرق والأخضر](../النشر-الأزرق-والأخضر/) بتبديل منسق.
- حين تحتاج تراجعًا فوريًا. عكس النشر المتدحرج طرح كامل آخر.
- حين تحتاج حصر الكشف بناءً على سلوك مقيس، لا على سلامة البدء فقط. يحكم [إصدار الكناري](../إصدار-الكناري/) على الإصدار الجديد مقابل القديم قبل التوسيع.
- لنسخة واحدة، أو حفنة، حيث أي دفعة حصة كبيرة من السعة.
- للأعضاء ذوي الحالة في عنقود (نسخ قواعد البيانات المتماثلة، وعقد الإجماع) دون إجراء يحترم النصاب وتكرار البيانات. تحتاج هذه ترقية مرتبة واعية بالعنقود.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| بلا توقف بسعة إضافية قليلة أو معدومة | يخدم الإصداران القديم والجديد الحركة معًا طوال الطرح |
| مدمج في المنصات الشائعة؛ كثيرًا بلا إعداد | التراجع بطيء: نشر متدحرج آخر بالعكس |
| يتوقف آليًا حين تفشل النسخ الجديدة في الجاهزية | تلتقط فحوص الجاهزية إخفاقات البدء، لا التراجعات السلوكية الدقيقة |
| يضبط حجم الدفعة السرعة مقابل المخاطر | قد يتنقل المستخدمون بين الإصدارات في منتصف الجلسة |
| يعمل طبيعيًا مع النسخ الثابتة والتوسع الآلي | طروحات طويلة على الأساطيل الكبيرة؛ ويتضاعف البدء البطيء |

التوتر المحوري بين الاقتصاد والتحكم. النشر المتدحرج أرخص طريقة للنشر بلا توقف، لكن الرخص يأتي من إعادة استخدام أسطول الإنتاج ساحةً للتجهيز، ما يعني إصدارات مختلطة، وتراجعًا بطيئًا، وإشارة سلامة لا تعرف إلا هل تبدأ النسخ. اقبله للتغييرات الروتينية على الخدمات عديمة الحالة، وأضف خطوة توقف وتحقق بعد الدفعة الأولى، أو انتقل إلى كناري، حين تحمل الإصدارات مخاطر أكبر.

## ملاحظات التنفيذ

- **اجعل الجاهزية صادقة.** ينبغي ألا تبلّغ النسخة عن جاهزيتها إلا بعد أن تسخن الذاكرات المؤقتة وتُفتح الاتصالات. ولا تجعل الجاهزية تعتمد على الخدمات النازلة؛ فاعتمادية بطيئة واحدة ستعطّل حينها كل طرح وتزيل نسخًا سليمة من الخدمة.
- **افصل الحيوية عن الجاهزية.** تجيب الحيوية «هل ينبغي إعادة تشغيل هذه العملية؟»؛ وتجيب الجاهزية «هل ينبغي أن تحصل على حركة؟». والخلط بينهما يسبب حلقات إعادة تشغيل أثناء البدء البطيء.
- **اضبط موعدًا نهائيًا للتقدم.** في Kubernetes، يعلّم `progressDeadlineSeconds` الطرح العالق فاشلًا حتى يستطيع الخط الإنذار أو التراجع.
- **استخدم `maxUnavailable: 0` للسعة الضيقة.** مجتمعًا مع الزيادة، يبقي السعة الكاملة طوال الوقت.
- **احترم ميزانيات التعطيل.** يحدّ PodDisruptionBudget الإخلاءات الطوعية، مثل تصريف العقد، التي تحدث أثناء الطرح.
- **خطط للإصدارات المختلطة.** يجب أن يعمل كل تغيير في واجهة برمجية، أو مخطط، أو رسالة مع N وN-1 جاريين معًا. اشحن الحقول الجديدة اختيارية، واقرأ الصيغتين القديمة والجديدة، وأزل المسارات القديمة لاحقًا (انظر [مفتاح الميزة](../مفتاح-الميزة/) لفصل تغييرات السلوك عن النشرات).
- **راقب [التوسع التلقائي](../التوسع-التلقائي/) أثناء الطرح.** قد يطلق حدث توسع في منتصف النشر نسخًا من أي من الإصدارين، حسب المنصة؛ فاعرف أيهما.

## استخدامات معروفة

- تستخدم Deployments في Kubernetes استراتيجية RollingUpdate افتراضيًا، المضبوطة بـ`maxSurge` و`maxUnavailable`.
- تجري مجموعات النسخ المُدارة في Google Cloud وتحديث النسخ في AWS Auto Scaling استبدالات متدحرجة للآلات الافتراضية.
- يقدّم AWS Elastic Beanstalk سياستي نشر المتدحرج والمتدحرج بدفعة إضافية.
- تستخدم النشرات في المكان في AWS CodeDeploy إعدادات مثل واحدة في كل مرة ونصف في كل مرة.

## أنماط ذات صلة

- [النشر الأزرق والأخضر](../النشر-الأزرق-والأخضر/): بيئة ثانية كاملة وتبديل فوري، مقايضًا السعة مقابل التراجع السريع.
- [إصدار الكناري](../إصدار-الكناري/): يكشف حصة مقيسة من الحركة ويرقّي بناءً على مقارنة المقاييس.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): يوفر إشارة الجاهزية التي تضبط إيقاع الطرح.
- [البنية التحتية غير القابلة للتغيير](../البنية-التحتية-غير-القابلة-للتغيير/): استبدل النسخ بدلًا من ترقيتها في المكان.
- [خادم العنقاء](../خادم-العنقاء/): إعادة بناء الخوادم بانتظام من الصفر، وهو ما يجعله الاستبدال المتدحرج روتينيًا.
- [التوسع التلقائي](../التوسع-التلقائي/): يتشارك آلية مجموعات النسخ نفسها ويتفاعل مع الطروحات.
- [خط أنابيب النشر](../خط-أنابيب-النشر/): يطلق الطرح ويراقبه.
- [مفتاح الميزة](../مفتاح-الميزة/): يفصل تغييرات السلوك عن الطرح حتى تتصرف الإصدارات المختلطة باتساق.

## المراجع وقراءات إضافية

- توثيق Kubernetes، «Deployments»، بما في ذلك استراتيجية التحديث المتدحرج، و`maxSurge`، و`maxUnavailable`. <https://kubernetes.io/docs/concepts/workloads/controllers/deployment/>
- توثيق Kubernetes، «Performing a Rolling Update». <https://kubernetes.io/docs/tutorials/kubernetes-basics/update/update-intro/>
- توثيق Kubernetes، «Configure Liveness, Readiness and Startup Probes». <https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- توثيق Kubernetes، «Disruptions». <https://kubernetes.io/docs/concepts/workloads/pods/disruptions/>
- توثيق Google Cloud، «Automatically apply VM configuration updates in a MIG». <https://cloud.google.com/compute/docs/instance-groups/rolling-out-updates-to-managed-instance-groups>
- توثيق AWS Elastic Beanstalk، «Deployment policies and settings». <https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/using-features.rolling-version-deploy.html>
- Jez Humble وDavid Farley، *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*، Addison-Wesley، 2010. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Kief Morris، *Infrastructure as Code*، الطبعة الثانية، O'Reilly، 2020. يغطي استبدال الخوادم وأنماط التغيير بلا توقف.
