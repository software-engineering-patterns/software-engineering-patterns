---
title: डाइवर्जेंट चेंज
slug: डाइवर्जेंट-चेंज
category: code-smells
kind: code-smell
summary: एक module कई असंबंधित कारणों से संपादित होता रहता है, यह संकेत कि यह उन चिंताओं को मिलाता है जिन्हें अलग रहना चाहिए।
aliases:
  - अपसारी बदलाव
  - भिन्न दिशाओं में बदलाव
  - Divergent Change
tags:
  - refactoring
  - cohesion
  - modularity
  - maintainability
related:
  - शॉटगन-सर्जरी
  - बड़ी-क्लास
  - गॉड-ऑब्जेक्ट
  - एकल-उत्तरदायित्व-सिद्धांत
  - सामान्य-क्लोज़र-सिद्धांत
  - हाई-कोहेज़न
  - चरण-को-विभाजित-करें
  - क्लास-निकालें
---
# डाइवर्जेंट चेंज

## सारांश

Divergent Change वह smell है जिसे आप तब देखते हैं जब एक module कई अलग कारणों से बदलता है। आप सोमवार को एक database query समायोजित करने, मंगलवार को एक tax नियम, और बुधवार को एक report layout के लिए वही class खोलते हैं, और हर बार आपको उस कोड के आसपास से कदम रखना पड़ता है जो अन्य दो चिंताओं का है। Martin Fowler और Kent Beck ने इसे *Refactoring* में नाम दिया: एक module, अपसारी तरीकों से बदला गया। इलाज चिंताओं को अलग करना है ताकि हर प्रकार के बदलाव का ठीक एक घर हो।

## लक्षण

- जब आप एक class में हाल के बदलाव का वर्णन करते हैं, आप कहते हैं “मुझे वहाँ X बदलना पड़ा”, और X हर हफ़्ते एक अलग विषय है: schema, pricing नियम, export format, API client।
- class एक साथ असंबंधित परतों से import करती है: एक database driver, एक domain नियम table, एक templating या formatting library, एक HTTP client।
- इसके methods समूहों में बँटते हैं जो कभी एक दूसरे को call नहीं करते और कभी fields साझा नहीं करते। एक समूह fields A और B को छूता है, दूसरा C और D को।
- अलग लोग, या अलग टीमें, अलग हितधारकों के लिए वही file संपादित करते हैं, और वे merge conflicts में मिलते हैं भले ही उनका काम असंबंधित है।
- [version control](https://en.wikipedia.org/wiki/Version_control) इतिहास में, file को छूने वाले commits के संदेश कई features या business क्षेत्रों में फैले हैं, और कुछ ही commits इसके केवल भाग को एक सुसंगत तरीके से छूते हैं।
- class के परीक्षणों को उन चिंताओं के लिए विस्तृत setup चाहिए जिनकी परीक्षण को परवाह नहीं। एक tax-नियम परीक्षण को एक database connection नकली बनाना पड़ता है; एक layout परीक्षण को tax दरें देनी पड़ती हैं।
- आप हर संपादन से पहले झिझकते हैं क्योंकि आप निश्चित नहीं हैं कि बदलाव class के कई कामों में से किसे परेशान कर सकता है।

सबसे तेज़ निदान एक प्रश्न है जिसका Fowler भावना में सुझाव देते हैं: “अगर मैं एक नया database जोड़ता हूँ, तो मैं ये तीन methods बदलता हूँ; अगर मैं एक नया financial instrument जोड़ता हूँ, तो मैं ये चार बदलता हूँ।” जब आप एक module के methods को इस तरह की सूचियों में छाँट सकते हैं, आपने वे seams पा लिए हैं जिनके साथ इसे विभाजित करना है।

## यह नुकसानदेह क्यों है

Divergent Change की लागत निम्न [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) से आती है। एक module जिसके भाग अलग उद्देश्यों की सेवा करते हैं हर पाठक और हर संपादक को उन सभी उद्देश्यों को अपने दिमाग़ में लोड करने के लिए मजबूर करता है, भले ही उन्हें केवल एक की परवाह हो।

- **हर बदलाव का विस्फोट दायरा जितना होना चाहिए उससे बड़ा है।** आप एक tax दर समायोजित करना चाहते थे, लेकिन file में SQL और rendering तर्क भी है, इसलिए code review को जाँचना होगा कि और कुछ नहीं हिला। जोखिम वास्तविक है: साझा स्थानीय variables और helper functions चिंताओं के बीच आकस्मिक coupling को आसान बनाते हैं।
- **context switching महँगा है।** एक चिंता बदलने के लिए आपको पहले इसे दूसरों के बीच खोजना होगा। एक module जितनी अधिक चिंताएँ रखता है, वह खोज उतनी लंबी होती है और ग़लत स्थान को संपादित करना उतना आसान।
- **परीक्षण कठिन होता है।** एक चिंता के लिए unit परीक्षण दूसरों से सहयोगियों को खींचते हैं। परीक्षण धीमे, नाज़ुक, और mocks से भरे हो जाते हैं जो केवल इसलिए मौजूद हैं क्योंकि class बहुत अधिक करती है।
- **समानांतर काम टकराता है।** असंबंधित features पर काम कर रहे दो developers दोनों को वही file संपादित करने की ज़रूरत है, इसलिए वे अपना काम क्रमबद्ध करते हैं या उन conflicts को हल करते हैं जो कभी नहीं होने चाहिए थे।
- **पुन: उपयोग अवरुद्ध है।** आप एक नए checkout प्रवाह में tax गणना का पुन: उपयोग नहीं कर सकते बिना इसके बगल में रहने वाली database पहुँच और HTML rendering को भी खींचे।

यह वह समस्या है जिसका [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/) दूसरी तरफ़ से वर्णन करता है। Robert C. Martin एक ज़िम्मेदारी को बदलने के एक कारण के रूप में व्यक्त करते हैं, लोगों के एक समूह से जुड़ा जो उस बदलाव का अनुरोध करते हैं। Divergent Change वह है जो आप कोड में देखते हैं जब एक module एक साथ ऐसे कई समूहों को उत्तर देता है।

## कारण

- **संचय द्वारा वृद्धि।** एक class छोटी और केंद्रित शुरू होती है। हर नई आवश्यकता उस स्थान पर “बस एक और method” जोड़ती है जिसके पास पहले से data है, और एक साल बाद यह पाँच मालिकों की सेवा करती है।
- **बदलाव के बजाय data द्वारा व्यवस्थित करना।** invoices के बारे में सब कुछ `InvoiceService` में जाता है क्योंकि यह invoices के बारे में है, भले ही एक invoice को लोड करना, कीमत लगाना, और print करना अलग कारणों से और अलग दरों पर बदलते हैं।
- **लापता परतें।** persistence, domain तर्क, और प्रस्तुति के बीच एक स्पष्ट विभाजन के बिना एक codebase में, तीनों उसी class में समाप्त होते हैं जो एक अनुरोध संभालती है।
- **समय-सीमा दबाव।** एक मौजूदा method में एक branch जोड़ना एक नए सहयोगी को डिज़ाइन करने से तेज़ है, और कोई इसे विभाजित करने के लिए वापस नहीं आता।
- **छोटी classes का डर।** कुछ टीमें कई छोटे modules को overhead मानती हैं, इसलिए वे चिंताओं को कुछ बड़े में ढेर करती हैं जो खोजने में आसान लगते हैं।

## उदाहरण

यहाँ एक billing सिस्टम में एक invoice सर्विस है। यह database से एक invoice लोड करती है, tax की गणना करती है, और परिणाम को HTML या CSV के रूप में render करती है। उन तीन चरणों में से हर एक एक अलग कारण से बदलता है: schema, tax क़ानून, और finance की reporting प्राथमिकताएँ।

```typescript
interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

interface InvoiceRow { id: string; customer_name: string; country: string; issued_at: string }
interface LineRow {
  description: string;
  quantity: number;
  unit_price_cents: number;
  category: "standard" | "reduced" | "exempt";
}

export class InvoiceService {
  constructor(private readonly db: Db) {}

  async renderInvoice(invoiceId: string, format: "html" | "csv"): Promise<string> {
    // Persistence: changes when the schema changes.
    const [invoice] = await this.db.query<InvoiceRow>(
      "SELECT id, customer_name, country, issued_at FROM invoices WHERE id = $1",
      [invoiceId],
    );
    if (!invoice) throw new Error(`Invoice ${invoiceId} not found`);
    const lines = await this.db.query<LineRow>(
      "SELECT description, quantity, unit_price_cents, category FROM invoice_lines WHERE invoice_id = $1",
      [invoiceId],
    );

    // Tax: changes when tax law changes.
    let netCents = 0;
    let taxCents = 0;
    for (const line of lines) {
      const lineNet = line.quantity * line.unit_price_cents;
      netCents += lineNet;
      let rate = 0;
      if (invoice.country === "DE") rate = line.category === "reduced" ? 0.07 : line.category === "exempt" ? 0 : 0.19;
      if (invoice.country === "FR") rate = line.category === "reduced" ? 0.055 : line.category === "exempt" ? 0 : 0.2;
      taxCents += Math.round(lineNet * rate);
    }

    // Presentation: changes when finance wants a new layout.
    const money = (cents: number) => (cents / 100).toFixed(2);
    if (format === "csv") {
      const rows = lines.map((l) => `${l.description},${l.quantity},${money(l.unit_price_cents)}`);
      return ["description,quantity,unit_price", ...rows, `TOTAL,,${money(netCents + taxCents)}`].join("\n");
    }
    return `<h1>Invoice ${invoice.id}</h1><p>${invoice.customer_name}</p>` +
      `<p>Net ${money(netCents)} Tax ${money(taxCents)} Total ${money(netCents + taxCents)}</p>`;
  }
}
```

तीन प्रश्न पूछें। एक column का नाम बदलना पहले block को छूता है। France में एक नई कम-दर श्रेणी दूसरे को छूती है। एक PDF export का अनुरोध तीसरे को छूता है। तीनों एक ही method में उतरते हैं, इसलिए तीनों समीक्षाओं को इसका सब कुछ पढ़ना होगा, और एक tax परीक्षण को एक नकली database चाहिए।

refactoring method को एक स्पष्ट मध्यवर्ती data संरचना के साथ एक pipeline (load, price, render) में बदलने के लिए [चरण को विभाजित करें](../चरण-को-विभाजित-करें/) लागू करती है, फिर हर चरण को अपना घर देने के लिए [क्लास निकालें](../क्लास-निकालें/)।

```typescript
// Domain model shared by the phases.
export type TaxCategory = "standard" | "reduced" | "exempt";
export interface InvoiceLine { description: string; quantity: number; unitPriceCents: number; category: TaxCategory }
export interface Invoice { id: string; customerName: string; country: string; issuedAt: Date; lines: InvoiceLine[] }
export interface PricedInvoice { invoice: Invoice; netCents: number; taxCents: number; totalCents: number }

// Phase 1: persistence. Only schema changes come here.
export class InvoiceRepository {
  constructor(private readonly db: Db) {}

  async findById(id: string): Promise<Invoice> {
    const [row] = await this.db.query<InvoiceRow>(
      "SELECT id, customer_name, country, issued_at FROM invoices WHERE id = $1",
      [id],
    );
    if (!row) throw new Error(`Invoice ${id} not found`);
    const lines = await this.db.query<LineRow>(
      "SELECT description, quantity, unit_price_cents, category FROM invoice_lines WHERE invoice_id = $1",
      [id],
    );
    return {
      id: row.id,
      customerName: row.customer_name,
      country: row.country,
      issuedAt: new Date(row.issued_at),
      lines: lines.map((l) => ({
        description: l.description,
        quantity: l.quantity,
        unitPriceCents: l.unit_price_cents,
        category: l.category,
      })),
    };
  }
}

// Phase 2: tax rules. Pure, so tests need no database.
const VAT_RATES: Record<string, Record<TaxCategory, number>> = {
  DE: { standard: 0.19, reduced: 0.07, exempt: 0 },
  FR: { standard: 0.2, reduced: 0.055, exempt: 0 },
};

export function priceInvoice(invoice: Invoice): PricedInvoice {
  const rates = VAT_RATES[invoice.country];
  let netCents = 0;
  let taxCents = 0;
  for (const line of invoice.lines) {
    const lineNet = line.quantity * line.unitPriceCents;
    netCents += lineNet;
    taxCents += Math.round(lineNet * (rates?.[line.category] ?? 0));
  }
  return { invoice, netCents, taxCents, totalCents: netCents + taxCents };
}

// Phase 3: presentation. One renderer per format.
export interface InvoiceRenderer { render(priced: PricedInvoice): string }
const money = (cents: number) => (cents / 100).toFixed(2);

export const htmlRenderer: InvoiceRenderer = {
  render: ({ invoice, netCents, taxCents, totalCents }) =>
    `<h1>Invoice ${invoice.id}</h1><p>${invoice.customerName}</p>` +
    `<p>Net ${money(netCents)} Tax ${money(taxCents)} Total ${money(totalCents)}</p>`,
};

export const csvRenderer: InvoiceRenderer = {
  render: ({ invoice, totalCents }) =>
    [
      "description,quantity,unit_price",
      ...invoice.lines.map((l) => `${l.description},${l.quantity},${money(l.unitPriceCents)}`),
      `TOTAL,,${money(totalCents)}`,
    ].join("\n"),
};

// The orchestrator is now three lines that read like the business process.
export class InvoiceService {
  constructor(private readonly repository: InvoiceRepository) {}

  async renderInvoice(invoiceId: string, renderer: InvoiceRenderer): Promise<string> {
    const invoice = await this.repository.findById(invoiceId);
    return renderer.render(priceInvoice(invoice));
  }
}

// Usage
declare const db: Db;
const service = new InvoiceService(new InvoiceRepository(db));
const csv = await service.renderInvoice("INV-2026-0042", csvRenderer);
console.log(csv);
```

अब column का नाम बदलना केवल `InvoiceRepository` को छूता है, नई French दर केवल `VAT_RATES` को छूती है, और एक PDF export मौजूदा कोड में बिना संपादन के एक नया `InvoiceRenderer` है। tax नियमों का परीक्षण एक सादे object literal के साथ किया जा सकता है। ध्यान दें कि refactored कोड लंबा है। यह सामान्य है: आपने हर भविष्य के बदलाव को छोटा और सुरक्षित बनाने के लिए संरचना की कुछ पंक्तियों का भुगतान किया।

## मददगार रीफ़ैक्टरिंग

- [चरण को विभाजित करें](../चरण-को-विभाजित-करें/): जब चिंताएँ अनुक्रम में होती हैं (input पढ़ें, गणना करें, output उत्पन्न करें), तो कोड को एक मध्यवर्ती data संरचना से जुड़े चरणों में विभाजित करें। यह अक्सर पहली चाल है, क्योंकि यह अभी classes पर निर्णय लिए बिना चिंताओं को अलग करती है।
- [क्लास निकालें](../क्लास-निकालें/): जब चिंताएँ अनुक्रमिक के बजाय गुँथी हैं, तो संबंधित fields और methods के हर समूह को अपनी class में ले जाएँ।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): पहले लंबे methods को नामित टुकड़ों में तोड़ें, ताकि व्यवहार के समूह आपके उन्हें ले जाने से पहले दिखें।
- [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/): एक बार एक अलग घर मौजूद हो, हर function को उस module में ले जाएँ जिसकी चिंता की यह सेवा करता है।
- [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/): अगर निकाले गए functions data साझा करते हैं, तो उन्हें एक नई class में उस data के चारों ओर इकट्ठा करें।

एक व्यावहारिक क्रम: functions तब तक निकालें जब तक हर एक एक अकेली चिंता की सेवा न करे, हर function को उस कारण से tag करें जिससे यह बदलेगा, फिर उन tags के साथ विभाजित करें या ले जाएँ। हर छोटे चरण के बाद commit करें और परीक्षण चलाएँ।

## कब उपयोग करें

ये वे स्थितियाँ हैं जहाँ smell सहना एक उचित विकल्प है।

- मॉड्यूल नया है और चिंताएँ अभी स्थिर नहीं हुई हैं। बहुत जल्दी विभाजित करना सीमाओं को ग़लत स्थान पर खींच सकता है; दो या तीन वास्तविक बदलाव देखने तक प्रतीक्षा करना सच्ची सीमाएँ प्रकट करता है।
- मॉड्यूल एक बैठक में पढ़ने के लिए पर्याप्त छोटा है, और “अलग कारण” शायद ही कभी होते हैं। एक 60-पंक्ति स्क्रिप्ट जो एक फ़ाइल पढ़ती है, एक कॉलम का योग करती है, और एक पंक्ति प्रिंट करती है उसे तीन क्लास की ज़रूरत नहीं।
- कोड एक फेंकने योग्य प्रोटोटाइप, एक बार की माइग्रेशन स्क्रिप्ट, या एक स्पाइक है जो हटा दिया जाएगा।
- चिंताएँ व्यवहार में हमेशा एक साथ बदलती हैं। अगर हर स्कीमा बदलाव रेंडरिंग को भी बदलता है, तो वे आख़िरकार एक चिंता हो सकती हैं, और उन्हें विभाजित करना इसके बजाय [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) बनाएगा।

## कब उपयोग न करें

ये वे स्थितियाँ हैं जहाँ आपको smell के साथ जीने के बजाय इसे ठीक करना चाहिए।

- अलग टीमें या हितधारक एक ही module में बदलावों का अनुरोध करते हैं, और उनका काम समीक्षाओं या merges में टकराता है।
- आप दूसरों को set up किए बिना एक चिंता का परीक्षण नहीं कर सकते, और परिणामस्वरूप परीक्षण suite धीमा या flaky हो रहा है।
- एक हाल का bug एक चिंता में बदलाव से दूसरे को तोड़ने से आया, क्योंकि उन्होंने एक variable या helper साझा किया।
- आपको एक चिंता का कहीं और पुन: उपयोग करने की ज़रूरत है (उदाहरण के लिए एक quoting tool में tax नियम) और नहीं कर सकते, क्योंकि यह persistence या प्रस्तुति के साथ उलझा है।
- module एक hotspot है: यह अपने पड़ोसियों से कहीं अधिक बार बदलता है, इसलिए इसकी संरचना में हर सुधार बार-बार लाभ देता है।

## संबंधित पैटर्न

- [शॉटगन सर्जरी](../शॉटगन-सर्जरी/): दर्पण छवि। Divergent Change कई कारणों से बदला गया एक module है; Shotgun Surgery कई modules में बदलावों के लिए मजबूर करने वाला एक कारण है। एक को ठीक करने के लिए अति-विभाजन दूसरे का कारण बन सकता है।
- [बड़ी क्लास](../बड़ी-क्लास/): अक्सर वही module जिसे बदलाव इतिहास के बजाय आकार के ज़रिए देखा गया। एक बड़ी class आमतौर पर Divergent Change से पीड़ित होती है, लेकिन एक छोटी class भी हो सकती है।
- [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/): सड़क के अंत में anti-pattern, जहाँ एक object लगभग सब कुछ जानता और करता है।
- [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/): वह design सिद्धांत जिसका यह smell उल्लंघन करता है।
- [सामान्य क्लोज़र सिद्धांत](../सामान्य-क्लोज़र-सिद्धांत/): उसी विचार का package-स्तरीय संस्करण: जो एक ही कारण से बदलता है उसे एक साथ समूहित करें।
- [हाई कोहेज़न](../हाई-कोहेज़न/): वह गुण जिसे आप इस smell को हटाने पर बहाल करते हैं।
- [चरण को विभाजित करें](../चरण-को-विभाजित-करें/) और [क्लास निकालें](../क्लास-निकालें/): दो मुख्य refactorings जो इसे हल करती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, Kent Beck के योगदान के साथ, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code”। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ, *Refactoring: Improving the Design of Existing Code*, Addison-Wesley, 1999। पहला संस्करण, जहाँ smell प्रस्तुत किया गया।
- Martin Fowler, refactorings का online catalog। <https://refactoring.com/catalog/>
- Robert C. Martin, “The Single Responsibility Principle”, The Clean Code Blog, 2014। <https://blog.cleancoder.com/uncle-bob/2014/05/08/SingleReponsibilityPrinciple.html>
- David L. Parnas, “On the Criteria to Be Used in Decomposing Systems into Modules”, *Communications of the ACM*, 15(12), 1972। <https://doi.org/10.1145/361598.361623>
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003। <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Mika Mäntylä, Jari Vanhanen, और Casper Lassenius, “A Taxonomy and an Initial Empirical Study of Bad Smells in Code”, Proceedings of the International Conference on Software Maintenance (ICSM), IEEE, 2003। <https://doi.org/10.1109/ICSM.2003.1235447>
- Adam Tornhill, *Your Code as a Crime Scene*, Pragmatic Bookshelf, 2015। दिखाता है कि version control इतिहास में बदलाव hotspots और बदलाव coupling कैसे खोजें।
- Wikipedia, “Code smell”। <https://en.wikipedia.org/wiki/Code_smell>
