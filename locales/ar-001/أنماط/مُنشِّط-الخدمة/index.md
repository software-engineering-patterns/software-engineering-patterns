---
title: مُنشِّط الخدمة
slug: مُنشِّط-الخدمة
category: enterprise-integration
kind: pattern
summary: نقطة نهاية مراسلة رقيقة تتلقى رسالة، وتحوّلها إلى استدعاء عادي على خدمة تطبيق، وترسل أي نتيجة عائدةً ردًا.
aliases:
  - مُفعِّل الخدمة
  - Service Activator
tags:
  - messaging
  - endpoints
  - integration
  - decoupling
related:
  - بوابة-المراسلة
  - محوّل-القناة
  - المستهلك-الموجّه-بالأحداث
  - الطلب-والرد
  - رسالة-الأمر
  - طبقة-الخدمة
  - قناة-الرسائل-غير-الصالحة
  - عنوان-الرد
---
# مُنشِّط الخدمة

## ملخص

يصل مُفعِّل الخدمة قناة رسائل بخدمة تطبيق عادية. يتلقى رسالة، ويستخرج البيانات، ويستدعي الخدمة بالطريقة نفسها التي يستدعيها بها أي عميل آخر، وإن أعاد الاستدعاء شيئًا، يحزم النتيجة رسالةَ رد. ولا تعرف الخدمة نفسها أبدًا أنها استُدعيت عبر المراسلة، فتستطيع الشيفرة نفسها خدمة طلبات HTTP، ومهام الدفعات، والاختبارات، والطوابير.

## الغرض

تمكين تطبيق من كشف خدمة لعملاء المراسلة دون وضع أي شيفرة مراسلة داخل الخدمة، حتى يمكن استدعاء الخدمة بتزامن، أو بلا تزامن، أو من تقنيات مراسلة مختلفة.

## المشكلة

لدى فريق المخزون طريقة `InventoryService.reserve(sku, quantity, orderId)` مختبرة جيدًا. وتستدعيها الواجهة عبر HTTP. والآن يحتاج خط معالجة الطلبات، الذي يعمل على وسيط رسائل، حجز المخزون بلا تزامن، ويريد نظام مستودع إرسال أوامر الحجز عبر طابور مختلف بظرف مختلف قليلًا.

الاختصار المغري أن تجعل `InventoryService` تقرأ من الطابور بنفسها: تشترك في المُنشئ، وتحلل JSON في الطريقة، وتُقرّ في النهاية. وفي غضون شهر صارت الخدمة تحتوي استيرادات وسيط، وأعلام إعادة محاولة، وأسماء طوابير ردود ممزوجة بمنطق العمل. وتحتاج اختبارات الوحدة وسيطًا مزيفًا. ويبدأ مسار HTTP يحمل حقولًا لا معنى لها إلا للرسائل. وحين يصل تكامل المستودع بصيغة رسائله الخاصة، فإما تكرر طريقة العمل أو تعلّمها ظرفًا ثانيًا.

الحاجة الحقيقية أضيق: يجب أن يقع شيء ما بين القناة والخدمة، ويملك كل شاغل مراسلة، ويترك الخدمة استدعاء طريقة عاديًا.

## السياق والقوى المؤثرة

- **ينبغي أن يكون منطق العمل غير مرتبط بالنقل.** الخدمة التي لا تعمل إلا حين تُستدعى من طابور أصعب اختبارًا وإعادة استخدام.
- **للمراسلة شواغلها.** فك التسلسل، ومعالجة الترويسات، والإقرار، وعنونة الردود، والارتباط، وتوجيه الأخطاء، والمعاملات كلها تحتاج مأوى.
- **خدمة واحدة، ونقاط دخول كثيرة.** قد تُستدعى العملية نفسها عبر HTTP، ومُجدول، وعدة قنوات بصيغ رسائل مختلفة.
- **خدمات متزامنة، ومستدعون لا تزامنيون.** قد تكون الخدمة استدعاء طريقة محليًا سريعًا؛ وقد يكون المستدعي في قارة أخرى ويتوقع إجابة بعد دقائق.
- **للأخطاء معانٍ مختلفة.** الرسالة المشوهة ليست كالرفض في العمل، ولا أيٌّ منهما كعطل قاعدة بيانات عابر.
- **الرقة جيدة، والخفاء خطر.** يوفّر المُفعِّل العام جدًا القائم على الانعكاس شيفرةً لكنه يخفي أي الرسائل تستدعي أي الطرق.

## الحل

ضع مُفعِّل خدمة بين القناة والخدمة. والمُفعِّل [نقطة نهاية الرسائل](../نقطة-نهاية-الرسائل/) يؤدي أربع مهام:

1. **يتلقى** رسالة من القناة، بوصفه [المستهلك الموجّه بالأحداث](../المستهلك-الموجّه-بالأحداث/) أو [المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/).
2. **يترجم** الرسالة إلى معاملات الخدمة، متحققًا من البنية والأنواع.
3. **يستدعي** الخدمة كأي عميل آخر، عادةً طريقة على كائن [طبقة الخدمة](../طبقة-الخدمة/).
4. **يرد**، للتفاعلات ثنائية الاتجاه، بلف قيمة الإرجاع في رسالة رد، وإرسالها إلى [عنوان الرد](../عنوان-الرد/) الطلب، ونسخ [معرّف الارتباط](../معرّف-الارتباط/) الطلب.

المشاركون:

- **قناة الطلبات**: حيث يرسل المستدعون [رسالة الأمر](../رسالة-الأمر/) أو المستندات.
- **مُفعِّل الخدمة**: يملك كل تفاصيل المراسلة، بما في ذلك الإقرار وتوجيه الأخطاء.
- **الخدمة**: شيفرة تطبيق عادية بلا تبعيات مراسلة.
- **قناة الردود** (اختيارية): حيث تذهب النتائج، يختارها الطلب.
- **قناة الرسائل غير الصالحة**: حيث يرسل المُفعِّل الرسائل التي لا يستطيع تفسيرها.

يمكن ربط المُفعِّل بعملية واحدة ربطًا ثابتًا أو التوزيع بنوع رسالة أو ترويسة على عدة عمليات. ويلاحظ Hohpe وWoolf أنه قد يكون أحادي الاتجاه (أرسل وانسَ) أو ثنائي الاتجاه ([الطلب والرد](../الطلب-والرد/)).

## البنية

```mermaid
flowchart LR
    C[Client] -->|ReserveStock command| Q[(inventory.commands)]
    Q --> A[Service Activator]
    A -->|reserve sku, qty, orderId| S[InventoryService]
    S -->|Reservation| A
    A -->|reply + correlation id| RQ[(reply channel from message)]
    A -->|unparseable| IQ[(invalid messages)]
    H[HTTP controller] -->|same call| S
```

يرسل العميل أمرًا إلى قناة الطلبات ويسمّي قناة رد في ترويسة. ويستهلكه المُفعِّل، ويتحقق من الحمولة، ويستدعي `InventoryService`. ويلف النتيجة في رد، وينسخ معرّف الارتباط، ويرسله حيث طلب الطلب. وتذهب الرسائل المشوهة إلى قناة الرسائل غير الصالحة. ولاحظ متحكم HTTP على الجانب: يستدعي طريقة الخدمة نفسها تمامًا، وهذه هي الغاية كلها.

## مثال

الخدمة TypeScript عادية ولا تعرف شيئًا عن الرسائل.

```typescript
export class InsufficientStockError extends Error {
  constructor(public readonly sku: string, public readonly available: number) {
    super(`Only ${available} units of ${sku} available`);
    this.name = "InsufficientStockError";
  }
}

export interface Reservation {
  reservationId: string;
  sku: string;
  quantity: number;
  expiresAt: string;
}

export interface InventoryService {
  reserve(sku: string, quantity: number, orderId: string): Promise<Reservation>;
}
```

يملك المُفعِّل التحليل، والتوزيع، والردود، وتوجيه الأخطاء. وعميل الوسيط واجهة صغيرة حتى لا يرتبط المثال بمنتج واحد.

```typescript
interface Message {
  id: string;
  headers: Record<string, string | undefined>;
  body: string;
}

interface Broker {
  consume(queue: string, handler: (m: Message) => Promise<void>): void;
  send(queue: string, message: Omit<Message, "id">): Promise<void>;
}

interface ReserveStockCommand {
  sku: string;
  quantity: number;
  orderId: string;
}

function parseReserveStock(body: string): ReserveStockCommand {
  const data: unknown = JSON.parse(body);
  if (typeof data !== "object" || data === null) throw new TypeError("Body must be an object");
  const { sku, quantity, orderId } = data as Record<string, unknown>;
  if (typeof sku !== "string" || typeof orderId !== "string") throw new TypeError("sku and orderId are required");
  if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity <= 0) {
    throw new TypeError("quantity must be a positive integer");
  }
  return { sku, quantity, orderId };
}

export class ReserveStockActivator {
  constructor(
    private readonly broker: Broker,
    private readonly inventory: InventoryService,
    private readonly invalidChannel = "inventory.invalid",
  ) {}

  start(requestQueue: string): void {
    this.broker.consume(requestQueue, (message) => this.handle(message));
  }

  private async handle(message: Message): Promise<void> {
    let command: ReserveStockCommand;
    try {
      command = parseReserveStock(message.body);
    } catch (error) {
      await this.broker.send(this.invalidChannel, {
        headers: { ...message.headers, "x-invalid-reason": String(error), "x-original-id": message.id },
        body: message.body,
      });
      return; // consumed: retrying a malformed message will never help
    }

    const replyTo = message.headers["reply-to"];
    const correlationId = message.headers["correlation-id"] ?? message.id;

    try {
      const reservation = await this.inventory.reserve(command.sku, command.quantity, command.orderId);
      if (replyTo) await this.reply(replyTo, correlationId, "StockReserved", reservation);
    } catch (error) {
      if (error instanceof InsufficientStockError) {
        // A business outcome, not a failure: tell the caller.
        if (replyTo) {
          await this.reply(replyTo, correlationId, "StockUnavailable", {
            sku: error.sku,
            available: error.available,
            orderId: command.orderId,
          });
        }
        return;
      }
      throw error; // infrastructure failure: let the broker redeliver
    }
  }

  private reply(queue: string, correlationId: string, type: string, payload: unknown): Promise<void> {
    return this.broker.send(queue, {
      headers: { "correlation-id": correlationId, "message-type": type, "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  }
}

declare const broker: Broker;
declare const inventoryService: InventoryService;

new ReserveStockActivator(broker, inventoryService).start("inventory.commands");
```

يفرز المُفعِّل النتائج في ثلاث سلال. الرسالة المشوهة تذهب إلى [قناة الرسائل غير الصالحة](../قناة-الرسائل-غير-الصالحة/) وتُستهلك، لأن إعادة تسليمها لن تساعد أبدًا. والرفض في العمل، أي نقص المخزون، يصبح ردًا عاديًا يستطيع خط معالجة الطلبات التصرف بناءً عليه. وأي شيء آخر يُعاد رميه حتى يعيد الوسيط تسليمه، وبعد محاولات كافية، ينقله إلى [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/). ولأن إعادة التسليم ممكنة، ينبغي أن تُفهرس `reserve` بـ`orderId` حتى يعيد التسليم الثاني الحجز الموجود؛ انظر [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/).

لا يحتاج اختبار الخدمة وسيطًا إطلاقًا. ولا يحتاج اختبار المُفعِّل إلا `Broker` مزيفًا و`InventoryService` كعبًا.

## متى تستخدمه

- حين لديك خدمة موجودة، كثيرًا في [طبقة الخدمة](../طبقة-الخدمة/)، يجب أن تكون قابلة للوصول أيضًا عبر المراسلة.
- حين تُستدعى العملية نفسها من عدة وسائل نقل أو صيغ رسائل وتريد تنفيذًا واحدًا لمنطق العمل.
- حين تريد شواغل المراسلة (الإقرار، والردود، والارتباط، وقنوات الأخطاء) في مكان واحد قابل للاختبار.
- حين تخطط لتبديل الوسطاء أو تشغيل الخدمة في نموذج استضافة مختلف لاحقًا، مثل دالة بلا خوادم يطلقها طابور.
- حين يحتاج المستهلكون وصولًا لا تزامنيًا إلى خدمة متزامنة داخليًا.

## متى لا تستخدمه

- حين يكون التطبيق الذي تحتاج وصله نظامًا من طرف ثالث لا تستطيع تغيير شيفرته. فذلك يتطلب [محوّل القناة](../محوّل-القناة/)، الذي يصل الواجهة البرمجية الموجودة لتطبيق، أو ملفاته، أو قاعدة بياناته بنظام المراسلة.
- حين يكون تطبيقك هو المستدعي، يرسل الطلبات إلى الخارج عبر المراسلة. فتلك [بوابة المراسلة](../بوابة-المراسلة/)، الصورة المرآوية للمُفعِّل.
- حين يكون المعالج سباكة مراسلة خالصة بلا خدمة قابلة لإعادة الاستخدام خلفه، مثل خطوة [مترجم الرسائل](../مترجم-الرسائل/) في خط معالجة. فطبقة خدمة منفصلة ستكون مراسم بلا داعٍ.
- حين يتيح مُفعِّل عام مقاد بالانعكاس لأي رسالة استدعاء أي طريقة. فذلك يحوّل الطابور إلى سطح استدعاء إجراءات بعيدة بلا عقد؛ فضّل الربط الصريح.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يُبقي شيفرة العمل خالية من تبعيات المراسلة | طبقة إضافية لكل عملية للكتابة والصيانة |
| يتيح لخدمة واحدة خدمة HTTP، والطوابير، ومستدعي الدفعات | سهل التمييع: تراكم المُفعِّلات قواعد عمل مع الوقت |
| يركّز الإقرار، والردود، وتوجيه الأخطاء | تخفي المُفعِّلات العامة القائمة على الانعكاس أي الرسائل تستدعي ماذا |
| يجعل الخدمة والمُفعِّل كليهما سهلي الاختبار وحدويًا | قد يشجع التوقيع المتزامن للخدمة رسائل ثرثارة دقيقة الحبيبات |
| يسهّل ترحيلات الوسطاء | يجب ربط الأخطاء بعناية بين الاستثناءات والرسائل |

التوتر المحوري بين الرقة والمسؤولية. ينبغي أن يكون المُفعِّل رقيقًا قدر الإمكان حتى يعيش سلوك العمل في الخدمة وتتشاركه كل نقطة دخول. ومع ذلك فهو أيضًا المكان الوحيد الذي يستطيع تمييز رسالة مشوهة عن رفض في العمل عن عطل عابر، والخطأ في ذلك التصنيف يسبب إما رسائل ضائعة أو إعادة تسليم لا تنتهي. أبقِ قرارات العمل في الخدمة وقرارات المراسلة في المُفعِّل؛ وإن وجدت نفسك تكتب `if` عن حالة العميل داخل المُفعِّل، فانقلها.

## ملاحظات التنفيذ

- **اربط الأخطاء عمدًا.** قرّر أي الاستثناءات تصبح ردودًا، وأيها يذهب إلى قناة الرسائل غير الصالحة، وأيها يطلق إعادة التسليم. اكتب ذلك الربط واختبره.
- **انتبه للمعاملات.** إن كتبت الخدمة في قاعدة بيانات وأقرّ المُفعِّل بالرسالة، ففكّر في [العميل المعاملاتي](../العميل-المعاملاتي/) أو خدمة متساوية القوى حتى لا يطبّق انهيار بينهما العمل مرتين.
- **مرّر السياق صراحة.** ينبغي أن تنتقل معرّفات الارتباط، ومعرّفات المستأجرين، وترويسات التتبع من ترويسات الرسالة إلى الخدمة عبر كائن سياق صريح، لا عبر متغيرات عامة.
- **توسّع بالمستهلكين.** تشغيل عدة نسخ مُفعِّل على طابور واحد يعطيك [المستهلكون المتنافسون](../المستهلكون-المتنافسون/) مجانًا، ما دامت الخدمة تتحمل التزامن.
- **المنصات بلا خوادم مُفعِّلات.** تنفذ الدوال التي تطلقها الطوابير، مثل AWS Lambda مع Amazon SQS أو Azure Functions بمطلق Service Bus، نصف الاستلام؛ وينبغي أن يظل جسم دالتك يفوّض إلى خدمة عادية.
- **أبقِ عقد الرسالة منفصلًا.** عرّف `ReserveStockCommand` مخطط رسالة، متميزًا عن معاملات طريقة الخدمة، حتى يتطور كلٌّ وحده.

## استخدامات معروفة

- يستدعي توصيف `@ServiceActivator` وعنصر `<service-activator>` في Spring Integration طريقة حبة لكل رسالة ويرسلان قيم الإرجاع غير الفارغة إلى قناة الخرج أو الرد.
- يوثّق Apache Camel الـService Activator EIP، المنفَّذ بالتوجيه إلى حبة أو معالِج.
- تتلقى [الحبوب المقادة بالرسائل](https://en.wikipedia.org/wiki/Message-driven_bean) في Jakarta EE (سابقًا Java EE) الرسائل وتفوّض عادةً إلى حبوب جلسة تحمل منطق العمل.
- تسلّم ربطات مصادر أحداث AWS Lambda لـAmazon SQS ومطلقات Service Bus في Azure Functions الرسائل إلى دالة تستدعي شيفرة التطبيق.

## أنماط ذات صلة

- [بوابة المراسلة](../بوابة-المراسلة/): الصورة المرآوية الصادرة؛ تخفي المراسلة عن الشيفرة التي ترسل الطلبات، بينما يخفيها المُفعِّل عن الشيفرة التي تتلقاها.
- [محوّل القناة](../محوّل-القناة/): يصل تطبيقًا لا تتحكم فيه بقناة؛ ويصل المُفعِّل خدمة تتحكم فيها.
- [المستهلك الموجّه بالأحداث](../المستهلك-الموجّه-بالأحداث/) و[المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/): الطريقتان اللتان يستطيع المُفعِّل تلقي الرسائل بهما.
- [الطلب والرد](../الطلب-والرد/)، و[عنوان الرد](../عنوان-الرد/)، و[معرّف الارتباط](../معرّف-الارتباط/): الأعراف التي يتبعها المُفعِّل ثنائي الاتجاه حين يرد.
- [رسالة الأمر](../رسالة-الأمر/): النوع المعتاد من الرسائل الذي يحوّله المُفعِّل إلى استدعاء طريقة.
- [طبقة الخدمة](../طبقة-الخدمة/): الهدف المعتاد لاستدعاء المُفعِّل.
- [قناة الرسائل غير الصالحة](../قناة-الرسائل-غير-الصالحة/): حيث يرسل المُفعِّل الرسائل التي لا يستطيع فهمها.
- [مُرسِل الرسائل](../مُرسِل-الرسائل/): يوزّع الرسائل بين عدة مؤدين، قد يكونون هم أنفسهم مُفعِّلات.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. يقدّم الفصل 10، «Messaging Endpoints»، مُفعِّل الخدمة. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Service Activator»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingAdapter.html>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، «Service Layer». <https://martinfowler.com/eaaCatalog/serviceLayer.html>
- توثيق مرجع Spring Integration، «Service Activator». <https://docs.spring.io/spring-integration/reference/service-activator.html>
- توثيق Apache Camel، «Service Activator». <https://camel.apache.org/components/latest/eips/service-activator.html>
- Amazon Web Services، «Using Lambda with Amazon SQS»، دليل مطوري AWS Lambda. <https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html>
- Microsoft، «Azure Service Bus trigger for Azure Functions»، توثيق Azure Functions. <https://learn.microsoft.com/en-us/azure/azure-functions/functions-bindings-service-bus-trigger>
- ويكيبيديا، «Message-driven bean». <https://en.wikipedia.org/wiki/Message-driven_bean>
