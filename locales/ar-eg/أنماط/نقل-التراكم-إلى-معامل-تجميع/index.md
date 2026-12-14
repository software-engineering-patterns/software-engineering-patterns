---
title: نقل التراكم إلى معامل تجميع
slug: نقل-التراكم-إلى-معامل-تجميع
category: refactorings
kind: refactoring
summary: حين تبني طريقة طويلة نتيجة في متغير محلي، مرّر ذلك المراكِم إلى طرق مستخرجة أصغر معاملًا، حتى تضيف كل واحدة جزءها إلى المجموعة نفسها.
aliases:
  - نقل التراكم إلى معامل تجميع
  - معامل التجميع
  - Move Accumulation to Collecting Parameter
  - Collecting Parameter
tags:
  - refactoring
  - functions
  - decomposition
  - composite
related:
  - استخراج-دالة
  - الدالة-الطويلة
  - المركّب
  - الزائر
  - الباني
  - استبدال-الحلقة-بخط-أنابيب
  - الدالة-النقية
  - تقسيم-الحلقة
---
# نقل التراكم إلى معامل تجميع

## ملخص

يفكك نقل التراكم إلى معامل تجميع طريقة طويلة تراكم نتيجة (قائمة أخطاء، أو أسطر تقرير، أو سلسلة ترميز) باستخراج أجزائها إلى طرق أصغر وتمرير المراكِم إلى كل منها معاملًا. وتضيف كل طريقة مستخرجة مساهمتها إلى الكائن نفسه، المسمى معامل التجميع، بدلًا من إعادة نتيجة جزئية على المستدعي دمجها. ووصف Joshua Kerievsky عملية إعادة الهيكلة هذه في *Refactoring to Patterns* (2004)؛ والنمط الأساسي، Collecting Parameter (معامل التجميع)، يأتي من *Smalltalk Best Practice Patterns* لـKent Beck (1997).

## الدافع

[استخراج دالة](../استخراج-دالة/) الطريقة المعتادة لتقصير [الدالة الطويلة](../الدالة-الطويلة/)، ونصيحته الافتراضية إعادة القيم بدلًا من تعديل الوسائط. وتعمل تلك النصيحة جيدًا للحسابات التي تنتج قيمة واحدة. وتصبح محرجة حين تكون مهمة الطريقة الأصلية التراكم: تبدأ بقائمة أو مخزن مؤقت فارغ، وعشرات الأسطر كل منها يدفع شيئًا إليه، كثيرًا بشكل شرطي، وكثيرًا في حلقات، وأحيانًا في جولات تكرارية على شجرة.

إن استخرجت تلك الأجزاء لتعيد نتائجها، تحصل على أحد شكلين:

- **تعيد كل طريقة مستخرجة مجموعتها الخاصة،** ويضمّها المستدعي معًا. وهذا لا بأس به لثلاثة أقسام مسطحة. وفي جولة تكرارية على شجرة عميقة ينشئ وينسخ مصفوفة وسيطة عند كل عقدة، ويشتت كود الدمج الانتباه عن المنطق.
- **تعيد كل طريقة عدة أشياء** (بعض الأسطر وعدد، أو بعض الأخطاء وعلم)، وهذه علامة التحذير من خطوات استخراج دالة على أن الجزء متشابك مع محيطه.

معامل التجميع يحل الاثنين. ينشئ المستدعي مراكِمًا واحدًا ويسلّمه للأسفل. وتضيف كل طريقة ما تعرفه ولا تعيد شيئًا (أو تعيد المراكِم للتسلسل). وتصبح الطريقة على المستوى الأعلى قائمة قصيرة من الخطوات المسماة، كما في نمط Composed Method لـBeck، ويصبح التكرار على بنية [المركّب](../المركّب/) طبيعيًا: كل عقدة تكتب نفسها في المجمّع وتمرره إلى أبنائها.

جمعت أمثلة Beck الأصلية كائنات في مجموعة عبر مجموعة من الطرق المساعدة. ويبني مثال Kerievsky في *Refactoring to Patterns* سلسلة XML من شجرة عقد وسوم، مجمّعًا في `StringBuffer`. وتظهر الفكرة أيضًا في نمط [Notification](https://martinfowler.com/eaaDev/Notification.html) لـFowler، حيث يجمع كود التحقق الأخطاء في كائن إشعار بدلًا من الرمي عند الأول.

الكلفة أن الطرق المستخرجة لها الآن [أثر جانبي](https://en.wikipedia.org/wiki/Side_effect_(computer_science)) على وسيطتها. وهذه كلفة حقيقية: مثل هذه الطرق أقل قابلية لإعادة الاستخدام من [الدوال النقية](../الدالة-النقية/)، وترتيبها مهم، ويجب أن يعرف القارئ أن معاملًا مخرج. أبقِ النطاق محكمًا، حتى يكون التعديل محليًا لعملية واحدة، وتكون المقايضة عادةً مستحقة.

## الخطوات

1. **حدد طريقة التراكم** ومراكِمها: المتغير المحلي الذي يبدأ فارغًا ويتلقى النتائج عبر الطريقة. وتأكد من أن الاختبارات تغطي المخرج الكامل.
2. **اختر نوع المجمّع.** مصفوفة، أو باني سلاسل، أو صنف صغير مخصص. والصنف المخصص (مثل `ValidationErrors` أو `SlipWriter`) يستحق حين تتضمن الإضافة تنسيقًا، أو إزاحة، أو عدًا، لأنه يعطي ذلك المنطق موطنًا واحدًا.
3. **اختر جزءًا يساهم في المراكِم** واستخرجه في طريقة تأخذ المراكِم معاملًا وتضيف إليه. وأعد `void`، أو أعد المراكِم إن كان التسلسل يُقرأ أفضل.
4. **استبدل بالجزء استدعاءً** يمرر المراكِم. وشغّل الاختبارات.
5. **كرر** لكل جزء آخر حتى تصبح الطريقة الأصلية تسلسلًا من الاستدعاءات على المجمّع.
6. **لبنية تكرارية،** انقل طريقة التجميع إلى نوع العقدة، حتى تضيف كل عقدة مساهمتها ثم تستدعي أبناءها بالمجمّع نفسه.
7. **أبقِ المجمّع محليًا للعملية.** أنشئه في الطريقة على المستوى الأعلى وأعد محتوياته النهائية. ولا تخزنه في حقل أو تشاركه عبر الاستدعاءات.

## مثال

يطبع مستودع قسائم التعبئة. تحتوي الطلبات عناصر وحزمًا، ويمكن أن تحتوي الحزم عناصر وحزمًا أخرى (علبة هدايا تحمل طقم أكواب). وتسرد القسيمة كل شيء بإزاحة، وتعلّم العناصر المطلوبة مسبقًا لنفاد المخزون، وتنتهي بعدد القطع المادية للانتقاء.

```typescript
type SlipEntry =
  | { kind: "item"; sku: string; name: string; quantity: number; backordered: boolean }
  | { kind: "bundle"; name: string; quantity: number; contents: SlipEntry[] };

interface PackingOrder {
  id: string;
  shipTo: string;
  entries: SlipEntry[];
}

export function packingSlip(order: PackingOrder): string {
  let out = `PACKING SLIP ${order.id}\nShip to: ${order.shipTo}\n\n`;
  let pieces = 0;
  let backorders = 0;

  for (const entry of order.entries) {
    if (entry.kind === "item") {
      out += `${entry.quantity} x ${entry.sku} ${entry.name}${entry.backordered ? " [BACKORDER]" : ""}\n`;
      if (entry.backordered) backorders++;
      else pieces += entry.quantity;
    } else {
      out += `${entry.quantity} x ${entry.name} (bundle)\n`;
      for (const child of entry.contents) {
        if (child.kind === "item") {
          const qty = child.quantity * entry.quantity;
          out += `    ${qty} x ${child.sku} ${child.name}${child.backordered ? " [BACKORDER]" : ""}\n`;
          if (child.backordered) backorders++;
          else pieces += qty;
        } else {
          out += `    (nested bundle ${child.name} not expanded)\n`;
        }
      }
    }
  }

  out += `\nPieces to pick: ${pieces}\n`;
  if (backorders > 0) out += `Backordered lines: ${backorders}\n`;
  return out;
}
```

تراكم الطريقة ثلاثة أشياء معًا (النص، وعدد القطع، وعدد الطلبات المسبقة)، وتكرر منطق تنسيق العناصر للمستويين اللذين تعرفهما، وتستسلم أمام التداخل الأعمق لأن كتابة مستوى ثالث يدويًا كانت أكثر من اللازم. واستخراج منطق العنصر ليعيد قيمة سيحتاج إعادة سلسلة ورقمين. ومعامل التجميع يناسب.

**الخطوة 1: أنشئ مجمّعًا** يملك المخرج والمجاميع الجارية، بالإضافة إلى الإزاحة التي تحتاجها المستويات المتداخلة.

```typescript
class SlipWriter {
  private readonly lines: string[] = [];
  private depth = 0;
  pieces = 0;
  backorders = 0;

  line(text: string): void {
    this.lines.push("    ".repeat(this.depth) + text);
  }

  indented(write: () => void): void {
    this.depth++;
    try {
      write();
    } finally {
      this.depth--;
    }
  }

  toString(): string {
    return this.lines.join("\n") + "\n";
  }
}
```

**الخطوة 2: استخرج منطق كل إدخال،** ممررًا الكاتب. تضيف كل دالة جزءها ولا تعيد شيئًا. وتستدعي دالة الحزمة دالة الإدخال عائدة، فيعالج التكرار أي عمق. ويُمرر مضاعِف الكمية للأسفل لأن حزمة من علبتي هدايا تعني ضعف المحتويات.

```typescript
function writeEntry(entry: SlipEntry, slip: SlipWriter, multiplier = 1): void {
  if (entry.kind === "item") writeItem(entry, slip, multiplier);
  else writeBundle(entry, slip, multiplier);
}

function writeItem(
  item: Extract<SlipEntry, { kind: "item" }>,
  slip: SlipWriter,
  multiplier: number,
): void {
  const qty = item.quantity * multiplier;
  slip.line(`${qty} x ${item.sku} ${item.name}${item.backordered ? " [BACKORDER]" : ""}`);
  if (item.backordered) slip.backorders++;
  else slip.pieces += qty;
}

function writeBundle(
  bundle: Extract<SlipEntry, { kind: "bundle" }>,
  slip: SlipWriter,
  multiplier: number,
): void {
  const qty = bundle.quantity * multiplier;
  slip.line(`${qty} x ${bundle.name} (bundle)`);
  slip.indented(() => {
    for (const child of bundle.contents) writeEntry(child, slip, qty);
  });
}
```

**الخطوة 3: تصبح الدالة على المستوى الأعلى طريقة مركّبة.** تنشئ المجمّع، وتفوّض، وتعيد النتيجة. ولا يفلت المجمّع أبدًا.

```typescript
export function packingSlip(order: PackingOrder): string {
  const slip = new SlipWriter();
  slip.line(`PACKING SLIP ${order.id}`);
  slip.line(`Ship to: ${order.shipTo}`);
  slip.line("");

  for (const entry of order.entries) writeEntry(entry, slip);

  slip.line("");
  slip.line(`Pieces to pick: ${slip.pieces}`);
  if (slip.backorders > 0) slip.line(`Backordered lines: ${slip.backorders}`);
  return slip.toString();
}
```

والاستخدام، مع حزمة متداخلة داخل حزمة، لم يكن الكود القديم يستطيع طباعتها:

```typescript
console.log(
  packingSlip({
    id: "ORD-5120",
    shipTo: "Sam Okafor, 12 Harbor Rd, Portland, ME",
    entries: [
      { kind: "item", sku: "TEA-07", name: "Loose-leaf tea", quantity: 2, backordered: false },
      {
        kind: "bundle",
        name: "Holiday gift box",
        quantity: 2,
        contents: [
          { kind: "item", sku: "CARD-01", name: "Greeting card", quantity: 1, backordered: false },
          {
            kind: "bundle",
            name: "Mug pair",
            quantity: 1,
            contents: [{ kind: "item", sku: "MUG-01", name: "Ceramic mug", quantity: 2, backordered: true }],
          },
        ],
      },
    ],
  }),
);
// PACKING SLIP ORD-5120
// Ship to: Sam Okafor, 12 Harbor Rd, Portland, ME
//
// 2 x TEA-07 Loose-leaf tea
// 2 x Holiday gift box (bundle)
//     2 x CARD-01 Greeting card
//     2 x Mug pair (bundle)
//         4 x MUG-01 Ceramic mug [BACKORDER]
//
// Pieces to pick: 4
// Backordered lines: 1
```

قارن هذا ببديل إعادة القيم. كانت `writeEntry` ستعيد `{ lines: string[]; pieces: number; backorders: number }`، وكانت كل حزمة ستدمج نتائج أبنائها وتعيد إزاحة أسطرهم، وكان الدمج سيكون الجزء الأكبر من الكود. ومع المجمّع، تقول كل دالة فقط ما تساهم به.

لو كانت أنواع الإدخالات أصنافًا بدلًا من اتحاد مميَّز، لنقلت الخطوة 2 `writeTo(slip)` إلى كل صنف، تمامًا كما يفعل Kerievsky مع عقد وسومه. كل عقدة تكتب نفسها وتفوّض إلى أبنائها، وهذا نمط [المركّب](../المركّب/) مع معامل تجميع ممرر عبره. وحين تحتاج عدة عمليات غير مترابطة على الشجرة نفسها (القسائم، والفواتير، ومجاميع الأوزان)، يفصلها [الزائر](../الزائر/) عن أصناف العقد، وكثيرًا ما يؤدي الزائر نفسه دور المجمّع.

## متى تستخدمه

- **حين تراكم طريقة طويلة نتائج وتريد تقسيمها** إلى خطوات مسماة دون جعل كل خطوة تعيد نتائج جزئية يدمجها المستدعي.
- **حين يعبر التراكم بنية تكرارية،** مثل شجرة حزم، أو مخطط مستند، أو تسلسل قوائم، وينبغي أن تساهم كل عقدة بجزئها.
- **حين تريد كل الأخطاء، لا الأول فقط.** التحقق الذي يجمع كل مشكلة في كائن إشعار يعطي المستخدمين قائمة كاملة واحدة بدلًا من إصلاح حقل واحد في كل مرة.
- **حين تتضمن الإضافة حالة مشتركة،** مثل الإزاحة، أو الفواصل، أو الترقيم، أو المجاميع الجارية التي يستطيع صنف مجمّع مخصص امتلاكها.
- **حين تكون المجموعات الوسيطة مهدرة،** مثل توليد تقرير أو مستند كبير حيث يتراكم ضم المصفوفات عند كل مستوى.

## متى لا تستخدمه

- **حين يعيد كل جزء قيمة بشكل طبيعي.** إن كانت الدوال المستخرجة تستطيع إعادة رقم أو مصفوفة قصيرة ويجمعها المستدعي في سطر واحد، فإعادة القيم أبسط وتبقي الدوال نقية. فضّل [استخراج دالة](../استخراج-دالة/) بشكله المعتاد.
- **حين يكون التراكم تحويلًا بسيطًا لمجموعة.** `items.filter(…).map(…)` أو `reduce` ([طي](https://en.wikipedia.org/wiki/Fold_(higher-order_function))) يقولها أفضل. انظر [استبدال الحلقة بخط أنابيب](../استبدال-الحلقة-بخط-أنابيب/).
- **حين سيعيش المجمّع أطول من العملية.** معامل التجميع المخزن في حقل، أو المشترك بين الطلبات، يصبح حالة قابلة للتغيير خفية بعلل ترتيب ومخاطر تزامن.
- **حين سيُفاجأ المستدعون بالتعديل.** الواجهات العامة التي تعدّل وسيطة سهلة سوء الاستخدام. أبقِ معاملات التجميع داخل وحدة، خلف دالة تنشئ المجمّع وتعيد النتيجة المكتملة.
- **حين تحتاج النتيجة إنشاءً معقدًا متحققًا منه.** إن كان المنتج النهائي كائنًا بقواعد حول أي الأجزاء مطلوبة وبأي ترتيب، فـ[الباني](../الباني/) يعبّر عن تلك القواعد أفضل من مجمّع مفتوح.

## إعادة الهيكلة العكسية

ليس هناك عكس مسمى. لعكسها، غيّر كل طريقة تجميع لتعيد مساهمتها، ثم اجعل المستدعين يجمعون النتائج، عادةً بصيغة النشر، أو `flatMap`، أو طي. وهذا يستحق حين يتبيّن أن الأجزاء مستقلة وقابلة لإعادة الاستخدام، أو حين تريد اختبار كل واحد دالةً نقية دون إعداد مجمّع.

## أنماط ذات صلة

- [استخراج دالة](../استخراج-دالة/): الحركة الأساسية؛ وعملية إعادة الهيكلة هذه هي استخراج دالة مع مراكِم ممرر بدلًا من قيمة معادة.
- [الدالة الطويلة](../الدالة-الطويلة/): الرائحة التي تدفع إليها عادةً.
- [المركّب](../المركّب/): البنية الشجرية التي تعبرها معاملات التجميع بأكثر الطرق طبيعية.
- [الزائر](../الزائر/): يفصل العمليات عن تسلسل هرمي للعقد؛ والزائر كثيرًا هو المجمّع.
- [الباني](../الباني/): مجمّع بقواعد حول ما هو مطلوب، لإنشاء كائنات معقدة خطوة بخطوة.
- [استبدال الحلقة بخط أنابيب](../استبدال-الحلقة-بخط-أنابيب/): الخيار الأفضل حين يكون التراكم ترشيحًا، أو تحويلًا، أو اختزالًا عاديًا.
- [الدالة النقية](../الدالة-النقية/): ما تتخلى عنه في الطرق المستخرجة، ولماذا ينبغي أن يبقى المجمّع محليًا.
- [تقسيم الحلقة](../تقسيم-الحلقة/): يفك تشابك حلقة تراكم عدة أشياء غير مترابطة قبل أن تقرر أيها يحتاج مجمّعًا.

## المراجع وقراءات إضافية

- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. مصدر Move Accumulation to Collecting Parameter، بمثال يبني XML من شجرة عقد وسوم. <https://martinfowler.com/books/r2p.html>
- Kent Beck، *Smalltalk Best Practice Patterns*، Prentice Hall، 1997. يعرّف نمطي Collecting Parameter وComposed Method.
- Martin Fowler، «Notification»، martinfowler.com، 2004. معامل تجميع لأخطاء التحقق. <https://martinfowler.com/eaaDev/Notification.html>
- Martin Fowler، «Replacing Throwing Exceptions with Notification in Validations»، martinfowler.com، 2014. <https://martinfowler.com/articles/replaceThrowWithNotification.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. Extract Function وReplace Loop with Pipeline، البديلان اللذان تقع عملية إعادة الهيكلة هذه بينهما. <https://martinfowler.com/books/refactoring.html>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. نمطا Composite وVisitor.
- ويكي Ward Cunningham، «Collecting Parameter». <https://wiki.c2.com/?CollectingParameter>
- Wikipedia، «Composite pattern». <https://en.wikipedia.org/wiki/Composite_pattern>
