---
title: فصل الاستعلام عن المعدِّل
slug: فصل-الاستعلام-عن-المعدِّل
category: refactorings
kind: refactoring
summary: قسّم دالة تعيد قيمة وتغيّر الحالة معًا إلى استعلام بلا آثار جانبية ومعدِّل منفصل، حتى يستطيع المستدعون السؤال دون التصرف بالخطأ.
aliases:
  - فصل الاستعلام عن المعدِّل
  - Separate Query from Modifier
tags:
  - refactoring
  - api-design
  - side-effects
  - functions
related:
  - فصل-الأوامر-عن-الاستعلامات
  - فصل-مسؤولية-الأوامر-والاستعلامات
  - استخراج-دالة
  - الدالة-النقية
  - تغيير-تصريح-الدالة
  - إزالة-وسيطة-العلم
  - مبدأ-أقل-مفاجأة
---
# فصل الاستعلام عن المعدِّل

## ملخص

يأخذ فصل الاستعلام عن المعدِّل دالة تفعل شيئين في آن واحد، تجيب عن سؤال وتغيّر شيئًا، ويقسمها إلى اثنتين: استعلام يعيد الجواب وليس له [آثار جانبية](https://en.wikipedia.org/wiki/Side_effect_(computer_science)) ملحوظة، ومعدِّل يجري التغيير. والمستدعون الذين يريدون الجواب فقط يستدعون الاستعلام ويتوقفون عن القلق. وهو عملية إعادة الهيكلة التي تجعل الكود متوافقًا مع مبدأ [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/) لـBertrand Meyer، ويظهر في فصل «Refactoring APIs» من *Refactoring* لـMartin Fowler.

## الدافع

الدالة التي تعيد قيمة تبدو سؤالًا. ويستدعي المطورون الأسئلة بحرية: في لوحة معلومات، أو في عبارة سجل، أو في تأكيد اختبار، أو مرتين متتاليتين لأن ذلك ملائم. وحين يفعل السؤال شيئًا أيضًا (يرسل بريدًا، أو يزيد عدادًا، أو يستهلك عنصرًا من طابور)، تصبح تلك الاستدعاءات البريئة عللًا.

قاعدة Fowler التقريبية أن أي دالة تعيد قيمة ينبغي ألا تكون لها آثار جانبية ملحوظة. و«ملحوظة» مهمة. تخزين نتيجة محسوبة مؤقتًا، أو التسجيل للتنقيح، أو تهيئة حقل بكسل ليست ملحوظة للمستدعين بطريقة يهتمون بها. أما إرسال بريد تذكير، أو كتابة صف، أو تغيير ما يعيده الاستدعاء التالي فهي ملحوظة.

حالما تصبح الدالة استعلامًا نقيًا، يصبح كثير من الأمور أسهل:

- يمكنك استدعاؤها كلما أردت، من أي مكان، وبأي ترتيب.
- يمكنك نقل الاستدعاءات، أو تخزين النتائج مؤقتًا، أو حذف استدعاء نتيجته غير مستخدمة، كل ذلك دون تغيير السلوك.
- يمكنك اختبارها بمدخلات ومخرجات بسيطة، دون بدائل وهمية لخدمة البريد.
- يستطيع القراء الثقة بالاسم. `totalOverdue()` التي ترسل بريدًا تنتهك [مبدأ أقل مفاجأة](../مبدأ-أقل-مفاجأة/).

يصبح جانب المعدِّل أوضح أيضًا. الدالة التي لا تعيد شيئًا تعلن «أنا هنا لتغيير شيء»، وينظر المراجعون إلى مواضع استدعائها مع وضع ذلك في الحسبان.

عملية إعادة الهيكلة هذه عن الدوال الفردية. و[فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/) (CQRS) فكرة مختلفة وأكبر بكثير تطبّق التقسيم نفسه على نماذج ومخازن بيانات كاملة، بنماذج قراءة وكتابة منفصلة. ويمكنك تطبيق فصل الاستعلام عن المعدِّل مئة مرة في قاعدة كود لا علاقة لها بـCQRS.

## الخطوات

هذه خطوات Fowler. اختبر بعد كل واحدة.

1. **انسخ الدالة وسمِّ النسخة استعلامًا.** انظر إلى ما تعيده الدالة. إن أعادت مجموعًا، فسمِّ النسخة `totalOverdueCents`؛ وإن أعادت أول تطابق، فسمّها `findFirstMiscreant`. والاسم الذي يُقرأ اسمًا أو سؤالًا علامة جيدة.
2. **أزل كل أثر جانبي من دالة الاستعلام الجديدة.**
3. **شغّل الفحوص الساكنة** (في TypeScript، المترجم والمدقق).
4. **جد كل استدعاء للدالة الأصلية.** إن استخدم الاستدعاء القيمة المعادة، فاستبدل به استدعاءً للاستعلام، ثم أدرج استدعاءً للدالة الأصلية في السطر التالي. واختبر بعد كل موضع استدعاء.
5. **أزل القيمة المعادة من الدالة الأصلية.** غيّر نوع إرجاعها إلى `void` واحذف تعبيرات `return`. وينطبق [تغيير تصريح الدالة](../تغيير-تصريح-الدالة/) إن أعدت تسميتها أيضًا لتُقرأ أمرًا.
6. **اختبر.**
7. **رتّب التكرار.** كثيرًا ما يكرر المعدِّل منطق بحث الاستعلام. اجعل المعدِّل يستدعي الاستعلام، أو استخرج الجزء المشترك بـ[استخراج دالة](../استخراج-دالة/).

الخطوة 4 حيث تكتشف كم مستدعيًا أراد الجواب فقط. وكثيرًا ما يتبيّن أن عدة من استدعاءات المعدِّل المدرجة حديثًا غير مرغوبة، وحذفها يصلح عللًا لم يشخّصها أحد.

## مثال

**قبل.** لوحدة فوترة دالة تجد الفواتير المتأخرة، وترسل لكل عميل تذكيرًا، وتعيد إجمالي المبلغ المتأخر.

```typescript
interface Invoice {
  id: string;
  customerEmail: string;
  amountCents: number;
  dueDate: Date;
  paid: boolean;
  lastReminderAt?: Date;
}

interface Mailer {
  send(to: string, subject: string, body: string): Promise<void>;
}

export async function checkOverdueInvoices(
  invoices: Invoice[],
  mailer: Mailer,
  now: Date,
): Promise<number> {
  let total = 0;
  for (const inv of invoices) {
    if (!inv.paid && inv.dueDate < now) {
      total += inv.amountCents;
      await mailer.send(inv.customerEmail, `Invoice ${inv.id} is overdue`, "Please pay at your earliest convenience.");
      inv.lastReminderAt = now;
    }
  }
  return total;
}
```

تستدعيها المهمة الليلية لإرسال التذكيرات وتسجيل الإجمالي. ثم احتاج فريق لوحة المعلومات المالية الإجمالي المتأخر، فوجد هذه الدالة، واستدعاها عند كل تحميل صفحة. وبدأ العملاء يتلقون تذكيرًا في كل مرة حدّث فيها أحد في المالية اللوحة.

**الخطوات من 1 إلى 3: استعلام نقي.** انسخ، وأعد التسمية، وجرّد الآثار الجانبية. لم يعد يحتاج المُرسل، وهو متزامن، ويأخذ مدخلًا `readonly` لجعل الوعد صريحًا.

```typescript
export function overdueInvoices(invoices: readonly Invoice[], now: Date): Invoice[] {
  return invoices.filter((inv) => !inv.paid && inv.dueDate < now);
}

export function totalOverdueCents(invoices: readonly Invoice[], now: Date): number {
  return overdueInvoices(invoices, now).reduce((sum, inv) => sum + inv.amountCents, 0);
}
```

فصل `overdueInvoices` يستبق الخطوة 7: يحتاج المعدِّل الاختيار نفسه.

**الخطوة 4: حدّث المستدعين.** يحمّل المستدعيان كلاهما الفواتير عبر مستودع ويسجّلان عبر مسجّل، مصرّح بهما هنا حتى تجتاز المقتطفات فحص الأنواع:

```typescript
interface InvoiceRepository {
  openInvoices(): Promise<Invoice[]>;
  recordReminder(invoiceId: string, at: Date): Promise<void>;
}
declare const invoiceRepo: InvoiceRepository;
declare const mailer: Mailer;
declare const logger: { info(message: string): void };
```

لا تريد لوحة المعلومات إلا الرقم:

```typescript
// Dashboard: before, this sent emails on every refresh.
const overdue = totalOverdueCents(await invoiceRepo.openInvoices(), new Date());
```

تريد المهمة الليلية كليهما، فتحصل على الاستعلام ثم الأصلية:

```typescript
const now = new Date();
const invoices = await invoiceRepo.openInvoices();
const total = totalOverdueCents(invoices, now);
await checkOverdueInvoices(invoices, mailer, now);
logger.info(`Overdue total: ${(total / 100).toFixed(2)}`);
```

**الخطوات من 5 إلى 7: معدِّل نقي.** أزل القيمة المعادة، وأعد تسميتها لتُقرأ أمرًا، وأعد استخدام الاستعلام للاختيار.

```typescript
export async function sendOverdueReminders(
  invoices: readonly Invoice[],
  mailer: Mailer,
  now: Date,
): Promise<void> {
  for (const inv of overdueInvoices(invoices, now)) {
    await mailer.send(inv.customerEmail, `Invoice ${inv.id} is overdue`, "Please pay at your earliest convenience.");
    await invoiceRepo.recordReminder(inv.id, now);
  }
}
```

**بعد.** تُقرأ المهمة الليلية الآن عبارتين بغرضين واضحين:

```typescript
const now = new Date();
const invoices = await invoiceRepo.openInvoices();
await sendOverdueReminders(invoices, mailer, now);
logger.info(`Overdue total: ${(totalOverdueCents(invoices, now) / 100).toFixed(2)}`);
```

يمكنك اختبار `totalOverdueCents` وحدةً بمصفوفة حرفية وتاريخ ثابت. ويمكنك اختبار `sendOverdueReminders` بمُرسل مزيف والتحقق بالضبط من أي رسائل خرجت. ولا يستطيع أحد إرسال بريد بطرح سؤال. وكمكافأة، يحفظ المعدِّل التذكير عبر المستودع بدلًا من تعديل كائن المدخل، ما يزيل أثرًا جانبيًا خفيًا ثانيًا.

## متى تستخدمه

- **حين تعيد دالة قيمة وتغيّر أيضًا حالة يستطيع المستدعون ملاحظتها.** هذا المزيج هدف عملية إعادة الهيكلة هذه.
- **حين يستدعي المستدعون دالة فقط من أجل قيمتها المعادة.** إن تجاهلت بعض مواضع الاستدعاء الأثر الجانبي، أو الأسوأ، لم تعرف عنه، فافصلهما.
- **حين يحتاج اختبار بدائل وهمية فقط لفحص حساب.** سحب الحساب إلى استعلام يتيح لك اختباره دون آلية الآثار الجانبية.
- **حين تُستدعى الدالة نفسها مرتين متتاليتين «للاحتياط».** الاستدعاءات المتكررة غير ضارة فقط للاستعلامات؛ تأكد من أنها واحد.
- **حين تريد تخزين نتيجة مؤقتًا أو تذكّرها.** لا يمكنك تخزين إلا ما ليس له آثار جانبية.

## متى لا تستخدمه

- **حين يجب أن يكون المزيج ذريًا.** `Array.prototype.pop`، و`Map.prototype.delete` التي تعيد قيمة منطقية، و`UPDATE ... RETURNING` في SQL، و«خذ المهمة التالية» في طابور تجمع القراءة والكتابة عن قصد. وتقسيمها ينشئ [حالة سباق](https://en.wikipedia.org/wiki/Race_condition) من نوع افحص ثم تصرّف: يستعلم عاملان كلاهما «المهمة التالية هي 42»، ثم يطالبان بها كلاهما. أبقِ العملية المدمجة، وسمّها أمرًا (`claimNextJob`)، ووثّق أنها تعيد ما غيّرته.
- **حين تصف القيمة المعادة الأثر.** المعدِّل الذي يعيد معرّف الكيان المنشأ، أو عدد الصفوف المحدّثة، أو علم نجاح يبلّغ عن التغيير، لا يجيب عن سؤال مستقل. ويقبل Fowler هذا؛ ولا يقبله الشكل الصارم للمبدأ لدى Meyer، لكن معظم قواعد الكود تجده عمليًا.
- **حين لا يكون الأثر الجانبي ملحوظًا.** التهيئة الكسولة، والتذكّر، وعدادات المقاييس، وتسجيل التنقيح لا تغيّر ما يراه المستدعون. اتركها داخل الاستعلام.
- **حين يضاعف التقسيم عملية مكلفة.** إن كان الاستعلام والمعدِّل كلاهما يمسحان مليون سجل، فالمهمة الليلية تمسح الآن مرتين. مرّر نتيجة الاستعلام إلى المعدِّل، كما يفعل المثال بـ`invoices`، أو أبقهما مدمجين في ذلك المسار الساخن الواحد.
- **حين تكون الواجهة السلسة هي المغزى.** تعيد المنشئات والواجهات المتسلسلة `this` من المعدِّلات. وتلك العودة للتسلسل، لا استعلام، ولا بأس بها.

## أنماط ذات صلة

- [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/): المبدأ؛ وعملية إعادة الهيكلة هذه كيف تطبقه على كود موجود.
- [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/): نمط معماري يقسم نماذج قراءة وكتابة كاملة، أبعد بكثير من دالة واحدة.
- [الدالة النقية](../الدالة-النقية/): الاستعلام الذي تستخرجه كثيرًا ما يكون نقيًا، أو قريبًا من ذلك.
- [استخراج دالة](../استخراج-دالة/): يُستخدم لمشاركة منطق الاختيار بين الاستعلام الجديد والمعدِّل.
- [تغيير تصريح الدالة](../تغيير-تصريح-الدالة/): أعد تسمية المعدِّل حتى يُقرأ اسمه أمرًا.
- [إزالة وسيطة العلم](../إزالة-وسيطة-العلم/): عملية إعادة هيكلة أخرى للواجهات تقسم دالة واحدة إلى اثنتين بغرضين أوضح.
- [مبدأ أقل مفاجأة](../مبدأ-أقل-مفاجأة/): الاستعلام ذو الآثار الخفية تعريف المفاجئ.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يبدأ الفصل 11، «Refactoring APIs»، بفصل الاستعلام عن المعدِّل. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Separate Query from Modifier»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/separateQueryFromModifier.html>
- Martin Fowler، «CommandQuerySeparation»، martinfowler.com، 2005. نقاش قصير للمبدأ والاستثناءات التي يقبلها Fowler، مثل pop في المكدس. <https://martinfowler.com/bliki/CommandQuerySeparation.html>
- Bertrand Meyer، *Object-Oriented Software Construction*، الطبعة الثانية، Prentice Hall، 1997. أصل مبدأ فصل الأوامر عن الاستعلامات.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى، Addison-Wesley، 1999. المدخل الأصلي بالاسم نفسه.
- Robert C. Martin، *Clean Code: A Handbook of Agile Software Craftsmanship*، Prentice Hall، 2008. يناقش الفصل 3، «Functions»، الآثار الجانبية وفصل الأوامر عن الاستعلامات.
- Greg Young، «CQRS Documents»، 2010، وMartin Fowler، «CQRS»، martinfowler.com، 2011، للنمط المعماري الذي يتشارك الاسم. <https://martinfowler.com/bliki/CQRS.html>
- Wikipedia، «Command-query separation». <https://en.wikipedia.org/wiki/Command%E2%80%93query_separation>
