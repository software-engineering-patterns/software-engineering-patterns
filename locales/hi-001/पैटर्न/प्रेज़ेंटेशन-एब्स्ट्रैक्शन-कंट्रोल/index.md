---
title: प्रेज़ेंटेशन-एब्स्ट्रैक्शन-कंट्रोल
slug: प्रेज़ेंटेशन-एब्स्ट्रैक्शन-कंट्रोल
category: architecture
kind: pattern
summary: एक इंटरैक्टिव सिस्टम को सहयोगी एजेंटों के एक ट्री के रूप में संरचित करें, हर एक के अपने प्रेज़ेंटेशन, एब्स्ट्रैक्शन और कंट्रोल के साथ, जहाँ केवल कंट्रोल एक-दूसरे से बात करते हैं।
aliases:
  - प्रेज़ेंटेशन-एब्स्ट्रैक्शन-कंट्रोल
  - PAC एजेंट
  - PAC
  - PAC agents
tags:
  - posa
  - user-interface
  - interactive-systems
  - hierarchy
related:
  - मॉडल-व्यू-कंट्रोलर
  - मॉडल-व्यू-प्रेज़ेंटर
  - प्रेज़ेंटेशन-मॉडल
  - मीडिएटर
  - कंपोज़िट
  - माइक्रो-फ़्रंटएंड
  - सरोकारों-का-पृथक्करण
  - लेयर्ड-आर्किटेक्चर
---
# प्रेज़ेंटेशन-एब्स्ट्रैक्शन-कंट्रोल

## सारांश

प्रेज़ेंटेशन-एब्स्ट्रैक्शन-कंट्रोल (PAC) एक इंटरैक्टिव एप्लिकेशन को एजेंटों के एक पदानुक्रम के रूप में व्यवस्थित करता है। हर एजेंट कार्यक्षमता के एक छोटे टुकड़े का मालिक है और उसे तीन तरह बाँटता है: एक प्रेज़ेंटेशन जो चीज़ें दिखाता है और इनपुट लेता है, एक एब्स्ट्रैक्शन जो डेटा और नियम रखता है, और एक कंट्रोल जो दोनों को जोड़ता है और अपने ऊपर और नीचे के एजेंटों से बात करता है। एजेंट कभी एक-दूसरे के प्रेज़ेंटेशन या एब्स्ट्रैक्शन में हाथ नहीं डालते; सारा सहयोग कंट्रोल के ज़रिए बहता है।

## अन्य नाम

PAC, PAC एजेंट। hierarchical model-view-controller (HMVC) शैली, जो बाद में Java एप्लिकेशन के लिए वर्णित हुई, एक बहुत समान आकार तक पहुँचती है।

## उद्देश्य

एक बड़े इंटरैक्टिव सिस्टम को अर्ध-स्वतंत्र एजेंटों में तोड़ें जिनमें से हर एक उपयोगकर्ता बातचीत की एक चिंता संभालता है, ताकि एजेंटों को एक-दूसरे को परेशान किए बिना विकसित, बदला और प्रतिस्थापित किया जा सके, और ताकि उनके बीच समन्वय का एक स्पष्ट घर हो।

## समस्या

चार फ़ुलफ़िलमेंट वेयरहाउस चलाने वाली एक कंपनी के संचालन कंसोल की कल्पना करें। कंसोल हर वेयरहाउस के लिए एक कम-स्टॉक पैनल, हर वेयरहाउस के लिए लंबित ऑर्डर की एक क्यू, शीर्ष पर एक कंपनी-व्यापी सारांश, और एक पुनः ऑर्डर बटन दिखाता है जो क्रय सिस्टम को कॉल करता है। स्टॉक स्तर बैकएंड से घटनाओं की एक धारा के रूप में आते हैं।

पहला संस्करण एक बड़े [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/) त्रय के रूप में लिखा गया: हर वेयरहाउस के डेटा के साथ एक मॉडल, एक कंट्रोलर, कई व्यू। यह एक वेयरहाउस के लिए काम किया। चार के साथ, मॉडल वेयरहाउस ID से कुंजीबद्ध मैप का एक थैला बन गया, हर व्यू ने हर बदलाव को सब्सक्राइब किया और जो नहीं चाहिए था उसे छाँटा, और कंट्रोलर में हर प्रकार की घटना पर एक `switch` बढ़ता गया। जब टीम केवल एक वेयरहाउस के लिए एक रिटर्न पैनल जोड़ना चाहती थी, तो उन्हें साझा मॉडल, साझा कंट्रोलर, और तीन व्यू छूने पड़े। कोई नहीं कह सकता था कि कोड का कौन-सा हिस्सा “वेयरहाउस B” का मालिक है।

परेशानी यह है कि इंटरफ़ेस एक चीज़ नहीं है। यह अलग स्तरों पर सहयोगी हिस्सों का एक समूह है: कंपनी, वेयरहाउस, पैनल। हर स्तर का अपना डेटा, अपना डिस्प्ले, और सूचना को ऊपर-नीचे पास करने के अपने नियम हैं। एक अकेला सपाट त्रय इसे व्यक्त नहीं कर सकता।

## संदर्भ और प्रभावी कारक

- **इंटरैक्टिव सिस्टम कई अर्ध-स्वतंत्र हिस्सों से बनते हैं।** हर हिस्से की अपनी स्टेट और अपना व्यू है, फिर भी कुछ डेटा और निर्णय साझा हैं।
- **हिस्से अलग दरों पर बदलते हैं।** एक नए पैनल को कोर डेटा मॉडल या असंबंधित पैनल में संपादन के लिए मजबूर नहीं करना चाहिए।
- **समन्वय को एक घर चाहिए।** जब एक पैनल में एक पुनः ऑर्डर को शीर्ष पर सारांश को ताज़ा करना है, तो किसी चीज़ को वह संदेश रूट करना होगा।
- **अलग स्तरों को एक ही डेटा के अलग दृश्य चाहिए।** कंपनी सारांश योग चाहता है; वेयरहाउस पैनल लाइन आइटम चाहता है।
- **यूज़र इंटरफ़ेस टूलकिट डोमेन से अधिक बार बदलता है।** प्रेज़ेंटेशन कोड डेटा हैंडलिंग छुए बिना बदलने योग्य होना चाहिए।
- **बहुत अधिक संरचना की लागत है।** हर विजेट को तीन ऑब्जेक्ट और एक संदेश प्रोटोकॉल में बाँटना एक छोटे फ़ीचर को औपचारिकता के नीचे दबा सकता है।

## समाधान

एप्लिकेशन को PAC एजेंटों के एक ट्री के रूप में मॉडल करें। हर एजेंट के तीन कंपोनेंट हैं:

- **प्रेज़ेंटेशन**: एजेंट का दृश्य व्यवहार। यह आउटपुट रेंडर करता है और उपयोगकर्ता इनपुट पाता है, और दूसरे एजेंटों के बारे में कुछ नहीं जानता।
- **एब्स्ट्रैक्शन**: एजेंट का डेटा मॉडल और उस पर ऑपरेशन। यह प्रेज़ेंटेशन के बारे में कुछ नहीं जानता।
- **कंट्रोल**: एकमात्र कंपोनेंट जो दूसरे दो से बात करता है, और एकमात्र जो दूसरे एजेंटों से बात करता है। यह एब्स्ट्रैक्शन के डेटा और प्रेज़ेंटेशन के फ़ॉर्मेट के बीच अनुवाद करता है, और अपने पैरेंट और चाइल्ड को संदेश भेजता और उनसे पाता है।

एजेंट तीन भूमिकाओं में आते हैं, *Pattern-Oriented Software Architecture, Volume 1* (POSA1) के वर्णन के अनुसार:

- **शीर्ष-स्तरीय एजेंट**: वैश्विक डेटा मॉडल और कोर कार्यक्षमता का मालिक। इसका प्रेज़ेंटेशन अक्सर पतला या अनुपस्थित होता है।
- **मध्यवर्ती-स्तरीय एजेंट**: निचले एजेंटों को समूहित और समन्वित करते हैं, अक्सर व्यू के एक संयोजन या एक सबसिस्टम का प्रतिनिधित्व करते हुए।
- **निचले-स्तरीय एजेंट**: आत्मनिर्भर अवधारणाएँ जिनके साथ उपयोगकर्ता सीधे काम करता है, जैसे एक पैनल, एक चार्ट, या एक एडिटर।

सूचना केवल ट्री के साथ कंट्रोल के ज़रिए बहती है। एक निचले-स्तरीय एजेंट जिसे वैश्विक डेटा चाहिए, अपने पैरेंट के कंट्रोल से पूछता है, जो रिक्वेस्ट को ऊपर पास कर सकता है। शीर्ष पर एक बदलाव नीचे की ओर प्रसारित होता है, और हर कंट्रोल तय करता है कि उसका अपना एब्स्ट्रैक्शन परवाह करता है या नहीं। यह पुनरावर्ती रूप से लागू [मीडिएटर](../मीडिएटर/) विचार है, और [चिंताओं के पृथक्करण](https://en.wikipedia.org/wiki/Separation_of_concerns) का एक मज़बूत रूप है।

## संरचना

```mermaid
flowchart TD
    subgraph Top["Top-level agent: console"]
        TC[Control] --- TA[Abstraction: backend client]
        TC --- TP[Presentation: summary bar]
    end
    subgraph WA["Intermediate agent: warehouse A"]
        WC[Control] --- WAbs[Abstraction: warehouse state]
    end
    subgraph LS["Bottom agent: low-stock panel"]
        LC[Control] --- LA[Abstraction]
        LC --- LP[Presentation]
    end
    subgraph OQ["Bottom agent: order queue"]
        OC[Control] --- OA[Abstraction]
        OC --- OP[Presentation]
    end
    TC <--> WC
    WC <--> LC
    WC <--> OC
```

एजेंटों के बीच हर तीर कंट्रोल को जोड़ता है। शीर्ष एजेंट बैकएंड घटनाएँ पाता है और उन्हें नीचे प्रसारित करता है। वेयरहाउस एजेंट उन्हें अपने वेयरहाउस तक छाँटता है और आगे भेजता है। हर निचला एजेंट अपना एब्स्ट्रैक्शन अपडेट करता है और अपने प्रेज़ेंटेशन से फिर से बनाने को कहता है। जब उपयोगकर्ता एक पैनल में “reorder” क्लिक करता है, तो रिक्वेस्ट वेयरहाउस कंट्रोल से होकर शीर्ष कंट्रोल तक ऊपर जाती है, जो क्रय सिस्टम से कनेक्शन का मालिक है।

## उदाहरण

उदाहरण बिना UI फ़्रेमवर्क के वेयरहाउस कंसोल बनाता है। एक `Display` इंटरफ़ेस आउटपुट रेंडर करने वाली किसी भी चीज़ का स्थान लेता है, इसलिए वही एजेंट एक ब्राउज़र, एक टर्मिनल, या एक टेस्ट में काम करते हैं।

```typescript
type AgentMessage =
  | { type: "inventory-changed"; warehouseId: string; sku: string; onHand: number }
  | { type: "order-queued"; warehouseId: string; orderId: string }
  | { type: "order-shipped"; warehouseId: string; orderId: string }
  | { type: "reorder-requested"; warehouseId: string; sku: string };

interface Display {
  render(region: string, lines: string[]): void;
}

// The base class is the "control" plumbing every agent shares.
abstract class PacAgent {
  private parent?: PacAgent;
  private readonly children: PacAgent[] = [];

  addChild(child: PacAgent): this {
    child.parent = this;
    this.children.push(child);
    return this;
  }

  protected sendUp(message: AgentMessage): void {
    this.parent?.onChildMessage(message);
  }

  protected sendDown(message: AgentMessage): void {
    for (const child of this.children) child.onParentMessage(message);
  }

  onChildMessage(message: AgentMessage): void {
    this.sendUp(message); // default: let the parent decide
  }

  onParentMessage(message: AgentMessage): void {
    this.sendDown(message); // default: pass through to children
  }
}

// Bottom-level agent: low-stock panel.
class LowStockAbstraction {
  private readonly levels = new Map<string, number>();
  constructor(private readonly threshold: number) {}

  update(sku: string, onHand: number): void {
    this.levels.set(sku, onHand);
  }

  lowItems(): Array<[sku: string, onHand: number]> {
    return [...this.levels].filter(([, n]) => n < this.threshold).sort((a, b) => a[1] - b[1]);
  }
}

class LowStockPresentation {
  constructor(private readonly display: Display, private readonly region: string) {}

  show(items: Array<[string, number]>): void {
    const lines = items.length === 0 ? ["All stock healthy"] : items.map(([sku, n]) => `${sku}: ${n} left [reorder]`);
    this.display.render(this.region, lines);
  }
}

class LowStockAgent extends PacAgent {
  private readonly abstraction = new LowStockAbstraction(10);
  private readonly presentation: LowStockPresentation;

  constructor(private readonly warehouseId: string, display: Display) {
    super();
    this.presentation = new LowStockPresentation(display, `low-stock:${warehouseId}`);
  }

  override onParentMessage(message: AgentMessage): void {
    if (message.type !== "inventory-changed") return;
    this.abstraction.update(message.sku, message.onHand);
    this.presentation.show(this.abstraction.lowItems());
  }

  // Wired to the "[reorder]" button by the UI layer.
  reorderClicked(sku: string): void {
    this.sendUp({ type: "reorder-requested", warehouseId: this.warehouseId, sku });
  }
}

// Bottom-level agent: pending order queue.
class OrderQueueAgent extends PacAgent {
  private readonly pending = new Set<string>();

  constructor(private readonly warehouseId: string, private readonly display: Display) {
    super();
  }

  override onParentMessage(message: AgentMessage): void {
    if (message.type === "order-queued") this.pending.add(message.orderId);
    else if (message.type === "order-shipped") this.pending.delete(message.orderId);
    else return;
    this.display.render(`orders:${this.warehouseId}`, [`${this.pending.size} orders waiting`]);
  }
}

// Intermediate agent: one per warehouse, filters traffic for its subtree.
class WarehouseAgent extends PacAgent {
  constructor(readonly warehouseId: string) {
    super();
  }

  override onParentMessage(message: AgentMessage): void {
    if (message.warehouseId === this.warehouseId) this.sendDown(message);
  }
}

// Top-level agent: owns the connection to the backend.
interface PurchasingClient {
  createReorder(warehouseId: string, sku: string): Promise<{ purchaseOrderId: string }>;
}

class ConsoleAgent extends PacAgent {
  private readonly reorders: string[] = [];

  constructor(private readonly purchasing: PurchasingClient, private readonly display: Display) {
    super();
  }

  // Entry point for the backend event stream.
  receiveBackendEvent(message: AgentMessage): void {
    this.sendDown(message);
  }

  override onChildMessage(message: AgentMessage): void {
    if (message.type !== "reorder-requested") return;
    void this.purchasing.createReorder(message.warehouseId, message.sku).then(({ purchaseOrderId }) => {
      this.reorders.push(`${purchaseOrderId} (${message.warehouseId}/${message.sku})`);
      this.display.render("summary", [`Open reorders: ${this.reorders.length}`, ...this.reorders]);
    });
  }
}
```

ट्री को जोड़ना और उसे घटनाएँ देना ऐसा दिखता है:

```typescript
const display: Display = { render: (region, lines) => console.log(`[${region}]`, lines.join(" | ")) };
const purchasing: PurchasingClient = {
  createReorder: async (warehouseId, sku) => ({ purchaseOrderId: `PO-${warehouseId}-${sku}-${Date.now()}` }),
};

const consoleAgent = new ConsoleAgent(purchasing, display);
const lowStockA = new LowStockAgent("A", display);

consoleAgent
  .addChild(new WarehouseAgent("A").addChild(lowStockA).addChild(new OrderQueueAgent("A", display)))
  .addChild(new WarehouseAgent("B").addChild(new LowStockAgent("B", display)).addChild(new OrderQueueAgent("B", display)));

consoleAgent.receiveBackendEvent({ type: "inventory-changed", warehouseId: "A", sku: "MUG-RED", onHand: 4 });
consoleAgent.receiveBackendEvent({ type: "order-queued", warehouseId: "B", orderId: "ord_1042" });
lowStockA.reorderClicked("MUG-RED");
```

वेयरहाउस A में एक रिटर्न पैनल जोड़ना अब एक नया निचले-स्तरीय एजेंट और एक `addChild` कॉल है। कंसोल, दूसरा वेयरहाउस, और दूसरे पैनल नहीं बदलते।

## कब उपयोग करें

- इंटरफ़ेस स्वाभाविक रूप से एक पदानुक्रम में विघटित होता है: वर्कस्पेस, दस्तावेज़, पैनल; या कंपनी, क्षेत्र, साइट।
- इंटरफ़ेस के अलग हिस्से अलग लोगों या टीमों द्वारा बनाए जाते हैं और उन्हें स्पष्ट सीवन चाहिए।
- कई हिस्से डेटा साझा करते हैं, और आपको एक स्पष्ट जगह चाहिए जहाँ वह साझाकरण और समन्वय होता है।
- आप इंटरफ़ेस के पूरे फ़ीचर अक्सर जोड़ने, हटाने, या बदलने की अपेक्षा करते हैं।
- सिस्टम के हिस्से अलग प्रोसेस में या अलग मशीनों पर चल सकते हैं, और आप चाहते हैं कि संदेश सीमा पहले से मौजूद हो।

## कब उपयोग न करें

- इंटरफ़ेस एक डेटा मॉडल पर कुछ फ़ॉर्म है। एक अकेला [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/) या [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/) त्रय सरल है।
- आपका UI फ़्रेमवर्क पहले से स्पष्ट डेटा प्रवाह के साथ एक कंपोनेंट ट्री देता है (उदाहरण के लिए, एक केंद्रीय स्टोर के साथ एक एक-तरफ़ा डेटा प्रवाह आर्किटेक्चर)। उसके ऊपर PAC परत चढ़ाना पाइपलाइन को दोगुना करता है।
- हिस्सों के बीच विलंब मायने रखता है और हर कीस्ट्रोक के लिए संदेशों को कई स्तरों से होकर कूदना पड़ेगा।
- टीम एक संदेश शब्दावली पर सहमत नहीं हो सकती। उसके बिना, एजेंट अपने कंट्रोल के आसपास से पहुँचने लगते हैं और संरचना क्षय होती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| स्पष्ट स्वामित्व: हर एजेंट डेटा और डिस्प्ले के अपने टुकड़े का मालिक है | कई छोटे ऑब्जेक्ट और एक संदेश प्रोटोकॉल औपचारिकता जोड़ते हैं |
| एजेंटों को सहोदरों को संपादित किए बिना जोड़ा या बदला जा सकता है | कई स्तरों को पार करने वाले संदेशों को ट्रेस और डीबग करना कठिन है |
| समन्वय लॉजिक का कंट्रोल में एक स्पष्ट घर है | मध्यवर्ती कंट्रोल रूटिंग स्विचबोर्ड में बदल सकते हैं |
| प्रेज़ेंटेशन और एब्स्ट्रैक्शन स्वतंत्र हैं, इसलिए टूलकिट बदल सकते हैं | जब कई संदेश ऊपर-नीचे जाते हैं तो प्रदर्शन प्रभावित हो सकता है |
| वितरित या बहु-टीम इंटरफ़ेस से अच्छी तरह मेल खाता है | एजेंटों के लिए सही सूक्ष्मता पहली बार में सही चुनना कठिन है |

केंद्रीय तनाव स्वतंत्रता और अप्रत्यक्षता के बीच है। आप जो भी एजेंट अलग करते हैं वह अपने आप बदलना आसान है, और आप जो भी एजेंट अलग करते हैं वह सूचना के यात्रा करने के लिए एक और हॉप जोड़ता है। इसे एजेंटों को अलग-अलग विजेट के बजाय उपयोगकर्ताओं द्वारा पहचानी जाने वाली अवधारणाओं (एक वेयरहाउस, एक पैनल) के अनुरूप बनाकर, और ट्री को उथला रखकर हल करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहले संदेश शब्दावली परिभाषित करें।** एक discriminated union, जैसा उदाहरण में, कंपाइलर को हर हैंडलर जाँचने देता है।
- **कंट्रोल को पतला रखें।** एक कंट्रोल अनुवाद और रूट करता है। बिज़नेस नियम एब्स्ट्रैक्शन में होते हैं; फ़ॉर्मेटिंग प्रेज़ेंटेशन में।
- **एजेंटों को एक-दूसरे के आंतरिक हिस्सों के रेफ़रेंस न रखने दें।** अगर एक पैनल को दूसरे पैनल का डेटा चाहिए, तो रिक्वेस्ट सामान्य पैरेंट से होकर जाती है।
- **उन एजेंटों के बीच एसिंक्रोनस मैसेजिंग पर विचार करें** जो बाद में रिमोट बन सकते हैं, ताकि कोड एक तत्काल उत्तर न माने।
- **एजेंटों को अलग से टेस्ट करें।** एक निचले-स्तरीय एजेंट को संदेश दें और एक नकली `Display` पर assert करें; शीर्ष एजेंट को एक चाइल्ड संदेश दें और एक नकली बैकएंड क्लाइंट पर assert करें।
- **MVC से सावधानी से तुलना करें।** MVC में, व्यू आमतौर पर मॉडल को सीधे देखता है। PAC में, प्रेज़ेंटेशन और एब्स्ट्रैक्शन कभी बात नहीं करते; कंट्रोल उनके बीच बैठता है, जो PAC को एक ट्री के रूप में लागू [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/) के क़रीब बनाता है।

## ज्ञात उपयोग

- Joëlle Coutaz ने 1987 में इंटरैक्टिव सिस्टम में डायलॉग डिज़ाइन के लिए एक मॉडल के रूप में PAC प्रस्तुत किया, और इसने मानव-कंप्यूटर संपर्क में बाद के काम को आकार दिया।
- Laurence Nigay और Joëlle Coutaz के PAC-Amodeus ने मल्टीमोडल इंटरैक्टिव सिस्टम को संरचित करने के लिए PAC एजेंटों को Arch मॉडल के साथ मिलाया।
- hierarchical model-view-controller (HMVC) दृष्टिकोण, 2000 में JavaWorld में प्रकाशित और बाद में कुछ PHP फ़्रेमवर्क द्वारा अपनाया गया, कंट्रोलर-स्वामित्व वाले त्रयों के एक ट्री का उपयोग करता है जो PAC से काफ़ी मिलता-जुलता है।

## संबंधित पैटर्न

- [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/): सपाट, तीन-भाग पूर्वज; PAC सीधे व्यू-मॉडल अवलोकन को एक मध्यस्थ कंट्रोल से बदलता है और पदानुक्रम जोड़ता है।
- [मॉडल-व्यू-प्रेज़ेंटर](../मॉडल-व्यू-प्रेज़ेंटर/): एक PAC एजेंट काफ़ी हद तक एक MVP त्रय जैसा दिखता है, कंट्रोल भूमिका में प्रेज़ेंटर के साथ।
- [प्रेज़ेंटेशन मॉडल](../प्रेज़ेंटेशन-मॉडल/): एक अकेले एजेंट की डिस्प्ले स्टेट के लिए एब्स्ट्रैक्शन बनाने का एक तरीका।
- [मीडिएटर](../मीडिएटर/): हर कंट्रोल अपने प्रेज़ेंटेशन, अपने एब्स्ट्रैक्शन और पड़ोसी एजेंटों के बीच मध्यस्थता करता है।
- [कंपोज़िट](../कंपोज़िट/): एजेंट ट्री एक कम्पोज़िट है जहाँ संदेश संरचना से होकर फैलते हैं।
- [माइक्रो-फ़्रंटएंड](../माइक्रो-फ़्रंटएंड/): एक इंटरफ़ेस को स्वतंत्र हिस्सों में बाँटने का एक आधुनिक, टीम-उन्मुख तरीका, अक्सर शीर्ष-स्तरीय भूमिका निभाने वाले एक शेल के साथ।
- [लेयर्ड आर्किटेक्चर](../लेयर्ड-आर्किटेक्चर/): चिंताओं को अलग करने का दूसरा POSA1 तरीका, इंटरैक्टिव अवधारणा के बजाय तकनीकी स्तर से काटते हुए।

## संदर्भ और आगे पढ़ने के लिए

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad और Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996। इंटरैक्टिव सिस्टम पर अध्याय MVC के साथ PAC का वर्णन करता है। <https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1%3A+A+System+of+Patterns-p-9780471958697>
- Joëlle Coutaz, “PAC, an Object Oriented Model for Dialog Design”, *Human-Computer Interaction: INTERACT '87* में, North-Holland, 1987।
- Laurence Nigay और Joëlle Coutaz, “Building User Interfaces: Organizing Software Agents”, ESPRIT '91 Conference Proceedings, 1991।
- Jason Cai, Ranjit Kapila और Gaurav Pal, “HMVC: The layered pattern for developing strong client tiers”, JavaWorld, 2000।
- Wikipedia, “Presentation–abstraction–control”। <https://en.wikipedia.org/wiki/Presentation%E2%80%93abstraction%E2%80%93control>
- Wikipedia, “Hierarchical model–view–controller”। <https://en.wikipedia.org/wiki/Hierarchical_model%E2%80%93view%E2%80%93controller>
- Wikipedia, “Pattern-Oriented Software Architecture”। <https://en.wikipedia.org/wiki/Pattern-Oriented_Software_Architecture>
