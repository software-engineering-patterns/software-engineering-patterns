---
title: الحقل المؤقت
slug: الحقل-المؤقت
category: code-smells
kind: code-smell
summary: حقل لا يحمل قيمة ذات معنى إلا بعض الوقت، مثل أثناء خوارزمية واحدة أو في حالة واحدة، تاركًا القرّاء يخمّنون متى يمكن الوثوق به.
aliases:
  - الحقل المؤقت
  - Temporary Field
tags:
  - refactoring
  - object-oriented-design
  - state
  - class-design
related:
  - استخراج-صنف
  - استبدال-الدالة-بأمر
  - إدخال-حالة-خاصة
  - اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل
  - الصنف-الكبير
  - قائمة-المعاملات-الطويلة
  - الكائن-الفارغ
  - البيانات-القابلة-للتغيير
---
# الحقل المؤقت

## ملخص

الحقل المؤقت حقل نسخة لا يُعيَّن إلا في ظروف معينة ويكون فارغًا، أو قديمًا، أو بلا معنى بقية الوقت. أنت تتوقع أن يحتاج الكائن كل حقوله؛ وحين لا يهم بعضها إلا أثناء استدعاء طريقة واحدة، أو فقط حين يكون الكائن في حالة معينة واحدة، يجب على القرّاء استنتاج متى يكون الحقل صالحًا، ولا يستطيع نظام الأنواع مساعدتهم. يصف Martin Fowler وKent Beck الرائحة في *Refactoring* ويوصيان بإعطاء الحقول اليتيمة مسكنًا خاصًا بها، عادةً صنفًا جديدًا حقوله صالحة دائمًا.

## الأعراض

- حقول مصرّح بها اختيارية (`field?: T`) أو مهيأة بـ`null`، أو مصفوفات فارغة، أو قيم حارسة، ثم تُملأ في بداية طريقة واحدة وتتجاهلها كل طريقة أخرى.
- تأكيدات عدم الفراغ (`this.currentPosition!`) أو فحوص دفاعية `if (!this.x) throw` مبعثرة عبر المساعدات الخاصة.
- تعليق مثل «صالح فقط أثناء `planRoute()`» أو «يُعيَّن حين تكون الحالة delivered».
- طريقة عامة تبدأ بإعادة تعيين عدة حقول، لأن الاستدعاء السابق تركها متسخة.
- مجموعات حقول اختيارية موجودة كلها أو غائبة كلها معًا، بحسب علم حالة.
- طرق تنتج نتائج مختلفة بحسب هل استُدعيت طريقة أخرى أولًا.

## لماذا يضر

**يكذب الكائن بشأن شكله.** يَعِد تصريح الحقل بأن القيمة جزء من حالة الكائن. والحقل المؤقت يكسر ذلك الوعد. قارئ ينظر إلى `DispatchService` يرى `route` و`currentPosition` ويفترض بشكل معقول أنها تصف الخدمة. لكنها تصف استدعاءً واحدًا قيد التنفيذ.

**يُضعف الثوابت.** [ثابت الصنف](https://en.wikipedia.org/wiki/Class_invariant) شرط يتحقق لكائن طوال حياته. وتجعل الحقول المؤقتة الثوابت البسيطة مستحيلة الصياغة: «`currentPosition` معيَّن» صحيح فقط بين سطرين من طريقة واحدة. ويجب على كل مساعد إما الوثوق بأنه استُدعي في اللحظة الصحيحة أو الفحص مجددًا.

**يهزم مدقق الأنواع.** في TypeScript، يجب كتابة نوع الحقل الذي يكون أحيانًا غير معرّف اختياريًا، فكل قراءة تحتاج فحصًا أو تأكيدًا. والتأكيدات ادعاءات لا يستطيع المترجم التحقق منها؛ وحين يستدعي أحدهم مساعدًا من مكان جديد، يصبح الادعاء خاطئًا بصمت.

**ينكسر تحت إعادة الدخول والتزامن.** إن أصبحت الخوارزمية غير متزامنة (لنقل إنها بدأت تنتظر واجهة برمجية لزمن السفر)، فسيكتب استدعاءان متداخلان على النسخة نفسها فوق حقول بعضهما المؤقتة. والخدمات المشتركة في خادم ويب هي بالضبط الكائنات التي تتلقى استدعاءات متداخلة.

**يخفي مفهومًا مفقودًا.** الحقول التي تنتقل معًا تنتمي عادةً إلى شيء له اسم: مسار قيد البناء، أو سجل توصيل، أو محاولة دفع. وتركها مبعثرة على صنف مضيف يبقي ذلك المفهوم غير مرئي ويدفع المضيف نحو [الصنف الكبير](../الصنف-الكبير/).

## الأسباب

- **تجنب قائمة معاملات طويلة.** تحتاج خوارزمية معقدة مشاركة قيم كثيرة بين طرقها المساعدة. وبدلًا من تمريرها كلها ([قائمة المعاملات الطويلة](../قائمة-المعاملات-الطويلة/))، يخزنها المؤلف في حقول. ويحدد Fowler هذا السبب الكلاسيكي.
- **نمذجة الحالات بحقول اختيارية.** ينتقل كيان عبر دورة حياة، وتضيف كل مرحلة بيانات. وأسهل تغيير حقل اختياري آخر على النوع القائم.
- **التخزين المؤقت في منتصف الحساب.** يحمل حقل نتيجة وسيطة «حتى لا نعيد حسابها»، ولا أحد يمسحها بشكل موثوق.
- **تحويل الكود الإجرائي إلى أصناف.** تصبح المتغيرات المحلية حقولًا حين تُقسَّم دالة طويلة إلى طرق دون إدخال كائن جديد يملكها.

## مثال

تخطط خدمة إرسال مسار شاحنة توصيل باستدلال أقرب جار بسيط. ولتجنب تمرير الحالة بين المساعدات، استخدم المؤلف حقولًا.

```typescript
interface Position {
  lat: number;
  lng: number;
}

interface Stop extends Position {
  id: string;
  address: string;
}

interface Vehicle {
  id: string;
  depot: Position;
  capacity: number;
}

interface TravelTimeEstimator {
  minutes(from: Position, to: Position): number;
}

class DispatchService {
  // Only meaningful while planRoute() is running.
  private remaining: Stop[] = [];
  private route: Stop[] = [];
  private currentPosition?: Position;

  constructor(private readonly travel: TravelTimeEstimator) {}

  planRoute(vehicle: Vehicle, stops: Stop[]): Stop[] {
    this.remaining = [...stops];
    this.route = [];
    this.currentPosition = vehicle.depot;

    while (this.remaining.length > 0 && this.route.length < vehicle.capacity) {
      const next = this.nearestStop();
      this.route.push(next);
      this.remaining = this.remaining.filter((stop) => stop.id !== next.id);
      this.currentPosition = next;
    }
    return this.route;
  }

  private nearestStop(): Stop {
    const from = this.currentPosition!; // trust that planRoute set it
    return this.remaining.reduce((best, stop) =>
      this.travel.minutes(from, stop) < this.travel.minutes(from, best) ? stop : best,
    );
  }
}
```

ثلاثة من حقول الصنف الأربعة مؤقتة. و`DispatchService` على الأرجح نسخة وحيدة طويلة العمر، فيبقى `route` حتى بعد الاستدعاء ويُعاد بالمرجع: استدعاء لاحق يمسح ويعيد ملء المصفوفة نفسها التي ما زال المستدعي السابق يحملها.

الإصلاح [استبدال الدالة بأمر](../استبدال-الدالة-بأمر/)، نسخة من [استخراج صنف](../استخراج-صنف/) للخوارزميات: أنشئ كائنًا حياته كلها حساب مسار واحد، فيكون كل حقل صالحًا من البناء حتى النهاية.

```typescript
class NearestNeighborRoute {
  private readonly remaining: Map<string, Stop>;
  private readonly route: Stop[] = [];
  private position: Position;

  constructor(
    private readonly vehicle: Vehicle,
    stops: readonly Stop[],
    private readonly travel: TravelTimeEstimator,
  ) {
    this.remaining = new Map(stops.map((stop) => [stop.id, stop]));
    this.position = vehicle.depot;
  }

  build(): Stop[] {
    while (this.remaining.size > 0 && this.route.length < this.vehicle.capacity) {
      const next = this.nearestStop();
      this.route.push(next);
      this.remaining.delete(next.id);
      this.position = next;
    }
    return this.route;
  }

  private nearestStop(): Stop {
    let best: Stop | undefined;
    let bestMinutes = Infinity;
    for (const stop of this.remaining.values()) {
      const minutes = this.travel.minutes(this.position, stop);
      if (minutes < bestMinutes) {
        best = stop;
        bestMinutes = minutes;
      }
    }
    if (!best) throw new Error("nearestStop called with no remaining stops");
    return best;
  }
}

class DispatchService {
  constructor(private readonly travel: TravelTimeEstimator) {}

  planRoute(vehicle: Vehicle, stops: readonly Stop[]): Stop[] {
    return new NearestNeighborRoute(vehicle, stops, this.travel).build();
  }
}

// Usage
declare const travelTimes: TravelTimeEstimator;
declare const van: Vehicle;
declare const todaysStops: Stop[];

const dispatch = new DispatchService(travelTimes);
const route = dispatch.planRoute(van, todaysStops);
console.log(route.map((stop) => stop.address).join(" -> "));
```

أصبح `DispatchService` الآن بلا حالة عدا تبعيته، فالاستدعاءات المتزامنة آمنة، ولا يحتاج `position` تأكيدًا لأن المُنشئ يعيّنه دائمًا.

والشكل الشائع الثاني للرائحة حقول تعتمد على الحالة في كيان. ينمو سجل شحنة بحقول اختيارية مع انتقاله عبر دورة حياته:

```typescript
interface ShipmentRecord {
  id: string;
  status: "pending" | "in_transit" | "delivered";
  carrierTrackingId?: string; // set once in transit
  deliveredAt?: Date;         // set once delivered
  signedBy?: string;          // set once delivered
}
```

لا شيء يمنع شحنة `"pending"` من حمل قيمة `signedBy`، أو شحنة `"delivered"` من افتقادها. ويجعل [الاتحاد الموسوم](https://en.wikipedia.org/wiki/Tagged_union) كل حقل يوجد بالضبط حين يكون ذا معنى:

```typescript
type Shipment =
  | { id: string; status: "pending" }
  | { id: string; status: "in_transit"; carrierTrackingId: string }
  | { id: string; status: "delivered"; carrierTrackingId: string; deliveredAt: Date; signedBy: string };

function describeShipment(shipment: Shipment): string {
  switch (shipment.status) {
    case "pending":
      return "Awaiting pickup";
    case "in_transit":
      return `In transit, tracking ${shipment.carrierTrackingId}`;
    case "delivered":
      return `Delivered ${shipment.deliveredAt.toLocaleDateString("en-US")}, signed by ${shipment.signedBy}`;
  }
}
```

يضيّق المترجم الآن النوع في كل فرع، فلا يُقرأ أي حقل أبدًا حين قد يكون مفقودًا.

## عمليات إعادة الهيكلة المفيدة

- [استخراج صنف](../استخراج-صنف/): أعطِ الحقول المؤقتة، والطرق التي تستخدمها، صنفًا خاصًا بها نسخه مهيأة كاملًا دائمًا.
- [استبدال الدالة بأمر](../استبدال-الدالة-بأمر/): حين توجد الحقول لخدمة خوارزمية واحدة، حوّل الخوارزمية إلى كائن أمر يعيش لتشغيل واحد.
- [نقل دالة](../نقل-دالة/): بعد استخراج الصنف، انقل إليه كل طريقة تلمس الحقول.
- [إدخال حالة خاصة](../إدخال-حالة-خاصة/): حين يتفرع الكود بحسب هل الحقول معيَّنة، وفّر كائن حالة خاصة لموقف «غير معيَّن» بدلًا من فحص القيم الفارغة في كل مكان.
- [اجعل الحالات غير القانونية غير قابلة للتمثيل](../اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل/): للحقول المعتمدة على الحالة، نمذج كل حالة متغيرًا خاصًا حتى لا يمكن بناء التركيبات غير الصالحة.

## متى تستخدمه

تحمّل حقل مؤقت معقول حين:

- يكون ذاكرة مؤقتة محسوبة بكسل صالحة دائمًا عند قراءتها، لأن دالة قراءة خاصة واحدة تملؤها عند أول وصول. وهذه [التهيئة الكسولة](../التهيئة-الكسولة/)، لا حقل مؤقت.
- يكون الكائن مساعدًا خاصًا قصير العمر يعيش أصلًا لعملية واحدة بالضبط، فيتطابق «المؤقت» و«العمر».
- يتطلب إطار عمل إسناد حقول في طريقة دورة حياة (مثل استدعاء التركيب لمكون واجهة مستخدم) ويضمن الإطار الترتيب.
- يُظهر تحليل الأداء أن تخصيص كائن أمر لكل استدعاء يهم في حلقة ساخنة، وهذا نادر عمليًا.

## متى لا تستخدمه

أصلح الرائحة بدلًا من تحمّلها حين:

- يكون الكائن المضيف مشتركًا أو طويل العمر، مثل خدمة، أو متحكم، أو مستودع يمكن أن يتلقى استدعاءات متداخلة.
- تحتاج الطرق المساعدة تأكيدات عدم فراغ أو فحوصًا دفاعية لقراءة الحقول.
- ظهرت أخطاء من قيم قديمة تركها استدعاء سابق.
- تعتمد عدة حقول اختيارية على علم حالة، فتكون التركيبات غير الصالحة ممكنة.
- تشكّل الحقول مجموعة متماسكة تستطيع تسميتها، ما يعني أن صنفًا مفقودًا ينتظر الاستخراج.

## أنماط ذات صلة

- [استخراج صنف](../استخراج-صنف/) و[استبدال الدالة بأمر](../استبدال-الدالة-بأمر/): العلاجان الرئيسيان.
- [قائمة المعاملات الطويلة](../قائمة-المعاملات-الطويلة/): الرائحة التي يحاول المؤلفون كثيرًا تجنبها بإدخال حقول مؤقتة؛ وكائن الأمر يحل الاثنتين.
- [اجعل الحالات غير القانونية غير قابلة للتمثيل](../اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل/): الإصلاح الموجّه بالأنواع للحقول المعتمدة على الحالة.
- [إدخال حالة خاصة](../إدخال-حالة-خاصة/) و[الكائن الفارغ](../الكائن-الفارغ/): استبدل بفحوص «هل هذا الحقل معيَّن؟» كائنًا يتصرف بشكل صحيح حين لا يكون.
- [الصنف الكبير](../الصنف-الكبير/): الحقول المؤقتة طريقة شائعة لتراكم مسؤوليات غير مترابطة في صنف.
- [البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/): الحقول المؤقتة حالة قابلة للتغيير تعتمد صلاحيتها على التوقيت.
- [كتل البيانات](../كتل-البيانات/): الحقول المؤقتة التي تظهر دائمًا معًا كثيرًا ما تكون كتلة متنكرة.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code» (مع Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Extract Class»، كتالوج Refactoring. <https://refactoring.com/catalog/extractClass.html>
- Martin Fowler، «Introduce Special Case»، كتالوج Refactoring. <https://refactoring.com/catalog/introduceSpecialCase.html>
- Kent Beck، *Smalltalk Best Practice Patterns*، Prentice Hall، 1997. يصف نمط Method Object، الاسم الأقدم لتحويل طريقة بمتغيرات مؤقتة مشتركة إلى كائن.
- Yaron Minsky، «Effective ML Revisited»، مدونة Jane Street Tech، 2011. نشر نصيحة «make illegal states unrepresentable».
- Scott Wlaschin، *Domain Modeling Made Functional*، Pragmatic Bookshelf، 2018. ينمذج حالات دورة الحياة أنواعًا منفصلة بدلًا من حقول اختيارية.
- Mika Mäntylä وJari Vanhanen وCasper Lassenius، «A Taxonomy and an Initial Empirical Study of Bad Smells in Code»، وقائع المؤتمر الدولي لصيانة البرمجيات (ICSM)، IEEE، 2003.
- Wikipedia، «Class invariant». <https://en.wikipedia.org/wiki/Class_invariant>
- Wikipedia، «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
