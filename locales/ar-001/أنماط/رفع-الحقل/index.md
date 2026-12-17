---
title: رفع الحقل
slug: رفع-الحقل
category: refactorings
kind: refactoring
summary: انقل حقلًا يصرّح به صنفان فرعيان أو أكثر كلٌّ على حدة للغرض نفسه إلى صنفهما الأعلى المشترك، وصرّح به هناك مرة واحدة.
aliases:
  - رفع الحقل
  - Pull Up Field
tags:
  - refactoring
  - inheritance
  - duplication
  - object-oriented
related:
  - إنزال-الحقل
  - رفع-الطريقة
  - رفع-جسم-المُنشئ
  - استخراج-صنف-أعلى
  - الشيفرة-المكررة
  - إعادة-تسمية-الحقل
  - كتل-البيانات
---
# رفع الحقل

## ملخص

يأخذ رفع الحقل [حقلًا](https://en.wikipedia.org/wiki/Field_(computer_science)) تصرّح به عدة أصناف فرعية كلٌّ على حدة، كثيرًا بأسماء مختلفة، وينقله إلى الصنف الأعلى حتى يُصرّح به مرة واحدة. يزيل تصريحات البيانات المكررة، وهو عادةً الخطوة الأولى التي تجعل [رفع الطريقة](../رفع-الطريقة/) ممكنًا، لأن الطريقة لا تستطيع الانتقال إلى صنف أعلى يفتقد البيانات التي تقرؤها.

## الدافع

كثيرًا ما تُطوّر الأصناف الفرعية باستقلال، أو يُدخل صنف أعلى متأخرًا بـ[استخراج صنف أعلى](../استخراج-صنف-أعلى/)، بعد وجود أبنائه بزمن طويل. وفي كلتا الحالتين، تنتهي بأصناف شقيقة تحمل قطعة المعلومات نفسها بتصريحاتها الخاصة: `durationMinutes` في واحد، و`lengthMins` في آخر، و`duration` في ثالث. ثم ينمو في كل صنف فرعي كوده الخاص للتحقق من تلك القيمة، وتنسيقها، والحساب بها.

يصف Fowler التحليل بأنه النظر في كيفية استخدام الحقول. إن استُخدمت بطرق متشابهة، فهي على الأرجح المفهوم نفسه، ويمكنك رفعها. ولفعل ذلك فائدتان:

- **يزيل التصريحات المكررة.** البيانات المكررة أقل خطرًا من المنطق المكرر، لكنها ما زالت تتيح للأصناف الفرعية الاختلاف، مثل أن يخزن أحدها دقائق وآخر ثواني، أو أن يجعل أحدها الحقل اختياريًا والآخر لا.
- **يمكّن نقل السلوك.** حالما يعيش الحقل في الصنف الأعلى، تصبح الطرق في الأصناف الفرعية التي تستخدمه مرشحة لـ[رفع الطريقة](../رفع-الطريقة/). وهذا المكسب الأكبر. ونادرًا ما يُجرى رفع الحقل لذاته.

العمل المثير في الجزء الأول: تقرير أن حقلين باسمين مختلفين الشيء نفسه. الأسماء تكذب، والأنواع وحدها لا تكفي. حقلان `number` اسمهما `limit` قد يكون أحدهما حد ائتمان في صنف وحد معدل في آخر. اقرأ الكود الذي يستخدمهما. وافحص الوحدات، والنطاقات، والقيم الافتراضية، وقابلية القيمة الفارغة، ومن يضبطهما. وإن اتفقت الاستخدامات، فاستخدم [إعادة تسمية الحقل](../إعادة-تسمية-الحقل/) لإعطائهما الاسم نفسه، ثم يصبح الرفع آليًا.

في TypeScript هناك تعقيد إضافي. يمكن التصريح بالحقول بعدة طرق: حقل صنف بمُهيِّئ أو دونه، أو خاصية معامل في المُنشئ (`constructor(readonly id: string)`)، أو بـ`declare` لقول «هذا موجود لكن لا تُصدر شيئًا». وتحت دلالات `useDefineForClassFields` الحديثة، وهي الافتراضية حين تستهدف ES2022 أو أحدث، تصريح الحقل في صنف فرعي ليس مجرد تعليق نوع. إنه يعرّف خاصية جديدة على النسخة بعد أن يعمل مُنشئ الصنف الأعلى. وهذا يعني أن تصريحًا متبقيًا في صنف فرعي قد يعيد ضبط القيمة المرفوعة بصمت إلى `undefined`. وتأخذ الخطوات أدناه هذا في الحسبان.

## الخطوات

1. **افحص كل استخدام للحقول المرشحة** للتأكد من أنها تُستخدم بالطريقة نفسها: المعنى نفسه، والوحدات نفسها، ودورة الحياة نفسها. وإن لم تكن كذلك، فتوقف؛ هذا ليس حقلًا واحدًا.
2. **إن كانت للحقول أسماء مختلفة، فاستخدم [إعادة تسمية الحقل](../إعادة-تسمية-الحقل/)** حتى تتشارك الاسم الذي تريده على الصنف الأعلى. وشغّل الاختبارات.
3. **إن كانت للحقول أنواع أو اختيارية مختلفة، فوفّق بينها.** اختر النوع الصحيح لكل الأصناف الفرعية. وشدّد الأرخى فقط إن كان مستدعوه يحترمون أصلًا العقد الأشد.
4. **أنشئ الحقل في الصنف الأعلى.** اجعله `protected` إن كانت الأصناف الفرعية تستخدمه مباشرة لكن الكود الخارجي لا ينبغي أن يفعل، أو `public readonly` إن كان جزءًا من الشكل العام. والحقل `private` في الصنف الأعلى غير مرئي للأصناف الفرعية، فنادرًا ما يكون صحيحًا هنا.
5. **قرر أين يُهيّأ الحقل.** إن كان كل صنف فرعي يضبطه في مُنشئه، فأبسط حركة صحيحة قبوله معامل مُنشئ للصنف الأعلى وتمريره عبر `super(...)`. وهذا يقود طبيعيًا إلى [رفع جسم المُنشئ](../رفع-جسم-المُنشئ/).
6. **احذف حقول الأصناف الفرعية.** احذف التصريح كليًا؛ لا تترك `fieldName: Type;` مجردًا خلفك. وتبلّغ TypeScript عن الخطأ 2612 («Property will overwrite the base property») حين يكون `useDefineForClassFields` مفعّلًا ويعيد صنف فرعي التصريح بحقل أساسي دون مُهيِّئ، وهذا يلتقط معظم المتبقيات.
7. **شغّل الاختبارات.**

## مثال

لنظام جدولة عيادة مواعيد حضورية ومواعيد فيديو. يتتبع الصنفان الفرعيان كلاهما طول الموعد والطبيب المعالج، لكن كتبهما أشخاص مختلفون.

```typescript
abstract class Appointment {
  constructor(
    readonly id: string,
    readonly patientId: string,
    readonly startsAt: Date,
  ) {}
}

class InPersonAppointment extends Appointment {
  readonly durationMinutes: number;
  readonly clinicianId: string;
  readonly roomCode: string;

  constructor(id: string, patientId: string, startsAt: Date, durationMinutes: number, clinicianId: string, roomCode: string) {
    super(id, patientId, startsAt);
    this.durationMinutes = durationMinutes;
    this.clinicianId = clinicianId;
    this.roomCode = roomCode;
  }

  endsAt(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }
}

class VideoAppointment extends Appointment {
  readonly lengthMins: number;
  readonly providerId: string;
  readonly meetingUrl: string;

  constructor(id: string, patientId: string, startsAt: Date, lengthMins: number, providerId: string, meetingUrl: string) {
    super(id, patientId, startsAt);
    this.lengthMins = lengthMins;
    this.providerId = providerId;
    this.meetingUrl = meetingUrl;
  }

  finishTime(): Date {
    return new Date(this.startsAt.getTime() + this.lengthMins * 60_000);
  }
}
```

بقراءة الاستخدامات، `durationMinutes` و`lengthMins` كلاهما دقائق، وكلاهما مطلوب، وكلاهما يُضبط مرة عند الحجز. و`clinicianId` و`providerId` كلاهما يحمل معرّفًا من جدول الموظفين نفسه؛ ويؤكد فريق الجدولة أن «provider» كانت مجرد كلمة مختلفة للدور نفسه. و`roomCode` و`meetingUrl` مختلفان فعلًا ويبقيان حيث هما.

**الخطوة 1: أعد التسمية.** استخدم إعادة التسمية في محررك لتغيير `lengthMins` إلى `durationMinutes` و`providerId` إلى `clinicianId` في `VideoAppointment`، محدّثًا كل مستدعٍ. وشغّل الاختبارات.

**الخطوة 2: أضف الحقول إلى الصنف الأعلى وهيّئها عبر `super`.**

```typescript
abstract class Appointment {
  constructor(
    readonly id: string,
    readonly patientId: string,
    readonly startsAt: Date,
    readonly durationMinutes: number,
    readonly clinicianId: string,
  ) {}
}
```

**الخطوة 3: احذف تصريحات الأصناف الفرعية ومرّر القيم إلى الأعلى.**

```typescript
class InPersonAppointment extends Appointment {
  constructor(
    id: string,
    patientId: string,
    startsAt: Date,
    durationMinutes: number,
    clinicianId: string,
    readonly roomCode: string,
  ) {
    super(id, patientId, startsAt, durationMinutes, clinicianId);
  }

  endsAt(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }
}

class VideoAppointment extends Appointment {
  constructor(
    id: string,
    patientId: string,
    startsAt: Date,
    durationMinutes: number,
    clinicianId: string,
    readonly meetingUrl: string,
  ) {
    super(id, patientId, startsAt, durationMinutes, clinicianId);
  }

  finishTime(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }
}
```

لو تركت `readonly durationMinutes: number;` في صنف فرعي بعد إضافته إلى الصنف الأعلى، لعرّفت دلالات حقول الأصناف في ES2022 خاصية ذاتية جديدة على النسخة بعد عودة `super()`، مضبوطة على `undefined`، ولأعادت `endsAt()` تاريخًا غير صالح. ويعلّم مترجم TypeScript هذه الحالة، وهذا سبب وجيه لإبقاء `useDefineForClassFields` والوضع الصارم مفعّلين.

**الخطوة 4: المكسب.** مع وجود الحقل في الصنف الأعلى، تبدو `endsAt` و`finishTime` بوضوح الطريقة نفسها. أعد تسمية إحداهما لتطابق الأخرى وطبّق [رفع الطريقة](../رفع-الطريقة/):

```typescript
abstract class Appointment {
  constructor(
    readonly id: string,
    readonly patientId: string,
    readonly startsAt: Date,
    readonly durationMinutes: number,
    readonly clinicianId: string,
  ) {}

  endsAt(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }

  overlaps(other: Appointment): boolean {
    return this.clinicianId === other.clinicianId &&
      this.startsAt < other.endsAt() &&
      other.startsAt < this.endsAt();
  }
}

// Usage: double-booking check across both kinds of appointment
const booked: Appointment[] = [
  new InPersonAppointment("a1", "p9", new Date("2026-05-04T09:00:00Z"), 30, "dr-lee", "B-12"),
  new VideoAppointment("a2", "p3", new Date("2026-05-04T09:15:00Z"), 20, "dr-lee", "https://video.example.com/r/77"),
];
const [first, second] = booked;
console.log(first.overlaps(second)); // true
```

طريقة `overlaps` جديدة. ما كان يمكن كتابتها بشكل معقول من قبل، لأن الصنف الأعلى لم يكن لديه طريقة لسؤال أي نوع من المواعيد عن طبيبه أو طوله. وهذا النمط المعتاد: يبدو رفع الحقل تدبيرًا منزليًا، وتظهر قيمته في السلوك الذي يفتحه.

## متى تستخدمه

- **حين تصرّح أصناف فرعية شقيقة بحقول بالمعنى نفسه.** المفهوم نفسه، والوحدات نفسها، ودورة الحياة نفسها، وربما أسماء مختلفة.
- **تحضيرًا لـ[رفع الطريقة](../رفع-الطريقة/).** الطريقة التي تقرأ حقل صنف فرعي لا تستطيع الانتقال إلى الأعلى حتى ينتقل الحقل.
- **بعد [استخراج صنف أعلى](../استخراج-صنف-أعلى/).** يبدأ الصنف الأعلى الجديد فارغًا؛ ورفع الحقول المشتركة هو كيف يحصل على حالته.
- **حين تتباعد الأصناف الفرعية حول مفهوم مشترك.** إن جعل صنف فرعي حقلًا اختياريًا وآخر لا، أو استخدم أحدها الثواني وآخر الدقائق، فالرفع يفرض قرارًا واحدًا.
- **حين يحتاج كود خارج التسلسل الهرمي القيمة بتعدد الأشكال.** إن كتب المستدعون `if (a instanceof VideoAppointment) a.lengthMins else a.durationMinutes`، فالحقل ينتمي إلى الأب.

## متى لا تستخدمه

- **حين تتشارك الحقول اسمًا أو نوعًا فقط.** سلسلتا `status` بقيم مسموحة مختلفة حقلان مختلفان. ورفعهما ينشئ حقلًا واحدًا بمعنى غير متماسك. افحص الاستخدامات، لا التصريحات.
- **حين تملك بعض الأصناف الفرعية فقط الحقل.** وضعه على الصنف الأعلى يجبر كل صنف فرعي على حمل قيمة لا تعني له شيئًا، عادةً `null` أو قيمة وهمية. وهذا [حقل مؤقت](../الحقل-المؤقت/) أو [إرث مرفوض](../الإرث-المرفوض/) في طور التكوين. أدخل صنفًا أعلى وسيطًا للأصناف الفرعية التي تتشاركه، أو اترك التكرار.
- **حين يكون الصنف الأعلى صنف إطار عمل أو مكتبة مشتركًا.** لا تملكه، وإضافة حالة إليه تؤثر في كل مستخدم آخر. أضف صنفًا وسيطًا خاصًا بك.
- **حين تحتاج الأصناف الفرعية ثوابت مختلفة على القيمة.** إن كان يجب أن تكون المواعيد الحضورية من 15 إلى 120 دقيقة ومواعيد الفيديو من 5 إلى 60، فالحقل الواحد ما زال جيدًا، لكن يجب أن يحتفظ كل صنف فرعي بتحققه الخاص. لا ترفع التحقق مع الحقل ما لم تكن القواعد نفسها.
- **حين تسافر عدة حقول معًا دائمًا.** إن كنت على وشك رفع بداية، ونهاية، ومنطقة زمنية كلٌّ على حدة، ففكّر هل هي رائحة [كتل البيانات](../كتل-البيانات/) التي تستحق كائن قيمة خاصًا بها أولًا.

## إعادة الهيكلة العكسية

ينقل [إنزال الحقل](../إنزال-الحقل/) حقلًا من الصنف الأعلى إلى الأصناف الفرعية التي تستخدمه فعلًا. الجأ إليه حين يتبين أن حقلًا مرفوعًا يهم بعض الأصناف الفرعية فقط.

## أنماط ذات صلة

- [إنزال الحقل](../إنزال-الحقل/): العكس؛ انقل الحالة إلى الأسفل حين تحتاجها بعض الأصناف الفرعية فقط.
- [رفع الطريقة](../رفع-الطريقة/): النظير السلوكي، وعادةً السبب الذي رفعت من أجله الحقل في المقام الأول.
- [رفع جسم المُنشئ](../رفع-جسم-المُنشئ/): حيث تنتهي تهيئة الحقل حالما يصبح الحقل في الصنف الأعلى.
- [استخراج صنف أعلى](../استخراج-صنف-أعلى/): ينشئ الصنف الأعلى الذي تُرفع إليه الحقول.
- [إعادة تسمية الحقل](../إعادة-تسمية-الحقل/): الخطوة التحضيرية التي تجعل حقلين باسمين مختلفين حقلًا واحدًا.
- [الشيفرة المكررة](../الشيفرة-المكررة/): تصريحات الحقول المكررة شكل خفيف منها، وتستدعي منطقًا مكررًا.
- [كتل البيانات](../كتل-البيانات/): حين تنتقل عدة حقول معًا، فقد تريد أن تكون كائنًا خاصًا بها.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. الفصل 12، «Dealing with Inheritance». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Pull Up Field»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/pullUpField.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. مدخل Pull Up Field الأصلي.
- William F. Opdyke، *Refactoring Object-Oriented Frameworks*، أطروحة دكتوراه، University of Illinois at Urbana-Champaign، 1992. تحليل مبكر لنقل المتغيرات بين الأصناف في تسلسل هرمي مع الحفاظ على السلوك.
- توثيق TypeScript، خيار المترجم «useDefineForClassFields». <https://www.typescriptlang.org/tsconfig/#useDefineForClassFields>
- TypeScript Handbook، «Classes»، يغطي الحقول، وخصائص المعاملات، وظهور الأعضاء. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- MDN Web Docs، «Public class fields». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Public_class_fields>
- Wikipedia، «Inheritance (object-oriented programming)». <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
