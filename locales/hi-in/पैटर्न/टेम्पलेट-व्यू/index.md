---
title: टेम्पलेट व्यू
slug: टेम्पलेट-व्यू
category: enterprise-application
kind: pattern
summary: पेज को markers वाले एक स्थिर template के रूप में लिखकर आउटपुट render करें, जिन्हें पेज के अनुरोध पर गतिशील मानों से बदला जाता है।
aliases:
  - टेम्पलेट व्यू
  - सर्वर पेज
  - टेम्पलेट इंजन
  - Server Page
  - Template Engine
tags:
  - web
  - presentation
  - rendering
  - html
  - poeaa
related:
  - ट्रांसफ़ॉर्म-व्यू
  - टू-स्टेप-व्यू
  - फ़्रंट-कंट्रोलर
  - पेज-कंट्रोलर
  - मॉडल-व्यू-कंट्रोलर
  - सर्वर-साइड-रेंडरिंग
  - सरोकारों-का-पृथक्करण
---
# टेम्पलेट व्यू

## सारांश

Template View एक पेज को स्वयं पेज से शुरू करके render करता है: अधिकांशतः स्थिर markup, जिसमें वहाँ markers जड़े हैं जहाँ गतिशील मान जाते हैं। अनुरोध के समय एक template इंजन controller द्वारा तैयार एक model से markers भरता है। क्योंकि template आउटपुट जैसा दिखता है, डिज़ाइनर और डेवलपर उसे सीधे पढ़ और संपादित कर सकते हैं, यही कारण है कि लगभग हर सर्वर-rendered वेब फ़्रेमवर्क एक template इंजन के साथ आता है।

## अन्य नाम

सर्वर पेज (जैसे JSP, ASP, और PHP पेजों में), टेम्पलेट इंजन, या [web template system](https://en.wikipedia.org/wiki/Web_template_system)।

## उद्देश्य

एक पेज कैसा दिखता है इसे उसके डेटा की गणना करने वाले कोड से अलग करें, पेज को placeholders वाले markup के रूप में व्यक्त करके और render समय पर placeholders को एक तैयार model से भरकर।

## समस्या

एक इनवॉइसिंग एप्लिकेशन ग्राहकों को एक HTML इनवॉइस ईमेल करता है और वही इनवॉइस स्क्रीन पर दिखाता है। पहला संस्करण HTML को कोड में बनाता है: एक फ़ंक्शन strings जोड़ता है, लाइन आइटम पर loop करता है, मुद्रा फ़ॉर्मेट करता है, और बंद करने वाले tags जोड़ता है। यह तब तक काम करता है जब तक डिज़ाइन टीम एक नया layout नहीं माँगती। हर बदलाव, यहाँ तक कि कर पंक्ति को हिलाना भी, का मतलब है TypeScript संपादित करना, 200-पंक्ति के एक फ़ंक्शन में सही `+` खोजना, और उम्मीद करना कि tags अब भी संतुलित हैं।

फिर एक बग रिपोर्ट आती है। एक ग्राहक ने अपनी कंपनी का नाम `<script>alert(1)</script> Ltd` रखा, और इनवॉइस पेज ने script चला दी। किसी ने दर्जनों में से एक फ़ील्ड को escape करना भुला दिया। यह एक [cross-site scripting](https://en.wikipedia.org/wiki/Cross-site_scripting) (XSS) छेद है, और string-बनाने वाला कोड इसे बनाना आसान और पहचानना कठिन बनाता है।

टीम जो चाहती है वह है पेज को एक पेज के रूप में देखना: एक फ़ाइल जो उस HTML जैसी पढ़ती है जो वह पैदा करती है, जहाँ गतिशील हिस्से स्पष्ट हैं, जहाँ escaping डिफ़ॉल्ट रूप से होती है, और जहाँ एक डिज़ाइनर बिज़नेस कोड छुए बिना layout समायोजित कर सकता है।

## संदर्भ और प्रभावी कारक

- **पेज अधिकांशतः स्थिर हैं।** एक इनवॉइस की संरचना और स्टाइलिंग उस पर की संख्याओं की तुलना में शायद ही कभी बदलती है।
- **अलग लोग अलग हिस्सों के मालिक हैं।** डिज़ाइनर markup और styles के मालिक हैं; डेवलपर डेटा और लॉजिक के।
- **गतिशील हिस्सों को लॉजिक चाहिए।** लाइन आइटम पर loops, वैकल्पिक छूटों के लिए शर्तें, और पैसे और तिथियों का फ़ॉर्मेटिंग कहीं रहना चाहिए।
- **templates में लॉजिक फैलता है।** हर template भाषा पेज में वास्तविक कोड लिखना संभव बनाती है, और समय के साथ वह कोड जमा होता है जब तक template एक प्रोग्राम न बन जाए।
- **डिफ़ॉल्ट रूप से सुरक्षा।** उपयोगकर्ताओं से आए मानों को आउटपुट context (HTML टेक्स्ट, attributes, URLs) के लिए escape करना होगा, और escaping याददाश्त पर निर्भर नहीं होनी चाहिए।
- **टूलिंग मायने रखती है।** editors, linters, और previews सबसे अच्छा काम करते हैं जब template अंतिम आउटपुट जैसा दिखता है।

## समाधान

हर पेज को एक template के रूप में लिखें: गतिशील सामग्री के लिए markers वाला स्थिर markup। markers सरल प्रतिस्थापन (`{{ customer.name }}`), शर्तें, और loops हो सकते हैं। एक template इंजन template को parse करता है और, अनुरोध के समय, controller द्वारा दिए गए एक model के विरुद्ध markers का मूल्यांकन करता है।

Fowler की मुख्य सलाह है template को जितना संभव हो उतना मूर्ख रखना और लॉजिक को एक **helper ऑब्जेक्ट** में धकेलना। template helper से सरल प्रश्न पूछता है (“क्या इनवॉइस अतिदेय है?”, “फ़ॉर्मेट किया कुल क्या है?”) और कभी स्वयं कुछ गणना नहीं करता। यह template को गैर-प्रोग्रामरों के लिए पठनीय और लॉजिक को टेस्ट योग्य रखता है।

प्रतिभागी हैं:

- **Template**: जड़े markers वाला पेज।
- **Template इंजन**: template parse करता है, markers का मूल्यांकन करता है, आउटपुट escape करता है, और परिणाम पैदा करता है।
- **Model या view model**: वह डेटा जो controller पेज के लिए तैयार करता है।
- **Helper**: एक ऑब्जेक्ट जो model को लपेटता है और प्रस्तुति-तैयार मान और सरल predicates उजागर करता है।
- **Controller**: template चुनता है और model बनाता है; [फ़्रंट कंट्रोलर](../फ़्रंट-कंट्रोलर/) और [पेज कंट्रोलर](../पेज-कंट्रोलर/) देखें।

परिभाषित करने वाला विकल्प render की दिशा है। Template View में, **आउटपुट प्रक्रिया चलाता है**: आप template पर चलते हैं और जहाँ markers माँगते हैं वहाँ डेटा खींचते हैं। इसका भाई, [ट्रांसफ़ॉर्म व्यू](../ट्रांसफ़ॉर्म-व्यू/), उल्टा है: आप **इनपुट डेटा** पर चलते हैं और मिलने वाले हर तत्व के लिए आउटपुट उत्सर्जित करते हैं। जब आपको किसी के भी ऊपर एक साइटव्यापी रूप चाहिए, तो [टू स्टेप व्यू](../टू-स्टेप-व्यू/) जोड़ें।

## संरचना

```mermaid
flowchart LR
    C[Controller] -->|builds| M[Model]
    C -->|selects| T[Template]
    M --> H[Helper]
    T --> E[Template engine]
    H --> E
    E -->|escaped HTML| R[Response]
```

controller डोमेन डेटा लोड करता है और उसे एक helper में लपेटता है। यह नाम से एक template चुनता है और दोनों इंजन को सौंपता है। इंजन template पर ऊपर से नीचे चलता है, स्थिर markup कॉपी करता है और हर चिह्नित मान के लिए helper से पूछता है, लिखने से पहले हर एक को escape करते हुए। template कभी सीधे डेटाबेस या डोमेन मॉडल तक नहीं पहुँचता।

## उदाहरण

आधुनिक TypeScript tagged template literals का उपयोग करके एक अलग template भाषा के बिना Template View व्यक्त कर सकता है। नीचे का `html` tag हर interpolated मान को escape करता है जब तक वह पहले से सुरक्षित HTML के रूप में चिह्नित न हो, इसलिए डिफ़ॉल्ट सुरक्षित विकल्प है।

```typescript
class SafeHtml {
  constructor(readonly value: string) {}
  toString(): string {
    return this.value;
  }
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

type Interpolation = string | number | SafeHtml | null | undefined | false | Interpolation[];

function render(value: Interpolation): string {
  if (value === null || value === undefined || value === false) return "";
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(render).join("");
  return escapeHtml(String(value));
}

export function html(strings: TemplateStringsArray, ...values: Interpolation[]): SafeHtml {
  let out = strings[0];
  values.forEach((value, i) => {
    out += render(value) + strings[i + 1];
  });
  return new SafeHtml(out);
}
```

helper डोमेन डेटा को ठीक उसमें बदलता है जो पेज को चाहिए: फ़ॉर्मेट की strings और हाँ-या-ना उत्तर। यह वह सारा लॉजिक रखता है जो अन्यथा template में रिस जाता।

```typescript
interface Invoice {
  number: string;
  customerName: string;
  issuedOn: Date;
  dueOn: Date;
  currency: string;
  lines: { description: string; quantity: number; unitPriceCents: number }[];
  discountCents: number;
  taxRate: number; // 0.2 for 20%
  paidOn?: Date;
}

class InvoiceHelper {
  private readonly money: Intl.NumberFormat;
  private readonly date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

  constructor(private readonly invoice: Invoice, private readonly today: Date) {
    this.money = new Intl.NumberFormat("en-US", { style: "currency", currency: invoice.currency });
  }

  get number() { return this.invoice.number; }
  get customerName() { return this.invoice.customerName; }
  get issuedOn() { return this.date.format(this.invoice.issuedOn); }
  get dueOn() { return this.date.format(this.invoice.dueOn); }

  get lines() {
    return this.invoice.lines.map((l) => ({
      description: l.description,
      quantity: l.quantity,
      unitPrice: this.formatCents(l.unitPriceCents),
      amount: this.formatCents(l.quantity * l.unitPriceCents),
    }));
  }

  private get subtotalCents() {
    return this.invoice.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
  private get taxCents() {
    return Math.round((this.subtotalCents - this.invoice.discountCents) * this.invoice.taxRate);
  }

  get hasDiscount() { return this.invoice.discountCents > 0; }
  get subtotal() { return this.formatCents(this.subtotalCents); }
  get discount() { return this.formatCents(-this.invoice.discountCents); }
  get tax() { return this.formatCents(this.taxCents); }
  get total() { return this.formatCents(this.subtotalCents - this.invoice.discountCents + this.taxCents); }
  get isPaid() { return this.invoice.paidOn !== undefined; }
  get isOverdue() { return !this.isPaid && this.today > this.invoice.dueOn; }

  private formatCents(cents: number) {
    return this.money.format(cents / 100);
  }
}
```

template अब पेज जैसा पढ़ता है। इसमें केवल प्रतिस्थापन, एक loop, और helper predicates पर शर्तें हैं।

```typescript
export const invoiceTemplate = (h: InvoiceHelper) => html`
  <article class="invoice">
    <header>
      <h1>Invoice ${h.number}</h1>
      <p>Billed to ${h.customerName}</p>
      <p>Issued ${h.issuedOn}, due ${h.dueOn}</p>
      ${h.isOverdue && html`<p class="badge badge-overdue">Overdue</p>`}
      ${h.isPaid && html`<p class="badge badge-paid">Paid</p>`}
    </header>
    <table>
      <thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead>
      <tbody>
        ${h.lines.map((line) => html`
          <tr><td>${line.description}</td><td>${line.quantity}</td><td>${line.unitPrice}</td><td>${line.amount}</td></tr>
        `)}
      </tbody>
    </table>
    <dl class="totals">
      <dt>Subtotal</dt><dd>${h.subtotal}</dd>
      ${h.hasDiscount && html`<dt>Discount</dt><dd>${h.discount}</dd>`}
      <dt>Tax</dt><dd>${h.tax}</dd>
      <dt>Total</dt><dd>${h.total}</dd>
    </dl>
  </article>`;

// In a page controller:
declare function loadInvoice(id: string): Promise<Invoice>;

export async function showInvoice(invoiceId: string): Promise<string> {
  const invoice = await loadInvoice(invoiceId);
  return invoiceTemplate(new InvoiceHelper(invoice, new Date())).toString();
}
```

`<script>alert(1)</script> Ltd` नाम का ग्राहक अब हानिरहित टेक्स्ट के रूप में render होता है, क्योंकि हर मान `escapeHtml` से गुज़रता है जब तक वह स्वयं `html` tag द्वारा पैदा किया गया एक `SafeHtml` न हो। helper सादे assertions (`expect(helper.total).toBe("$123.00")`) से टेस्ट योग्य है, और template में एक snapshot से परे unit-test करने लायक कुछ नहीं बचा।

वही संरचना Handlebars, Jinja, Razor, या ERB जैसी एक समर्पित template भाषा के साथ बिना बदलाव लागू होती है: template में markers हैं, helper या view model सोचता है, और इंजन डिफ़ॉल्ट रूप से escape करता है।

## कब उपयोग करें

- सर्वर-rendered HTML पेज, ईमेल, या दस्तावेज़ जिनकी संरचना अधिकांशतः निश्चित है और जिनकी सामग्री भिन्न होती है।
- टीमें जहाँ डिज़ाइनरों या सामग्री संपादकों को एप्लिकेशन लॉजिक छुए बिना markup बदलना है।
- आप चाहते हैं कि एक पेज का सोर्स उसके आउटपुट जैसा दिखे, ताकि editors, previews, और कोड समीक्षा सीधे हों।
- एक निश्चित आकार से HTML के अलावा टेक्स्ट फ़ॉर्मेट पैदा करना, जैसे कॉन्फ़िगरेशन फ़ाइलें, SQL migration scaffolds, या सादे-टेक्स्ट ईमेल।
- कोई भी स्थिति जहाँ आपके फ़्रेमवर्क की डिफ़ॉल्ट rendering एक template इंजन है; इसे इच्छानुसार उपयोग करना इससे लड़ने से बेहतर है।

## कब उपयोग न करें

- आउटपुट की संरचना इनपुट की संरचना से चलती है, उदाहरण के लिए एक मनमाने दस्तावेज़ ट्री या एक सामग्री मॉडल को render करना जिसके तत्व टाइप भिन्न होते हैं। [ट्रांसफ़ॉर्म व्यू](../ट्रांसफ़ॉर्म-व्यू/) उसे अधिक स्वाभाविक रूप से संभालता है।
- आपको कई पेजों पर एक वैश्विक रूप लागू करना है और उसे हर tenant या डिवाइस के लिए बदलना है। [टू स्टेप व्यू](../टू-स्टेप-व्यू/) उपयोग करें, संभवतः हर क़दम के लिए templates के साथ।
- अत्यधिक इंटरैक्टिव क्लाइंट-पक्ष इंटरफ़ेस, जहाँ स्टेट बदलाव पर फिर से render करने वाला एक component फ़्रेमवर्क एक-बार के templates से बेहतर फ़िट है।
- जब templates पहले से प्रोग्राम बन चुके हैं, डेटाबेस कॉल, बिज़नेस नियमों, और नेस्टेड शर्तों के साथ। अधिक templates जोड़ने से मदद नहीं मिलेगी; पहले लॉजिक को helpers और डोमेन में ले जाएँ।
- एक API के लिए JSON जैसा मशीन-पठनीय आउटपुट। टेक्स्ट को template करने के बजाय डेटा संरचनाओं को सीधे serialize करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| template आउटपुट जैसा दिखता है, इसलिए पढ़ना और संपादित करना आसान है | template भाषाएँ लॉजिक जड़ना आसान बनाती हैं, और लॉजिक जमा होता है |
| डिज़ाइनर और डेवलपर अलग फ़ाइलों पर काम कर सकते हैं | templates को unit-test करना कठिन है; बग render समय पर दिखते हैं |
| परिपक्व इंजन डिफ़ॉल्ट रूप से context-जागरूक escaping देते हैं | हर इंजन की अपनी syntax, विचित्रताएँ, और सीखने का वक्र है |
| अधिकांशतः स्थिर पेजों के आम मामले को बनाने में तेज़ | दोहराए layout टुकड़े templates के बीच कॉपी होने की प्रवृत्ति रखते हैं जब तक आप एक layout क़दम न जोड़ें |
| किसी भी controller शैली के साथ काम करता है | templates में त्रुटियाँ अक्सर देर से पकड़ी जाती हैं, जब तक इंजन type-checked न हो |

केंद्रीय तनाव अभिव्यंजकता और अनुशासन के बीच है। वास्तविक पेज संभालने के लिए पर्याप्त शक्तिशाली एक template भाषा बिज़नेस लॉजिक रखने के लिए भी पर्याप्त शक्तिशाली है, और template में “बस एक और शर्त” लिखने की सुविधा निरंतर है। पैटर्न तब काम करता है जब आप template को एक स्मार्ट helper की एक मूर्ख rendering मानते हैं: helper सामान्य, परखा हुआ कोड है, और template सादे markup के क़रीब रहता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **डिफ़ॉल्ट रूप से escape करें।** एक ऐसा इंजन चुनें जो सभी आउटपुट escape करे जब तक स्पष्ट रूप से मना न किया जाए, और कोड समीक्षा में हर “raw” या “unescaped” marker की समीक्षा करें।
- **context के लिए escape करें।** एक HTML attribute, एक URL, एक script, या CSS के अंदर के टेक्स्ट को हर एक को अलग escaping चाहिए। context-जागरूक escaping वाले इंजन प्राथमिकता देने लायक हैं।
- **helpers या view models उपयोग करें।** Fowler एक helper ऑब्जेक्ट की सिफ़ारिश करते हैं; Model-View-ViewModel उसी विचार को एक view model कहता है। किसी भी तरह, template पूछता है, helper उत्तर देता है।
- **type-checked templates को प्राथमिकता दें।** JSX, TSX, टाइप्ड template literals, और कुछ compiled इंजन ग़लत वर्तनी वाले फ़ील्ड को production के बजाय build समय पर पकड़ते हैं।
- **दोहराव के लिए partials उपयोग करें।** साझा टुकड़े, जैसे एक पता खंड, partial templates में आते हैं; साझा पेज layout एक [टू स्टेप व्यू](../टू-स्टेप-व्यू/) या layout सुविधा में आता है।
- **helper को टेस्ट करें, template का snapshot लें।** अधिकांश लॉजिक helper में बैठता है; कुछ rendering snapshots आकस्मिक markup बदलाव पकड़ते हैं।

## ज्ञात उपयोग

- JavaServer Pages (JSP), classic Active Server Pages (ASP), और PHP पैटर्न के मूल सर्वर-पेज रूप हैं।
- इसी परिवार के दूसरे टेम्पलेट इंजन हैं: ASP.NET Core में Razor, Ruby on Rails में ERB, Python वेब फ़्रेमवर्क में Jinja, Laravel में Blade, और Spring एप्लिकेशन में Thymeleaf।
- Mustache और Handlebars “logic-less” इंजन हैं जो जानबूझकर सीमित करते हैं कि templates क्या कर सकते हैं, helper अनुशासन लागू करते हुए।
- React में JSX, सर्वर-पक्ष rendering के लिए उपयोग किया गया, host भाषा में जड़ा एक template view है जिसमें डिफ़ॉल्ट रूप से type checking और escaping है।

## संबंधित पैटर्न

- [ट्रांसफ़ॉर्म व्यू](../ट्रांसफ़ॉर्म-व्यू/): वह विकल्प जो आउटपुट template के बजाय इनपुट डेटा पर चलता है।
- [टू स्टेप व्यू](../टू-स्टेप-व्यू/): साइटव्यापी layout के लिए एक दूसरा rendering क़दम जोड़ता है; हर क़दम एक template view हो सकता है।
- [फ़्रंट कंट्रोलर](../फ़्रंट-कंट्रोलर/): model और template विकल्प का एक आम स्रोत।
- [पेज कंट्रोलर](../पेज-कंट्रोलर/): अक्सर हर पेज के लिए एक template के साथ जोड़ा जाता है।
- [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/): Template View सर्वर-पक्ष MVC में “view” का एक आम कार्यान्वयन है।
- [सर्वर-साइड रेंडरिंग](../सर्वर-साइड-रेंडरिंग/): सर्वर पर HTML पैदा करने का व्यापक अभ्यास, अक्सर templates के साथ।
- [सरोकारों का पृथक्करण](../सरोकारों-का-पृथक्करण/): वह सिद्धांत जिसे helper अनुशासन लागू करता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, अध्याय 14, “Web Presentation Patterns”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Template View”, PoEAA कैटलॉग। <https://martinfowler.com/eaaCatalog/templateView.html>
- Terence Parr, “Enforcing Strict Model-View Separation in Template Engines”, Proceedings of the 13th International World Wide Web Conference (WWW 2004), ACM, 2004।
- Microsoft, “Layout in ASP.NET Core” (Razor views और layouts)। <https://learn.microsoft.com/en-us/aspnet/core/mvc/views/layout>
- Ruby on Rails Guides, “Layouts and Rendering in Rails”। <https://guides.rubyonrails.org/layouts_and_rendering.html>
- Mustache, “Logic-less templates”। <https://mustache.github.io/>
- Pallets Projects, Jinja दस्तावेज़ीकरण। <https://jinja.palletsprojects.com/>
- OWASP, “Cross Site Scripting Prevention Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html>
- Wikipedia, “Web template system”। <https://en.wikipedia.org/wiki/Web_template_system>
