---
title: डेटाबेस पर सर्विस
slug: डेटाबेस-पर-सर्विस
category: microservices
kind: pattern
summary: हर microservice को अपना निजी डेटा भंडार दें जिसे केवल वही पढ़ और लिख सके, और डेटा केवल सर्विस के API या उसके इवेंट के ज़रिए साझा करें।
aliases:
  - प्रति सर्विस डेटाबेस
  - डेटाबेस-पर-सर्विस
  - प्रति सर्विस निजी डेटाबेस
  - Database per Service
  - Private Database per Service
  - Schema per Service
tags:
  - microservices
  - data-management
  - persistence
  - distributed-systems
related:
  - साझा-डेटाबेस
  - सागा
  - api-कंपोज़िशन
  - कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - इवेंट-सोर्सिंग
  - पॉलीग्लॉट-पर्सिस्टेंस
  - माइक्रोसर्विस-आर्किटेक्चर
---
# डेटाबेस पर सर्विस

## सारांश

हर microservice अपने स्थायी डेटा का पूरी तरह मालिक है। कोई दूसरी सर्विस उस डेटा भंडार से नहीं जुड़ती; जिसे भी डेटा चाहिए वह स्वामी सर्विस से उसके API के ज़रिए पूछता है या उसके प्रकाशित इवेंट सुनता है। डेटाबेस सर्विस का एक कार्यान्वयन विवरण बन जाता है, जो टीमों को सर्विसों को स्वतंत्र रूप से बदलने, scale करने, और तैनात करने देता है।

## अन्य नाम

प्रति सर्विस निजी डेटाबेस (Private Database per Service)। “प्रति सर्विस schema” (Schema per Service) और “प्रति सर्विस निजी tables” (Private Tables per Service) हल्के प्रकार हैं जिनमें सर्विसें एक डेटाबेस सर्वर साझा करती हैं लेकिन हर एक एक अलग schema या tables का समूह रखती है।

## उद्देश्य

सर्विसों को डेटा स्तर पर ढीले रूप से जुड़ा रखें, ताकि एक सर्विस के भंडारण में बदलाव कभी दूसरी सर्विस में एक समन्वित बदलाव, तैनाती, या outage को मजबूर न करे।

## समस्या

एक online दुकान की कल्पना करें जो एक Order सर्विस, एक Customer सर्विस, और एक Inventory सर्विस में बँटी है। monolith से दूर migration के दौरान, तीनों अभी भी एक ही relational डेटाबेस से बात करती हैं। Order सर्विस एक credit सीमा जाँचने के लिए सीधे `customers` table पढ़ती है, और Inventory सर्विस एक रात की रिपोर्ट में `orders` को `stock_items` से join करती है।

फिर Customer टीम को एक नए कर प्रदाता के लिए `customers.address` को संरचित columns में बाँटना है। बदलाव स्थानीय दिखता है, लेकिन एक त्वरित खोज तीन codebases में ग्यारह queries पाती है जो उस column को पढ़ती हैं। migration को अब तीन टीमें, एक साझा release खिड़की, और उन सबके लिए एक rollback योजना चाहिए। इस बीच, एक भारी inventory रिपोर्ट उन पंक्तियों को lock करती है जिनकी checkout पथ को ज़रूरत है, और checkout latency हर रात 2 बजे उछलती है।

सर्विसें अलग से तैनात हैं, लेकिन वे स्वतंत्र नहीं। साझा डेटाबेस एक छिपा, untyped, unversioned API है जिस पर हर टीम निर्भर है और कोई मालिक नहीं। यह [साझा डेटाबेस](../साझा-डेटाबेस/) स्थिति है, और यह चुपचाप उन अधिकांश लाभों को पलट देती है जिनका एक [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/) वादा करता है।

## संदर्भ और प्रभावी कारक

- **स्वतंत्र तैनाती-योग्यता।** एक टीम को किसी से पूछे बिना अपना schema बदलने और ship करने में सक्षम होना चाहिए।
- **बिज़नेस ट्रांज़ैक्शन सर्विसों में फैलते हैं।** एक ऑर्डर देना orders, ग्राहक credit, और स्टॉक को छूता है। कुछ न कुछ उन्हें अभी भी सुसंगत रखना होगा।
- **queries सर्विसों में फैलती हैं।** “इस ग्राहक के हाल के ऑर्डर उत्पाद नामों के साथ दिखाओ” को कई सर्विसों के स्वामित्व वाला डेटा चाहिए।
- **अलग डेटा, अलग भंडार।** orders एक relational मॉडल में फ़िट होते हैं, एक product catalog एक document भंडार में, और एक recommendation graph एक graph डेटाबेस में।
- **भार और विफलता का अलगाव।** एक सर्विस की भारी query या बेलगाम migration दूसरों को धीमा या तोड़ना नहीं चाहिए।
- **परिचालन लागत।** अधिक डेटाबेस का मतलब अधिक backups, निगरानी, credentials, और upgrades।
- **वितरित ट्रांज़ैक्शन अनाकर्षक हैं।** सर्विसों पर [टू-फ़ेज़ कमिट](../टू-फ़ेज़-कमिट/) धीमा है, उपलब्धता को जोड़ता है, और अक्सर आधुनिक भंडारों और message brokers द्वारा असमर्थित है।

## समाधान

हर सर्विस के डेटा को निजी बनाएँ। केवल स्वामी सर्विस का कोड उसके भंडार के credentials रखता है। हर दूसरी सर्विस उस डेटा तक एक प्रकाशित interface के ज़रिए पहुँचती है: एक synchronous API, या asynchronous [डोमेन इवेंट](../डोमेन-इवेंट/) जिनका उपभोक्ता अपनी स्थानीय कॉपियाँ बनाने के लिए उपयोग करते हैं।

“निजी” पहुँच के बारे में है, hardware के बारे में नहीं। आप इसे अलगाव के तीन स्तरों पर लागू कर सकते हैं:

- **प्रति सर्विस निजी tables**: सर्विसें एक डेटाबेस और schema साझा करती हैं, और हर एक विशिष्ट tables की मालिक है। सबसे सस्ता, सबसे कमज़ोर; प्रवर्तन परंपरा और डेटाबेस अनुमतियों से है।
- **प्रति सर्विस schema**: हर सर्विस का एक साझा सर्वर पर अपना schema है, एक डेटाबेस उपयोगकर्ता के साथ जो केवल वह schema देख सकता है।
- **प्रति सर्विस डेटाबेस सर्वर**: हर सर्विस का अपना डेटाबेस instance है, संभवतः एक अलग प्रकार का। सबसे मज़बूत अलगाव, सबसे ऊँची परिचालन लागत।

एक बार डेटा निजी होने पर, जो पैटर्न पहले एक अकेला SQL कथन थे वे स्पष्ट डिज़ाइन बन जाते हैं:

- cross-service अपडेट एक [सागा](../सागा/) उपयोग करते हैं: इवेंट या एक orchestrator द्वारा समन्वित स्थानीय ट्रांज़ैक्शनों का एक अनुक्रम, विफलता के लिए क्षतिपूर्ति क्रियाओं के साथ।
- cross-service queries [API कंपोज़िशन](../api-कंपोज़िशन/) (कई सर्विसों को कॉल करें और memory में join करें) या [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) (इवेंट से भरा एक read मॉडल बनाए रखें) उपयोग करती हैं।
- विश्वसनीय इवेंट प्रकाशन एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) उपयोग करता है, ताकि स्थानीय डेटाबेस write और इवेंट अलग न हो सकें।

प्रतिभागी हैं:

- **स्वामी सर्विस**: एकमात्र कोड जो उसका भंडार पढ़ता या लिखता है।
- **निजी डेटा भंडार**: tables, schema, या एक पूरा डेटाबेस, सर्विस के पीछे छिपा।
- **सर्विस API**: वह अनुबंध जिसे दूसरी सर्विसें commands और queries के लिए उपयोग करती हैं।
- **Domain इवेंट**: स्थिति बदलावों की सूचनाएँ जिनकी दूसरी सर्विसें सदस्यता ले सकती हैं।
- **स्थानीय replicas या read मॉडल** उपभोक्ता सर्विसों में: वह डेटा जो उन्होंने अपने उपयोग के लिए इवेंट से कॉपी किया।

## संरचना

```mermaid
flowchart LR
    subgraph Orders["Order service"]
        OS[Order API] --> ODB[(Orders DB<br/>PostgreSQL)]
    end
    subgraph Customers["Customer service"]
        CS[Customer API] --> CDB[(Customers DB<br/>PostgreSQL)]
    end
    subgraph Catalog["Catalog service"]
        PS[Catalog API] --> PDB[(Products DB<br/>document store)]
    end
    OS -- "reserve credit (API call)" --> CS
    OS -- "OrderPlaced event" --> BUS{{Message broker}}
    BUS --> CS
    PS -- "ProductRenamed event" --> BUS
    BUS --> OS
```

हर सर्विस की केवल अपने भंडार तक एक ठोस रेखा है। सर्विसों के बीच तीर API कॉलें या इवेंट हैं, कभी डेटाबेस connections नहीं। Order सर्विस उत्पाद नामों की एक छोटी स्थानीय कॉपी रखती है, `ProductRenamed` इवेंट से ताज़ा, ताकि वह हर read पर Catalog सर्विस को कॉल किए बिना ऑर्डर lines render कर सके।

## उदाहरण

Order सर्विस अपने डेटाबेस की मालिक है और ग्राहक credit स्थिति का एक स्थानीय, केवल-पढ़ने वाला projection रखती है जिसे वह Customer सर्विस के इवेंट से बनाती है। यह कभी customer tables को query नहीं करती। इसकी अपनी tables और outbox में writes एक स्थानीय ट्रांज़ैक्शन में होते हैं।

```typescript
// Minimal database abstraction for the Order service's own store.
interface Tx {
  query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;
}
interface OrderDatabase {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

interface CustomerCreditChanged {
  type: "CustomerCreditChanged";
  customerId: string;
  availableCreditCents: number;
  version: number;
}

interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

export class InsufficientCreditError extends Error {
  constructor(customerId: string) {
    super(`Customer ${customerId} has insufficient credit`);
    this.name = "InsufficientCreditError";
  }
}

export class OrderService {
  constructor(private readonly db: OrderDatabase) {}

  // Event handler: keep a local projection of data owned by the Customer service.
  async onCustomerCreditChanged(event: CustomerCreditChanged): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO customer_credit_view (customer_id, available_credit_cents, version)
         VALUES ($1, $2, $3)
         ON CONFLICT (customer_id) DO UPDATE
           SET available_credit_cents = EXCLUDED.available_credit_cents,
               version = EXCLUDED.version
         WHERE customer_credit_view.version < EXCLUDED.version`,
        [event.customerId, event.availableCreditCents, event.version],
      );
    });
  }

  async placeOrder(customerId: string, lines: OrderLine[]): Promise<string> {
    const totalCents = lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    const orderId = crypto.randomUUID();

    return this.db.transaction(async (tx) => {
      const [credit] = await tx.query<{ available_credit_cents: number }>(
        "SELECT available_credit_cents FROM customer_credit_view WHERE customer_id = $1",
        [customerId],
      );
      // A fast pre-check against possibly stale data; the saga makes the real decision.
      if (credit && credit.available_credit_cents < totalCents) {
        throw new InsufficientCreditError(customerId);
      }

      await tx.query(
        "INSERT INTO orders (id, customer_id, status, total_cents) VALUES ($1, $2, 'PENDING', $3)",
        [orderId, customerId, totalCents],
      );
      for (const line of lines) {
        await tx.query(
          "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
          [orderId, line.sku, line.quantity, line.unitPriceCents],
        );
      }
      // Same transaction: the event is published later by an outbox relay.
      await tx.query(
        "INSERT INTO outbox (id, topic, payload) VALUES ($1, 'orders', $2)",
        [crypto.randomUUID(), JSON.stringify({ type: "OrderPlaced", orderId, customerId, totalCents })],
      );
      return orderId;
    });
  }

  // Saga step: the Customer service replies after reserving (or refusing) credit.
  async onCreditReservation(orderId: string, approved: boolean): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("UPDATE orders SET status = $2 WHERE id = $1 AND status = 'PENDING'", [
        orderId,
        approved ? "APPROVED" : "REJECTED",
      ]);
    });
  }
}

// Usage
declare const ordersDb: OrderDatabase;
const orders = new OrderService(ordersDb);
const id = await orders.placeOrder("cust-42", [
  { sku: "KB-101", quantity: 1, unitPriceCents: 8900 },
  { sku: "MS-220", quantity: 2, unitPriceCents: 2500 },
]);
console.log(`Order ${id} is pending credit approval`);
```

तीन विवरण मायने रखते हैं। Order सर्विस केवल अपनी tables को छूती है, `customer_credit_view` सहित, जिसकी वह मालिक है भले ही डेटा कहीं और से आया। वर्ज़न जाँच इवेंट handler को फिर से वितरण और पुनर्क्रम के विरुद्ध सुरक्षित बनाती है। और ऑर्डर `PENDING` के रूप में शुरू होता है: आधिकारिक credit निर्णय Customer सर्विस का है, इसलिए Order सर्विस एक वैश्विक ट्रांज़ैक्शन होने का दिखावा करने के बजाय saga के उत्तर की प्रतीक्षा करती है।

## कब उपयोग करें

- आप microservices बना रहे हैं या उन पर migrate कर रहे हैं और चाहते हैं कि टीमें स्वतंत्र रूप से तैनात करें।
- सर्विसों की स्पष्ट रूप से अलग भंडारण ज़रूरतें हैं (relational, document, खोज index, time series) और आप [पॉलीग्लॉट पर्सिस्टेंस](../पॉलीग्लॉट-पर्सिस्टेंस/) चाहते हैं।
- एक सर्विस का भार प्रोफ़ाइल (भारी analytics, उछाल भरे writes) एक डेटाबेस साझा करने वाली दूसरों की latency को धमकाता है।
- अनुपालन कुछ डेटा का सख़्त अलगाव आवश्यक करता है, जैसे भुगतान card या स्वास्थ्य रिकॉर्ड, कड़े पहुँच नियंत्रण और auditing के साथ।
- सर्विस सीमाएँ [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) का अनुसरण करती हैं जो इतने स्थिर हैं कि cross-service ट्रांज़ैक्शन अपवाद हैं, नियम नहीं।

## कब उपयोग न करें

- आपके पास एक [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) या एक टीम द्वारा चलाया एक छोटा सिस्टम है; एक डेटाबेस के अंदर स्पष्ट table स्वामित्व वाले अलग modules कहीं कम लागत पर अधिकांश लाभ देते हैं।
- आपके मुख्य workflows को उन चीज़ों में मज़बूत, तत्काल सुसंगतता चाहिए जो कई सर्विसें होंगी, जैसे double-entry ledger postings। पहले सीमाएँ फिर से खींचें।
- सीमाएँ अभी भी बदल रही हैं। डेटा जल्दी बाँटना एक अनुमान को पक्का करता है; बाद में सर्विसों के बीच डेटा ले जाना महँगा है।
- आपके पास कई डेटा भंडार चलाने, backup करने, और निगरानी करने की परिचालन क्षमता नहीं, और कोई प्रबंधित पेशकश आपको कवर नहीं करती।
- आपकी अधिकांश screens सब कुछ join करने वाली तदर्थ रिपोर्टें हैं; उन joins को APIs से मजबूर करने के बजाय इवेंट से भरे एक अलग analytics भंडार पर विचार करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| टीमें बिना समन्वय के schemas बदलती और तैनात करती हैं | बिज़नेस ट्रांज़ैक्शनों को sagas और क्षतिपूर्तियाँ चाहिए |
| हर सर्विस फ़िट होने वाली भंडारण तकनीक चुनती है | cross-service queries को संयोजन या read मॉडल चाहिए |
| एक भंडार में भार और विफलताएँ सीमित रहती हैं | डेटा दोहराया और [eventually consistent](https://en.wikipedia.org/wiki/Eventual_consistency) है |
| संवेदनशील डेटा के लिए स्पष्ट स्वामित्व और पहुँच नियंत्रण | संचालित, सुरक्षित, backup, और upgrade करने को अधिक डेटाबेस |
| सर्विसें भंडारण को स्वतंत्र रूप से scale कर सकती हैं | पूरे बिज़नेस पर रिपोर्टिंग को एक अलग pipeline चाहिए |

केंद्रीय तनाव स्वायत्तता और सुसंगतता के बीच है। एक साझा डेटाबेस आपको [ACID](https://en.wikipedia.org/wiki/ACID) ट्रांज़ैक्शन और मनमाने joins मुफ़्त में देता है, हर टीम को हर schema से जोड़ने की क़ीमत पर। प्रति सर्विस डेटाबेस टीमों को उनकी स्वतंत्रता लौटाता है, और बदले में आपको eventual consistency के लिए स्पष्ट रूप से डिज़ाइन करना होगा: तय करें कि हर सर्विस कौन सा डेटा कॉपी करती है, वह कितना बासी हो सकता है, और जब एक बहु-चरणीय बिज़नेस ऑपरेशन आधे रास्ते में विफल होता है तो क्या होता है। अगर वह डिज़ाइन काम आपके domain के लिए भारी लगता है, तो सीमाएँ शायद ग़लत हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **निजता को तकनीकी रूप से लागू करें।** हर सर्विस को उसके अपने डेटाबेस credentials दें और दूसरी सर्विसों के schemas पर कुछ भी न दें। अकेली परंपरा समय-सीमा दबाव में घिस जाती है।
- **प्रति सर्विस schema से शुरू करें** अगर आप एक monolith से migrate कर रहे हैं। यह सर्वरों को गुणा किए बिना स्वामित्व लागू करता है, और आप बाद में एक schema को उसके अपने instance पर ले जा सकते हैं।
- **इवेंट विश्वसनीय रूप से प्रकाशित करें।** डेटाबेस में और फिर एक broker में दो चरणों में लिखना crashes पर इवेंट खो देता है। एक [पोलिंग पब्लिशर](../पोलिंग-पब्लिशर/) या [ट्रांज़ैक्शन लॉग टेलिंग](../ट्रांज़ैक्शन-लॉग-टेलिंग/) के साथ एक transactional outbox उपयोग करें।
- **उपभोक्ताओं को idempotent बनाएँ।** इवेंट एक से अधिक बार और कभी-कभी क्रम से बाहर आते हैं। वर्ज़न संख्याएँ या एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) स्थानीय कॉपियों को सही रखते हैं।
- **केवल वह कॉपी करें जिसकी ज़रूरत है।** एक स्थानीय projection में वे कुछ fields होने चाहिए जिन्हें सर्विस उपयोग करती है, दूसरी सर्विस की tables का पूरा प्रतिबिंब नहीं।
- **रिपोर्टिंग की अलग योजना बनाएँ।** analysts को सर्विस डेटाबेसों तक सीधी पहुँच देने के बजाय सर्विस इवेंट या change data capture से एक data warehouse या lake भरें।
- **परीक्षण।** हर सर्विस को एक container में उसके अपने वास्तविक डेटाबेस के विरुद्ध टेस्ट करें, और साझा tables को बदलने वाले API और इवेंट schemas को टेस्ट करने के लिए [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) उपयोग करें।

## ज्ञात उपयोग

अमेज़न के 2000 के दशक की शुरुआत में service-oriented architecture की ओर बढ़ने को व्यापक रूप से इस आवश्यकता के रूप में वर्णित किया जाता है कि टीमें केवल सर्विस interfaces के ज़रिए संवाद करें, टीमों के बीच कोई सीधी डेटाबेस पहुँच नहीं। *Microservices Patterns* में क्रिस रिचर्डसन का FTGO उदाहरण application sagas और CQRS के साथ प्रति सर्विस एक निजी डेटाबेस उपयोग करता है। माइक्रोसॉफ़्ट का eShopOnContainers संदर्भ application अपनी catalog, ordering, identity, और basket सर्विसों को अलग डेटा भंडार देता है, SQL Server और Redis सहित।

## संबंधित पैटर्न

- [साझा डेटाबेस](../साझा-डेटाबेस/): वह विकल्प जिसे यह पैटर्न बदलता है; सरल, मज़बूती से सुसंगत, कसकर जुड़ा।
- [सागा](../सागा/): कई निजी डेटाबेसों में फैले बिज़नेस ट्रांज़ैक्शनों का समन्वय करता है।
- [API कंपोज़िशन](../api-कंपोज़िशन/): हर स्वामी को कॉल करके और memory में join करके cross-service queries का उत्तर देता है।
- [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/): दूसरी सर्विसों के इवेंट से query-अनुकूलित दृश्य बनाता है।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): स्थानीय डेटाबेस बदलावों के साथ atomically इवेंट प्रकाशित करता है।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): एक वैकल्पिक persistence मॉडल जिसकी इवेंट धारा एकीकरण feed के रूप में भी काम करती है।
- [पॉलीग्लॉट पर्सिस्टेंस](../पॉलीग्लॉट-पर्सिस्टेंस/): अलग भंडारण तकनीकें चुनने की स्वतंत्रता, जिसे यह पैटर्न सक्षम करता है।
- [API गेटवे](../api-गेटवे/): अक्सर client-सामने queries के लिए API composition होस्ट करता है।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018, अध्याय 4 से 7। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Database per service”, microservices.io। <https://microservices.io/patterns/data/database-per-service.html>
- Chris Richardson, “Pattern: Shared database”, microservices.io। <https://microservices.io/patterns/data/shared-database.html>
- Sam Newman, *Building Microservices*, दूसरा संस्करण, O'Reilly, 2021। <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Sam Newman, *Monolith to Microservices*, O'Reilly, 2019, डेटाबेस को विघटित करने पर अध्याय 4।
- James Lewis और Martin Fowler, “Microservices”, martinfowler.com, 2014, विकेंद्रीकृत डेटा प्रबंधन पर खंड। <https://martinfowler.com/articles/microservices.html>
- Martin Fowler, “IntegrationDatabase”, martinfowler.com। <https://martinfowler.com/bliki/IntegrationDatabase.html>
- Microsoft, “Data considerations for microservices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/microservices/design/data-considerations>
- Pat Helland, “Data on the Outside versus Data on the Inside”, CIDR 2005।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 11 और 12। <https://www.oreilly.com/library/view/designing-data-intensive-applications/9781491903063/>
