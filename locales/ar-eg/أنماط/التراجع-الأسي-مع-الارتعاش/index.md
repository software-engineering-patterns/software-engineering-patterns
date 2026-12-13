---
title: التراجع الأسي مع الارتعاش
slug: التراجع-الأسي-مع-الارتعاش
category: resilience
kind: pattern
summary: انتظر مددًا أطول أسيًا بين إعادات المحاولة المتتالية، محدودة بحد أقصى، واجعل كل انتظار عشوائيًا حتى لا يعيد العملاء الذين أخفقوا معًا المحاولة معًا.
aliases:
  - التراجع الأسي مع الارتعاش
  - التراجع الأسي العشوائي
  - الارتعاش الكامل
  - الارتعاش غير المترابط
  - Exponential Backoff with Jitter
  - Randomized exponential backoff
  - Full jitter
  - Decorrelated jitter
tags:
  - fault-tolerance
  - distributed-systems
  - retries
  - contention
related:
  - إعادة-المحاولة
  - عاصفة-إعادة-المحاولة
  - قاطع-الدائرة
  - المهلة
  - الخنق
  - تحديد-المعدل
  - التخلص-من-الحمل
---
# التراجع الأسي مع الارتعاش

## ملخص

التراجع الأسي مع الارتعاش هو جدول التأخير لإعادات المحاولة: يُسحب كل انتظار عشوائيًا من مدى يتضاعف مع كل محاولة مخفقة، حتى سقف. ويقلل النمو الأسي الحمل على اعتمادية متعثرة بسرعة، وتنشر العشوائية إعادات المحاولة من عملاء كثيرين عبر الزمن فتكف عن التصادم. وهو الإجابة الافتراضية عن «كم ينبغي أن أنتظر قبل إعادة المحاولة؟»

## أسماء أخرى

التراجع الأسي العشوائي (Randomized exponential backoff). وتُسمى التنويعات الشائعة باسم استراتيجية ارتعاشها: الارتعاش الكامل (full jitter)، والارتعاش المتساوي (equal jitter)، والارتعاش غير المترابط (decorrelated jitter).

## الغرض

مباعدة إعادات المحاولة بحيث تتراجع حركة إعادة المحاولة الكلية سريعًا حين تكون اعتمادية في ورطة، وفك تزامن العملاء الذين أخفقوا في اللحظة نفسها، حتى لا تُبطل موجة إعادات محاولة متزامنة التعافي.

## المشكلة

يرسل أسطول من 2,000 جهاز تتبع توصيل تحديثات المواقع إلى واجهة الاستيعاب البرمجية لديك. وعند 14:02 تتحول قاعدة بيانات الواجهة احتياطيًا، ولأربع ثوانٍ يخفق كل طلب. ويرى كل جهاز إخفاقه خلال بضع مئات الملّي ثواني نفسها.

إن أعادت الأجهزة المحاولة بعد تأخير ثابت قدره ثانية، تعيد الأجهزة الـ2,000 كلها المحاولة عند 14:02:01، ثم مجددًا عند 14:02:02، في كل مرة قفزة ضيقة. وحين تعود قاعدة البيانات عند 14:02:04، تُستقبل بـ2,000 طلب متزامن فوق التدفق العادي، فتنهار ذاكراتها المؤقتة الباردة ومجمعات اتصالاتها الفارغة. وتستأنف الإخفاقات، وتتكرر القفزة.

[التراجع الأسي](https://en.wikipedia.org/wiki/Exponential_backoff) العادي (انتظر 1، و2، و4، و8 ثوانٍ) يقلص عدد إعادات المحاولة، لكنه لا يصلح القفزات. فقد أخفقت الأجهزة معًا، فتضاعف معًا، وتظل كل موجة إعادة محاولة تصل دفقة متزامنة واحدة. وهذا شكل من [مشكلة القطيع الهادر](https://en.wikipedia.org/wiki/Thundering_herd_problem): منتظرون كثيرون يُوقظون في اللحظة نفسها، يتنافسون على المورد نفسه.

ما تحتاجه جدول يتراجع ويبعثر معًا.

## السياق والقوى المؤثرة

- **الإخفاقات مترابطة.** أخفق العملاء الذين يعيدون المحاولة للسبب نفسه في الوقت نفسه، فساعاتهم متحاذية.
- **التعافي هش.** خدمة عائدة من انقطاع لديها ذاكرات مؤقتة باردة، وعملاء يعيدون الاتصال، وتراكم. وقد تطيح بها دفقة متزامنة مجددًا.
- **يريد المستدعون تأخيرًا منخفضًا.** الانتظارات الطويلة تُبقي حركة إعادة المحاولة منخفضة لكنها تجعل كل مستخدم ينتظر؛ والقصيرة ودودة مع المستخدمين وعدائية مع الاعتمادية.
- **العمل الكلي مهم، لا الحمل الأقصى فقط.** الارتعاش الذي ينشر إعادات المحاولة تمامًا لكنه يضاعف عددها ليس مكسبًا.
- **النمو بلا حد عديم الفائدة.** التأخير الذي ينمو إلى 17 دقيقة بعد عشر محاولات لم يعد إعادة محاولة؛ إنه تخلٍّ بخطوات إضافية.
- **تعرف الخوادم أحيانًا أكثر.** ترويسة `Retry-After` أو استجابة خنق تحمل معلومات ينبغي أن يستخدمها العميل.

## الحل

احسب كل تأخير إعادة محاولة على خطوتين.

1. **السقف الأسي.** لإعادة المحاولة رقم *n* (بدءًا من 0)، السقف `min(cap, base * 2^n)`. والأساس تأخير صغير مثل 100 ملّي ثانية؛ ويحد السقف الانتظار عند شيء مثل 10 أو 20 ثانية.
2. **الارتعاش.** اسحب التأخير الفعلي عشوائيًا تحت السقف. والخيارات الشائعة:
   - **الارتعاش الكامل**: `random(0, ceiling)`. بسيط، وفي محاكاة Marc Brooker استخدم أقل عمل كلي للعملاء المتنافسين.
   - **الارتعاش المتساوي**: `ceiling / 2 + random(0, ceiling / 2)`. يضمن حدًّا أدنى من الانتظار، لكنه في المحاكاة نفسها أدى عملًا أكثر قليلًا من الارتعاش الكامل واستغرق وقتًا أطول بشكل ملحوظ.
   - **الارتعاش غير المترابط**: `min(cap, random(base, previousDelay * 3))`. يعتمد كل تأخير على السابق بدلًا من رقم المحاولة، ما ينشر العملاء جيدًا ويعمل طبيعيًا حين لا تُتتبع أعداد المحاولات.

المشاركون:

- **جدول التراجع**: دالة خالصة من رقم المحاولة (و، للارتعاش غير المترابط، التأخير السابق) إلى تأخير.
- **مصدر العشوائية**: قابل للحقن، حتى تكون الاختبارات حتمية.
- **حلقة إعادة المحاولة**: سياسة [إعادة المحاولة](../إعادة-المحاولة/) التي تسأل الجدول كم تنتظر.
- **تلميح الخادم**: قيمة `Retry-After` اختيارية تضع أرضية للتأخير.

لا يجيب التراجع إلا عن «كم؟» ولا يجيب عن «هل ينبغي أن أعيد المحاولة أصلًا؟» أو «كم مرة؟» فهذه تنتمي إلى سياسة إعادة المحاولة، وللإخفاقات المستمرة، إلى [قاطع الدائرة](../قاطع-الدائرة/).

## البنية

```mermaid
flowchart LR
    F[Attempt n failed] --> E["ceiling = min(cap, base * 2^n)"]
    E --> J{Jitter strategy}
    J -->|full| FJ["delay = random(0, ceiling)"]
    J -->|equal| EJ["delay = ceiling/2 + random(0, ceiling/2)"]
    J -->|decorrelated| DJ["delay = min(cap, random(base, prev * 3))"]
    FJ --> H["delay = max(delay, Retry-After)"]
    EJ --> H
    DJ --> H
    H --> W[Sleep, then attempt n + 1]
```

تنتج محاولة مخفقة سقفًا أسيًا. وتختار استراتيجية الارتعاش نقطة عشوائية تحته. ويرفع تلميح الخادم، إن وُجد، التأخير إلى ما طلبه الخادم على الأقل. وتنام حلقة إعادة المحاولة وتحاول مجددًا. ومع الارتعاش الكامل، ينشر 2,000 عميل أخفقوا في اللحظة نفسها أول إعادة محاولة لهم بالتساوي عبر السقف الأول، والثانية عبر ضعفه، وهكذا، فينخفض معدل الوصول إلى الخادم بسلاسة بدلًا من الوصول موجات.

## مثال

الجداول أدناه دوال خالصة، ما يجعلها تافهة الاختبار والتبديل.

```typescript
export interface BackoffOptions {
  baseMs: number;
  capMs: number;
  random?: () => number; // returns [0, 1)
}

export interface BackoffSchedule {
  nextDelayMs(attempt: number): number; // attempt is 0 for the first retry
  reset(): void;
}

export function fullJitter({ baseMs, capMs, random = Math.random }: BackoffOptions): BackoffSchedule {
  return {
    nextDelayMs(attempt) {
      const ceiling = Math.min(capMs, baseMs * 2 ** attempt);
      return Math.floor(random() * ceiling);
    },
    reset() {},
  };
}

export function equalJitter({ baseMs, capMs, random = Math.random }: BackoffOptions): BackoffSchedule {
  return {
    nextDelayMs(attempt) {
      const half = Math.min(capMs, baseMs * 2 ** attempt) / 2;
      return Math.floor(half + random() * half);
    },
    reset() {},
  };
}

export function decorrelatedJitter({ baseMs, capMs, random = Math.random }: BackoffOptions): BackoffSchedule {
  let previous = baseMs;
  return {
    nextDelayMs() {
      const upper = previous * 3;
      previous = Math.min(capMs, Math.floor(baseMs + random() * (upper - baseMs)));
      return previous;
    },
    reset() {
      previous = baseMs;
    },
  };
}
```

هنا يرفع جهاز تتبع دفعة من نبضات المواقع. ويستخدم الارتعاش الكامل، ويحترم استجابات `429` و`503` مع `Retry-After`، ويستسلم بعد ست محاولات حتى يمكن الاحتفاظ بالدفعة على القرص لدورة الرفع التالية.

```typescript
interface LocationPing {
  deviceId: string;
  latitude: number;
  longitude: number;
  recordedAt: string;
}

class UploadError extends Error {
  constructor(public readonly status: number, public readonly retryAfterMs = 0) {
    super(`upload failed with HTTP ${status}`);
  }
}

const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function postBatch(batchId: string, pings: LocationPing[]): Promise<void> {
  const response = await fetch("https://ingest.example.com/v2/pings", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": batchId },
    body: JSON.stringify(pings),
    signal: AbortSignal.timeout(3_000),
  });
  if (!response.ok) {
    const retryAfterSeconds = Number(response.headers.get("retry-after") ?? "0");
    throw new UploadError(response.status, Number.isFinite(retryAfterSeconds) ? retryAfterSeconds * 1000 : 0);
  }
}

export async function uploadPings(batchId: string, pings: LocationPing[]): Promise<boolean> {
  const backoff = fullJitter({ baseMs: 200, capMs: 20_000 });
  const maxAttempts = 6;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      await postBatch(batchId, pings);
      return true;
    } catch (error) {
      const transient =
        (error instanceof UploadError && RETRYABLE.has(error.status)) ||
        error instanceof TypeError ||
        (error instanceof DOMException && error.name === "TimeoutError");
      if (!transient || attempt === maxAttempts - 1) {
        console.warn(`batch ${batchId} deferred after ${attempt + 1} attempts`, error);
        return false;
      }
      const hinted = error instanceof UploadError ? error.retryAfterMs : 0;
      await sleep(Math.max(backoff.nextDelayMs(attempt), hinted));
    }
  }
  return false;
}
```

يعمل معرّف الدفعة أيضًا مفتاح عدم تكرار، فلا تستطيع إعادة محاولة بعد مهلة عدّ النبضات مرتين. وإرجاع `false` بدلًا من رمي استثناء اختيار متعمد لجهاز: تبقى الدفعة في التخزين المحلي وتركب مع الرفع المجدول التالي، الذي هو بحد ذاته شكل طبيعي من الارتعاش.

يستطيع اختبار تثبيت مصدر العشوائية لفحص الجدول بالضبط:

```typescript
const schedule = fullJitter({ baseMs: 100, capMs: 1_000, random: () => 0.5 });
console.assert(schedule.nextDelayMs(0) === 50);
console.assert(schedule.nextDelayMs(3) === 400);
console.assert(schedule.nextDelayMs(10) === 500); // capped at 1,000, then halved
```

## متى تستخدمه

- أي حلقة إعادة محاولة ضد اعتمادية بعيدة مشتركة: واجهات HTTP البرمجية، وقواعد البيانات، والطوابير، وتخزين الكائنات.
- عملاء كثيرون (أجهزة، وحاويات، ودوال بلا خوادم) قد يخفقون في اللحظة نفسها وإلا لأعادوا المحاولة بخطوة واحدة.
- حلقات التزامن المتفائل، مثل المقارنة والتعيين أو الكتابات الشرطية، حيث يواصل الكتّاب المتنافسون التصادم.
- حلقات إعادة الاتصال للاتصالات طويلة العمر (WebSocket، ووسيط رسائل، وقاعدة بيانات)، خصوصًا بعد أن تُسقط إعادة تشغيل خادم الجميع دفعة واحدة.
- استطلاع اكتمال مهمة لاتزامنية حين لا يعطي الخادم تقديرًا.

## متى لا تستخدمه

- للأخطاء غير القابلة لإعادة المحاولة. لا جدول يجعل `400 Bad Request` تنجح.
- لعميل واحد يتحدث إلى مورد مخصص بلا تنافس، حيث يكفي التراجع الأسي المحدود العادي ولا يضيف الارتعاش شيئًا.
- للطلبات التفاعلية بموعد نهائي ضيق. فمحاولتان سريعتان، أو [البديل الاحتياطي](../البديل-الاحتياطي/)، تتفوقان على تراجع 20 ثانية لن يرى المستخدم نهايته أبدًا.
- حين يخبرك الخادم بالضبط متى تعود. احترم `Retry-After` أرضيةً بدلًا من اختراع جدولك تحتها.
- حمايةً للخادم. فالتراجع تعاوني؛ والعملاء سيئو السلوك أو الخبثاء يتجاهلونه، فيظل الخادم يحتاج [تحديد المعدل](../تحديد-المعدل/) أو [التخلص من الحمل](../التخلص-من-الحمل/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يقلص حركة إعادة المحاولة سريعًا أثناء الإخفاقات المستمرة | يزيد تأخير الطلبات التي تُعاد محاولتها فعلًا |
| يكسر التزامن بين العملاء الذين أخفقوا معًا | تجعل العشوائية توقيت الطلبات الفردية أصعب استدلالًا |
| يقلل العمل الكلي مقارنة بالجداول الثابتة أو بلا ارتعاش | يحتاج ضبطًا: يعتمد الأساس والسقف على زمن تعافي الاعتمادية |
| خالص، وصغير، وسهل الاختبار بمصدر عشوائية محقون | يعتمد على تعاون العميل؛ ولا يوفر ضمانًا في جانب الخادم |
| ينجح مع إعادات المحاولة، وإعادات الاتصال، وحلقات التنافس على حد سواء | قد تُخفي السقوف الطويلة الانقطاعات ما لم تُقس إعادات المحاولة |

التوتر المحوري بين التأخير لهذا الطلب والحمل على الاعتمادية المشتركة. الانتظارات القصيرة تساعد المستدعي الفرد؛ والانتظارات الطويلة المنتشرة تساعد الجميع غيره. ويميل النمو الأسي نحو الاعتمادية مع استمرار الإخفاقات، وهذا صحيح: كلما طال العطل، قلّ احتمال نجاح إعادة المحاولة السريعة التالية. ويكلف الارتعاش قليلًا من التأخير المتوقع ويشتري تقليصًا كبيرًا في الحمل الأقصى. أبقِ الأساس صغيرًا حتى تُعاد محاولة العثرة الفريدة فورًا تقريبًا، واضبط السقف على نحو الزمن الذي تتوقع أن يستغرقه تحويل احتياطي.

## ملاحظات التنفيذ

- **فضّل الارتعاش الكامل أو غير المترابط.** وجدت مقارنة Brooker أن التراجع الأسي بلا ارتعاش أدى أكبر عمل، وأن الارتعاش الكامل وغير المترابط كليهما أدّيا أفضل بكثير. ويقع الارتعاش المتساوي بينهما.
- **حُدّ التأخير والمحاولات.** يمنع السقف الانتظارات من النمو بشكل سخيف؛ ويقرر حد المحاولات (أو ميزانية زمن منقضٍ) متى يُستسلم.
- **تجنب الفيضان.** في اللغات ذات الأعداد الصحيحة ثابتة العرض، يفيض `base * 2^n` بعد بضع عشرات من المحاولات؛ قيّد رقم المحاولة أولًا. وفي JavaScript ينمو إلى `Infinity`، التي تعالجها `Math.min`، لكن التقييد يظل يوضح النية.
- **استخدم مصدر عشوائية جيدًا بما يكفي.** `Math.random` مقبولة للارتعاش. ولا تبذر كل العملاء بالبذرة نفسها، وإلا تعيد إدخال التزامن.
- **اجمعه مع ميزانية إعادة محاولة.** يبطئ التراجع كل عميل؛ وتحد الميزانية أو دلو الرموز إعادات المحاولة عبر عملية العميل كلها، وهذا مهم حين تكون الاعتمادية معطلة تمامًا.
- **أضف الارتعاش للعمل المجدول أيضًا.** مهام cron، وانتهاءات الذاكرة المؤقتة، وتحديثات الرموز التي تنطلق على رأس الساعة تُنشئ القطيع نفسه. أضف إزاحة عشوائية.
- **التاريخ.** يعود التراجع العشوائي إلى الشبكات ذات الوسط المشترك: تصميم Ethernet لـMetcalfe وBoggs والتراجع الأسي الثنائي اللاحق في IEEE 802.3 اختارا خانات إعادة إرسال عشوائية من مدى يتضاعف بعد كل تصادم.

## استخدامات معروفة

- تستخدم حزم تطوير AWS التراجع الأسي مع الارتعاش في وضعي إعادة المحاولة القياسي والتكيفي.
- توثق مكتبات عملاء Google Cloud واستراتيجية إعادة المحاولة في Cloud Storage التراجع الأسي المقطوع مع الارتعاش.
- تحسب سياسات إعادة المحاولة في gRPC تراجعًا أسيًا عشوائيًا من `initialBackoff` و`maxBackoff` و`backoffMultiplier`.
- توفر استراتيجية إعادة المحاولة في Polly تراجعًا أسيًا بخيار ارتعاش، قائمًا على الارتعاش غير المترابط.
- يستخدم الوصول المتعدد بتحسس الحامل مع كشف التصادم (CSMA/CD) في Ethernet تراجعًا أسيًا ثنائيًا مقطوعًا باختيار خانة عشوائي.

## أنماط ذات صلة

- [إعادة المحاولة](../إعادة-المحاولة/): تقرر إن كانت ستُعاد المحاولة وكم مرة؛ وهذا النمط يقرر كم يُنتظر.
- [عاصفة إعادة المحاولة](../عاصفة-إعادة-المحاولة/): النمط المضاد الذي يساعد الارتعاش والتراجع على منعه.
- [قاطع الدائرة](../قاطع-الدائرة/): يوقف إعادات المحاولة كليًا حين يكون الإخفاق مستمرًا.
- [المهلة](../المهلة/): تحد كل محاولة حتى تواصل حلقة التراجع التحرك.
- [الخنق](../الخنق/): السلوك في جانب الخادم، كثيرًا `429` مع `Retry-After`، الذي ينبغي أن يتراجع العملاء عنه.
- [تحديد المعدل](../تحديد-المعدل/): يفرض الحدود على العملاء الذين لا يتراجعون طوعًا.
- [التخلص من الحمل](../التخلص-من-الحمل/): دفاع الخادم الخاص حين لا يكفي تراجع العملاء.

## المراجع وقراءات إضافية

- Marc Brooker، «Exponential Backoff And Jitter»، AWS Architecture Blog، 2015. <https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/>
- Marc Brooker، «Timeouts, retries, and backoff with jitter»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Robert M. Metcalfe وDavid R. Boggs، «Ethernet: Distributed Packet Switching for Local Computer Networks»، *Communications of the ACM* 19(7)، 1976. <https://doi.org/10.1145/360248.360253>
- Microsoft، «Retry pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/retry>
- Google Cloud، «Retry strategy»، توثيق Cloud Storage. <https://cloud.google.com/storage/docs/retry-strategy>
- AWS، «Retry behavior»، AWS SDKs and Tools Reference Guide. <https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html>
- gRPC، دليل «Retry». <https://grpc.io/docs/guides/retry/>
- توثيق Polly، «Retry resilience strategy». <https://www.pollydocs.org/strategies/retry.html>
- ويكيبيديا، «Exponential backoff». <https://en.wikipedia.org/wiki/Exponential_backoff>
