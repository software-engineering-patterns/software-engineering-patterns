---
title: النموذج الأولي
slug: النموذج-الأولي
category: object-oriented-design
kind: pattern
summary: أنشئ كائنات جديدة بنسخ نسخة موجودة مهيأة بالكامل بدلًا من بناء كل منها من الصفر عبر صنفها.
aliases:
  - النموذج الأولي
  - النسخ
  - Prototype
  - Clone
tags:
  - gof
  - creational
  - copying
  - templates
related:
  - المصنع-المجرد
  - طريقة-المصنع
  - الباني
  - التذكار
  - وزن-الذبابة
  - النسخ-عند-الكتابة
  - الكائن-غير-القابل-للتغيير
  - السجل
---
# النموذج الأولي

## ملخص

ينشئ النموذج الأولي الكائنات بنسخ نسخة عيّنة، هي النموذج الأولي، مهيأة سلفًا على النحو الذي تريده. يطلب العميل من النموذج الأولي أن ينسخ نفسه ثم يعدّل النسخة، دون أن يعرف صنفها الملموس أو كيفية إعادة بناء حالتها. ويتألق النمط حين تكون تهيئة الكائنات مكلفة أو دقيقة، وحين تبدأ كائنات جديدة كثيرة متطابقة تقريبًا.

## أسماء أخرى

النسخ (Clone). ولا ينبغي الخلط بينه وبين سلسلة النماذج الأولية في JavaScript، وهي آلية لغوية لمشاركة السلوك عبر التفويض (انظر [البرمجة القائمة على النماذج الأولية](https://en.wikipedia.org/wiki/Prototype-based_programming)). يشترك الاثنان في أصل واحد هو لغة Self، لكن هذه الصفحة تتناول نسخ الكائنات المهيأة.

## الغرض

تحديد أنواع الكائنات المراد إنشاؤها باستخدام نسخة نموذجية، وإنشاء كائنات جديدة بنسخ هذا النموذج. هذا تعريف كتاب [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns)، وهو يلتقط الحركة الأساسية: القالب كائن، لا صنف.

## المشكلة

أنت تبني وحدة الجدولة لسلسلة من العيادات البيطرية. تقدّم كل عيادة أنواعًا من المواعيد: «الفحص السنوي الشامل»، و«تنظيف الأسنان»، و«المتابعة بعد العملية». ونوع الموعد ليس سجلًا بسيطًا. فله مدة، ووقت احتياطي للتنظيف، وتجهيزات الغرفة التي يحتاجها (جهاز أشعة، طاولة جراحة)، والأدوار المطلوبة من الطاقم، وجدول تذكيرات (قبل سبعة أيام بالبريد الإلكتروني، وقبل يوم بالرسائل القصيرة)، وقائمة فحص عند الاستقبال، وقواعد تسعير. يهيّئ مديرو العيادات هذه الأنواع في شاشة إدارية، وتعدّل كل عيادة القيم الافتراضية.

حين يحجز موظف الاستقبال موعدًا، يحتاج النظام إلى كائن جديد بكل تلك التهيئة، يعدّله الموظف بعد ذلك: هذا المريض يحتاج إلى فترة أطول، وهذا المالك لا يريد رسائل قصيرة. كان التطبيق الأول صنفًا لكل نوع موعد بقيم افتراضية مكتوبة في الشيفرة. وانكسر ذلك فورًا، لأن المديرين ينشئون أنواعًا جديدة وقت التشغيل، ولا ينبغي أن يكون مطوّر طرفًا في الحلقة. وأعاد التطبيق الثاني بناء كل موعد من صفوف قاعدة البيانات عند كل حجز: اثنا عشر استعلامًا، وأخطاء خفية حين تنسى إعادة البناء نسخ حقل جديد.

ما تريده أبسط من ذلك. احتفظ في الذاكرة بعيّنة واحدة مهيأة بالكامل لكل نوع موعد، وانسخها كلما حجز أحدهم واحدًا. والمشكلة في النسخ الصحيح. فالنسخة السطحية تشارك مصفوفة التذكيرات، فيحذف موظف الاستقبال الذي يزيل تذكير الرسائل القصيرة من حجز واحد ذلك التذكير من القالب ومن كل حجز لاحق.

## السياق والقوى المؤثرة

- **تُعرَّف الأنواع بالبيانات وقت التشغيل.** ينشئ المستخدمون أو التهيئة أنواعًا جديدة من الكائنات، فلا يتوسع نهج الصنف لكل نوع.
- **التهيئة مكلفة.** بناء كائن من الصفر يتضمن استعلامات أو تحليلًا أو خطوات كثيرة.
- **الكائنات الجديدة لا تختلف عن القالب إلا قليلًا.** تُنسخ أغلب الحقول، ويتغير بعضها.
- **ينبغي ألا يعرف العميل الأصناف الملموسة.** فهو يحمل «قالب موعد ما» ويريد واحدًا آخر مثله.
- **النسخ أمر دقيق.** يجب نسخ الحالة المتداخلة القابلة للتغيير نسخًا عميقًا أو مشاركتها عن قصد، ويجب إعادة ضبط حقول الهوية.
- **يتفاوت دعم اللغات.** تقدّم بعض بيئات التشغيل أدوات نسخ لها حواف حادة.

## الحل

امنح المنتج عملية `clone()` تعيد نسخة جديدة مستقلة بالتهيئة نفسها. واحتفظ بالنماذج الأولية المهيأة في مكان يستطيع العميل الوصول إليه، وغالبًا ما يكون [السجل](../السجل/) مفهرسًا بالاسم. ولإنشاء كائن، ابحث عن النموذج الأولي، وانسخه، وخصّص النسخة.

المشاركون هم:

- **النموذج الأولي**: الواجهة التي تصرّح بـ`clone()`.
- **النماذج الأولية الملموسة**: أصناف تطبّق `clone()` بنسخ حالتها نسخًا صحيحًا، مثل `AppointmentTemplate`.
- **سجل النماذج الأولية** (اختياري): فهرس بحث للنماذج الأولية المسمّاة المهيأة مسبقًا، مثل سجل لكل عيادة.
- **العميل**: يطلب من النموذج الأولي أن ينسخ نفسه، ثم يعدّل النسخة.

قلب النمط هو تطبيق `clone()`. فكل صنف يعرف أي حقوله قيم، وأيها كائنات قابلة للتغيير تحتاج إلى نسخ خاصة بها (نسخ عميق)، وأيها موارد مشتركة غير قابلة للتغيير يمكن الإشارة إليها بأمان (نسخ سطحي). انظر [نسخ الكائنات](https://en.wikipedia.org/wiki/Object_copying) للاطلاع على المصطلحات العامة.

## البنية

```mermaid
classDiagram
    class Cloneable~T~ {
        <<interface>>
        +clone() T
    }
    class AppointmentTemplate {
        +name: string
        +durationMinutes: number
        +reminders: Reminder[]
        +requirements: Requirements
        +clone() AppointmentTemplate
    }
    class TemplateRegistry {
        -prototypes: Map
        +register(key, prototype)
        +create(key) AppointmentTemplate
    }
    class BookingService
    Cloneable~T~ <|.. AppointmentTemplate
    TemplateRegistry o--> AppointmentTemplate : holds prototypes
    BookingService --> TemplateRegistry : create(key)
```

يحمل السجل `AppointmentTemplate` مهيأً واحدًا لكل مفتاح. يطلب `BookingService` من السجل نسخة جديدة؛ فينسخ السجل النموذج الأولي المخزّن ويعيد النسخة. تخصّص الخدمة النسخة، ويبقى النموذج الأولي على حاله للحجز التالي.

## مثال

للقالب حالة مختلطة: قيم بسيطة، ومصفوفات قابلة للتغيير قد يغيّرها كل حجز، وقاعدة تسعير غير قابلة للتغيير يمكن مشاركتها.

```typescript
type Channel = "email" | "sms";
type StaffRole = "veterinarian" | "technician" | "surgeon";

interface Reminder { channel: Channel; hoursBefore: number }

interface Requirements {
  roomFeatures: Set<string>;
  staff: StaffRole[];
}

interface PricingRule {
  readonly baseCents: number;
  readonly perExtraQuarterHourCents: number;
}

interface Cloneable<T> { clone(): T }

class AppointmentTemplate implements Cloneable<AppointmentTemplate> {
  constructor(
    public name: string,
    public durationMinutes: number,
    public bufferMinutes: number,
    public reminders: Reminder[],
    public requirements: Requirements,
    public intakeChecklist: string[],
    public readonly pricing: PricingRule, // immutable, safe to share
  ) {}

  clone(): AppointmentTemplate {
    return new AppointmentTemplate(
      this.name,
      this.durationMinutes,
      this.bufferMinutes,
      this.reminders.map((r) => ({ ...r })),
      { roomFeatures: new Set(this.requirements.roomFeatures), staff: [...this.requirements.staff] },
      [...this.intakeChecklist],
      this.pricing,
    );
  }

  priceCents(): number {
    const extraQuarters = Math.max(0, Math.ceil((this.durationMinutes - 30) / 15));
    return this.pricing.baseCents + extraQuarters * this.pricing.perExtraQuarterHourCents;
  }
}
```

يحمل السجل النماذج الأولية المهيأة. وفي بيئة الإنتاج تُحمَّل هذه مرة واحدة من قاعدة البيانات عند بدء التشغيل أو حين يحفظ مدير تغييرات؛ أما هنا فتُبنى مباشرة في الشيفرة.

```typescript
class TemplateRegistry {
  private readonly prototypes = new Map<string, AppointmentTemplate>();

  register(key: string, prototype: AppointmentTemplate): void {
    this.prototypes.set(key, prototype.clone()); // store a private copy
  }

  create(key: string): AppointmentTemplate {
    const prototype = this.prototypes.get(key);
    if (!prototype) throw new Error(`Unknown appointment type: ${key}`);
    return prototype.clone();
  }
}

const registry = new TemplateRegistry();
registry.register(
  "wellness",
  new AppointmentTemplate(
    "Annual wellness exam", 30, 10,
    [{ channel: "email", hoursBefore: 168 }, { channel: "sms", hoursBefore: 24 }],
    { roomFeatures: new Set(["exam-table"]), staff: ["veterinarian", "technician"] },
    ["Vaccination history", "Current medications"],
    Object.freeze({ baseCents: 8_500, perExtraQuarterHourCents: 2_000 }),
  ),
);

// Clinics derive their own prototypes from the chain-wide one.
const seniorWellness = registry.create("wellness");
seniorWellness.name = "Senior wellness exam";
seniorWellness.durationMinutes = 45;
seniorWellness.intakeChecklist.push("Bloodwork consent");
registry.register("wellness-senior", seniorWellness);
```

ينسخ الحجز نموذجًا أوليًا ويخصّص النسخة. ولأن `clone()` نسخت المصفوفات، لا يمكن للتغيير أن يتسرب عائدًا إلى القالب.

```typescript
const booking = registry.create("wellness");
booking.reminders = booking.reminders.filter((r) => r.channel !== "sms"); // owner opted out
booking.durationMinutes = 60; // anxious patient, longer slot

const next = registry.create("wellness");
console.log(booking.reminders.length, next.reminders.length); // 1 2
console.log(booking.priceCents(), next.priceCents()); // 12500 8500
console.log(registry.create("wellness-senior").intakeChecklist.length); // 3
```

لماذا لا نستخدم `structuredClone`؟ تنسخ الدالة المدمجة [structuredClone](https://developer.mozilla.org/en-US/docs/Web/API/structuredClone) البيانات البسيطة و`Map` و`Set` و`Date` نسخًا عميقًا صحيحًا، ما يجعلها أداة جيدة داخل طريقة `clone()` للحقول التي هي بيانات فقط. لكنها لا تحافظ على هوية الصنف: فقيمة `structuredClone(template) instanceof AppointmentTemplate` هي `false`، وتختفي طرق مثل `priceCents`. كما أنها ترمي استثناءً عند الدوال وتنسخ كل شيء نسخًا عميقًا، بما في ذلك الكائنات غير القابلة للتغيير التي قصدت مشاركتها. أما `clone()` الصريحة فتُبقي هذه القرارات ظاهرة.

## متى تستخدمه

- حين يعرّف المستخدمون أو التهيئة أنواع الكائنات وقت التشغيل، وتريد إنشاء المزيد منها دون صنف لكل نوع.
- حين يكون إنشاء كائن من الصفر مكلفًا (استعلامات قاعدة بيانات، تحليل، استدعاءات شبكة، حسابات ثقيلة)، والنسخ رخيصًا.
- حين تبدأ الكائنات الجديدة عادةً نسخًا شبه مطابقة لقالب وتختلف في حقول قليلة: قوالب المستندات، وكيانات الألعاب، وتجهيزات الاختبار، والإعدادات الافتراضية.
- حين تريد تجنب تسلسل هرمي موازٍ من أصناف المصانع؛ فسجل النماذج الأولية يستبدله بالبيانات.
- حين يجب أن تنتج شيفرة العميل نسخًا من كائنات لا تعرف صنفها الملموس.

## متى لا تستخدمه

- حين تكون الكائنات رخيصة وبسيطة الإنشاء. فالمُنشئ أو دالة المصنع أو نشر الكائن أوضح.
- حين يحمل الكائن موارد لا يمكن نسخها نسخًا ذا معنى: مقابس مفتوحة، ومقابض ملفات، وأقفال، ومعاملات قاعدة بيانات.
- حين يحتوي مخطط الكائنات على دورات أو مراجع مشتركة يصعب نسخها نسخًا صحيحًا، ويكون الخطأ فيها صامتًا.
- حين تكون الكائنات غير قابلة للتغيير. فلن تحتاج إلى نسخها أبدًا؛ شاركها، وأنشئ نسخًا معدّلة بطرق «with» (انظر [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/)).
- حين تحتاج إلى حفظ حالة كائن واستعادتها عبر الزمن. فذلك هو [التذكار](../التذكار/)، حتى لو استخدم النسخ في داخله.
- حين يكون ما تريده مجمّعًا من النسخ القابلة لإعادة الاستخدام. فالنسخ كائنات جديدة، لا كائنات مُعاد تدويرها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| الأنواع الجديدة من الكائنات بيانات، لا أصناف | يجب على كل صنف أن يطبّق `clone()` تطبيقًا صحيحًا، وأن يحدّثها كلما أضيف حقل |
| تحدث التهيئة المكلفة مرة واحدة | يسهل الخطأ في النسخ العميق مقابل السطحي، وتظهر الأخطاء بعيدًا عن سببها |
| ينسخ العملاء الكائنات دون معرفة أصنافها الملموسة | تجعل الدورات والمراجع المشتركة النسخ معقدًا |
| يزيل الحاجة إلى تسلسلات مصانع متوازية | يجب إعادة ضبط حقول الهوية (المعرّفات، والطوابع الزمنية، وأرقام الإصدارات) يدويًا |
| يمكن تخصيص النسخ بحرية دون التأثير في القالب | قد يُغيَّر نموذج أولي قابل للتغيير في السجل عن طريق الخطأ، فتفسد كل نسخة لاحقة |

التوتر المحوري بين راحة النسخ وصحته. يحوّل النموذج الأولي إنشاء الكائنات إلى عملية واحدة رخيصة، لكنه يعتمد على أن يعرف كل تطبيق لـ`clone()` بالضبط أي حالة يكرر وأيها يشارك. وكلما كانت كائناتك آمنة بحكم بنائها (أجزاء غير قابلة للتغيير مشتركة، وأجزاء قابلة للتغيير قليلة وواضحة)، عمل النمط بشكل أفضل. وحين يكون أغلب الكائن غير قابل للتغيير، يقتصر النسخ على نسخ حفنة من الحقول، ويختفي الخطر إلى حد كبير.

## ملاحظات التنفيذ

- **اكتب اختبارًا للاستقلال.** انسخ، ثم غيّر كل حقل قابل للتغيير في النسخة، وتأكد من أن الأصل لم يتغير. هذا يلتقط خطأ المصفوفة المشتركة الكلاسيكي.
- **اجعل السجل دفاعيًا.** انسخ عند الإدخال وعند الإخراج، كما يفعل المثال، حتى لا تستطيع شيفرة التسجيل ولا العميل تغيير النموذج الأولي المخزّن.
- **أعِد ضبط الهوية.** إذا كان للكائن معرّف أو طابع زمني للإنشاء أو إصدار، فينبغي أن تحصل النسخة على قيم جديدة أو لا قيم على الإطلاق. فنسخ المعرّف ينشئ كائنين يدّعيان أنهما السجل نفسه.
- **شارك الأجزاء غير القابلة للتغيير.** جمّد التهيئة المشتركة (مثل `pricing` أعلاه) حتى تكون مشاركتها آمنة بحكم البناء. وهنا يلتقي النموذج الأولي بـ[النسخ عند الكتابة](../النسخ-عند-الكتابة/): شارك إلى أن يحتاج أحد إلى التغيير.
- **يجب على الأصناف الفرعية إعادة تعريف `clone()`.** الصنف الفرعي الذي يرث `clone()` من الأب يعيد نسخة من الأب. استخدم نوع `this` متعدد الأشكال أو طريقة مجردة حتى ينتبه المترجم.
- **أدوات اللغات المساعدة.** يُعدّ `Cloneable` و`Object.clone()` في Java على نطاق واسع تصميمًا معيبًا (يخصص بلوك لذلك بندًا)؛ ويُفضَّل استخدام مُنشئات النسخ أو طرق `copy()` الصريحة. وفي JavaScript تصلح `structuredClone` للبيانات البسيطة. وتجنّب الرحلات ذهابًا وإيابًا عبر JSON: فهي تُفقد `Date` و`Map` و`Set` و`undefined`.
- **المصانع القائمة على النماذج الأولية.** يمكن تطبيق [المصنع المجرد](../المصنع-المجرد/) مجموعةً من النماذج الأولية، واحدًا لكل منتج، تُنسخ عند الطلب؛ وتصبح تهيئة المصنع حينها تسجيلًا لنماذج أولية مختلفة.

## استخدامات معروفة

- تدعم `structuredClone` و`Object.create` في JavaScript النسخ وإنشاء الكائنات القائم على النماذج الأولية على مستوى اللغة؛ وينحدر نموذج الكائنات في اللغة من Self، التي كانت رائدة في إنشاء الكائنات بالنسخ.
- `Object.clone()` وواجهة العلامة `Cloneable` في Java هما النسخة المدمجة من النمط في المنصة.
- ينسخ `Object.Instantiate` في Unity كائنات اللعبة «الجاهزة» (prefab) المهيأة في المحرر؛ ويفعل `Node.duplicate()` في Godot الشيء نفسه لعُقد المشاهد.
- تنشئ حزم المكتب وأدوات المستندات مستندات جديدة بنسخ ملفات القوالب بدلًا من بنائها من الصفر.
- المثال المحفّز في كتاب Design Patterns محرر نوتات موسيقية تنشئ أدوات لوحته النوتات والمدرجات بنسخ نماذج أولية.

## أنماط ذات صلة

- [المصنع المجرد](../المصنع-المجرد/): يمكنه تخزين نماذج أولية ونسخها بدلًا من الاشتقاق لكل عائلة.
- [طريقة المصنع](../طريقة-المصنع/): تنشئ عبر الاشتقاق؛ أما النموذج الأولي فينشئ عبر النسخ ولا يحتاج إلى صنف فرعي لكل منتج.
- [الباني](../الباني/): يبني كائنًا على خطوات؛ أما النموذج الأولي فيبدأ من كائن جاهز ويغيّره.
- [التذكار](../التذكار/): ينسخ الحالة أيضًا، لكن لاستعادة الكائن لاحقًا لا لإنشاء كائنات جديدة.
- [وزن الذبابة](../وزن-الذبابة/): يشارك نسخة واحدة بين مستخدمين كثيرين؛ أما النموذج الأولي فينشئ نسخًا مستقلة كثيرة.
- [النسخ عند الكتابة](../النسخ-عند-الكتابة/): يؤجل النسخ حتى التغيير، وهي تقنية مفيدة داخل `clone()`.
- [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/): يمكن للنسخ أن تشارك الأجزاء غير القابلة للتغيير بأمان، والكائنات غير القابلة للتغيير بالكامل لا تحتاج إلى نسخ.
- [السجل](../السجل/): الموطن المعتاد للنماذج الأولية المسمّاة.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي للنموذج الأولي في الفهرس.
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البند 13، «Override clone judiciously»، عن مزالق آلية النسخ في Java.
- David Ungar وRandall B. Smith، «Self: The Power of Simplicity»، وقائع OOPSLA '87، ACM، 1987. اللغة التي جعلت النسخ الطريقة الأساسية لإنشاء الكائنات.
- Mozilla، «structuredClone() global function»، MDN Web Docs. <https://developer.mozilla.org/en-US/docs/Web/API/structuredClone>
- Mozilla، «Inheritance and the prototype chain»، MDN Web Docs. <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Inheritance_and_the_prototype_chain>
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يظهر النموذج الأولي في ملحق الأنماط المتبقية.
- Refactoring.Guru، «Prototype». <https://refactoring.guru/design-patterns/prototype>
- ويكيبيديا، «Prototype pattern». <https://en.wikipedia.org/wiki/Prototype_pattern>
