---
title: المشترك الدائم
slug: المشترك-الدائم
category: enterprise-integration
kind: pattern
summary: اشتراك يُبقيه نظام المراسلة حيًا بينما المشترك غير متصل، فيحفظ الرسائل المنشورة ويسلّمها حين يعاود الاتصال.
aliases:
  - المشترك الدائم
  - الاشتراك الدائم
  - الجلسة الدائمة
  - Durable Subscriber
  - Durable Subscription
  - Persistent Session
tags:
  - messaging
  - publish-subscribe
  - reliability
  - integration
  - eip
related:
  - قناة-النشر-والاشتراك
  - التسليم-المضمون
  - انتهاء-صلاحية-الرسالة
  - قناة-من-نقطة-إلى-نقطة
  - المستهلك-الموجّه-بالأحداث
  - المستقبِل-متساوي-القوى
  - قناة-الرسائل-الميتة
  - مصادر-الأحداث
---
# المشترك الدائم

## ملخص

المشترك الدائم مشترك في [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/) يعيش اشتراكه أطول من اتصاله. وبينما المشترك غير متصل، بسبب نشر، أو انهيار، أو انقسام شبكة، يواصل نظام المراسلة تخزين الرسائل المنشورة إلى القناة نيابة عنه. وحين يعاود المشترك الاتصال، يتلقى كل ما فاته، بالترتيب، كأنه لم يغادر قط.

## أسماء أخرى

الاشتراك الدائم (Durable Subscription). ويسمي [MQTT](https://en.wikipedia.org/wiki/MQTT) المكافئ الجلسة الدائمة (persistent session). وفي الوسطاء القائمة على السجلات مثل Apache Kafka، تؤدي مجموعة مستهلكين بإزاحات مثبتة الدور نفسه.

## الغرض

منع مشترك من تفويت الرسائل المنشورة أثناء عدم اتصاله، بجعل نظام المراسلة يحتفظ بتلك الرسائل للاشتراك حتى يعود المشترك.

## المشكلة

ينشر فهرس إلكتروني حدث `PriceChanged` كلما غيّر تاجر سعرًا. وتشترك عدة خدمات: يحدّث مفهرس البحث الأسعار في فهرس البحث، وتُبطل الذاكرة المؤقتة للواجهة صفحات المنتجات، وتعرض لوحة عمليات حية شريطًا متحركًا للتغييرات الأخيرة.

في صباح ثلاثاء أُعيد نشر مفهرس البحث. استغرق النشر أربع دقائق، غيّر خلالها التجار 2,300 سعر. وكان الاشتراك عاديًا مرتبطًا بالاتصال: حين انقطع المفهرس، نسي الوسيط وجوده، فسُلّمت الأحداث الـ2,300 إلى الذاكرة المؤقتة واللوحة لكن لم يُحتفظ بها لأحد نيابة عن المفهرس. وطوال الأسبوع التالي، حتى لحقت إعادة فهرسة ليلية كاملة، رأى العملاء الباحثون عن منتجات مخفضة أسعارًا قديمة، ورأى بعضهم أصنافًا أرخص في البحث منها في صفحة المنتج.

كانت الرسائل لدى الوسيط؛ لكن دلالات النشر والاشتراك تقول فقط «سلّم إلى المشتركين الحاليين»، ولأربع دقائق لم يكن المفهرس واحدًا منهم. أما اللوحة، فلم تكترث فعلًا بالأحداث الفائتة: شريط بتغييرات أسعار عمرها أربع دقائق عديم الفائدة.

## السياق والقوى المؤثرة

- **يغيب المشتركون.** النشر، والانهيارات، وأحداث التوسيع، ومشكلات الشبكة كلها تجعل المشترك غائبًا لفترة وجيزة.
- **بعض المشتركين يحتاجون كل رسالة.** يجب أن ترى المفهرسات، ونماذج القراءة، ومسارات التدقيق، والتكاملات التدفق الكامل لتبقى صحيحة.
- **وبعضهم لا يحتاج.** تتحمل اللوحات الحية والذواكر المؤقتة الفجوات، وإعادة تشغيل الرسائل القديمة لها هدر.
- **التخزين محدود.** إن لم يعد مشترك دائم أبدًا، يواصل الوسيط مراكمة الرسائل له.
- **ينبغي ألا يكترث المنتجون.** ينبغي أن ينشر الفهرس مرة واحدة، دون تتبع أي المشتركين يعمل.
- **تنشئ إعادة التشغيل دفقات.** المشترك الذي يعاود الاتصال بعد ساعة يواجه ساعة من المتأخرات دفعة واحدة.

## الحل

اجعل الاشتراك نفسه كائنًا دائمًا في نظام المراسلة، يُعرَّف باسم ثابت لا باتصال. وحين يتصل المشترك، يرتبط باشتراكه المسمى. وحين ينقطع، يبقى الاشتراك، ويواصل الوسيط تخزين كل رسالة تطابقه. وحين يعاود المشترك الارتباط بالاسم نفسه، يسلّم الوسيط الرسائل المخزنة، ثم الحية.

يعبّر Hohpe وWoolf عن ذلك هكذا: يجعل النمط «نظام المراسلة يحفظ الرسائل المنشورة بينما المشترك غير متصل». ويؤكدان أيضًا أن الدوام لا يغيّر شيئًا بينما المشترك متصل؛ فالفرق كله في سلوك الوسيط أثناء الفجوة.

احرص على تمييز هذا عن [التسليم المضمون](../التسليم-المضمون/). التسليم المضمون يحفظ الرسائل على القرص حتى لا يُضيّعها انهيار الوسيط. والاشتراك الدائم يُبقي اشتراكًا حيًا حتى لا يُضيّعها غياب المشترك. وتحتاج عادةً الاثنين: الاشتراك الدائم على وسيط يحتفظ بكل شيء في الذاكرة ينجو من إعادة تشغيل المشترك لا من إعادة تشغيل الوسيط.

داخليًا، تنفذ وسطاء كثيرة الاشتراك الدائم طابورًا مخفيًا لكل اشتراك: ينسخ الموضوع كل رسالة إلى طابور كل اشتراك، ويستهلك كل مشترك طابوره كـ[قناة من نقطة إلى نقطة](../قناة-من-نقطة-إلى-نقطة/). أما الوسطاء القائمة على السجلات فتحتفظ بسجل مشترك واحد وتخزّن موضعًا (إزاحة) لكل اشتراك، فيعني «دائم» «يتذكر أين كنت»، والاحتفاظ محدود بالزمن أو الحجم لا لكل مشترك.

المشاركون:

- **الناشر**: ينشر إلى الموضوع، غير مدرك لمن هو متصل.
- **الاشتراك الدائم**: كيان مسمى دائم في الوسيط يراكم الرسائل أو يتتبع موضعًا.
- **المشترك**: يتصل باسم الاشتراك، ويستهلك، ويُقرّ.
- **سياسة الاحتفاظ**: تحد كم أو إلى متى يخزّن الوسيط لمشترك غائب.

## البنية

```mermaid
sequenceDiagram
    participant P as Catalog service
    participant T as Topic
    participant S as search-indexer subscription
    participant I as Search indexer
    I->>S: attach (subscription name)
    P->>T: PriceChanged #1
    T->>S: store
    S->>I: deliver #1
    I-->>S: ack
    Note over I: indexer redeploys, disconnected
    P->>T: PriceChanged #2, #3
    T->>S: store #2, #3
    I->>S: attach again (same name)
    S->>I: deliver #2, #3
    I-->>S: ack
```

الاشتراك مستقل عن اتصال المشترك. وتُنشر الرسالتان #2 و#3 بينما المفهرس غائب؛ فيخزّنهما الاشتراك، وحين يعاود المفهرس الارتباط بالاسم نفسه يتلقاهما قبل أي رسائل جديدة.

## مثال

يستخدم هذا المثال RabbitMQ عبر `amqplib`. وفي RabbitMQ، الاشتراك الدائم طابور دائم مسمى مربوط بالمبادِل؛ والاشتراك غير الدائم طابور حصري يسميه الخادم يختفي مع اتصاله. وتبيّن الشيفرة الاثنين، لأن الفهرس يحتاج الاثنين.

```typescript
import amqp from "amqplib";
import type { Channel, ConsumeMessage } from "amqplib";

const EXCHANGE = "catalog.price-changed";

interface PriceChanged {
  eventId: string;
  sku: string;
  priceCents: number;
  currency: string;
  changedAt: string;
}

async function declareTopic(channel: Channel): Promise<void> {
  await channel.assertExchange(EXCHANGE, "fanout", { durable: true });
}

// Durable: the queue survives disconnects and broker restarts, and is removed
// only if no consumer has used it for 7 days.
export async function durableSubscribe(
  channel: Channel,
  subscriptionName: string,
  handle: (event: PriceChanged) => Promise<void>,
): Promise<void> {
  await declareTopic(channel);
  const { queue } = await channel.assertQueue(subscriptionName, {
    durable: true,
    exclusive: false,
    autoDelete: false,
    expires: 7 * 24 * 60 * 60 * 1000,
    maxLength: 500_000,
    deadLetterExchange: "catalog.dlx",
  });
  await channel.bindQueue(queue, EXCHANGE, "");
  await channel.prefetch(50);
  await channel.consume(queue, (msg) => void handleDelivery(channel, msg, handle), { noAck: false });
}

// Non-durable: the queue exists only while this connection is open.
export async function liveSubscribe(
  channel: Channel,
  handle: (event: PriceChanged) => Promise<void>,
): Promise<void> {
  await declareTopic(channel);
  const { queue } = await channel.assertQueue("", { exclusive: true, autoDelete: true });
  await channel.bindQueue(queue, EXCHANGE, "");
  await channel.consume(queue, (msg) => void handleDelivery(channel, msg, handle), { noAck: false });
}

async function handleDelivery(
  channel: Channel,
  msg: ConsumeMessage | null,
  handle: (event: PriceChanged) => Promise<void>,
): Promise<void> {
  if (msg === null) return;
  try {
    await handle(JSON.parse(msg.content.toString("utf8")) as PriceChanged);
    channel.ack(msg);
  } catch (error) {
    console.error("price-changed handling failed", error);
    channel.nack(msg, false, false); // to the dead-letter exchange
  }
}

export async function publishPriceChanged(channel: Channel, event: PriceChanged): Promise<void> {
  await declareTopic(channel);
  channel.publish(EXCHANGE, "", Buffer.from(JSON.stringify(event)), {
    persistent: true, // Guaranteed Delivery: written to disk on durable queues
    messageId: event.eventId,
    contentType: "application/json",
  });
}

// Usage in the search indexer: same name on every start, so it reattaches.
declare const searchIndex: {
  upsertPrice(sku: string, priceCents: number, asOf: string): Promise<void>;
};

const connection = await amqp.connect(process.env.AMQP_URL ?? "amqp://localhost");
const channel = await connection.createChannel();
await durableSubscribe(channel, "search-indexer.price-changed", (event) =>
  // Upsert guarded by changedAt, so replays and duplicates cannot regress a price.
  searchIndex.upsertPrice(event.sku, event.priceCents, event.changedAt),
);

// Usage in the dashboard: gaps are fine, so it uses a throwaway subscription.
// await liveSubscribe(channel, async (event) => ticker.push(event));
```

الفرق بين الدالتين حفنة من خيارات الطابور، وهو بالضبط الفرق بين فقدان 2,300 تغيير سعر وعدمه. للطابور الدائم اسم ثابت يعيد المفهرس استخدامه في كل بدء، وينجو من إعادات تشغيل الوسيط، ولا يُحذف حين يغادر المستهلك. وخيارا `expires` و`maxLength` هما سياسة الاحتفاظ: الاشتراك المهجور أسبوعًا يُزال، ولا يمكن أن تنمو المتأخرات بلا حد. والنشر بـ`persistent: true` يضيف [التسليم المضمون](../التسليم-المضمون/)، فتنجو الرسائل المخزنة أيضًا من إعادة تشغيل الوسيط.

## متى تستخدمه

- حين يحتفظ المشترك بحالة مشتقة (فهرس بحث، أو نموذج قراءة، أو ذاكرة مؤقتة يجب أن تكون صحيحة، أو تغذية مستودع بيانات) تصبح خاطئة إن فاته حدث.
- حين يغيب المشتركون روتينيًا لفترات قصيرة: نشر متدرج، أو توسيع تلقائي، أو صيانة، أو أجهزة متصلة بشكل متقطع.
- حين يجب أن يتلقى الشركاء أو التكاملات اللاحقة كل حدث حتى لو كان جانبهم غير متاح لفترة.
- حين لا تستطيع بسهولة إعادة بناء الحالة من المصدر بعد فجوة، فمنع الفجوات أرخص من إصلاحها.

## متى لا تستخدمه

- حين لا يهتم المشترك إلا بالحاضر: اللوحات الحية، ومؤشرات الحضور، والأشرطة المتحركة في الوقت الحقيقي. فإعادة تشغيل الأحداث البائتة لها هدر. استخدم اشتراكًا غير دائم.
- حين يأتي المشتركون ويذهبون ديناميكيًا وبأعداد كبيرة، مثل واحد لكل جلسة متصفح. فكل اشتراك دائم يراكم تخزينًا؛ والمهجورة منها تصبح تسربًا.
- حين تفقد الرسائل قيمتها سريعًا. فاجمع [انتهاء صلاحية الرسالة](../انتهاء-صلاحية-الرسالة/) مع الدوام، أو تخطَّ الدوام كليًا.
- حين تحتاج إعادة التشغيل من نقطة تعسفية في التاريخ، وللمشتركين الجدد أيضًا. فالسجل المحتفظ به أو مخزن [مصادر الأحداث](../مصادر-الأحداث/) الأداة الأفضل؛ والاشتراك الدائم لا يحفظ الرسائل إلا من لحظة إنشائه.
- حين يوجد مستهلك منطقي واحد بالضبط. فطابور عادي على [قناة من نقطة إلى نقطة](../قناة-من-نقطة-إلى-نقطة/) أبسط.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا تضيع رسائل أثناء توقف المشترك | ينمو تخزين الوسيط مع كل مشترك غائب |
| يستطيع المشتركون النشر وإعادة التشغيل بحرية | تراكم الاشتراكات المهجورة المتأخرات بصمت حتى تُنظف |
| يبقى الناشرون غير مدركين لتوفر المشتركين | معاودة الاتصال بعد انقطاع طويل تنتج دفقة كبيرة |
| يُحفظ الترتيب عبر الفجوة | تصبح أسماء الاشتراكات معرّفات مشتركة طويلة العمر تحتاج حوكمة |
| يقترن طبيعيًا بالمعالجة متساوية القوى لآثار مرة واحدة بالضبط | الدوام بلا تسليم مضمون لا يزال يُضيّع الرسائل عند إخفاق الوسيط |

التوتر المحوري بين الاكتمال وكلفة الموارد. كل اشتراك دائم وعد من الوسيط بتذكّر الرسائل لأحد قد لا يعود. وذلك الوعد رخيص حين يعود المشتركون في دقائق ومكلف حين لا يعودون أبدًا. اجعل الوعد صريحًا: اضبط حدود الاحتفاظ، ونبّه على المتأخرات النامية، وعامل إلغاء الاشتراك عملية متعمدة تحدث حين يُتقاعد مستهلك. والدوام خاصية كل اشتراك، لا الموضوع، فاختره لكل مشترك.

## ملاحظات التنفيذ

- **استخدم أسماء ثابتة.** يجب أن تكون هوية الاشتراك نفسها في كل إعادة تشغيل، مثلًا مشتقة من اسم الخدمة، لا من اسم مضيف أو معرّف عشوائي.
- **ألغِ الاشتراك عمدًا.** حين تُتقاعد خدمة، احذف اشتراكها. وإلا يواصل الوسيط ملأه حتى يُبلغ حد.
- **احصر الاحتفاظ.** استخدم حدًا أقصى للطول، أو مدة حياة للرسائل، أو انتهاء عند الخمول، ووجّه الفائض إلى [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) بدلًا من فقدانه بصمت إن كانت البيانات مهمة.
- **راقب المتأخرات لكل اشتراك.** المتأخرات النامية على اشتراك واحد إما مستهلك بطيء أو ميت؛ وكلاهما يستحق تنبيهًا.
- **خطط لدفقات اللحاق.** احصر الجلب المسبق والتزامن حتى يعالج المشترك العائد متأخراته دون أن يغمر تبعياته.
- **توقّع التكرارات.** إعادة التسليم بعد معاودة الاتصال شائعة؛ اجعل المعالجات [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/).
- **وسّع الاشتراك الدائم بعناية.** عدة نسخ تتشارك اشتراكًا دائمًا واحدًا تصبح مستهلكين متنافسين عليه؛ وهذا ما توفره الاشتراكات الدائمة المشتركة في Jakarta Messaging ومجموعات مستهلكي Kafka.

## استخدامات معروفة

- تعرّف Jakarta Messaging (سابقًا JMS) الاشتراكات الدائمة، المعرَّفة بمعرّف عميل واسم اشتراك، ومنذ JMS 2.0 أيضًا الاشتراكات الدائمة المشتركة.
- اشتراكات مواضيع Azure Service Bus كيانات دائمة بحذف تلقائي اختياري عند الخمول.
- تحتفظ اشتراكات Google Cloud Pub/Sub بالرسائل غير المُقرّة لفترة قابلة للتهيئة سواء أكان مشترك متصلًا أم لا.
- تثبّت مجموعات مستهلكي Apache Kafka الإزاحات، فيستأنف المستهلك المعاد تشغيله من حيث توقف، ضمن فترة احتفاظ الموضوع.
- تحتفظ الجلسات الدائمة في MQTT بالاشتراكات والرسائل المصطفة للعملاء الذين يعاودون الاتصال بلا جلسة نظيفة، ما يناسب الأجهزة المتصلة بشكل متقطع.
- يحقق RabbitMQ الأثر بطوابير دائمة مسماة مربوطة بالمبادِلات.

## أنماط ذات صلة

- [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/): القناة التي يجعل هذا النمط اشتراكاتها دائمة.
- [التسليم المضمون](../التسليم-المضمون/): يحفظ الرسائل ضد إخفاق الوسيط؛ ويحمي الدوام من غياب المشترك.
- [انتهاء صلاحية الرسالة](../انتهاء-صلاحية-الرسالة/): يحد كم تبقى الرسائل المخزنة جديرة بالتسليم.
- [قناة من نقطة إلى نقطة](../قناة-من-نقطة-إلى-نقطة/): كثيرًا ما يتصرف الاشتراك الدائم كطابور خاص لكل مشترك.
- [المستهلك الموجّه بالأحداث](../المستهلك-الموجّه-بالأحداث/): الطريقة المعتادة التي يتلقى بها المشترك الدائم بعد معاودة الاتصال.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): يعالج التكرارات التي تنتجها معاودة الاتصال.
- [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/): حيث يذهب الفائض والرسائل المخفقة.
- [مصادر الأحداث](../مصادر-الأحداث/): يحتفظ بالتاريخ الكامل، ما يمكّن إعادة التشغيل أبعد مما خزّنه الاشتراك.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. الفصل 10، «Messaging Endpoints».
- Gregor Hohpe وBobby Woolf، «Durable Subscriber»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DurableSubscription.html>
- Jakarta EE، مواصفة «Jakarta Messaging». <https://jakarta.ee/specifications/messaging/>
- Microsoft، «Service Bus queues, topics, and subscriptions»، توثيق Azure. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-queues-topics-subscriptions>
- Google Cloud، «Subscription overview»، توثيق Pub/Sub. <https://cloud.google.com/pubsub/docs/subscription-overview>
- توثيق RabbitMQ، «Queues». <https://www.rabbitmq.com/docs/queues>
- RabbitMQ، درس «Publish/Subscribe» (JavaScript). <https://www.rabbitmq.com/tutorials/tutorial-three-javascript>
- OASIS، معيار «MQTT Version 5.0». <https://docs.oasis-open.org/mqtt/mqtt/v5.0/mqtt-v5.0.html>
- توثيق Apache ActiveMQ Classic، «How do durable queues and topics work». <https://activemq.apache.org/components/classic/documentation/how-do-durable-queues-and-topics-work>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017. يقارن الفصل 11 بين الوسطاء القائمة على الطوابير والقائمة على السجلات وإزاحات المستهلكين.
- ويكيبيديا، «Publish-subscribe pattern». <https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern>
