---
title: التخزين المحلي للخيط
slug: التخزين-المحلي-للخيط
category: concurrency
kind: pattern
summary: أعطِ كل خيط (أو كل سلسلة استدعاءات لاتزامنية) نسخته من متغير عام منطقيًا، تُبلغ عبر نقطة وصول مشتركة واحدة، فلا يحتاج قفلًا ولا يتسرب أبدًا بين الطلبات المتزامنة.
aliases:
  - التخزين المحلي للخيط
  - التخزين الخاص بالخيط
  - التخزين المحلي اللاتزامني
  - نشر السياق
  - Thread-Local Storage
  - Thread-Specific Storage
  - Async Local Storage
  - Context Propagation
tags:
  - concurrency
  - posa2
  - context
  - observability
related:
  - المفرد
  - كائن-المراقب
  - مجمّع-الخيوط
  - النسخ-عند-الكتابة
  - القفل-مزدوج-الفحص
  - التزامن-المهيكل
---
# التخزين المحلي للخيط

## ملخص

يتيح التخزين المحلي للخيط لخيوط كثيرة استخدام اسم واحد عام منطقيًا، مثل `currentRequest` أو `errno`، بينما يقرأ كل خيط فعليًا نسخته الخاصة ويكتب إليها. ولأنه لا نسخة مشتركة، لا يلزم قفل. وفي بيئات التشغيل اللاتزامنية مثل Node.js، تنطبق الفكرة نفسها على سلسلة استدعاءات لاتزامنية بدلًا من خيط، وتأتي بأسماء مثل التخزين المحلي اللاتزامني أو نشر السياق.

## أسماء أخرى

التخزين الخاص بالخيط (Thread-Specific Storage)، الاسم المستخدم في POSA2. والتخزين المحلي اللاتزامني (Async Local Storage في Node.js)، و`AsyncLocal<T>` (.NET)، ومتغيرات السياق (`contextvars` في Python)، ونشر السياق (OpenTelemetry) هي المتغيرات اللاتزامنية.

## الغرض

السماح لخيوط متعددة باستخدام نقطة وصول واحدة عامة منطقيًا لاسترجاع كائن محلي لكل خيط، دون تحمّل عبء القفل مع كل وصول ودون تمرير الكائن عبر توقيع كل دالة.

## المشكلة

تعالج خدمة جدولة متعددة المستأجرين طلبات الحجز لمئات العيادات. ويجب أن يحمل كل سطر سجل معرّف ارتباط الطلب ومعرّف المستأجر حتى يستطيع الدعم تتبع شكوى. ويجب أن يذهب كل استعلام قاعدة بيانات إلى مخطط المستأجر. ويجب أن يمرر كل استدعاء صادر إلى مزوّد الرسائل النصية معرّف الارتباط في ترويسة.

مرر الإصدار الأول معامل `ctx` عبر كل دالة. نجح ذلك، لكن `ctx` يظهر الآن في أربعمئة توقيع، بما فيها مساعدات نقية لا تفعل إلا تمريره حتى يستطيع شيء أعمق بثلاث طبقات التسجيل. وإضافة حقل إلى السياق لا تلمس شيئًا، لكن إضافة تسجيل إلى مساعد لم يأخذ `ctx` تعني تغيير كل مستدعٍ صعودًا في المكدس.

اقترح أحدهم `let currentTenant` على مستوى الوحدة. يعمل ذلك في اختبار ويخفق في الإنتاج: تعالج الخدمة طلبات كثيرة بالتزامن، وبينما ينتظر الطلب A قاعدة البيانات، يكتب الطلب B فوق `currentTenant`. وحين يستأنف A، يكتب حجز B في عيادة B. فالمتغير العام المشترك عبر عمل متزامن [حالة سباق](https://en.wikipedia.org/wiki/Race_condition) بسهولة استخدام ممتازة.

ما تريده شيء يُقرأ كمتغير عام لكنه خاص بكل وحدة عمل متزامن.

## السياق والقوى المؤثرة

- **بعض البيانات محيطة.** معرّفات الارتباط، والمستخدم الحالي، واللغة المحلية، ومقبض معاملة، وامتدادات التتبع ذات صلة في كل مكان ولا تملكها دالة واحدة.
- **المعاملات الصريحة صادقة لكنها صاخبة.** تجعل الاعتماديات مرئية وتدفن أيضًا شيفرة العمل تحت السباكة.
- **المتغيرات العامة المشتركة مريحة لكنها غير آمنة** حين يكون أكثر من طلب قيد التنفيذ.
- **الأقفال حول متغير عام مشترك لا تساعد.** المشكلة ليست كتابات ممزقة؛ بل أن كل طلب يحتاج قيمة مختلفة.
- **الحالة المخفية تضر بقابلية الاختبار.** كل ما تقرؤه دالة ضمنيًا يجب إعداده في كل اختبار يستدعيها.

## الحل

وفّر نقطة وصول واحدة يستخدمها كل خيط، واجعلها تُحل إلى كائن لكل خيط خلف الكواليس.

المشاركون، كما يصفهم POSA2:

- **وكيل الكائن الخاص بالخيط**: الاسم العام الواحد الذي تستخدمه شيفرة التطبيق، مثل `requestContext.get()`. يبحث عن كائن الخيط المستدعي.
- **المفتاح**: معرّف لهذا المتغير المحلي للخيط بالذات، يُنشأ مرة واحدة.
- **مصنع المفاتيح**: ينشئ المفاتيح، وفي بعض التنفيذات، يسجّل دوال التنظيف.
- **مجموعة الكائنات الخاصة بالخيط**: جدول يملكه كل خيط يربط المفاتيح بكائنات ذلك الخيط. ولأن الخيط المالك وحده يلمس جدوله، لا تحتاج عمليات البحث قفلًا.
- **الكائن الخاص بالخيط**: القيمة نفسها، واحدة لكل خيط لكل مفتاح.

تبني معظم اللغات هذا. لـC وC++ `thread_local` و`pthread_key_create`، ولـJava `ThreadLocal<T>`، ولـRust `thread_local!`، ولـ.NET `[ThreadStatic]` و`ThreadLocal<T>`.

في الشيفرة اللاتزامنية لا يملك الطلب خيطًا: يقفز بين الخيوط، أو يتشارك خيطًا واحدًا مع كل طلب آخر. فستتسرب القيم المحلية للخيط من طلب إلى آخر. لذلك تربط بيئات التشغيل اللاتزامنية التخزين بسلسلة الاستدعاءات المنطقية بدلًا من ذلك. حين يبدأ طلب، تشغّل معالجه داخل سياق؛ ويرث كل استدعاء راجع، ومتابعة وعد، ومؤقت يُنشأ من ذلك المعالج السياق، ولا تراه الطلبات الأخرى أبدًا.

## البنية

```mermaid
flowchart LR
    subgraph ReqA["Request A call chain"]
        A1["handler"] --> A2["bookingService"] --> A3["logger"]
    end
    subgraph ReqB["Request B call chain"]
        B1["handler"] --> B2["bookingService"] --> B3["logger"]
    end
    P["requestContext.get()"]
    A3 --> P
    B3 --> P
    P --> SA["Store for A: tenant clinic-17, corr 9f2c"]
    P --> SB["Store for B: tenant clinic-42, corr 77ab"]
```

تستخدم سلسلتا الاستدعاء الدالة نفسها، `requestContext.get()`، ومسارات الشيفرة نفسها. وتوجّه بيئة التشغيل كل بحث إلى المخزن الذي يخص السلسلة المستدعية، فيرى المسجّل في الطلب A العيادة 17 ويرى المسجّل في الطلب B العيادة 42، حتى حين يتداخل الطلبان على خيط واحد.

## مثال

يوفر Node.js `AsyncLocalStorage` في `node:async_hooks`. يغلّفه هذا المثال في سياق طلب صغير مُنمَّط، ثم يستخدمه للتسجيل، وتوجيه المستأجرين، ونشر الترويسات الصادرة.

```typescript
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

export interface RequestContext {
  readonly correlationId: string;
  readonly tenantId: string;
  readonly userId: string | undefined;
  readonly startedAt: number;
}

const storage = new AsyncLocalStorage<RequestContext>();

export const requestContext = {
  run<T>(context: RequestContext, fn: () => Promise<T>): Promise<T> {
    return storage.run(context, fn);
  },

  get(): RequestContext {
    const ctx = storage.getStore();
    if (!ctx) throw new Error("no request context: called outside requestContext.run()");
    return ctx;
  },

  tryGet(): RequestContext | undefined {
    return storage.getStore();
  },
};

export const log = {
  info(message: string, fields: Record<string, unknown> = {}): void {
    const ctx = requestContext.tryGet();
    console.log(
      JSON.stringify({
        level: "info",
        message,
        correlationId: ctx?.correlationId,
        tenantId: ctx?.tenantId,
        elapsedMs: ctx ? Date.now() - ctx.startedAt : undefined,
        ...fields,
      }),
    );
  },
};
```

السياق غير قابل للتغيير. فإن احتاجت قطعة شيفرة إضافة شيء (مستخدم مُصادَق، مثلًا)، تبدأ `run` متداخلة بكائن جديد بدلًا من تعديل المشترك. والآن شيفرة العمل، التي لا تأخذ معامل سياق إطلاقًا:

```typescript
interface Db {
  query<T>(schema: string, sql: string, params: unknown[]): Promise<T[]>;
}
declare const db: Db;

async function findOpenSlots(clinicRoomId: string, day: string): Promise<string[]> {
  const { tenantId } = requestContext.get();
  const rows = await db.query<{ starts_at: string }>(
    `tenant_${tenantId}`,
    "select starts_at from slots where room_id = $1 and day = $2 and booked = false",
    [clinicRoomId, day],
  );
  log.info("slots loaded", { count: rows.length });
  return rows.map((r) => r.starts_at);
}

async function sendConfirmationSms(phone: string, text: string): Promise<void> {
  const { correlationId } = requestContext.get();
  await fetch("https://sms.example.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-correlation-id": correlationId },
    body: JSON.stringify({ to: phone, text }),
  });
}

export async function bookAppointment(roomId: string, day: string, phone: string): Promise<string> {
  const slots = await findOpenSlots(roomId, day);
  if (slots.length === 0) throw new Error("no open slots");
  await sendConfirmationSms(phone, `Your appointment is booked for ${slots[0]}`);
  log.info("appointment booked", { slot: slots[0] });
  return slots[0]!;
}
```

أخيرًا، تؤسس حافة النظام السياق مرة لكل طلب:

```typescript
import { createServer } from "node:http";

createServer((req, res) => {
  const context: RequestContext = {
    correlationId: String(req.headers["x-correlation-id"] ?? randomUUID()),
    tenantId: String(req.headers["x-tenant-id"] ?? "unknown"),
    userId: undefined,
    startedAt: Date.now(),
  };

  void requestContext.run(context, async () => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const slot = await bookAppointment(
        url.searchParams.get("room") ?? "",
        url.searchParams.get("day") ?? "",
        url.searchParams.get("phone") ?? "",
      );
      res.writeHead(201, { "content-type": "application/json" }).end(JSON.stringify({ slot }));
    } catch (error) {
      log.info("booking failed", { error: String(error) });
      res.writeHead(409).end();
    }
  });
}).listen(8080);
```

يستطيع طلبان لعيادتين مختلفتين التداخل عند كل `await` أعلاه، ولا يزال كلٌّ منهما يسجّل، ويستعلم، ويستدعي للخارج بمستأجره ومعرّف ارتباطه. وتبقى دوال العمل خالية من السباكة، والمكان الوحيد الذي يعرف كيف يُنشأ السياق هو حد الطلب.

## متى تستخدمه

- حين تحتاج بيانات شاملة بنطاق الطلب (معرّفات الارتباط، وامتدادات التتبع، والمستأجر، واللغة المحلية، والمستخدم الحالي) عميقًا في مكدس الاستدعاءات بشيفرة لا علاقة لها بها في غير ذلك.
- حين تتجنب ذاكرة مؤقتة أو مخزن مؤقت لكل خيط تنافس الأقفال على مسار ساخن، مثلًا مولّد أعداد عشوائية، أو منسّق تواريخ، أو ساحة تخصيص لكل خيط.
- حين تغلّف واجهة برمجية قديمة تبلّغ النتائج عبر متغير عام، مثل [errno](https://en.wikipedia.org/wiki/Errno.h) في C، ويجب أن تجعلها آمنة للخيوط.
- حين يحتاج إطار ربط مورد، مثل معاملة قاعدة بيانات، بوحدة العمل الحالية حتى تنضم إليها الاستدعاءات المتداخلة تلقائيًا.

## متى لا تستخدمه

- حين تكون البيانات مدخلًا حقيقيًا لمنطق الدالة. فحساب سعر يعتمد على عملة العميل ينبغي أن يأخذ العملة معاملًا، حتى تكون الاعتمادية مرئية وقابلة للاختبار.
- حين تأتي الخيوط من [مجمّع الخيوط](../مجمّع-الخيوط/) ولا تستطيع مسح القيم بموثوقية في نهاية كل مهمة. فتتسرب القيم إلى المهمة التالية التي تعيد استخدام الخيط، وهكذا تنتهي بيانات عميل في سطر سجل عميل آخر.
- حين تحتاج مشاركة الحالة بين الخيوط. فذلك يتطلب [كائن المراقب](../كائن-المراقب/) أو بنية متزامنة أخرى، لا نسخًا خاصة.
- حين يكون «السياق» في الحقيقة تهيئة عامة لا تتفاوت لكل طلب أبدًا. فثابت وحدة عادي أو [المفرد](../المفرد/) أبسط.
- في بيئات التشغيل اللاتزامنية، لا تستخدم التخزين المحلي للخيط إطلاقًا لبيانات الطلبات؛ استخدم المتغير المحلي اللاتزامني، لأن طلبات كثيرة تتشارك خيطًا واحدًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا قفل: يملك كل خيط أو سلسلة استدعاءات نسخته | اعتمادية مخفية: تقرأ الدوال بيانات لا تظهر في توقيعها |
| يزيل معاملات السياق من مئات التواقيع | يجب أن تعد الاختبارات السياق، وإلا تخفق الشيفرة عن بعد |
| يجعل الواجهات البرمجية القديمة القائمة على المتغيرات العامة آمنة للخيوط | تتسرب القيم عبر المهام حين لا تُنظف الخيوط المجمّعة |
| يتيح للأطر نشر التتبعات والمعاملات تلقائيًا | للمتغيرات اللاتزامنية عبء قابل للقياس لكل عملية لاتزامنية |
| نقطة وصول واحدة سهلة الإيجاد والتغيير | سهل الإفراط في استخدامه حتى يصبح كيسًا متنوعًا من الحالة العامة |

التوتر المحوري بين الصراحة والراحة. كل قيمة تنقلها إلى التخزين المحلي للخيط تختفي من تواقيع الدوال، ما يزيل الضوضاء ويزيل أيضًا المعلومات. احفظه للبيانات المحيطة حقًا (من، وأي مستأجر، وأي تتبع) وأبقِ كل ما يغيّر نتيجة دالة في معاملاتها.

## ملاحظات التنفيذ

- **نظّف الخيوط المجمّعة.** في Java، استدعِ `ThreadLocal.remove()` في كتلة `finally` في نهاية كل مهمة. فالقيم المتسربة تسبب خلط البيانات، وفي خوادم التطبيقات، تسربات ذاكرة محمّلات الفئات.
- **اجعل قيم السياق غير قابلة للتغيير.** تعديل كائن سياق مشترك من مهمة فرعية يغيّره للأصل والأشقاء أيضًا. أنشئ سياقًا جديدًا وشغّل الفرعية داخله بدلًا من ذلك.
- **اعرف أين ينكسر النشر.** ينجو السياق اللاتزامني من `await`، والمؤقتات، وسلاسل الوعود، لكنه قد يضيع عبر مجمّعات خيوط مخصصة، وبعض الإضافات الأصيلة، وباعثات الأحداث المسجلة قبل وجود السياق. اختبر المسارات المهمة.
- **أخفق بصوت عالٍ حين يغيب السياق.** `get()` التي ترمي خطأً، كما أعلاه، تجد `run()` المفقودة فورًا؛ و`tryGet()` للشيفرة، كالمسجّل، التي قد تعمل خارج الطلبات.
- **خيوط العمال منفصلة.** في Node.js، المتغيرات على مستوى الوحدة لكل عامل أصلًا، وهذا تخزين محلي للخيط مجانًا، لكن لا شيء ينتشر عبر `postMessage` ما لم ترسله.
- **الخيوط الافتراضية والتزامن المهيكل في Java.** يقدم `ScopedValue` في Java بديلًا غير قابل للتغيير ومحدود النطاق لـ`ThreadLocal` يلائم الخيوط الرخيصة الكثيرة ويتلاءم مع [التزامن المهيكل](../التزامن-المهيكل/).

## استخدامات معروفة

- تجعل مكتبة C القياسية `errno` محليًا للخيط في البرامج متعددة الخيوط، المثال المحفّز في بحث النمط الأصلي.
- يُستخدم `ThreadLocal` في Java بواسطة `TransactionSynchronizationManager` و`SecurityContextHolder` في Spring، وبواسطة سياق التشخيص المربوط (MDC) لأطر التسجيل في Log4j وLogback.
- يدعم `AsyncLocalStorage` في Node.js سياق الطلبات والتتبع في SDK لـOpenTelemetry بـJavaScript.
- يحمل `AsyncLocal<T>` في .NET `Activity.Current` للتتبع الموزع عبر `await`.
- توفر وحدة `contextvars` في Python حالة محلية للسياق تعمل بشكل صحيح مع مهام `asyncio`.

## أنماط ذات صلة

- [المفرد](../المفرد/): نسخة واحدة للعملية كلها؛ ويعطي التخزين المحلي للخيط نسخة واحدة لكل خيط خلف نقطة وصول عامة مشابهة.
- [كائن المراقب](../كائن-المراقب/): الجواب المعاكس للحالة المشتركة، مزامنة الوصول إلى نسخة واحدة بدلًا من إعطاء كل خيط نسخته.
- [مجمّع الخيوط](../مجمّع-الخيوط/): المصدر الرئيسي لتسربات التخزين المحلي للخيط، لأن الخيوط تعيش أطول من المهام التي تضبط القيم.
- [النسخ عند الكتابة](../النسخ-عند-الكتابة/): طريقة أخرى لتجنب الأقفال، بمشاركة لقطات غير قابلة للتغيير.
- [القفل مزدوج الفحص](../القفل-مزدوج-الفحص/): يستخدمه POSA2 لإنشاء كل مفتاح خاص بالخيط مرة واحدة بالضبط.
- [التزامن المهيكل](../التزامن-المهيكل/): تتلاءم قيم السياق المحدودة النطاق والموروثة طبيعيًا مع أشجار المهام.

## المراجع وقراءات إضافية

- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> يغطي الفصل 5 التخزين الخاص بالخيط.
- Douglas C. Schmidt وTimothy H. Harrison وNat Pryce، «Thread-Specific Storage for C/C++: An Object Behavioral Pattern for Accessing per-Thread State Efficiently»، مؤتمر Pattern Languages of Programs (PLoP)، 1997. <https://www.dre.vanderbilt.edu/~schmidt/PDF/TSS-pattern.pdf>
- Brian Goetz وTim Peierls وJoshua Bloch وJoseph Bowbeer وDavid Holmes وDoug Lea، *Java Concurrency in Practice*، Addison-Wesley، 2006، القسم 3.3، «Thread Confinement». <https://jcip.net/>
- توثيق Node.js، «Asynchronous context tracking». <https://nodejs.org/api/async_context.html>
- Oracle، Java SE 21 API، «ThreadLocal». <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/ThreadLocal.html>
- Microsoft، «.NET API reference: AsyncLocal<T> Class». <https://learn.microsoft.com/en-us/dotnet/api/system.threading.asynclocal-1>
- توثيق Python، «contextvars: Context Variables». <https://docs.python.org/3/library/contextvars.html>
- ويكيبيديا، «Thread-local storage». <https://en.wikipedia.org/wiki/Thread-local_storage>
