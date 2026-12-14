---
title: رفع جسم المُنشئ
slug: رفع-جسم-المُنشئ
category: refactorings
kind: refactoring
summary: انقل كود التهيئة الذي تكرره عدة مُنشئات أصناف فرعية إلى مُنشئ الصنف الأعلى، ودع كل صنف فرعي يصل إليه عبر استدعاء super.
aliases:
  - رفع جسم المُنشئ
  - Pull Up Constructor Body
tags:
  - refactoring
  - inheritance
  - constructors
  - duplication
related:
  - رفع-الطريقة
  - رفع-الحقل
  - استخراج-صنف-أعلى
  - استبدال-المُنشئ-بدالة-مصنع
  - الشيفرة-المكررة
  - إنزال-الحقل
  - طريقة-القالب
---
# رفع جسم المُنشئ

## ملخص

ينقل رفع جسم المُنشئ العبارات التي تكررها عدة [مُنشئات](https://en.wikipedia.org/wiki/Constructor_(object-oriented_programming)) أصناف فرعية إلى مُنشئ الصنف الأعلى، ثم يستبدل بها في كل صنف فرعي استدعاء `super(...)` يمرر الوسائط اللازمة. وهو نسخة المُنشئ من [رفع الطريقة](../رفع-الطريقة/)، ويحتاج مدخلًا خاصًا به لأن المُنشئات تتبع قواعد خاصة: لا تُورث ولا يُعاد تعريفها مثل الطرق العادية، وتقيّد اللغة ما يمكنك فعله قبل استدعاء الأب وبعده.

## الدافع

حين تضبط أصناف فرعية شقيقة كلٌّ منها الحقول نفسها، أو تتحقق من المدخلات نفسها، أو تسجل نفسها لدى المتعاون نفسه في مُنشئاتها، فلديك [شيفرة مكررة](../الشيفرة-المكررة/) في المكان الذي تكون فيه أخطر. تؤسس المُنشئات [ثوابت](https://en.wikipedia.org/wiki/Class_invariant) الكائن. وإن نسي صنف فرعي قص عنوان بريد إلكتروني وتحويله إلى أحرف صغيرة بينما يطبّعه الآخرون، فكل كائن من ذلك الصنف الفرعي معطوب بمكر منذ ولادته، وتظهر العلة بعيدًا عن سببها.

للطرق العادية، ستطبّق ببساطة [رفع الطريقة](../رفع-الطريقة/). والمُنشئات مختلفة، كما يشير Fowler. يشغّل مُنشئ الصنف الفرعي دائمًا مُنشئ أبيه، فلا يمكنك «وراثة» جسم مُنشئ بحذفه. عليك نقل العبارات المشتركة إلى مُنشئ الصنف الأعلى واستدعاؤه صراحة. وهناك قيود ترتيب:

- في TypeScript وJavaScript، يجب أن يستدعي الصنف المشتق `super(...)` قبل أن يلمس `this`. وTypeScript أشد صرامة حين يكون للصنف خصائص معاملات أو حقول مهيأة: تتطلب أن يأتي `super` قبل أي كود يشير إلى `this`.
- يعمل مُنشئ الصنف الأعلى قبل مُهيِّئات حقول الصنف الفرعي نفسه. وتحت دلالات حقول الأصناف في ES2022، حقل صنف فرعي مثل `readonly channel = "sms"` لا يكون موجودًا بعد أثناء عمل مُنشئ الأب.

تشكّل هذه القواعد عملية إعادة الهيكلة. العبارات التي تستخدم وسائط المُنشئ فقط يمكن نقلها إلى الأب وتعمل أولًا. والعبارات التي تعتمد على حالة الصنف الفرعي لا يمكن أن تعمل في مُنشئ الأب، لأن تلك الحالة غير موجودة بعد. ولتلك، تقنية Fowler استخراج الكود المشترك في طريقة عادية، ورفع تلك الطريقة، واستدعاؤها من كل مُنشئ صنف فرعي في النقطة الصحيحة، بعد أن يهيئ الصنف الفرعي ما يحتاجه.

إن كانت المُنشئات مختلفة لدرجة أن شيئًا من هذا لا يعمل بنظافة، فتلك إشارة. يتيح لك [استبدال المُنشئ بدالة مصنع](../استبدال-المُنشئ-بدالة-مصنع/) كتابة منطق الإنشاء المشترك كودًا عاديًا، دون مصارعة ترتيب المُنشئات، وهو مخرج الطوارئ المعتاد.

## الخطوات

1. **عرّف مُنشئًا للصنف الأعلى إن لم يوجد.** وتأكد من أن كل مُنشئ صنف فرعي يستدعيه بـ`super(...)`.
2. **استخدم [إزاحة التعليمات](../إزاحة-التعليمات/) لنقل العبارات المشتركة إلى ما بعد استدعاء `super` مباشرة** في كل مُنشئ صنف فرعي. وشغّل الاختبارات. وإن لم تستطع عبارة مشتركة الانزياح للأعلى لأنها تعتمد على شيء يضبطه الصنف الفرعي أولًا، فاتركها للخطوة 6.
3. **انقل العبارات المشتركة إلى مُنشئ الصنف الأعلى.** أضف معاملات لمُنشئ الصنف الأعلى لأي وسائط مُنشئ تستخدمها العبارات، ومرّرها في استدعاء `super`.
4. **احذف العبارات المنقولة من كل مُنشئ صنف فرعي.** وشغّل الاختبارات.
5. **ارفع الحقول** التي تسندها العبارات المنقولة، إن كانت ما زالت مصرّحًا بها في الأصناف الفرعية، باستخدام [رفع الحقل](../رفع-الحقل/). واحذف تصريحات الأصناف الفرعية كليًا لتجنب فخ إعادة التعريف في ES2022.
6. **للكود المشترك الذي يجب أن يعمل بعد التهيئة الخاصة بالصنف الفرعي،** طبّق عليه [استخراج دالة](../استخراج-دالة/) في كل صنف فرعي، معطيًا الطريقة المستخرجة الاسم نفسه، ثم استخدم [رفع الطريقة](../رفع-الطريقة/) لنقلها إلى الصنف الأعلى. ويستدعيها كل مُنشئ صنف فرعي عبارةً أخيرة له.
7. **شغّل الاختبارات** بعد كل تغيير، وثبّت التغيير.

## مثال

ترسل خدمة مراسلة إشعارات بالبريد الإلكتروني وبالرسائل القصيرة (SMS، Short Message Service). كُتب الصنفان الفرعيان بفارق أشهر، وتتداخل مُنشئاتهما كثيرًا.

```typescript
type Priority = "low" | "normal" | "urgent";

abstract class Notification {
  id!: string;
  tenantId!: string;
  createdAt!: Date;
  priority!: Priority;

  abstract maxBodyLength(): number;
}

class EmailNotification extends Notification {
  readonly to: string;
  readonly subject: string;
  readonly body: string;

  constructor(tenantId: string, to: string, subject: string, body: string, urgent: boolean) {
    super();
    if (!tenantId.trim()) throw new Error("tenantId is required");
    this.id = crypto.randomUUID();
    this.tenantId = tenantId;
    this.createdAt = new Date();
    this.to = to.trim().toLowerCase();
    this.subject = subject;
    this.body = body;
    if (this.body.length > this.maxBodyLength()) throw new Error("body too long");
    this.priority = urgent ? "urgent" : this.body.length > 10_000 ? "low" : "normal";
  }

  maxBodyLength(): number {
    return 100_000;
  }
}

class SmsNotification extends Notification {
  readonly phoneNumber: string;
  readonly body: string;

  constructor(tenantId: string, phoneNumber: string, body: string, urgent: boolean) {
    super();
    if (tenantId.trim() === "") throw new Error("tenantId is required");
    this.tenantId = tenantId;
    this.id = crypto.randomUUID();
    this.createdAt = new Date();
    this.phoneNumber = phoneNumber.replace(/[^\d+]/g, "");
    this.body = body;
    if (this.body.length > this.maxBodyLength()) throw new Error("body too long");
    this.priority = urgent ? "urgent" : "normal";
  }

  maxBodyLength(): number {
    return 1_600;
  }
}
```

يستخدم الصنف الأعلى تأكيدات الإسناد المحدد (`!`) ليقول للمترجم «سيضبط صنف فرعي هذا»، وهذا تلميح إلى أن التهيئة تنتمي إلى الصنف الأعلى. وفحص المستأجر، والمعرّف، والمستأجر، والطابع الزمني متطابقة في الاثنين. وفحص طول الجسم بالشكل نفسه، لكنه يعتمد على `body` و`maxBodyLength()`، اللذين ينتميان إلى الصنف الفرعي. وتختلف قواعد الأولوية.

**الخطوة 1: أزح العبارات المشتركة للأعلى.** في `SmsNotification`، بادل سطري `id` و`tenantId` حتى يبدأ المُنشئان كلاهما بالعبارات الأربع نفسها بعد `super()`، واجعل فحصي المستأجر متطابقين. وشغّل الاختبارات.

**الخطوة 2: انقلها إلى مُنشئ الصنف الأعلى.** تستخدم العبارات وسيطة `tenantId` فقط، فيمكنها العمل قبل أن يفعل الصنف الفرعي أي شيء.

```typescript
abstract class Notification {
  readonly id: string;
  readonly tenantId: string;
  readonly createdAt: Date;
  priority: Priority = "normal";

  protected constructor(tenantId: string) {
    if (!tenantId.trim()) throw new Error("tenantId is required");
    this.id = crypto.randomUUID();
    this.tenantId = tenantId;
    this.createdAt = new Date();
  }

  abstract maxBodyLength(): number;
  abstract readonly body: string;
}
```

لم تعد الحقول تحتاج `!`، ويمكن أن تصبح `readonly`، لأن الصنف الأعلى يضمن الآن ضبطها. والمُنشئ `protected` لأن الأصناف الفرعية فقط ينبغي أن تستدعيه.

**الخطوة 3: عالج الكود الذي يجب أن يعمل لاحقًا.** لا يمكن نقل فحص طول الجسم إلى مُنشئ الصنف الأعلى: حين يعمل ذلك المُنشئ، لم يكن الصنف الفرعي قد أسند `body` بعد. واستدعاء `this.maxBodyLength()` هناك سيعمل بالصدفة هنا، لأنها تعيد ثابتًا، لكن قراءة `this.body` سترى `undefined`. فاستخرج الفحص في طريقة بالاسم نفسه في الصنفين الفرعيين، وارفعها، واستدعها في نهاية كل مُنشئ صنف فرعي.

```typescript
abstract class Notification {
  // ...fields and constructor as above

  protected validateBody(): void {
    if (this.body.length > this.maxBodyLength()) {
      throw new Error(`body exceeds ${this.maxBodyLength()} characters`);
    }
  }
}

class EmailNotification extends Notification {
  readonly to: string;

  constructor(tenantId: string, to: string, readonly subject: string, readonly body: string, urgent: boolean) {
    super(tenantId);
    this.to = to.trim().toLowerCase();
    this.validateBody();
    this.priority = urgent ? "urgent" : body.length > 10_000 ? "low" : "normal";
  }

  maxBodyLength(): number {
    return 100_000;
  }
}

class SmsNotification extends Notification {
  readonly phoneNumber: string;

  constructor(tenantId: string, phoneNumber: string, readonly body: string, urgent: boolean) {
    super(tenantId);
    this.phoneNumber = phoneNumber.replace(/[^\d+]/g, "");
    this.validateBody();
    if (urgent) this.priority = "urgent";
  }

  maxBodyLength(): number {
    return 1_600;
  }
}
```

الاستخدام لم يتغير:

```typescript
const outbox: Notification[] = [
  new EmailNotification("acme", " Ops@Acme.Example ", "Disk usage at 91%", "Volume /data on db-2 ...", true),
  new SmsNotification("acme", "+1 (555) 010-4477", "db-2 disk at 91%", true),
];

for (const n of outbox) {
  console.log(n.id, n.tenantId, n.priority, n.createdAt.toISOString());
}
```

بقيت قواعد الأولوية في الأصناف الفرعية لأنها تختلف. ويمكن رفعها لاحقًا [طريقةَ قالب](../طريقة-القالب/) بخطاف `defaultPriority()` مجرد، لكن ذلك قرار تصميم، لا تكرار يجب إزالته.

## متى تستخدمه

- **حين تكرر مُنشئات الأصناف الفرعية الإسنادات نفسها.** ضبط المعرّفات، أو الطوابع الزمنية، أو المالكين، أو المستأجرين في كل صنف فرعي العلامة الكلاسيكية.
- **حين تكرر مُنشئات الأصناف الفرعية التحقق نفسه.** نقله للأعلى يعني أن صنفًا فرعيًا جديدًا لا يستطيع نسيانه، وهذا يحمي ثوابت الصنف.
- **حين يعتمد الصنف الأعلى على الأصناف الفرعية لتهيئة حقوله.** تأكيدات الإسناد المحدد (`!`) على حقول الصنف الأعلى، أو الحقول من نوع `T | undefined` التي لا تكون غير معرّفة فعلًا أبدًا، توحي بأن الأب ينبغي أن يملك تهيئته.
- **بعد [رفع الحقل](../رفع-الحقل/).** حالما يعيش الحقل في الأب، ينبغي عادةً أن تعيش تهيئته هناك أيضًا.
- **بعد [استخراج صنف أعلى](../استخراج-صنف-أعلى/).** يبدأ الأب الجديد عادةً دون مُنشئ؛ وهكذا يحصل على واحد.

## متى لا تستخدمه

- **حين يعتمد الكود المشترك على حالة الصنف الفرعي.** لا تنقله إلى مُنشئ الصنف الأعلى، ولا تستدعِ من مُنشئ الصنف الأعلى طرقًا قابلة لإعادة التعريف تقرأ حقول الصنف الفرعي. تلك الحقول لم تُهيأ بعد. استخدم تنويع الاستخراج ثم رفع الطريقة من الخطوات بدلًا من ذلك.
- **حين تبدو المُنشئات متشابهة فقط.** قد يضبط صنفان فرعيان كلاهما `priority = "normal"` اليوم لأسباب غير مترابطة. وإن كان متوقعًا أن تتباعد القيم الافتراضية، فاتركها.
- **حين يكون منطق الإنشاء معقدًا أو شرطيًا.** إن كان ما يُضبط من حقول يعتمد على المدخلات، أو تضمّن الإنشاء اختيار صنف فرعي، فالمُنشئ المكان الخاطئ. استخدم [استبدال المُنشئ بدالة مصنع](../استبدال-المُنشئ-بدالة-مصنع/)، الذي يستطيع مشاركة الكود بحرية.
- **حين سيحتاج مُنشئ الصنف الأعلى معاملات كثيرة.** رفع خمسة إسنادات قد يحوّل استدعاء `super` إلى قائمة من سبع وسائط في كل صنف فرعي. فكّر في تمرير كائن خيارات، أو تحقق هل تنتمي تلك الحقول إلى الصنف الأعلى أصلًا.
- **حين لا تستطيع تغيير الصنف الأعلى.** الأصناف الأساسية لأطر العمل والأصناف من فرق أخرى بعيدة المنال. أدخل صنفك الوسيط، أو شارك التهيئة عبر دالة مساعدة.

## أنماط ذات صلة

- [رفع الطريقة](../رفع-الطريقة/): النسخة العامة للطرق العادية، والأداة المستخدمة للكود المشترك الذي يجب أن يعمل بعد تهيئة الصنف الفرعي.
- [رفع الحقل](../رفع-الحقل/): يُجرى عادةً قبله مباشرة أو بعده، حتى يصرّح الأب بالحقول التي يهيئها الآن.
- [استخراج صنف أعلى](../استخراج-صنف-أعلى/): ينشئ الصنف الأعلى الذي يتلقى مُنشئه الجسم المشترك.
- [استبدال المُنشئ بدالة مصنع](../استبدال-المُنشئ-بدالة-مصنع/): البديل حين تعترض قواعد ترتيب المُنشئات الطريق.
- [إزاحة التعليمات](../إزاحة-التعليمات/): تُستخدم لصف العبارات المشتركة قبل نقلها.
- [الشيفرة المكررة](../الشيفرة-المكررة/): الرائحة التي تُزال.
- [طريقة القالب](../طريقة-القالب/): الخطوة التالية إن ناسبت الفروق المتبقية هيكلًا ثابتًا بخطوات متغيرة.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. الفصل 12، «Dealing with Inheritance»، بما فيه التنويع الذي يستخرج كود ما بعد الإنشاء ويرفعه. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Pull Up Constructor Body»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/pullUpConstructorBody.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. المدخل الأصلي، بأمثلة Java.
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. يحذر البند 19 من أن المُنشئات يجب ألا تستدعي طرقًا قابلة لإعادة التعريف، وهو الخطر نفسه الذي يشكّل عملية إعادة الهيكلة هذه.
- TypeScript Handbook، «Classes»، يغطي المُنشئات، واستدعاءات `super`، وخصائص المعاملات. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- MDN Web Docs، «super». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/super>
- MDN Web Docs، «Public class fields»، الذي يشرح متى تُهيأ حقول الصنف المشتق نسبة إلى استدعاء `super`. <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Public_class_fields>
- Wikipedia، «Constructor (object-oriented programming)». <https://en.wikipedia.org/wiki/Constructor_(object-oriented_programming)>
