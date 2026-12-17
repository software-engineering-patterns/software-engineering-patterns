---
title: استبدال الشرط المتداخل بعبارات الحراسة
slug: استبدال-الشرط-المتداخل-بعبارات-الحراسة
category: refactorings
kind: refactoring
summary: عالج الحالات غير المعتادة بعودات مبكرة في أعلى الدالة، حتى لا يعود المسار الطبيعي مدفونًا داخل طبقات من كتل if وelse المتداخلة.
aliases:
  - استبدال الشرط المتداخل بعبارات الحراسة
  - عبارات الحراسة
  - العودة المبكرة
  - Replace Nested Conditional with Guard Clauses
  - Guard Clauses
  - Early Return
tags:
  - refactoring
  - conditionals
  - readability
  - control-flow
related:
  - توحيد-التعبير-الشرطي
  - تفكيك-الشرط
  - شيفرة-السهم
  - الفشل-السريع
  - إدخال-حالة-خاصة
  - استبدال-الشرط-بتعدد-الأشكال
  - استخراج-دالة
  - التعقيد-الشرطي
---
# استبدال الشرط المتداخل بعبارات الحراسة

## ملخص

يأخذ استبدال الشرط المتداخل بعبارات الحراسة دالة مسارها الطبيعي ملفوف في عدة مستويات من `if` و`else`، ويسحب كل حالة غير معتادة إلى الأعلى فحصًا يعود (أو يرمي) فورًا. وكل فحص كهذا عبارة [حراسة](https://en.wikipedia.org/wiki/Guard_(computer_science)). وما يبقى تحت الحراس هو المسار الرئيسي، بلا إزاحة وسهل الإيجاد. ويصف Martin Fowler عملية إعادة الهيكلة في فصل تبسيط المنطق الشرطي في *Refactoring*، وهي العلاج المعياري لـ[شيفرة السهم](../شيفرة-السهم/) المثلثية الشكل.

## الدافع

تأتي الشروط عادةً بنكهتين. في الأولى، كلا الفرعين جزء من السلوك الطبيعي ومهمان بالتساوي: تسعير الذروة أو خارجها، أو الشحن المحلي أو الدولي. و`if` مع `else` تعبّر عن ذلك جيدًا، لأنها تعطي الساقين وزنًا متساويًا. وفي النكهة الثانية، مسار واحد هو الحالة الطبيعية والآخرون ظروف غير معتادة: الحساب مغلق، أو المدخل فارغ، أو المستخدم يفتقد الإذن. وكتابة تلك كتلًا متداخلة من `if` و`else` تعطي الحالات غير المعتادة الوزن البصري نفسه للمنطق الرئيسي، وتدفن المنطق الرئيسي أعمق من الكل.

صياغة Fowler أن عبارة الحراسة تقول «هذا نادر، وإن حدث، فافعل شيئًا واخرج». وهذه رسالة للقارئ. تخبره أن الحالة موجودة، وأنها معالجة بالكامل هنا تمامًا، وأنه يستطيع نسيانها لبقية الدالة. وكل حارس يقلل ما على القارئ إبقاؤه في ذهنه، بدلًا من إضافة مستوى إزاحة آخر للتتبع.

هناك قاعدة قديمة، من تقليد [البرمجة المهيكلة](https://en.wikipedia.org/wiki/Structured_programming)، بأن للدالة نقطة دخول واحدة ونقطة خروج واحدة. وكان لها معنى في لغات قد يتخطى فيها الخروج المبكر تنظيف الموارد. وفي TypeScript، مع جمع المهملات، و`try`/`finally`، والإدارة الصريحة للموارد، يختفي ذلك القلق في معظمه، ولا تنتج القاعدة في معظمها إلا متغير `result` قابلًا للتغيير ممررًا عبر كل فرع. وFowler صريح بشأنها: الوضوح هو المبدأ الأساسي، وإن كانت الدالة أوضح بعدة نقاط خروج، فاستخدمها.

إشارات نموذجية:

- كود ينجرف إلى اليمين: ثلاثة، أو أربعة، أو خمسة مستويات إزاحة قبل أن يبدأ العمل الحقيقي. انظر [شيفرة السهم](../شيفرة-السهم/).
- `let result` مصرّح به في الأعلى، ومُسند في فروع كثيرة، ومُعاد مرة في الأسفل.
- كتل `else` بعيدة عن `if` الخاصة بها، فلا تستطيع معرفة أي شرط تنتمي إليه دون عد الأقواس.
- حالات خاصة (مدخل null، أو ميزة معطلة، أو إذن مفقود) مختلطة بمنطق العمل.
- علل أُضيف فيها شرط جديد في مستوى تداخل خاطئ.

## الخطوات

1. **اختر الشرط الأبعد الذي ينبغي استبداله، وحوّله إلى عبارة حراسة.** اعكس الشرط إن لزم، حتى يفحص الحارس الحالة غير المعتادة ويعود (أو يرمي) فورًا. وكل ما كان في الفرع «الطبيعي» ينتقل مستوى واحدًا إلى الخارج.
2. **شغّل الاختبارات.**
3. **كرر** للشرط التالي، متجهًا إلى الداخل، حتى لا يعود المسار الرئيسي متداخلًا.
4. **إن أعادت كل عبارات الحراسة النتيجة نفسها،** فاستخدم [توحيد التعبير الشرطي](../توحيد-التعبير-الشرطي/) لدمجها.
5. **أزل متغير النتيجة الذي لم يعد مطلوبًا،** معيدًا القيم مباشرة من كل حارس ومن المسار الرئيسي. وأودع.

عكس الشروط هو حيث تتسلل الأخطاء. `if (a && b)` معكوسةً هي `if (!a || !b)`، لا `if (!a && !b)`. دع الاختبارات تلتقطك، وفضّل الأسماء الإيجابية لمسندات الحراسة حيث تستطيع: `if (!account.isOpen)` تُقرأ أفضل من `if (account.status !== "open")` داخل سلسلة نفي.

يمكن أن تساعد الأدوات. تقدم محررات JetBrains مثل WebStorm إجراء «Invert 'if' condition»، وتنبّه قاعدة `no-else-return` في ESLint إلى كتل `else` التي تتبع `return`.

## مثال

يدفع سوق إلكتروني للبائعين مرة أسبوعيًا. وتعالج دالة الدفع الحسابات المغلقة، والبائعين قيد المراجعة، والتحقق من الهوية المعلّق، وعتبة دفع دنيا، وقد نمّت الشكل المتداخل الكلاسيكي.

```typescript
interface Seller {
  id: string;
  accountClosed: boolean;
  underReview: boolean;
  identityVerified: boolean;
  balanceCents: number;
  currency: "USD" | "EUR" | "GBP";
}

type PayoutResult =
  | { status: "paid"; amountCents: number; transferId: string }
  | { status: "skipped"; reason: string };

const MINIMUM_PAYOUT_CENTS = 2_500;

export function runPayout(seller: Seller, sendTransfer: (seller: Seller, cents: number) => string): PayoutResult {
  let result: PayoutResult;
  if (!seller.accountClosed) {
    if (!seller.underReview) {
      if (seller.identityVerified) {
        if (seller.balanceCents >= MINIMUM_PAYOUT_CENTS) {
          const transferId = sendTransfer(seller, seller.balanceCents);
          result = { status: "paid", amountCents: seller.balanceCents, transferId };
        } else {
          result = { status: "skipped", reason: "below minimum" };
        }
      } else {
        result = { status: "skipped", reason: "identity not verified" };
      }
    } else {
      result = { status: "skipped", reason: "under review" };
    }
  } else {
    result = { status: "skipped", reason: "account closed" };
  }
  return result;
}
```

السطر المثير، الذي ينقل المال، يجلس في المستوى الخامس من الإزاحة. ولمعرفة ما يحدث لحساب مغلق، عليك التمرير إلى الأسفل ومطابقة آخر `else` مع أول `if`.

**الخطوات من 1 إلى 3: حوّل كل شرط إلى حارس، بدءًا من الأبعد.** يصبح الشرط الأول، «الحساب غير مغلق»، حارسًا للحالة المغلقة. وينتقل فرع `else` الخاص به إلى الأعلى ويعود.

```typescript
export function runPayout(seller: Seller, sendTransfer: (seller: Seller, cents: number) => string): PayoutResult {
  if (seller.accountClosed) return { status: "skipped", reason: "account closed" };

  let result: PayoutResult;
  if (!seller.underReview) {
    if (seller.identityVerified) {
      if (seller.balanceCents >= MINIMUM_PAYOUT_CENTS) {
        const transferId = sendTransfer(seller, seller.balanceCents);
        result = { status: "paid", amountCents: seller.balanceCents, transferId };
      } else {
        result = { status: "skipped", reason: "below minimum" };
      }
    } else {
      result = { status: "skipped", reason: "identity not verified" };
    }
  } else {
    result = { status: "skipped", reason: "under review" };
  }
  return result;
}
```

شغّل الاختبارات، ثم كرر لعلم المراجعة، وفحص الهوية، والرصيد الأدنى.

**الخطوتان 4 و5: أزل متغير النتيجة.** تعيد الحراس أسبابًا مختلفة، فتبقى منفصلة بدلًا من توحيدها. ولم يبقَ للمتغير المؤقت ما يفعله.

```typescript
export function runPayout(seller: Seller, sendTransfer: (seller: Seller, cents: number) => string): PayoutResult {
  if (seller.accountClosed) return { status: "skipped", reason: "account closed" };
  if (seller.underReview) return { status: "skipped", reason: "under review" };
  if (!seller.identityVerified) return { status: "skipped", reason: "identity not verified" };
  if (seller.balanceCents < MINIMUM_PAYOUT_CENTS) return { status: "skipped", reason: "below minimum" };

  const transferId = sendTransfer(seller, seller.balanceCents);
  return { status: "paid", amountCents: seller.balanceCents, transferId };
}

// Usage
const fakeBank = (seller: Seller, cents: number): string => `tr_${seller.id}_${cents}`;

const sellers: Seller[] = [
  { id: "S-1", accountClosed: false, underReview: false, identityVerified: true, balanceCents: 18_450, currency: "USD" },
  { id: "S-2", accountClosed: false, underReview: false, identityVerified: false, balanceCents: 9_900, currency: "EUR" },
  { id: "S-3", accountClosed: false, underReview: false, identityVerified: true, balanceCents: 1_200, currency: "GBP" },
];

for (const seller of sellers) {
  console.log(seller.id, runPayout(seller, fakeBank));
}
// S-1 { status: 'paid', amountCents: 18450, transferId: 'tr_S-1_18450' }
// S-2 { status: 'skipped', reason: 'identity not verified' }
// S-3 { status: 'skipped', reason: 'below minimum' }
```

يُقرأ كل سطر الآن جملةً: «الحسابات المغلقة تُتخطى»، و«البائعون قيد المراجعة يُتخطون». ونقل المال في الهامش الأيسر حيث ينتمي. وإضافة قاعدة جديدة، مثل «تخطَّ البائعين في دولة خاضعة للعقوبات»، سطر جديد واحد في مكان واضح. ويستفيد [التضييق](https://www.typescriptlang.org/docs/handbook/2/narrowing.html) في TypeScript أيضًا: بعد حارس مثل `if (!order.customer) return ...`، يعرف المترجم أن `order.customer` معرّف لبقية الدالة، دون تداخل إضافي.

### عكس الشروط

أحيانًا تفحص الشروط المتداخلة الحالة الطبيعية ويعالج `else` غير المعتادة. ومثال Fowler الثاني في الكتاب له هذا الشكل بالضبط. والحركة نفسها، لكن يجب عكس كل شرط أولًا.

```typescript
function shippingSurchargeCents(weightKg: number, isRemoteArea: boolean): number {
  let surcharge = 0;
  if (weightKg > 0) {
    if (isRemoteArea) {
      surcharge = Math.ceil(weightKg) * 150;
    }
  }
  return surcharge;
}
```

عكس كل شرط يعطي حارسين يعيدان كلاهما صفرًا، يدمجهما بعد ذلك [توحيد التعبير الشرطي](../توحيد-التعبير-الشرطي/):

```typescript
function shippingSurchargeCents(weightKg: number, isRemoteArea: boolean): number {
  if (weightKg <= 0 || !isRemoteArea) return 0;
  return Math.ceil(weightKg) * 150;
}
```

## متى تستخدمه

- **حين يكون المسار الرئيسي لدالة متداخلًا داخل فحوص لحالات غير معتادة.** اسحب الحالات غير المعتادة إلى الأعلى ودع المسار الرئيسي يجري بلا إزاحة.
- **حين ترى متغير نتيجة مُسندًا في فروع كثيرة** فقط ليُعاد في النهاية.
- **حين تتحقق من المدخلات أو الشروط المسبقة.** الرمي أو العودة المبكرة عند مدخل سيئ هو الشكل على مستوى الكود من مبدأ [الفشل السريع](../الفشل-السريع/).
- **حين تضيف حالة خاصة جديدة إلى كود متداخل أصلًا.** سطّح أولًا، فتصبح الحالة الجديدة حارسًا إضافيًا.
- **حين سيبسّط تضييق الأنواع في TypeScript بقية الدالة،** مثل استبعاد `undefined` أو متغير معين من اتحاد في الأعلى.

## متى لا تستخدمه

- **حين يكون الفرعان طبيعيين بالتساوي.** «محلي أو دولي»، «ذروة أو خارج الذروة»: هذان نصفا قاعدة واحدة، و`if`/`else` (أو [تفكيك الشرط](../تفكيك-الشرط/)) تمثلهما بصدق. وتحويل أحدهما إلى حارس يوحي بأنه استثناء.
- **حين يجب أن تشغّل الدالة التنظيف في نقطة واحدة** ولا تستطيع استخدام `try`/`finally` أو تصريح `using`. هذا نادر في TypeScript لكنه شائع في بعض الكود منخفض المستوى.
- **حين تكون الحراس كثيرة لدرجة أنها تخفي المنطق.** خمس عشرة عودة مبكرة في أعلى دالة علامة على أن الدالة تفعل الكثير، أو أن الفحوص تنتمي إلى خطوة تحقق خاصة بها. استخرجها بـ[استخراج دالة](../استخراج-دالة/)، أو انقلها إلى مدقق يعيد كل الأخطاء دفعة واحدة.
- **حين تعتمد الحالات الخاصة كلها على نوع الكائن.** إن كان كل حارس يفحص «هل هذا حساب مميز؟»، «هل هذا حساب تجريبي؟»، فالإصلاح الدائم [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/).
- **حين تكون الحالة الخاصة كائنًا مفقودًا أو شبيهًا بـnull يُعالج بالطريقة نفسها في كل مكان.** حارس في كل مستدعٍ يكرر المعالجة. ويضعها [إدخال حالة خاصة](../إدخال-حالة-خاصة/) في مكان واحد.
- **حين يفرض دليل أسلوب فريقك أو معيار سلامة خروجًا واحدًا.** بعض معايير الترميز للأنظمة المدمجة أو الحرجة للسلامة تفعل ذلك. اتبعها هناك.

## أنماط ذات صلة

- [توحيد التعبير الشرطي](../توحيد-التعبير-الشرطي/): يدمج عبارات الحراسة التي تتشارك نتيجة في شرط مسمى واحد.
- [تفكيك الشرط](../تفكيك-الشرط/): يسمّي شرطًا وفروعه حين يكون كلاهما حالة طبيعية؛ المكمّل للحراس.
- [شيفرة السهم](../شيفرة-السهم/): رائحة الكود المتداخلة بعمق التي تسطّحها عملية إعادة الهيكلة هذه.
- [الفشل السريع](../الفشل-السريع/): المبدأ وراء الحراس التي ترفض المدخل السيئ فورًا.
- [إدخال حالة خاصة](../إدخال-حالة-خاصة/): يستبدل بالحراس المتكررة لكائن مفقود أو خاص كائنًا يتصرف بشكل صحيح.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): الخطوة التالية حين تكون الحراس في الحقيقة توزيعًا حسب النوع.
- [استخراج دالة](../استخراج-دالة/): ينقل كتلة طويلة من الحراس إلى دالة تحقق مسماة.
- [التعقيد الشرطي](../التعقيد-الشرطي/): الرائحة الأوسع للتفرع الصعب التتبع.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. الفصل 10، «Simplifying Conditional Logic»، بما فيه نقاش نقاط الخروج الواحدة. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Replace Nested Conditional with Guard Clauses»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/replaceNestedConditionalWithGuardClauses.html>
- Kent Beck، *Implementation Patterns*، Addison-Wesley، 2007. يتضمن Guard Clause نمطًا للتعبير عن التدفق الاستثنائي.
- Edsger W. Dijkstra، «Guarded Commands, Nondeterminacy and Formal Derivation of Programs»، *Communications of the ACM* 18(8)، 1975. أصل مصطلح «الحارس» في البرمجة. <https://doi.org/10.1145/360933.360975>
- Jeff Atwood، «Flattening Arrow Code»، Coding Horror، 2006. <https://blog.codinghorror.com/flattening-arrow-code/>
- Steve McConnell، *Code Complete*، الطبعة الثانية، Microsoft Press، 2004. يناقش الفصل 17، «Unusual Control Structures»، العودات المتعددة من روتين.
- TypeScript Handbook، «Narrowing». <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia، «Guard (computer science)». <https://en.wikipedia.org/wiki/Guard_(computer_science)>
