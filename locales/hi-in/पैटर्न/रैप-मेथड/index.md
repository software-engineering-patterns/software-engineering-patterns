---
title: रैप मेथड
slug: रैप-मेथड
category: testing
kind: pattern
summary: ऐसा व्यवहार जोड़ें जो एक मौजूदा method से पहले या बाद चलना चाहिए, पुराने method का नाम बदलकर और इसे मूल नाम वाले एक नए method में लपेटकर।
aliases:
  - रैप मेथड
  - लपेट मेथड
  - रैप क्लास
  - Wrap Method
  - Wrap Class
tags:
  - legacy-code
  - testability
  - refactoring
  - unit-testing
related:
  - स्प्राउट-मेथड
  - सीम
  - डेकोरेटर
  - कैरेक्टराइज़ेशन-टेस्ट
  - प्रॉक्सी
  - टेस्ट-डबल
  - फ़ंक्शन-निकालें
---
# रैप मेथड

## सारांश

जब एक नई आवश्यकता कहती है “हर बार जब X होता है, Y भी करें”, और X एक अपरीक्षित legacy method है, तो पुराने method का नाम बदलें, मूल नाम के साथ एक नया method बनाएँ जो पुराने को बुलाता है और फिर Y करता है, और Y को अपने आप में परखें। callers वही नाम बुलाते रहते हैं और अब दोनों व्यवहार पाते हैं। class-स्तरीय संस्करण, Wrap Class, नए व्यवहार को एक wrapper object में रखता है, जो legacy कोड पर लागू [डेकोरेटर](../डेकोरेटर/) पैटर्न है।

## अन्य नाम

रैप क्लास (Wrap Class) एक method के बजाय एक object के साथ वही विचार है। दोनों Michael Feathers की *Working Effectively with Legacy Code* से आते हैं, अध्याय “I Don't Have Much Time and I Have to Change It” में।

## उद्देश्य

ऐसा व्यवहार जोड़ें जो एक मौजूदा method के साथ चलता है, method की body को संपादित किए बिना, ताकि नया व्यवहार अलग, परखने योग्य, और हटाने में आसान हो, और पुराना तर्क अछूता रहे।

## समस्या

आपके warehouse सिस्टम में एक `InventoryService.reserveStock(orderId, lines)` method है। यह locking, bins के पार आवंटन, backorder प्रबंधन, और डेटाबेस writes की 120 पंक्तियाँ है। किसी ने इसके लिए test नहीं लिखा, और यह checkout से, admin console से, और एक रात्रिकालीन पुनः-आवंटन job से बुलाया जाता है।

अनुपालन अब हर आरक्षण के लिए एक audit record की माँग करता है: किसने क्या आरक्षित किया, किस ऑर्डर के लिए, और कब, audit log में लिखा। स्वाभाविक संपादन `reserveStock` में कुछ पंक्तियाँ बिखेरना है, शायद अंत के पास जहाँ आरक्षित मात्राएँ ज्ञात हैं। वह एक cross-cutting चिंता (auditing) को आवंटन तर्क के अंदर रखता है, पहले से लंबे method को लंबा बनाता है, और आपको यह परखने का कोई तरीक़ा नहीं देता कि audit प्रविष्टि सही है बिना पूरे आवंटन को एक डेटाबेस के विरुद्ध चलाए।

आप इसके बजाय तीनों कॉल स्थलों में से हर एक पर audit कॉल जोड़ सकते हैं, लेकिन तब चौथा caller, अगले वर्ष लिखा, इसे भूल जाएगा।

## संदर्भ और प्रभावी कारक

- **नया व्यवहार कालिक है, संरचनात्मक नहीं।** यह मौजूदा काम से पहले या बाद होता है, इसके बीच में नहीं।
- **सभी callers को यह मिलना चाहिए।** आवश्यकता कहती है “हर आरक्षण”, इसलिए बदलाव method पर होता है, इसके callers पर नहीं।
- **पुराना method संपादित करना जोखिम भरा है।** इसकी body अपरीक्षित है; वहाँ आप जो हर पंक्ति बदलते हैं वह एक ऐसी पंक्ति है जिसे आप सत्यापित नहीं कर सकते।
- **नया व्यवहार अपने tests का हक़दार है।** audit records एक अनुपालन आवश्यकता हैं; आप प्रमाण चाहते हैं कि वे सही हैं।
- **नाम अर्थ ले जाते हैं।** एक method का नाम बदलना हर पाठक के मानसिक मॉडल को छूता है, इसलिए पुराने और नए methods के लिए आपके चुने नाम मायने रखते हैं।

## समाधान

Wrap Method के दो रूप हैं।

**पहला रूप (नाम रखें)।**

1. मौजूदा method की घोषणा का नाम बदलें, उदाहरण के लिए `reserveStock` से `allocateStock`, और इसे निजी बनाएँ। कॉल स्थलों का नाम न बदलें: callers मूल नाम उपयोग करते रहते हैं, जिसे wrapper अपनाने वाला है।
2. मूल नाम और signature के साथ एक नया method बनाएँ।
3. नए method में, नाम बदले method को बुलाएँ, फिर (या इससे पहले) एक नया method बुलाएँ जिसमें जोड़ा व्यवहार है।
4. जोड़े व्यवहार को tests के साथ विकसित करें, जैसे आप एक [स्प्राउट मेथड](../स्प्राउट-मेथड/) करते।

**दूसरा रूप (नया नाम)।** पुराने method को जैसा है वैसा छोड़ें और `reserveStockAndAudit` जैसा एक नया सार्वजनिक method जोड़ें, जो पुराने और नए व्यवहार को बुलाता है। callers नाम बदलकर चुनते हैं। इसे तब उपयोग करें जब केवल कुछ callers को नया व्यवहार मिलना चाहिए, या जब आप एक स्पष्ट, क्रमिक migration चाहते हैं।

प्रतिभागी हैं:

- **मूल व्यवहार**: पुरानी method body, नाम बदली लेकिन अन्यथा अपरिवर्तित।
- **Wrapper**: वह method जिसे callers उपयोग करते हैं, जो पुराने और नए व्यवहार का समन्वय करता है।
- **जोड़ा व्यवहार**: एक नया, अलग से परखा method या सहयोगी।

**Wrap Class** वही विचार object स्तर पर लागू करता है: एक नई class लिखें जो वही interface लागू करती है, पुरानी class का एक instance रखती है, और हर कॉल के इर्द-गिर्द व्यवहार जोड़ती है। वह [डेकोरेटर](../डेकोरेटर/) पैटर्न है। इसे तब चुनें जब host class को एक test में बनाना बहुत कठिन हो, या जब जोड़ा व्यवहार एक नीति (auditing, caching, metrics) हो जिसे आप दूसरे कार्यान्वयनों पर भी लागू करना चाहें।

## संरचना

```mermaid
sequenceDiagram
    participant Caller
    participant Wrapper as reserveStock() (wrapper)
    participant Old as allocateStock() (old body)
    participant Audit as recordReservation() (new, tested)
    Caller->>Wrapper: reserveStock(orderId, lines, actor)
    Wrapper->>Old: allocateStock(orderId, lines)
    Old-->>Wrapper: Reservation
    Wrapper->>Audit: recordReservation(reservation, actor)
    Wrapper-->>Caller: Reservation
```

caller को पता नहीं कि कुछ बदला। wrapper पहले पुरानी body को बुलाता है क्योंकि audit record को आरक्षण का परिणाम चाहिए, फिर नए व्यवहार को बुलाता है। अगर नए व्यवहार को पहले होना होता (मान लीजिए, एक अनुमति जाँच), तो क्रम उलट होता।

## उदाहरण

बदलाव से पहले class, संक्षिप्त।

```typescript
// inventory-service.ts (before)
export class InventoryService {
  constructor(private readonly db: WarehouseDb) {}

  async reserveStock(orderId: string, lines: readonly OrderLine[]): Promise<Reservation> {
    // ...120 lines: lock rows, choose bins, split backorders, write allocations...
  }
}
```

audit व्यवहार नया है, इसलिए इसे पहले अपनी छोटी, परखने योग्य इकाई के रूप में लिखें। यह एक `AuditLog` interface पर निर्भर है, एक ठोस logger पर नहीं।

```typescript
// reservation-audit.ts
export interface OrderLine { sku: string; quantity: number }
export interface Reservation {
  orderId: string;
  allocated: ReadonlyArray<{ sku: string; quantity: number; bin: string }>;
  backordered: ReadonlyArray<{ sku: string; quantity: number }>;
}
export interface AuditEntry {
  type: "stock.reserved";
  actor: string;
  orderId: string;
  at: string;
  details: { allocatedUnits: number; backorderedUnits: number; skus: string[] };
}
export interface AuditLog { append(entry: AuditEntry): Promise<void> }

export function buildReservationAudit(reservation: Reservation, actor: string, at: Date): AuditEntry {
  const sum = (rows: ReadonlyArray<{ quantity: number }>) => rows.reduce((n, row) => n + row.quantity, 0);
  const skus = [...new Set([...reservation.allocated, ...reservation.backordered].map((row) => row.sku))].sort();
  return {
    type: "stock.reserved",
    actor,
    orderId: reservation.orderId,
    at: at.toISOString(),
    details: { allocatedUnits: sum(reservation.allocated), backorderedUnits: sum(reservation.backordered), skus },
  };
}
```

अब wrap। पुरानी body, अछूती, एक निजी method में जाती है। सार्वजनिक नाम एक छोटा समन्वयक बन जाता है।

```typescript
// inventory-service.ts (after)
import { buildReservationAudit, type AuditLog, type OrderLine, type Reservation } from "./reservation-audit.js";

export class InventoryService {
  constructor(
    private readonly db: WarehouseDb,
    private readonly audit: AuditLog,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async reserveStock(orderId: string, lines: readonly OrderLine[], actor: string): Promise<Reservation> {
    const reservation = await this.allocateStock(orderId, lines);
    await this.audit.append(buildReservationAudit(reservation, actor, this.now()));
    return reservation;
  }

  private async allocateStock(orderId: string, lines: readonly OrderLine[]): Promise<Reservation> {
    // ...the same 120 lines as before, not edited...
  }
}
```

callers के लिए दो चीज़ें बदलीं: constructor को एक `AuditLog` चाहिए, और `reserveStock` एक `actor` लेता है। TypeScript का compiler हर उस कॉल स्थल की ओर इशारा करेगा जिसे अद्यतन चाहिए, जो ठीक वह मदद है जो आप एक अपरीक्षित method के साथ चाहते हैं। अगर signature बदलना बहुत विघटनकारी है, तो इसके बजाय दूसरा रूप उपयोग करें: `reserveStock` को जैसा था वैसा रखें और `reserveStockAndAudit` जोड़ें, फिर callers को एक-एक करके स्थानांतरित करें।

tests एक warehouse डेटाबेस को छुए बिना नए व्यवहार को कवर करते हैं।

```typescript
// reservation-audit.test.ts
import { describe, it, expect } from "vitest";
import { buildReservationAudit, type Reservation } from "./reservation-audit.js";

describe("buildReservationAudit", () => {
  const reservation: Reservation = {
    orderId: "ord_1042",
    allocated: [
      { sku: "MUG-RED", quantity: 2, bin: "A-03" },
      { sku: "MUG-RED", quantity: 1, bin: "B-11" },
    ],
    backordered: [{ sku: "TEAPOT", quantity: 1 }],
  };

  it("summarizes allocated and backordered units", () => {
    const entry = buildReservationAudit(reservation, "user:maria", new Date("2026-05-04T09:30:00Z"));
    expect(entry).toEqual({
      type: "stock.reserved",
      actor: "user:maria",
      orderId: "ord_1042",
      at: "2026-05-04T09:30:00.000Z",
      details: { allocatedUnits: 3, backorderedUnits: 1, skus: ["MUG-RED", "TEAPOT"] },
    });
  });
});
```

अगर आप एक test भी चाहते हैं कि `reserveStock` वास्तव में audit log को बुलाता है, तो आपको एक नक़ली `WarehouseDb` के साथ `InventoryService` बनाना होगा, जहाँ एक [सीम](../सीम/) आता है। जब वह बहुत कठिन हो, तो Wrap Class विकल्प है: एक `AuditedInventory` जो वही interface लागू करता है और वास्तविक सर्विस रखता है, आंतरिक सर्विस के लिए एक [टेस्ट डबल](../टेस्ट-डबल/) के साथ परखने योग्य।

## कब उपयोग करें

- नए व्यवहार को हर बार होना चाहिए जब एक मौजूदा method चलता है, इसके मुख्य काम से पहले या बाद।
- जोड़ा व्यवहार method के आंतरिक हिस्सों से स्वतंत्र है: auditing, logging, metrics, सूचनाएँ, cache अमान्यकरण, अनुमति जाँचें।
- मौजूदा method लंबा और अपरीक्षित है, और आप इसकी body संपादित करने से बचना चाहते हैं।
- आप चाहते हैं कि नया व्यवहार बाद में खोजना, परखना, और हटाना आसान हो।
- केवल कुछ callers को नया व्यवहार मिलना चाहिए (दूसरा रूप, एक नए नाम के साथ, उपयोग करें)।

## कब उपयोग न करें

- नए व्यवहार को method के बीच में, मध्यवर्ती मानों का उपयोग करते हुए होना है। उस बिंदु पर इसके बजाय [स्प्राउट मेथड](../स्प्राउट-मेथड/) उपयोग करें।
- जोड़े व्यवहार को बदलना है कि पुराना method क्या करता है, केवल इसमें जोड़ना नहीं। लपेटना अंदर को नहीं बदल सकता; आपको [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/) कवरेज और वास्तविक refactoring चाहिए।
- cross-cutting चिंता दर्जनों methods पर लागू होती है। हर एक को हाथ से लपेटना शोर बन जाता है; पूरे interface पर एक [डेकोरेटर](../डेकोरेटर/), middleware, या आपके platform की [aspect-oriented programming](https://en.wikipedia.org/wiki/Aspect-oriented_programming) सुविधाओं पर विचार करें।
- नाम बदलना पाठकों को भ्रमित करेगा क्योंकि पुराना नाम पुराने व्यवहार का ठीक वर्णन करता था। दूसरा रूप या नामों की एक बेहतर जोड़ी चुनें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| पुरानी method body बिल्कुल संपादित नहीं होती | पुराने व्यवहार को एक नया नाम मिलता है, जो अटपटा या अस्पष्ट हो सकता है |
| नया व्यवहार अलग और पूरी तरह परखने योग्य है | wrapper स्वयं (समन्वय) अक्सर अपरीक्षित है |
| सभी callers को स्वचालित रूप से नया व्यवहार मिलता है (पहला रूप) | signature बदलना, जैसा उदाहरण में है, हर caller तक फैलता है |
| हटाना आसान: wrapper कॉल हटाएँ | समय के साथ wrappers की परतें छिपा सकती हैं कि एक method वास्तव में क्या करता है |
| Wrap Class एक सुप्रसिद्ध डिज़ाइन (Decorator) फिर से उपयोग करता है | Wrap Class को लागू करने के लिए एक interface चाहिए, जो legacy classes में अक्सर नहीं होता |

केंद्रीय तनाव जोखिम भरे कोड में संपादनों से बचने और अप्रत्यक्षता जोड़ने के बीच है। Wrap Method एक ऐसे method में व्यवहार जोड़ने का सबसे सुरक्षित तरीक़ा है जिस पर आप भरोसा नहीं करते, क्योंकि method की body बिल्कुल नहीं बदलती। क़ीमत थोड़ी अधिक संरचना है: एक नाम बदला method, एक समन्वयक, कभी-कभी एक नई class। वह क़ीमत आमतौर पर एक बार चुकाने योग्य है। अगर आप पाते हैं कि आप wrapper को लपेट रहे हैं, तो मूल को परीक्षण के तहत लाने और इसे पुनर्संरचित करने का समय है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **घोषणा का नाम बदलें, references का नहीं।** एक editor की rename refactoring हर caller को भी पुरानी body पर फिर से लिखेगी, जो आप जो चाहते हैं उसका उलटा है। घोषणा का नाम हाथ से बदलें, मूल नाम के तहत wrapper जोड़ें, और compiler को पुष्टि करने दें कि सब कुछ अभी भी हल होता है।
- **पुराने method को उसके नाम पर रखें जो यह करता है।** `allocateStock` पुरानी body का वर्णन `reserveStockOld` या `reserveStockInner` से बेहतर करता है।
- **विफलता अर्थ तय करें।** अगर audit write विफल होता है, तो क्या आरक्षण rollback होना चाहिए? लपेटना इस प्रश्न को दृश्यमान बनाता है; इसका जान-बूझकर उत्तर दें, और उस पथ को भी परखें।
- **wrapper को नीरस रखें।** इसे कॉलों की एक छोटी सूची के रूप में पढ़ना चाहिए। इसमें कोई भी तर्क अपरीक्षित तर्क है।
- **जब नीति आवर्ती हो तो Wrap Class को प्राथमिकता दें।** अगर auditing inventory, भुगतानों, और refunds पर लागू होगी, तो एक फिर से उपयोग योग्य decorator तीन हाथ से लिखे wrappers से बेहतर है।
- **Wrap Method और [प्रॉक्सी](../प्रॉक्सी/) एक जैसे दिखते हैं।** एक proxy एक object तक पहुँच नियंत्रित करता है (lazy loading, दूरस्थ पहुँच, अनुमतियाँ) और आमतौर पर subject जैसा ही interface रखता है; Wrap Method व्यवहार को सुरक्षित रूप से जोड़ने के लिए एक legacy-कोड तकनीक है। आकार ओवरलैप करते हैं, कारण भिन्न हैं।

## ज्ञात उपयोग

- फ़ेदर्स Wrap Method और Wrap Class को Sprout Method और Sprout Class के बगल में समय के दबाव में अपरीक्षित कोड बदलने की मुख्य तकनीकों के रूप में प्रस्तुत करते हैं।
- एक्सप्रेस और Koa जैसे web frameworks में middleware श्रृंखलाएँ लपेटने के विचार को व्यवस्थित रूप से लागू करती हैं, handlers को संपादित किए बिना उनसे पहले और बाद व्यवहार जोड़ते हुए।

## संबंधित पैटर्न

- [स्प्राउट मेथड](../स्प्राउट-मेथड/): एक मौजूदा method के बीच में नया व्यवहार जोड़ने की साथी तकनीक।
- [डेकोरेटर](../डेकोरेटर/): Wrap Class legacy कोड को परखने योग्य बनाने के लिए लाया गया एक Decorator है।
- [प्रॉक्सी](../प्रॉक्सी/): वही संरचना, अलग उद्देश्य (व्यवहार जोड़ने के बजाय पहुँच नियंत्रित करना)।
- [सीम](../सीम/): तब चाहिए जब आप केवल नए व्यवहार के बजाय wrapper के समन्वय को परखना चाहें।
- [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/): बाद में refactor करने से पहले लपेटे method के व्यवहार को स्थिर करता है।
- [टेस्ट डबल](../टेस्ट-डबल/): एक wrap class परखते समय आंतरिक सर्विस का स्थान लेता है।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): वह refactoring जिसे आप अंततः पुरानी body के अंदर लागू करेंगे एक बार इसके tests हों।

## संदर्भ और आगे पढ़ने के लिए

- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। अध्याय 6, “I Don't Have Much Time and I Have to Change It”। <https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Decorator पैटर्न।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। <https://martinfowler.com/books/refactoring.html>
- Nicolas Carlo, “The key points of Working Effectively with Legacy Code”, Understand Legacy Code। <https://understandlegacycode.com/blog/key-points-of-working-effectively-with-legacy-code/>
- Wikipedia, “Decorator pattern”। <https://en.wikipedia.org/wiki/Decorator_pattern>
- Wikipedia, “Legacy code”। <https://en.wikipedia.org/wiki/Legacy_code>
