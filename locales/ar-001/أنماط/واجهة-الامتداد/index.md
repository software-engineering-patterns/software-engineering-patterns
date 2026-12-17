---
title: واجهة الامتداد
slug: واجهة-الامتداد
category: object-oriented-design
kind: pattern
summary: اسمح لمكوّن بتصدير عدة واجهات منفصلة ودع العملاء يطلبون وقت التشغيل الواجهة التي يحتاجونها، حتى ينمي المكوّن قدرات جديدة دون كسر العملاء الحاليين.
aliases:
  - واجهة الامتداد
  - Extension Interface
tags:
  - posa
  - components
  - interface-design
  - versioning
related:
  - كائن-الامتداد
  - مبدأ-فصل-الواجهات
  - كائن-الدور
  - المحوّل
  - الإضافة
  - مُهيِّئ-المكوّنات
  - الواجهة-المنفصلة
  - مبدأ-المفتوح-المغلق
---
# واجهة الامتداد

## ملخص

مع واجهة الامتداد، لا يقدّم المكوّن واجهة واحدة متنامية بلا توقف. بل يقدّم عدة واجهات صغيرة، تصف كلٌّ منها دورًا أو قدرة واحدة، إضافة إلى واجهة جذر يسأل العميل عبرها «هل تدعم هذا؟» فيحصل إما على تلك الواجهة أو على «لا» واضحة. تصل القدرات الجديدة واجهاتٍ جديدة، ولا تتغير الواجهات القديمة أبدًا، ولا يعتمد العملاء إلا على الأجزاء التي يستخدمونها. و[نموذج الكائنات المكوّنة](https://en.wikipedia.org/wiki/Component_Object_Model) (COM) من Microsoft، مع `IUnknown::QueryInterface`، أشهر مثال.

## الغرض

السماح لمكوّن بتصدير واجهات متعددة، لمنع تضخم الواجهات وكسر شيفرة العملاء حين يوسّع المطورون وظائف المكوّن أو يعدّلونها. وهذا قريب من الصياغة في *Pattern-Oriented Software Architecture, Volume 2* (POSA2).

## المشكلة

افترض أن منصة التجارة لديك تدمج عدة مزوّدي دفع خلف واجهة `PaymentProvider`. كانت لها في البداية طريقتان: `authorize` و`capture`. ثم أضاف معالج البطاقات الاستردادات، فانضمت `refund` إلى الواجهة. ثم الاشتراكات، فانضمت `createSubscription` و`cancelSubscription`. ثم معالجة النزاعات. ثم تحديات 3-D Secure.

صارت هناك اثنتا عشرة طريقة، وأغلب المزوّدين لا يطبّقون إلا بعضها. مزوّد التحويل المصرفي المستخدم في سوقين أوروبيتين لا يستطيع الاشتراكات أو النزاعات، فيمتلئ صنفه بطرق ترمي `new Error("not supported")`. ولا يستطيع المستدعون معرفة أي الطرق ستعمل من النوع؛ فيكتشفون ذلك في الإنتاج. وتستدعي شاشة الاسترداد في المكتب الخلفي `provider.refund` لتحويل مصرفي فتحصل على استثناء لا يفهمه وكيل الدعم.

والإصدارات أسوأ. يطلق معالج البطاقات واجهة استردادات تدعم الاستردادات الجزئية برموز أسباب. وتغيير `refund(paymentId)` إلى `refund(paymentId, amount, reason)` يكسر كل مستدعٍ وكل مزوّد دفعة واحدة. وإضافة `refundV2` بجانبها تجعل الواجهة أقبح. كل تغيير في الواجهة الكبيرة الواحدة يتموج عبر كل تطبيق وكل عميل، وهذا بالضبط ما يحذّر منه [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/).

## السياق والقوى المؤثرة

- **المكوّنات تنمو.** يواصل المزوّدون والمشغّلات والخدمات اكتساب القدرات بعد إصدارهم الأول.
- **ليس كل تطبيق يدعم كل قدرة.** الواجهة السمينة تفرض تطبيقات زائفة تفشل وقت التشغيل.
- **يجب أن تبقى الواجهات المنشورة مستقرة.** يجب أن يستمر العملاء المبنيون مقابل واجهة في العمل حين يتطور المكوّن.
- **يريد العملاء تبعيات دنيا.** ينبغي أن تعتمد شاشة الاسترداد على الاستردادات، لا على الاشتراكات والنزاعات.
- **يجب أن تكون القدرات قابلة للاكتشاف وقت التشغيل.** أي مزوّد قيد الاستخدام، وماذا يدعم، كثيرًا ما لا يُعرف إلا بعد التهيئة.
- **للاكتشاف كلفة.** كل استعلام فحص وقت التشغيل لا يستطيع المترجم فعله عنك، وكل واجهة نوع آخر للتسمية والتوثيق.

## الحل

قسّم وظائف المكوّن إلى واجهات امتداد منفصلة، كلٌّ منها متماسكة حول دور واحد. وامنح كل مكوّن واجهة جذر عمليتها الجوهرية الوحيدة إعادة واجهة امتداد مطلوبة بمعرّفها، أو الإبلاغ بأنها غير مدعومة. يبدأ العملاء من الجذر (أو من أي واجهة امتداد، التي تعطي أيضًا الوصول إلى الجذر)، ويستعلمون عن القدرة التي يحتاجونها، ويستخدمونها. وحين يحتاج المكوّن إلى قدرة جديدة أو متغيرة، تضيف واجهة امتداد جديدة بمعرّف جديد وتترك الموجودة دون لمس.

المشاركون هم:

- **المكوّن**: التطبيق، الذي قد يحقق واجهات امتداد كثيرة.
- **واجهات الامتداد**: واجهات صغيرة خاصة بالأدوار مثل `Charges` و`Refunds` و`Subscriptions`. وبمجرد نشرها، لا تتغير.
- **واجهة الجذر**: عملية الاستعلام (وفي نسخة POSA2، عمليات دورة الحياة مثل عدّ المراجع) التي يدعمها كل مكوّن.
- **معرّفات الواجهات**: مفاتيح فريدة لكل واجهة امتداد. يستخدم COM [المعرّفات الفريدة عالميًا](https://en.wikipedia.org/wiki/Universally_unique_identifier) (GUIDs)؛ وفي TypeScript، يعمل رمز محدد النوع جيدًا.
- **مصنع المكوّنات**: ينشئ المكوّنات ويعيد واجهة أولية للعملاء.
- **العميل**: يستعلم عن واجهات الامتداد ويستخدمها، معالجًا حالة «غير مدعوم» صراحةً.

في TypeScript، يمكنك إبقاء الاكتشاف آمن الأنواع بمنح كل معرّف معامل نوع وهميًا، فيعيد الاستعلام برمز `Refunds` القيمة `Refunds | undefined` دون تحويلات في شيفرة العميل.

## البنية

```mermaid
classDiagram
    class ComponentRoot {
        <<interface>>
        +queryExtension(id) Extension
        +supportedExtensions() string[]
    }
    class Charges {
        <<interface>>
        +authorize(request)
        +capture(authorizationId)
    }
    class Refunds {
        <<interface>>
        +refund(paymentId)
    }
    class PartialRefunds {
        <<interface>>
        +refundAmount(paymentId, cents, reason)
    }
    class Subscriptions {
        <<interface>>
        +subscribe(plan)
    }
    class CardProcessor
    class BankTransferProvider
    ComponentRoot <|.. CardProcessor
    ComponentRoot <|.. BankTransferProvider
    CardProcessor ..> Charges : provides
    CardProcessor ..> Refunds : provides
    CardProcessor ..> PartialRefunds : provides
    CardProcessor ..> Subscriptions : provides
    BankTransferProvider ..> Charges : provides
    BankTransferProvider ..> Refunds : provides
```

يطبّق المزوّدان كلاهما واجهة الجذر. ويوفّر معالج البطاقات أربع واجهات امتداد، ومزوّد التحويل المصرفي اثنتين. والعميل الذي يحتاج إلى استردادات جزئية يطلب `PartialRefunds`؛ فيعيدها معالج البطاقات، ولا يعيد مزوّد التحويل المصرفي شيئًا، فيسلك العميل مساره البديل. وما زالت واجهة `Refunds` الأصلية موجودة دون تغيير، فيستمر العملاء الأقدم في العمل.

## مثال

أولًا، المعرّفات وواجهة الجذر. يحمل النوع `ExtensionId<T>` نوع الواجهة، فيفحص المترجم الاستعلامات.

```typescript
export interface ExtensionId<T> {
  readonly key: symbol;
  readonly name: string;
  readonly __type?: T; // phantom: never set, only used for type inference
}

export function defineExtension<T>(name: string): ExtensionId<T> {
  return { key: Symbol(name), name };
}

export interface ComponentRoot {
  queryExtension<T>(id: ExtensionId<T>): T | undefined;
  supportedExtensions(): string[];
}

/** Helper base class: components register what they provide once, in the constructor. */
export abstract class ExtensibleComponent implements ComponentRoot {
  private readonly provided = new Map<symbol, { name: string; impl: unknown }>();

  protected provide<T>(id: ExtensionId<T>, impl: T): void {
    this.provided.set(id.key, { name: id.name, impl });
  }

  queryExtension<T>(id: ExtensionId<T>): T | undefined {
    return this.provided.get(id.key)?.impl as T | undefined;
  }

  supportedExtensions(): string[] {
    return [...this.provided.values()].map((p) => p.name);
  }
}
```

ثم، واجهات الامتداد المنشورة. لاحظ أن الاستردادات الجزئية تصل واجهةً جديدة بدلًا من `Refunds` متغيرة:

```typescript
export interface Charges {
  authorize(request: { orderId: string; amountCents: number; currency: string }): Promise<{ authorizationId: string }>;
  capture(authorizationId: string): Promise<{ paymentId: string }>;
}

export interface Refunds {
  refund(paymentId: string): Promise<{ refundId: string }>;
}

export type RefundReason = "duplicate" | "fraudulent" | "requested_by_customer";

export interface PartialRefunds {
  refundAmount(paymentId: string, amountCents: number, reason: RefundReason): Promise<{ refundId: string }>;
}

export interface Subscriptions {
  subscribe(customerId: string, planId: string): Promise<{ subscriptionId: string }>;
  cancel(subscriptionId: string): Promise<void>;
}

export const ChargesExt = defineExtension<Charges>("payments.charges/1");
export const RefundsExt = defineExtension<Refunds>("payments.refunds/1");
export const PartialRefundsExt = defineExtension<PartialRefunds>("payments.partial-refunds/1");
export const SubscriptionsExt = defineExtension<Subscriptions>("payments.subscriptions/1");
```

مكوّنان بقدرات مختلفة. يطبّق كلٌّ منهما فقط ما يستطيع فعله حقًا، دون طرق ترمي «غير مدعوم»:

```typescript
class CardProcessor extends ExtensibleComponent {
  constructor(private readonly api: CardApiClient) {
    super();
    this.provide(ChargesExt, {
      authorize: (r) => this.api.post("/authorizations", r),
      capture: (id) => this.api.post(`/authorizations/${id}/capture`, {}),
    });
    this.provide(RefundsExt, { refund: (paymentId) => this.api.post("/refunds", { paymentId }) });
    this.provide(PartialRefundsExt, {
      refundAmount: (paymentId, amountCents, reason) => this.api.post("/refunds", { paymentId, amountCents, reason }),
    });
    this.provide(SubscriptionsExt, {
      subscribe: (customerId, planId) => this.api.post("/subscriptions", { customerId, planId }),
      cancel: async (id) => { await this.api.post(`/subscriptions/${id}/cancel`, {}); },
    });
  }
}

class BankTransferProvider extends ExtensibleComponent {
  constructor(private readonly bank: BankGateway) {
    super();
    this.provide(ChargesExt, {
      authorize: async (r) => ({ authorizationId: await this.bank.createMandate(r.orderId, r.amountCents) }),
      capture: async (id) => ({ paymentId: await this.bank.collect(id) }),
    });
    this.provide(RefundsExt, { refund: async (paymentId) => ({ refundId: await this.bank.reverse(paymentId) }) });
  }
}

interface CardApiClient { post<T>(path: string, body: object): Promise<T> }
interface BankGateway {
  createMandate(orderId: string, amountCents: number): Promise<string>;
  collect(mandateId: string): Promise<string>;
  reverse(paymentId: string): Promise<string>;
}
```

العميل الذي يحتاج إلى قدرة يطلبها ويعالج الغياب عن قصد. يفضّل تدفق الاسترداد في المكتب الخلفي الاستردادات الجزئية، ويلجأ إلى الاستردادات الكاملة حين يُعاد المبلغ كله، وإلا يفتح مهمة يدوية:

```typescript
async function refundFromBackOffice(
  provider: ComponentRoot,
  payment: { id: string; amountCents: number },
  refundCents: number,
  reason: RefundReason,
): Promise<string> {
  const partial = provider.queryExtension(PartialRefundsExt);
  if (partial) {
    return (await partial.refundAmount(payment.id, refundCents, reason)).refundId;
  }

  const full = provider.queryExtension(RefundsExt);
  if (full && refundCents === payment.amountCents) {
    return (await full.refund(payment.id)).refundId;
  }

  return openManualRefundTask(payment.id, refundCents, reason);
}

declare function openManualRefundTask(paymentId: string, cents: number, reason: RefundReason): Promise<string>;
declare const providers: Record<string, ComponentRoot>;

// The admin UI only shows the "Partial refund" button where it will work.
const canPartiallyRefund = providers["sepa-transfer"]?.queryExtension(PartialRefundsExt) !== undefined;
```

حين يضيف معالج البطاقات لاحقًا واجهة استردادات ببيانات وصفية، تنشر `payments.partial-refunds/2` معرّفًا وواجهة جديدين. والمكوّنات التي تدعمها توفّر النسختين كلتيهما؛ ويرقّي العملاء حين يكونون جاهزين.

## متى تستخدمه

- حين تنمو قدرات مكوّن مع الوقت ويجب ألا تكسر العملاء المبنيين مقابل إصدارات سابقة.
- حين تدعم التطبيقات المختلفة لنوع المكوّن نفسه مجموعات جزئية مختلفة من الوظائف.
- حين يُطوَّر العملاء باستقلال عن المكوّنات (مشغّلات، أو مزوّدون، أو امتدادات من أطراف ثالثة) ويحتاجون إلى اكتشاف القدرات وقت التشغيل.
- حين تصمم نموذج مكوّنات ثنائيًا أو عابرًا للغات، حيث الواجهات عقود لا يمكن إعادة ترجمتها معًا.
- حين تتحول واجهة واحدة إلى «واجهة سمينة» مليئة بطرق لا تستطيع بعض التطبيقات الوفاء بها.

## متى لا تستخدمه

- حين تدعم كل التطبيقات العمليات نفسها. فالواجهة الواحدة المتماسكة أبسط ويفحصها المترجم بالكامل.
- حين تتحكم في كل عميل وكل تطبيق وتستطيع تغييرها معًا. أعد هيكلة الواجهة بدلًا من إصدار نسخ منها.
- حين تريد إضافة سلوك إلى كائنات موجودة من الخارج، دون تعاون المكوّن. فذلك [كائن الامتداد](../كائن-الامتداد/)، حيث تُرفق الامتدادات وتُدار منفصلة.
- حين يحتاج كائن إلى تولي أدوار مختلفة على مدى عمره، حسب السياق. فـ[كائن الدور](../كائن-الدور/) ينمذج الأدوار صراحةً كائناتٍ مرفقة.
- حين تكون الحاجة الحقيقية تحويل واجهة إلى أخرى لعميل واحد. استخدم [المحوّل](../المحوّل/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا تتغير الواجهات الموجودة أبدًا، فيستمر العملاء القدامى في العمل | يجب أن يعالج العملاء «غير مدعوم» وقت التشغيل، وهو ما لا يستطيع المترجم فرضه |
| لا توفّر التطبيقات إلا ما تدعمه حقًا | واجهات ومعرّفات أكثر للتسمية والتوثيق والإصدار |
| لا يعتمد العملاء إلا على القدرات التي يستخدمونها | يضيف الاستعلام لاتوجيهًا وكلفة صغيرة وقت التشغيل |
| القدرات قابلة للاكتشاف، ما يتيح واجهات تكيفية وبدائل | يصعب رؤية السطح الكامل للمكوّن دون استعلام أو قراءة التوثيق |
| يدعم التطور المستقل للمكوّنات والعملاء | يجب تعريف قواعد الهوية (هل يعيد الاستعلام مرتين الكائن نفسه؟) واحترامها |

التوتر المحوري بين الأمان الساكن والتطور المستقل. تتيح الواجهة الواحدة للمترجم فحص كل استدعاء، وتعمل جيدًا حين يُشحن كل شيء معًا. وتتخلى واجهات الامتداد عن بعض ذلك الفحص مقابل مكوّنات وعملاء يستطيعون التطور بجداول مختلفة. استخدم معرّفات محددة الأنواع لاستعادة أكبر قدر ممكن من الأمان، وأبقِ عدد واجهات الامتداد متناسبًا مع التنوع الحقيقي بين التطبيقات.

## ملاحظات التنفيذ

- **عامل الواجهات المنشورة غير قابلة للتغيير.** تغيير واجهة بعد نشرها يُبطل النمط. أضف معرّفًا جديدًا بدلًا من ذلك، وضع إصدارًا في الاسم.
- **عرّف قواعد الاستعلام.** يحدد COM أن الاستعلامات انعكاسية، ومتماثلة، ومتعدية، وأن الاستعلام عن الجذر يعيد دائمًا الهوية نفسها. اكتب قواعد مكافئة لنموذج مكوّناتك.
- **استخدم رموزًا محددة الأنواع، لا سلاسل نصية.** المعرّف ذو النوع الوهمي، كما في المثال، يربط الرمز بالواجهة فلا يحتاج المستدعون إلى تحويلات.
- **وفّر قائمة بالقدرات.** تساعد `supportedExtensions()` أدوات الإدارة والتشخيص والاختبارات، وإن كان ينبغي أن يظل العملاء يستعلمون بدلًا من تحليل القائمة.
- **فكّر في دورة الحياة.** تتضمن واجهة الجذر في POSA2 عدّ المراجع حتى تعرف المكوّنات متى يمكن تدميرها. وفي اللغات ذات جمع المهملات يمكنك عادةً إسقاط هذا، لكن المكوّنات التي تحمل اتصالات قد تظل تحتاج إلى `dispose` صريحة.
- **أبقِ الاكتشاف خارج الحلقات الساخنة.** استعلم مرة واحدة، واحتفظ بالمرجع، واستخدمه مرات كثيرة.
- **اختبر المصفوفة.** لكل عميل، اختبر بمكوّن يدعم القدرة وآخر لا يدعمها، حتى يُمارَس المسار البديل.

## استخدامات معروفة

- COM من Microsoft، حيث تشتق كل واجهة من `IUnknown` وتعيد `QueryInterface` واجهات أخرى بالمعرّف GUID؛ ويستشهد POSA2 بـCOM استخدامًا معروفًا رئيسيًا.
- نموذج مكوّنات CORBA (CCM)، الذي تكشف مكوّناته «أوجهًا» متعددة يتنقل العملاء بينها.
- واجهة `IAdaptable` في Eclipse، التي تعيد طريقتها `getAdapter(Class)` كائنًا يطبّق نوعًا مطلوبًا أو `null`.
- آليات الامتداد في OpenGL وVulkan، التي تتيح للتطبيقات الاستعلام عن دعم المشغّل لامتداد مسمّى قبل استخدامه.
- تفاوض القدرات في بروتوكول خادم اللغة (Language Server Protocol)، حيث يعلن العملاء والخوادم أي الميزات الاختيارية يدعمون.

## أنماط ذات صلة

- [كائن الامتداد](../كائن-الامتداد/): يرفق الامتدادات بالكائنات من الخارج ويديرها منفصلة؛ أما واجهة الامتداد فيوفّرها المكوّن نفسه.
- [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/): المبدأ الكامن خلف تقسيم واجهة سمينة واحدة إلى واجهات أدوار.
- [كائن الدور](../كائن-الدور/): ينمذج الأدوار الخاصة بالسياق كائناتٍ منفصلة مرفقة بكائن أساسي.
- [المحوّل](../المحوّل/): تُطبَّق واجهة الامتداد أحيانًا محوّلًا داخليًا فوق نواة المكوّن.
- [الإضافة](../الإضافة/) و[مُهيِّئ المكوّنات](../مُهيِّئ-المكوّنات/): يحمّلان مكوّنات يكتشف العملاء قدراتها بعد ذلك عبر واجهات الامتداد.
- [الواجهة المنفصلة](../الواجهة-المنفصلة/): تنشر الواجهات في حزمة منفصلة عن تطبيقاتها، وهذا يناسب واجهات الامتداد ذات الإصدارات المستقلة.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): تُضاف القدرات الجديدة واجهاتٍ جديدة، دون تعديل المنشورة.

## المراجع وقراءات إضافية

- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. الوصف القانوني لواجهة الامتداد. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Don Box، *Essential COM*، Addison-Wesley، 1998. شرح عميق لـ`IUnknown` و`QueryInterface` وتصميم المكوّنات القائم على الواجهات.
- Microsoft، «IUnknown::QueryInterface(REFIID,void**)»، توثيق Win32. <https://learn.microsoft.com/en-us/windows/win32/api/unknwn/nf-unknwn-iunknown-queryinterface(q)>
- Microsoft، «The Component Object Model». <https://learn.microsoft.com/en-us/windows/win32/com/the-component-object-model>
- Erich Gamma، «Extension Object»، في Robert C. Martin وDirk Riehle وFrank Buschmann (محررون)، *Pattern Languages of Program Design 3*، Addison-Wesley، 1998. النمط الوثيق الصلة لإرفاق الامتدادات من الخارج.
- Robert C. Martin، *Agile Software Development: Principles, Patterns, and Practices*، Prentice Hall، 2002. يناقش مبدأ فصل الواجهات.
- توثيق Eclipse، «IAdaptable». <https://help.eclipse.org/latest/topic/org.eclipse.platform.doc.isv/reference/api/org/eclipse/core/runtime/IAdaptable.html>
- ويكيبيديا، «Component Object Model». <https://en.wikipedia.org/wiki/Component_Object_Model>
