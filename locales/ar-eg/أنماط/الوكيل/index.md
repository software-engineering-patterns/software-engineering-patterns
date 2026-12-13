---
title: الوكيل
slug: الوكيل
category: object-oriented-design
kind: pattern
summary: ضع كائنًا نائبًا بالواجهة نفسها أمام كائن حقيقي للتحكم في الوصول إليه، سواء كان ذلك باستدعائه عبر شبكة، أو بإنشائه بتكاسل، أو بالتحقق من الصلاحيات أولًا.
aliases:
  - الوكيل
  - البديل
  - Proxy
  - Surrogate
tags:
  - gof
  - structural
  - access-control
  - lazy-loading
  - remote-objects
related:
  - المزخرف
  - المحوّل
  - الواجهة
  - التحميل-الكسول
  - التهيئة-الكسولة
  - السفير
  - الوكيل-الذكي
  - استدعاء-الإجراء-البعيد
---
# الوكيل

## ملخص

يطبّق الوكيل الواجهة نفسها التي يطبّقها كائن حقيقي ما (الموضوع) ويجلس بينه وبين عملائه. يظن العملاء أنهم يتحدثون إلى الموضوع؛ ويقرر الوكيل متى يصل الاستدعاء إليه، وهل يصل، وكيف. والأنواع الكلاسيكية هي الوكيل البعيد (يعيش الموضوع في عملية أخرى)، والوكيل الافتراضي (الموضوع مكلف ولا يُنشأ إلا عند الحاجة)، ووكيل الحماية (يجب أن يكون المستدعون مأذونًا لهم بإجراء العملية).

## أسماء أخرى

البديل (Surrogate)، وهو الاسم البديل الذي يعطيه كتاب Design Patterns. وتسمّي أطر عمل كثيرة الوكلاء البعيدين المولَّدين «stubs» أو «client stubs».

## الغرض

توفير بديل أو عنصر نائب عن كائن آخر للتحكم في الوصول إليه. والتركيز على *التحكم*: يدير الوكيل العلاقة مع الموضوع، بما في ذلك أين يعيش، ومتى يوجد، ومن يحق له استخدامه.

## المشكلة

تحتاج خدمة الطلبات لديك إلى مستويات المخزون من خدمة المخزون، التي تعمل في مكان آخر وتكشف واجهة HTTP. تستدعي شيفرة الطلبات `inventory.available(sku)` في اثني عشر موضعًا، وتستدعي بضع شاشات إدارية `inventory.adjust(sku, delta, reason)` لتصحيح الأعداد بعد جرد المخزون.

تظهر ثلاث مشكلات. أولًا، يبني كل موضع استدعاء عناوين URL، ويضيف ترويسات المصادقة، ويحلل JSON، ويحوّل أخطاء HTTP، فتتسرب الشبكة إلى منطق الأعمال وتحتاج اختبارات الوحدات إلى محاكاة HTTP. ثانيًا، بناء العميل مكلف: فهو يحل عنوان الخدمة عبر الاكتشاف ويحمّل شهادات عميل TLS (أمن طبقة النقل). وتدفع أدوات سطر الأوامر التي لا تلمس المخزون أبدًا كلفة بدء التشغيل تلك لأن العميل يُنشأ بشغف عند الإقلاع. ثالثًا، يجب تقييد التعديلات: لا يجوز تعديل المخزون إلا للموظفين ذوي الدور المناسب، والتعديلات الكبيرة تحتاج إلى مشرف. واليوم يُنسخ هذا الفحص في الشاشتين الإداريتين اللتين تعرفان به، ونسيته شاشة ثالثة أضيفت الشهر الماضي.

للمشكلات الثلاث الشكل نفسه. يحتاج شيء ما إلى الوقوف بين المستدعين والمخزون الحقيقي، بالواجهة نفسها تمامًا، حتى يبقى المستدعون غافلين.

## السياق والقوى المؤثرة

- **ينبغي أن يبرمج العملاء وفق واجهة واحدة.** يريد منطق الطلبات `InventoryService`، لا تفاصيل HTTP أو الاكتشاف أو التفويض.
- **الموضوع بعيد أو مكلف أو حساس.** وكل من هذه يستدعي نوعًا مختلفًا من التحكم.
- **يجب أن يكون التحكم متسقًا.** فحص الصلاحيات الذي يجب على كل مستدعٍ أن يتذكره سيُنسى في النهاية.
- **قابلية الاستبدال مهمة.** ينبغي أن تستطيع الاختبارات والأدوات إحلال كائن مزيّف أو تطبيق محلي دون تغيير المستدعين.
- **الشفافية ليست كاملة أبدًا.** قد يفشل الاستدعاء البعيد وهو أبطأ من المحلي؛ وقد يفشل الكائن الكسول عند أول استخدام. ولا يستطيع الوكيل إخفاء ذلك تمامًا.
- **تضيف كل طبقة زمن انتظار ولاتوجيهًا،** وهذا مهم في المسارات الساخنة.

## الحل

عرّف واجهة الموضوع واجعل الوكيل يطبّقها. يحمل الوكيل مرجعًا إلى الموضوع الحقيقي (أو يعرف كيف يحصل عليه). تؤدي كل طريقة منطق التحكم المناسب لنوع الوكيل ثم تمرر إلى الموضوع، أو، في حالة الوكيل البعيد، ترسل الطلب عبر الشبكة بنفسها.

المشاركون هم:

- **الموضوع**: الواجهة التي يتشاركها الكائن الحقيقي والوكيل، وهي هنا `InventoryService`.
- **الموضوع الحقيقي**: الكائن الذي يمثّله الوكيل. وفي الوكيل البعيد يعيش الموضوع الحقيقي في عملية أخرى، والوكيل ممثله المحلي.
- **الوكيل**: يطبّق واجهة الموضوع ويتحكم في الوصول. والأنواع الشائعة:
  - *الوكيل البعيد*: يرمّز الاستدعاءات ويرسلها إلى موضوع في فضاء عناوين آخر (`RemoteInventory`).
  - *الوكيل الافتراضي*: يؤجل إنشاء الموضوع المكلف حتى أول استخدام له (`LazyInventory`).
  - *وكيل الحماية*: يتحقق من صلاحيات المستدعي قبل التمرير (`AuthorizingInventory`).
  - *المرجع الذكي*: يضيف مسك دفاتر عند الوصول، مثل عدّ المراجع، أو القفل، أو التخزين المؤقت.

الفرق عن [المزخرف](../المزخرف/) في الغرض، لا في الشكل. يضيف المزخرف مسؤوليات اختيارية يكدّسها العميل كما يشاء؛ أما الوكيل فيتحكم في الوصول إلى موضوعه ويقرر عادةً بنفسه كيف يُنشأ الموضوع أو يُبلَغ.

## البنية

```mermaid
classDiagram
    class InventoryService {
        <<interface>>
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class RemoteInventory {
        -baseUrl: string
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class LazyInventory {
        -subject: Promise~InventoryService~
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class AuthorizingInventory {
        -subject: InventoryService
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class OrderService
    OrderService --> InventoryService
    InventoryService <|.. RemoteInventory
    InventoryService <|.. LazyInventory
    InventoryService <|.. AuthorizingInventory
    AuthorizingInventory o--> InventoryService : guards
    LazyInventory o--> InventoryService : creates on first use
    RemoteInventory ..> InventoryAPI : HTTP
```

لا يعتمد `OrderService` إلا على `InventoryService`. ووقت التشغيل يتلقى `AuthorizingInventory`، الذي يحرس `LazyInventory`، الذي يبني `RemoteInventory` عند أول استخدام؛ ثم يتحدث الوكيل البعيد بلغة HTTP إلى خدمة المخزون الحقيقية. وكل وكيل غير مرئي للمستدعي.

## مثال

واجهة الموضوع والوكيل البعيد. تعيش كل تفاصيل الشبكة هنا، فلا يرى المستدعون عنوان URL أبدًا.

```typescript
interface InventoryService {
  available(sku: string): Promise<number>;
  /** Returns the new on-hand quantity. */
  adjust(sku: string, delta: number, reason: string): Promise<number>;
}

class InventoryUnavailableError extends Error {}
class ForbiddenError extends Error {}

class RemoteInventory implements InventoryService {
  constructor(private readonly baseUrl: URL, private readonly accessToken: () => Promise<string>) {}

  async available(sku: string): Promise<number> {
    const body = await this.call<{ available: number }>("GET", `/v1/skus/${encodeURIComponent(sku)}/availability`);
    return body.available;
  }

  async adjust(sku: string, delta: number, reason: string): Promise<number> {
    const body = await this.call<{ onHand: number }>("POST", `/v1/skus/${encodeURIComponent(sku)}/adjustments`, { delta, reason });
    return body.onHand;
  }

  private async call<T>(method: "GET" | "POST", path: string, payload?: object): Promise<T> {
    let res: Response;
    try {
      res = await fetch(new URL(path, this.baseUrl), {
        method,
        headers: { authorization: `Bearer ${await this.accessToken()}`, "content-type": "application/json" },
        body: payload ? JSON.stringify(payload) : undefined,
        signal: AbortSignal.timeout(2_000),
      });
    } catch (err) {
      throw new InventoryUnavailableError("inventory service unreachable", { cause: err });
    }
    if (res.status === 403) throw new ForbiddenError("inventory service refused the request");
    if (!res.ok) throw new InventoryUnavailableError(`inventory service returned ${res.status}`);
    return (await res.json()) as T;
  }
}
```

يؤجل الوكيل الافتراضي الإعداد المكلف حتى أول استدعاء، ويشارك عملية إنشاء واحدة جارية بين المستدعين المتزامنين:

```typescript
class LazyInventory implements InventoryService {
  private subject: Promise<InventoryService> | undefined;

  constructor(private readonly create: () => Promise<InventoryService>) {}

  private real(): Promise<InventoryService> {
    this.subject ??= this.create().catch((err: unknown) => {
      this.subject = undefined; // allow a later call to retry creation
      throw err;
    });
    return this.subject;
  }

  async available(sku: string) { return (await this.real()).available(sku); }
  async adjust(sku: string, delta: number, reason: string) { return (await this.real()).adjust(sku, delta, reason); }
}
```

يفرض وكيل الحماية القواعد في مكان واحد بالضبط. تمر القراءات مباشرة؛ وتُفحص عمليات الكتابة:

```typescript
interface Principal { userId: string; roles: ReadonlySet<string> }

class AuthorizingInventory implements InventoryService {
  constructor(
    private readonly subject: InventoryService,
    private readonly currentPrincipal: () => Principal,
    private readonly supervisorThreshold = 100,
  ) {}

  available(sku: string) { return this.subject.available(sku); }

  adjust(sku: string, delta: number, reason: string) {
    const who = this.currentPrincipal();
    if (!who.roles.has("inventory:adjust")) {
      return Promise.reject(new ForbiddenError(`${who.userId} may not adjust stock`));
    }
    if (Math.abs(delta) > this.supervisorThreshold && !who.roles.has("inventory:supervisor")) {
      return Promise.reject(new ForbiddenError(`adjustments over ${this.supervisorThreshold} units need a supervisor`));
    }
    return this.subject.adjust(sku, delta, `${reason} [by ${who.userId}]`);
  }
}
```

يحدث الربط مرة واحدة. يتلقى المستدعون `InventoryService` ولا يعرفون أبدًا أي الوكلاء يقفون أمام الحقيقي:

```typescript
declare function discoverService(name: string): Promise<URL>;
declare function loadClientToken(): Promise<string>;
declare function currentPrincipal(): Principal; // e.g. read from per-request context

const inventory: InventoryService = new AuthorizingInventory(
  new LazyInventory(async () => new RemoteInventory(await discoverService("inventory"), loadClientToken)),
  currentPrincipal,
);

class OrderService {
  constructor(private readonly inventory: InventoryService) {}

  async canFulfill(lines: readonly { sku: string; quantity: number }[]): Promise<boolean> {
    const levels = await Promise.all(lines.map((l) => this.inventory.available(l.sku)));
    return lines.every((l, i) => levels[i]! >= l.quantity);
  }
}

const orders = new OrderService(inventory);
console.log(await orders.canFulfill([{ sku: "BEAN-1KG", quantity: 2 }]));
```

لدى JavaScript أيضًا كائن `Proxy` مدمج يعترض الوصول إلى الخصائص على أي كائن. وهو الميزة اللغوية الكامنة خلف كثير من الوكلاء الديناميكيين، ويمكنه بناء وكيل عام دون كتابة طريقة لكل عضو في الواجهة:

```typescript
function traced<T extends object>(target: T, onCall: (method: string, ms: number) => void): T {
  return new Proxy(target, {
    get(obj, prop, receiver) {
      const value: unknown = Reflect.get(obj, prop, receiver);
      if (typeof value !== "function") return value;
      return async (...args: unknown[]) => {
        const started = performance.now();
        try {
          return await value.apply(obj, args);
        } finally {
          onCall(String(prop), performance.now() - started);
        }
      };
    },
  });
}

const observed = traced(inventory, (method, ms) => console.log(`inventory.${method} took ${ms.toFixed(1)} ms`));
```

الوكلاء العامون مثل `traced` مريحون لكنهم يتجاوزون رؤية المترجم لكل طريقة، فادّخرهم للهموم الموحدة حقًا واختبرهم جيدًا.

## متى تستخدمه

- حين يعيش الكائن الحقيقي في عملية أو آلة أخرى وتريد أن يستخدمه المستدعون عبر واجهة محلية (الوكيل البعيد، client stub).
- حين يكون إنشاء الكائن الحقيقي أو تحميله مكلفًا، ومسارات شيفرة كثيرة لا تستخدمه أبدًا (الوكيل الافتراضي).
- حين يجب فحص الوصول باتساق قبل بلوغ الكائن الحقيقي (وكيل الحماية).
- حين تحتاج إلى مسك دفاتر عند كل وصول: عدّ المراجع، أو القفل، أو التدقيق، أو تخزين النتائج مؤقتًا، أو تتبع الحالة المتسخة (المرجع الذكي).
- حين تريد استبدال الكائن الحقيقي في الاختبارات أو الأدوات دون تغيير المستدعين.

## متى لا تستخدمه

- حين تريد إضافة سلوك اختياري يختاره العميل، مثل التسجيل أو المقاييس، في طبقات قابلة للتكديس. فذلك [المزخرف](../المزخرف/)، حتى لو بدت الشيفرة متشابهة.
- حين تختلف الواجهة التي يحتاجها العميل عن واجهة الموضوع. فذلك [المحوّل](../المحوّل/).
- حين تريد واجهة أبسط فوق عدة كائنات. فتلك [الواجهة](../الواجهة/).
- حين يضلّل إخفاءُ الشبكة المستدعين. فالاستدعاء البعيد الذي يبدو محليًا يدعو إلى استخدام ثرثار ثقيل بزمن الانتظار؛ وتنطبق [مغالطات الحوسبة الموزعة](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing). وأحيانًا يكون العميل غير المتزامن صراحةً وخشن الحبيبات أصدق من وكيل شفاف.
- حين يكون مكان الهمّ خارج العملية، مثل TLS المتبادل، أو إعادة المحاولة، أو التوجيه لكل استدعاء صادر من خدمة. فيتولى [السفير](../السفير/) أو وكيل شبكة الخدمات ذلك دون تغييرات في الشيفرة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يبقى المستدعون جاهلين بالموقع ودورة الحياة وقواعد الوصول | قد تخفي الشفافية زمن انتظار وأنماط إخفاق ينبغي أن يحترمها المستدعون |
| يعيش التحكم في الوصول ومسك الدفاتر في مكان واحد | طبقة إضافية لتصحيح الأخطاء، وتطول آثار المكدس |
| لا تُنشأ المواضيع المكلفة إلا عند الحاجة | ينقل الإنشاء الكسول الإخفاقات من بدء التشغيل إلى أول استخدام، فيصعب اكتشافها |
| استبدال سهل للاختبارات والأدوات المحلية | تختلف فحوص الهوية (`===`، `instanceof`) بين الوكيل والموضوع |
| يغطي الوكلاء العامون (الديناميكيون أو على مستوى اللغة) واجهات كثيرة دفعة واحدة | يُضعف الوكلاء الديناميكيون الأنواع الساكنة وقد يفاجئون بدلالات الوصول إلى الخصائص |

التوتر المحوري بين الشفافية والصدق. الوكيل ثمين تحديدًا لأن المستدعين لا يستطيعون تمييزه عن الكائن الحقيقي، لكن بعض الفروق، مثل رحلة ذهاب وإياب عبر الشبكة أو إخفاق في الصلاحيات، أمور ينبغي أن يصمم المستدعون لها. اجعل الواجهة صادقة بشأن هذه الحقائق (طرق غير متزامنة، وأخطاء محددة الأنواع مثل `InventoryUnavailableError` و`ForbiddenError`)، ودع الوكيل يخفي فقط ما لا يهم المستدعي حقًا.

## ملاحظات التنفيذ

- **اجعل الواجهة تناسب أبطأ تطبيق.** إذا كان الموضوع قد يكون بعيدًا، فينبغي أن تكون واجهته غير متزامنة وأخطاؤه صريحة، حتى للتطبيق المحلي.
- **الإنشاء الكسول يحتاج إلى عناية بالتزامن.** خزّن وعد الإنشاء مؤقتًا لا النتيجة، حتى لا ينشئ استدعاءان أولان متزامنان موضوعين، وامسحه عند الإخفاق حتى لا يُخزَّن خطأ عابر إلى الأبد.
- **قرّر من يملك الموضوع.** ينشئ الوكيل الافتراضي أو البعيد موضوعه ويتخلص منه عادةً؛ أما وكيل الحماية فيتلقى موضوعًا عادةً. وثّق ذلك، خاصة حين يحمل الموضوع اتصالات.
- **وكلاء الحماية خط دفاع ثانٍ.** يجب أن تظل الخدمة البعيدة تفرض التفويض. فالفحص في جانب العميل يعطي أخطاء سريعة وودودة، لكنه لا يكون أبدًا الفحص الوحيد.
- **وكلاء التخزين المؤقت يحتاجون إلى قواعد إبطال.** تخزين `available` مؤقتًا ولو لبضع ثوانٍ قد يؤدي إلى بيع ما يتجاوز المخزون؛ قرّر مقدار التقادم الذي تحتمله، أو استخدم [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/) بانتهاء صلاحية صريح.
- **اعرف ميزات اللغة.** تنشئ `Proxy` و`Reflect` في JavaScript، و`java.lang.reflect.Proxy` في Java، و`DispatchProxy` في .NET وكلاء وقت التشغيل. أما الشيفرات المولَّدة من لغة تعريف واجهات (gRPC، OpenAPI) فوكلاء بعيدون يُنتَجون وقت البناء.
- **تضارب الأسماء.** تذكر [التحميل الكسول](../التحميل-الكسول/) الوكيل الافتراضي أحد أشكالها. و[الوكيل الذكي](../الوكيل-الذكي/) في تكامل المؤسسات نمط مراسلة يتتبع رسائل الطلب والرد، لا هذا النمط الكائني.

## استخدامات معروفة

- يشغّل كائن `Proxy` في JavaScript، المعتمد في ECMAScript 2015، نظام التفاعلية في Vue 3 وكائنات المسودات في Immer.
- ينشئ `java.lang.reflect.Proxy` في Java وكلاء ديناميكيين وقت التشغيل؛ ويستخدم Spring Framework وكلاء JDK الديناميكيين أو أصنافًا فرعية مولَّدة بـCGLIB لتطبيق المعاملات والأمان حول الحبوب.
- يعيد Hibernate وكلاء للارتباطات المحمّلة بتكاسل، فيحمّل الكيان الحقيقي من قاعدة البيانات عند أول وصول.
- يولّد gRPC وJava RMI (استدعاء الطرق عن بعد) شيفرات عميل هي وكلاء بعيدون لكائنات الخادم.
- تولّد مكتبات المحاكاة مثل Moq لـ.NET وMockito لـJava كائنات وكيلة تسجّل الاستدعاءات وتتحقق منها.

## أنماط ذات صلة

- [المزخرف](../المزخرف/): البنية نفسها؛ تضيف المزخرفات مسؤوليات قابلة للتكديس يختارها العميل، بينما يتحكم الوكيل في الوصول ويدير موضوعه غالبًا.
- [المحوّل](../المحوّل/): يقدّم واجهة مختلفة لموضوعه؛ أما الوكيل فيقدّم الواجهة نفسها.
- [الواجهة](../الواجهة/): واجهة جديدة أبسط فوق كائنات كثيرة؛ أما الوكيل فينوب عن كائن واحد.
- [التحميل الكسول](../التحميل-الكسول/): نمط المؤسسات للتحميل المؤجل، والوكيل الافتراضي أحد أساليب تطبيقه.
- [التهيئة الكسولة](../التهيئة-الكسولة/): تأجيل الإنشاء داخل الكائن؛ أما الوكيل الافتراضي فيفعل ذلك من الخارج، بشفافية.
- [السفير](../السفير/): وكيل خارج العملية، يُنشر بجوار خدمة، ويتولى هموم الشبكة نيابة عنها.
- [الوكيل الذكي](../الوكيل-الذكي/): نمط تكامل مؤسسات لتتبع الرسائل في تدفقات الطلب والرد؛ اسم مشابه ومشكلة مختلفة.
- [استدعاء الإجراء البعيد](../استدعاء-الإجراء-البعيد/): أسلوب التكامل الذي يجعله الوكلاء البعيدون يبدو كالاستدعاءات المحلية.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي للوكيل في الفهرس، بما في ذلك الوكلاء البعيدون والافتراضيون ووكلاء الحماية.
- Frank Buschmann وRegine Meunier وHans Rohnert وPeter Sommerlad وMichael Stal، *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*، Wiley، 1996. يتضمن الوكيل مع مجموعة مفصّلة من المتغيرات.
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يتناول الفصل الحادي عشر الوكلاء البعيدين والافتراضيين ووكلاء الحماية.
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. انظر «Lazy Load» للوكلاء الافتراضيين في الوصول إلى البيانات. <https://martinfowler.com/eaaCatalog/lazyLoad.html>
- MDN Web Docs، «Proxy». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy>
- Microsoft، «Ambassador pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/ambassador>
- Refactoring.Guru، «Proxy». <https://refactoring.guru/design-patterns/proxy>
- ويكيبيديا، «Proxy pattern». <https://en.wikipedia.org/wiki/Proxy_pattern>
