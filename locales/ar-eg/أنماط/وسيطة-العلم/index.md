---
title: وسيطة العلم
slug: وسيطة-العلم
category: code-smells
kind: code-smell
summary: معامل منطقي (أو ما يشبهه) مهمته الوحيدة إخبار دالة بأي سلوكين تؤدي، فتفعل الدالة شيئين وتُقرأ مواضع استدعائها كالألغاز.
aliases:
  - وسيطة العلم
  - المعامل المنطقي
  - الفخ المنطقي
  - اقتران التحكم
  - Flag Argument
  - Boolean Parameter
  - Boolean Trap
  - Control Coupling
tags:
  - readability
  - api-design
  - refactoring
  - code-quality
related:
  - إزالة-وسيطة-العلم
  - قائمة-المعاملات-الطويلة
  - الانفجار-التوافقي
  - التعقيد-الشرطي
  - مبدأ-المسؤولية-الواحدة
  - مفتاح-الميزة
  - إدخال-كائن-معاملات
  - استبدال-الشرط-بتعدد-الأشكال
---
# وسيطة العلم

## ملخص

وسيطة العلم معامل، عادةً `boolean`، يمرره مستدعٍ ليختار أي سلوك تؤديه دالة: `sendInvoice(order, true)`، و`render(report, false, true)`. يصفها Martin Fowler في مدخله «FlagArgument» في مدونته عام 2011، ويعاملها *Clean Code* لـRobert C. Martin علامةً على أن الدالة تفعل أكثر من شيء واحد. لا يقول موضع الاستدعاء ما تعنيه `true`، وينقسم جسم الدالة بـ`if` إلى دالتين تتشاركان اسمًا واحدًا. والعلاج المعتاد إعطاء كل سلوك دالته الخاصة المسماة بوضوح.

## الأعراض

- مواضع استدعاء بقيم حرفية مجردة `true`، أو `false`، أو `null` لا تستطيع قراءتها دون فتح الدالة: `createUser(data, true, false)`.
- معاملات باسم `isX`، أو `skipY`، أو `forceZ`، أو `dryRun`، أو `silent`، أو `mode` تُفحص مرة قرب أعلى الدالة ثم تقسمها إلى مسارين.
- تعليقات عند مواضع الاستدعاء مثل `/* sendEmail */ true`، التفاف حول توقيع غير مقروء.
- يمرر المستدعون دائمًا تقريبًا قيمة حرفية، لا متغيرًا أبدًا. فالخيار معروف حين يُكتب الكود، لا وقت التشغيل.
- عدة أعلام على دالة واحدة، فيفحص الجسم تركيباتها وبعض التركيبات بلا معنى أو ممنوعة (`preview: true, sendEmail: true`).
- معامل تعدادي أو نصي (`"full" | "summary"`) مستخدم بالطريقة نفسها: الرائحة نفسها، بمواضع استدعاء أفضل قليلًا.

## لماذا يضر

**تصبح مواضع الاستدعاء غير مقروءة.** `bookAppointment(patient, slot, true)` تخفي أهم حقيقة عن الاستدعاء. يجب على المراجعين القفز إلى التعريف ليعرفوا أن `true` تعني «هذه طوارئ، تخطَّ العربون واستدعِ الطبيب المناوب». وبدّل قيمتين منطقيتين خطأً فيرضى المترجم، لأن كلتيهما منطقيتان. ويسمى هذا أحيانًا «الفخ المنطقي».

**تفعل الدالة شيئين.** العلم إعلان بأن للدالة مهمتين. ولكل مهمة شروطها المسبقة، وآثارها الجانبية، واختباراتها، لكنهما تتشاركان اسمًا، وتوقيعًا، وجسمًا. والتغييرات في مسار تخاطر بالآخر، ويُكسر [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/) على أصغر نطاق.

**تخفي الواجهة البرمجية ما هو ممكن.** قارئ يتصفح تصديرات وحدة يرى `bookAppointment` ولا شيء يذكر الطوارئ. والدوال الصريحة (`bookRoutineAppointment`، `bookEmergencyAppointment`) توثّق العمليات التي تدعمها الوحدة.

**تتكاثر الأعلام.** حالما يوجد علم واحد، يصبح التنويع التالي أسهل إضافةً كعلم ثانٍ. وثلاث قيم منطقية تعطي ثماني تركيبات، معظمها لم يختبرها أحد. وهكذا تنمو وسيطة العلم إلى [الانفجار التوافقي](../الانفجار-التوافقي/) و[التعقيد الشرطي](../التعقيد-الشرطي/).

**يصبح الاختبار أصعب.** كل علم يضاعف المسارات عبر الدالة، ويجب على كل اختبار تعيين أعلام لا علاقة لها بما يفحصه.

**يربط المستدعي بدواخل المستدعى.** يسمي التصميم المهيكل المعامل الذي يوجّه ما تفعله وحدة أخرى [اقتران التحكم](https://en.wikipedia.org/wiki/Coupling_(computer_programming)). يجب على المستدعي معرفة أن للدالة مسارين داخليين وأي قيمة تختار أيهما. وحين يقسم مؤلف الدالة لاحقًا المسارات، أو يعيد تسميتها، أو ترتيبها، يتأثر كل مستدعٍ، رغم أن أحدًا منهم لا يهتم بالتنفيذ. وفي المقابل، العملية المسماة صراحةً لا تعد إلا بنتيجة.

## الأسباب

- **إعادة الاستخدام بالمعامل.** سلوك ثانٍ يشبه الأول بنسبة 80 بالمئة، فتبدو إضافة علم إلى الدالة القائمة أرخص من كتابة دالة جديدة.
- **الخوف من تغيير مواضع الاستدعاء.** معامل اختياري جديد بقيمة افتراضية يبقي المستدعين القائمين يُترجمون.
- **التفكير بالتنفيذ، لا بالعمليات.** يرى المطور «الكود نفسه مع `if` واحدة» بدلًا من «شيئين مختلفين يفعلهما العمل».
- **تمرير قرار إلى أسفل سلسلة استدعاء.** معالج أعلى يعرف الوضع ويمرره عبر أربع طبقات قيمةً منطقية، بدلًا من اختيار العملية الصحيحة مرة.
- **تواقيع مولَّدة أو مفروضة من إطار عمل.** بعض أشكال الاستدعاءات العكسية والمعالجات تفرض تمرير قيمة منطقية، وتنتشر العادة إلى كود لديه خيار.
- **عادات اللغة.** في اللغات بلا وسائط مسماة، القيم المنطقية الموضعية الطريقة الافتراضية للتعبير عن الخيارات.

## مثال

تحجز خدمة جدولة عيادة المواعيد. وتتخطى الطوارئ العربون، وتذهب إلى مقدمة الطابور، وتستدعي الطبيب المناوب. فأضاف أحدهم علمًا.

```typescript
interface Patient { id: string; name: string; cardOnFile: string | null }
interface Slot { id: string; doctorId: string; startsAt: Date }
interface Appointment { id: string; patientId: string; slotId: string; priority: "routine" | "urgent" }

declare const payments: { holdDeposit(cardToken: string, amountCents: number): Promise<string> };
declare const pager: { page(doctorId: string, message: string): Promise<void> };
declare const appointments: { insert(a: Omit<Appointment, "id">): Promise<Appointment> };

declare const patient: Patient;
declare const slot: Slot;

const DEPOSIT_CENTS = 2500;

export async function bookAppointment(
  patient: Patient,
  slot: Slot,
  emergency: boolean,
  notify = true,
): Promise<Appointment> {
  if (!emergency) {
    if (!patient.cardOnFile) throw new Error("A card on file is required for routine bookings");
    await payments.holdDeposit(patient.cardOnFile, DEPOSIT_CENTS);
  }
  const appointment = await appointments.insert({
    patientId: patient.id,
    slotId: slot.id,
    priority: emergency ? "urgent" : "routine",
  });
  if (emergency && notify) {
    await pager.page(slot.doctorId, `Emergency booking for ${patient.name}`);
  }
  return appointment;
}

// Call sites elsewhere in the codebase
await bookAppointment(patient, slot, false);
await bookAppointment(patient, slot, true);
await bookAppointment(patient, slot, true, false); // what does this one do?
await bookAppointment(patient, slot, false, false); // notify is ignored here
```

يُظهر آخر موضعي استدعاء المشكلة. يمرر الرابع قيمة `notify` تتجاهلها الدالة في الحجوزات الروتينية، فالتركيبة بلا معنى. ويحجز الثالث بهدوء طوارئ دون استدعاء أحد؛ ويتبين أنه نص استيراد بيانات، ولا يستطيع أحد يقرأ الاستدعاء معرفة ذلك. وتعطي النسخة المعاد هيكلتها كل عملية اسمها وتبقي الخطوة المشتركة خاصة:

```typescript
async function insertAppointment(
  patient: Patient,
  slot: Slot,
  priority: Appointment["priority"],
): Promise<Appointment> {
  return appointments.insert({ patientId: patient.id, slotId: slot.id, priority });
}

export async function bookRoutineAppointment(patient: Patient, slot: Slot): Promise<Appointment> {
  if (!patient.cardOnFile) throw new Error("A card on file is required for routine bookings");
  await payments.holdDeposit(patient.cardOnFile, DEPOSIT_CENTS);
  return insertAppointment(patient, slot, "routine");
}

export async function bookEmergencyAppointment(patient: Patient, slot: Slot): Promise<Appointment> {
  const appointment = await insertAppointment(patient, slot, "urgent");
  await pager.page(slot.doctorId, `Emergency booking for ${patient.name}`);
  return appointment;
}

/** For migrations only: records historical emergency visits without paging anyone. */
export async function importEmergencyAppointment(patient: Patient, slot: Slot): Promise<Appointment> {
  return insertAppointment(patient, slot, "urgent");
}

// Call sites now say what they do
await bookRoutineAppointment(patient, slot);
await bookEmergencyAppointment(patient, slot);
await importEmergencyAppointment(patient, slot);
```

اختفت التركيبة بلا معنى لأنه لا دالة لها. ولكل دالة الآن مجموعة اختبارات قصيرة وصادقة: تحتاج الحجوزات الروتينية بطاقة وتحجز عربونًا، وتستدعي حجوزات الطوارئ الطبيب، ولا تضطر أي مجموعة لذكر اهتمامات الأخرى. ومسار الاستيراد، المتنكر سابقًا في `true, false`، أصبح عملية مسماة بتعليق يقول لمن هي، ويستطيع المراجع أن يسأل هل ينبغي أن توجد أصلًا.

أحيانًا تكون القيمة المنطقية بيانات حقًا، لا اختيار عملية. يرسل نموذج ويب `isEmergency` من مربع اختيار، ويجب أن يتفرع المعالج عليها في مكان ما. وهذا لا بأس به: تفرّع مرة عند الحافة واستدعِ الدالة الصريحة.

```typescript
export async function handleBookingRequest(body: { patientId: string; slotId: string; isEmergency: boolean }) {
  const [patient, slot] = await Promise.all([loadPatient(body.patientId), loadSlot(body.slotId)]);
  return body.isEmergency
    ? bookEmergencyAppointment(patient, slot)
    : bookRoutineAppointment(patient, slot);
}

declare function loadPatient(id: string): Promise<Patient>;
declare function loadSlot(id: string): Promise<Slot>;
```

يقيم Fowler هذا التمييز في مدخل مدونته: الرائحة علم يعيّنه المستدعي قيمةً حرفية لاختيار السلوك. والقيمة المنطقية التي تتدفق من البيانات، وتُقرَّر وقت التشغيل، يمكن تمريرها قيمةً بشكل معقول، وإن ظل التفرع المبكر، كما أعلاه، يُقرأ أفضل.

## عمليات إعادة الهيكلة المفيدة

- [إزالة وسيطة العلم](../إزالة-وسيطة-العلم/): العلاج المباشر. أنشئ دالة صريحة لكل قيمة من قيم العلم، وانقل كل موضع استدعاء إلى الدالة المطابقة، ثم احذف العلم.
- [استخراج دالة](../استخراج-دالة/): اسحب الخطوات المشتركة إلى مساعد خاص حتى تبقى الدوال الصريحة صغيرة.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): حين يختار العلم عائلة سلوكيات تتكرر عبر دوال كثيرة، فالعلم نوع حقًا، والكائنات التي تعرف سلوكها تزيل التفرع في كل مكان.
- [إدخال كائن معاملات](../إدخال-كائن-معاملات/): حين تبقى عدة خيارات مستقلة حقًا (التنسيق، والترقيم، والإعدادات المحلية)، يجعل كائن الخيارات بحقول مسماة مواضع الاستدعاء مقروءة على الأقل: `exportReport(report, { includeCharts: true })`.
- [إضافة معاملات إلى الدالة](../إضافة-معاملات-إلى-الدالة/) الاتجاه العكسي: يدمج دوالًا لا تختلف إلا بقيمة. استخدمه حين يكون الاختلاف بيانات (نسبة مئوية، أو حدًا)، لا سلوكًا.

## متى تستخدمه

المعامل المنطقي أو معامل الوضع خيار معقول حين:

- **تتدفق القيمة حقًا من البيانات** وقت التشغيل (مربع اختيار المستخدم، أو تفضيل مخزن) ولا يتغير سلوك الدالة إلا في تفصيل صغير، مثل `setVisible(visible)` أو `toggleItem(id, checked)`.
- **يكون دالة تعيين لخاصية منطقية.** `setEnabled(enabled: boolean)` أوضح من `enable()` مع `disable()` حين يكون لدى المستدعين قيمة في اليد دائمًا.
- **يكون حقلًا مسمى واحدًا في كائن خيارات** لأداة منخفضة المستوى، مثل `fs.mkdir(path, { recursive: true })`. والحقول المسماة تزيل مشكلة المقروئية، وإن لم تزل مشكلة السلوكين.
- **تكون الواجهة البرمجية العامة مجمدة** ولا تستطيع إضافة دوال دون إصدار رئيسي. أبقِ العلم، وأضف أغلفة صريحة، وأهمل العلم لاحقًا.

## متى لا تستخدمه

أزل العلم حين:

- يمرره المستدعون قيمة حرفية `true` أو `false`. فالقرار يُتخذ عند موضع الاستدعاء، فأعطه اسمًا هناك.
- يكون للمسارين شروط مسبقة، أو آثار جانبية، أو صلاحيات مختلفة، كما مع الحجوزات الروتينية والطارئة.
- يكون هناك علمان أو أكثر على دالة واحدة، أو بعض التركيبات غير صالحة.
- يُمرَّر علم عبر عدة طبقات فقط ليصل إلى المكان الوحيد الذي يفحصه.
- يجب على اختبارات مسار تعيين العلم إلى قيمة لا صلة لها لتمرين الآخر.

## أنماط ذات صلة

- [إزالة وسيطة العلم](../إزالة-وسيطة-العلم/): عملية إعادة الهيكلة التي تعالج هذه الرائحة.
- [قائمة المعاملات الطويلة](../قائمة-المعاملات-الطويلة/): الأعلام سبب شائع لنمو قوائم المعاملات، وهي أصعب المعاملات قراءةً.
- [الانفجار التوافقي](../الانفجار-التوافقي/): ما تصبحه عدة أعلام على دالة واحدة، بمسار لكل تركيبة.
- [التعقيد الشرطي](../التعقيد-الشرطي/): التفرع داخل دالة بأعلام.
- [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/): وسيطة العلم دالة تعترف بأن لها مسؤوليتين.
- [مفتاح الميزة](../مفتاح-الميزة/): شيء مختلف باسم مشابه. المفتاح مبدّل إعداد وقت التشغيل لإصدار الميزات؛ ووسيطة العلم معامل في توقيع دالة. لكن مفتاحًا يُقرأ عميقًا داخل دالة ويُمرَّر قيمةً منطقية قد ينتج وسائط أعلام.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): حين يكون العلم رمز نوع حقًا.

## المراجع وقراءات إضافية

- Martin Fowler، «FlagArgument»، martinfowler.com، 2011. <https://martinfowler.com/bliki/FlagArgument.html>
- Robert C. Martin، *Clean Code: A Handbook of Agile Software Craftsmanship*، Prentice Hall، 2008. يناقش الفصل 3، «Functions»، وسائط الأعلام.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يصف Remove Flag Argument. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، كتالوج عمليات إعادة الهيكلة على الإنترنت. <https://refactoring.com/catalog/>
- Steve McConnell، *Code Complete*، الطبعة الثانية، Microsoft Press، 2004. يغطي تصميم الإجراءات واستخدام المعاملات.
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. يوصي بأنواع تعدادية من عنصرين بدلًا من المعاملات المنطقية.
- Wikipedia، «Named parameter». <https://en.wikipedia.org/wiki/Named_parameter>
- Wikipedia، «Coupling (computer programming)»، الذي يصف اقتران التحكم. <https://en.wikipedia.org/wiki/Coupling_(computer_programming)>
