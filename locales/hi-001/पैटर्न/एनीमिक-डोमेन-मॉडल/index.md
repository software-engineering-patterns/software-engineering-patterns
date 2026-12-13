---
title: एनीमिक डोमेन मॉडल
slug: एनीमिक-डोमेन-मॉडल
category: anti-patterns
kind: anti-pattern
summary: domain objects data रखते हैं लेकिन कोई व्यवहार नहीं, जबकि अलग सर्विस classes सभी व्यावसायिक नियम ढोती हैं, इसलिए आप एक domain model के लिए भुगतान करते हैं और procedural कोड पाते हैं।
aliases:
  - एनीमिक डोमेन मॉडल
  - रक्तहीन डोमेन मॉडल
  - एनीमिक मॉडल
  - Anemic Domain Model
  - Anemic Model
tags:
  - domain-driven-design
  - object-oriented-design
  - encapsulation
  - business-logic
related:
  - डोमेन-मॉडल
  - ट्रांज़ैक्शन-स्क्रिप्ट
  - सर्विस-लेयर
  - बताएँ-पूछें-नहीं
  - इन्फ़ॉर्मेशन-एक्सपर्ट
  - डेटा-क्लास
  - फ़ीचर-एनवी
  - गॉड-ऑब्जेक्ट
---
# एनीमिक डोमेन मॉडल

## सारांश

एक anemic domain model दूर से एक domain model जैसा दिखता है: `Order`, `Customer`, और `Invoice` नामक classes हैं, associations के साथ जुड़ी और एक database पर mapped। पास से, classes getters और setters के थैले हैं, और हर व्यावसायिक नियम “सर्विस” classes में रहता है जो fields पढ़ती हैं, गणना करती हैं, और परिणाम वापस लिखती हैं। Martin Fowler ने 2003 में इसे नाम दिया और समस्या का सार दिया: यह एक domain model की सभी लागतें उठाता है बिना कोई लाभ दिए।

## अन्य नाम

एनीमिक मॉडल (Anemic Model)। कुछ टीमें उसी संरचना को “service layer pattern” या “POJOs plus services” के रूप में वर्णित करती हैं, [plain old Java objects](https://en.wikipedia.org/wiki/Plain_old_Java_object) का संदर्भ देते हुए। वे नाम निर्णय के बिना आकार का वर्णन करते हैं। anemic domain model केवल तब एक समस्या है जब आप एक [डोमेन मॉडल](../डोमेन-मॉडल/) बनाना चाहते थे; सरल records के साथ एक जानबूझकर [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) एक वैध डिज़ाइन है।

## लक्षण

- **केवल accessors वाली entities।** हर field का एक public getter और setter है, और ऐसे कोई methods नहीं जो `submit()`, `cancel()`, या `applyDiscount()` जैसी व्यावसायिक क्रियाएँ व्यक्त करें।
- **entities के नाम पर सर्विसें।** `OrderService`, `OrderManager`, `OrderHelper`, और `OrderValidator` मिलकर वह सब रखते हैं जो एक `Order` कर सकता है, अक्सर उनके बीच कई हज़ार पंक्तियाँ।
- **सर्विसों में दोहराए नियम।** जाँच “एक shipped order संशोधित नहीं किया जा सकता” `OrderService`, `RefundService`, और एक admin controller में दिखती है, हर एक थोड़ा अलग लिखा।
- **अमान्य स्थितियाँ बनाना आसान है।** कोई भी कोड बिना पंक्तियों और बिना भुगतान वाले एक order पर `order.setStatus("SHIPPED")` call कर सकता है। object में कुछ भी इसे नहीं रोकता।
- **हर जगह [फ़ीचर एनवी](../फ़ीचर-एनवी/)।** सर्विस methods `order.getX()`, `order.getY()`, `order.getZ()` call करते हैं, कुछ गणना करते हैं, और `order.setW()` call करते हैं। तर्क order के बारे में है लेकिन इसके बाहर रहता है।
- **परीक्षण objects को field दर field बनाते हैं**, फिर एक सर्विस call करते हैं, फिर fields पर assert करते हैं। व्यावसायिक नियमों का सर्विस और इसकी निर्भरताओं के बिना परीक्षण नहीं हो सकता।
- **हर class एक [डेटा क्लास](../डेटा-क्लास/) है।** एक data class एक smell है; उनका एक पूरा model यह anti-pattern है।

## कारण

- **framework डिफ़ॉल्ट।** कई persistence और serialization frameworks को ऐतिहासिक रूप से हर field के लिए एक no-argument constructor और public setters चाहिए थे। टीमों ने उन आवश्यकताओं को एक डिज़ाइन नियम के रूप में लिया और सारा तर्क कहीं और रखा।
- **ग़लत समझा layering।** “व्यावसायिक तर्क को persistence परत से बाहर रखें” को “व्यावसायिक तर्क को entities से बाहर रखें” के रूप में पढ़ा जाता है। Fowler और Eric Evans दोनों इंगित करते हैं कि एक व्यवहार-समृद्ध domain के ऊपर एक पतली [सर्विस लेयर](../सर्विस-लेयर/) अनुशंसित आकार है; सर्विस परत समन्वय करती है, domain तय करता है।
- **procedural आदतें।** stored procedures या scripts के आदी developers data और व्यवहार को स्वभाव से अलग मानते हैं, और object syntax में procedural कोड लिखते हैं।
- **data-पहले डिज़ाइन।** model database schema से उत्पन्न हुआ, इसलिए classes tables को प्रतिबिंबित करती हैं, और व्यवहार के जाने की कोई स्पष्ट जगह नहीं।
- **“मोटी” entities का डर।** जिन टीमों ने कभी एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) झेला वे विपरीत चरम पर झूलती हैं और entities में तर्क पूरी तरह वर्जित करती हैं।
- **सीमाओं के पार entities साझा करना।** जब वही classes API payloads, ORM (object-relational mapping) mappings, और domain objects के रूप में सेवा करती हैं, उनमें व्यवहार जोड़ना ग़लत लगता है, इसलिए कोई नहीं जोड़ता।

## परिणाम

- **invariants सुरक्षित नहीं हैं।** [Encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) मुख्य उपकरण है जो एक object आपको data सुसंगत रखने के लिए देता है। हर चीज़ पर public setters के साथ, हर caller को हर नियम याद रखना होगा, और अंततः एक नहीं रखेगा।
- **तर्क दोहराया जाता है और बहता है।** तीन सर्विसों में लागू एक ही नियम तीन सूक्ष्म रूप से अलग नियम बन जाता है।
- **बदलाव बिखरा है।** orders के बारे में एक नए नियम के लिए orders को छूने वाली हर सर्विस खोजनी होती है, जो [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) smell है।
- **सर्विसें god objects में बढ़ती हैं।** व्यवहार को कहीं रहना है। entity पर एक घर के बिना, यह कुछ बड़ी सर्विसों में जमा होता है जो सब कुछ जानती हैं।
- **आप mapping के लिए भुगतान करते हैं और बदले में कुछ नहीं पाते।** जैसा Fowler नोट करते हैं, एक domain model की मुख्य लागत objects और एक relational database के बीच अटपटी mapping है। वह लागत केवल तब चुकाने लायक है जब आप जटिल तर्क संगठित करने के लिए object-oriented तकनीकों का उपयोग करते हैं। एक anemic model इसे चुकाता है और फिर भी [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) लिखता है।
- **व्यवसाय की भाषा कोड से ग़ायब हो जाती है।** Evans की [ubiquitous language](https://en.wikipedia.org/wiki/Domain-driven_design) `order.submit()` जैसे method नामों में रहती है। केवल setters के साथ, कोड fields के बारे में बात करता है, इसके बारे में नहीं कि व्यवसाय क्या करता है।

## उदाहरण

एक restaurant आपूर्तिकर्ता के लिए एक ordering सिस्टम। `Order` setters के साथ एक record है; `OrderService` नियम रखता है।

```typescript
type OrderStatus = "draft" | "submitted" | "shipped" | "canceled";

class OrderLine {
  sku = "";
  quantity = 0;
  unitPriceCents = 0;
}

class Order {
  id = "";
  customerId = "";
  status: OrderStatus = "draft";
  lines: OrderLine[] = [];
  discountPercent = 0;
  totalCents = 0;
  submittedAt?: Date;
}

interface OrderRepository {
  get(id: string): Promise<Order>;
  save(order: Order): Promise<void>;
}

class OrderService {
  constructor(private readonly orders: OrderRepository) {}

  async addLine(orderId: string, sku: string, quantity: number, unitPriceCents: number): Promise<void> {
    const order = await this.orders.get(orderId);
    if (order.status !== "draft") throw new Error("Only draft orders can change");
    const existing = order.lines.find((l) => l.sku === sku);
    if (existing) {
      existing.quantity += quantity;
    } else {
      const line = new OrderLine();
      line.sku = sku;
      line.quantity = quantity;
      line.unitPriceCents = unitPriceCents;
      order.lines.push(line);
    }
    order.totalCents = this.computeTotal(order);
    await this.orders.save(order);
  }

  async applyDiscount(orderId: string, percent: number): Promise<void> {
    const order = await this.orders.get(orderId);
    // Forgot the draft check here; nothing stops a discount on a shipped order.
    order.discountPercent = percent;
    order.totalCents = this.computeTotal(order);
    await this.orders.save(order);
  }

  async submit(orderId: string): Promise<void> {
    const order = await this.orders.get(orderId);
    if (order.lines.length === 0) throw new Error("Empty order");
    order.status = "submitted";
    order.submittedAt = new Date();
    await this.orders.save(order);
  }

  private computeTotal(order: Order): number {
    const gross = order.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    return Math.round(gross * (1 - order.discountPercent / 100));
  }
}

// Meanwhile, in an admin controller written by another team:
async function forceShip(orders: OrderRepository, id: string): Promise<void> {
  const order = await orders.get(id);
  order.status = "shipped"; // even if it was never submitted
  await orders.save(order);
}
```

orders के बारे में हर नियम `Order` के बाहर है। `applyDiscount` draft जाँच भूल गया जो `addLine` में है। `forceShip` एक draft को सीधे shipped पर ले जाता है। `totalCents` एक संग्रहीत field है जिसे कोई भी कोड किसी भी संख्या पर set कर सकता है, और यह केवल तब सही है जब हर लेखक `computeTotal` call करना याद रखे। “छूट 30% से अधिक नहीं हो सकती” का परीक्षण करने का मतलब एक नक़ली repository बनाना और एक सर्विस call करना है, हालाँकि नियम में कोई I/O (input/output) शामिल नहीं। इनमें से कुछ भी एक अकेली पंक्ति में bug नहीं; यह एक डिज़ाइन है जो इन bugs को सामान्य बनाता है।

## रीफ़ैक्टर किया गया समाधान

व्यवहार को उस data के बगल में ले जाएँ जिसका यह उपयोग करता है, [इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/) और [बताएँ, पूछें नहीं](../बताएँ-पूछें-नहीं/) का पालन करते हुए। setters को इरादा-प्रकट करने वाले methods से बदलें जो invariants लागू करते हैं। application सर्विस रखें, लेकिन इसे पतला बनाएँ: load करें, domain object को बताएँ कि क्या करना है, save करें।

```typescript
type OrderStatus = "draft" | "submitted" | "shipped" | "canceled";

class OrderLine {
  constructor(
    readonly sku: string,
    readonly quantity: number,
    readonly unitPriceCents: number,
  ) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("Quantity must be a positive integer");
  }
  get subtotalCents(): number { return this.quantity * this.unitPriceCents; }
  withAdded(quantity: number): OrderLine { return new OrderLine(this.sku, this.quantity + quantity, this.unitPriceCents); }
}

class Order {
  private status: OrderStatus = "draft";
  private lines = new Map<string, OrderLine>();
  private discountPercent = 0;
  private submittedAt?: Date;

  constructor(readonly id: string, readonly customerId: string) {}

  addLine(sku: string, quantity: number, unitPriceCents: number): void {
    this.assertDraft();
    const existing = this.lines.get(sku);
    this.lines.set(sku, existing ? existing.withAdded(quantity) : new OrderLine(sku, quantity, unitPriceCents));
  }

  applyDiscount(percent: number): void {
    this.assertDraft();
    if (percent < 0 || percent > 30) throw new RangeError("Discount must be between 0 and 30 percent");
    this.discountPercent = percent;
  }

  submit(now: Date): void {
    this.assertDraft();
    if (this.lines.size === 0) throw new Error("Cannot submit an empty order");
    this.status = "submitted";
    this.submittedAt = now;
  }

  ship(): void {
    if (this.status !== "submitted") throw new Error(`Cannot ship an order that is ${this.status}`);
    this.status = "shipped";
  }

  // Derived, never stored, so it cannot drift.
  get totalCents(): number {
    const gross = [...this.lines.values()].reduce((s, l) => s + l.subtotalCents, 0);
    return Math.round(gross * (1 - this.discountPercent / 100));
  }
  get currentStatus(): OrderStatus { return this.status; }

  private assertDraft(): void {
    if (this.status !== "draft") throw new Error(`Order ${this.id} is ${this.status} and cannot change`);
  }
}

// The application service only coordinates.
class OrderApplicationService {
  constructor(private readonly orders: { get(id: string): Promise<Order>; save(o: Order): Promise<void> }) {}

  async applyDiscount(orderId: string, percent: number): Promise<void> {
    const order = await this.orders.get(orderId);
    order.applyDiscount(percent);
    await this.orders.save(order);
  }
}

// Business rules are now testable with no fakes at all.
const order = new Order("ord-1001", "cust-42");
order.addLine("FLOUR-25KG", 4, 3_250);
order.applyDiscount(10);
order.submit(new Date("2026-12-01T09:00:00Z"));
console.log(order.totalCents); // 11700
try { order.applyDiscount(15); } catch (e) { console.log((e as Error).message); } // "...is submitted and cannot change"
```

स्थिति नियम एक जगह रहते हैं, इसलिए `forceShip` अब जैसा लिखा है मौजूद नहीं हो सकता: ship करने का एकमात्र तरीका `order.ship()` है, जो स्थिति जाँचता है। कुल व्युत्पन्न है, इसलिए यह पुराना नहीं हो सकता। छूट सीमा उस object द्वारा लागू की जाती है जिससे हर caller को गुज़रना होता है। persistence अभी भी domain के बाहर होता है, एक [रिपॉज़िटरी](../रिपॉज़िटरी/) और एक [डेटा मैपर](../डेटा-मैपर/) के ज़रिए, इसलिए आप वह layering रखते हैं जिसने पहले स्थान पर anemic डिज़ाइन को प्रेरित किया।

एक मौजूदा codebase के लिए एक सुरक्षित migration पथ:

1. **एक aggregate चुनें** सबसे अधिक दोहराए नियमों के साथ, आमतौर पर `Order` जैसी केंद्रीय entity।
2. **इस पर हर setter call खोजें** और उन्हें उस व्यावसायिक क्रिया द्वारा समूहित करें जिसे वे लागू करते हैं।
3. **[फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) का उपयोग करें** हर क्रिया के तर्क को एक नामित method के रूप में entity पर लाने के लिए। सर्विस method को इसे प्रत्यायोजित करते हुए छोड़ें।
4. **[सेटिंग मेथड हटाएँ](../सेटिंग-मेथड-हटाएँ/) का उपयोग करें** और [कलेक्शन एनकैप्सुलेट करें](../कलेक्शन-एनकैप्सुलेट-करें/) पिछले दरवाज़े बंद करने के लिए एक बार callers नए methods से गुज़रें।
5. **संग्रहीत व्युत्पन्न fields बदलें** जैसे `totalCents` को गणना किए getters से, [व्युत्पन्न वेरिएबल को क्वेरी से बदलें](../व्युत्पन्न-वेरिएबल-को-क्वेरी-से-बदलें/) का उपयोग करते हुए।
6. **दोहराएँ** अगले aggregate के लिए। पूरे model को एक release में बदलने का प्रयास न करें।

विपरीत विफलता पर नज़र रखें। `Order` के अंदर persistence, email, और HTTP calls रखना anemia ठीक नहीं करता; यह एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) बनाता है। domain objects को domain नियमों (सत्यापन, गणनाएँ, स्थिति संक्रमण) का स्वामी होना चाहिए, infrastructure का नहीं।

## कब उपयोग करें

services में तर्क के साथ सादे records का एक model इन स्थितियों में एक उचित, जानबूझकर चुनाव है:

- **तर्क वास्तव में सरल है।** सत्यापन से परे कम व्यवहार वाले बनाने, पढ़ने, अपडेट करने, और हटाने वाले एप्लिकेशन [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) या [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/) द्वारा अच्छी तरह सेवित हैं। उसे एनीमिक कहना बात चूकता है; मॉडल करने के लिए कोई समृद्ध डोमेन नहीं।
- **डेटा एक सीमा पार करता है।** [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/), एपीआई पेलोड, इवेंट, और [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) में रीड मॉडल सादा डेटा होने चाहिए। उन पर व्यवहार ग़लत जगह होगा।
- **आप एक फ़ंक्शनल शैली में काम कर रहे हैं।** उनके स्वामी एक मॉड्यूल में अपरिवर्तनीय रिकॉर्ड और शुद्ध फ़ंक्शन एक सुसंगत डिज़ाइन है। परीक्षण यह है कि क्या नियम एक सुसंगत जगह में हैं जो नियंत्रित करती है कि डेटा कैसे बदलता है, यह नहीं कि क्या वे एक क्लास पर मेथड हैं।
- **एक अल्पकालिक प्रोटोटाइप** जहाँ आप अभी भी खोज रहे हैं कि डोमेन क्या है।

## कब उपयोग न करें

- **जब व्यावसायिक नियम जटिल हैं और अक्सर बदलते हैं।** ठीक तब एक [डोमेन मॉडल](../डोमेन-मॉडल/) फल देता है और तब anemia सबसे अधिक खर्च करता है।
- **जब एक ही नियम कई सर्विसों में लागू होता है।** दोहराव सबसे स्पष्ट संकेत है कि नियम object पर है।
- **जब production data में अमान्य स्थितियाँ दिखती रहती हैं।** public setters callers को उन नियमों को दरकिनार करने दे रहे हैं जिन्हें object को लागू करना चाहिए।
- **जब आप पहले से एक ORM-mapped object model के लिए भुगतान करते हैं।** अगर आप mapping लागत उठाते हैं, तो objects पर व्यवहार रखने का लाभ लें।
- **जब आप domain-driven design का अभ्यास करते हैं।** aggregates invariants की रक्षा के लिए मौजूद हैं; public setters वाला एक aggregate कुछ नहीं बचाता।

## संबंधित पैटर्न

- [डोमेन मॉडल](../डोमेन-मॉडल/): वह pattern जो एक anemic model होने में विफल रहता है; objects जो data और व्यवहार को जोड़ते हैं।
- [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/): ईमानदार विकल्प। अगर procedural तर्क समस्या के अनुकूल है, तो इसे जानबूझकर उपयोग करें और domain model की mapping लागत छोड़ें।
- [सर्विस लेयर](../सर्विस-लेयर/): पतला और समन्वय करने पर वैध; anemia तब शुरू होता है जब यह व्यावसायिक नियम रखता है।
- [बताएँ, पूछें नहीं](../बताएँ-पूछें-नहीं/): वह सिद्धांत जिसे anemic कोड objects से data माँगकर और उनकी ओर से तय करके तोड़ता है।
- [इन्फ़ॉर्मेशन एक्सपर्ट](../इन्फ़ॉर्मेशन-एक्सपर्ट/): GRASP (General Responsibility Assignment Software Patterns) heuristic जो कहता है कि व्यवहार data के साथ है।
- [डेटा क्लास](../डेटा-क्लास/): केवल fields और accessors वाली एक अकेली class का code smell; एक anemic model उनका एक पूरा model है।
- [फ़ीचर एनवी](../फ़ीचर-एनवी/): सर्विस methods का smell जो अपने से अधिक एक entity के data में रुचि रखते हैं।
- [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/): जहाँ anemic entities से हटाया व्यवहार जमा होता है, और refactoring करते समय बचने का विपरीत चरम।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, “Anemic Domain Model”, martinfowler.com, 25 नवंबर 2003। वह लेख जिसने anti-pattern को नाम दिया। <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Domain Model, Transaction Script, और Service Layer परिभाषित करता है। <https://martinfowler.com/eaaCatalog/domainModel.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। एक समृद्ध domain परत पर एक पतली application परत के साथ स्तरित architecture।
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013। अपने invariants की रक्षा करने वाले aggregates पर व्यावहारिक मार्गदर्शन।
- Martin Fowler, “TellDontAsk”, martinfowler.com। <https://martinfowler.com/bliki/TellDontAsk.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Data Class, Feature Envy, Move Function, और Remove Setting Method। <https://refactoring.com/>
- Craig Larman, *Applying UML and Patterns*, तीसरा संस्करण, Prentice Hall, 2004। GRASP patterns, Information Expert सहित।
- Wikipedia, “Anemic domain model”। <https://en.wikipedia.org/wiki/Anemic_domain_model>
