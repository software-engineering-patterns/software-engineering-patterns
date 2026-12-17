---
title: غلاف المظروف
slug: غلاف-المظروف
category: enterprise-integration
kind: pattern
summary: لفّ بيانات التطبيق في ظرف يحمل الترويسات، والترميز، والأمان التي تتطلبها البنية التحتية للمراسلة، وفكّه مجددًا قبل أن يراه التطبيق المستقبِل.
aliases:
  - غلاف الظرف
  - الظرف
  - ظرف الرسالة
  - Envelope Wrapper
  - Envelope
  - Message envelope
tags:
  - messaging
  - transformation
  - integration
  - metadata
related:
  - الرسالة
  - مترجم-الرسائل
  - مؤشر-التنسيق
  - محوّل-القناة
  - بوابة-المراسلة
  - إيصال-الاستلام
  - مُثري-المحتوى
  - معرّف-الارتباط
---
# غلاف المظروف

## ملخص

يضع غلاف الظرف رسالة تطبيق داخل ظرف تفهمه البنية التحتية للمراسلة: ترويسات التوجيه، والمعرّفات، والطوابع الزمنية، ونوع المحتوى، وكثيرًا الترميز، أو الضغط، أو التوقيع. ولا تقرأ البنية التحتية إلا الظرف. وعند الطرف الآخر يزيل فاكّ الغلاف الظرف ويسلّم البيانات الأصلية إلى المستقبِل، الذي لا يضطر أبدًا إلى معرفة أن الظرف كان موجودًا.

## أسماء أخرى

الظرف، وظرف الرسالة. ومن الأظرف القياسية المعروفة SOAP Envelope ومواصفة CloudEvents.

## الغرض

تمكين أنظمة لا تعرف شيئًا عن متطلبات البنية التحتية للمراسلة من المشاركة في تبادل رسائل، بإضافة تلك المتطلبات في خطوة لفّ عند الدخول وإزالتها في خطوة فكّ عند الخروج.

## المشكلة

لدى سلسلة بقالة إقليمية نظام إدارة مستودعات كُتب قبل خمس عشرة سنة. كل خمس دقائق يكتب تقرير مستوى مخزون مستندَ JSON صغيرًا. وتحتاج خدمة تجديد مخزون جديدة في المقر الرئيسي تلك التقارير، ولمنصة التكامل في الشركة قواعد لكل رسالة عليها:

- يجب أن تحمل كل رسالة معرّف رسالة فريدًا، ونوعًا، ومصدرًا، وطابعًا زمنيًا، حتى يمكن توجيهها، وإزالة تكرارها، وتدقيقها.
- يجب توقيع الرسائل العابرة من شبكة متجر إلى المقر الرئيسي، حتى يستطيع المستقبِل تمييز تقرير حقيقي من مزوّر.
- يجب تجاهل الرسائل الأقدم من عشر دقائق، لأن مستويات المخزون القديمة تسبب طلبات سيئة.

لا يمكن تغيير نظام المستودع دون تعاقد مع المورّد لا يريد أحد دفع ثمنه. وخدمة التجديد من جهتها ينبغي أن تتعامل مع مستويات المخزون، لا مع التوقيعات وصيغ الترويسات. فإن عالج كل جانب قواعد البنية التحتية بنفسه، يحتاج النظام القديم تغييرات لا يستطيع الحصول عليها وتمتلئ الخدمة الجديدة بشواغل النقل. وحين تغيّر المنصة خوارزمية توقيعها، يتغير كل منتج ومستهلك أيضًا.

## السياق والقوى المؤثرة

- **للبنية التحتية متطلبات لا يكترث بها التطبيق.** ترويسات التوجيه، والمعرّفات، وانتهاء الصلاحية، والتشفير، والتوقيعات.
- **لا يمكن تغيير بعض المشاركين.** تنتج التطبيقات الجاهزة والقديمة ما تنتجه.
- **يريد المستقبِلون بيانات نظيفة.** ينبغي ألا تحلل شيفرة العمل البيانات الوصفية للنقل.
- **للبيانات الوصفية والبيانات مالكون مختلفون.** يملك فريق المنصة الترويسات والأمان؛ وتملك فرق العمل الحمولات.
- **الطبقات تساعد.** أظهرت الشبكات لعقود أن [التغليف](https://en.wikipedia.org/wiki/Encapsulation_(networking)) يتيح لكل طبقة إضافة ترويستها وإزالتها دون فهم الطبقات فوقها أو تحتها.
- **كل لفّ عبء.** بايتات إضافية، ووحدة معالجة للتوقيع أو التشفير، وخطوة تحويل إضافية.

## الحل

ضع لافًّا بين التطبيق المرسل والقناة، وفاكًّا بين القناة والتطبيق المستقبِل. يأخذ اللافّ بيانات التطبيق حمولةً معتمة، ويرمّزها إن لزم، ويضعها داخل ظرف بالترويسات المطلوبة. وقد يشفّر الحمولة أو يوقّعها أيضًا. ويوجّه نظام المراسلة الظرف ويخزّنه بترويساته وحدها. ويتحقق الفاكّ من الظرف ويفك ترميزه ويمرر الحمولة الأصلية إلى المستقبِل.

المشاركون:

- **التطبيق المصدر**: ينتج البيانات بصيغته، غير مدرك للظرف.
- **اللافّ**: يبني الظرف، ويعيّن المعرّفات والطوابع الزمنية، ويرمّز، أو يوقّع، أو يشفّر.
- **الظرف**: ترويسات إضافة إلى جسم يحمل الحمولة. والترويسات ما تقرؤه البنية التحتية.
- **البنية التحتية للمراسلة**: القنوات، والموجّهات، والوسطاء التي تتصرف على الترويسات فقط.
- **الفاكّ**: يتحقق من الظرف (التوقيع، وانتهاء الصلاحية، والإصدار)، ويفك ترميز الحمولة، ويسلّمها.
- **التطبيق الهدف**: يتلقى البيانات الأصلية.

النظام البريدي التشبيه الطبيعي. تضع رسالة في ظرف وتكتب عنوانًا عليه؛ ولا تقرأ الخدمة البريدية إلا الظرف، ويرمي المستلم الظرف. ويمكن أن تتداخل الأظرف أيضًا. فرسالة ملفوفة في ظرف منصتك قد يلفّها مجددًا جسر إلى شبكة شريك، ويفكّها الجسر المطابق على الجانب البعيد.

غلاف الظرف نوع خاص من [مترجم الرسائل](../مترجم-الرسائل/)، لكنه لا يغيّر معنى الحمولة أو شكلها؛ بل يضيف طبقة ويزيلها. وهذا يفصله عن [مُثري المحتوى](../مُثري-المحتوى/)، الذي يضيف بيانات عمل إلى الحمولة نفسها، وعن [مؤشر التنسيق](../مؤشر-التنسيق/)، وهو ترويسة واحدة (كثيرًا داخل ظرف) تقول بأي صيغة الحمولة. وكثيرًا ما يكون [محوّل القناة](../محوّل-القناة/) أو [بوابة المراسلة](../بوابة-المراسلة/) حيث يحدث اللفّ عمليًا.

## البنية

```mermaid
flowchart LR
    WMS[Warehouse system] -->|raw JSON| Wrap[Wrapper]
    Wrap -->|"envelope: id, type, source, time, signature + payload"| Channel[(Message channel)]
    Channel --> Router[Router reads headers]
    Router --> Unwrap[Unwrapper]
    Unwrap -->|raw JSON| Repl[Replenishment service]
```

يصدر نظام المستودع JSON المعتاد. ويضيف اللافّ ترويسات المنصة وتوقيعًا. وكل شيء في المنتصف، بما في ذلك الموجّهات والتدقيق، لا يقرأ إلا الترويسات. ويتحقق الفاكّ من التوقيع وعمر الرسالة، ويزيل الظرف، وتتلقى خدمة التجديد بالضبط JSON الذي كتبه المستودع.

## مثال

يتبع الظرف أدناه شكل CloudEvents (`specversion`، و`id`، و`source`، و`type`، و`time`، و`datacontenttype`)، بسمتي امتداد لانتهاء الصلاحية وتوقيع HMAC. وتُحمل الحمولة مرمزة بـbase64 حتى يغطي التوقيع البايتات الدقيقة التي أنتجها المصدر.

```typescript
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

interface Envelope {
  specversion: "1.0";
  id: string;
  source: string;
  type: string;
  time: string;
  datacontenttype: string;
  expiresat: string;
  correlationid?: string;
  signature: string;     // hex HMAC-SHA256 over headers and payload
  data_base64: string;
}

interface WrapOptions {
  source: string;
  type: string;
  contentType: string;
  ttlMs: number;
  correlationId?: string;
}

class EnvelopeRejectedError extends Error {
  constructor(public readonly reason: "bad-signature" | "expired" | "unsupported-version", public readonly envelopeId: string) {
    super(`envelope ${envelopeId} rejected: ${reason}`);
    this.name = "EnvelopeRejectedError";
  }
}

function signingInput(e: Omit<Envelope, "signature">): string {
  // Fixed field order, so wrapper and unwrapper sign the same string.
  return [e.specversion, e.id, e.source, e.type, e.time, e.datacontenttype, e.expiresat, e.correlationid ?? "", e.data_base64].join("\n");
}

export class EnvelopeWrapper {
  constructor(private readonly signingKey: Buffer, private readonly now: () => Date = () => new Date()) {}

  wrap(payload: Uint8Array, options: WrapOptions): Envelope {
    const time = this.now();
    const unsigned = {
      specversion: "1.0" as const,
      id: randomUUID(),
      source: options.source,
      type: options.type,
      time: time.toISOString(),
      datacontenttype: options.contentType,
      expiresat: new Date(time.getTime() + options.ttlMs).toISOString(),
      correlationid: options.correlationId,
      data_base64: Buffer.from(payload).toString("base64"),
    };
    return { ...unsigned, signature: this.sign(unsigned) };
  }

  unwrap(envelope: Envelope): { payload: Buffer; contentType: string; type: string } {
    if (envelope.specversion !== "1.0") throw new EnvelopeRejectedError("unsupported-version", envelope.id);

    const { signature, ...unsigned } = envelope;
    const expected = Buffer.from(this.sign(unsigned), "hex");
    const actual = Buffer.from(signature, "hex");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      throw new EnvelopeRejectedError("bad-signature", envelope.id);
    }
    if (Date.parse(envelope.expiresat) <= this.now().getTime()) {
      throw new EnvelopeRejectedError("expired", envelope.id);
    }
    return { payload: Buffer.from(envelope.data_base64, "base64"), contentType: envelope.datacontenttype, type: envelope.type };
  }

  private sign(unsigned: Omit<Envelope, "signature">): string {
    return createHmac("sha256", this.signingKey).update(signingInput(unsigned)).digest("hex");
  }
}
```

على جانب المتجر، يلتقط محوّل صغير ملفات النظام القديم ويلفّها. وعلى جانب المقر الرئيسي، يفكّ المستهلك الغلاف قبل أن تعمل أي شيفرة عمل:

```typescript
interface Channel {
  publish(topic: string, envelope: Envelope): Promise<void>;
  consume(topic: string, handler: (envelope: Envelope) => Promise<void>): void;
}

interface StockReport { storeId: string; takenAt: string; levels: { sku: string; onHand: number }[] }

declare const channel: Channel;
declare const signingKey: Buffer;
declare function readNewReportFiles(): AsyncIterable<{ storeId: string; bytes: Uint8Array }>;
declare function planReplenishment(report: StockReport): Promise<void>;
declare function quarantine(envelope: Envelope, reason: string): Promise<void>;

const wrapper = new EnvelopeWrapper(signingKey);

// Store side: the warehouse system is unchanged; the adapter adds the envelope.
for await (const file of readNewReportFiles()) {
  const envelope = wrapper.wrap(file.bytes, {
    source: `urn:store:${file.storeId}:wms`,
    type: "com.example.inventory.stock-report.v1",
    contentType: "application/json",
    ttlMs: 10 * 60_000,
  });
  await channel.publish("inventory.stock-reports", envelope);
}

// Headquarters side: business code sees a StockReport, never an envelope.
channel.consume("inventory.stock-reports", async (envelope) => {
  try {
    const { payload } = wrapper.unwrap(envelope);
    await planReplenishment(JSON.parse(payload.toString("utf8")) as StockReport);
  } catch (error) {
    if (error instanceof EnvelopeRejectedError) return quarantine(envelope, error.reason);
    throw error;
  }
});
```

لم يتغير نظام المستودع، و`planReplenishment` لا فكرة لديها أن التوقيعات أو انتهاء الصلاحية موجودان. وحين تدوّر المنصة المفاتيح أو تبدّل الخوارزميات، لا يتغير إلا اللافّ.

## متى تستخدمه

- حين يجب أن يرسل تطبيق قديم أو جاهز الرسائل أو يتلقاها على بنية تحتية تتطلب ترويسات، أو ترميزًا، أو أمانًا لا يستطيع إنتاجه.
- حين تريد أن تعمل الموجّهات، والتدقيق، والمراقبة من مجموعة قياسية من الترويسات، أيًا كانت صيغة الحمولة.
- حين تعبر الرسائل حد ثقة وتحتاج توقيعًا أو تشفيرًا يُطبق ويُفحص في مكان واحد متسق.
- حين تكون الحمولات ثنائية أو بصيغة لا يستطيع النقل حملها مباشرة، وتحتاج ترميزًا.
- حين تجسر بين أنظمة مراسلة تستخدم اصطلاحات أظرف مختلفة.

## متى لا تستخدمه

- حين يوفر منتج المراسلة لديك مسبقًا الترويسات التي تحتاجها خصائصَ رسائل أصلية. فاستخدمها بدلًا من بناء ظرف ثانٍ داخل الجسم.
- حين يكون كل منتج ومستهلك شيفرة حديثة تستطيع ضبط الترويسات بنفسها عبر مكتبة مشتركة. فقد يكون [بوابة المراسلة](../بوابة-المراسلة/) الفاصل الأنظف.
- حين تحتاج تغيير بنية الحمولة أو معناها. فذلك [مترجم الرسائل](../مترجم-الرسائل/) أو [مُثري المحتوى](../مُثري-المحتوى/)، لا ظرف.
- حين تكون الحمولة كبيرة جدًا. فاللفّ لا يساعد؛ خزّنها في مكان آخر وأرسل مرجعًا بـ[إيصال الاستلام](../إيصال-الاستلام/).
- حين يعطيك الأمان على مستوى النقل، مثل TLS المتبادل بين كل الأطراف، مسبقًا الضمانات التي كنت ستضيفها لكل رسالة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تستطيع التطبيقات غير المتغيرة الانضمام إلى تبادل بمتطلبات صارمة | يضيف حجمًا، ووحدة معالجة، وخطوة تحويل لكل رسالة |
| تعمل البنية التحتية من مجموعة قياسية من الترويسات | يجب أن يتفق اللافّ والفاكّ تمامًا على الصيغة والمفاتيح |
| يُطبق الأمان والترميز باتساق في مكان واحد | قد تجعل الأظرف المتداخلة التصحيح والتتبع أصعب |
| يحصل المستقبِلون على بيانات نظيفة، خالية من شواغل النقل | يكرر ميزات الوسيط الأصلية إن طُبق دون تفكير |
| يمكن أن تتطور صيغة الظرف دون مس الحمولات | قد يُسقط فقدان الظرف عند الفكّ بيانات وصفية مفيدة، مثل معرّف الارتباط |

التوتر المحوري بين الفصل والتكرار. يتيح الظرف النظيف للمنصة والعمل التطور باستقلال، وذلك الفصل ما يجعل اللفّ مجديًا للأنظمة القديمة والحركة العابرة للحدود. لكن كل منتج مراسلة لديه مسبقًا ظرف خاص به، ولفّ ظرف داخل آخر تتحكم فيه ينبغي أن يكون خيارًا متعمدًا. استخدم الترويسات الأصلية حيث تكفي، وأضف طبقتك فقط لما لا تستطيع التعبير عنه، مثل التوقيعات من طرف إلى طرف التي تنجو من قفزة عبر وسيط مختلف.

## ملاحظات التنفيذ

- **وقّع شكلًا قانونيًا.** ترتيب مفاتيح JSON والمسافات البيضاء غير مستقرة. وقّع سلسلة حتمية، كما أعلاه، أو وقّع بايتات الحمولة المرمزة إضافة إلى قائمة ترويسات ثابتة.
- **مرّر البيانات الوصفية المفيدة.** ينبغي أن يسلّم الفاكّ معرّف الارتباط ومعرّف الرسالة إلى سياق التسجيل للمستقبِل رغم أن شيفرة العمل لا ترى الظرف أبدًا. انظر [معرّف الارتباط](../معرّف-الارتباط/).
- **أعطِ الظرف إصدارًا.** يتيح لك حقل `specversion` تغيير الظرف دون كسر المستهلكين القدامى.
- **استخدم معيارًا حيث تستطيع.** تعرّف CloudEvents سمات وروابط لـHTTP، وAMQP، وKafka، وغيرها، فتفهم الأدوات على الجانبين الظرف مسبقًا.
- **افحص انتهاء الصلاحية عند الفكّ.** اللفّ المكان الطبيعي لضبط انتهاء صلاحية والفكّ المكان الطبيعي لفرضه (انظر [انتهاء صلاحية الرسالة](../انتهاء-صلاحية-الرسالة/)).
- **اختبر الرحلات ذهابًا وإيابًا.** لكل نوع حمولة، لفّ ثم فكّ وقارن البايتات. وأضف اختبار عبث يقلب بايتًا واحدًا ويتوقع `bad-signature`.

## استخدامات معروفة

- رسائل SOAP، حيث يحتوي عنصر Envelope على Header اختياري وBody.
- CloudEvents، مواصفة Cloud Native Computing Foundation لوصف بيانات الأحداث في ظرف مشترك عبر وسائل النقل.
- البريد الإلكتروني بموجب RFC 5322، حيث تلف حقول الترويسة مثل From، وTo، وMessage-ID جسم الرسالة وتتصرف خوادم البريد على الترويسات.
- مكدس بروتوكولات TCP/IP، حيث تلف كل طبقة البيانات من الطبقة فوقها بترويستها.
- أطر المراسلة مثل NServiceBus وMassTransit، التي تلف رسائل التطبيق بترويساتها للنوع، والارتباط، وتتبع المحادثات.

## أنماط ذات صلة

- [الرسالة](../الرسالة/): البنية الأساسية من ترويسة وجسم التي يصوغها الظرف رسميًا.
- [مترجم الرسائل](../مترجم-الرسائل/): نمط التحويل العام؛ وغلاف الظرف مترجم يضيف طبقة ويزيلها.
- [مؤشر التنسيق](../مؤشر-التنسيق/): الترويسة التي تخبر المستقبِلين كيف يقرؤون الحمولة، تُحمل عادةً في الظرف.
- [محوّل القناة](../محوّل-القناة/): يصل تطبيقًا بقناة، وهو مكان شائع للفّ والفكّ.
- [بوابة المراسلة](../بوابة-المراسلة/): يخفي المراسلة عن شيفرة التطبيق، بما في ذلك معالجة الظرف.
- [إيصال الاستلام](../إيصال-الاستلام/): يستبدل حمولة كبيرة بمرجع؛ كثيرًا ما يُجمع مع ظرف.
- [مُثري المحتوى](../مُثري-المحتوى/): يضيف بيانات عمل إلى الحمولة نفسها بدلًا من لفّها.
- [معرّف الارتباط](../معرّف-الارتباط/): إحدى أهم الترويسات التي يحملها الظرف.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. مدخل الفهرس الأصلي لغلاف الظرف. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Envelope Wrapper»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/EnvelopeWrapper.html>
- CloudEvents، «CloudEvents Specification»، الإصدار 1.0. <https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md>
- W3C، «SOAP Version 1.2 Part 1: Messaging Framework». <https://www.w3.org/TR/soap12-part1/>
- P. Resnick (محرر)، «Internet Message Format»، RFC 5322، IETF، 2008. <https://www.rfc-editor.org/rfc/rfc5322>
- توثيق RabbitMQ، «AMQP 0-9-1 Model Explained». <https://www.rabbitmq.com/tutorials/amqp-concepts>
- ويكيبيديا، «Encapsulation (networking)». <https://en.wikipedia.org/wiki/Encapsulation_(networking)>
- ويكيبيديا، «SOAP». <https://en.wikipedia.org/wiki/SOAP>
