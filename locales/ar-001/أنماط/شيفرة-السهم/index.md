---
title: شيفرة السهم
slug: شيفرة-السهم
category: code-smells
kind: code-smell
summary: شروط وحلقات متداخلة بعمق تدفع العمل الحقيقي بعيدًا إلى اليمين، مشكّلةً رأس سهم يصعب قراءته واختباره وتغييره.
aliases:
  - شيفرة السهم
  - النمط المضاد للسهم
  - التداخل العميق
  - هرم الهلاك
  - Arrow Code
  - Arrow Anti-Pattern
  - Deep Nesting
  - Pyramid of Doom
tags:
  - readability
  - control-flow
  - refactoring
  - code-quality
related:
  - استبدال-الشرط-المتداخل-بعبارات-الحراسة
  - التعقيد-الشرطي
  - الدالة-الطويلة
  - جحيم-الاستدعاءات-الراجعة
  - استخراج-دالة
  - تفكيك-الشرط
  - شيفرة-السباغيتي
  - الفشل-السريع
---
# شيفرة السهم

## ملخص

شيفرة السهم دالة تتداخل عبارات `if` والحلقات فيها بعمق حتى تشكّل الإزاحة رأس سهم يشير إلى اليمين، والعمل المهم مدفون عند الطرف. سمّاها Jeff Atwood ووصفها في منشوره على Coding Horror عام 2006 «Flattening Arrow Code». يجب على القارئ حمل كل شرط محيط في ذهنه ليفهم سطرًا واحدًا، وتنتهي فروع `else` التي تعالج الإخفاقات بعيدة عن الشروط التي تنتمي إليها. والعلاج المعتاد فحص الفشل مبكرًا والعودة، حتى يسير المسار الرئيسي على الهامش الأيسر.

## الأعراض

- إزاحة تتسلق أربعة مستويات أو خمسة أو أكثر، ثم تنزل عبر درج من الأقواس الإغلاقية.
- «المسار السعيد»، الشيء الذي توجد الدالة لفعله، يقع في أعمق مستوى من [التداخل](https://en.wikipedia.org/wiki/Nesting_(computing)).
- كتل `else` في أسفل الدالة تعالج أخطاء لشروط فُحصت في الأعلى، فتتصفح لمطابقتها.
- تعليقات على الأقواس الإغلاقية مثل `} // end if customer active`.
- أسطر تلتف أو تتمرر أفقيًا لأن الإزاحة أكلت الشاشة.
- يبلغ عنها التحليل الساكن: قاعدة `max-depth` في ESLint، و[التعقيد الدوري](https://en.wikipedia.org/wiki/Cyclomatic_complexity) العالي، وخاصة التعقيد المعرفي العالي، مقياس من SonarSource يضيف عقوبة لكل مستوى تداخل.
- في الكود غير المتزامن، الشكل نفسه مصنوعًا من استدعاءات راجعة داخل استدعاءات راجعة، ويسمى كثيرًا «هرم الهلاك».

## لماذا يضر

**يجب على القرّاء حمل مكدس في رؤوسهم.** لفهم السطر عند الطرف، تحتاج معرفة كل شرط فوقه: العميل موجود، ونشط، والطلب لم يُشحن، والنافذة لم تنقضِ، والمبلغ موجب. والذاكرة العاملة البشرية صغيرة. وكل مستوى إضافي عنصر آخر قد يسقطه القارئ.

**تنجرف معالجة الأخطاء بعيدًا عن سببها.** في شيفرة السهم، الفحص `if (order)` في السطر 3 و`else { throw new Error("Order not found") }` الخاص به في السطر 40. ومطابقتهما عرضة للخطأ، وتعديل أحدهما دون الآخر سهل. وتختبئ الأخطاء في `else` غير المطابقة.

**كل قاعدة جديدة تزيدها سوءًا.** أسهل طريق تغليف الطرف القائم بـ`if` إضافية. فينمو السهم مستوى كل مرة، ولا تُعاد هيكلة الدالة أبدًا لأن كل تغيير يبدو صغيرًا.

**يصعب كتابة الاختبارات والوثوق بها.** بلوغ المسار السعيد يتطلب إرضاء كل شرط محيط، وكل فشل مبكر يحتاج إعداده الخاص. وتُظهر تقارير التغطية أي الأسطر عملت، لكنها نادرًا ما توضح بأي تركيبة شروط بُلغ فرع.

**يخفي بنية القرار.** كثير من دوال السهم في الحقيقة قائمة شروط مسبقة مستقلة يتبعها فعل واحد. ويجعلها التداخل تبدو شجرة خيارات مترابطة، وهو شيء أعقد مما يفعله الكود فعلًا.

## الأسباب

- **عقيدة نقطة الخروج الواحدة.** قاعدة قديمة من أسلوب [البرمجة المهيكلة](https://en.wikipedia.org/wiki/Structured_programming) تقول إن لكل دالة `return` واحدة في الأسفل. وفي اللغات ذات الاستثناءات وجمع المهملات، تفرض تلك القاعدة في الغالب التداخل. ويحتج منشور Atwood وعملية إعادة هيكلة عبارات الحراسة لدى Fowler كلاهما للعودة المبكرة بدلًا من ذلك.
- **النمو التدريجي.** كل متطلب يضيف غلافًا آخر حول اللب القائم.
- **كتابة المسار السعيد أولًا**، ثم تغليفه بالفحوص مع اكتشاف الحالات الحدية.
- **اهتمامات مختلطة في دالة واحدة.** التحقق، والتفويض، والبحث، والعمل الفعلي كلها تعيش في جسم واحد، فتتكدس شروطها.
- **كود غير متزامن بأسلوب الاستدعاءات الراجعة**، حيث يتداخل استمرار كل خطوة داخل السابقة. وفي TypeScript، يزيل `async`/`await` معظم هذا السبب.

## مثال

تصدر أداة دعم استردادات مالية. ونمت الدالة عبر عدة سباقات، كلٌّ يضيف فحصًا.

```typescript
interface Order {
  id: string;
  customerId: string;
  status: "pending" | "paid" | "shipped" | "delivered" | "refunded";
  totalCents: number;
  deliveredAt: Date | null;
}
interface Agent { id: string; canRefund: boolean; refundLimitCents: number }
type RefundResult = { ok: true; refundId: string } | { ok: false; reason: string };

declare const orders: { find(id: string): Promise<Order | null> };
declare const gateway: { refund(orderId: string, amountCents: number): Promise<string> };

const REFUND_WINDOW_DAYS = 30;
const MS_PER_DAY = 86_400_000;

export async function refundOrder(orderId: string, amountCents: number, agent: Agent, now: Date): Promise<RefundResult> {
  const order = await orders.find(orderId);
  if (order) {
    if (agent.canRefund) {
      if (order.status === "paid" || order.status === "delivered") {
        if (amountCents > 0 && amountCents <= order.totalCents) {
          if (amountCents <= agent.refundLimitCents) {
            if (
              order.deliveredAt === null ||
              now.getTime() - order.deliveredAt.getTime() <= REFUND_WINDOW_DAYS * MS_PER_DAY
            ) {
              const refundId = await gateway.refund(order.id, amountCents);
              return { ok: true, refundId };
            } else {
              return { ok: false, reason: "Refund window has closed" };
            }
          } else {
            return { ok: false, reason: "Amount exceeds your refund limit" };
          }
        } else {
          return { ok: false, reason: "Invalid refund amount" };
        }
      } else {
        return { ok: false, reason: `Cannot refund an order that is ${order.status}` };
      }
    } else {
      return { ok: false, reason: "You are not allowed to issue refunds" };
    }
  } else {
    return { ok: false, reason: "Order not found" };
  }
}
```

السطر الوحيد المهم، استدعاء بوابة الدفع، على عمق ستة مستويات. وللتحقق من أن «Amount exceeds your refund limit» تنتمي فعلًا إلى فحص الحد، عليك عدّ الأقواس. وحين يطلب فريق المنتج «لا يمكن استرداد الطلبات التي فيها نزاع مفتوح»، يكون التعديل الواضح مستوى سابعًا.

انظر إلى الشروط وسترى أنها لا تعتمد على فروع بعضها. كلٌّ منها شرط مسبق إما يتحقق أو ينهي الدالة. فاقلب كلًّا منها إلى [حارس](https://en.wikipedia.org/wiki/Guard_(computer_science)) يعود فورًا، واسحب اختبار التاريخ المركب إلى دالة مسماة:

```typescript
function withinRefundWindow(order: Order, now: Date): boolean {
  if (order.deliveredAt === null) return true;
  return now.getTime() - order.deliveredAt.getTime() <= REFUND_WINDOW_DAYS * MS_PER_DAY;
}

const fail = (reason: string): RefundResult => ({ ok: false, reason });

export async function refundOrder(orderId: string, amountCents: number, agent: Agent, now: Date): Promise<RefundResult> {
  const order = await orders.find(orderId);
  if (!order) return fail("Order not found");
  if (!agent.canRefund) return fail("You are not allowed to issue refunds");
  if (order.status !== "paid" && order.status !== "delivered") {
    return fail(`Cannot refund an order that is ${order.status}`);
  }
  if (amountCents <= 0 || amountCents > order.totalCents) return fail("Invalid refund amount");
  if (amountCents > agent.refundLimitCents) return fail("Amount exceeds your refund limit");
  if (!withinRefundWindow(order, now)) return fail("Refund window has closed");

  const refundId = await gateway.refund(order.id, amountCents);
  return { ok: true, refundId };
}

// Usage
const result = await refundOrder("ord_981", 1500, { id: "agt_7", canRefund: true, refundLimitCents: 5000 }, new Date());
if (!result.ok) console.warn(result.reason);
```

كل قاعدة الآن سطر واحد، برسالة فشلها بجانبها. والمسار السعيد على الهامش الأيسر، في الأسفل، حيث يبحث عنه القرّاء. وإضافة قاعدة النزاع حارس آخر في المكان الواضح. والسلوك لم يتغير؛ وطريقة سريعة لإثبات ذلك كتابة اختبار لكل سبب فشل مقابل النسخة القديمة، ثم تشغيلها مقابل الجديدة.

تنتج الحلقات الشكل نفسه. `for` على الطلبات تحتوي `if` للحالة تحتوي `for` على البنود تحتوي `if` للمخزون أربعة مستويات قبل أن يحدث أي عمل. وداخل حلقة، تؤدي `continue` الدور الذي تؤديه `return` في دالة: تخطَّ العناصر غير المؤهلة في أعلى الجسم، فتبقى المعالجة على مستوى واحد. وكثيرًا ما يقول `filter` قبل الحلقة الشيء نفسه بوضوح أكبر.

ملاحظة عن ادعاءات المقروئية: عبارات الحراسة ليست مسألة ذوق فحسب. يعطي التعقيد المعرفي، المقياس المذكور أعلاه، الدالة الأصلية درجة أعلى بكثير من المسطحة، رغم أن لكلتيهما عدد نقاط القرار نفسه وبالتالي التعقيد الدوري نفسه. والتداخل بالضبط ما يصنع الفرق.

حين تطول قائمة الحراسات نفسها، الخطوة التالية فصل التحقق عن الفعل: [استخراج دالة](../استخراج-دالة/) على الحراسات لإنتاج `validateRefund` يعيد أول فشل، تاركًا `refundOrder` بسطرين. وإن بدأت القواعد تتنوع حسب فئة العميل أو المنطقة، فهذه علامة على [التعقيد الشرطي](../التعقيد-الشرطي/) لا التداخل، وتنطبق مجموعة مختلفة من عمليات إعادة الهيكلة.

## عمليات إعادة الهيكلة المفيدة

- [استبدال الشرط المتداخل بعبارات الحراسة](../استبدال-الشرط-المتداخل-بعبارات-الحراسة/): العلاج الأساسي. اقلب كل شرط مسبق وعُد أو ارمِ مبكرًا.
- [تفكيك الشرط](../تفكيك-الشرط/): أعطِ الشروط المركبة اسمًا، مثل `withinRefundWindow`.
- [استخراج دالة](../استخراج-دالة/): انقل جسم حلقة عميقة أو فرع عميق إلى دالته الخاصة، ما يعيد ضبط مستوى التداخل.
- [توحيد التعبير الشرطي](../توحيد-التعبير-الشرطي/): حين تقود عدة فحوص متداخلة إلى النتيجة نفسها، ادمجها في شرط واحد.
- [تقسيم الحلقة](../تقسيم-الحلقة/) و[استبدال الحلقة بخط أنابيب](../استبدال-الحلقة-بخط-أنابيب/): حين يأتي التداخل من حلقات تحتوي مرشحات، يسطّحه `filter` و`map`.
- لأهرامات الاستدعاءات الراجعة، حوّل إلى `async`/`await` أو سلاسل وعود؛ انظر [جحيم الاستدعاءات الراجعة](../جحيم-الاستدعاءات-الراجعة/).

## متى تستخدمه

بعض التداخل صادق ولا بأس به:

- **مستويان أو ثلاثة** حيث كل مستوى جزء حقيقي من الخوارزمية، مثل التكرار على صفوف شبكة وأعمدتها.
- **فروع هرمية حقًا**، حيث لا يكون للقرار الداخلي معنى إلا داخل الخارجي ويؤدي جانبا كل فرع عملًا حقيقيًا. وعبارات الحراسة تلائم الشروط المسبقة، لا الخيارات المتوازنة.
- **نطاقات موارد يجب أن تتداخل**، مثل معاملة داخل قفل، خاصة في لغات بلا `using` أو `try` مع الموارد. وتستطيع تصريحات `using` في TypeScript (المتاحة منذ TypeScript 5.2) تسطيح بعضها.
- **حلقات داخلية حرجة الأداء** حيث يضر استخراج الدوال بشكل مقيس ويقول ذلك محلل الأداء.

## متى لا تستخدمه

سطّح الكود حين:

- يبلغ التداخل أربعة مستويات أو أكثر، أو عتبة `max-depth` في مدققك.
- تكون الشروط المتداخلة شروطًا مسبقة مستقلة، لكلٍّ منها نتيجة فشلها.
- تكون فروع `else` بعيدة عن `if` الخاصة بها، أو تحمل الأقواس الإغلاقية تعليقات.
- أنت على وشك إضافة شرط آخر. سطّح أولًا، ثم أضف الحارس.
- تكون الدالة حساسة أمنيًا، مثل فحوص التفويض، حيث قد تمنح `else` في غير مكانها وصولًا.

## أنماط ذات صلة

- [استبدال الشرط المتداخل بعبارات الحراسة](../استبدال-الشرط-المتداخل-بعبارات-الحراسة/): عملية إعادة الهيكلة التي تعالج هذه الرائحة.
- [التعقيد الشرطي](../التعقيد-الشرطي/): جار قريب. شيفرة السهم تتعلق بالشكل (العمق)؛ والتعقيد الشرطي يتعلق بكمية منطق التفرع وتغيره، الذي قد يكون مسطحًا ويظل صعب المتابعة.
- [الدالة الطويلة](../الدالة-الطويلة/): شيفرة السهم عادةً طويلة أيضًا، واستخراج الدوال يساعد الاثنتين.
- [جحيم الاستدعاءات الراجعة](../جحيم-الاستدعاءات-الراجعة/): النسخة غير المتزامنة من الشكل نفسه، يسببها تداخل الاستمرارات لا تداخل الشروط.
- [شيفرة السباغيتي](../شيفرة-السباغيتي/): تدفق تحكم غير مهيكل عبر برنامج. وشيفرة السهم تدفق تحكم مهيكل بإفراط داخل دالة واحدة.
- [الفشل السريع](../الفشل-السريع/): المبدأ خلف عبارات الحراسة: اكتشف الحالات غير الصالحة مبكرًا وتوقف.

## المراجع وقراءات إضافية

- Jeff Atwood، «Flattening Arrow Code»، Coding Horror، 2006. <https://blog.codinghorror.com/flattening-arrow-code/>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يصف Replace Nested Conditional with Guard Clauses وDecompose Conditional. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، كتالوج عمليات إعادة الهيكلة على الإنترنت. <https://refactoring.com/catalog/>
- Steve McConnell، *Code Complete*، الطبعة الثانية، Microsoft Press، 2004. يناقش كلف التداخل العميق وتقنيات تقليله.
- G. Ann Campbell، «Cognitive Complexity: A new way of measuring understandability»، ورقة بيضاء من SonarSource. <https://www.sonarsource.com/docs/CognitiveComplexity.pdf>
- Kent Beck، *Implementation Patterns*، Addison-Wesley، 2007. يناقش عبارات الحراسة.
- توثيق ESLint، قاعدة «max-depth». <https://eslint.org/docs/latest/rules/max-depth>
- Wikipedia، «Pyramid of doom (programming)». <https://en.wikipedia.org/wiki/Pyramid_of_doom_(programming)>
- Wikipedia، «Guard (computer science)». <https://en.wikipedia.org/wiki/Guard_(computer_science)>
