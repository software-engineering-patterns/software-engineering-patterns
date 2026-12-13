---
title: مُخطِّط المراسلة
slug: مُخطِّط-المراسلة
category: enterprise-integration
kind: pattern
summary: انقل البيانات بين كائنات النطاق والرسائل في مُخطِّط منفصل، حتى لا يعرف نموذج النطاق ولا البنية التحتية للمراسلة شيئًا عن الآخر.
aliases:
  - مُخطِّط المراسلة
  - Messaging Mapper
tags:
  - messaging
  - endpoints
  - serialization
  - mapping
related:
  - مُخطِّط-البيانات
  - بوابة-المراسلة
  - مترجم-الرسائل
  - كائن-نقل-البيانات
  - رسالة-المستند
  - رسالة-الحدث
  - المُخطِّط
  - نموذج-البيانات-القياسي
---
# مُخطِّط المراسلة

## ملخص

يحوّل مُخطِّط المراسلة كائنات النطاق إلى رسائل والرسائل عائدةً إلى كائنات نطاق. ويعيش بين العالمين، فلا تحمل أصناف النطاق شيفرة تسلسل أو أنواع وسيط، ولا تحمل شيفرة المراسلة قواعد عمل. ويفعل للمراسلة ما يفعله [مُخطِّط البيانات](../مُخطِّط-البيانات/) لقواعد البيانات: يعالج [عدم التوافق في المعاوقة](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch) بين نموذج كائنات غني متصل وصيغة سلك مسطحة مكتفية ذاتيًا.

## الغرض

إبقاء نموذج النطاق والبنية التحتية للمراسلة مستقلين أحدهما عن الآخر، مع الاستمرار في نقل البيانات بين الكائنات والرسائل، بما في ذلك مراجع الكائنات، والمجموعات، والقيم المحسوبة.

## المشكلة

تنمذج خدمة طلبات تجارة إلكترونية الطلبات كائنات نطاق حقيقية. لـ`Order` كائن قيمة `OrderId`، ومرجع إلى تجميعة `Customer`، وقائمة من كائنات `OrderLine` يشير كلٌّ إلى `Product`، وإجمالي `Money` محسوب من الأسطر، وطرق مثل `confirm()` و`cancel()` تفرض قواعد العمل. وحين يُقدَّم طلب، يجب أن تنشر الخدمة حدث `OrderPlaced` إلى خدمات أخرى.

الاختصار الواضح [التسلسل](https://en.wikipedia.org/wiki/Serialization) بـ`JSON.stringify(order)`. ويُخفق بعدة طرق في آن:

- يسلسل أي حقول يصادف أن يمتلكها الصنف، بما في ذلك الحالة الخاصة، والذواكر المؤقتة المحملة بكسل، وكائن `Customer` كاملًا بتاريخ عناوينه وطرق دفعه. فتعتمد خدمات أخرى الآن على حقول داخلية، وتتسرب البيانات الشخصية إلى كل مشترك.
- لا تنجو مراجع الكائنات. فإما يُضمَّن `Product` على كل سطر كاملًا، أو يتكرر عبر الأسطر، أو ينهار على مرجع دائري عائد إلى الطلب.
- تتسلسل قيم `Money` و`Date` بأي شكل تنتجه طرق `toJSON` لديها، وقد لا يكون ما يتوقعه المستهلكون.
- وفي الاتجاه المعاكس، ينتج `JSON.parse` كائنًا عاديًا بلا طرق ولا ثوابت مفحوصة. والشيفرة التي تعامله `Order` تكذب على نظام الأنواع.

الاختصار الثاني إضافة طريقتي `toMessage()` و`fromMessage()` إلى `Order`. فيعرف صنف النطاق الآن ترويسات الرسائل، وإصدارات المخططات، وأنواع خصائص الوسيط. وكل تغيير في صيغة السلك يمس نموذج النطاق، ولا يمكن تصريف نموذج النطاق أو اختباره بلا مكتبة المراسلة.

## السياق والقوى المؤثرة

- **كائنات النطاق رسوم بيانية؛ والرسائل مستندات.** تشير الكائنات إلى بعضها وتتشارك الهوية. ويجب أن تكون الرسالة مكتفية ذاتيًا، أو تحمل معرّفات يستطيع المستقبِل حلّها.
- **الرسائل عقد عام.** يجب أن يبقى شكلها مستقرًا حتى مع تطور النموذج الداخلي.
- **ينبغي أن يكون نموذج النطاق نظيفًا.** ينبغي ألا تعتمد أصناف العمل على مكتبات التسلسل، أو الواجهات البرمجية للوسطاء، أو إصدارات صيغة السلك.
- **ينبغي أن تكون شيفرة المراسلة غبية.** ينبغي أن تنقل البوابات ونقاط النهاية الرسائل، لا أن تعرف ثوابت العمل.
- **بعض البيانات ينبغي ألا تغادر.** يجب استبعاد الحالة الداخلية، والبيانات الشخصية، والذواكر المشتقة عمدًا، لا مصادفةً.
- **يجب أن تحترم إعادة البناء الثوابت.** ينبغي أن يمر تحويل رسالة عائدةً إلى كائن نطاق بالتحقق نفسه الذي يمر به إنشاء واحد.

## الحل

أنشئ صنف مُخطِّط (أو مجموعة دوال) يملك التحويل في الاتجاهين. يقرأ كائن النطاق عبر واجهته العامة ويبني رسالة بالحقول التي يعرّفها العقد بالضبط. وعلى جانب الاستقبال، يقرأ الرسالة، ويتحقق منها، ويحل المراجع، ويبني كائنات النطاق عبر مصانعها أو منشئاتها العادية.

المشاركون:

- **كائنات النطاق**: غير مدركة للمراسلة. تكشف البيانات التي يحتاجها المُخطِّط عبر موصّلات عادية.
- **عقد الرسالة**: نوع جسم الرسالة وترويساتها، يملكه حد التكامل لا النطاق.
- **مُخطِّط المراسلة**: يعرف كائنات النطاق وعقد الرسالة معًا. ويقرر ما يُضمَّن، وكيف تُمثَّل المراجع (تضمين أو تعريف)، وكيف تُنسَّق القيم (المال، والتواريخ، والتعدادات)، وكيف يُعطى الناتج إصدارًا.
- **البنية التحتية للمراسلة**: [بوابة المراسلة](../بوابة-المراسلة/) أو نقطة نهاية ترسل خرج المُخطِّط وتتلقاه دون فحصه.

القرار المفتاحي لكل مرجع في رسم الكائنات هو هل **تُضمِّن** البيانات المشار إليها أم **تشير** إليها بمعرّف. ضمِّن ما يحتاجه المستقبِلون للتصرف دون الاتصال عائدين، وما يمثّل لقطة لحظة الحدث (السعر المدفوع، وعنوان الشحن المستخدم). وأشِر إلى ما يستطيع المستقبِلون البحث عنه، أو ما هو كبير، أو ما هو حساس (الملف الكامل للعميل).

افصل هذا النمط عن جارين قريبين. يحوّل [مترجم الرسائل](../مترجم-الرسائل/) صيغة رسالة إلى أخرى، رسالةً إلى رسالة، عادةً في طبقة التكامل بين التطبيقات. ويحوّل مُخطِّط المراسلة بين الكائنات والرسائل، داخل تطبيق واحد. و[كائن نقل البيانات](../كائن-نقل-البيانات/) بنية بيانات سلبية لعبور حد؛ ونوع جسم الرسالة في مُخطِّط المراسلة كثيرًا ما يكون DTO، والمُخطِّط الشيفرة التي تملؤه وتقرؤه. ويصف نمط [المُخطِّط](../المُخطِّط/) العام لدى Fowler دور الفصل نفسه بين أي نظامين فرعيين مستقلين.

## البنية

```mermaid
flowchart LR
    subgraph Domain
        O[Order] --> L[OrderLine]
        O --> C[Customer]
        L --> P[Product]
    end
    subgraph Mapper
        M[OrderMessageMapper]
    end
    subgraph Messaging
        G[Messaging Gateway] --> CH[(orders.placed channel)]
    end
    O -. read via public API .-> M
    M -- OrderPlacedMessage --> G
    CH -- OrderPlacedMessage --> M2[OrderMessageMapper in receiver]
    M2 -- builds via factories --> D2[Receiver's domain objects]
```

على جانب الإرسال، يجتاز المُخطِّط أجزاء رسم الكائنات التي يحتاجها العقد وينتج رسالة مسطحة: معرّف الطلب وإجماليه، ولقطة لكل سطر، ومعرّف العميل فقط. وترسلها البوابة. وعلى جانب الاستقبال، يقرأ مُخطِّط (ربما صنف مختلف، في خدمة مختلفة، لنموذج نطاق مختلف) الرسالة ويبني كائنات المستقبِل الخاصة.

## مثال

أصناف النطاق أدناه TypeScript عادية بثوابت. ولا تستورد شيئًا من المراسلة.

```typescript
// domain/order.ts
export class Money {
  private constructor(readonly amountMinor: number, readonly currency: string) {}
  static of(amountMinor: number, currency: string): Money {
    if (!Number.isInteger(amountMinor)) throw new Error("Money must be in whole minor units");
    return new Money(amountMinor, currency);
  }
  times(n: number): Money { return Money.of(this.amountMinor * n, this.currency); }
  plus(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return Money.of(this.amountMinor + other.amountMinor, this.currency);
  }
}

export interface Product { readonly sku: string; readonly name: string; readonly weightGrams: number }
export interface Customer { readonly id: string; readonly email: string; readonly loyaltyTier: "none" | "silver" | "gold" }

export class OrderLine {
  constructor(readonly product: Product, readonly quantity: number, readonly unitPrice: Money) {
    if (quantity <= 0) throw new Error("Quantity must be positive");
  }
  get subtotal(): Money { return this.unitPrice.times(this.quantity); }
}

export class Order {
  private constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly lines: readonly OrderLine[],
    readonly placedAt: Date,
  ) {}

  static place(id: string, customer: Customer, lines: OrderLine[], placedAt = new Date()): Order {
    if (lines.length === 0) throw new Error("An order needs at least one line");
    return new Order(id, customer, lines, placedAt);
  }

  get total(): Money {
    return this.lines.map((l) => l.subtotal).reduce((a, b) => a.plus(b));
  }
}
```

عقد الرسالة نوع منفصل ذو إصدار. ويملك المُخطِّط التحويل في الاتجاهين، مُضمِّنًا لقطات الأسطر ومشيرًا إلى العميل بمعرّفه.

```typescript
// integration/order-placed.mapper.ts
import { Money, Order, OrderLine, type Customer, type Product } from "../domain/order";

export interface OrderPlacedMessageV1 {
  headers: { "message-type": "OrderPlaced"; "schema-version": "1"; "message-id": string };
  body: {
    orderId: string;
    customerId: string;
    placedAt: string;
    currency: string;
    totalMinor: number;
    lines: { sku: string; name: string; quantity: number; unitPriceMinor: number }[];
  };
}

export interface ReferenceResolver {
  customerById(id: string): Promise<Customer>;
  productBySku(sku: string): Promise<Product>;
}

export class OrderPlacedMapper {
  constructor(private readonly newMessageId: () => string) {}

  toMessage(order: Order): OrderPlacedMessageV1 {
    const total = order.total;
    return {
      headers: { "message-type": "OrderPlaced", "schema-version": "1", "message-id": this.newMessageId() },
      body: {
        orderId: order.id,
        customerId: order.customer.id, // reference, not the whole customer
        placedAt: order.placedAt.toISOString(),
        currency: total.currency,
        totalMinor: total.amountMinor,
        lines: order.lines.map((line) => ({
          sku: line.product.sku,
          name: line.product.name,  // snapshot for display, in case the name changes later
          quantity: line.quantity,
          unitPriceMinor: line.unitPrice.amountMinor,
        })),
      },
    };
  }

  async fromMessage(message: OrderPlacedMessageV1, resolve: ReferenceResolver): Promise<Order> {
    if (message.headers["schema-version"] !== "1") {
      throw new Error(`Unsupported OrderPlaced schema ${message.headers["schema-version"]}`);
    }
    const { body } = message;
    const customer = await resolve.customerById(body.customerId);
    const lines = await Promise.all(
      body.lines.map(async (l) =>
        new OrderLine(await resolve.productBySku(l.sku), l.quantity, Money.of(l.unitPriceMinor, body.currency)),
      ),
    );
    const order = Order.place(body.orderId, customer, lines, new Date(body.placedAt));
    if (order.total.amountMinor !== body.totalMinor) {
      throw new Error(`Total mismatch for order ${body.orderId}`);
    }
    return order;
  }
}
```

تركّب شيفرة الإرسال المُخطِّط مع بوابة، ولا يعرف أيٌّ منهما دواخل الآخر:

```typescript
import { randomUUID } from "node:crypto";
import type { Order } from "../domain/order";
import { OrderPlacedMapper, type OrderPlacedMessageV1 } from "./order-placed.mapper";

interface OrderEventsGateway { publish(message: OrderPlacedMessageV1): Promise<void> }

export async function placeOrder(
  order: Order,
  mapper: OrderPlacedMapper,
  events: OrderEventsGateway,
): Promise<void> {
  // ...persist the order first...
  await events.publish(mapper.toMessage(order));
}

const mapper = new OrderPlacedMapper(randomUUID);
```

انظر إلى ما قرره المُخطِّط. يبقى بريد العميل ومستوى ولائه داخل خدمة الطلبات. وتُنسخ أسماء المنتجات لقطةً لأن الإيصال ينبغي أن يُظهر ما رآه العميل، حتى لو تغير الفهرس غدًا. ويُرسل الإجمالي للراحة ويُفحص في طريق العودة، ما يلتقط علل الربط مبكرًا. وتمر إعادة البناء عبر `Order.place` ومنشئ `OrderLine`، فلا تستطيع رسالة مشوهة إنتاج طلب ينتهك ثوابت النطاق.

## متى تستخدمه

- حين يكون لديك نموذج نطاق ذو معنى (كائنات بسلوك وثوابت) وتحتاج تبادل بياناته عبر المراسلة.
- حين يجب أن يبقى عقد الرسالة مستقرًا بينما يتطور نموذج النطاق، أو العكس.
- حين تشكّل كائنات النطاق رسومًا بمراجع، أو مجموعات، أو قيم محسوبة لا تنطبق واحدًا لواحد على رسالة.
- حين تحتاج التحكم بدقة في البيانات التي تغادر الخدمة، لأسباب الخصوصية، أو الحجم، أو العقد.
- حين تُبنى عدة أنواع رسائل من كائنات النطاق نفسها، وتريد تلك المعرفة في مكان واحد قابل للاختبار.

## متى لا تستخدمه

- حين لا يملك التطبيق نموذج نطاق حقيقيًا، وبياناته أصلًا سجل عادي يطابق الرسالة. فنوع واحد ومتحقق يكفيان.
- حين تحوّل رسالةً إلى رسالة بين التطبيقات. فذلك [مترجم الرسائل](../مترجم-الرسائل/)، عادةً خارج التطبيق.
- حين توفر الشيفرة المولدة من مخطط (Protocol Buffers، أو Avro، أو OpenAPI) أنواع الرسائل مسبقًا، ونطاقك رقيق بما يكفي لاستخدامها مباشرة دون ضرر.
- حين يكون سكربتًا لمرة واحدة أو نموذجًا أوليًا لن تُدفع فيه كلفة الاقتران أبدًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يبقى نموذج النطاق خاليًا من شواغل المراسلة والتسلسل | صنف إضافي لكل نوع رسالة للكتابة والإبقاء متزامنًا |
| تحكم صريح فيما يغادر الخدمة | شيفرة الربط مكررة وسهل أن تخطئ فيها بدقة |
| يستطيع العقد والنموذج التطور باستقلال | قد يتطلب حل المراجع عند الاستلام عمليات بحث إضافية |
| تمر إعادة البناء عبر مصانع النطاق وثوابته | قد يربك تمثيلان للمفهوم نفسه القادمين الجدد |
| منطق الربط سهل الاختبار وحدويًا بمعزل | الربط بالانعكاس يقلل الشيفرة المتكررة لكنه يعيد إدخال اقتران مخفي |

التوتر المحوري بين فك الاقتران والتكرار. المُخطِّط يعني كتابة تحويل حقلًا حقلًا كان مُسلسِل عام سيفعله في استدعاء واحد. وذلك التكرار ثمن نموذج نطاق يستطيع التغير دون كسر المشتركين، وعقد لا يكشف إلا ما ينبغي. ادفعه حيث النطاق غني والعقد مشترك؛ وتخطّه حيث البيانات سجل بسيط ينتمي إلى السلك على أي حال.

## ملاحظات التنفيذ

- **قرّر التضمين أو الإشارة لكل حقل**، واكتب القرار في توثيق العقد. التقط لقطات للقيم التي تصف لحظة الحدث؛ وأشِر إلى الكيانات التي يستطيع المستقبِلون البحث عنها.
- **أعطِ العقد إصدارًا، لا النطاق.** ضع إصدار مخطط في ترويسة، ودع المُخطِّط ينتج الإصدار الحالي، ودعه يقرأ الإصدارات القديمة أثناء الترحيلات.
- **تجنب الربط القائم على الانعكاس عبر الحد.** المُخطِّطات العامة التي تنسخ الحقول بالاسم تحوّل بهدوء كل إعادة تسمية لحقل خاص إلى تغيير كاسر.
- **اختبارات الذهاب والإياب تلتقط أغلب العلل.** اربط كائنًا برسالة ثم عائدًا، ثم قارن. وأضف رسائل اختبار من الإنتاج (بعد إزالة البيانات الشخصية) لالتقاط الانجراف.
- **أبقِ المُخطِّطات عديمة الحالة.** مرّر المحلِّلات ومولدات المعرّفات إليها، فيكون الربط حتميًا وسهل الاختبار.
- **قرنها ببوابة.** تعالج [بوابة المراسلة](../بوابة-المراسلة/) أين وكيف تسافر الرسائل؛ ويعالج المُخطِّط ما تحتويه.
- **اختر أسلوب الرسالة الصحيح.** تحمل [رسالة الحدث](../رسالة-الحدث/) عادةً لقطة دنيا؛ وتحمل [رسالة المستند](../رسالة-المستند/) تمثيلًا أكمل. وينبغي أن يعكس المُخطِّط تلك النية.

## استخدامات معروفة

- تنفذ محوّلات الرسائل في Spring، مثل تنفيذات `MessageConverter` المستخدمة في Spring JMS وSpring Integration، دور الربط بين كائنات Java ورسائل الوسيط.
- تربط محوّلات الأنواع وصيغ البيانات في Apache Camel بين كائنات Java وأجسام الرسائل مثل JSON أو XML.
- يوضح `ObjectMessage` في Java Message Service (JMS) النهج المعاكس، بتسلسل كائنات Java كاملة، ويُنصح بعدم استخدامه على نطاق واسع لأنه يقرن المستقبِلين بأصناف المرسل.
- تكتب الفرق الممارسة للتصميم الموجه بالنطاق عادةً مُخطِّطات صريحة من التجميعات إلى أحداث التكامل، كثيرًا في طبقة البنية التحتية من معمارية سداسية.

## أنماط ذات صلة

- [مُخطِّط البيانات](../مُخطِّط-البيانات/): المكافئ في قواعد البيانات؛ يربط بين الكائنات والجداول مع إبقاء الاثنين مستقلين.
- [المُخطِّط](../المُخطِّط/): نمط Fowler العام لكائن وسيط بين نظامين فرعيين مستقلين.
- [بوابة المراسلة](../بوابة-المراسلة/): يرسل الرسائل ويتلقاها؛ ويفوّض التحويل عادةً إلى مُخطِّط.
- [مترجم الرسائل](../مترجم-الرسائل/): يحوّل رسالةً إلى رسالة، بين التطبيقات، لا كائنًا إلى رسالة.
- [كائن نقل البيانات](../كائن-نقل-البيانات/): البنية السلبية التي كثيرًا ما تعمل نوعَ جسم الرسالة.
- [رسالة المستند](../رسالة-المستند/): رسالة تحمل بيانات؛ ومحتواها ينتجه مُخطِّط عادةً.
- [رسالة الحدث](../رسالة-الحدث/): رسالة تعلن أن شيئًا حدث؛ وتقرر المُخطِّطات كم حالة تحمل.
- [نموذج البيانات القياسي](../نموذج-البيانات-القياسي/): حين يكون عقد الرسالة قانونيًا، يترجم المُخطِّط كائنات النطاق إليه مباشرة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. يقدّم الفصل 10، «Messaging Endpoints»، مُخطِّط المراسلة.
- Gregor Hohpe وBobby Woolf، «Messaging Mapper»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingMapper.html>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، «Data Mapper». <https://martinfowler.com/eaaCatalog/dataMapper.html>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، «Mapper». <https://martinfowler.com/eaaCatalog/mapper.html>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، «Data Transfer Object». <https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- توثيق Apache Camel، «Messaging Mapper». <https://camel.apache.org/components/latest/eips/messaging-mapper.html>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013. يغطي الفصل 13 تكامل السياقات المحدودة بالمراسلة.
- ويكيبيديا، «Object–relational impedance mismatch». <https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch>
- ويكيبيديا، «Serialization». <https://en.wikipedia.org/wiki/Serialization>
