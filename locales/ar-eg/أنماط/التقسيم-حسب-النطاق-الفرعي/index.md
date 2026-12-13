---
title: التقسيم حسب النطاق الفرعي
slug: التقسيم-حسب-النطاق-الفرعي
category: microservices
kind: pattern
summary: ارسم حدود الخدمات حول النطاقات الفرعية والسياقات المحدودة المكتشفة عبر التصميم الموجه بالنطاق، حتى تملك كل خدمة نموذج نطاق واحدًا متسقًا.
aliases:
  - التفكيك بحسب النطاق الفرعي
  - التفكيك بالسياقات المحدودة
  - تفكيك التصميم الموجه بالنطاق
  - Decompose by Subdomain
  - Bounded-Context Decomposition
  - DDD Decomposition
tags:
  - microservices
  - decomposition
  - domain-driven-design
  - architecture
related:
  - السياق-المحدود
  - التقسيم-حسب-القدرة-التجارية
  - النطاق-الأساسي
  - خريطة-السياقات
  - اللغة-المشتركة
  - طبقة-مكافحة-الفساد
  - قاعدة-بيانات-لكل-خدمة
  - خدمة-لكل-فريق
---
# التقسيم حسب النطاق الفرعي

## ملخص

يطبق التفكيك بحسب النطاق الفرعي [التصميم الموجه بالنطاق](https://en.wikipedia.org/wiki/Domain-driven_design) (DDD) على حدود الخدمات. تقسّم نطاق العمل إلى نطاقات فرعية، وتصنّف كلًّا منها محوريًا، أو داعمًا، أو عامًا، وتنمذج كلًّا منها بـ[السياق المحدود](../السياق-المحدود/) خاص به، وتنفذ كل سياق محدود خدمةً. ويتبع الحد المكان الذي يبقى فيه نموذج النطاق ولغته متسقين، فيكون لكل خدمة نموذج متماسك واحد بدلًا من تسوية مشتركة مع الجميع.

## أسماء أخرى

التفكيك بالسياقات المحدودة (bounded-context decomposition)، وتفكيك DDD (DDD decomposition).

## الغرض

إيجاد حدود الخدمات حيث تنفصل نماذج النطاق طبيعيًا، حتى تملك كل خدمة نموذجًا واحدًا بـ[اللغة المشتركة](../اللغة-المشتركة/) واحدة، واستثمار جهد التصميم حيث يتنافس العمل فعلًا.

## المشكلة

لدى شركة توصيل طعام فئة `Order` واحدة في متراصّها. تستخدمها الشيفرة الموجهة للعملاء للسلة، والأسعار، والعروض. ويستخدمها المطبخ لتذاكر التحضير والتوقيت. وتستخدمها شيفرة إرسال المندوبين لمواقع الاستلام والتسليم. وتستخدمها المالية للعمولة والضرائب. للفئة 70 حقلًا، نصفها يقبل القيمة الفارغة لأنه لا معنى له إلا في مرحلة واحدة، وتعداد حالة بـ23 قيمة لا يستطيع شخص واحد شرحها.

حين يحاول الفريق تقسيم هذا إلى خدمات مصغرة بحسب القدرة التجارية، يحصل على خدمة «إدارة الطلبات» ويعود إلى حيث بدأ تمامًا: خدمة واحدة تحمل نموذجًا واحدًا مثقلًا تغيّره أربع مجموعات من الناس لأربعة أسباب مختلفة. وكلمة «طلب» ليست المشكلة. المشكلة أن المطبخ، والمندوب، والمحاسب يعنون بها أشياء مختلفة، وإجبار نموذج واحد على خدمتهم جميعًا يقرن كل تغيير بكل تغيير آخر.

تحتاج طريقة لإيجاد الحدود في الأماكن التي يتغير فيها المعنى، وطريقة لتقرير أي تلك المناطق تستحق أفضل أشخاصك وأدق تصميمك.

## السياق والقوى المؤثرة

- **نموذج واحد لكل معنى.** النموذج الذي يحاول خدمة كل استخدام يصبح مبهمًا وهشًا. والنماذج المنفصلة تنجرف أقل حين يكون لها مالكون منفصلون.
- **اللغة تتبع الحدود.** حين تعني الكلمة نفسها أشياء مختلفة لمجموعات مختلفة، فذلك عادةً حد.
- **سعة تصميم محدودة.** لا تستطيع نمذجة كل شيء بعناية. ينبغي أن يذهب الجهد حيث يتمايز العمل.
- **استقلالية الخدمة.** ينبغي أن تتغير الخدمات، وتُنشر، وتخزّن البيانات باستقلال.
- **عبء التعاون.** كل حد يضيف ترجمة، وتكاملًا، واتساقًا نهائيًا.
- **التعلم يستغرق وقتًا.** يتحسن فهم النطاق أثناء البناء، فنادرًا ما تكون الحدود الأولى مثالية.

## الحل

حلّل فضاء المشكلة، ثم صمم فضاء الحل.

في **فضاء المشكلة**، قسّم النطاق إلى نطاقات فرعية: مناطق من العمل لها غرضها وخبرتها. ويصنّفها DDD:

- **النطاق الفرعي المحوري**: حيث يتنافس العمل ويتمايز. لشركة التوصيل، تحسين الإرسال (مطابقة المندوبين مع الطلبات) محوري. ابنه داخليًا بأقوى فريق لديك؛ انظر [النطاق الأساسي](../النطاق-الأساسي/).
- **النطاق الفرعي الداعم**: ضروري وخاص بالعمل، لكنه ليس مُميِّزًا، مثل ضم المطاعم. ابنه ببساطة.
- **النطاق الفرعي العام**: مشكلات محلولة يملكها كل عمل، مثل المدفوعات، أو الهوية، أو البريد الإلكتروني. اشترِ منتجًا قائمًا أو اعتمده.

في **فضاء الحل**، نمذج كل نطاق فرعي بسياق محدود: حد صريح يسري داخله نموذج واحد ولغة واحدة باتساق. ونفذ كل سياق محدود خدمةً، بمخزن بياناتها وفق [قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/). وحيث تتعاون السياقات، صِف العلاقة صراحة في [خريطة السياقات](../خريطة-السياقات/): من في الأعلى، ومن يمتثل، وأين تترجم [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/).

المشاركون:

- **النطاق الفرعي**: جزء من فضاء المشكلة، مصنّف محوريًا، أو داعمًا، أو عامًا.
- **السياق المحدود**: حد فضاء الحل لنموذج واحد؛ والمثالي واحد لكل نطاق فرعي.
- **الخدمة**: وحدة النشر التي تنفذ سياقًا محدودًا. قد يُقسم سياق كبير إلى بضع خدمات، لكن ينبغي ألا تمتد خدمة واحدة عبر سياقات.
- **خريطة السياقات**: العلاقات والترجمات الموثقة بين السياقات.
- **خبراء النطاق**: الأشخاص الذين تُعرّف لغتهم نموذج كل سياق.

الفرق عن [التقسيم حسب القدرة التجارية](../التقسيم-حسب-القدرة-التجارية/) هو نقطة البداية. يبدأ تفكيك القدرات من خريطة معمارية أعمال لما تفعله المنظمة. ويبدأ تفكيك النطاقات الفرعية من النماذج واللغة، ومن سؤال أين يتنافس العمل. وعمليًا كثيرًا ما تتطابق الحدود؛ وحيث تختلف، تكشف رؤية النطاق الفرعي عادةً نموذجًا أخفاه اسم قدرة.

## البنية

```mermaid
flowchart LR
    subgraph Core
        D[Dispatch context: Delivery, Courier]
    end
    subgraph Supporting
        K[Kitchen context: Ticket, PrepTime]
        O[Ordering context: Basket, Order]
    end
    subgraph Generic
        P[Payments context: wraps external provider]
    end
    O -- OrderPlaced event --> K
    O -- OrderPlaced event --> D
    K -- TicketReady event --> D
    O -- via anti-corruption layer --> P
```

كل صندوق سياق محدود منفذ خدمةً، مجمّع بحسب نوع النطاق الفرعي. ينشر سياق الطلب `OrderPlaced`؛ ويترجمه المطبخ والإرسال كلٌّ إلى نموذجه (تذكرة، وتوصيل). والمدفوعات عامة، يدعمها مزوّد خارجي، ويبلغها سياق الطلب عبر طبقة مكافحة فساد حتى لا يتسرب نموذج المزوّد إلى الداخل.

## مثال

تصبح فئة `Order` الواحدة ثلاثة نماذج في ثلاث خدمات. ويحتفظ كل سياق بما يحتاجه فقط ويترجم الحدث المشترك إلى لغته.

```typescript
// Published language: the event contract shared between contexts.
export interface OrderPlaced {
  type: "OrderPlaced";
  orderId: string;
  restaurantId: string;
  items: { menuItemId: string; name: string; quantity: number }[];
  deliveryAddress: { lat: number; lng: number; line1: string };
  placedAt: string; // ISO 8601
}

// Kitchen context: an order is a ticket to prepare.
namespace Kitchen {
  export type TicketState = "accepted" | "preparing" | "ready";

  export class Ticket {
    private state: TicketState = "accepted";
    constructor(
      readonly ticketId: string,
      readonly restaurantId: string,
      readonly lines: readonly { name: string; quantity: number }[],
      readonly readyBy: Date,
    ) {}

    startPreparing(): void {
      if (this.state !== "accepted") throw new Error(`cannot start a ${this.state} ticket`);
      this.state = "preparing";
    }
    markReady(): void {
      if (this.state !== "preparing") throw new Error("ticket is not being prepared");
      this.state = "ready";
    }
  }

  export function onOrderPlaced(event: OrderPlaced, prepMinutes: number): Ticket {
    const readyBy = new Date(Date.parse(event.placedAt) + prepMinutes * 60_000);
    return new Ticket(
      `ticket-${event.orderId}`,
      event.restaurantId,
      event.items.map(({ name, quantity }) => ({ name, quantity })),
      readyBy,
    );
  }
}

// Dispatch context (core): an order is a delivery to assign to a courier.
namespace Dispatch {
  export interface Location { lat: number; lng: number }
  export interface Courier { courierId: string; location: Location; available: boolean }

  export class Delivery {
    courierId?: string;
    constructor(
      readonly deliveryId: string,
      readonly pickup: Location,
      readonly dropOff: Location,
    ) {}

    assign(candidates: readonly Courier[]): Courier {
      const best = candidates
        .filter((c) => c.available)
        .sort((a, b) => distanceKm(a.location, this.pickup) - distanceKm(b.location, this.pickup))[0];
      if (!best) throw new Error(`no courier available for ${this.deliveryId}`);
      this.courierId = best.courierId;
      return best;
    }
  }

  export function onOrderPlaced(event: OrderPlaced, restaurantLocation: Location): Delivery {
    const { lat, lng } = event.deliveryAddress;
    return new Delivery(`delivery-${event.orderId}`, restaurantLocation, { lat, lng });
  }

  function distanceKm(a: Location, b: Location): number {
    const rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad;
    const dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  }
}

// Usage: each service subscribes to the same event and builds its own model.
const event: OrderPlaced = {
  type: "OrderPlaced",
  orderId: "o-1042",
  restaurantId: "r-17",
  items: [{ menuItemId: "m-3", name: "Pad Thai", quantity: 2 }],
  deliveryAddress: { lat: 52.3702, lng: 4.8952, line1: "Damrak 1" },
  placedAt: new Date().toISOString(),
};

const ticket = Kitchen.onOrderPlaced(event, 15);
ticket.startPreparing();

const delivery = Dispatch.onOrderPlaced(event, { lat: 52.3676, lng: 4.9041 });
delivery.assign([
  { courierId: "c-1", location: { lat: 52.36, lng: 4.9 }, available: true },
  { courierId: "c-2", location: { lat: 52.39, lng: 4.88 }, available: true },
]);
```

في الشيفرة الحقيقية كل نطاق أسماء خدمة منفصلة بمستودعها وقاعدة بياناتها؛ ونطاقات الأسماء تُبقي المثال في قائمة واحدة. لا يرى المطبخ الإحداثيات أبدًا ولا يرى المرسِل بنود القائمة أبدًا. ويفرض كل نموذج قواعده (لا يمكن وسم تذكرة بالجاهزية قبل بدء التحضير)، والاقتران الوحيد هو عقد `OrderPlaced` المنشور. ولاحظ أين يعيش التعقيد: الإرسال، النطاق الفرعي المحوري، هو حيث ستستثمر في التوجيه والتحسين الحقيقيين، بينما يبقى نموذج المطبخ بسيطًا عمدًا.

## متى تستخدمه

- حين يكون النطاق معقدًا، وتعني المصطلحات نفسها أشياء مختلفة لمجموعات مختلفة من الخبراء.
- حين تملك وصولًا إلى خبراء النطاق وتستطيع تحمّل النمذجة التعاونية، مثل ورش العصف بالأحداث.
- حين تحتاج تقرير أين تستثمر الجهد الهندسي، ويعطي تصنيف المحوري، والداعم، والعام جوابًا واضحًا.
- حين أنتج تقسيم قائم على القدرات خدمة لا يزال نموذجها مثقلًا.
- حين تستخدم أصلًا الأنماط التكتيكية للتصميم الموجه بالنطاق ([التجميعة](../التجميعة/)، و[حدث النطاق](../حدث-النطاق/)) داخل الخدمات وتريد أن تتطابق الحدود.

## متى لا تستخدمه

- حين يكون النطاق CRUD بسيطًا (الإنشاء، والقراءة، والتحديث، والحذف) بسلوك قليل. فتحليل النطاقات الفرعية يضيف طقوسًا دون كشف الكثير.
- حين لا يتوفر أحد بمعرفة نطاق حقيقية. فالسياقات المحدودة التي يخمّنها المهندسون وحدهم تميل إلى عكس مخطط قاعدة البيانات.
- حين توجد أصلًا خريطة قدرات تجارية موثوقة ونماذج النطاق مباشرة. فـ[التقسيم حسب القدرة التجارية](../التقسيم-حسب-القدرة-التجارية/) يوصلك أسرع.
- حين يكون المنتج مبكرًا والنطاق مفهومًا بشكل رديء. ابدأ بوحدات في [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/)، حيث يكون نقل حد إعادة هيكلة، لا ترحيلًا.
- حين تُغرى بجعل كل [التجميعة](../التجميعة/) خدمة. فالتجمعات حدود اتساق داخل سياق، أصغر بكثير من أن تكون خدمات بذاتها (انظر [الخدمات النانوية](../الخدمات-النانوية/)).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لكل خدمة نموذج متماسك واحد ولغة واحدة | يتطلب خبرة نطاق ومهارة نمذجة تفتقدها فرق كثيرة |
| تقع الحدود حيث تتغير المعاني، ما يقلل التغييرات العابرة للخدمات | الترجمة بين النماذج تضيف شيفرة، وأحداثًا، واتساقًا نهائيًا |
| يركّز تصنيف المحوري، والداعم، والعام الجهد وقرارات البناء مقابل الشراء | كثيرًا ما تكون الحدود المبكرة خاطئة ومكلفة النقل حين تُقسَّم البيانات |
| تجعل خرائط السياقات علاقات التكامل صريحة | قد تتحول مفردات DDD إلى رطانة تُقصي أهل العمل الذين ينبغي أن تشملهم |
| يعمل جيدًا مع التكامل الموجه بالأحداث والأنماط التكتيكية لـDDD | تنتج الفرق المفرطة الحماس سياقات صغيرة جدًا كثيرة |

التوتر المحوري بين نقاء النموذج وكلفة التكامل. كل سياق محدود جديد يعطيك نموذجًا أنظف وترجمة جديدة للصون. قسّم حيث تتباعد اللغة والقواعد فعلًا، واقبل بعض تكرار البيانات (معرّف طلب، وعنوان) عبر السياقات ثمنًا للاستقلال. وحين يترجم سياقان كل حقل واحدًا لواحد ويتغيران بالتزامن، فهما على الأرجح سياق واحد.

## ملاحظات التنفيذ

- **أصغِ إلى اللغة.** أدِر ورش عصف بالأحداث أو ما يشبهها ولاحظ أين يستخدم الخبراء الكلمة نفسها بشكل مختلف أو كلمات مختلفة للشيء نفسه. تلك حدود مرشحة.
- **ارسم الخريطة قبل التقسيم.** ارسم [خريطة السياقات](../خريطة-السياقات/) للنظام الحالي، بما فيها السياقات الضمنية للمتراصّ، قبل تصميم الهدف.
- **شارك المعرّفات، لا النماذج.** تشير السياقات إلى كيانات بعضها بالمعرّف ولا تنسخ إلا السمات التي تحتاجها.
- **استخدم عقودًا منشورة.** عرّف أحداث التكامل والواجهات البرمجية لغةً منشورة، مُصدرة ومختبرة من المستهلكين (انظر [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/)).
- **اشترِ النطاقات الفرعية العامة.** نادرًا ما تستحق المدفوعات، والهوية، والإشعارات البناء. غلّف المنتج خلف [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/).
- **أبقِ المحور صغيرًا ومزودًا جيدًا بالأفراد.** أسند أكثر المهندسين خبرة إلى النطاق الفرعي المحوري، وقاوم نقل الشواغل العامة إليه.
- **أعد النظر في الحدود.** مع تطور النطاق، قد تندمج السياقات أو تنقسم. خطط لذلك بدلًا من معاملة الخريطة الأولى دائمة.

## استخدامات معروفة

- يحدد مثال FTGO لدى Chris Richardson في *Microservices Patterns* نطاقات فرعية مثل تلقي الطلبات، وإدارة المطبخ، والتوصيل، والمحاسبة، ويربطها بخدمات.
- يمر توجيه Azure Architecture Center من Microsoft بشأن تصميم الخدمات المصغرة عبر تحليل نطاق لتطبيق توصيل بطائرات مسيّرة، من النطاقات الفرعية إلى السياقات المحدودة إلى الخدمات.
- يعمل كتاب Vaughn Vernon *Implementing Domain-Driven Design* على النطاقات الفرعية وخرائط السياقات على تطبيق نموذجي متعدد السياقات.

## أنماط ذات صلة

- [السياق المحدود](../السياق-المحدود/): لبنة DDD التي يحوّلها هذا النمط إلى خدمات.
- [التقسيم حسب القدرة التجارية](../التقسيم-حسب-القدرة-التجارية/): الاستراتيجية الشقيقة القائمة على خريطة قدرات؛ كثيرًا ما تُستخدم أولًا، ثم تُنقّح بتحليل النطاقات الفرعية.
- [النطاق الأساسي](../النطاق-الأساسي/): تصنيف النطاقات الفرعية الذي يقرر أين تستثمر.
- [خريطة السياقات](../خريطة-السياقات/): توثّق كيف تترابط الخدمات الناتجة.
- [اللغة المشتركة](../اللغة-المشتركة/): اللغة المشتركة التي تكشف حدودها السياقات.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): تحمي نموذج سياق من النماذج العليا أو الخارجية.
- [قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/): تُبقي نموذج كل سياق في مخزنه.
- [خدمة لكل فريق](../خدمة-لكل-فريق/): يعطي كل سياق فريقًا مالكًا واحدًا.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003.
- Eric Evans، *Domain-Driven Design Reference*، Domain Language، 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013.
- Vlad Khononov، *Learning Domain-Driven Design*، O'Reilly، 2021.
- Chris Richardson، *Microservices Patterns*، Manning، 2018، الفصل 2، «Decomposition strategies». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: Decompose by subdomain»، microservices.io. <https://microservices.io/patterns/decomposition/decompose-by-subdomain.html>
- Martin Fowler، «BoundedContext»، martinfowler.com، 2014. <https://martinfowler.com/bliki/BoundedContext.html>
- Microsoft، «Using domain analysis to model microservices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Microsoft، «Identify domain-model boundaries for each microservice»، .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/architect-microservice-container-applications/identify-microservice-domain-model-boundaries>
- ويكيبيديا، «Domain-driven design». <https://en.wikipedia.org/wiki/Domain-driven_design>
