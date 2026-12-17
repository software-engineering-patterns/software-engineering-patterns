---
title: واجهة العلامة
slug: واجهة-العلامة
category: object-oriented-design
kind: pattern
summary: وسِم نوعًا بواجهة لا تضيف أي طرق، حتى تفحص الشيفرة وقت الترجمة أو وقت التشغيل أن القيمة تملك خاصية لا يستطيع نظام الأنواع التعبير عنها بغير ذلك.
aliases:
  - واجهة العلامة
  - واجهة الوسم
  - Marker Interface
  - Tagging Interface
  - Tag Interface
tags:
  - interfaces
  - type-system
  - metadata
  - java
related:
  - النوع-الموسوم
  - مبدأ-فصل-الواجهات
  - مبدأ-استبدال-ليسكوف
  - كائن-الامتداد
  - الواجهة-الكاشفة-عن-النية
  - الأنواع-النصية
---
# واجهة العلامة

## ملخص

لا تصرّح واجهة العلامة بأي سلوك خاص بها. ويطبّقها الصنف فقط ليقول «أملك هذه الخاصية»: أنا آمن للتسلسل، وآمن للتسجيل، وآمن لإعادة المحاولة. والشيفرة المهتمة تفحص العلامة، إما عبر نظام الأنواع وقت الترجمة أو باختبار وقت التشغيل. وفي TypeScript، الواجهة الفارغة لا تَسِم شيئًا، بسبب الأنواع البنيوية، فيجب أن تحمل العلامة خاصية برمز فريد لتعمل.

## أسماء أخرى

واجهة الوسم (Tagging interface أو tag interface). ويسمّي توثيق Java نفسه `java.util.EventListener` «واجهة وسم». وتستخدم [مقالة ويكيبيديا](https://en.wikipedia.org/wiki/Marker_interface_pattern) اسم «نمط واجهة العلامة».

## الغرض

إرفاق خاصية دلالية بنوع بطريقة يستطيع المترجم فحصها وتستطيع الشيفرة اختبارها، دون إضافة أي طرق. ويجادل جوشوا بلوك (Joshua Bloch) في *Effective Java* بأن هذه ميزة واجهة العلامة على التعليق التوضيحي (annotation): فهي تعرّف نوعًا، فيمكن التقاط الأخطاء وقت الترجمة بدلًا من وقت التشغيل.

## المشكلة

تأمل خط أنابيب الأحداث في منصة تجارة إلكترونية. يُكتب كل حدث مجال (`OrderPlaced` و`PaymentCaptured` و`CustomerRegistered` و`AddressChanged`) في سجل التطبيق لتصحيح الأخطاء. وكان ذلك جيدًا حتى مراجعة الخصوصية: يحتوي `CustomerRegistered` على عنوان بريد إلكتروني وتاريخ ميلاد، ويحتوي `AddressChanged` على عنوان شارع. وانتهى كلاهما في فهرس سجلات يستطيع عشرات المهندسين البحث فيه ويُحتفظ به لمدة سنة.

الإصلاح السريع قائمة حظر في المسجّل: تخطَّ الأحداث التي اسمها `CustomerRegistered` أو `AddressChanged`. وبعد شهرين يضيف أحدهم `PhoneNumberVerified` وينسى القائمة. فقائمة الحظر تفشل مفتوحةً: يُسجَّل كل حدث جديد ما لم يتذكر أحد استبعاده. ومقارنة نصية على أسماء الأصناف أيضًا [الأنواع النصية](../الأنواع-النصية/) وتنكسر تحت التصغير.

تريد الافتراض المعاكس. ينبغي ألا يصل حدث إلى السجل إلا حين يصرّح كاتبه صراحةً بأنه آمن، وينبغي أن يرفض المترجم `logger.event(customerRegistered)` قبل شحن الشيفرة. وخاصية «آمن للتسجيل» بلا طرق: لا شيء يُستدعى. إنها ادعاء عن البيانات ينبغي أن يحمله نوع.

## السياق والقوى المؤثرة

- **بعض الخصائص بلا سلوك.** آمن للتسجيل، وآمن للتخزين المؤقت، ومتساوي القوى، وغير قابل للتغيير: هذه وعود، لا عمليات.
- **الفشل المغلق أفضل من الفشل المفتوح.** لخصائص الأمان، ينبغي أن يعني غير الموسوم «غير مسموح» فتُستبعد الأنواع الجديدة حتى يفكر فيها أحد.
- **فحوص وقت الترجمة أرخص من الحوادث.** خطأ نوع في المحرر أفضل من اكتشاف خصوصية في الإنتاج.
- **بعض الفحوص يجب أن تحدث وقت التشغيل.** القيم الواصلة عبر سباكة عامة (نواقل الرسائل، ونقاط ارتكاز الإضافات) فقدت أنواعها الساكنة.
- **الأنواع البنيوية تتجاهل الأسماء.** في TypeScript، النوعان بالشكل نفسه نوع واحد، فيجب أن تغيّر العلامة الشكل.
- **العلامات تُورث.** الصنف الفرعي من صنف موسوم موسوم أيضًا، سواء ظل ذلك صحيحًا أم لا.

## الحل

عرّف واجهة غرضها الوحيد تسمية الخاصية. تطبّقها الأنواع التي تملك الخاصية؛ والشيفرة التي تتطلب الخاصية لا تقبل إلا تلك الواجهة، والشيفرة التي تتلقى قيمًا بلا أنواع تختبرها.

المشاركون هم:

- **العلامة**: الواجهة، مثل `SafeToLog`. وفي اللغات ذات الأنواع الاسمية (Java وC#) يمكن أن تكون فارغة. وفي TypeScript تحمل خاصية واحدة مفتاحها [رمز فريد](https://www.typescriptlang.org/docs/handbook/symbols.html)، ما يجعل استيفاءها مصادفةً مستحيلًا.
- **الأنواع الموسومة**: الأصناف أو أنواع الكائنات التي تطبّق العلامة، مختارة الانضمام صراحةً.
- **المستهلك**: دالة أو خدمة يتطلب نوع معاملها العلامة (`event(payload: SafeToLog)`)، أو تفحصها وقت التشغيل بحارس نوع.

في [نظام أنواع بنيوي](https://en.wikipedia.org/wiki/Structural_type_system) مثل نظام TypeScript، يندمج النمط في [النوع الموسوم](../النوع-الموسوم/). والفرق في التركيز: يَسِم النوع الموسوم قيمة، عادةً بدائية، حتى لا يمكن تمرير سلسلة `CustomerId` حيث يُتوقع `OrderId`. أما واجهة العلامة فتَسِم صنفًا أو نوع كائن بقدرة يفحصها المستهلكون. وكلاهما يعتمد على خاصية لا تستطيع توفيرها إلا شيفرة متعمدة.

## البنية

```mermaid
classDiagram
    class SafeToLog {
        <<interface>>
        +[SafeToLog]: true
    }
    class OrderPlaced {
        +orderId: string
        +totalCents: number
    }
    class PaymentCaptured {
        +paymentId: string
        +amountCents: number
    }
    class CustomerRegistered {
        +customerId: string
        +email: string
    }
    class EventLogger {
        +event(payload: SafeToLog)
        +maybeEvent(payload: unknown)
    }
    SafeToLog <|.. OrderPlaced
    SafeToLog <|.. PaymentCaptured
    EventLogger ..> SafeToLog : accepts only
```

يطبّق `OrderPlaced` و`PaymentCaptured` العلامة؛ ولا يطبّقها `CustomerRegistered`. ولا تقبل طريقة المسجّل المحددة الأنواع إلا `SafeToLog`، فيفشل تمرير `CustomerRegistered` في الترجمة. أما نقطة دخوله غير المحددة الأنواع، التي يستخدمها ناقل الأحداث العام، فتفحص العلامة وقت التشغيل ولا تسجّل للأحداث غير الموسومة إلا اسم الحدث ومعرّفه.

## مثال

أولًا، الفخ. في TypeScript لا تفعل الواجهة الفارغة شيئًا مفيدًا، لأن كل كائن يستوفيها بنيويًا:

```typescript
interface Serializable {} // a Java habit that does not work here

function persist(value: Serializable): void { /* ... */ }
persist({ socket: new WebSocket("wss://example.com") }); // compiles fine
```

الرمز الفريد يصلح ذلك. فالرمز هو وسم وقت التشغيل ومفتاح العضو الوحيد في النوع معًا، فتوجد العلامة في العالمين:

```typescript
export const SafeToLog: unique symbol = Symbol("SafeToLog");
export interface SafeToLog {
  readonly [SafeToLog]: true;
}

export function isSafeToLog(value: unknown): value is SafeToLog {
  return typeof value === "object" && value !== null && (value as Record<PropertyKey, unknown>)[SafeToLog] === true;
}
```

تنضم الأحداث صراحةً. والأحداث غير الموسومة مستبعدة افتراضيًا:

```typescript
interface DomainEvent {
  readonly type: string;
  readonly aggregateId: string;
  readonly occurredAt: Date;
}

class OrderPlaced implements DomainEvent, SafeToLog {
  readonly [SafeToLog] = true as const;
  readonly type = "OrderPlaced";
  readonly occurredAt = new Date();
  constructor(readonly aggregateId: string, readonly totalCents: number, readonly itemCount: number) {}
}

class PaymentCaptured implements DomainEvent, SafeToLog {
  readonly [SafeToLog] = true as const;
  readonly type = "PaymentCaptured";
  readonly occurredAt = new Date();
  constructor(readonly aggregateId: string, readonly amountCents: number, readonly provider: string) {}
}

class CustomerRegistered implements DomainEvent {
  readonly type = "CustomerRegistered";
  readonly occurredAt = new Date();
  constructor(readonly aggregateId: string, readonly email: string, readonly dateOfBirth: string) {}
}
```

يقدّم المسجّل مسارًا محدد الأنواع يفرض العلامة وقت الترجمة ومسارًا دفاعيًا للقيم التي فُقد نوعها الساكن:

```typescript
class EventLogger {
  constructor(private readonly sink: (line: string) => void) {}

  event(payload: DomainEvent & SafeToLog): void {
    this.sink(JSON.stringify({ level: "info", ...payload }));
  }

  maybeEvent(payload: DomainEvent): void {
    if (isSafeToLog(payload)) return this.event(payload);
    // Fail closed: log only metadata for events nobody has reviewed.
    this.sink(JSON.stringify({ level: "info", type: payload.type, aggregateId: payload.aggregateId, redacted: true }));
  }
}

const logger = new EventLogger(console.log);

logger.event(new OrderPlaced("ord-5531", 12_998, 3));
// logger.event(new CustomerRegistered("cust-77", "ana@example.com", "1990-04-12"));
//   compile error: property '[SafeToLog]' is missing

const fromBus: DomainEvent[] = [
  new PaymentCaptured("pay-881", 12_998, "card"),
  new CustomerRegistered("cust-77", "ana@example.com", "1990-04-12"),
];
for (const e of fromBus) logger.maybeEvent(e);
// {"level":"info","type":"PaymentCaptured",...,"amountCents":12998,"provider":"card"}
// {"level":"info","type":"CustomerRegistered","aggregateId":"cust-77","redacted":true}
```

يتخطى `JSON.stringify` الخصائص ذات مفاتيح الرموز، فلا تتسرب العلامة إلى أسطر السجل، ونشر نسخة صنف لا ينسخ إلا حقولها الخاصة القابلة للتعداد، وهذا ما تريده لكائنات الأحداث المسطحة هذه.

## متى تستخدمه

- حين يملك نوع خاصية يجب أن يعتمد عليها المستهلكون لكنها لا تتضمن سلوكًا: آمن للتسجيل، وآمن للتخزين المؤقت، ومتساوي القوى، وغير قابل للتغيير، ومعتمد للتصدير.
- حين تريد سلوك الفشل المغلق، حيث تُستبعد الأنواع الجديدة حتى ينضم كتّابها.
- حين تريد أن يفرض المترجم الخاصية عند مواضع الاستدعاء المهمة، لا فحصًا وقت التشغيل فقط.
- حين تتدفق القيم عبر بنية تحتية عامة (نواقل الرسائل، والبرمجيات الوسيطة، والمسلسِلات) يجب أن تتخذ قرارات دون معرفة كل نوع ملموس.
- في Java أو C#، حين تحتاج إلى نوع تستطيع الطرق قبوله معاملًا، وهو ما لا يستطيع التعليق التوضيحي أو السمة توفيره.

## متى لا تستخدمه

- حين تأتي الخاصية مع سلوك. إن كان «قابل للتسلسل» يعني «يملك طريقة `toJSON()`»، فضع تلك الطريقة على الواجهة وتخلَّ عن العلامة.
- حين لا تحتاج إلا إلى بيانات وصفية وقت التشغيل، مثل إطار عمل يمسح الأصناف عند بدء التشغيل. فالتعليقات التوضيحية أو السمات أو المزخرفات أنسب، وتوصي إرشادات تصميم .NET من Microsoft بالسمات المخصصة على واجهات العلامة لهذا السبب.
- حين تنطبق الخاصية على القيم لا الأنواع (هذه السلسلة بريد إلكتروني متحقق منه). استخدم [النوع الموسوم](../النوع-الموسوم/).
- حين قد لا تحتفظ الأصناف الفرعية بالخاصية. فالعلامة تُورث، فيبقى صنف حدث فرعي من `SafeToLog` يضيف حقل بريد إلكتروني موسومًا. وإن كان هذا الخطر مرتفعًا، فلا تَسِم إلا الأصناف النهائية أو استخدم فحصًا لا يُورث.
- حين تكون مجموعة الأنواع الموسومة صغيرة وثابتة ومعروفة. فاتحاد مميَّز من تلك الأنواع بالضبط أوضح ومفحوص بالكامل.
- حين تكون في TypeScript ويغريك كتابة واجهة فارغة. فستقبل كل شيء ولن تحمي شيئًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تصبح الخاصية نوعًا يفحصه المترجم عند مواضع الاستدعاء | لا تقول شيئًا عن كيفية تحقيق الخاصية؛ فالعلامة وعد، لا برهان |
| يجعل الوسم الاختياري الافتراضَ فشلًا مغلقًا | تُورث للأصناف الفرعية حتى حين لا تعود الخاصية صحيحة |
| تعمل وقت التشغيل ووقت الترجمة حين يدعمها رمز | في أنظمة الأنواع البنيوية، العلامة الفارغة الساذجة لا قيمة لها |
| رخيصة: لا طرق للتطبيق، ولا كائنات إضافية | قد تتكاثر إلى واجهات صغيرة كثيرة يصعب تدقيقها |
| قابلة للبحث: «إيجاد التطبيقات» يسرد كل نوع منضم | لا تستطيع حمل معاملات، بخلاف التعليقات التوضيحية أو السمات |

التوتر المحوري بين وعد مفحوص ووعد موثوق. يستطيع المترجم التحقق من أن صنفًا يقول إنه آمن للتسجيل؛ ولا يستطيع التحقق من أن الصنف آمن فعلًا. تنقل العلامة القرار إلى المكان الصحيح (كاتب النوع، لحظة كتابته) وتجعله مرئيًا في مراجعة الشيفرة، لكن ما زال على أحد أن يتخذ القرار بعناية. اقرن العلامات باختبارات أو قواعد تدقيق حيث يمكن فحص الخاصية آليًا، مثل التحقق من عدم ظهور حقل اسمه `email` على نوع موسوم.

## ملاحظات التنفيذ

- **استخدم رمزًا فريدًا في TypeScript.** الخاصية ذات الاسم النصي مثل `__safeToLog` تعمل أيضًا لكنها قد تتصادم ويمكن ضبطها مصادفةً من بيانات بلا أنواع مثل JSON المحلَّل. أما الرمز فلا يمكن أن يظهر في JSON.
- **صدّر الرمز من وحدة واحدة.** نسختان من الوحدة (مثل إصدارين من الحزمة) تنتجان رمزين مختلفين، فتفشل فحوص وقت التشغيل. استخدم `Symbol.for("acme.SafeToLog")` إن كان يجب أن تعمل العلامات عبر الحزم، على حساب اسم عام.
- **أبقِ حارس النوع بجوار العلامة.** ينبغي ألا يفحص المستهلكون الرمز مباشرة أبدًا.
- **فضّل أنواع التقاطع للمستهلكين المحددي الأنواع.** `DomainEvent & SafeToLog` يُبقي متطلبات المستهلك الأخرى في التوقيع.
- **انتبه للوراثة.** إن كانت الأصناف الفرعية قد تضيف بيانات حساسة، فراجع العلامات على الأصناف الأساسية، أو أغلق الأصناف باصطلاح أو قاعدة تدقيق.
- **فكّر في بديل التعليق التوضيحي.** إرشاد بلوك أنك إن أردت تعريف نوع فاستخدم واجهة علامة؛ وإن احتجت إلى وسم عناصر غير الأصناف، أو العمل داخل إطار عمل كثيف التعليقات التوضيحية، فاستخدم تعليقًا توضيحيًا. ومزخرفات TypeScript أقرب نظير للتعليقات التوضيحية لكنها وقت التشغيل فقط.
- **اختبر الافتراض.** اختبار وحدة يبني حدثًا غير موسوم ويتحقق من تنقيحه يحمي خاصية الفشل المغلق من إعادات الهيكلة المستقبلية.

## استخدامات معروفة

- تَسِم `java.io.Serializable` في Java الأصناف التي يجوز للتسلسل المدمج كتابة نسخها؛ ويرفض `ObjectOutputStream` الكائنات التي لا تطبّق أصنافها هذه الواجهة.
- تَسِم `java.util.RandomAccess` في Java تطبيقات القوائم ذات الوصول المفهرس السريع، فتستطيع الخوارزميات العامة اختيار استراتيجية أسرع.
- تغيّر `java.lang.Cloneable` في Java سلوك `Object.clone()`؛ ويستشهد بها بلوك مثالًا على كيف لا ينبغي تصميم مثل هذه الواجهة، لأن العلامة تغيّر طريقة في صنف أب بدلًا من تعريف نوع.
- `java.util.EventListener` في Java موثّقة واجهة وسم توسّعها كل واجهات مستمعي الأحداث.
- تفضّل .NET سمات مثل `SerializableAttribute`، وتحذّر قاعدة تحليل الشيفرة CA1040 فيها من الواجهات الفارغة ما لم يكن يجب فحص الوسم وقت الترجمة.

## أنماط ذات صلة

- [النوع الموسوم](../النوع-الموسوم/): حيلة الخاصية الفريدة نفسها مطبّقة على القيم، عادةً البدائية، للحصول على أنواع اسمية في نظام أنواع بنيوي.
- [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/): العلامة هي الحالة الحدّية للواجهة الضيقة، بصفر طرق.
- [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/): ترث الأصناف الفرعية لصنف موسوم الوعد ويجب أن تحفظه.
- [كائن الامتداد](../كائن-الامتداد/): حين تحتاج قدرة إلى سلوك وتكون اختيارية لكل نسخة، فاطلب امتدادًا بدلًا من فحص علامة.
- [الواجهة الكاشفة عن النية](../الواجهة-الكاشفة-عن-النية/): العلامة حسنة التسمية تذكر النية في نظام الأنواع.
- [الأنواع النصية](../الأنواع-النصية/): النمط المضاد الذي تستبدله العلامة حين تفحص الشيفرة أسماء الأصناف أو أعلامًا نصية.

## المراجع وقراءات إضافية

- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البند 41، «Use marker interfaces to define types»، والبند 39، «Prefer annotations to naming patterns».
- توثيق Java SE، «Interface Serializable». <https://docs.oracle.com/javase/8/docs/api/java/io/Serializable.html>
- توثيق Java SE، «Interface RandomAccess». <https://docs.oracle.com/javase/8/docs/api/java/util/RandomAccess.html>
- توثيق Java SE، «Interface EventListener». <https://docs.oracle.com/javase/8/docs/api/java/util/EventListener.html>
- Microsoft Learn، «Interface Design» (إرشادات تصميم .NET Framework). <https://learn.microsoft.com/en-us/dotnet/standard/design-guidelines/interface>
- Microsoft Learn، «CA1040: Avoid empty interfaces». <https://learn.microsoft.com/en-us/dotnet/fundamentals/code-analysis/quality-rules/ca1040>
- Krzysztof Cwalina وBrad Abrams، *Framework Design Guidelines*، Addison-Wesley، 2005. المصدر المطبوع لإرشادات .NET بشأن العلامات والسمات.
- دليل TypeScript، «Type Compatibility». يشرح الأنواع البنيوية التي تجعل العلامات الفارغة غير فعالة. <https://www.typescriptlang.org/docs/handbook/type-compatibility.html>
- ويكيبيديا، «Marker interface pattern». <https://en.wikipedia.org/wiki/Marker_interface_pattern>
