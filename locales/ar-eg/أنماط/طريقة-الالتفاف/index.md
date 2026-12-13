---
title: طريقة الالتفاف
slug: طريقة-الالتفاف
category: testing
kind: pattern
summary: أضف سلوكًا يجب أن يعمل قبل دالة قائمة أو بعدها بإعادة تسمية الدالة القديمة وتغليفها في دالة جديدة بالاسم الأصلي.
aliases:
  - طريقة الالتفاف
  - صنف الالتفاف
  - دالة الالتفاف
  - Wrap Method
  - Wrap Class
tags:
  - legacy-code
  - testability
  - refactoring
  - unit-testing
related:
  - طريقة-البرعم
  - نقطة-الفصل
  - المزخرف
  - اختبار-التوصيف
  - الوكيل
  - بديل-الاختبار
  - استخراج-دالة
---
# طريقة الالتفاف

## ملخص

حين يقول متطلب جديد «في كل مرة يحدث فيها X، افعل Y أيضًا»، وX دالة موروثة غير مختبرة، أعد تسمية الدالة القديمة، وأنشئ دالة جديدة بالاسم الأصلي تستدعي القديمة ثم تفعل Y، واختبر Y وحده. يواصل المستدعون استدعاء الاسم نفسه ويحصلون الآن على السلوكين. والنسخة على مستوى الصنف، صنف الالتفاف، تضع السلوك الجديد في كائن مغلِّف، وهذا نمط [المزخرف](../المزخرف/) مطبقًا على الكود الموروث.

## أسماء أخرى

صنف الالتفاف (Wrap Class) هو الفكرة نفسها بكائن بدلًا من دالة. ويأتي الاثنان من كتاب Michael Feathers *Working Effectively with Legacy Code*، في فصل «I Don't Have Much Time and I Have to Change It».

## الغرض

إضافة سلوك يعمل بجانب دالة قائمة دون تحرير متن الدالة، حتى يكون السلوك الجديد منفصلًا، وقابلًا للاختبار، وسهل الإزالة، ويبقى المنطق القديم دون مساس.

## المشكلة

لنظام مستودعك دالة `InventoryService.reserveStock(orderId, lines)`. هي 120 سطرًا من الأقفال، والتخصيص عبر الصناديق، ومعالجة الطلبات المؤجلة، وكتابات قاعدة البيانات. لم يكتب أحد اختبارًا لها، وتُستدعى من صفحة الدفع، ومن لوحة الإدارة، ومن مهمة إعادة تخصيص ليلية.

يتطلب الامتثال الآن سجل تدقيق لكل حجز: من حجز ماذا، ولأي طلب، ومتى، مكتوبًا في سجل التدقيق. التعديل الطبيعي بعثرة بضعة أسطر في `reserveStock`، ربما قرب النهاية حيث تُعرف الكميات المحجوزة. وذلك يضع اهتمامًا مستعرضًا (التدقيق) داخل منطق التخصيص، ويجعل الدالة الطويلة أصلًا أطول، ولا يعطيك طريقة لاختبار صحة قيد التدقيق دون تشغيل التخصيص كاملًا مقابل قاعدة بيانات.

وتستطيع إضافة استدعاء التدقيق عند كل من مواضع الاستدعاء الثلاثة بدلًا من ذلك، لكن حينها سينساه المستدعي الرابع، المكتوب العام المقبل.

## السياق والقوى المؤثرة

- **السلوك الجديد زمني، لا بنيوي.** يحدث قبل العمل القائم أو بعده، لا في منتصفه.
- **يجب أن يحصل عليه كل المستدعين.** يقول المتطلب «كل حجز»، فينتمي التغيير إلى الدالة، لا إلى مستدعيها.
- **تحرير الدالة القديمة محفوف بالمخاطر.** متنها غير مختبر؛ وكل سطر تغيره هناك سطر لا تستطيع التحقق منه.
- **يستحق السلوك الجديد اختباراته الخاصة.** سجلات التدقيق متطلب امتثال؛ وتريد دليلًا على صحتها.
- **تحمل الأسماء معنى.** إعادة تسمية دالة تلمس النموذج الذهني لكل قارئ، فالأسماء التي تختارها للدالتين القديمة والجديدة مهمة.

## الحل

لطريقة الالتفاف صيغتان.

**الصيغة الأولى (احتفظ بالاسم).**

1. أعد تسمية تصريح الدالة القائمة، مثلًا `reserveStock` إلى `allocateStock`، واجعلها خاصة. ولا تعد تسمية مواضع الاستدعاء: يواصل المستدعون استخدام الاسم الأصلي، الذي يوشك المغلِّف على تولّيه.
2. أنشئ دالة جديدة بالاسم والتوقيع الأصليين.
3. في الدالة الجديدة، استدعِ الدالة المعاد تسميتها، ثم (أو قبلها) استدعِ دالة جديدة تحتوي السلوك المضاف.
4. طوّر السلوك المضاف بالاختبارات، كما تفعل مع [طريقة البرعم](../طريقة-البرعم/).

**الصيغة الثانية (اسم جديد).** اترك الدالة القديمة كما هي وأضف دالة عامة جديدة، مثل `reserveStockAndAudit`، تستدعي القديمة والسلوك الجديد. ويختار المستدعون الانضمام بتبديل الأسماء. استخدم هذا حين ينبغي أن يحصل بعض المستدعين فقط على السلوك الجديد، أو حين تريد انتقالًا صريحًا تدريجيًا.

المشاركون:

- **السلوك الأصلي**: متن الدالة القديمة، معاد التسمية لكن دون تغيير آخر.
- **المغلِّف**: الدالة التي يستخدمها المستدعون، التي تنسق السلوكين القديم والجديد.
- **السلوك المضاف**: دالة أو متعاون جديد، مختبر منفصلًا.

يطبق **صنف الالتفاف** الفكرة نفسها على مستوى الكائن: اكتب صنفًا جديدًا ينفذ الواجهة نفسها، ويحمل نسخة من الصنف القديم، ويضيف سلوكًا حول كل استدعاء. وذلك نمط [المزخرف](../المزخرف/). اختره حين يكون الصنف المضيف أصعب من أن يُبنى في اختبار، أو حين يكون السلوك المضاف سياسة (تدقيق، أو تخزين مؤقت، أو مقاييس) قد تريد تطبيقها على تنفيذات أخرى أيضًا.

## البنية

```mermaid
sequenceDiagram
    participant Caller
    participant Wrapper as reserveStock() (wrapper)
    participant Old as allocateStock() (old body)
    participant Audit as recordReservation() (new, tested)
    Caller->>Wrapper: reserveStock(orderId, lines, actor)
    Wrapper->>Old: allocateStock(orderId, lines)
    Old-->>Wrapper: Reservation
    Wrapper->>Audit: recordReservation(reservation, actor)
    Wrapper-->>Caller: Reservation
```

لا يعرف المستدعي أن شيئًا تغيّر. ويستدعي المغلِّف المتن القديم أولًا لأن سجل التدقيق يحتاج نتيجة الحجز، ثم يستدعي السلوك الجديد. ولو كان يجب أن يحدث السلوك الجديد أولًا (فحص صلاحية مثلًا)، لانعكس الترتيب.

## مثال

الصنف قبل التغيير، مختصرًا.

```typescript
// inventory-service.ts (before)
export class InventoryService {
  constructor(private readonly db: WarehouseDb) {}

  async reserveStock(orderId: string, lines: readonly OrderLine[]): Promise<Reservation> {
    // ...120 lines: lock rows, choose bins, split backorders, write allocations...
  }
}
```

سلوك التدقيق جديد، فاكتبه أولًا وحدةً صغيرة قابلة للاختبار خاصة به. يعتمد على واجهة `AuditLog`، لا على مسجّل ملموس.

```typescript
// reservation-audit.ts
export interface OrderLine { sku: string; quantity: number }
export interface Reservation {
  orderId: string;
  allocated: ReadonlyArray<{ sku: string; quantity: number; bin: string }>;
  backordered: ReadonlyArray<{ sku: string; quantity: number }>;
}
export interface AuditEntry {
  type: "stock.reserved";
  actor: string;
  orderId: string;
  at: string;
  details: { allocatedUnits: number; backorderedUnits: number; skus: string[] };
}
export interface AuditLog { append(entry: AuditEntry): Promise<void> }

export function buildReservationAudit(reservation: Reservation, actor: string, at: Date): AuditEntry {
  const sum = (rows: ReadonlyArray<{ quantity: number }>) => rows.reduce((n, row) => n + row.quantity, 0);
  const skus = [...new Set([...reservation.allocated, ...reservation.backordered].map((row) => row.sku))].sort();
  return {
    type: "stock.reserved",
    actor,
    orderId: reservation.orderId,
    at: at.toISOString(),
    details: { allocatedUnits: sum(reservation.allocated), backorderedUnits: sum(reservation.backordered), skus },
  };
}
```

الآن الالتفاف. ينتقل المتن القديم، دون مساس، إلى دالة خاصة. ويصبح الاسم العام منسقًا قصيرًا.

```typescript
// inventory-service.ts (after)
import { buildReservationAudit, type AuditLog, type OrderLine, type Reservation } from "./reservation-audit.js";

export class InventoryService {
  constructor(
    private readonly db: WarehouseDb,
    private readonly audit: AuditLog,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async reserveStock(orderId: string, lines: readonly OrderLine[], actor: string): Promise<Reservation> {
    const reservation = await this.allocateStock(orderId, lines);
    await this.audit.append(buildReservationAudit(reservation, actor, this.now()));
    return reservation;
  }

  private async allocateStock(orderId: string, lines: readonly OrderLine[]): Promise<Reservation> {
    // ...the same 120 lines as before, not edited...
  }
}
```

تغير شيئان للمستدعين: يحتاج المُنشئ `AuditLog`، وتأخذ `reserveStock` معامل `actor`. وسيشير مترجم TypeScript إلى كل موضع استدعاء يحتاج تحديثًا، وهذه بالضبط المساعدة التي تريدها مع دالة غير مختبرة. وإن كان تغيير التوقيع مربكًا جدًا، فاستخدم الصيغة الثانية بدلًا من ذلك: احتفظ بـ`reserveStock` كما كانت وأضف `reserveStockAndAudit`، ثم انقل المستدعين واحدًا واحدًا.

تغطي الاختبارات السلوك الجديد دون لمس قاعدة بيانات المستودع.

```typescript
// reservation-audit.test.ts
import { describe, it, expect } from "vitest";
import { buildReservationAudit, type Reservation } from "./reservation-audit.js";

describe("buildReservationAudit", () => {
  const reservation: Reservation = {
    orderId: "ord_1042",
    allocated: [
      { sku: "MUG-RED", quantity: 2, bin: "A-03" },
      { sku: "MUG-RED", quantity: 1, bin: "B-11" },
    ],
    backordered: [{ sku: "TEAPOT", quantity: 1 }],
  };

  it("summarizes allocated and backordered units", () => {
    const entry = buildReservationAudit(reservation, "user:maria", new Date("2026-05-04T09:30:00Z"));
    expect(entry).toEqual({
      type: "stock.reserved",
      actor: "user:maria",
      orderId: "ord_1042",
      at: "2026-05-04T09:30:00.000Z",
      details: { allocatedUnits: 3, backorderedUnits: 1, skus: ["MUG-RED", "TEAPOT"] },
    });
  });
});
```

إن أردت أيضًا اختبارًا يثبت أن `reserveStock` تستدعي سجل التدقيق فعلًا، فتحتاج بناء `InventoryService` بـ`WarehouseDb` مزيف، وهنا يأتي دور [نقطة الفصل](../نقطة-الفصل/). وحين يكون ذلك صعبًا جدًا، فصنف الالتفاف هو البديل: `AuditedInventory` ينفذ الواجهة نفسها ويحمل الخدمة الحقيقية، قابل للاختبار بـ[بديل الاختبار](../بديل-الاختبار/) للخدمة الداخلية.

## متى تستخدمه

- يجب أن يحدث السلوك الجديد في كل مرة تعمل فيها دالة قائمة، قبل عملها الرئيسي أو بعده.
- السلوك المضاف مستقل عن دواخل الدالة: التدقيق، والتسجيل، والمقاييس، والإشعارات، وإبطال الذاكرة المؤقتة، وفحوص الصلاحيات.
- الدالة القائمة طويلة وغير مختبرة، وتريد تجنب تحرير متنها.
- تريد أن يكون السلوك الجديد سهل الإيجاد، والاختبار، والإزالة لاحقًا.
- ينبغي أن يحصل بعض المستدعين فقط على السلوك الجديد (استخدم الصيغة الثانية، باسم جديد).

## متى لا تستخدمه

- يجب أن يحدث السلوك الجديد في منتصف الدالة، باستخدام قيم وسيطة. استخدم [طريقة البرعم](../طريقة-البرعم/) عند تلك النقطة بدلًا من ذلك.
- يحتاج السلوك المضاف تغيير ما تفعله الدالة القديمة، لا مجرد الإضافة إليه. لا يستطيع الالتفاف تعديل الداخل؛ تحتاج تغطية [اختبار التوصيف](../اختبار-التوصيف/) وإعادة هيكلة حقيقية.
- ينطبق الاهتمام المستعرض على عشرات الدوال. يصبح تغليف كلٍّ منها يدويًا ضجيجًا؛ فكّر في [المزخرف](../المزخرف/) فوق الواجهة كاملة، أو برمجيات وسيطة، أو مرافق [البرمجة جانبية التوجه](https://en.wikipedia.org/wiki/Aspect-oriented_programming) التي توفرها منصتك.
- ستربك إعادة التسمية القراء لأن الاسم القديم وصف السلوك القديم بالضبط. اختر الصيغة الثانية أو زوج أسماء أفضل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يُحرر متن الدالة القديمة إطلاقًا | يحصل السلوك القديم على اسم جديد، قد يكون محرجًا أو غير واضح |
| السلوك الجديد معزول وقابل للاختبار بالكامل | كثيرًا ما يكون المغلِّف نفسه (التنسيق) غير مختبر |
| يحصل كل المستدعين على السلوك الجديد تلقائيًا (الصيغة الأولى) | يتموج تغيير التوقيع، كما في المثال، إلى كل مستدعٍ |
| سهل الإزالة: احذف استدعاء المغلِّف | قد تحجب طبقات المغلِّفات مع الوقت ما تفعله الدالة فعلًا |
| يعيد صنف الالتفاف استخدام تصميم معروف (المزخرف) | يحتاج صنف الالتفاف واجهة لينفذها، وكثيرًا ما تفتقر إليها الأصناف الموروثة |

التوتر المحوري بين تجنب تحرير الكود الخطر وإضافة المراوغة. طريقة الالتفاف أكثر الطرق أمانًا لإرفاق سلوك بدالة لا تثق بها، لأن متن الدالة لا يتغير إطلاقًا. والثمن بنية أكثر قليلًا: دالة معاد تسميتها، ومنسق، وأحيانًا صنف جديد. وذلك الثمن يستحق الدفع عادةً مرة واحدة. وإن وجدت نفسك تغلّف المغلِّف، فقد حان وقت وضع الأصل تحت الاختبار وإعادة هيكلته.

## ملاحظات التنفيذ

- **أعد تسمية التصريح، لا المراجع.** ستعيد إعادة الهيكلة بالتسمية في المحرر أيضًا كتابة كل مستدعٍ إلى المتن القديم، وهذا عكس ما تريد. أعد تسمية التصريح يدويًا، وأضف المغلِّف بالاسم الأصلي، ودع المترجم يؤكد أن كل شيء لا يزال يُحل.
- **سمِّ الدالة القديمة بما تفعله.** تصف `allocateStock` المتن القديم أفضل من `reserveStockOld` أو `reserveStockInner`.
- **قرر دلالات الفشل.** إن فشلت كتابة التدقيق، هل ينبغي التراجع عن الحجز؟ يجعل الالتفاف هذا السؤال مرئيًا؛ أجب عنه عمدًا، واختبر ذلك المسار أيضًا.
- **أبقِ المغلِّف مملًا.** ينبغي أن يُقرأ قائمة قصيرة من الاستدعاءات. وأي منطق فيه منطق غير مختبر.
- **فضّل صنف الالتفاف حين تتكرر السياسة.** إن كان التدقيق سينطبق على المخزون، والمدفوعات، والاستردادات، فمزخرف قابل لإعادة الاستخدام يتفوق على ثلاثة مغلِّفات مكتوبة يدويًا.
- **تتشابه طريقة الالتفاف و[الوكيل](../الوكيل/).** يتحكم الوكيل في الوصول إلى كائن (التحميل الكسول، والوصول البعيد، والصلاحيات) وعادةً له واجهة الموضوع نفسها؛ وطريقة الالتفاف تقنية للكود الموروث لإضافة سلوك بأمان. تتداخل الأشكال، وتختلف الأسباب.

## استخدامات معروفة

- يقدم Feathers طريقة الالتفاف وصنف الالتفاف بجانب طريقة البرعم وصنف البرعم تقنياتٍ أساسية لتغيير الكود غير المختبر تحت ضغط الوقت.
- تطبق سلاسل البرمجيات الوسيطة في أطر الويب مثل Express وKoa فكرة الالتفاف بشكل منهجي، مضيفة سلوكًا قبل المعالجات وبعدها دون تحريرها.

## أنماط ذات صلة

- [طريقة البرعم](../طريقة-البرعم/): التقنية المرافقة لإضافة سلوك جديد في منتصف دالة قائمة.
- [المزخرف](../المزخرف/): صنف الالتفاف مزخرف يُقدَّم لجعل الكود الموروث قابلًا للاختبار.
- [الوكيل](../الوكيل/): البنية نفسها، والغرض مختلف (التحكم في الوصول بدلًا من إضافة سلوك).
- [نقطة الفصل](../نقطة-الفصل/): مطلوب حين تريد اختبار تنسيق المغلِّف، لا السلوك الجديد فقط.
- [اختبار التوصيف](../اختبار-التوصيف/): يثبّت سلوك الدالة الملفوفة قبل أن تعيد هيكلتها لاحقًا.
- [بديل الاختبار](../بديل-الاختبار/): يحل محل الخدمة الداخلية عند اختبار صنف الالتفاف.
- [استخراج دالة](../استخراج-دالة/): إعادة الهيكلة التي ستطبقها في النهاية داخل المتن القديم حين تصبح له اختبارات.

## المراجع وقراءات إضافية

- Michael C. Feathers، *Working Effectively with Legacy Code*، Prentice Hall، 2004. الفصل 6، «I Don't Have Much Time and I Have to Change It». <https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. نمط Decorator.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. <https://martinfowler.com/books/refactoring.html>
- Nicolas Carlo، «The key points of Working Effectively with Legacy Code»، Understand Legacy Code. <https://understandlegacycode.com/blog/key-points-of-working-effectively-with-legacy-code/>
- ويكيبيديا، «Decorator pattern». <https://en.wikipedia.org/wiki/Decorator_pattern>
- ويكيبيديا، «Legacy code». <https://en.wikipedia.org/wiki/Legacy_code>
