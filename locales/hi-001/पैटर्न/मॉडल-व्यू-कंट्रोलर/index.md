---
title: मॉडल-व्यू-कंट्रोलर
slug: मॉडल-व्यू-कंट्रोलर
category: user-interface
kind: pattern
summary: एक interactive application को एक model में बाँटें जो डेटा और नियम रखता है, views जो इसे प्रदर्शित करते हैं, और controllers जो उपयोगकर्ता इनपुट को model पर संक्रियाओं में बदलते हैं।
aliases:
  - मॉडल-व्यू-कंट्रोलर
  - एमवीसी
  - Model-View-Controller
  - MVC
tags:
  - user-interface
  - separation-of-concerns
  - presentation
  - smalltalk
related:
  - मॉडल-व्यू-प्रेज़ेंटर
  - मॉडल-व्यू-व्यूमॉडल
  - मॉडल-व्यू-अपडेट
  - ऑब्ज़र्वर
  - फ़्रंट-कंट्रोलर
  - पेज-कंट्रोलर
  - प्रेज़ेंटेशन-एब्स्ट्रैक्शन-कंट्रोल
  - सरोकारों-का-पृथक्करण
---
# मॉडल-व्यू-कंट्रोलर

## सारांश

Model-View-Controller (MVC) एक interactive प्रोग्राम को तीन भूमिकाओं में बाँटता है। model domain डेटा और नियम रखता है और screens के बारे में कुछ नहीं जानता। views model को render करते हैं और इसके बदलने पर ताज़ा होते हैं। controllers उपयोगकर्ता इनपुट प्राप्त करते हैं और इसे model पर संक्रियाओं में अनुवादित करते हैं। परिणाम यह है कि आप बदल सकते हैं कि कुछ कैसा दिखता है, या इसे देखने का एक दूसरा तरीक़ा जोड़ सकते हैं, नीचे के नियमों को छुए बिना।

## अन्य नाम

एमवीसी (MVC)। server पक्ष पर, अनुरोध-प्रबंधन रूपांतर को अक्सर “Web MVC” या “Model 2” कहा जाता है, दूसरी JavaServer Pages architecture के नाम पर जिसने इसे लोकप्रिय बनाया।

## उद्देश्य

domain तर्क को प्रस्तुति से स्वतंत्र रखें, ताकि कई views एक ही डेटा को सुसंगत रूप से दिखा सकें, उपयोगकर्ता interface नियमों को फिर से लिखे बिना बदल सके, और नियम एक screen के बिना परखे जा सकें।

## समस्या

एक warehouse inventory उपकरण की कल्पना करें। एक stock screen हर product की उपलब्ध मात्रा दिखाती है, जब कुछ भी अपने reorder बिंदु से नीचे गिरता है तो एक low-stock banner दिखता है, और एक sidebar warehouse का कुल मूल्य दिखाता है। एक clerk एक field में टाइप करके या एक barcode scan करके मात्रा समायोजित कर सकता है।

पहला संस्करण सब कुछ प्रति screen एक class में रखता है। “Adjust” बटन का click handler text box parse करता है, जाँचता है कि परिणाम ऋणात्मक नहीं, एक array अद्यतन करता है, कुल की फिर से गणना करता है, तय करता है कि banner दिखाना है या नहीं, और पृष्ठ के तीन हिस्से फिर से लिखता है। barcode handler उस तर्क का आधा हिस्सा, थोड़ा अलग ढंग से, कॉपी करता है। जब कोई एक दूसरी window जोड़ता है जो उन्हीं products को एक chart के रूप में दिखाती है, तो उसकी array की अपनी प्रति होती है, और पहले समायोजन के बाद दोनों windows असहमत होती हैं।

तीन समस्याएँ आपस में उलझी हैं। नियम (मात्राएँ ऋणात्मक नहीं हो सकतीं, low stock का मतलब reorder बिंदु से नीचे) event handlers के अंदर रहते हैं, इसलिए आप clicks का अनुकरण किए बिना उन्हें नहीं परख सकते। एक ही डेटा दिखाने वाली हर screen अपनी प्रति रखती है, इसलिए screens अलग भटकती हैं। और इनपुट प्रबंधन rendering से जुड़ा है, इसलिए एक नई इनपुट विधि (barcode scanner) जोड़ने का मतलब प्रदर्शन कोड छूना है।

## संदर्भ और प्रभावी कारक

- **domain नियम screens से अधिक जीते हैं।** reorder तर्क stock पृष्ठ के तीन पुनः डिज़ाइनों से बचेगा। इसे हर बार फिर से नहीं लिखा जाना चाहिए।
- **एक ही डेटा एक साथ कई जगहों पर दिखता है।** एक table, एक chart, और एक सारांश को हर बदलाव के बाद सहमत होना चाहिए, बिना manual syncing के।
- **इनपुट कई रूपों में आता है।** keyboard, mouse, scanner, और keyboard shortcuts सभी एक ही इरादा व्यक्त करते हैं (“मात्रा 12 पर सेट करें”)।
- **प्रस्तुति कोड परखना कठिन है।** जिस चीज़ को चलने के लिए एक वास्तविक window या browser चाहिए उसे परखना धीमा और नाज़ुक है, इसलिए आप वहाँ यथासंभव कम तर्क चाहते हैं।
- **तीन भूमिकाओं की लागत एक से अधिक है।** एक अकेले छोटे dialog के लिए, model, view, और controller में बाँटना कम लाभ के साथ files और परोक्षता जोड़ता है।

## समाधान

प्रोग्राम को दो रेखाओं के साथ अलग करें। पहली और सबसे महत्वपूर्ण रेखा model और हर प्रस्तुतिपरक चीज़ के बीच चलती है: यह उपयोगकर्ता interfaces पर लागू [सरोकारों का पृथक्करण](../सरोकारों-का-पृथक्करण/) है, और Martin Fowler इसे Separated Presentation कहते हैं। दूसरी रेखा output (views) और इनपुट (controllers) के बीच चलती है।

प्रतिभागी हैं:

- **Model**: domain objects और उनके नियम। यह संक्रियाएँ (`adjustQuantity`) और queries (`lowStockItems`) उजागर करता है, और [ऑब्ज़र्वर](../ऑब्ज़र्वर/) पैटर्न उपयोग करके subscribe करने वाले किसी को भी बदलावों की घोषणा करता है। इसके पास किसी view या controller प्रकार का कोई संदर्भ नहीं।
- **View**: model के किसी हिस्से को render करता है। यह model को subscribe करता है और सूचित होने पर स्वयं को फिर से बनाता है, जो कुछ भी इसे चाहिए सीधे model से पढ़ते हुए। कई views एक model को देख सकते हैं।
- **Controller**: एक view के लिए उपयोगकर्ता इशारे प्राप्त करता है, उनकी व्याख्या करता है, और model संक्रियाएँ बुलाता है। यह कुछ भी फिर से नहीं बनाता; बदलाव सूचना इसका ध्यान रखती है।

महत्वपूर्ण गुण प्रवाह है। इनपुट controller में जाता है, controller model बदलता है, model हर view को सूचित करता है, और हर view ताज़ा डेटा खींचता है। कोई view दूसरे view को अद्यतन नहीं करता, और कोई controller “इसे sync में रखने” के लिए एक view के widgets को नहीं कुरेदता। यही कारण है कि एक ही products दिखाने वाली दो windows कभी असहमत नहीं हो सकतीं: किसी के पास अपनी प्रति नहीं।

यह पैटर्न 1979 में Xerox PARC में Trygve Reenskaug के साथ, [Smalltalk](https://en.wikipedia.org/wiki/Smalltalk) पर काम के दौरान उत्पन्न हुआ, और 1988 में Glenn Krasner और Stephen Pope द्वारा Smalltalk-80 के लिए विस्तार से वर्णित किया गया। उस मूल रूप में, हर view का अपना controller था, और controllers निम्न-स्तरीय mouse और keyboard events से निपटते थे। आधुनिक widget toolkits निम्न-स्तरीय events स्वयं संभालते हैं, यही कारण है कि [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/) जैसे बाद के पैटर्नों ने controller भूमिका को नया आकार दिया।

## संरचना

```mermaid
flowchart LR
    User((User)) -- gestures --> Controller
    Controller -- calls operations --> Model
    Model -- change notification --> View
    Model -- change notification --> ChartView[Second view]
    View -- reads state --> Model
    ChartView -- reads state --> Model
    View -- renders for --> User
```

उपयोगकर्ता एक view पर कार्य करता है; toolkit इशारे को उस view के controller तक route करता है। controller model पर एक संक्रिया बुलाता है। model स्वयं को अद्यतन करता है और अपने observers को सूचित करता है। हर view, उन views सहित जिनके बारे में controller ने कभी नहीं सुना, model को फिर से पढ़ता है और फिर से render करता है। निर्भरताएँ अंदर की ओर इशारा करती हैं: views और controllers model को जानते हैं, और model केवल listeners की एक अमूर्त सूची जानता है।

## उदाहरण

model stock स्तरों का स्वामी है, नियम लागू करता है, और listeners को सूचित करता है। इसे पता नहीं कि एक browser मौजूद है।

```typescript
export interface StockItem {
  readonly sku: string;
  readonly name: string;
  readonly quantity: number;
  readonly reorderPoint: number;
  readonly unitCostCents: number;
}

type Listener = () => void;

export class InventoryModel {
  private readonly items = new Map<string, StockItem>();
  private readonly listeners = new Set<Listener>();

  constructor(initial: StockItem[]) {
    for (const item of initial) this.items.set(item.sku, item);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  all(): StockItem[] {
    return [...this.items.values()];
  }

  lowStockItems(): StockItem[] {
    return this.all().filter((item) => item.quantity < item.reorderPoint);
  }

  totalValueCents(): number {
    return this.all().reduce((sum, item) => sum + item.quantity * item.unitCostCents, 0);
  }

  adjustQuantity(sku: string, delta: number): void {
    const item = this.items.get(sku);
    if (!item) throw new Error(`Unknown SKU ${sku}`);
    const quantity = item.quantity + delta;
    if (quantity < 0) throw new RangeError(`${item.name} cannot go below zero`);
    this.items.set(sku, { ...item, quantity });
    this.notify();
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }
}
```

दो स्वतंत्र views एक ही model का अवलोकन करते हैं। हर एक सूचित होने पर वह खींचता है जो इसे चाहिए।

```typescript
const formatMoney = (cents: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);

export class StockTableView {
  constructor(private readonly root: HTMLElement, private readonly model: InventoryModel) {
    model.subscribe(() => this.render());
    this.render();
  }

  render(): void {
    const rows = this.model.all().map((item) => {
      const low = item.quantity < item.reorderPoint ? " class=\"low\"" : "";
      return `<tr${low} data-sku="${item.sku}"><td>${item.name}</td><td>${item.quantity}</td>` +
        `<td><button data-delta="-1">-</button><button data-delta="1">+</button></td></tr>`;
    });
    this.root.innerHTML = `<table><tbody>${rows.join("")}</tbody></table>`;
  }
}

export class StockSummaryView {
  constructor(private readonly root: HTMLElement, private readonly model: InventoryModel) {
    model.subscribe(() => this.render());
    this.render();
  }

  render(): void {
    const low = this.model.lowStockItems();
    const banner = low.length > 0 ? `<p class="warning">${low.length} item(s) below reorder point</p>` : "";
    this.root.innerHTML = `${banner}<p>Total value: ${formatMoney(this.model.totalValueCents())}</p>`;
  }
}
```

controller इशारों (बटन clicks और barcode scans) की व्याख्या करता है और model बुलाता है। यह कभी render नहीं करता।

```typescript
export class StockController {
  constructor(
    private readonly model: InventoryModel,
    private readonly reportError: (message: string) => void,
  ) {}

  attachTo(tableRoot: HTMLElement): void {
    tableRoot.addEventListener("click", (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-delta]");
      const row = button?.closest<HTMLTableRowElement>("tr[data-sku]");
      if (!button || !row) return;
      this.adjust(row.dataset.sku!, Number(button.dataset.delta));
    });
  }

  onBarcodeScanned(sku: string, receivedCount: number): void {
    this.adjust(sku, receivedCount);
  }

  private adjust(sku: string, delta: number): void {
    try {
      this.model.adjustQuantity(sku, delta);
    } catch (error) {
      this.reportError(error instanceof Error ? error.message : String(error));
    }
  }
}

// Wiring it together
declare const scanner: { on(event: "scan", handler: (e: { sku: string; count: number }) => void): void };

const model = new InventoryModel([
  { sku: "WID-100", name: "Widget", quantity: 14, reorderPoint: 10, unitCostCents: 250 },
  { sku: "GAD-200", name: "Gadget", quantity: 3, reorderPoint: 5, unitCostCents: 1_800 },
]);
const table = document.querySelector<HTMLElement>("#stock-table")!;
new StockTableView(table, model);
new StockSummaryView(document.querySelector<HTMLElement>("#stock-summary")!, model);

const controller = new StockController(model, (message) => alert(message));
controller.attachTo(table);
scanner.on("scan", ({ sku, count }) => controller.onBarcodeScanned(sku, count));
```

ध्यान दें कि क्या अनुपस्थित है। barcode पथ कभी table या सारांश का उल्लेख नहीं करता, फिर भी दोनों ताज़ा होते हैं। नियम `InventoryModel` में बैठते हैं, जिसे आप सादे फ़ंक्शन कॉलों से परख सकते हैं। और एक तीसरे view, एक chart, को केवल एक नई class चाहिए होगी जो subscribe करे; कुछ भी मौजूदा नहीं बदलता।

## कब उपयोग करें

- कई views को एक ही डेटा दिखाना और सुसंगत रहना चाहिए (एक dataset का एक table, एक chart, और एक सारांश)।
- domain नियम इतने पर्याप्त हैं कि आप उन्हें एक उपयोगकर्ता interface के बिना परखना चाहते हैं।
- आप अपेक्षा करते हैं कि प्रस्तुति नियमों से अधिक बार बदलेगी, या एक से अधिक प्रस्तुति का समर्थन करेगी (उदाहरण के लिए desktop और web)।
- एक ही इरादा कई इनपुट चैनलों (pointer, keyboard, scanner, आवाज़) के ज़रिए आ सकता है।
- आप एक server-पक्ष web application बना रहे हैं, जहाँ Web MVC स्वाभाविक रूप से अनुरोध, controller action, model, और rendered template पर map होता है।

## कब उपयोग न करें

- एक छोटा, एकल-view dialog या script जहाँ तीनों भूमिकाओं में हर एक में कुछ पंक्तियाँ होंगी। एक सुव्यवस्थित घटक अधिक स्पष्ट है।
- आपका view तर्क पर्याप्त है और आपको इसे परखना है: मूल MVC स्वरूपण और “क्या यह बटन सक्षम है” जैसी state को views के अंदर छोड़ता है, जिन्हें परखना कठिन है। [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/), [पैसिव व्यू](../पैसिव-व्यू/), या [प्रेज़ेंटेशन मॉडल](../प्रेज़ेंटेशन-मॉडल/) को प्राथमिकता दें।
- आपका framework पहले से data binding या एक render-from-state मॉडल देता है। classic controllers थोपने के लिए इससे लड़ना औपचारिकता जोड़ता है; इसके बजाय [मॉडल-व्यू-व्यूमॉडल](../मॉडल-व्यू-व्यूमॉडल/) या [मॉडल-व्यू-अपडेट](../मॉडल-व्यू-अपडेट/) का पालन करें।
- model बहुत बार बदलता है और views को फिर से बनाना महँगा है। भोला “सबको सूचित करें, सब कुछ फिर से बनाएँ” धीमा हो सकता है; आपको सूक्ष्म सूचनाएँ या एक अलग अद्यतन रणनीति चाहिए होगी।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| domain नियम एक screen के बिना परखने योग्य हैं | views अभी भी प्रस्तुति तर्क रखते हैं जिसे परखना कठिन है |
| कई views स्वचालित रूप से सुसंगत रहते हैं | observer शृंखलाएँ यह ट्रेस करना कठिन बनाती हैं कि एक view क्यों फिर से बना |
| नए views या इनपुट चैनलों को model में कोई बदलाव नहीं चाहिए | तीन भूमिकाएँ सरल screens के लिए परोक्षता जोड़ती हैं |
| प्रस्तुति नियमों को छुए बिना फिर से डिज़ाइन की जा सकती है | शब्द अतिभारित है; “MVC” का Smalltalk, Cocoa, और web frameworks में अलग अर्थ है |
| developers के बीच काम बाँटने के लिए स्पष्ट शब्दावली | क्रमिक सूचनाएँ अनावश्यक या क्रम से बाहर फिर से बनने का कारण बन सकती हैं |

केंद्रीय तनाव असंबद्धता और ट्रेस करने योग्यता के बीच है। observer-आधारित अद्यतन वह हैं जो कई views को मुफ़्त में sync में रखते हैं, और वे ही यह उत्तर देना कठिन बनाते हैं कि “यह फिर से बनना क्यों हुआ, और किस क्रम में?” model की सूचनाओं को मोटा और पूर्वानुमेय रखें, ऐसे models से बचें जो अपनी ही सूचनाओं के दौरान सूचित करते हैं, और जटिल view-विशिष्ट state को view के बजाय एक अलग प्रस्तुति object में धकेलें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **जानें कि आपका मतलब कौन सा MVC है।** Smalltalk MVC में, views सीधे model का अवलोकन करते हैं। Apple के Cocoa MVC में, controller model और view के बीच मध्यस्थता करता है और views model का अवलोकन नहीं करते। Web MVC में, “view” प्रति अनुरोध एक बार rendered एक template है, इसलिए कोई अवलोकन नहीं; controller प्रति अनुरोध एक model और एक view चुनता है, अक्सर एक [फ़्रंट कंट्रोलर](../फ़्रंट-कंट्रोलर/) या [पेज कंट्रोलर](../पेज-कंट्रोलर/) के पीछे। डिज़ाइन चर्चाओं में बताएँ कि आप कौन सा रूपांतर उपयोग करते हैं।
- **model को अनजान रखें।** अगर model एक view प्रकार, एक DOM प्रकार, या एक स्वरूपण library import करता है, तो अलगाव पहले ही रिस चुका है।
- **Unsubscribe करें।** एक दीर्घजीवी model का अवलोकन करने वाले views को नष्ट होने पर अपना listener हटाना चाहिए, वरना आप memory रिसाते हैं और अदृश्य views फिर से बनाते हैं।
- **controllers को render न करने दें।** जिस क्षण एक controller model बुलाने के बाद एक widget में लिखता है, आपके पास दो अद्यतन पथ हैं और वे असहमत होंगे।
- **सूचनाओं को batch करें** जब एक संक्रिया कई items बदलती है, ताकि views प्रति item एक बार के बजाय प्रति उपयोगकर्ता action एक बार फिर से बनें।
- **Testing।** model को सादे unit tests से परखें। controllers को एक वास्तविक model और एक fake इनपुट स्रोत से परखें। views को इतना पतला रखें कि कुछ end-to-end tests उन्हें कवर करें।

## ज्ञात उपयोग

- ज़ेरॉक्स PARC में Smalltalk-80, जहाँ पैटर्न पहली बार लागू हुआ, और इसके वंशज जैसे VisualWorks।
- ऐपल के Cocoa और Cocoa Touch frameworks, जो अपना controller-मध्यस्थ MVC रूपांतर दस्तावेज़ित करते हैं।
- सर्वर-पक्ष वेब फ़्रेमवर्क: रूबी ऑन रेल्स (Ruby on Rails), एएसपी.नेट कोर एमवीसी, और स्प्रिंग वेब एमवीसी। Django वही अलगाव अपनाता है लेकिन अपने रूपांतर को “MTV” (model, template, view) कहता है।

## संबंधित पैटर्न

- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): वह तंत्र जिससे views जानते हैं कि model बदला।
- [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/): controller को एक presenter से बदलता है जो प्रस्तुति तर्क भी संभालता है और एक interface के ज़रिए view से बात करता है।
- [मॉडल-व्यू-व्यूमॉडल](../मॉडल-व्यू-व्यूमॉडल/): data binding वाले frameworks के लिए controller और view तर्क को एक bindable view model से बदलता है।
- [मॉडल-व्यू-अपडेट](../मॉडल-व्यू-अपडेट/): परिवर्तनशील models और observers को अपरिवर्तनीय state, संदेशों, और एक शुद्ध update फ़ंक्शन से बदलता है।
- [प्रेज़ेंटेशन-एब्स्ट्रैक्शन-कंट्रोल](../प्रेज़ेंटेशन-एब्स्ट्रैक्शन-कंट्रोल/): एक interface को सहयोगी agents के एक पदानुक्रम के रूप में व्यवस्थित करता है, हर एक की अपनी प्रस्तुति और नियंत्रण के साथ।
- [फ़्रंट कंट्रोलर](../फ़्रंट-कंट्रोलर/) और [पेज कंट्रोलर](../पेज-कंट्रोलर/): Web MVC के पीछे के इनपुट-controller पैटर्न।
- [टेम्पलेट व्यू](../टेम्पलेट-व्यू/): एक Web MVC view को render करने का सामान्य तरीक़ा।
- [सरोकारों का पृथक्करण](../सरोकारों-का-पृथक्करण/): वह सिद्धांत जिसे MVC interactive software पर लागू करता है।

## संदर्भ और आगे पढ़ने के लिए

- Trygve Reenskaug, “Thing-Model-View-Editor: an Example from a planningsystem” और “Models-Views-Controllers”, Xerox PARC तकनीकी नोट्स, 1979। मूल वर्णन।
- Glenn E. Krasner और Stephen T. Pope, “A Cookbook for Using the Model-View-Controller User Interface Paradigm in Smalltalk-80”, *Journal of Object-Oriented Programming*, 1(3), 1988।
- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad, और Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996। <https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1+A+System+of+Patterns-p-9780471958697>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। खंड 1.2 Observer, Composite, और Strategy का परिचय देने के लिए MVC उपयोग करता है।
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। <https://martinfowler.com/eaaCatalog/modelViewController.html>
- Martin Fowler, “GUI Architectures”, martinfowler.com, 2006। <https://martinfowler.com/eaaDev/uiArchs.html>
- Apple, “Model-View-Controller”, Cocoa Core Competencies (संग्रहीत)। <https://developer.apple.com/library/archive/documentation/General/Conceptual/DevPedia-CocoaCore/MVC.html>
- Microsoft, “Overview of ASP.NET Core MVC”, Microsoft Learn। <https://learn.microsoft.com/en-us/aspnet/core/mvc/overview>
- Wikipedia, “Model–view–controller”। <https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93controller>
