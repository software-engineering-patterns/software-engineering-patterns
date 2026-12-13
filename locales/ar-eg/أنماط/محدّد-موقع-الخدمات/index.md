---
title: محدّد موقع الخدمات
slug: محدّد-موقع-الخدمات
category: object-oriented-design
kind: pattern
summary: وفّر سجلًا مركزيًا تسأله الشيفرة وقت التشغيل عن تطبيق خدمة تحتاجها، فيعتمد المستدعون على السجل بدلًا من الأصناف الملموسة.
aliases:
  - محدد مواقع الخدمات
  - سجل الخدمات داخل العملية
  - Service Locator
  - Service Registry (in-process)
tags:
  - instance-lookup
  - decoupling
  - global-state
  - dependency-management
related:
  - حقن-التبعيات
  - عكس-التحكم
  - السجل
  - المفرد
  - الكائن-الفارغ
  - سجل-الخدمات
  - الإضافة
  - بديل-الاختبار
---
# محدّد موقع الخدمات

## ملخص

محدد مواقع الخدمات كائن يعرف كيف يحصل على كل خدمة قد يحتاجها التطبيق. الشيفرة التي تحتاج إلى بوابة دفع أو مسجّل تطلبها من المحدد (`locator.get(PaymentGateway)`) بدلًا من بناء صنف ملموس. وهو يفصل المستدعين عن التطبيقات، لكن كل مستدعٍ صار يعتمد على المحدد ويخفي تبعياته الحقيقية داخل أجسام الطرق، ولهذا يعامله كثير من الممارسين بديلًا احتياطيًا لـ[حقن التبعيات](../حقن-التبعيات/) لا خيارًا أول.

## أسماء أخرى

يُسمّى أحيانًا سجل خدمات داخل العملية. لا تخلطه بـ[سجل الخدمات](../سجل-الخدمات/) في الخدمات المصغّرة، الذي يتتبع مواقع الشبكة لنسخ الخدمات العاملة؛ فالاثنان يتشاركان فكرة لكنهما يحلّان مشكلات مختلفة بمقاييس مختلفة.

## الغرض

فصل الشيفرة التي تستخدم خدمة عن الشيفرة التي تختار تطبيق الخدمة وتنشئه، بتوجيه كل طلب لخدمة عبر نقطة بحث واحدة معروفة يمكن تهيئتها عند بدء التشغيل أو تغييرها وقت التشغيل.

## المشكلة

تقبل منصة التجارة الإلكترونية لديك خطافات ويب (webhooks) من دزينة شركاء: مزوّدي دفع، وشركات شحن، وأسواق. يحمّل إطار عمل صغير صنف معالج بالاسم من التهيئة ويستدعيه بـ`new HandlerClass()`؛ كُتب قبل سنوات، وتعتمد عليه فرق كثيرة، ويستدعي دائمًا مُنشئًا بلا معاملات.

تحتاج `CarrierStatusHandler` إلى مستودع الطلبات، وخدمة الإشعارات، وساعة. ولا تستطيع تلقيها عبر مُنشئها، فبنتها النسخة الأولى بنفسها:

```typescript
export class CarrierStatusHandler {
  private readonly orders = new PostgresOrderRepository(process.env.DATABASE_URL!);
  private readonly notifications = new SmsNotifier(process.env.SMS_KEY!);
  // ...
}
```

الآن يفتح كل معالج مجمّع قاعدة بيانات خاصًا به، وتحتاج الاختبارات إلى بنية تحتية حقيقية، وتغيير مزوّد الرسائل القصيرة يعني تحرير ثلاثين صنف معالج. ولا تستطيع تغيير إطار العمل هذا الربع. تحتاج إلى طريقة تمكّن الشيفرة التي تُنشأ خارج سيطرتك من الحصول على خدمات مشتركة قابلة للتهيئة.

## السياق والقوى المؤثرة

- **بعض الكائنات تبنيها شيفرة لا تتحكم فيها.** تستدعي أطر العمل القديمة، والمحمّلات القائمة على الانعكاس، وبعض أدوات الواجهات مُنشئات بلا معاملات.
- **يجب أن تُختار التطبيقات في مكان واحد.** يحتاج الإنتاج والتجهيز والاختبارات إلى خدمات مختلفة دون تحرير المستهلكين.
- **ينبغي أن تُشارَك الخدمات.** مجمّع قاعدة بيانات واحد وعميل HTTP واحد لكل عملية، لا واحد لكل معالج.
- **ينبغي أن تكون التبعيات مرئية.** ينبغي أن يعرف القارئ ما يحتاجه الصنف دون قراءة كل جسم طريقة.
- **ينبغي أن تكون الاختبارات معزولة.** من السهل ترك سجل عام تتشاركه كل الاختبارات متسخًا.
- **ينبغي أن تكون الإخفاقات مبكرة.** اكتشاف تسجيل مفقود في الثالثة فجرًا عند أول خطاف ويب من نوع نادر أسوأ من الإخفاق عند بدء التشغيل.

## الحل

أنشئ كائن محدد بعمليتين: تسجيل تطبيق لمفتاح خدمة، والحصول على التطبيق لمفتاح. هيّئه مرة واحدة عند بدء التشغيل (المكان نفسه الذي كان [حقن التبعيات](../حقن-التبعيات/) سيبني فيه مخطط كائناته). ويستدعي المستهلكون `get` حين يحتاجون إلى خدمة.

المشاركون هم:

- **واجهة الخدمة**: ما يعتمد عليه المستهلكون، مثل `OrderRepository`.
- **مفتاح الخدمة**: يعرّف خدمة. في TypeScript، لا توجد الواجهات وقت التشغيل، فالمفاتيح رموز محددة الأنواع (`symbol` أو كائن يحمل نوعًا وهميًا).
- **محدد مواقع الخدمات**: السجل. يربط المفاتيح بنسخ أو بمصانع، وقد يخزّن النسخ مؤقتًا.
- **المهيِّئ**: شيفرة بدء التشغيل التي تسجّل التطبيقات.
- **المستهلك**: الشيفرة التي تطلب الخدمات من المحدد.

تؤطّر مقالة مارتن فاولر عام 2004 الاختيار بوضوح. كلا محدد مواقع الخدمات وحقن التبعيات يزيلان الاعتماد على الأصناف الملموسة؛ ويختلفان في الاتجاه. مع حقن التبعيات، تُدفع التبعية إلى الصنف ولا يذكر الصنف الآلية أبدًا. ومع محدد مواقع الخدمات، يسحب الصنف التبعية ويجب أن يعرف بالمحدد. وكلاهما شكل من أشكال الفصل، لكن حقن التبعيات وحده [عكس التحكم](../عكس-التحكم/) كامل للحصول على التبعيات.

كثيرًا ما يُجعل المحدد قابلًا للوصول متغيرًا عامًا ([المفرد](../المفرد/) أو ساكنًا)، وهذا مصدر أغلب مشكلاته. والمحدد الذي يُمرَّر صراحةً إلى الأماكن القليلة التي تحتاجه يحتفظ بأغلب الفوائد وبكلف أقل.

## البنية

```mermaid
classDiagram
    class ServiceLocator {
        -factories: Map
        -instances: Map
        +register(key, factory)
        +get(key) T
        +verify(keys)
    }
    class CarrierStatusHandler {
        +handle(event)
    }
    class OrderRepository {
        <<interface>>
    }
    class Notifier {
        <<interface>>
    }
    class Startup {
        +configure()
    }
    CarrierStatusHandler ..> ServiceLocator : get(Orders), get(Notify)
    Startup ..> ServiceLocator : register(...)
    ServiceLocator ..> OrderRepository : returns
    ServiceLocator ..> Notifier : returns
    OrderRepository <|.. PostgresOrderRepository
    Notifier <|.. SmsNotifier
```

عند بدء التشغيل يسجّل المهيِّئ مصنعًا لكل مفتاح. وحين ينشئ إطار العمل `CarrierStatusHandler`، يطلب المعالج من المحدد الخدمات التي يحتاجها. يستدعي المحدد المصنع عند أول استخدام، ويخزّن النسخة مؤقتًا، ويعيدها. ويعتمد المعالج على الواجهات وعلى المحدد، لا على `PostgresOrderRepository` أو `SmsNotifier` أبدًا.

## مثال

يُبقي المحدد محدد الأنواع المترجمَ في صفك. يحمل `ServiceKey<T>` نوع الخدمة فتعيد `get` النوع الصحيح دون تحويلات عند موضع الاستدعاء.

```typescript
export class ServiceKey<T> {
  declare readonly _type: T; // phantom field: carries T at compile time only
  constructor(readonly name: string) {}
}

export class ServiceLocator {
  readonly #factories = new Map<ServiceKey<unknown>, () => unknown>();
  readonly #instances = new Map<ServiceKey<unknown>, unknown>();

  register<T>(key: ServiceKey<T>, factory: () => T): void {
    this.#factories.set(key, factory);
    this.#instances.delete(key);
  }

  get<T>(key: ServiceKey<T>): T {
    if (this.#instances.has(key)) return this.#instances.get(key) as T;
    const factory = this.#factories.get(key);
    if (!factory) throw new Error(`No service registered for ${key.name}`);
    const instance = factory() as T;
    this.#instances.set(key, instance);
    return instance;
  }

  // Fail at startup, not on the first request that needs a missing service.
  verify(keys: readonly ServiceKey<unknown>[]): void {
    const missing = keys.filter((k) => !this.#factories.has(k)).map((k) => k.name);
    if (missing.length) throw new Error(`Missing services: ${missing.join(", ")}`);
  }
}
```

تعيش عقود الخدمات ومفاتيحها معًا، في وحدة يستطيع المستهلكون استيرادها دون جلب أي تطبيق:

```typescript
export interface Order { id: string; customerPhone: string; status: "paid" | "shipped" | "delivered" }

export interface OrderRepository {
  find(id: string): Promise<Order | undefined>;
  updateStatus(id: string, status: Order["status"]): Promise<void>;
}

export interface Notifier {
  text(phone: string, message: string): Promise<void>;
}

export const Services = {
  orders: new ServiceKey<OrderRepository>("OrderRepository"),
  notifier: new ServiceKey<Notifier>("Notifier"),
} as const;

// One process-wide locator, configured at startup.
export const locator = new ServiceLocator();
```

ما زال إطار العمل القديم يبني المعالج دون معاملات. وهو يحل خدماته في المُنشئ، لا في عمق الطرق، فتُسرد تبعياته على الأقل في مكان واحد واضح:

```typescript
interface CarrierEvent { orderId: string; status: "in_transit" | "delivered" }

export class CarrierStatusHandler {
  readonly #orders = locator.get(Services.orders);
  readonly #notifier = locator.get(Services.notifier);

  async handle(event: CarrierEvent): Promise<void> {
    const order = await this.#orders.find(event.orderId);
    if (!order) return; // unknown order: ignore, carrier retries are noisy
    if (event.status === "delivered" && order.status !== "delivered") {
      await this.#orders.updateStatus(order.id, "delivered");
      await this.#notifier.text(order.customerPhone, `Order ${order.id} was delivered.`);
    }
  }
}
```

يسجّل بدء التشغيل التطبيقات الحقيقية ويتحقق من التسجيلات قبل قبول الحركة:

```typescript
import { PostgresOrderRepository } from "./infra/postgres-orders.js";
import { SmsNotifier } from "./infra/sms.js";
import { createPool } from "./infra/db.js";

const pool = await createPool(process.env.DATABASE_URL ?? "postgres://localhost/shop");
locator.register(Services.orders, () => new PostgresOrderRepository(pool));
locator.register(Services.notifier, () => new SmsNotifier(process.env.SMS_KEY ?? ""));
locator.verify(Object.values(Services));
```

يستبدل الاختبار التسجيلات قبل إنشاء المعالج. هذا يعمل، لكن لاحظ الكلفة: لا شيء في توقيع المعالج أخبر الاختبار بالخدمات التي يجب تسجيلها، ويجب إعادة ضبط المتغير العام حتى لا يرى الاختبار التالي هذه البدائل المزيفة.

```typescript
const texts: string[] = [];
locator.register(Services.orders, () => ({
  find: async (id) => ({ id, customerPhone: "+15550100", status: "shipped" }),
  updateStatus: async () => {},
}));
locator.register(Services.notifier, () => ({ text: async (_phone, msg) => void texts.push(msg) }));

await new CarrierStatusHandler().handle({ orderId: "o-42", status: "delivered" });
console.log(texts); // ["Order o-42 was delivered."]
```

أنظف خطوة على المدى الطويل هي جعل المحدد جذر التركيب لجزيرة صغيرة: دع إطار العمل ينشئ محوّلًا رفيعًا يحل الخدمات من المحدد ويمررها إلى `CarrierStatusService` عبر مُنشئها. فيعيش استدعاء المحدد عند حد واحد، والمنطق الذي تحته شيفرة عادية بحقن التبعيات.

## متى تستخدمه

- حين تُنشأ الكائنات بإطار عمل أو محمّل لا تستطيع تغييره ولا يستدعي إلا مُنشئات بلا معاملات.
- حين تضيف الفصل لاحقًا إلى قاعدة شيفرة قديمة كبيرة لا يزال تمرير معاملات المُنشئ عبر كل طبقة فيها غير ممكن. فالمحدد خطوة وسيطة معقولة نحو حقن التبعيات.
- حين يجب أن يتيح مضيف إضافات للإضافات المكتوبة باستقلال الحصول على خدمات المضيف (التسجيل، والتهيئة، والتخزين) دون أن يعرف المضيف مُنشئات الإضافات.
- حين تحتاج لعبة أو محاكاة إلى خدمات قليلة عابرة حقًا (الصوت، والإدخال، والتسجيل) يستخدمها كل كائن تقريبًا، وتفضّل قاعدة الشيفرة أصلًا الوصول العام؛ ويناقش كتاب *Game Programming Patterns* لروبرت نيستروم هذه الحالة.
- حين تحتاج إلى تبديل خدمة وقت التشغيل عبر العملية كلها (مثل استبدال الصوت بـ[الكائن الفارغ](../الكائن-الفارغ/) صامت حين يُفقد الجهاز).

## متى لا تستخدمه

- حين تتحكم في إنشاء الكائنات. استخدم [حقن التبعيات](../حقن-التبعيات/) عبر المُنشئات؛ فهو يجعل التبعيات مرئية وقابلة للفحص من المترجم.
- حين تكتب مكتبة قابلة لإعادة الاستخدام. فالمكتبة التي تستدعي محددًا عامًا تجبر كل مستهلك على تهيئة ذلك المحدد؛ اقبل التبعيات معاملات بدلًا من ذلك.
- حين تملك حاوية حقن تبعيات أصلًا ويغريك استدعاء `container.resolve()` من أصناف التطبيق. فهذا يحوّل الحاوية إلى محدد ويتخلى عن الفوائد التي تبنيتها من أجلها.
- حين تعمل الاختبارات متوازية في العملية نفسها وتتشارك المحدد العام؛ فتسجيلات اختبار ستتسرب إلى آخر.
- حين تحتاج إلى إيجاد خدمات عبر شبكة. فذلك [سجل الخدمات](../سجل-الخدمات/) مع اكتشاف من جهة العميل أو الخادم، لا محدد داخل العملية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعمل حيث لا تستطيع التحكم في المُنشئات | التبعيات مخفية في أجسام الطرق؛ والتواقيع تكذب بشأن ما يحتاجه الصنف |
| يعتمد المستهلكون على الواجهات، لا الأصناف الملموسة | صار كل مستهلك يعتمد على المحدد نفسه |
| سهل الإدخال تدريجيًا في الشيفرة القديمة | تفشل التسجيلات المفقودة وقت التشغيل، وربما بعد بدء التشغيل بوقت طويل |
| يمكن تبديل التطبيقات عالميًا وقت التشغيل | الحالة العامة القابلة للتغيير تعقّد الاختبارات وتشغيلها المتوازي |
| تتجنب المصانع الكسولة بناء خدمات غير مستخدمة | إعادة الاستخدام في تطبيق آخر تتطلب إحضار المحدد وتهيئته معه |

التوتر المحوري بين المدى والصدق. يستطيع المحدد الوصول إلى أي كائن في أي مكان، بما فيها الكائنات التي تنشئها شيفرة لا تملكها، وذلك المدى سبب بقائه في أطر العمل والأنظمة القديمة. والثمن أن التبعيات الحقيقية للصنف لم تعد مذكورة في واجهته، فلا يستطيع المترجم فحصها ولا يستطيع القارئ رؤيتها. وحجة مارك سيمان، الواسعة الاستشهاد، بأن محدد مواقع الخدمات نمط مضاد تقوم على هذه النقطة بالضبط. عامل المحدد أداة حدود: استخدمه حيث يكون الإنشاء خارج يدك، وحُل مرة واحدة عند ذلك الحد، واحقن من هناك إلى الداخل.

## ملاحظات التنفيذ

- **استخدم مفاتيح محددة الأنواع.** المفاتيح النصية مع تحويلات `as` عند كل موضع استدعاء تستدعي الأخطاء المطبعية والأنواع الخاطئة. ويُبقي `ServiceKey<T>` أو رمز قائم على صنف عمليات البحث آمنة الأنواع.
- **حُل في المُنشئ، لا في الطرق.** سحب الخدمات في أعلى الصنف يوثّق التبعيات على الأقل في مكان واحد ويفشل عند الإنشاء لا في منتصف العملية.
- **تحقق عند بدء التشغيل.** افحص أن كل مفتاح متوقع مسجّل قبل خدمة الحركة.
- **قرّر الأعمار صراحةً.** يخزّن المثال نسخة واحدة لكل مفتاح. إن احتجت إلى نسخ لكل طلب، فسجّل مصنعًا ووثّق أن `get` تنشئ كائنًا جديدًا في كل مرة، أو أنشئ محددًا فرعيًا محدود النطاق لكل طلب.
- **وفّر قيمة افتراضية آمنة.** يوصي نيستروم بتسجيل [الكائن الفارغ](../الكائن-الفارغ/) افتراضيًا (مثل خدمة صوت صامتة) حتى يتدهور المزوّد المفقود برشاقة بدلًا من الانهيار. ولا تستخدم هذا إلا للخدمات التي يكون فيها «عدم فعل شيء» مقبولًا حقًا.
- **أعد الضبط في الاختبارات.** امنح المحدد طريقة لمسح التسجيلات أو التقاطها واستعادتها، واستدعها في تفكيك الاختبار. والأفضل من ذلك، مرّر نسخة محدد جديدة إلى الشيفرة قيد الاختبار.
- **لا تخفِ المحدد خلف مزيد من المتغيرات العامة.** `Locator.instance` ساكنة مع `Locator.get` ساكنة تصعّب الاستبدال. وتمرير المحدد إلى الأماكن القليلة التي تحتاجه تحسين رخيص.

## استخدامات معروفة

- استخدمت تطبيقات Java EE تقليديًا عمليات بحث JNDI (Java Naming and Directory Interface) للحصول على مصادر البيانات ومكوّنات المؤسسات؛ ويوثّق كتاب *Core J2EE Patterns* محدد مواقع الخدمات غلافًا حول عمليات البحث تلك.
- في .NET، `IServiceProvider.GetService` واجهة محدد؛ وتنصح إرشادات حقن التبعيات من Microsoft بعدم استخدامها محدد خدمات في شيفرة التطبيق.
- تعيد `Context.getSystemService` في Android خدمات المنصة مثل مدير الموقع أو الإشعارات بالاسم.
- يمكن استخدام `Injector.get` في Angular محددًا، وإن كانت شيفرة Angular تفضّل عادةً حقن المُنشئ أو دالة `inject()`.
- تكشف محركات الألعاب عادةً خدمات المحرك (الصوت، والإدخال، والفيزياء) عبر وصول عام على طريقة المحدد، كما يصف *Game Programming Patterns*.

## أنماط ذات صلة

- [حقن التبعيات](../حقن-التبعيات/): البديل الرئيسي؛ تُدفع التبعيات إلى الداخل بدلًا من سحبها، فتبقى مرئية.
- [عكس التحكم](../عكس-التحكم/): المبدأ الأوسع؛ يعكس المحدد اختيار التطبيق لكن لا يعكس فعل الحصول عليه.
- [السجل](../السجل/): نمط المؤسسات لدى فاولر لكائن معروف يجد كائنات أخرى؛ ومحدد مواقع الخدمات سجل متخصص في الخدمات.
- [المفرد](../المفرد/): كثيرًا ما تُطبَّق المحددات مفردات وترث مشكلاتها مع الحالة العامة.
- [الكائن الفارغ](../الكائن-الفارغ/): تسجيل افتراضي معقول حتى لا تفعل الخدمة المفقودة شيئًا بدلًا من الإخفاق.
- [سجل الخدمات](../سجل-الخدمات/): القريب الموزّع الذي يربط أسماء الخدمات بعناوين الشبكة.
- [الإضافة](../الإضافة/): كثيرًا ما تحصل الإضافات على خدمات المضيف عبر محدد يُسلَّم إليها وقت التحميل.
- [بديل الاختبار](../بديل-الاختبار/): البدائل المزيفة التي تسجّلها في المحدد أثناء الاختبارات.

## المراجع وقراءات إضافية

- Martin Fowler، «Inversion of Control Containers and the Dependency Injection pattern»، martinfowler.com، 2004. المقارنة القياسية بين محدد مواقع الخدمات وحقن التبعيات. <https://martinfowler.com/articles/injection.html>
- Deepak Alur وJohn Crupi وDan Malks، *Core J2EE Patterns: Best Practices and Design Strategies*، الطبعة الثانية، Prentice Hall، 2003. يحتوي نمط محدد مواقع الخدمات لعمليات بحث JNDI.
- Mark Seemann، «Service Locator is an Anti-Pattern»، blog.ploeh.dk، 2010. <https://blog.ploeh.dk/2010/02/03/ServiceLocatorisanAnti-Pattern/>
- Mark Seemann وSteven van Deursen، *Dependency Injection Principles, Practices, and Patterns*، Manning، 2019. يتناول محدد مواقع الخدمات في فصل الأنماط المضادة. <https://www.manning.com/books/dependency-injection-principles-practices-patterns>
- Robert Nystrom، *Game Programming Patterns*، Genever Benning، 2014، «Service Locator». <https://gameprogrammingpatterns.com/service-locator.html>
- Microsoft، «Dependency injection guidelines»، Microsoft Learn. <https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection/guidelines>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، «Registry». <https://martinfowler.com/eaaCatalog/registry.html>
- ويكيبيديا، «Service locator pattern». <https://en.wikipedia.org/wiki/Service_locator_pattern>
