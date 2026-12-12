---
title: ब्रिज
slug: ब्रिज
category: object-oriented-design
kind: pattern
summary: किसी एब्स्ट्रैक्शन को उसके कार्यान्वयन से अलग करके दो अलग क्लास पदानुक्रमों में बाँटें, जो एक रेफ़रेंस से जुड़े हों, ताकि हर पक्ष दूसरे को गुणा किए बिना बढ़ सके।
aliases:
  - हैंडल/बॉडी
  - Handle/Body
tags:
  - gof
  - structural
  - composition
  - decoupling
related:
  - अडैप्टर
  - स्ट्रैटेजी
  - एब्स्ट्रैक्ट-फ़ैक्टरी
  - कॉम्बिनेटोरियल-विस्फोट
  - समानांतर-इनहेरिटेंस-पदानुक्रम
  - इनहेरिटेंस-के-बजाय-कंपोज़िशन
  - डिपेंडेंसी-इनवर्ज़न-सिद्धांत
  - मैसेजिंग-ब्रिज
---
# ब्रिज

## सारांश

ब्रिज इस बात को अलग करता है कि कोई चीज़ अपने क्लाइंट के लिए क्या करती है (एब्स्ट्रैक्शन) और किसी विशेष प्लेटफ़ॉर्म या फ़ॉर्मेट पर वह काम कैसे होता है (कार्यान्वयन)। हर पक्ष को अपना पदानुक्रम मिलता है, और एब्स्ट्रैक्शन एक कार्यान्वयन ऑब्जेक्ट से इनहेरिट करने के बजाय उसका रेफ़रेंस रखता है। जब आपके पास भिन्नता के दो स्वतंत्र आयाम हों, तो ब्रिज सबक्लास के M × N ग्रिड को M + N क्लासों में बदल देता है।

## अन्य नाम

हैंडल/बॉडी (Handle/Body)। [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) पुस्तक इसे एक उपनाम के रूप में सूचीबद्ध करती है, जो James Coplien के C++ मुहावरों से लिया गया है। C++ डेवलपर इसके एक संकीर्ण रूप को “pimpl” (pointer to implementation) के नाम से भी जानते हैं, जो किसी क्लास के प्राइवेट सदस्यों को एक [ओपेक पॉइंटर](https://en.wikipedia.org/wiki/Opaque_pointer) के पीछे छिपाने का एक तरीका है।

## उद्देश्य

किसी एब्स्ट्रैक्शन को उसके कार्यान्वयन से अलग करना ताकि दोनों स्वतंत्र रूप से बदल सकें। मुख्य शब्द *स्वतंत्र रूप से* है: आप समय के साथ नए एब्स्ट्रैक्शन और नए कार्यान्वयन जोड़ने की उम्मीद करते हैं, और आप नहीं चाहते कि एक पक्ष पर हर जोड़ दूसरे पक्ष पर जोड़ने के लिए मजबूर करे।

## समस्या

आपका बैक ऑफ़िस रिपोर्ट बनाता है: इनवॉइस, कम-स्टॉक अलर्ट, मासिक बिक्री सारांश। ग्राहक ब्राउज़र में इनवॉइस HTML के रूप में चाहते हैं, अकाउंटिंग टीम Markdown चाहती है जिसे वे अपनी विकी में चिपका सकें, और वेयरहाउस टर्मिनल केवल सादा टेक्स्ट दिखाता है। पहले संस्करण ने इनहेरिटेंस का उपयोग किया: `InvoiceReport`, फिर `HtmlInvoiceReport` और `MarkdownInvoiceReport` सबक्लास के रूप में, जो हेडिंग और टेबल लिखने का तरीका ओवरराइड करते हैं।

यह एक रिपोर्ट के लिए काम कर गया। तीन रिपोर्ट और तीन फ़ॉर्मेट के साथ आपके पास नौ क्लास हैं, और उनमें से हर एक दो सरोकारों को मिलाती है: रिपोर्ट में क्या होना चाहिए (लाइन आइटम, योग, “कम स्टॉक” की सीमा) और किसी दिए गए फ़ॉर्मेट में हेडिंग या टेबल कैसे लिखी जाती है। CSV के अनुकूल फ़ॉर्मेट जोड़ने का मतलब है तीन नई क्लास। नई रिपोर्ट जोड़ने का मतलब है तीन नई क्लास। HTML एस्केपिंग का एक बग ठीक करने का मतलब है हर HTML सबक्लास को ढूँढना और यह उम्मीद करना कि उन सबने टेबल एक ही तरह से बनाई हों। टीम ने `HtmlInvoiceReport` और `HtmlLowStockReport` के बीच कोड कॉपी करना शुरू कर दिया है, और कॉपियाँ पहले ही अलग-अलग दिशाओं में भटक चुकी हैं।

यह [कॉम्बिनेटोरियल विस्फोट](../कॉम्बिनेटोरियल-विस्फोट/) स्मेल है, और वे दो परिवार जिन्हें एक साथ बढ़ना पड़ता है, [समानांतर इनहेरिटेंस पदानुक्रम](../समानांतर-इनहेरिटेंस-पदानुक्रम/) का एक मामला हैं। इनहेरिटेंस दोनों आयामों को कंपाइल के समय एक साथ बाँध देता है। इसके बजाय आपको उन्हें रन टाइम पर जोड़ने की ज़रूरत है।

## संदर्भ और प्रभावी कारक

- **दो आयाम बदलते हैं।** रिपोर्ट इसलिए बदलती हैं क्योंकि व्यवसाय बदलता है; फ़ॉर्मेट इसलिए बदलते हैं क्योंकि उपभोक्ता बदलते हैं। बदलाव की दोनों दरें असंबंधित हैं।
- **सबक्लासिंग गुणा करती है।** इनहेरिटेंस केवल एक धुरी को साफ़-सुथरे ढंग से व्यक्त कर सकता है। दूसरी धुरी एक क्रॉस प्रोडक्ट बन जाती है।
- **कार्यान्वयन पक्ष की शब्दावली छोटी है।** हर फ़ॉर्मेट एक हेडिंग, एक पैराग्राफ़ और एक टेबल लिख सकता है। रिपोर्ट उन्हीं प्रिमिटिव से बनती हैं।
- **क्लाइंट को कार्यान्वयन नहीं दिखना चाहिए।** जो कोड एक इनवॉइस माँगता है, उसे यह जानने की ज़रूरत नहीं होनी चाहिए कि कौन-सी फ़ॉर्मेट क्लास एस्केपिंग करती है।
- **चुनाव रन टाइम पर हो सकता है।** फ़ॉर्मेट अक्सर किसी HTTP `Accept` हेडर, उपयोगकर्ता की पसंद या डिवाइस से आता है।
- **इनडायरेक्शन की कुछ लागत होती है।** एक दूसरा पदानुक्रम और उनके बीच एक रेफ़रेंस, एक क्लास से अधिक पढ़ने को है, इसलिए लाभ वास्तविक होना चाहिए।

## समाधान

डिज़ाइन को दो पदानुक्रमों में बाँटें। एब्स्ट्रैक्शन पदानुक्रम उन ऑपरेशन का वर्णन करता है जिनका क्लाइंट उपयोग करते हैं, उच्च-स्तरीय शब्दों में। कार्यान्वयन पदानुक्रम प्रिमिटिव ऑपरेशन का एक संकीर्ण सेट देता है जिसे हर प्लेटफ़ॉर्म या फ़ॉर्मेट लागू करता है। एब्स्ट्रैक्शन एक इम्प्लीमेंटर का रेफ़रेंस (“ब्रिज”) रखता है और उन प्रिमिटिव की कॉल से अपना उच्च-स्तरीय व्यवहार बनाता है।

प्रतिभागी हैं:

- **एब्स्ट्रैक्शन**: वह इंटरफ़ेस जिसका क्लाइंट उपयोग करते हैं, उदाहरण के लिए `render()` मेथड वाला `Report`। यह एक इम्प्लीमेंटर का रेफ़रेंस रखता है।
- **परिष्कृत एब्स्ट्रैक्शन**: एब्स्ट्रैक्शन के वेरिएंट, जैसे `InvoiceReport` और `LowStockReport`। ये केवल इम्प्लीमेंटर के प्रिमिटिव का उपयोग करके उच्च-स्तरीय व्यवहार जोड़ते या बदलते हैं।
- **इम्प्लीमेंटर**: प्रिमिटिव के लिए इंटरफ़ेस, उदाहरण के लिए `heading`, `paragraph`, `table` और `document` वाला `DocumentFormat`। इसे एब्स्ट्रैक्शन के इंटरफ़ेस की नकल करने की ज़रूरत नहीं है; आमतौर पर यह निचले स्तर का होता है।
- **कंक्रीट इम्प्लीमेंटर**: `HtmlFormat`, `MarkdownFormat`, `PlainTextFormat`।

तंत्र साधारण ऑब्जेक्ट कंपोज़िशन है, यही कारण है कि ब्रिज को अक्सर [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/) के एक पाठ्यपुस्तकीय उदाहरण के रूप में उद्धृत किया जाता है। यह [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/) को भी लागू करता है: रिपोर्ट `DocumentFormat` एब्स्ट्रैक्शन पर निर्भर करती हैं, कभी भी HTML या Markdown के विवरणों पर नहीं।

## संरचना

```mermaid
classDiagram
    class Report {
        <<abstract>>
        #format: DocumentFormat
        +render() RenderedDocument
        #compose()* string[]
    }
    class InvoiceReport {
        #compose() string[]
    }
    class LowStockReport {
        #compose() string[]
    }
    class DocumentFormat {
        <<interface>>
        +heading(text, level) string
        +paragraph(text) string
        +table(columns, rows) string
        +document(title, blocks) string
    }
    class HtmlFormat
    class MarkdownFormat
    class PlainTextFormat
    Report <|-- InvoiceReport
    Report <|-- LowStockReport
    Report o--> DocumentFormat : bridge
    DocumentFormat <|.. HtmlFormat
    DocumentFormat <|.. MarkdownFormat
    DocumentFormat <|.. PlainTextFormat
```

बायाँ पक्ष तब बढ़ता है जब व्यवसाय को एक नई रिपोर्ट चाहिए; दायाँ पक्ष तब बढ़ता है जब किसी उपभोक्ता को एक नया फ़ॉर्मेट चाहिए। `Report` और `DocumentFormat` के बीच का अकेला एग्रीगेशन तीर ब्रिज है। एक क्लाइंट एक रिपोर्ट क्लास और एक फ़ॉर्मेट ऑब्जेक्ट चुनता है और उन्हें निर्माण के समय जोड़ता है, इसलिए तीन रिपोर्ट और तीन फ़ॉर्मेट को नौ नहीं, छह क्लास चाहिए, और किसी भी पक्ष में चौथा जोड़ने से एक क्लास जुड़ती है।

## उदाहरण

इम्प्लीमेंटर एक छोटा, स्टेटलेस इंटरफ़ेस है। हर मेथड एक स्ट्रिंग का टुकड़ा लौटाता है, जिससे फ़ॉर्मेट ऑब्जेक्ट को रिक्वेस्ट के बीच साझा करना सुरक्षित रहता है।

```typescript
type Cell = string | number;

interface DocumentFormat {
  readonly mediaType: string;
  heading(text: string, level: 1 | 2 | 3): string;
  paragraph(text: string): string;
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]): string;
  document(title: string, blocks: readonly string[]): string;
}

const HTML_ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => HTML_ENTITIES[c] ?? c);

class HtmlFormat implements DocumentFormat {
  readonly mediaType = "text/html";
  heading(text: string, level: 1 | 2 | 3) { return `<h${level}>${escapeHtml(text)}</h${level}>`; }
  paragraph(text: string) { return `<p>${escapeHtml(text)}</p>`; }
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]) {
    const head = columns.map((c) => `<th>${escapeHtml(c)}</th>`).join("");
    const body = rows
      .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(String(c))}</td>`).join("")}</tr>`)
      .join("");
    return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }
  document(title: string, blocks: readonly string[]) {
    return `<!doctype html><html><head><title>${escapeHtml(title)}</title></head><body>${blocks.join("\n")}</body></html>`;
  }
}

class MarkdownFormat implements DocumentFormat {
  readonly mediaType = "text/markdown";
  heading(text: string, level: 1 | 2 | 3) { return `${"#".repeat(level)} ${text}`; }
  paragraph(text: string) { return text; }
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]) {
    const line = (cells: readonly Cell[]) => `| ${cells.join(" | ")} |`;
    return [line(columns), line(columns.map(() => "---")), ...rows.map(line)].join("\n");
  }
  document(_title: string, blocks: readonly string[]) { return blocks.join("\n\n") + "\n"; }
}

class PlainTextFormat implements DocumentFormat {
  readonly mediaType = "text/plain";
  heading(text: string, level: 1 | 2 | 3) {
    return level === 1 ? `${text.toUpperCase()}\n${"=".repeat(text.length)}` : text.toUpperCase();
  }
  paragraph(text: string) { return text; }
  table(columns: readonly string[], rows: readonly (readonly Cell[])[]) {
    const all = [columns, ...rows].map((r) => r.map(String));
    const widths = columns.map((_, i) => Math.max(...all.map((r) => r[i]?.length ?? 0)));
    return all.map((r) => r.map((c, i) => c.padEnd(widths[i]!)).join("  ")).join("\n");
  }
  document(_title: string, blocks: readonly string[]) { return blocks.join("\n\n") + "\n"; }
}
```

एब्स्ट्रैक्शन पक्ष इनवॉइस और स्टॉक स्तर के बारे में जानता है, और कोणीय कोष्ठकों या पाइप के बारे में कुछ नहीं। बेस क्लास एक उच्च-स्तरीय सहायक, `section`, देती है, जो दो प्रिमिटिव से बना है:

```typescript
interface RenderedDocument { mediaType: string; body: string }

abstract class Report {
  constructor(protected readonly format: DocumentFormat) {}

  render(): RenderedDocument {
    return { mediaType: this.format.mediaType, body: this.format.document(this.title(), this.compose()) };
  }

  protected section(title: string, ...paragraphs: string[]): string[] {
    return [this.format.heading(title, 2), ...paragraphs.map((p) => this.format.paragraph(p))];
  }

  protected abstract title(): string;
  protected abstract compose(): string[];
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => usd.format(cents / 100);

interface InvoiceLine { sku: string; description: string; quantity: number; unitPriceCents: number }
interface Invoice { number: string; customer: string; issuedOn: string; lines: InvoiceLine[] }

class InvoiceReport extends Report {
  constructor(format: DocumentFormat, private readonly invoice: Invoice) { super(format); }

  protected title() { return `Invoice ${this.invoice.number}`; }

  protected compose(): string[] {
    const { invoice, format } = this;
    const total = invoice.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    return [
      format.heading(this.title(), 1),
      format.paragraph(`Billed to ${invoice.customer} on ${invoice.issuedOn}.`),
      format.table(
        ["SKU", "Item", "Qty", "Amount"],
        invoice.lines.map((l) => [l.sku, l.description, l.quantity, money(l.quantity * l.unitPriceCents)]),
      ),
      ...this.section("Total due", `${money(total)}, payable within 30 days.`),
    ];
  }
}

interface StockLevel { sku: string; onHand: number; reorderPoint: number }

class LowStockReport extends Report {
  constructor(format: DocumentFormat, private readonly levels: StockLevel[], private readonly warehouse: string) {
    super(format);
  }

  protected title() { return `Low stock: ${this.warehouse}`; }

  protected compose(): string[] {
    const low = this.levels.filter((l) => l.onHand <= l.reorderPoint);
    if (low.length === 0) return [this.format.heading(this.title(), 1), this.format.paragraph("Nothing to reorder.")];
    return [
      this.format.heading(this.title(), 1),
      this.format.table(["SKU", "On hand", "Reorder at"], low.map((l) => [l.sku, l.onHand, l.reorderPoint])),
    ];
  }
}
```

किनारे पर, एक लुकअप इम्प्लीमेंटर चुनता है, और किसी भी रिपोर्ट को किसी भी फ़ॉर्मेट के साथ जोड़ा जा सकता है:

```typescript
const formats = new Map<string, DocumentFormat>(
  [new HtmlFormat(), new MarkdownFormat(), new PlainTextFormat()].map((f) => [f.mediaType, f]),
);

function negotiate(accept: string | undefined): DocumentFormat {
  const wanted = (accept ?? "").split(",").map((t) => t.split(";")[0]!.trim());
  return wanted.map((t) => formats.get(t)).find((f) => f !== undefined) ?? formats.get("text/plain")!;
}

const invoice: Invoice = {
  number: "INV-2041",
  customer: "Northwind Cafe",
  issuedOn: "2026-11-30",
  lines: [
    { sku: "BEAN-1KG", description: "Espresso beans, 1 kg", quantity: 6, unitPriceCents: 2_400 },
    { sku: "FILTER-100", description: "Paper filters", quantity: 2, unitPriceCents: 650 },
  ],
};

const forBrowser = new InvoiceReport(negotiate("text/html,application/xhtml+xml"), invoice).render();
const forWiki = new InvoiceReport(negotiate("text/markdown"), invoice).render();
const forTerminal = new LowStockReport(
  negotiate(undefined),
  [{ sku: "BEAN-1KG", onHand: 4, reorderPoint: 10 }, { sku: "FILTER-100", onHand: 80, reorderPoint: 20 }],
  "Reno DC",
).render();

console.log(forWiki.body);
// # Invoice INV-2041
//
// Billed to Northwind Cafe on 2026-11-30.
//
// | SKU | Item | Qty | Amount |
// ...
```

CSV जैसा “स्प्रेडशीट में चिपकाने” वाला फ़ॉर्मेट जोड़ना एक नई क्लास है। रिटर्न रिपोर्ट जोड़ना एक नई क्लास है। कोई भी बदलाव दूसरे पक्ष को नहीं छूता, और HTML एस्केपिंग का सुधार ठीक एक मेथड में रहता है।

## कब उपयोग करें

- कोई क्लास दो स्वतंत्र धुरियों पर बदलती है (वह क्या करती है और किस प्लेटफ़ॉर्म, विक्रेता, फ़ॉर्मेट या डिवाइस पर करती है), और सबक्लासिंग एक क्रॉस प्रोडक्ट पैदा करेगी।
- आप रन टाइम पर कार्यान्वयन चुनना या बदलना चाहते हैं, उदाहरण के लिए कॉन्फ़िगरेशन, कंटेंट नेगोशिएशन या होस्ट ऑपरेटिंग सिस्टम से।
- आप क्लाइंट को कार्यान्वयन के बदलावों से बचाना चाहते हैं, पुनः कंपाइल या पुनः बिल्ड सहित, जैसा C++ pimpl मुहावरे में या किसी सार्वजनिक SDK में जो अपना ट्रांसपोर्ट छिपाती है।
- कई एब्स्ट्रैक्शन को एक कार्यान्वयन ऑब्जेक्ट साझा करना चाहिए, जैसे कई रिपोर्ट इंस्टेंस एक स्टेटलेस फ़ॉर्मेट का पुनः उपयोग करते हैं।
- आप पहले से एक पोर्टेबिलिटी परत डिज़ाइन कर रहे हैं: विंडोइंग सिस्टम, स्टोरेज इंजन, डेटाबेस ड्राइवर, प्रिमिटिव के एक साझा सेट वाले पेमेंट प्रोवाइडर।

## कब उपयोग न करें

- भिन्नता का केवल एक आयाम है। अगर फ़ॉर्मेट बदलते हैं लेकिन रिपोर्ट नहीं, तो आपको बस [स्ट्रैटेजी](../स्ट्रैटेजी/) या एक साधारण इंटरफ़ेस चाहिए।
- दोनों मौजूदा इंटरफ़ेस पहले से लिखे जा चुके हैं और बस असंगत हैं। उन्हें बाद में साथ काम करवाना [अडैप्टर](../अडैप्टर/) है, ब्रिज नहीं।
- केवल एक कार्यान्वयन है और दूसरे की कोई विश्वसनीय संभावना नहीं है। एक अकेले इम्प्लीमेंटर तक ब्रिज बिना किसी प्रतिफल का इनडायरेक्शन है।
- प्रिमिटिव को साझा नहीं बनाया जा सकता। अगर हर कार्यान्वयन को ऑपरेशन का एक अलग सेट चाहिए, तो इम्प्लीमेंटर इंटरफ़ेस या तो हर चीज़ के संघ तक बढ़ जाता है (और अधिकांश मेथड “असमर्थित” फेंकते हैं) या बेकार होने की हद तक सिकुड़ जाता है।
- किसी तंग लूप में प्रदर्शन महत्वपूर्ण है और अतिरिक्त वर्चुअल कॉल या एलोकेशन मापने योग्य है। यह दुर्लभ है, लेकिन रेंडरिंग और पार्सिंग के हॉट पाथ में होता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| M × N के बजाय M + N क्लास | दो पदानुक्रम और उनके बीच एक रेफ़रेंस को पहली नज़र में समझना कठिन है |
| एब्स्ट्रैक्शन और कार्यान्वयन स्वतंत्र रूप से विकसित और शिप होते हैं | पहले से एक अच्छा प्रिमिटिव सेट डिज़ाइन करने के लिए कार्यान्वयनों का वास्तविक ज्ञान चाहिए |
| कार्यान्वयन को रन टाइम पर चुना और बदला जा सकता है | न्यूनतम साझा इंटरफ़ेस किसी एक कार्यान्वयन की अनूठी सुविधाओं को छिपा सकता है |
| कार्यान्वयन के विवरण क्लाइंट से छिपे रहते हैं | डीबगिंग डेलिगेशन की एक अतिरिक्त परत पार करती है |
| कंक्रीट इम्प्लीमेंटर को साझा किया जा सकता है और अलग से टेस्ट किया जा सकता है | जहाँ एक धुरी काफ़ी होती, वहाँ इसे ज़रूरत से ज़्यादा लागू करना आसान है |

केंद्रीय तनाव दो स्वतंत्र धुरियों के लचीलेपन और सही सीम चुनने की कठिनाई के बीच है। ब्रिज तभी फ़ायदा देता है जब इम्प्लीमेंटर इंटरफ़ेस उस चीज़ को पकड़ता है जो हर कार्यान्वयन वास्तव में कर सकता है। ऐसे प्रिमिटिव चुनें जो छोटे और जोड़ने योग्य हों (हेडिंग, पैराग्राफ़, टेबल), एब्स्ट्रैक्शन को उनके ऊपर अधिक समृद्ध व्यवहार बनाने दें, और स्वीकार करें कि जिस सुविधा का केवल एक कार्यान्वयन समर्थन करता है, उसे एक अनिवार्य मेथड के बजाय एक वैकल्पिक क्षमता की ज़रूरत हो सकती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इम्प्लीमेंटर को एब्स्ट्रैक्शन के इर्द-गिर्द नहीं, प्रिमिटिव के इर्द-गिर्द डिज़ाइन करें।** अगर `DocumentFormat` में एक `renderInvoice` मेथड उग आता है, तो ब्रिज वापस एक आयाम में ढह गया है।
- **वैकल्पिक क्षमताओं को स्पष्ट रूप से संभालें।** एक क्षमता ऑब्जेक्ट या वैकल्पिक मेथड (`pageBreak?(): string`) उपलब्ध कराएँ और एब्स्ट्रैक्शन को असमर्थित मेथड से एरर फेंकने के बजाय सहजता से कम क्षमता पर चलने दें।
- **जब हो सके, इम्प्लीमेंटर को स्टेटलेस रखें।** स्टेटलेस इम्प्लीमेंटर को एब्स्ट्रैक्शन और रिक्वेस्ट के बीच स्वतंत्र रूप से साझा किया जा सकता है। अगर किसी इम्प्लीमेंटर को स्टेट रखनी ही हो (एक बफ़र, एक कनेक्शन), तो हर एब्स्ट्रैक्शन इंस्टेंस के लिए एक बनाएँ या एक फ़ैक्टरी पास करें।
- **इम्प्लीमेंटर को एक जगह चुनें।** एक लुकअप टेबल, एक फ़ैक्टरी, या एक [एब्स्ट्रैक्ट फ़ैक्टरी](../एब्स्ट्रैक्ट-फ़ैक्टरी/) जो इम्प्लीमेंटर का एक मेल खाता सेट बनाती है, चुनाव को बिज़नेस कोड से बाहर रखती है।
- **TypeScript में, इम्प्लीमेंटर एक सादा ऑब्जेक्ट हो सकता है।** `DocumentFormat` को संतुष्ट करने वाला एक ऑब्जेक्ट लिटरल उतना ही अच्छा काम करता है जितना एक क्लास, जो टेस्ट डबल को मामूली बना देता है: टैग की गई स्ट्रिंग लौटाने वाला एक रिकॉर्डिंग फ़ॉर्मेट आपको HTML पार्स किए बिना किसी रिपोर्ट की संरचना पर असर्ट करने देता है।
- **इसे मैसेजिंग पैटर्न से भ्रमित न करें।** एंटरप्राइज़ इंटीग्रेशन का [मैसेजिंग ब्रिज](../मैसेजिंग-ब्रिज/) दो मैसेजिंग सिस्टम को जोड़ता है ताकि संदेश उनके बीच बह सकें। नाम साझा है और कुछ नहीं।
- **रीफ़ैक्टरिंग द्वारा पहुँचना।** जब आपको ऐसा सबक्लास पदानुक्रम मिले जो दो धुरियों पर बदलता है, तो [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/) एक धुरी को उसके अपने पदानुक्रम में खींच लेता है, जो ब्रिज लाने का पहला आधा हिस्सा है।

## ज्ञात उपयोग

- Design Patterns पुस्तक ET++ टूलकिट में विंडो सिस्टम एब्स्ट्रैक्शन का वर्णन करती है, जहाँ `Window` एक प्लेटफ़ॉर्म-विशिष्ट विंडो कार्यान्वयन को डेलिगेट करता है।
- Java के AWT कंपोनेंट मूल “पीयर” ऑब्जेक्ट (`java.awt.peer` इंटरफ़ेस) को डेलिगेट करते हैं ताकि वही `Button` एब्स्ट्रैक्शन कई विंडोइंग सिस्टम पर चल सके।
- JDBC एप्लिकेशन कोड को `Connection`, `Statement` और `ResultSet` का उपयोग करने देता है जबकि विक्रेता ड्राइवर कार्यान्वयन देते हैं, और ड्राइवर रन टाइम पर कनेक्शन URL से चुना जाता है।
- C++ pimpl मुहावरा, जिसका Qt में (उसका “d-pointer”) लाइब्रेरी रिलीज़ के बीच बाइनरी संगतता बनाए रखने के लिए व्यापक रूप से उपयोग होता है।
- ऑपरेटिंग सिस्टम के डिवाइस ड्राइवर मॉडल, जहाँ एक सामान्य ब्लॉक या नेटवर्क डिवाइस इंटरफ़ेस हर हार्डवेयर विक्रेता द्वारा लागू किया जाता है।

## संबंधित पैटर्न

- [अडैप्टर](../अडैप्टर/): असंबंधित, मौजूदा इंटरफ़ेस को उनके डिज़ाइन होने के बाद साथ काम करवाता है; ब्रिज पहले से डिज़ाइन किया जाता है ताकि दो पदानुक्रम बदल सकें।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): एक इंटरफ़ेस के पीछे एक एल्गोरिद्म बदलता है; ब्रिज में रेफ़रेंस के दूसरी ओर एक पूरा एब्स्ट्रैक्शन पदानुक्रम होता है, और उसका इम्प्लीमेंटर एक एल्गोरिद्म के बजाय प्रिमिटिव देता है।
- [एब्स्ट्रैक्ट फ़ैक्टरी](../एब्स्ट्रैक्ट-फ़ैक्टरी/): किसी ब्रिज के लिए एक मेल खाता इम्प्लीमेंटर बना और कॉन्फ़िगर कर सकती है, उदाहरण के लिए एक प्लेटफ़ॉर्म के सभी विजेट।
- [कॉम्बिनेटोरियल विस्फोट](../कॉम्बिनेटोरियल-विस्फोट/): वह स्मेल जिसे ब्रिज तब हटाता है जब दो धुरियाँ सबक्लास में गुणा हो जाती हैं।
- [समानांतर इनहेरिटेंस पदानुक्रम](../समानांतर-इनहेरिटेंस-पदानुक्रम/): एक संबंधित स्मेल; ब्रिज एक साथ चलने वाली सबक्लासिंग को एक रेफ़रेंस से बदल देता है।
- [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/): दोनों पक्षों को रन टाइम पर जोड़ने के पीछे का सिद्धांत।
- [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/): एब्स्ट्रैक्शन इम्प्लीमेंटर इंटरफ़ेस पर निर्भर करता है, कंक्रीट प्लेटफ़ॉर्म पर नहीं।
- [मैसेजिंग ब्रिज](../मैसेजिंग-ब्रिज/): मिलते-जुलते नाम वाला एक असंबंधित एंटरप्राइज़ इंटीग्रेशन पैटर्न।

## संदर्भ और आगे पढ़ने के लिए

- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Bridge की मूल कैटलॉग प्रविष्टि।
- James O. Coplien, *Advanced C++ Programming Styles and Idioms*, Addison-Wesley, 1992। Handle/Body मुहावरे का स्रोत।
- Herb Sutter, *Exceptional C++*, Addison-Wesley, 1999। pimpl मुहावरे और उसकी कंपाइलेशन फ़ायरवॉल पर चर्चा करती है।
- Eric Freeman और Elisabeth Robson, *Head First Design Patterns*, दूसरा संस्करण, O'Reilly Media, 2020। Bridge बचे हुए पैटर्न वाले परिशिष्ट में आता है।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। “Replace Subclass with Delegate” देखें। <https://martinfowler.com/books/refactoring.html>
- Refactoring.Guru, “Bridge”। <https://refactoring.guru/design-patterns/bridge>
- Wikipedia, “Bridge pattern”। <https://en.wikipedia.org/wiki/Bridge_pattern>
