---
title: टू स्टेप व्यू
slug: टू-स्टेप-व्यू
category: enterprise-application
kind: pattern
summary: एक पेज को दो चरणों में render करें, पहले डोमेन डेटा को एक तार्किक, प्रस्तुति-तटस्थ स्क्रीन में बदलकर और फिर उस तार्किक स्क्रीन को अंतिम फ़ॉर्मेट किए आउटपुट में बदलकर।
aliases:
  - टू स्टेप व्यू
  - दो-चरणीय rendering
  - Two-Stage Rendering
tags:
  - web
  - presentation
  - rendering
  - theming
  - poeaa
related:
  - टेम्पलेट-व्यू
  - ट्रांसफ़ॉर्म-व्यू
  - फ़्रंट-कंट्रोलर
  - मॉडल-व्यू-कंट्रोलर
  - सर्वर-साइड-रेंडरिंग
  - खुद-को-न-दोहराएँ
  - ब्रिज
---
# टू स्टेप व्यू

## सारांश

Two Step View rendering को दो चरणों में बाँटता है। पहला चरण एक पेज का डोमेन डेटा लेता है और एक तार्किक स्क्रीन पैदा करता है: एक संरचना जो कहती है “यहाँ एक शीर्षक, एक फ़ील्ड सूची, एक टेबल, और दो actions हैं” बिना किसी markup के। दूसरा चरण कोई भी तार्किक स्क्रीन लेता है और उसे साइट का रूप लागू करके HTML (या किसी दूसरे फ़ॉर्मेट) में बदलता है। क्योंकि दूसरा चरण साझा है, साइट के रूप में एक बदलाव एक जगह होता है, और आप उसे एक अलग ब्रांड या डिवाइस के लिए पूरी तरह बदल सकते हैं।

## अन्य नाम

दो-चरणीय rendering (Two-Stage Rendering)। एक हल्का संस्करण, जहाँ केवल पेज का ढाँचा साझा है, फ़्रेमवर्क में layouts या master pages के रूप में दिखता है।

## उद्देश्य

हर पेज पर क्या दिखाना है इस निर्णय को हर पेज कैसा दिखता है इस निर्णय से अलग करें, ताकि वैश्विक रूप हर पेज संपादित किए बिना बदल सके, या ब्रांड या डिवाइस के अनुसार भिन्न हो सके।

## समस्या

एक सॉफ़्टवेयर कंपनी रेस्टोरेंट श्रृंखलाओं को एक white-labeled ऑर्डरिंग पोर्टल बेचती है। हर श्रृंखला को अपनी ब्रांडिंग मिलती है: एक गोल कार्ड और एक dark थीम चाहती है, दूसरी घनी टेबल और अपनी कॉर्पोरेट टाइपोग्राफ़ी चाहती है, तीसरी एक बड़े-प्रिंट सुलभ संस्करण चाहती है। पोर्टल में लगभग चालीस स्क्रीन हैं: मेन्यू, ऑर्डर इतिहास, ऑर्डर विवरण, इनवॉइस, खाता सेटिंग्स, इत्यादि।

पहले संस्करण ने हर स्क्रीन के लिए एक [टेम्पलेट व्यू](../टेम्पलेट-व्यू/) उपयोग किया, हर tenant के लिए CSS क्लास बदलते हुए। यह तब तक टिका जब तक ब्रांड केवल रंगों में भिन्न थे। फिर एक श्रृंखला ने ऑर्डर विवरण को एक टेबल के बजाय एक दो-कॉलम कार्ड layout के रूप में माँगा, और दूसरी ने हर “ख़तरा” बटन को एक पुष्टि क़दम और अलग शब्दों के साथ माँगा। डेवलपर templates में `if tenant === ...` जोड़ने लगे। जल्द ही चालीस templates थे, हर एक तीन शाखाओं के साथ, और एक फ़ील्ड लेबल कैसे render होता है इसमें एक अकेला बदलाव (मान लीजिए एक सुलभता बग ठीक करने के लिए) का मतलब सौ से अधिक जगहें संपादित करना था।

दोहराव संरचनात्मक है। हर template दो चीज़ें मिलाता है: ऑर्डर विवरण स्क्रीन पर कौन सी जानकारी होनी चाहिए, और यह tenant एक फ़ील्ड, एक टेबल, या एक बटन कैसे प्रस्तुत करता है। वे चिंताएँ अलग कारणों से और अलग दरों पर बदलती हैं।

## संदर्भ और प्रभावी कारक

- **वैश्विक रूप और अनुभव अक्सर बदलते हैं।** redesigns, rebrands, सुलभता सुधार, और नए tenants सभी हर पेज को प्रभावित करते हैं।
- **पेज सामग्री हर फ़ीचर के साथ बदलती है।** एक स्क्रीन के फ़ील्ड और actions प्रोडक्ट टीमें तय करती हैं, स्टाइलिंग से स्वतंत्र।
- **कई रूप।** ब्रांड, डिवाइस, या आउटपुट फ़ॉर्मेट को एक ही तार्किक स्क्रीन की अलग renderings चाहिए।
- **संगति एक आवश्यकता है।** हर टेबल, फ़ॉर्म, और बटन को पूरी साइट में एक जैसा दिखना और व्यवहार करना चाहिए।
- **अमूर्तता अभिव्यंजकता को सीमित करती है।** एक तार्किक स्क्रीन शब्दावली केवल वही व्यक्त कर सकती है जो आप उसमें डालते हैं; असामान्य पेज उसके विरुद्ध धकेलते हैं।
- **[खुद को न दोहराएँ](../खुद-को-न-दोहराएँ/)।** हर पेज में प्रस्तुति निर्णय कॉपी करना बहाव की गारंटी देता है।

## समाधान

उनके बीच एक मध्यवर्ती प्रतिनिधित्व के साथ दो passes में render करें।

1. **पहला चरण (हर स्क्रीन)**: इस पेज का डोमेन डेटा लें और प्रस्तुति-उन्मुख लेकिन फ़ॉर्मेट-मुक्त तत्वों से बनी एक तार्किक स्क्रीन बनाएँ: पेज शीर्षक, अनुभाग, फ़ील्ड सूचियाँ, टेबल, बटन, सूचनाएँ। हर स्क्रीन के लिए एक पहले-चरण का transform है।
2. **दूसरा चरण (साझा)**: कोई भी तार्किक स्क्रीन लें और उसे अंतिम फ़ॉर्मेट में render करें। हर रूप (हर ब्रांड, डिवाइस, या फ़ॉर्मेट) के लिए एक दूसरे-चरण का renderer है, सभी स्क्रीन द्वारा साझा।

प्रतिभागी हैं:

- **डोमेन मॉडल या view डेटा**: जो controller ने लोड किया।
- **पहले-चरण का view**: पेज-विशिष्ट कोड या template जो तार्किक स्क्रीन पैदा करता है।
- **तार्किक स्क्रीन**: मध्यवर्ती मॉडल। इसकी शब्दावली महत्वपूर्ण डिज़ाइन निर्णय है।
- **दूसरे-चरण का renderer**: तार्किक तत्वों को आउटपुट में बदलता है। इसे बदलना पूरी साइट का रूप बदलता है।

कोई भी चरण एक [टेम्पलेट व्यू](../टेम्पलेट-व्यू/) या एक [ट्रांसफ़ॉर्म व्यू](../ट्रांसफ़ॉर्म-व्यू/) के रूप में बनाया जा सकता है। Fowler के मूल उदाहरण दोनों चरणों के लिए XSLT उपयोग करते हैं, और पहले चरण के लिए templates वाला एक संस्करण भी दिखाते हैं। अलग करने वाली विशेषता मध्यवर्ती तार्किक स्क्रीन है, तकनीक नहीं।

इसकी तुलना Rails, Razor, और Jinja जैसे फ़्रेमवर्क की परिचित layout सुविधा से करें। एक layout हर पेज को एक साझा ढाँचे (header, नेविगेशन, footer) में लपेटता है, जो फ़्रेम का दोहराव हटाता है लेकिन हर पेज के आंतरिक markup को उसके अपने template में छोड़ देता है। Two Step View आगे जाता है: हर पेज का अंदरूनी हिस्सा भी तार्किक शब्दों में व्यक्त होता है और साझा चरण द्वारा फ़ॉर्मेट होता है।

## संरचना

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

हर पहले-चरण का view एक स्क्रीन की सामग्री जानता है और markup के बारे में कुछ नहीं। हर दूसरे-चरण का renderer जानता है कि हर प्रकार का तार्किक तत्व कैसे बनाना है और ऑर्डर या इनवॉइस के बारे में कुछ नहीं। लिखने वाली चीज़ों की संख्या स्क्रीन गुणा रूप के बजाय स्क्रीन जमा renderers है।

## उदाहरण

तार्किक स्क्रीन शब्दावली एक छोटा discriminated union है। ऑर्डर विवरण पेज का पहला चरण इसे डोमेन डेटा से बनाता है; दूसरा चरण कोई भी स्क्रीन render करता है।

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

दूसरा चरण हर तत्व प्रकार के लिए एक मेथड वाला एक इंटरफ़ेस है। एक आधार renderer फ़्रेम और dispatch संभालता है; ब्रांड केवल उन तत्वों को override करते हैं जिन्हें वे अलग render करते हैं।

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

controller tenant के अनुसार renderer चुनता है और दोनों चरण चलाता है।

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

फ़ील्ड सूचियों के markup में एक सुलभता बग ठीक करना अब `fields` में एक अकेला बदलाव है, और हर tenant की हर स्क्रीन उसे पा लेती है। एक नया tenant एक नई renderer subclass है, आमतौर पर दो या तीन मेथड override करती हुई। पहले-चरण का फ़ंक्शन ऑर्डर का एक शुद्ध फ़ंक्शन है और सादे डेटा पर assert करके टेस्ट किया जा सकता है, बिना HTML parsing के।

## कब उपयोग करें

- एक एप्लिकेशन कई ब्रांड, tenants, डिवाइस, या आउटपुट फ़ॉर्मेट की सेवा करता है जिन्हें सामग्री साझा करनी है लेकिन प्रस्तुति में भिन्न होना है।
- आप साइटव्यापी redesigns या सुलभता सुधारों की अपेक्षा करते हैं और चाहते हैं कि वे चालीस नहीं, एक बदलाव हों।
- स्क्रीन तत्वों की एक पहचानने योग्य शब्दावली (फ़ॉर्म, फ़ील्ड सूचियाँ, टेबल, सूचनाएँ, actions) से बनी हैं, जैसे बैक-ऑफ़िस टूल और पोर्टल में।
- आप समीक्षा के बजाय निर्माण से लागू मज़बूत दृश्य संगति चाहते हैं।
- स्क्रीन बनाने वाली टीमों को markup या स्टाइलिंग विवरण जानने की ज़रूरत नहीं होनी चाहिए।

## कब उपयोग न करें

- एक अकेले-ब्रांड की साइट जिसके पेज केवल एक header और footer साझा करते हैं। एक फ़्रेमवर्क layout (इस पैटर्न का एक आंशिक रूप) आपको बिना लागत के अधिकांश लाभ देता है।
- मार्केटिंग या संपादकीय पेज जहाँ हर पेज व्यक्तिगत रूप से डिज़ाइन किया जाता है; एक निश्चित तार्किक शब्दावली डिज़ाइनरों से लड़ेगी।
- पुनः उपयोग योग्य UI components से पहले से बने समृद्ध इंटरैक्टिव एप्लिकेशन। एक component लाइब्रेरी दूसरे चरण की भूमिका निभाती है, और एक और मध्यवर्ती मॉडल जोड़ना उसे दोहराता है।
- जब आप एक तार्किक शब्दावली पर सहमत नहीं हो सकते। अगर हर नई स्क्रीन को एक नया तत्व प्रकार चाहिए, तो अमूर्तता अपनी क़ीमत नहीं चुका रही।
- मनमाने सामग्री ट्री render करना जिनका आकार डेटा तय करता है। वह [ट्रांसफ़ॉर्म व्यू](../ट्रांसफ़ॉर्म-व्यू/) का क्षेत्र है, हालाँकि यह किसी भी चरण के रूप में काम कर सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| वैश्विक रूप एक जगह बदलता है | डिज़ाइन करने, सीखने, और बनाए रखने को एक अतिरिक्त मध्यवर्ती मॉडल |
| कई रूपों की लागत स्क्रीन जमा renderers है, स्क्रीन गुणा रूप नहीं | तार्किक शब्दावली सीमित करती है कि पेज क्या व्यक्त कर सकते हैं |
| मज़बूत, स्वचालित दृश्य संगति | एक-बार के डिज़ाइन वाले पेजों को बचाव के रास्ते चाहिए |
| पहले-चरण के views शुद्ध डेटा हैं और टेस्ट करने में आसान हैं | दो passes कुछ प्रदर्शन और मेमोरी लेते हैं |
| स्क्रीन बनाने वालों को markup जानने की ज़रूरत नहीं | डीबगिंग दो चरणों में फैली है; अंतिम HTML किसी में भी दिखाई नहीं देता |

केंद्रीय तनाव संगति और अभिव्यंजकता के बीच है। तार्किक स्क्रीन एक अनुबंध है: जब तक पेज उसके अंदर फ़िट होते हैं, आपको संगति और सस्ती rebranding मुफ़्त मिलती है। हर पेज जो फ़िट नहीं होता शब्दावली बढ़ाने (जो हर renderer को बड़ा बनाता है) और एक बचाव का रास्ता जोड़ने (जो हर-पेज markup वापस लाता है) के बीच एक विकल्प को मजबूर करता है। शब्दावली को उन पेजों से डिज़ाइन करें जो वास्तव में आपके पास हैं, उसे छोटा रखें, और हर स्क्रीन के लिए एक तत्व प्रकार के बजाय कुछ बचाव के रास्ते स्वीकार करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **शब्दावली वास्तविक स्क्रीन से डिज़ाइन करें।** आपके मौजूदा पेज जो तत्व उपयोग करते हैं उन्हें सूचीबद्ध करें; आपको आमतौर पर दस से बीस मिलेंगे।
- **तार्किक स्क्रीन को अर्थपूर्ण रखें।** “ख़तरा action” अच्छा है; “लाल बटन” दूसरे चरण का पहले में रिसना है।
- **संपूर्ण switches उपयोग करें।** `kind` पर एक `switch` वाला एक discriminated union compiler को हर उस renderer को खोजने देता है जो एक नया तत्व चूकता है।
- **संयम से एक raw बचाव का रास्ता दें।** पहले से render किया, विश्वसनीय HTML ले जाने वाला एक तत्व असामान्य पेजों को मौजूद रहने देता है, लेकिन हर उपयोग की समीक्षा होनी चाहिए।
- **केवल दूसरे चरण में escape करें।** तार्किक स्क्रीन सादी strings ले जाती है; renderer उन्हें अपने आउटपुट फ़ॉर्मेट के लिए एक बार escape करता है।
- **दूसरे चरण के रूप में components पर विचार करें।** component-आधारित सर्वर rendering में, layout components की एक लाइब्रेरी दूसरे-चरण की भूमिका निभा सकती है, जबकि पहले-चरण के फ़ंक्शन component props लौटाते हैं।

## ज्ञात उपयोग

- Fowler के PoEAA उदाहरण दोनों चरणों को XSLT से और JSP templates से भी लागू करते हैं, एक तार्किक “screen” XML को HTML में render करते हुए।
- Apache Cocoon, एक XML प्रकाशन फ़्रेमवर्क, पेजों को फ़ॉर्मेट-विशिष्ट serializers में समाप्त होने वाली XML pipelines के रूप में बनाता था, अक्सर तार्किक सामग्री पर लागू एक अलग प्रस्तुति stylesheet के साथ।
- फ़्रेमवर्क layout सुविधाएँ, जैसे Rails layouts, Razor layouts, और Jinja template inheritance, पैटर्न का साझा-फ़्रेम आधा लागू करती हैं।
- सर्वर-rendered एप्लिकेशन में design-system component लाइब्रेरी अक्सर साझा दूसरे चरण के रूप में कार्य करती हैं, पेज केवल लाइब्रेरी components से बने होते हैं।

## संबंधित पैटर्न

- [टेम्पलेट व्यू](../टेम्पलेट-व्यू/): किसी भी चरण को लागू कर सकता है; अपने आप में यह प्रस्तुति निर्णय हर पेज में छोड़ता है।
- [ट्रांसफ़ॉर्म व्यू](../ट्रांसफ़ॉर्म-व्यू/): किसी भी चरण को लागू कर सकता है और जब तार्किक स्क्रीन एक ट्री हो तो स्वाभाविक फ़िट है।
- [फ़्रंट कंट्रोलर](../फ़्रंट-कंट्रोलर/): हर tenant या डिवाइस के लिए दूसरे-चरण का renderer चुनने की एक सुविधाजनक जगह।
- [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/): Two Step View “view” को एक तार्किक view और एक प्रस्तुति view में परिष्कृत करता है।
- [सर्वर-साइड रेंडरिंग](../सर्वर-साइड-रेंडरिंग/): व्यापक context जिसमें ये rendering पैटर्न काम करते हैं।
- [ब्रिज](../ब्रिज/): एक अमूर्तता (तार्किक स्क्रीन) को विनिमेय कार्यान्वयनों (renderers) से अलग करने का वही विचार।
- [खुद को न दोहराएँ](../खुद-को-न-दोहराएँ/): प्रस्तुति को एक साझा चरण में ले जाने के पीछे का सिद्धांत।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, अध्याय 14, “Web Presentation Patterns”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Two Step View”, PoEAA कैटलॉग। <https://martinfowler.com/eaaCatalog/twoStepView.html>
- Deepak Alur, John Crupi और Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, दूसरा संस्करण, Prentice Hall, 2003 (Composite View, पेज जोड़ने का एक संबंधित दृष्टिकोण)।
- Oracle, “Core J2EE Patterns: Composite View”। <https://www.oracle.com/java/technologies/composite-view.html>
- Ruby on Rails Guides, “Layouts and Rendering in Rails”। <https://guides.rubyonrails.org/layouts_and_rendering.html>
- Microsoft, “Layout in ASP.NET Core”। <https://learn.microsoft.com/en-us/aspnet/core/mvc/views/layout>
- W3C, “XSL Transformations (XSLT) Version 3.0”। <https://www.w3.org/TR/xslt-30/>
- Andy Hunt और Dave Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999 (DRY सिद्धांत)।
