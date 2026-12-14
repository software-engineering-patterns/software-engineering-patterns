---
title: التعليقات
slug: التعليقات
category: code-smells
kind: code-smell
summary: تعليقات تُستخدم لشرح ما يفعله كود غير واضح، تعمل مزيلَ رائحة فوق كود سيكون أوضح لو أُعيدت هيكلته ليقول الشيء نفسه بنفسه.
aliases:
  - التعليقات
  - تعليقات مزيل الرائحة
  - التعليقات المفرطة
  - Comments
  - Deodorant Comments
  - Excessive Comments
tags:
  - readability
  - naming
  - refactoring
  - code-quality
related:
  - الاسم-الغامض
  - الدالة-الطويلة
  - استخراج-دالة
  - تغيير-تصريح-الدالة
  - إدخال-تأكيد
  - الواجهة-الكاشفة-عن-النية
  - سجل-القرارات-المعمارية
  - الشيفرة-الميتة
---
# التعليقات

## ملخص

التعليقات ليست سيئة. والرائحة استخدام معين لها: [تعليق](https://en.wikipedia.org/wiki/Comment_(computer_programming)) يشرح *ماذا* تفعل كتلة كود، لأن الكود نفسه غير واضح بما يكفي ليقول ذلك. وفي *Refactoring*، يسمي Fowler وBeck التعليقات رائحة حلوة، ويشيران إلى أنها كثيرًا ما تُستخدم مزيلَ رائحة: التعليق الكثيف يعلّم الموضع الذي يحتاج فيه الكود عملًا. ونصيحتهما تجربة إعادة الهيكلة أولًا، حتى يصبح التعليق زائدًا، والاحتفاظ بالتعليقات لما لا يستطيع الكود التعبير عنه: لماذا اتُّخذ خيار، وما أنت غير متأكد منه، وما ينبغي ألا يفعله القارئ.

## الأعراض

- دالة طويلة مقسمة إلى أقسام بالتعليقات (`// validate input`، `// compute discount`، `// save`). وكل تعليق اسم دالة ينتظر الولادة.
- تعليقات تعيد صياغة الكود: `// increment retry count` فوق `retries++`.
- تعليقات تشرح ما يعنيه متغير غامض: `const t = 86400; // seconds in a day`.
- تعليقات تصف افتراضات يعتمد عليها الكود بصمت: `// items must be sorted by date here`.
- تعليقات تناقض الكود، لأن الكود تغير والتعليق لم يتغير.
- كود معلَّق محفوظ «للاحتياط»، كثيرًا بلا شرح للسبب.
- سجلات تغيير، وأسماء مؤلفين، وتواريخ في رأس الملفات، تكرر التحكم في الإصدارات.
- تعليقات توثيق على كل دالة قراءة تافهة (`/** Gets the name. */`)، تولدها العادة أو قاعدة مدقق.

## لماذا يضر

التعليق الذي يشرح ما يفعله الكود نسخة ثانية من المعرفة نفسها، بلغة لا يفحصها المترجم. وحين يتغير الكود، لا شيء يجبر التعليق على التغير. ومع الوقت يتباعد الاثنان، والتعليق القديم أسوأ من لا شيء: يثق به القرّاء، ويخبرهم بشيء خاطئ. وهذه مشكلة التباعد نفسها التي تجعل [الشيفرة المكررة](../الشيفرة-المكررة/) مكلفة.

وتُخفي التعليقات الشارحة أيضًا **تصميمًا مفقودًا**. إن احتجت تعليقًا ليقول «تحسب هذه الكتلة خصم الولاء»، فالكود يخبرك بأن ثمة مفهومًا اسمه خصم الولاء بلا اسم في البرنامج. أعطه اسمًا (دالة، أو متغيرًا، أو نوعًا) فيصبح المفهوم شيئًا تستطيع استدعاءه، واختباره، والبحث عنه، وإعادة استخدامه. والتعليق يعطيه اسمًا فقط للقرّاء البشر في ذلك الموضع الواحد.

وأخيرًا، الضوضاء تكلف انتباهًا. ملف يُروى فيه كل سطر يدرّب القرّاء على تخطي التعليقات، فيُتخطى التعليق الوحيد المهم («لا تُعِد ترتيب هذه الاستدعاءات؛ يتطلب مزوّد الدفع الالتقاط بعد التسوية») مع البقية.

## الأسباب

- **كود كُتب ليعمل أولًا، ثم شُرح بدلًا من تنظيفه.** التعليق أسرع من إعادة الهيكلة، فيُثبَّت الشرح.
- **دوال طويلة وأسماء ضعيفة.** تعوّض التعليقات عن [الدالة الطويلة](../الدالة-الطويلة/) و[الاسم الغامض](../الاسم-الغامض/).
- **قواعد تتطلب التعليقات في كل مكان.** معايير الكود أو المدققات التي تطلب تعليق توثيق على كل عضو تنتج قوالب جاهزة لا تقول شيئًا.
- **عادات التعليم.** تعلّق الدروس التعليمية على كل سطر للمبتدئين، وينتقل ذلك الأسلوب إلى كود الإنتاج.
- **الخوف من الحذف.** يبقى الكود المعلَّق والملاحظات القديمة لأن أحدًا ليس متأكدًا من أن إزالتها آمنة.

## مثال

تقرر خدمة مستودع هل يمكن شحن طلب اليوم. والدالة معلَّق عليها بكثافة، وكل تعليق يؤدي عملًا حقيقيًا، وهذه هي المشكلة.

```typescript
interface OrderLine { sku: string; quantity: number }
interface Order { id: string; lines: OrderLine[]; placedAt: Date; express: boolean; country: string }

export function canShipToday(order: Order, stock: Map<string, number>, now: Date): boolean {
  // check every line is in stock
  for (const l of order.lines) {
    const q = stock.get(l.sku) ?? 0;
    if (q < l.quantity) return false;
  }

  // cutoff is 14:00 local warehouse time (UTC+1), express gets until 16:00
  const h = (now.getUTCHours() + 1) % 24;
  const c = order.express ? 16 : 14;
  if (h >= c) return false;

  // no shipping on weekends (0 = Sunday, 6 = Saturday)
  const d = new Date(now.getTime() + 3_600_000).getUTCDay();
  if (d === 0 || d === 6) return false;

  // international orders need customs paperwork, which takes until the next day
  // if (order.country !== "DE") return order.placedAt < startOfDay(now);
  if (order.country !== "DE") {
    const start = new Date(now);
    start.setUTCHours(0, 0, 0, 0);
    start.setTime(start.getTime() - 3_600_000); // midnight local = 23:00 UTC the day before
    return order.placedAt < start;
  }

  return true;
}
```

كل تعليق لافتة لفكرة غير مسماة: «كل بند متوفر في المخزون»، و«قبل الموعد النهائي»، و«يوم عمل»، و«أوراق الجمارك جاهزة». وثمة سطر معلَّق لا يجرؤ أحد على حذفه، وحساب المنطقة الزمنية مكرر ثلاث مرات بإزاحة ثابتة بساعة واحدة خاطئة نصف السنة، لأن توقيت وسط أوروبا يتحول إلى التوقيت الصيفي. وجعل التعليق عن UTC+1 ذلك الخطأ يبدو مقصودًا.

تحوّل إعادة الهيكلة بـ[استخراج دالة](../استخراج-دالة/) و[استخراج متغير](../استخراج-متغير/) كل تعليق إلى اسم. وتنتقل معالجة المنطقة الزمنية إلى مكان واحد، حيث يمكن تنفيذها بشكل سليم. والتعليق الوحيد الذي يبقى يشرح سببًا تجاريًا لا يستطيعه الكود.

```typescript
interface OrderLine { sku: string; quantity: number }
interface Order { id: string; lines: OrderLine[]; placedAt: Date; express: boolean; country: string }

const WAREHOUSE_TIME_ZONE = "Europe/Berlin";
const WAREHOUSE_COUNTRY = "DE";
const STANDARD_CUTOFF_HOUR = 14;
const EXPRESS_CUTOFF_HOUR = 16;

function warehouseClock(at: Date): { hour: number; weekday: string; date: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: WAREHOUSE_TIME_ZONE, hour: "numeric", hourCycle: "h23", weekday: "short",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(at);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return { hour: Number(get("hour")), weekday: get("weekday"), date: `${get("year")}-${get("month")}-${get("day")}` };
}

function allLinesInStock(order: Order, stock: ReadonlyMap<string, number>): boolean {
  return order.lines.every((line) => (stock.get(line.sku) ?? 0) >= line.quantity);
}

function isBeforeCutoff(order: Order, now: Date): boolean {
  const cutoff = order.express ? EXPRESS_CUTOFF_HOUR : STANDARD_CUTOFF_HOUR;
  return warehouseClock(now).hour < cutoff;
}

function isWarehouseWorkingDay(now: Date): boolean {
  const { weekday } = warehouseClock(now);
  return weekday !== "Sat" && weekday !== "Sun";
}

function customsPaperworkReady(order: Order, now: Date): boolean {
  if (order.country === WAREHOUSE_COUNTRY) return true;
  // The customs broker only processes orders received before the start of the
  // warehouse day, so international orders placed today ship tomorrow.
  return warehouseClock(order.placedAt).date < warehouseClock(now).date;
}

export function canShipToday(order: Order, stock: ReadonlyMap<string, number>, now: Date): boolean {
  return allLinesInStock(order, stock)
    && isWarehouseWorkingDay(now)
    && isBeforeCutoff(order, now)
    && customsPaperworkReady(order, now);
}

// Usage
const stock = new Map([["MUG-BLUE", 40], ["TEA-SENCHA", 3]]);
const order: Order = {
  id: "SO-88213",
  lines: [{ sku: "MUG-BLUE", quantity: 2 }, { sku: "TEA-SENCHA", quantity: 1 }],
  placedAt: new Date("2026-06-09T07:15:00Z"),
  express: false,
  country: "DE",
};
console.log(canShipToday(order, stock, new Date("2026-06-09T10:30:00Z")));
```

تُقرأ الدالة العليا الآن مثل قاعدة العمل، ويمكن اختبار كل قطعة وحدها. واختفى السطر المعلَّق؛ ويتذكره التحكم في الإصدارات إن احتاجه أحد. والتعليق الباقي تعليق *لماذا*: يسجّل قيدًا من خارج الكود (عملية وكيل الجمارك) لا يستطيع أي قدر من إعادة التسمية التعبير عنه. ومقارنة نصوص تواريخ ISO تعمل لأن `YYYY-MM-DD` تُرتَّب معجميًا بترتيب التواريخ، وهذا نوع النقطة الدقيقة التي قد تستحق أيضًا تعليقًا قصيرًا.

وحيث يصرّح تعليق بافتراض («يجب أن تكون البنود مرتبة هنا»)، كثيرًا ما تكون الحركة الأفضل [إدخال تأكيد](../إدخال-تأكيد/)، حتى يُفحص الافتراض بدلًا من مجرد التصريح به.

## عمليات إعادة الهيكلة المفيدة

- [استخراج دالة](../استخراج-دالة/): حوّل كتلة معلَّقًا عليها إلى دالة مسماة باسم التعليق.
- [تغيير تصريح الدالة](../تغيير-تصريح-الدالة/): أعد تسمية دالة يشرح تعليقها ما تفعله حقًا، حتى يقوله الاسم.
- [استخراج متغير](../استخراج-متغير/): استبدل بتعليق يشرح تعبيرًا متغيرًا حسن التسمية.
- [إعادة تسمية المتغير](../إعادة-تسمية-المتغير/): استبدل بـ`t` مع تعليق `secondsPerDay`.
- [إدخال تأكيد](../إدخال-تأكيد/): استبدل بتعليق يصرّح بافتراض كودًا يفحصه.
- [استبدال القيمة الحرفية السحرية](../استبدال-القيمة-الحرفية-السحرية/): استبدل برقم معلَّق عليه ثابتًا مسمى.
- [إزالة الشيفرة الميتة](../إزالة-الشيفرة-الميتة/): احذف الكود المعلَّق؛ فالتحكم في الإصدارات يحفظ التاريخ.

## متى تستخدمه

التعليقات الأداة الصحيحة، وليست رائحة إطلاقًا، حين تقول شيئًا لا يستطيعه الكود:

- لماذا اتُّخذ خيار، خاصة خيار مفاجئ: التفاف حول خطأ في مكتبة (برابط إلى المشكلة)، أو متطلب تنظيمي، أو قياس أداء.
- تحذيرات من العواقب: «تغيير هذا الترتيب يكسر عدم التأثر بالتكرار عند إعادة المحاولة».
- توثيق الواجهة البرمجية العامة (TSDoc، وJSDoc) للمكتبات، يصف العقود، والوحدات، وسلوك الأخطاء لأشخاص لن يقرؤوا المصدر أبدًا.
- ملخص لخوارزمية معقدة حقًا، بمرجع إلى الورقة أو المواصفة التي تنفذها.
- `TODO` أو `FIXME` متتبَّع، أو مؤرخ، أو مرتبط بتذكرة، يعلّم دينًا معروفًا بأمانة.
- إشعارات قانونية مثل ترويسات الترخيص.

## متى لا تستخدمه

أعد الهيكلة بدلًا من التعليق حين:

- يصف التعليق ما تفعله كتلة؛ استخرجها واستخدم التعليق اسمًا.
- يشرح التعليق ما يعنيه متغير أو معامل؛ أعد تسميته.
- يصرّح التعليق بافتراض يستطيع الكود فحصه.
- يروي التعليق كودًا واضحًا سطرًا بسطر.
- يكون التعليق كودًا معلَّقًا، أو سجل تغيير، أو نسبة يسجلها التحكم في الإصدارات أصلًا.
- انجرف التعليق عن الكود؛ أصلحه أو احذفه الآن، لأن التعليق الكاذب يضلل فعليًا.

## أنماط ذات صلة

- [الاسم الغامض](../الاسم-الغامض/): توجد تعليقات شارحة كثيرة فقط لأن اسمًا غير واضح؛ أصلح الاسم فيذهب التعليق.
- [الدالة الطويلة](../الدالة-الطويلة/): تعليقات الأقسام داخل دالة العلامة الكلاسيكية على وجوب تقسيمها.
- [الواجهة الكاشفة عن النية](../الواجهة-الكاشفة-عن-النية/): هدف التصميم لأسماء تقول ما يفعله الكود، حتى لا يحتاج القرّاء قراءة كيف.
- [الشيفرة الميتة](../الشيفرة-الميتة/): الكود المعلَّق شيفرة ميتة مع ضوضاء إضافية.
- [سجل القرارات المعمارية](../سجل-القرارات-المعمارية/): مكان «لماذا» الذي يمتد لأكثر من دالة واحدة، حيث سيضيع تعليق الكود.
- [التوثيق كشيفرة](../التوثيق-كشيفرة/): إبقاء التوثيق النثري في التحكم في الإصدارات بجانب الكود، ومراجعته مثل الكود.
- [التصميم بالعقد](../التصميم-بالعقد/): يحوّل التعليقات عن الشروط المسبقة واللاحقة إلى تأكيدات مفحوصة.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code» (كُتب مع Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «CodeSmell»، martinfowler.com، 2006. <https://martinfowler.com/bliki/CodeSmell.html>
- Robert C. Martin، *Clean Code: A Handbook of Agile Software Craftsmanship*، Prentice Hall، 2008، الفصل 4، «Comments».
- Steve McConnell، *Code Complete*، الطبعة الثانية، Microsoft Press، 2004، الفصل 32، «Self-Documenting Code».
- John Ousterhout، *A Philosophy of Software Design*، Yaknyam Press، 2018. يحتج لتعليقات تصف ما ليس واضحًا من الكود.
- Kent Beck، *Implementation Patterns*، Addison-Wesley، 2007.
- TSDoc، معيار تعليقات التوثيق لـTypeScript. <https://tsdoc.org/>
- Wikipedia، «Comment (computer programming)». <https://en.wikipedia.org/wiki/Comment_(computer_programming)>
- Wikipedia، «Self-documenting code». <https://en.wikipedia.org/wiki/Self-documenting_code>
