---
title: قسيمة التوجيه
slug: قسيمة-التوجيه
category: enterprise-integration
kind: pattern
summary: أرفق قائمة خطوات المعالجة بالرسالة نفسها، فتؤدي كل خطوة عملها وتحوّل الرسالة إلى الخطوة التالية المسماة في القسيمة.
aliases:
  - قسيمة التوجيه
  - خط السير
  - Routing Slip
  - Itinerary
tags:
  - messaging
  - routing
  - integration
  - workflow
related:
  - مدير-العمليات
  - الموجّه-الديناميكي
  - قائمة-المستلمين
  - الموجّه-القائم-على-المحتوى
  - الأنابيب-والمرشحات
  - الملحمة
  - تاريخ-الرسالة
  - غلاف-المظروف
---
# قسيمة التوجيه

## ملخص

قسيمة التوجيه قائمة خطوات معالجة محمولة داخل رسالة، عادةً في ترويستها. يقرر موجّه القائمة مرة واحدة، في البداية؛ وبعد ذلك، تؤدي كل خطوة مهمتها، وتعلّم نفسها منتهية، وترسل الرسالة إلى الخطوة التالية في القسيمة. ولا يوجد منسّق مركزي يراقب سفر الرسالة: الخطة تسافر مع الرسالة.

## أسماء أخرى

خط السير (Itinerary). ويسمّي MassTransit مثلًا القائمة المخططة من الأنشطة خط السير وسجل المنتهية منها سجل الأنشطة.

## الغرض

توجيه رسالة عبر تسلسل من خطوات المعالجة غير معروف حين تصمم النظام وقد يختلف لكل رسالة، دون تثبيت التسلسل في الخطوات ودون مكوّن مركزي يجب أن يبقى مشاركًا طوال الرحلة.

## المشكلة

تخيّل خط استقبال الطلبات لشركة تبيع قطعًا صناعية. يحتاج كل طلب تحققًا وتسعيرًا. وما بعد ذلك يعتمد:

- تحتاج طلبات العملاء الجدد فحص احتيال.
- تحتاج الطلبات المشحونة إلى الخارج فحص امتثال للتصدير، ويحتاج بعضها أيضًا إعلان بضائع خطرة.
- يحتاج عملاء الأعمال بشروط ائتمان فحص حد ائتمان؛ ولا يحتاجه عملاء البطاقات.
- تريد بضعة حسابات كبيرة قائمة تعبئة مخصصة تُولَّد قبل أن يرى المستودع الطلب.

تستطيع بناء هذا سلسلةً ثابتة واحدة يفحص فيها كل خطوة الطلب ويقرر هل تنطبق. وينجح ذلك حتى تلاحظ أن كل خطوة تحتوي الآن منطق توجيه لا علاقة له بمهمتها، وأن فريق الامتثال لا يستطيع إضافة فحص جديد دون مس خدمة الاحتيال. وتستطيع ربط الخطوات بمكونات [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/) بينها، لكن معرفة التوجيه حينها مبعثرة عبر اثني عشر موجّهًا، ولا يستطيع أحد الإجابة عن «بأي الخطوات سيمر هذا الطلب؟» دون تتبعها كلها.

ما تريده تقرير المسار مرة واحدة، في مكان واحد، من الحقائق التي لديك عند الاستقبال، ثم ترك الخطوات بسيطة: أدِّ العمل، ومرّره.

## السياق والقوى المؤثرة

- **يتنوع التسلسل لكل رسالة.** تعتمد مجموعة الخطوات المنطبقة على محتوى الرسالة، وتتضاعف التركيبات سريعًا.
- **ينبغي ألا تعرف الخطوات بعضها.** فحص الاحتيال الذي يعرف أن الخطوة التالية فحص الامتثال لا يمكن إعادة استخدامه في تدفق آخر.
- **ينبغي أن يكون المسار ظاهرًا.** يريد المشغلون والمدققون أن يروا، لأي رسالة، أي الخطوات خُطط لها وأيها عملت.
- **للتنسيق المركزي كلفة.** المنسّق الذي تعود إليه كل رسالة بعد كل خطوة يضيف قفزة، وعنق زجاجة، ومكوّنًا ذا حالة للتشغيل.
- **أغلب المسارات خطية.** في تدفقات استقبال وإثراء كثيرة، تعمل الخطوات واحدة تلو الأخرى، ويمكن اتخاذ القرار بأي الخطوات تنطبق مقدمًا.
- **تخفق الأمور في المنتصف.** قد تعلق رسالة في الخطوة الثالثة من خمس، ويجب أن يلاحظ أحد ويقرر ما يحدث بعد ذلك.

## الحل

عند نقطة الدخول، يحسب مكوّن خط السير للرسالة ويرفقه قسيمة توجيه. وتُلف كل خطوة معالجة بقطعة صغيرة من شيفرة عامة تقرأ القسيمة، وتشغّل الخطوة، وتسجّل الخطوة منتهية، وتحوّل الرسالة إلى عنوان الخطوة التالية. وحين تفرغ القسيمة، يرسل آخر غلاف الرسالة إلى وجهة نهائية.

المشاركون:

- **باني القسيمة**: يفحص الرسالة الواردة ويكتب خط السير. وهو المكان الوحيد الذي يعرف قواعد التوجيه.
- **قسيمة التوجيه**: قائمة مرتبة من عناوين الخطوات (أسماء طوابير، أو مواضيع، أو URI نقاط نهاية)، كثيرًا ما تقترن بسجل للخطوات المنتهية ونتائجها.
- **خطوات المعالجة**: مكونات عادية تحوّل الرسالة، أو تتحقق منها، أو تتصرف عليها. ولا تعرف شيئًا عن التوجيه.
- **موجّه القسيمة**: الغلاف العام حول كل خطوة الذي يقرأ القسيمة ويحوّل الرسالة. وهو الشيفرة نفسها لكل خطوة.
- **الوجهة النهائية**: حيث تذهب الرسالة حين تُستنفد القسيمة، كثيرًا ما تُعطى في القسيمة نفسها.

يقع النمط بين جارين. تقرر سلسلة [الأنابيب والمرشحات](../الأنابيب-والمرشحات/) ثابتة المسار وقت التصميم. ويقرر [مدير العمليات](../مدير-العمليات/) كل خطوة تالية وقت التشغيل، بعد رؤية النتيجة السابقة، من مكان مركزي يحفظ الحالة. وتقرر قسيمة التوجيه وقت التشغيل، مرة واحدة، ثم تتنحى. ولأن القسيمة مجرد بيانات في الرسالة، تعطيك أيضًا [تاريخ الرسالة](../تاريخ-الرسالة/) طبيعيًا: الجزء المنتهي من القسيمة يسجّل أين كانت الرسالة.

## البنية

```mermaid
flowchart LR
    In[Incoming order] --> Builder[Slip builder]
    Builder -->|"slip: fraud, credit, pricing"| Fraud[Fraud screen]
    Fraud -->|"slip: credit, pricing"| Credit[Credit check]
    Credit -->|"slip: pricing"| Pricing[Pricing]
    Pricing -->|"slip: empty"| Out[Fulfillment queue]
    Builder -.->|"other order: compliance, pricing"| Compliance[Export compliance]
    Compliance -.-> Pricing
```

يرفق باني القسيمة خط سير مختلفًا بكل طلب. ويبيّن المسار المتصل طلبًا محليًا بشروط ائتمان؛ ويبيّن المسار المنقط طلبًا دوليًا ببطاقة. وترى كل خطوة القسيمة المتبقية فقط، وتؤدي عملها، وتحوّل الرسالة. ولا يقرر أي مكوّن غير الباني المسار أبدًا، ولا تسمّي أي خطوة خطوة أخرى أبدًا.

## مثال

يُبقي المثال شيفرة الخطوات خالية من التوجيه. وتقف واجهة `Transport` مكان عميل الطوابير لديك (Amazon SQS، أو RabbitMQ، أو Azure Service Bus، أو أي شيء يستطيع الإرسال إلى عنوان مسمى).

```typescript
interface Transport {
  send(address: string, message: SlipMessage<unknown>): Promise<void>;
  subscribe(address: string, handler: (message: SlipMessage<unknown>) => Promise<void>): void;
}

interface CompletedStep {
  step: string;
  completedAt: string;
  note?: string;
}

interface RoutingSlip {
  itinerary: string[];        // remaining step addresses, in order
  completed: CompletedStep[]; // what has run so far
  finalDestination: string;
  faultAddress: string;
}

interface SlipMessage<T> {
  messageId: string;
  correlationId: string;
  slip: RoutingSlip;
  body: T;
}

interface Order {
  orderId: string;
  customerId: string;
  isNewCustomer: boolean;
  paymentTerms: "card" | "net30";
  shipToCountry: string;
  hazardousSkus: string[];
  lines: { sku: string; quantity: number }[];
  priceCents?: number;
}
```

باني القسيمة المكان الوحيد الذي يعرف القواعد. وإضافة خطوة لسوق جديد تعني تحرير هذه الدالة الواحدة:

```typescript
const HOME_COUNTRY = "US";

function planItinerary(order: Order): string[] {
  const steps = ["order.validate"];
  if (order.isNewCustomer) steps.push("order.fraud-screen");
  if (order.paymentTerms === "net30") steps.push("order.credit-check");
  if (order.shipToCountry !== HOME_COUNTRY) {
    steps.push("order.export-compliance");
    if (order.hazardousSkus.length > 0) steps.push("order.dangerous-goods");
  }
  steps.push("order.pricing");
  return steps;
}

async function acceptOrder(transport: Transport, order: Order): Promise<void> {
  const itinerary = planItinerary(order);
  const [first, ...rest] = itinerary;
  const message: SlipMessage<Order> = {
    messageId: crypto.randomUUID(),
    correlationId: order.orderId,
    slip: { itinerary: rest, completed: [], finalDestination: "fulfillment.orders", faultAddress: "order.faults" },
    body: order,
  };
  await transport.send(first, message);
}
```

تُلف كل خطوة بالموجّه العام نفسه. وتتلقى دالة الخطوة جسمًا وتعيد جسمًا (ربما متغيرًا). ولا ترى القسيمة أبدًا:

```typescript
type StepResult<T> = { body: T; note?: string };
type Step<T> = (body: T) => Promise<StepResult<T>>;

class StepRejectedError extends Error {
  constructor(public readonly reason: string) {
    super(reason);
    this.name = "StepRejectedError";
  }
}

function runOnSlip<T>(transport: Transport, address: string, step: Step<T>): void {
  transport.subscribe(address, async (raw) => {
    const message = raw as SlipMessage<T>;
    try {
      const { body, note } = await step(message.body);
      const [next, ...remaining] = message.slip.itinerary;
      const forwarded: SlipMessage<T> = {
        ...message,
        messageId: crypto.randomUUID(),
        body,
        slip: {
          ...message.slip,
          itinerary: remaining,
          completed: [...message.slip.completed, { step: address, completedAt: new Date().toISOString(), note }],
        },
      };
      await transport.send(next ?? message.slip.finalDestination, forwarded);
    } catch (error) {
      if (!(error instanceof StepRejectedError)) throw error; // let the transport redeliver transient failures
      await transport.send(message.slip.faultAddress, {
        ...message,
        slip: { ...message.slip, completed: [...message.slip.completed, { step: address, completedAt: new Date().toISOString(), note: error.reason }] },
      });
    }
  });
}
```

صار توصيل الخطوات الآن غير مثير، وهذه هي النقطة:

```typescript
declare const transport: Transport;
declare function creditAvailableCents(customerId: string): Promise<number>;
declare function priceLines(lines: Order["lines"]): Promise<number>;

runOnSlip<Order>(transport, "order.credit-check", async (order) => {
  const available = await creditAvailableCents(order.customerId);
  const estimate = await priceLines(order.lines);
  if (estimate > available) throw new StepRejectedError(`credit limit exceeded by ${estimate - available} cents`);
  return { body: order, note: `credit ok, headroom ${available - estimate} cents` };
});

runOnSlip<Order>(transport, "order.pricing", async (order) => ({
  body: { ...order, priceCents: await priceLines(order.lines) },
}));
```

ثلاثة تفاصيل مهمة. يُعاد رمي الأخطاء العابرة حتى يعيد النقل تسليم الرسالة إلى الخطوة نفسها، ما يعني أن الخطوات يجب أن تكون [متساوية القوى](https://en.wikipedia.org/wiki/Idempotence) (انظر [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/)). وتذهب الرفضات العملية إلى عنوان أعطال بالقسيمة سليمة، حتى يستطيع مشغّل رؤية إلى أين وصل الطلب بالضبط. وتعطي القائمة المنتهية كل طلب [سجل تدقيق](https://en.wikipedia.org/wiki/Audit_trail) مجانًا.

## متى تستخدمه

- حين تحتاج كل رسالة تسلسلًا مختلفًا خطيًا في الغالب من الخطوات، وتستطيع تقرير ذلك التسلسل من الرسالة عند الاستقبال.
- حين تريد أن تكون خطوات المعالجة لبنات بناء قابلة لإعادة الاستخدام لا تعرف شيئًا عن التدفقات التي تشارك فيها.
- حين تريد تجنب منسّق مركزي ذي حالة لتدفقات لا تحتاجه.
- حين يحتاج المدققون أو المشغلون رؤية المسار المخطط وتقدم كل رسالة من الرسالة نفسها.
- حين تُضاف خطوات جديدة كثيرًا، وتريد أن يمس التغيير دالة توجيه واحدة إضافة إلى الخطوة الجديدة.

## متى لا تستخدمه

- حين تعتمد الخطوة التالية على نتيجة السابقة (اعتمد أو ارفض، أعد المحاولة أو صعّد). فاستخدم [مدير العمليات](../مدير-العمليات/)، الذي يرى كل نتيجة ويقرر.
- حين ينبغي أن تعمل الخطوات بالتوازي. فالقسيمة تسلسل؛ وللتفريع، استخدم [قائمة المستلمين](../قائمة-المستلمين/) أو [التوزيع والتجميع](../التوزيع-والتجميع/).
- حين يكون المسار نفسه لكل رسالة. فسلسلة [الأنابيب والمرشحات](../الأنابيب-والمرشحات/) ثابتة أبسط.
- حين يحتاج التدفق انتظارات طويلة، أو مؤقتات، أو موافقة بشرية. فتلك تحتاج حالة دائمة في مكان آخر غير الرسائل الجارية.
- حين تملك عدة فرق الخطوات ولا تستطيع الاتفاق على صيغة قسيمة مشتركة ومكتبة غلاف. فالنمط يعتمد على احترام كل خطوة للقسيمة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعيش منطق التوجيه في مكان واحد، باني القسيمة | يُثبَّت المسار عند الاستقبال ولا يستطيع التفاعل مع النتائج الوسيطة |
| تبقى الخطوات بسيطة، وقابلة لإعادة الاستخدام، وغير مدركة لبعضها | يجب أن تشغّل كل خطوة غلاف معالجة القسيمة نفسه |
| لا منسّق مركزي للتوسيع، أو التشغيل، أو الإبقاء متاحًا | لا مكان واحد يعرف أين كل الرسائل الجارية |
| تحمل الرسالة خطتها وتاريخها | تكبر الرسائل، وتصبح ترويسة القسيمة جزءًا من عقدك |
| سهولة إضافة خطوات لحالات جديدة | معالجة الإخفاقات والتعويض مبعثرة عبر الخطوات |

التوتر المحوري بين اللامركزية والتحكم. تزيل قسيمة التوجيه المنسّق وتُبقي الخطوات جاهلة بالتدفق، وهذا ممتاز للإنتاجية وإعادة الاستخدام. والثمن أنه حالما تغادر رسالة الباني، لا أحد يقودها. فإن احتاج تدفق قرارات على الطريق، أو انتظارات، أو مالكًا واضحًا يلاحظ الرسائل العالقة، فأنت تصف مدير عمليات، ومط القسيمة لتؤدي ذلك العمل سيؤلم.

## ملاحظات التنفيذ

- **ضع القسيمة في الترويسات حين تستطيع.** يُبقي ذلك بيانات التوجيه الوصفية منفصلة عن بيانات العمل. و[غلاف المظروف](../غلاف-المظروف/) مأوى طبيعي لها.
- **أعطِ صيغة القسيمة إصدارًا.** تعتمد عليها كل خطوة. أضف حقل إصدار من اليوم الأول.
- **راقب الرسائل العالقة.** لأن لا منسّق يتتبع التقدم، أصدر مقياسًا أو حدثًا عند كل خطوة بمعرّف الارتباط، ونبّه على الطلبات التي لم تصل إلى الوجهة النهائية قبل موعد نهائي.
- **اسمح بتفرع خفيف بحذر.** تتيح بعض التنفيذات لخطوة إدراج خطوات إضافية في القسيمة المتبقية (مثل فحص احتيال يضيف مراجعة يدوية). وهذا مفيد، لكن كل قاعدة من هذا النوع تعيد منطق التوجيه إلى الخطوات.
- **التعويض ممكن.** تسجّل قسائم التوجيه في MassTransit (ميزة «Courier» لديه) بيانات تعويض لكل نشاط منتهٍ وتشغّل التعويضات بترتيب عكسي حين يُخفق نشاط لاحق، ما يحوّل القسيمة إلى [الملحمة](../الملحمة/) لامركزية.
- **اختبر الباني دالةً نقية.** تأخذ `planItinerary` طلبًا وتعيد قائمة؛ وتغطي الاختبارات الموجهة بالجداول كل تركيبة برخص.

## استخدامات معروفة

- يوفر Apache Camel Routing Slip EIP يقرأ قائمة نقاط النهاية من ترويسة رسالة.
- ينفذ MassTransit (لـ.NET) قسائم التوجيه بأنشطة، وسجل أنشطة، وتعويض.
- يدعم Spring Integration ترويسة قسيمة توجيه تدرج القنوات التي ينبغي أن تمر بها رسالة.
- قسائم التوجيه الورقية على البريد الداخلي ومجلدات المستندات، التي أعطت النمط اسمه.

## أنماط ذات صلة

- [مدير العمليات](../مدير-العمليات/): البديل المركزي الذي يقرر كل خطوة بعد رؤية النتيجة السابقة.
- [الموجّه الديناميكي](../الموجّه-الديناميكي/): طريقة أخرى لاختيار الوجهات وقت التشغيل، من موجّه يتعلم قواعده من المستلمين.
- [قائمة المستلمين](../قائمة-المستلمين/): ترسل رسالة واحدة إلى عدة وجهات في آن؛ وترسلها قسيمة التوجيه إلى عدة وجهات واحدة تلو الأخرى.
- [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/): يوجّه قفزة واحدة بالمحتوى؛ وتقرر القسيمة كل القفزات مقدمًا.
- [الأنابيب والمرشحات](../الأنابيب-والمرشحات/): السلف ثابت المسار للنمط.
- [الملحمة](../الملحمة/): قسيمة توجيه ببيانات تعويض لكل خطوة طريقة لتنفيذ ملحمة مصممة رقصيًا.
- [تاريخ الرسالة](../تاريخ-الرسالة/): الجزء المنتهي من القسيمة يعمل أيضًا تاريخًا للرسالة.
- [غلاف المظروف](../غلاف-المظروف/): مكان شائع لحمل القسيمة بجانب الحمولة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. مدخل الفهرس الأصلي لقسيمة التوجيه. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Routing Slip»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/RoutingTable.html>
- توثيق Apache Camel، «Routing Slip». <https://camel.apache.org/components/latest/eips/routingSlip-eip.html>
- توثيق MassTransit، «Routing Slips». <https://masstransit.io/documentation/concepts/routing-slips>
- مرجع Spring Integration، «Routing Slip». <https://docs.spring.io/spring-integration/reference/router/routing-slip.html>
- Hector Garcia-Molina وKenneth Salem، «Sagas»، وقائع مؤتمر ACM SIGMOD الدولي لإدارة البيانات 1987، 1987. <https://doi.org/10.1145/38713.38742>
- Microsoft، «Saga distributed transactions pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- ويكيبيديا، «Enterprise Integration Patterns». <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
