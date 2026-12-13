---
title: العرض على مرحلتين
slug: العرض-على-مرحلتين
category: enterprise-application
kind: pattern
summary: صيّر الصفحة على مرحلتين، أولًا بتحويل بيانات النطاق إلى شاشة منطقية محايدة العرض ثم بتحويل تلك الشاشة المنطقية إلى المخرجات المنسّقة النهائية.
aliases:
  - العرض على مرحلتين
  - التصيير على مرحلتين
  - Two Step View
  - Two-Stage Rendering
tags:
  - web
  - presentation
  - rendering
  - theming
  - poeaa
related:
  - عرض-القالب
  - عرض-التحويل
  - المتحكم-الأمامي
  - النموذج-والعرض-والمتحكم
  - العرض-من-جانب-الخادم
  - لا-تكرر-نفسك
  - الجسر
---
# العرض على مرحلتين

## ملخص

يقسم العرض على مرحلتين التصيير إلى مرحلتين. تأخذ المرحلة الأولى بيانات النطاق لصفحة واحدة وتنتج شاشة منطقية: بنية تقول «هنا عنوان، وقائمة حقول، وجدول، وإجراءان» دون أي ترميز. وتأخذ المرحلة الثانية أي شاشة منطقية وتحوّلها إلى HTML (أو صيغة أخرى) مع تطبيق مظهر الموقع. ولأن المرحلة الثانية مشتركة، يحدث تغيير مظهر الموقع في مكان واحد، وتستطيع استبدالها كليًا بعلامة تجارية أو جهاز مختلف.

## أسماء أخرى

التصيير على مرحلتين. وتظهر نسخة أخف، حيث لا يُشارك إلا هيكل الصفحة، في أطر العمل باسم التخطيطات أو الصفحات الرئيسية.

## الغرض

فصل قرار ما يُعرض في كل صفحة عن قرار كيف تبدو كل صفحة، حتى يتغير المظهر العام، أو يتنوع بالعلامة التجارية أو الجهاز، دون تعديل كل صفحة.

## المشكلة

تبيع شركة برمجيات بوابة طلبات بعلامة بيضاء لسلاسل المطاعم. تحصل كل سلسلة على علامتها التجارية: تريد واحدة بطاقات مستديرة وسمة داكنة، وتريد أخرى جداول كثيفة وطباعة شركتها، وتريد ثالثة نسخة مُيسَّرة بخط كبير. وللبوابة نحو أربعين شاشة: القوائم، وتاريخ الطلبات، وتفاصيل الطلب، والفواتير، وإعدادات الحساب، وهكذا.

استخدمت النسخة الأولى [عرض القالب](../عرض-القالب/) واحدًا لكل شاشة، مع أصناف CSS تُبدَّل لكل مستأجر. وصمد ذلك ما دامت العلامات التجارية تختلف في الألوان فقط. ثم طلبت سلسلة تفاصيل الطلب بتخطيط بطاقات من عمودين بدلًا من جدول، وطلبت أخرى أن يأتي كل زر «خطر» بخطوة تأكيد وصياغة مختلفة. فبدأ المطورون يضيفون `if tenant === ...` إلى القوالب. وسرعان ما صار هناك أربعون قالبًا، لكلٍّ ثلاثة فروع، وتغيير واحد في كيفية تصيير تسمية حقل (لإصلاح خطأ إتاحة، مثلًا) عنى تعديل أكثر من مئة مكان.

التكرار بنيوي. يخلط كل قالب شيئين: أي معلومات تنتمي إلى شاشة تفاصيل الطلب، وكيف يقدّم هذا المستأجر حقلًا، أو جدولًا، أو زرًا. وتلك الشواغل تتغير لأسباب مختلفة وبمعدلات مختلفة.

## السياق والقوى المؤثرة

- **يتغير المظهر والإحساس العام كثيرًا.** تؤثر إعادات التصميم، وتغييرات العلامة التجارية، وإصلاحات الإتاحة، والمستأجرون الجدد كلها في كل صفحة.
- **يتغير محتوى الصفحة لكل ميزة.** تقرر فرق المنتج حقول الشاشة وإجراءاتها، باستقلال عن التنسيق.
- **مظاهر متعددة.** تحتاج العلامات التجارية، أو الأجهزة، أو صيغ المخرجات تصييرات مختلفة للشاشة المنطقية نفسها.
- **الاتساق مطلب.** ينبغي أن يبدو كل جدول، ونموذج، وزر ويتصرف بالطريقة نفسها عبر الموقع.
- **التجريد يحد التعبيرية.** لا تستطيع مفردات الشاشة المنطقية التعبير إلا عما تضعه فيها؛ وتضغط الصفحات غير المعتادة عليها.
- **[لا تكرر نفسك](../لا-تكرر-نفسك/).** نسخ قرارات العرض في كل صفحة يضمن الانحراف.

## الحل

صيّر في مرورين بتمثيل وسيط بينهما.

1. **المرحلة الأولى (لكل شاشة)**: خذ بيانات النطاق لهذه الصفحة وابنِ شاشة منطقية مكوّنة من عناصر موجهة بالعرض لكن خالية من الصيغة: عنوان الصفحة، والأقسام، وقوائم الحقول، والجداول، والأزرار، والإشعارات. وهناك تحويل مرحلة أولى واحد لكل شاشة.
2. **المرحلة الثانية (مشتركة)**: خذ أي شاشة منطقية وصيّرها إلى الصيغة النهائية. وهناك مصيِّر مرحلة ثانية واحد لكل مظهر (لكل علامة تجارية، أو جهاز، أو صيغة)، تتشاركه كل الشاشات.

المشاركون:

- **نموذج النطاق أو بيانات العرض**: ما حمّله المتحكم.
- **عرض المرحلة الأولى**: شيفرة أو قالب خاص بالصفحة ينتج الشاشة المنطقية.
- **الشاشة المنطقية**: النموذج الوسيط. ومفرداتها قرار التصميم الحاسم.
- **مصيِّر المرحلة الثانية**: يحوّل العناصر المنطقية إلى مخرجات. واستبداله يغيّر مظهر الموقع كله.

يمكن بناء أي من المرحلتين [عرض القالب](../عرض-القالب/) أو [عرض التحويل](../عرض-التحويل/). وتستخدم أمثلة فاولر الأصلية XSLT للمرحلتين، وتعرض أيضًا نسخة بقوالب للمرحلة الأولى. والسمة المميِّزة الشاشة المنطقية الوسيطة، لا التقنية.

قارن هذا بميزة التخطيط المألوفة في أطر عمل مثل Rails، وRazor، وJinja. يغلّف التخطيط كل صفحة في هيكل مشترك (الترويسة، والتنقل، والتذييل)، ما يزيل تكرار الإطار لكنه يترك الترميز الداخلي لكل صفحة في قالبها. ويذهب العرض على مرحلتين أبعد: داخل كل صفحة أيضًا معبَّر عنه بمصطلحات منطقية ومنسّق بالمرحلة المشتركة.

## البنية

```mermaid
flowchart LR
    D1[Order data] --> S1a[Order detail screen]
    D2[Invoice data] --> S1b[Invoice screen]
    S1a --> L[(Logical screen)]
    S1b --> L
    L --> S2a[Default renderer]
    L --> S2b[Compact brand renderer]
    L --> S2c[Large-print renderer]
    S2a --> H[HTML]
    S2b --> H
    S2c --> H
```

يعرف كل عرض مرحلة أولى محتوى شاشة واحدة ولا شيء عن الترميز. ويعرف كل مصيِّر مرحلة ثانية كيف يرسم كل نوع من العناصر المنطقية ولا شيء عن الطلبات أو الفواتير. وعدد الأشياء المراد كتابتها الشاشات زائد المصيِّرات، بدلًا من الشاشات مضروبة في المظاهر.

## مثال

مفردات الشاشة المنطقية اتحاد مميَّز صغير. تبنيها المرحلة الأولى لصفحة تفاصيل الطلب من بيانات النطاق؛ وتصيّر المرحلة الثانية أي شاشة.

```typescript
// The logical screen: what to show, never how.
type Element =
  | { kind: "section"; heading: string; children: Element[] }
  | { kind: "fields"; items: { label: string; value: string; emphasis?: boolean }[] }
  | { kind: "table"; columns: { header: string; numeric?: boolean }[]; rows: string[][] }
  | { kind: "notice"; tone: "info" | "warning"; text: string }
  | { kind: "actions"; items: { label: string; href: string; style: "primary" | "secondary" | "danger" }[] };

interface LogicalScreen {
  title: string;
  breadcrumbs: { label: string; href: string }[];
  body: Element[];
}

// Domain data for this page.
interface Order {
  id: string;
  placedAt: Date;
  status: "placed" | "preparing" | "ready" | "delivered" | "canceled";
  location: string;
  lines: { name: string; quantity: number; priceCents: number }[];
  totalCents: number;
  canCancel: boolean;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => usd.format(cents / 100);

// First stage: one function per screen, domain data in, logical screen out.
export function orderDetailScreen(order: Order): LogicalScreen {
  const body: Element[] = [];
  if (order.status === "canceled") {
    body.push({ kind: "notice", tone: "warning", text: "This order was canceled and will not be charged." });
  }
  body.push(
    {
      kind: "section",
      heading: "Summary",
      children: [{
        kind: "fields",
        items: [
          { label: "Order", value: order.id },
          { label: "Placed", value: order.placedAt.toLocaleString("en-US") },
          { label: "Location", value: order.location },
          { label: "Status", value: order.status, emphasis: true },
        ],
      }],
    },
    {
      kind: "section",
      heading: "Items",
      children: [{
        kind: "table",
        columns: [{ header: "Item" }, { header: "Qty", numeric: true }, { header: "Price", numeric: true }],
        rows: [
          ...order.lines.map((l) => [l.name, String(l.quantity), money(l.quantity * l.priceCents)]),
          ["Total", "", money(order.totalCents)],
        ],
      }],
    },
    {
      kind: "actions",
      items: [
        { label: "Reorder", href: `/orders/${order.id}/reorder`, style: "primary" },
        ...(order.canCancel
          ? [{ label: "Cancel order", href: `/orders/${order.id}/cancel`, style: "danger" as const }]
          : []),
      ],
    },
  );
  return {
    title: `Order ${order.id}`,
    breadcrumbs: [{ label: "Orders", href: "/orders" }],
    body,
  };
}
```

المرحلة الثانية واجهة بطريقة واحدة لكل نوع عنصر. ويعالج مصيِّر أساسي الإطار والتوزيع؛ ولا تتجاوز العلامات التجارية إلا العناصر التي تصيّرها بشكل مختلف.

```typescript
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

interface Brand { name: string; stylesheet: string; logoUrl: string }

class DefaultRenderer {
  constructor(protected readonly brand: Brand) {}

  render(screen: LogicalScreen): string {
    const crumbs = screen.breadcrumbs.map((b) => `<a href="${esc(b.href)}">${esc(b.label)}</a>`).join(" / ");
    return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>${esc(screen.title)} | ${esc(this.brand.name)}</title>
<link rel="stylesheet" href="${esc(this.brand.stylesheet)}"></head>
<body>
<header><img src="${esc(this.brand.logoUrl)}" alt="${esc(this.brand.name)}"><nav>${crumbs}</nav></header>
<main><h1>${esc(screen.title)}</h1>${this.all(screen.body)}</main>
</body>
</html>`;
  }

  protected all(elements: Element[]): string {
    return elements.map((e) => this.element(e)).join("\n");
  }

  protected element(e: Element): string {
    switch (e.kind) {
      case "section": return this.section(e);
      case "fields": return this.fields(e);
      case "table": return this.table(e);
      case "notice": return this.notice(e);
      case "actions": return this.actions(e);
    }
  }

  protected section(e: Extract<Element, { kind: "section" }>): string {
    return `<section><h2>${esc(e.heading)}</h2>${this.all(e.children)}</section>`;
  }

  protected fields(e: Extract<Element, { kind: "fields" }>): string {
    const rows = e.items.map((f) =>
      `<dt>${esc(f.label)}</dt><dd>${f.emphasis ? `<strong>${esc(f.value)}</strong>` : esc(f.value)}</dd>`);
    return `<dl class="fields">${rows.join("")}</dl>`;
  }

  protected table(e: Extract<Element, { kind: "table" }>): string {
    const head = e.columns.map((c) => `<th scope="col"${c.numeric ? ' class="num"' : ""}>${esc(c.header)}</th>`).join("");
    const body = e.rows
      .map((r) => `<tr>${r.map((cell, i) => `<td${e.columns[i]?.numeric ? ' class="num"' : ""}>${esc(cell)}</td>`).join("")}</tr>`)
      .join("");
    return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }

  protected notice(e: Extract<Element, { kind: "notice" }>): string {
    return `<p class="notice notice-${e.tone}" role="${e.tone === "warning" ? "alert" : "status"}">${esc(e.text)}</p>`;
  }

  protected actions(e: Extract<Element, { kind: "actions" }>): string {
    return `<div class="actions">${e.items
      .map((a) => `<a class="button button-${a.style}" href="${esc(a.href)}">${esc(a.label)}</a>`)
      .join("")}</div>`;
  }
}

// A brand that wants tables as stacked cards and a confirmation step on dangerous actions.
class CardBrandRenderer extends DefaultRenderer {
  protected override table(e: Extract<Element, { kind: "table" }>): string {
    const cards = e.rows.map((r) =>
      `<div class="card">${r.map((cell, i) => `<p><span>${esc(e.columns[i]?.header ?? "")}</span> ${esc(cell)}</p>`).join("")}</div>`);
    return `<div class="cards">${cards.join("")}</div>`;
  }

  protected override actions(e: Extract<Element, { kind: "actions" }>): string {
    return super.actions({
      ...e,
      items: e.items.map((a) => (a.style === "danger" ? { ...a, href: `${a.href}?confirm=1` } : a)),
    });
  }
}
```

يختار المتحكم المصيِّر بالمستأجر ويشغّل المرحلتين.

```typescript
declare function loadOrder(id: string): Promise<Order>;
declare function brandFor(tenantId: string): { brand: Brand; layout: "default" | "cards" };

export async function showOrder(tenantId: string, orderId: string): Promise<string> {
  const { brand, layout } = brandFor(tenantId);
  const renderer = layout === "cards" ? new CardBrandRenderer(brand) : new DefaultRenderer(brand);
  const screen = orderDetailScreen(await loadOrder(orderId));
  return renderer.render(screen);
}
```

إصلاح خطأ إتاحة في كيفية ترميز قوائم الحقول أصبح الآن تغييرًا واحدًا في `fields`، وتلتقطه كل شاشة لكل مستأجر. والمستأجر الجديد صنف مصيِّر فرعي جديد، يتجاوز عادةً طريقتين أو ثلاثًا. ودالة المرحلة الأولى دالة خالصة في الطلب ويمكن اختبارها بالتحقق من بيانات عادية، دون تحليل HTML.

## متى تستخدمه

- حين يخدم تطبيق واحد عدة علامات تجارية، أو مستأجرين، أو أجهزة، أو صيغ مخرجات يجب أن تتشارك المحتوى لكن تختلف في العرض.
- حين تتوقع إعادات تصميم على مستوى الموقع أو إصلاحات إتاحة شاملة وتريدها تغييرًا واحدًا، لا أربعين.
- حين تُبنى الشاشات من مفردات عناصر معروفة (النماذج، وقوائم الحقول، والجداول، والإشعارات، والإجراءات)، كما في أدوات المكتب الخلفي والبوابات.
- حين تريد اتساقًا بصريًا قويًا مفروضًا بالبناء لا بالمراجعة.
- حين ينبغي ألا تحتاج الفرق التي تبني الشاشات معرفة تفاصيل الترميز أو التنسيق.

## متى لا تستخدمه

- لموقع بعلامة تجارية واحدة لا تتشارك صفحاته إلا ترويسة وتذييلًا. فتخطيط إطار العمل (شكل جزئي من هذا النمط) يعطيك أغلب الفائدة بلا كلفة.
- للصفحات التسويقية أو التحريرية حيث تُصمم كل صفحة على حدة؛ فستحارب المفردات المنطقية الثابتة المصممين.
- للتطبيقات التفاعلية الغنية المبنية مسبقًا من مكونات واجهة قابلة لإعادة الاستخدام. فمكتبة المكونات تؤدي دور المرحلة الثانية، وإضافة نموذج وسيط آخر تكرّرها.
- حين لا تستطيع الاتفاق على مفردات منطقية. فإن احتاجت كل شاشة جديدة نوع عنصر جديدًا، فالتجريد لا يدفع ثمن نفسه.
- لتصيير أشجار محتوى اعتباطية تحدد البيانات شكلها. فتلك أرض [عرض التحويل](../عرض-التحويل/)، وإن كان يستطيع أن يكون أيًّا من المرحلتين.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يتغير المظهر العام في مكان واحد | نموذج وسيط إضافي للتصميم، والتعلم، والصيانة |
| تكلّف المظاهر المتعددة الشاشات زائد المصيِّرات، لا الشاشات مضروبة في المظاهر | تحد المفردات المنطقية ما تستطيع الصفحات التعبير عنه |
| اتساق بصري قوي وتلقائي | تتطلب الصفحات التي تحتاج تصميمًا لمرة واحدة فتحات هروب |
| عروض المرحلة الأولى بيانات خالصة وسهلة الاختبار | يكلّف المروران بعض الأداء والذاكرة |
| لا يحتاج بناة الشاشات معرفة الترميز | يمتد التصحيح عبر مرحلتين؛ وHTML النهائي غير مرئي في أيٍّ منهما |

التوتر المحوري بين الاتساق والتعبيرية. الشاشة المنطقية عقد: ما دامت الصفحات تتلاءم داخلها، تحصل على الاتساق وتغيير العلامة التجارية الرخيص مجانًا. وكل صفحة لا تتلاءم تفرض الاختيار بين تنمية المفردات (ما يجعل كل مصيِّر أكبر) وإضافة فتحة هروب (ما يعيد الترميز لكل صفحة). صمّم المفردات من الصفحات التي لديك فعلًا، وأبقها صغيرة، واقبل بضع فتحات هروب بدلًا من نوع عنصر واحد لكل شاشة.

## ملاحظات التنفيذ

- **صمّم المفردات من شاشات حقيقية.** اسرد العناصر التي تستخدمها صفحاتك الحالية؛ ستجد عادةً من عشرة إلى عشرين.
- **أبقِ الشاشة المنطقية دلالية.** «إجراء خطر» جيد؛ و«زر أحمر» تسرّب للمرحلة الثانية إلى الأولى.
- **استخدم عبارات switch شاملة.** يجعل اتحاد مميَّز مع `switch` على `kind` المترجم يجد كل مصيِّر يفوته عنصر جديد.
- **وفّر فتحة هروب خام باقتصاد.** يتيح عنصر يحمل HTML مصيَّرًا مسبقًا وموثوقًا وجود الصفحات غير المعتادة، لكن ينبغي مراجعة كل استخدام.
- **اهرب في المرحلة الثانية فقط.** تحمل الشاشة المنطقية سلاسل عادية؛ ويهرب منها المصيِّر مرة واحدة لصيغة مخرجاته.
- **فكّر في المكونات مرحلةً ثانية.** في التصيير على الخادم القائم على المكونات، تستطيع مكتبة من مكونات التخطيط أداء دور المرحلة الثانية، بينما تعيد دوال المرحلة الأولى خصائص المكونات.

## استخدامات معروفة

- تطبّق أمثلة فاولر في PoEAA المرحلتين بـXSLT وأيضًا بقوالب JSP، مصيّرة «شاشة» XML منطقية إلى HTML.
- بنى Apache Cocoon، إطار نشر XML، الصفحات خطوطَ XML تنتهي بمسلسِلات خاصة بالصيغة، كثيرًا مع ورقة أنماط عرض منفصلة تُطبق على المحتوى المنطقي.
- تطبّق ميزات التخطيط في أطر العمل، مثل تخطيطات Rails، وتخطيطات Razor، ووراثة القوالب في Jinja، نصف الإطار المشترك من النمط.
- كثيرًا ما تعمل مكتبات مكونات أنظمة التصميم في التطبيقات المصيَّرة على الخادم مرحلةً ثانية مشتركة، مع صفحات مركّبة من مكونات المكتبة فقط.

## أنماط ذات صلة

- [عرض القالب](../عرض-القالب/): يستطيع تطبيق أي من المرحلتين؛ ووحده يترك قرارات العرض في كل صفحة.
- [عرض التحويل](../عرض-التحويل/): يستطيع تطبيق أي من المرحلتين وهو الملاءمة الطبيعية حين تكون الشاشة المنطقية شجرة.
- [المتحكم الأمامي](../المتحكم-الأمامي/): مكان مناسب لاختيار مصيِّر المرحلة الثانية لكل مستأجر أو جهاز.
- [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/): يصقل العرض على مرحلتين «العرض» إلى عرض منطقي وعرض تقديمي.
- [العرض من جانب الخادم](../العرض-من-جانب-الخادم/): السياق الأوسع الذي تعمل فيه أنماط التصيير هذه.
- [الجسر](../الجسر/): الفكرة نفسها في فصل تجريد (الشاشة المنطقية) عن تطبيقات قابلة للتبديل (المصيِّرات).
- [لا تكرر نفسك](../لا-تكرر-نفسك/): المبدأ خلف نقل العرض إلى مرحلة مشتركة واحدة.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، الفصل 14، «Web Presentation Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Two Step View»، فهرس PoEAA. <https://martinfowler.com/eaaCatalog/twoStepView.html>
- Deepak Alur وJohn Crupi وDan Malks، *Core J2EE Patterns: Best Practices and Design Strategies*، الطبعة الثانية، Prentice Hall، 2003 (Composite View، نهج ذو صلة لتجميع الصفحات).
- Oracle، «Core J2EE Patterns: Composite View». <https://www.oracle.com/java/technologies/composite-view.html>
- Ruby on Rails Guides، «Layouts and Rendering in Rails». <https://guides.rubyonrails.org/layouts_and_rendering.html>
- Microsoft، «Layout in ASP.NET Core». <https://learn.microsoft.com/en-us/aspnet/core/mvc/views/layout>
- W3C، «XSL Transformations (XSLT) Version 3.0». <https://www.w3.org/TR/xslt-30/>
- Andy Hunt وDave Thomas، *The Pragmatic Programmer*، Addison-Wesley، 1999 (مبدأ DRY).
