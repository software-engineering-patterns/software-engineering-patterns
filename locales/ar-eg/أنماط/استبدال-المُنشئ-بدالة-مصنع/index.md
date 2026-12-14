---
title: استبدال المُنشئ بدالة مصنع
slug: استبدال-المُنشئ-بدالة-مصنع
category: refactorings
kind: refactoring
summary: استبدل بالاستدعاءات المباشرة لمُنشئ دالة مسماة تنشئ الكائن، حتى يكون للإنشاء اسم ذو معنى، أو يختار صنفًا فرعيًا، أو يعيد استخدام نسخ، أو يتحقق أولًا.
aliases:
  - استبدال المُنشئ بدالة مصنع
  - استبدال المُنشئ بطريقة مصنع
  - استبدال المُنشئات بدوال إنشاء
  - Replace Constructor with Factory Function
  - Replace Constructor with Factory Method
  - Replace Constructors with Creation Methods
tags:
  - refactoring
  - object-creation
  - constructors
  - encapsulation
related:
  - طريقة-المصنع
  - المصنع
  - الباني
  - استبدال-رمز-النوع-بأصناف-فرعية
  - إزالة-طريقة-التعيين
  - تغيير-تصريح-الدالة
  - إزالة-وسيطة-العلم
---
# استبدال المُنشئ بدالة مصنع

## ملخص

يخفي استبدال المُنشئ بدالة مصنع مُنشئ صنف خلف دالة عادية (أو دالة ساكنة) تنشئ الكائن وتعيده. يكتب المستدعون `createExpressShipment(order)` بدلًا من `new Shipment(order, "express", true)`. ولأن المصنع مجرد دالة، فيمكن أن يكون له اسم يقول أي نوع من الكائنات تحصل عليه، ويمكنه إعادة صنف فرعي أو نسخة مخزنة مؤقتًا، ويمكنه التحقق من المدخلات قبل وجود أي كائن. وسمّته الطبعة الأولى لـMartin Fowler باسم Replace Constructor with Factory Method (استبدال المُنشئ بطريقة مصنع)؛ ويقدم *Effective Java* لـJoshua Bloch الحجة نفسها بعنوان «فكّر في دوال المصنع الساكنة بدلًا من المُنشئات».

## الدافع

المُنشئات دوال خاصة، وخصوصيتها هي أيضًا قيدها. في TypeScript، وفي معظم اللغات المبنية على الأصناف:

- **للمُنشئ اسم واحد: اسم الصنف.** لا يستطيع `new Shipment(...)` إخبارك هل تصنع شحنة عادية، أو سريعة، أو شحن بضائع. فتلجأ إلى رموز الأنواع ووسائط العلم التي يجب أن يصيبها المستدعون.
- **يجب استدعاء المُنشئ بـ`new`.** وهذا يجعل تمريره دالةً أمرًا محرجًا، والكود الذي يريد «شيئًا ينشئ الشحنات» عليه أن يعرف أنه يتعامل مع صنف.
- **ينشئ المُنشئ دائمًا نسخة جديدة من ذلك الصنف بالضبط.** لا يستطيع إعادة صنف فرعي تختاره وسائطه، أو إعادة استخدام نسخة موجودة، أو إعادة `null` أو نتيجة خطأ لمدخل غير صالح. (تسمح JavaScript تقنيًا لمُنشئ بإعادة كائن مختلف، لكن كود TypeScript الذي يعتمد على ذلك مفاجئ وصعب التنميط جيدًا.)
- **لا يمكن للصنف أن يملك إلا تنفيذ مُنشئ واحد.** تدعم TypeScript توقيعات التحميل الزائد، لكن جسمًا واحدًا يجب أن يعالج كل تركيبة، ما يميل إلى إنتاج تشابك من المعاملات الاختيارية وفحوص الأنواع.

ليس لدالة المصنع أي من هذه القيود. لها اسم تختاره، ويمكنك امتلاك ما تحتاج منها. ويمكن تمريرها قيمةً. ويمكنها إعادة أي نوع فرعي، أو الاختيار بين كائن جديد وآخر مخزن مؤقتًا، أو إعادة `Result` بدلًا من رمي استثناء. ولأن المستدعين يعتمدون على الدالة لا على `new ClassName`، يمكنك لاحقًا تغيير ما تعيده دون لمسهم.

تلك النقطة الأخيرة كثيرًا ما تكون الدافع الحقيقي. يستبدل مثال Fowler نفسه `createEngineer(name)` بـ`new Employee(name, "E")`، حيث `"E"` رمز نوع للمهندس. وحالما يستخدم المستدعون المصنع، يُخفى رمز النوع، ويمكنك المضي إلى [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/) دون أن يلاحظ أي مستدعٍ. المصنع هو نقطة الفصل التي تجعل التغيير الأكبر آمنًا.

### كيف يختلف هذا عن أنماط الإنشاء

لهذا الكتالوج عدة مداخل عن إنشاء الكائنات، ومن السهل الخلط بينها:

- **عملية إعادة الهيكلة هذه** تغيير صغير محلي: غلّف مُنشئًا في دالة باسم أفضل. لا واجهات جديدة، ولا تسلسل هرمي من المنشئين.
- **[طريقة المصنع](../طريقة-المصنع/)** نمط عصابة الأربعة الذي يعرّف فيه صنف أعلى دالة إنشاء وتعيد الأصناف الفرعية تعريفها لتقرر أي صنف ملموس تنشئ. وهو عن الإنشاء متعدد الأشكال عبر الوراثة. ولا يعيد أحد تعريف دالة المصنع التي تنتجها عملية إعادة الهيكلة هذه.
- **[المصنع](../المصنع/)** يسمّي الفكرة العامة لكائن أو دالة مهمتها إنشاء كائنات أخرى، بما فيها معنى التصميم الموجه بالمجال لمصنع التجميعات المعقدة.
- **[المصنع المجرد](../المصنع-المجرد/)** يوفر واجهة لإنشاء عائلات من الكائنات المترابطة، حتى يستطيع كود العميل تبديل العائلات دفعة واحدة.
- **[الباني](../الباني/)** يفصل البناء خطوة بخطوة لكائن معقد عن تمثيله النهائي. الجأ إليه حين تكثر الأجزاء الاختيارية، لا حين تكون هناك أنواع قليلة متمايزة ومسماة.

تطبيق عملية إعادة الهيكلة هذه كثيرًا ما يكون الخطوة الأولى نحو أحد تلك الأنماط، وكثيرًا الخطوة الوحيدة التي تحتاجها.

## الخطوات

1. **أنشئ دالة مصنع.** يستدعي جسمها المُنشئ بالوسائط نفسها، أو بقيم ثابتة للوسائط التي يدل عليها الاسم الآن (مثل رمز نوع). وأعطها اسمًا يقول ما تنشئه.
2. **استبدل بكل استدعاء للمُنشئ استدعاءً لدالة المصنع.** وشغّل الاختبارات بعد كل واحد، أو بعد كل دفعة من الاستبدالات الآلية.
3. **قيّد ظهور المُنشئ قدر ما تستطيع.** في TypeScript، علّمه `private` إن كان المصنع دالة ساكنة على الصنف. وإن كان المصنع دالة على المستوى الأعلى في الوحدة نفسها، فلا يستطيع المترجم فرض أنه وحده يستدعي `new`، فاعتمد على عدم تصدير قيمة الصنف (صدّر نوعه فقط)، أو قاعدة فحص، أو عُرف في مراجعة الكود.

تستخدم الطبعة الثانية لـFowler دالة على المستوى الأعلى وتلاحظ أن قيد الظهور صعب التعبير عنه في JavaScript. وفي TypeScript تعطيك دالة ساكنة مع `private constructor` الفرض مجانًا، على حساب أن يعيش المصنع على الصنف. وكلاهما معقول؛ اختر بناءً على هل تريد المُنشئ مختومًا.

## مثال

تنشئ خدمة تنفيذ طلبات شحنات. يأخذ المُنشئ رمز نوع لمستوى الخدمة وعلمًا منطقيًا، وقد نمت فيه قائمة قواعد يجب أن يعرفها المستدعون.

```typescript
type ServiceLevel = "standard" | "express" | "freight";

export class Shipment {
  constructor(
    readonly orderId: string,
    readonly serviceLevel: ServiceLevel,
    readonly weightGrams: number,
    readonly requiresSignature: boolean,
  ) {}

  get carrierCode(): string {
    switch (this.serviceLevel) {
      case "standard": return "POST";
      case "express": return "AIR";
      case "freight": return "LTL";
    }
  }

  get promisedDays(): number {
    return this.serviceLevel === "express" ? 1 : this.serviceLevel === "standard" ? 5 : 10;
  }
}
```

ينشر المستدعون قواعد العمل في كل مكان: الشحنات السريعة تتطلب دائمًا توقيعًا، وشحن البضائع فقط للطرود فوق 30 كيلوغرامًا، ولا أحد يتذكر أي قيمة منطقية تعني ماذا.

```typescript
// checkout
const s1 = new Shipment(order.id, "express", parcel.weightGrams, true);

// warehouse bulk import
const s2 = new Shipment(row.orderId, "freight", row.weightGrams, false);

// customer service re-ship tool
const s3 = new Shipment(ticket.orderId, "standard", ticket.weightGrams, false);
```

**الخطوة 1: أنشئ مصانع مسماة.** ضع فيها القواعد التي كان كل مستدعٍ يكررها. ويمنع المُنشئ الخاص أي أحد من تجاوز تلك القواعد.

```typescript
export class Shipment {
  private constructor(
    readonly orderId: string,
    readonly serviceLevel: ServiceLevel,
    readonly weightGrams: number,
    readonly requiresSignature: boolean,
  ) {}

  static standard(orderId: string, weightGrams: number): Shipment {
    return new Shipment(orderId, "standard", weightGrams, false);
  }

  static express(orderId: string, weightGrams: number): Shipment {
    return new Shipment(orderId, "express", weightGrams, true);
  }

  static freight(orderId: string, weightGrams: number): Shipment {
    if (weightGrams < 30_000) {
      throw new RangeError(`Freight requires at least 30 kg, got ${weightGrams / 1000} kg`);
    }
    return new Shipment(orderId, "freight", weightGrams, false);
  }

  // carrierCode and promisedDays unchanged
}
```

**الخطوة 2: استبدل استدعاءات المُنشئ.** تُقرأ الاستدعاءات الآن مثل لغة العمل.

```typescript
const s1 = Shipment.express(order.id, parcel.weightGrams);
const s2 = Shipment.freight(row.orderId, row.weightGrams);
const s3 = Shipment.standard(ticket.orderId, ticket.weightGrams);
```

**الخطوة 3: المُنشئ خاص أصلًا،** فأي `new Shipment(...)` متبقٍّ خطأ ترجمة.

تفتح المصانع أبوابًا أبقاها المُنشئ مغلقة. يتلقى المستورد الجماعي مستوى الخدمة سلسلةً نصية من جدول بيانات، فيريد دالة واحدة تختار المصنع الصحيح وتبلّغ عن الصفوف السيئة دون رمي استثناء:

```typescript
type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export function shipmentFromRow(row: {
  orderId: string;
  serviceLevel: string;
  weightGrams: number;
}): Result<Shipment> {
  try {
    switch (row.serviceLevel) {
      case "standard": return { ok: true, value: Shipment.standard(row.orderId, row.weightGrams) };
      case "express": return { ok: true, value: Shipment.express(row.orderId, row.weightGrams) };
      case "freight": return { ok: true, value: Shipment.freight(row.orderId, row.weightGrams) };
      default: return { ok: false, error: `Unknown service level "${row.serviceLevel}"` };
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

const results = importedRows.map(shipmentFromRow);
const failures = results.filter((r) => !r.ok);
```

ما كان المُنشئ ليستطيع إعادة `Result`. ولاحقًا، حين تحتاج الشحنات السريعة حقولًا إضافية لبيانات الجمارك لدى الناقل الجوي، يمكنك تطبيق [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/) وجعل `Shipment.express` تعيد `ExpressShipment`. لا يتغير أي مستدعٍ، لأن لا مستدعي سمّى الصنف الملموس قط.

دوال المصنع أيضًا قيم عادية، ما يساعد حيثما تُتوقع دالة:

```typescript
const reshipFactories = { standard: Shipment.standard, express: Shipment.express } as const;
const make = reshipFactories[ticket.requestedLevel];
const reship = make(ticket.orderId, ticket.weightGrams);
```

الدوال الساكنة في هذا المثال لا تستخدم `this`، فتمريرها دون ربط آمن.

## متى تستخدمه

- **حين يأخذ المُنشئ رمز نوع أو علمًا يجب أن يصيبه المستدعون.** تستبدل مصانع مسماة مثل `express` و`freight` بالرمز معنى. انظر [إزالة وسيطة العلم](../إزالة-وسيطة-العلم/).
- **حين تريد إعادة صنف فرعي، أو قد تريد لاحقًا.** المصنع نقطة الفصل لـ[استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/) ولإعادة تنفيذات مختلفة لواجهة.
- **حين ينبغي أن يعيد الإنشاء أحيانًا استخدام نسخة.** التخزين المؤقت، أو الإيداع، أو إعادة ثابت مشترك (مثل `Money.zero("USD")`) مستحيل مع `new`.
- **حين ينبغي أن ينتج المدخل غير الصالح نتيجة لا استثناء،** أو حين ينبغي أن يعمل التحقق قبل وجود أي كائن.
- **حين تأخذ عدة طرق لإنشاء كائن أنواع المعاملات نفسها.** لا يمكن أن يكون `Temperature.fromCelsius(21)` و`Temperature.fromFahrenheit(70)` كلاهما مُنشئين برقم واحد.
- **حين تحتاج دالة إنشاء قيمةً،** لحقن التبعيات، أو جداول الإعدادات، أو الكود عالي الرتبة.

## متى لا تستخدمه

- **حين يكون للصنف طريقة إنشاء واحدة واضحة.** `new Point(x, y)` واضح تمامًا. وغلاف `createPoint` يضيف اسمًا دون إضافة معنى.
- **حين يجب أن ينشئ إطار عمل نسخ الصنف.** حاويات حقن التبعيات، ومُخطِّطات الكائنات العلائقية، والأطر المبنية على المزخرفات كثيرًا ما تستدعي المُنشئات مباشرة. أبقِ المُنشئ متاحًا لها، وأضف مصانع لكود التطبيق إن ظللت تريدها.
- **حين يُتوقع الاشتقاق.** المُنشئ `private` يمنع الأصناف الفرعية من استدعاء `super(...)`. استخدم `protected` إن كانت الأصناف الفرعية جزءًا من التصميم.
- **حين يكون للكائن أجزاء اختيارية كثيرة.** عشرة مصانع لعشر تركيبات أسوأ من [باني](../الباني/) واحد أو كائن خيارات واحد.
- **حين تحتاج فعلًا الإنشاء متعدد الأشكال.** إن كان على سياقات مختلفة إنشاء عائلات مختلفة من الكائنات، فستتحول دالة مصنع واحدة إلى عبارة switch. استخدم [طريقة المصنع](../طريقة-المصنع/) أو [المصنع المجرد](../المصنع-المجرد/) بدلًا من ذلك.

## إعادة الهيكلة العكسية

ليس لكتالوج Fowler عكس مسمى. وحين يتبين أن دالة مصنع لا تضيف شيئًا (تستدعي المُنشئ بالوسائط نفسها وليس لها اسم أفضل)، فطبّق [تضمين دالة](../تضمين-دالة/) على مستدعيها واجعل المُنشئ عامًا مجددًا.

## أنماط ذات صلة

- [طريقة المصنع](../طريقة-المصنع/): نمط عصابة الأربعة للإنشاء عبر دوال قابلة لإعادة التعريف؛ وعملية إعادة الهيكلة هذه كثيرًا خطوته الأولى.
- [المصنع](../المصنع/): الفكرة الأوسع لكائن أو دالة إنشاء مخصصة.
- [المصنع المجرد](../المصنع-المجرد/): إنشاء عائلات من الكائنات المترابطة خلف واجهة.
- [الباني](../الباني/): الأداة الأفضل حين يتضمن الإنشاء أجزاء اختيارية كثيرة.
- [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/): عملية إعادة الهيكلة التي تمكّنها هذه أكثر من غيرها.
- [إزالة طريقة التعيين](../إزالة-طريقة-التعيين/): تنقل القيم إلى الإنشاء؛ وتبقي المصانع المسماة المُنشئات الناتجة مقروءة.
- [إزالة وسيطة العلم](../إزالة-وسيطة-العلم/): رمز النوع أو القيمة المنطقية الممررة إلى مُنشئ وسيطة علم، وتزيلها المصانع المسماة.
- [تغيير تصريح الدالة](../تغيير-تصريح-الدالة/): استخدمه لإعادة تسمية المصانع حالما تستقر أدوارها.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يتضمن الفصل 11، «Refactoring APIs»، استبدال المُنشئ بدالة مصنع مع مثال `createEngineer`. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Replace Constructor with Factory Function»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/replaceConstructorWithFactoryFunction.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. Replace Constructor with Factory Method الأصلي.
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البند 1، «Consider static factory methods instead of constructors».
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. «Replace Constructors with Creation Methods» وعمليات إعادة الهيكلة التالية نحو Factory.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. Factory Method وAbstract Factory.
- Alexander Shvets، «Replace Constructor with Factory Method»، Refactoring.Guru. <https://refactoring.guru/replace-constructor-with-factory-method>
- Wikipedia، «Factory method pattern». <https://en.wikipedia.org/wiki/Factory_method_pattern>
