---
title: प्रॉक्सी
slug: प्रॉक्सी
category: object-oriented-design
kind: pattern
summary: किसी असली ऑब्जेक्ट के सामने समान इंटरफ़ेस वाला एक स्थानापन्न ऑब्जेक्ट रखें ताकि उस तक पहुँच को नियंत्रित किया जा सके, चाहे इसका मतलब उसे नेटवर्क के पार कॉल करना हो, उसे आलस्य से बनाना हो, या पहले अनुमतियाँ जाँचना हो।
aliases:
  - सरोगेट
  - Surrogate
tags:
  - gof
  - structural
  - access-control
  - lazy-loading
  - remote-objects
related:
  - डेकोरेटर
  - अडैप्टर
  - फ़साड
  - लेज़ी-लोड
  - लेज़ी-इनिशियलाइज़ेशन
  - एम्बेसडर
  - स्मार्ट-प्रॉक्सी
  - रिमोट-प्रोसीजर-इनवोकेशन
---
# प्रॉक्सी

## सारांश

एक प्रॉक्सी किसी असली ऑब्जेक्ट (सब्जेक्ट) के समान इंटरफ़ेस को लागू करता है और उसके और उसके क्लाइंट के बीच बैठता है। क्लाइंट सोचते हैं कि वे सब्जेक्ट से बात कर रहे हैं; प्रॉक्सी तय करता है कि कॉल उस तक कब, क्या और कैसे पहुँचेगी। पारंपरिक प्रकार हैं रिमोट प्रॉक्सी (सब्जेक्ट किसी दूसरी प्रोसेस में रहता है), वर्चुअल प्रॉक्सी (सब्जेक्ट महँगा है और केवल ज़रूरत पड़ने पर बनाया जाता है), और प्रोटेक्शन प्रॉक्सी (कॉलर को ऑपरेशन करने की अनुमति होनी चाहिए)।

## अन्य नाम

सरोगेट (Surrogate), Design Patterns पुस्तक द्वारा दिया गया उपनाम। कई फ़्रेमवर्क जनरेट किए गए रिमोट प्रॉक्सी को “stub” या “client stub” कहते हैं।

## उद्देश्य

किसी दूसरे ऑब्जेक्ट तक पहुँच नियंत्रित करने के लिए उसका एक स्थानापन्न या प्लेसहोल्डर प्रदान करना। ज़ोर *नियंत्रण* पर है: प्रॉक्सी सब्जेक्ट के साथ संबंध को प्रबंधित करता है, जिसमें यह शामिल है कि वह कहाँ रहता है, कब मौजूद होता है, और कौन उसका उपयोग कर सकता है।

## समस्या

आपकी ऑर्डर सर्विस को इन्वेंटरी सर्विस से स्टॉक स्तर चाहिए, जो कहीं और चलती है और एक HTTP API उपलब्ध कराती है। ऑर्डर कोड एक दर्जन जगहों पर `inventory.available(sku)` कॉल करता है, और कुछ एडमिन स्क्रीन स्टॉक-गणना के बाद गिनती सुधारने के लिए `inventory.adjust(sku, delta, reason)` कॉल करती हैं।

तीन समस्याएँ दिखती हैं। पहली, हर कॉल साइट URL बनाती है, ऑथ हेडर जोड़ती है, JSON पार्स करती है और HTTP एरर को मैप करती है, इसलिए नेटवर्क बिज़नेस लॉजिक में रिसता है और यूनिट टेस्ट को एक HTTP मॉक चाहिए। दूसरी, क्लाइंट बनाना महँगा है: यह डिस्कवरी के ज़रिए सर्विस का पता खोजता है और TLS (Transport Layer Security) क्लाइंट सर्टिफ़िकेट लोड करता है। जो कमांड-लाइन टूल कभी इन्वेंटरी को छूते भी नहीं, वे भी स्टार्टअप की यह लागत चुकाते हैं क्योंकि क्लाइंट बूट के समय तुरंत बना दिया जाता है। तीसरी, समायोजन प्रतिबंधित होने चाहिए: केवल सही रोल वाला स्टाफ़ स्टॉक समायोजित कर सकता है, और बड़े समायोजन के लिए एक पर्यवेक्षक चाहिए। आज वह जाँच उन दो एडमिन स्क्रीन में कॉपी की गई है जो इसके बारे में जानती हैं, और पिछले महीने जोड़ी गई एक तीसरी स्क्रीन इसे भूल गई।

तीनों समस्याओं का आकार एक ही है। कॉलर और असली इन्वेंटरी के बीच, बिल्कुल उसी इंटरफ़ेस के साथ, कुछ खड़ा होना चाहिए, ताकि कॉलर अनजान बने रहें।

## संदर्भ और प्रभावी कारक

- **क्लाइंट को एक इंटरफ़ेस के विरुद्ध कोड लिखना चाहिए।** ऑर्डर लॉजिक `InventoryService` चाहता है, HTTP, डिस्कवरी या ऑथराइज़ेशन के विवरण नहीं।
- **सब्जेक्ट रिमोट, महँगा या संवेदनशील है।** इनमें से हर एक अलग तरह के नियंत्रण की माँग करता है।
- **नियंत्रण सुसंगत होना चाहिए।** एक अनुमति जाँच जिसे हर कॉलर को याद रखना पड़े, अंततः भुला दी जाएगी।
- **प्रतिस्थापनीयता मायने रखती है।** टेस्ट और टूल को कॉलर बदले बिना एक नकली या स्थानीय कार्यान्वयन लगा पाना चाहिए।
- **पारदर्शिता कभी पूर्ण नहीं होती।** एक रिमोट कॉल विफल हो सकती है और स्थानीय कॉल से धीमी होती है; एक आलसी ऑब्जेक्ट पहले उपयोग पर विफल हो सकता है। प्रॉक्सी इसे पूरी तरह छिपा नहीं सकता।
- **हर परत विलंबता और इनडायरेक्शन जोड़ती है,** जो हॉट पाथ पर मायने रखता है।

## समाधान

सब्जेक्ट का इंटरफ़ेस परिभाषित करें और प्रॉक्सी से उसे लागू करवाएँ। प्रॉक्सी असली सब्जेक्ट का रेफ़रेंस रखता है (या जानता है कि उसे कैसे पाना है)। हर मेथड प्रॉक्सी के प्रकार के अनुरूप नियंत्रण लॉजिक चलाता है और फिर सब्जेक्ट को आगे भेजता है, या, रिमोट प्रॉक्सी के लिए, रिक्वेस्ट को स्वयं नेटवर्क के पार भेजता है।

प्रतिभागी हैं:

- **सब्जेक्ट**: असली ऑब्जेक्ट और प्रॉक्सी द्वारा साझा इंटरफ़ेस, यहाँ `InventoryService`।
- **असली सब्जेक्ट**: वह ऑब्जेक्ट जिसका प्रॉक्सी प्रतिनिधित्व करता है। रिमोट प्रॉक्सी के लिए, असली सब्जेक्ट किसी दूसरी प्रोसेस में रहता है और प्रॉक्सी उसका स्थानीय प्रतिनिधि है।
- **प्रॉक्सी**: सब्जेक्ट इंटरफ़ेस को लागू करता है और पहुँच नियंत्रित करता है। सामान्य प्रकार:
  - *रिमोट प्रॉक्सी*: कॉल को एनकोड करता है और उन्हें दूसरे एड्रेस स्पेस में मौजूद सब्जेक्ट को भेजता है (`RemoteInventory`)।
  - *वर्चुअल प्रॉक्सी*: एक महँगे सब्जेक्ट का निर्माण उसके पहले उपयोग तक टालता है (`LazyInventory`)।
  - *प्रोटेक्शन प्रॉक्सी*: आगे भेजने से पहले कॉलर की अनुमतियाँ जाँचता है (`AuthorizingInventory`)।
  - *स्मार्ट रेफ़रेंस*: पहुँच पर हिसाब-किताब जोड़ता है, जैसे रेफ़रेंस काउंटिंग, लॉकिंग या कैशिंग।

[डेकोरेटर](../डेकोरेटर/) से अंतर उद्देश्य का है, आकार का नहीं। एक डेकोरेटर वैकल्पिक ज़िम्मेदारियाँ जोड़ता है जिन्हें क्लाइंट अपनी मर्ज़ी से परत-दर-परत लगाता है; एक प्रॉक्सी अपने सब्जेक्ट तक पहुँच नियंत्रित करता है और आमतौर पर स्वयं तय करता है कि सब्जेक्ट कैसे बनाया या पहुँचा जाए।

## संरचना

```mermaid
classDiagram
    class InventoryService {
        <<interface>>
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class RemoteInventory {
        -baseUrl: string
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class LazyInventory {
        -subject: Promise~InventoryService~
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class AuthorizingInventory {
        -subject: InventoryService
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class OrderService
    OrderService --> InventoryService
    InventoryService <|.. RemoteInventory
    InventoryService <|.. LazyInventory
    InventoryService <|.. AuthorizingInventory
    AuthorizingInventory o--> InventoryService : guards
    LazyInventory o--> InventoryService : creates on first use
    RemoteInventory ..> InventoryAPI : HTTP
```

`OrderService` केवल `InventoryService` पर निर्भर है। रन टाइम पर उसे एक `AuthorizingInventory` मिलता है, जो एक `LazyInventory` की रक्षा करता है, जो पहले उपयोग पर एक `RemoteInventory` बनाता है; फिर रिमोट प्रॉक्सी असली इन्वेंटरी सर्विस से HTTP में बात करता है। हर प्रॉक्सी कॉलर के लिए अदृश्य है।

## उदाहरण

सब्जेक्ट इंटरफ़ेस और रिमोट प्रॉक्सी। नेटवर्क का सारा विवरण यहीं रहता है, इसलिए कॉलर कभी कोई URL नहीं देखते।

```typescript
interface InventoryService {
  available(sku: string): Promise<number>;
  /** Returns the new on-hand quantity. */
  adjust(sku: string, delta: number, reason: string): Promise<number>;
}

class InventoryUnavailableError extends Error {}
class ForbiddenError extends Error {}

class RemoteInventory implements InventoryService {
  constructor(private readonly baseUrl: URL, private readonly accessToken: () => Promise<string>) {}

  async available(sku: string): Promise<number> {
    const body = await this.call<{ available: number }>("GET", `/v1/skus/${encodeURIComponent(sku)}/availability`);
    return body.available;
  }

  async adjust(sku: string, delta: number, reason: string): Promise<number> {
    const body = await this.call<{ onHand: number }>("POST", `/v1/skus/${encodeURIComponent(sku)}/adjustments`, { delta, reason });
    return body.onHand;
  }

  private async call<T>(method: "GET" | "POST", path: string, payload?: object): Promise<T> {
    let res: Response;
    try {
      res = await fetch(new URL(path, this.baseUrl), {
        method,
        headers: { authorization: `Bearer ${await this.accessToken()}`, "content-type": "application/json" },
        body: payload ? JSON.stringify(payload) : undefined,
        signal: AbortSignal.timeout(2_000),
      });
    } catch (err) {
      throw new InventoryUnavailableError("inventory service unreachable", { cause: err });
    }
    if (res.status === 403) throw new ForbiddenError("inventory service refused the request");
    if (!res.ok) throw new InventoryUnavailableError(`inventory service returned ${res.status}`);
    return (await res.json()) as T;
  }
}
```

एक वर्चुअल प्रॉक्सी महँगे सेटअप को पहली कॉल तक टालता है, और समवर्ती कॉलर के बीच प्रगति में चल रहे एक ही निर्माण को साझा करता है:

```typescript
class LazyInventory implements InventoryService {
  private subject: Promise<InventoryService> | undefined;

  constructor(private readonly create: () => Promise<InventoryService>) {}

  private real(): Promise<InventoryService> {
    this.subject ??= this.create().catch((err: unknown) => {
      this.subject = undefined; // allow a later call to retry creation
      throw err;
    });
    return this.subject;
  }

  async available(sku: string) { return (await this.real()).available(sku); }
  async adjust(sku: string, delta: number, reason: string) { return (await this.real()).adjust(sku, delta, reason); }
}
```

एक प्रोटेक्शन प्रॉक्सी नियमों को ठीक एक जगह लागू करता है। रीड सीधे गुज़र जाते हैं; राइट जाँचे जाते हैं:

```typescript
interface Principal { userId: string; roles: ReadonlySet<string> }

class AuthorizingInventory implements InventoryService {
  constructor(
    private readonly subject: InventoryService,
    private readonly currentPrincipal: () => Principal,
    private readonly supervisorThreshold = 100,
  ) {}

  available(sku: string) { return this.subject.available(sku); }

  adjust(sku: string, delta: number, reason: string) {
    const who = this.currentPrincipal();
    if (!who.roles.has("inventory:adjust")) {
      return Promise.reject(new ForbiddenError(`${who.userId} may not adjust stock`));
    }
    if (Math.abs(delta) > this.supervisorThreshold && !who.roles.has("inventory:supervisor")) {
      return Promise.reject(new ForbiddenError(`adjustments over ${this.supervisorThreshold} units need a supervisor`));
    }
    return this.subject.adjust(sku, delta, `${reason} [by ${who.userId}]`);
  }
}
```

जोड़ना एक बार होता है। कॉलर को एक `InventoryService` मिलता है और वे कभी नहीं जानते कि असली के सामने कौन-से प्रॉक्सी बैठे हैं:

```typescript
declare function discoverService(name: string): Promise<URL>;
declare function loadClientToken(): Promise<string>;
declare function currentPrincipal(): Principal; // e.g. read from per-request context

const inventory: InventoryService = new AuthorizingInventory(
  new LazyInventory(async () => new RemoteInventory(await discoverService("inventory"), loadClientToken)),
  currentPrincipal,
);

class OrderService {
  constructor(private readonly inventory: InventoryService) {}

  async canFulfill(lines: readonly { sku: string; quantity: number }[]): Promise<boolean> {
    const levels = await Promise.all(lines.map((l) => this.inventory.available(l.sku)));
    return lines.every((l, i) => levels[i]! >= l.quantity);
  }
}

const orders = new OrderService(inventory);
console.log(await orders.canFulfill([{ sku: "BEAN-1KG", quantity: 2 }]));
```

JavaScript में एक अंतर्निहित `Proxy` ऑब्जेक्ट भी है जो किसी भी ऑब्जेक्ट पर प्रॉपर्टी पहुँच को इंटरसेप्ट करता है। यह कई डायनामिक प्रॉक्सी के पीछे की भाषा सुविधा है, और यह हर इंटरफ़ेस सदस्य के लिए एक मेथड लिखे बिना एक सामान्य प्रॉक्सी बना सकता है:

```typescript
function traced<T extends object>(target: T, onCall: (method: string, ms: number) => void): T {
  return new Proxy(target, {
    get(obj, prop, receiver) {
      const value: unknown = Reflect.get(obj, prop, receiver);
      if (typeof value !== "function") return value;
      return async (...args: unknown[]) => {
        const started = performance.now();
        try {
          return await value.apply(obj, args);
        } finally {
          onCall(String(prop), performance.now() - started);
        }
      };
    },
  });
}

const observed = traced(inventory, (method, ms) => console.log(`inventory.${method} took ${ms.toFixed(1)} ms`));
```

`traced` जैसे सामान्य प्रॉक्सी सुविधाजनक हैं लेकिन हर मेथड के बारे में कंपाइलर की दृष्टि को दरकिनार कर देते हैं, इसलिए उन्हें वास्तव में एकरूप सरोकारों के लिए रखें और उन्हें अच्छी तरह टेस्ट करें।

## कब उपयोग करें

- असली ऑब्जेक्ट किसी दूसरी प्रोसेस या मशीन में रहता है और आप चाहते हैं कि कॉलर उसे एक स्थानीय इंटरफ़ेस के ज़रिए उपयोग करें (रिमोट प्रॉक्सी, client stub)।
- असली ऑब्जेक्ट बनाना या लोड करना महँगा है, और कई कोड पाथ कभी उसका उपयोग नहीं करते (वर्चुअल प्रॉक्सी)।
- असली ऑब्जेक्ट तक पहुँचने से पहले पहुँच की सुसंगत जाँच होनी चाहिए (प्रोटेक्शन प्रॉक्सी)।
- आपको हर पहुँच पर हिसाब-किताब चाहिए: रेफ़रेंस काउंटिंग, लॉकिंग, ऑडिटिंग, परिणामों की कैशिंग, या बदली हुई स्टेट को ट्रैक करना (स्मार्ट रेफ़रेंस)।
- आप कॉलर बदले बिना टेस्ट या टूल में असली ऑब्जेक्ट को बदलना चाहते हैं।

## कब उपयोग न करें

- आप लॉगिंग या मेट्रिक्स जैसा वैकल्पिक, क्लाइंट द्वारा चुना गया व्यवहार परत-दर-परत जोड़ना चाहते हैं। वह [डेकोरेटर](../डेकोरेटर/) है, भले ही कोड एक जैसा दिखे।
- क्लाइंट को जो इंटरफ़ेस चाहिए वह सब्जेक्ट के इंटरफ़ेस से अलग है। वह [अडैप्टर](../अडैप्टर/) है।
- आप कई ऑब्जेक्ट पर एक सरल इंटरफ़ेस चाहते हैं। वह [फ़साड](../फ़साड/) है।
- नेटवर्क को छिपाना कॉलर को गुमराह करेगा। एक रिमोट कॉल जो स्थानीय दिखती है, बातूनी, विलंबता-भारी उपयोग को आमंत्रित करती है; [वितरित कंप्यूटिंग की भ्रांतियाँ](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing) लागू होती हैं। कभी-कभी एक स्पष्ट रूप से एसिंक्रोनस, मोटे दाने वाला क्लाइंट एक पारदर्शी प्रॉक्सी से अधिक ईमानदार होता है।
- सरोकार प्रोसेस के बाहर का है, जैसे किसी सर्विस की हर बाहर जाने वाली कॉल के लिए म्यूचुअल TLS, रीट्राई या रूटिंग। एक [एम्बेसडर](../एम्बेसडर/) या सर्विस मेश प्रॉक्सी इसे कोड बदलाव के बिना संभालता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कॉलर स्थान, जीवनचक्र और पहुँच नियमों से अनजान रहते हैं | पारदर्शिता उन विलंबता और विफलता के तरीकों को छिपा सकती है जिनका कॉलर को सम्मान करना चाहिए |
| पहुँच नियंत्रण और हिसाब-किताब एक ही जगह रहते हैं | डीबग करने के लिए एक और परत, और स्टैक ट्रेस लंबे हो जाते हैं |
| महँगे सब्जेक्ट केवल ज़रूरत पड़ने पर बनाए जाते हैं | आलसी निर्माण विफलताओं को स्टार्टअप से पहले उपयोग पर ले जाता है, जिसे पकड़ना कठिन है |
| टेस्ट और स्थानीय टूल के लिए आसान प्रतिस्थापन | प्रॉक्सी और सब्जेक्ट पर पहचान जाँच (`===`, `instanceof`) अलग होती हैं |
| सामान्य प्रॉक्सी (डायनामिक या भाषा-स्तर के) एक साथ कई इंटरफ़ेस को कवर करते हैं | डायनामिक प्रॉक्सी स्टैटिक टाइपिंग को कमज़ोर करते हैं और प्रॉपर्टी पहुँच के अर्थ से चौंका सकते हैं |

केंद्रीय तनाव पारदर्शिता और ईमानदारी के बीच है। एक प्रॉक्सी ठीक इसीलिए मूल्यवान है कि कॉलर उसे असली ऑब्जेक्ट से अलग नहीं बता सकते, लेकिन कुछ अंतर, जैसे एक नेटवर्क राउंड ट्रिप या एक अनुमति विफलता, ऐसी चीज़ें हैं जिनके लिए कॉलर को डिज़ाइन करना चाहिए। इंटरफ़ेस को इन वास्तविकताओं के बारे में ईमानदार रखें (एसिंक्रोनस मेथड, `InventoryUnavailableError` और `ForbiddenError` जैसे टाइप किए गए एरर), और प्रॉक्सी को केवल वही छिपाने दें जो कॉलर के लिए वास्तव में मायने नहीं रखता।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इंटरफ़ेस को सबसे धीमे कार्यान्वयन के अनुरूप बनाएँ।** अगर सब्जेक्ट रिमोट हो सकता है, तो उसका इंटरफ़ेस एसिंक्रोनस और उसके एरर स्पष्ट होने चाहिए, स्थानीय कार्यान्वयन के लिए भी।
- **आलसी निर्माण को समवर्तिता की सावधानी चाहिए।** परिणाम को नहीं, निर्माण के प्रॉमिस को कैश करें, ताकि दो समवर्ती पहली कॉल दो सब्जेक्ट न बनाएँ, और विफलता पर उसे साफ़ करें ताकि एक क्षणिक एरर हमेशा के लिए कैश न हो जाए।
- **तय करें कि सब्जेक्ट का मालिक कौन है।** एक वर्चुअल या रिमोट प्रॉक्सी आमतौर पर अपना सब्जेक्ट बनाता और नष्ट करता है; एक प्रोटेक्शन प्रॉक्सी आमतौर पर उसे प्राप्त करता है। इसे दस्तावेज़ित करें, विशेषकर जब सब्जेक्ट कनेक्शन रखता हो।
- **प्रोटेक्शन प्रॉक्सी बचाव की दूसरी पंक्ति हैं।** रिमोट सर्विस को अब भी ऑथराइज़ेशन लागू करना चाहिए। क्लाइंट-साइड जाँच तेज़, मित्रवत एरर देती है लेकिन कभी अकेली जाँच नहीं होती।
- **कैशिंग प्रॉक्सी को अमान्यकरण के नियम चाहिए।** `available` को कुछ सेकंड के लिए भी कैश करना ज़रूरत से ज़्यादा बिक्री करा सकता है; तय करें कि आप कितनी बासी जानकारी सह सकते हैं, या स्पष्ट समाप्ति के साथ [कैश-असाइड](../कैश-असाइड/) का उपयोग करें।
- **भाषा सुविधाओं को जानें।** JavaScript का `Proxy` और `Reflect`, Java का `java.lang.reflect.Proxy`, और .NET का `DispatchProxy` रन टाइम पर प्रॉक्सी बनाते हैं। किसी इंटरफ़ेस डेफ़िनिशन लैंग्वेज (gRPC, OpenAPI) से जनरेट किए गए stub बिल्ड के समय बनाए गए रिमोट प्रॉक्सी हैं।
- **नामों का टकराव।** [लेज़ी लोड](../लेज़ी-लोड/) वर्चुअल प्रॉक्सी को अपने रूपों में से एक के रूप में सूचीबद्ध करता है। एंटरप्राइज़ इंटीग्रेशन में [स्मार्ट प्रॉक्सी](../स्मार्ट-प्रॉक्सी/) एक मैसेजिंग पैटर्न है जो रिक्वेस्ट-रिप्लाई संदेशों को ट्रैक करता है, यह ऑब्जेक्ट पैटर्न नहीं।

## ज्ञात उपयोग

- ECMAScript 2015 में मानकीकृत JavaScript का `Proxy` ऑब्जेक्ट Vue 3 के रिएक्टिविटी सिस्टम और Immer के ड्राफ़्ट ऑब्जेक्ट को शक्ति देता है।
- Java का `java.lang.reflect.Proxy` रन टाइम पर डायनामिक प्रॉक्सी बनाता है; Spring Framework बीन्स के चारों ओर ट्रांज़ैक्शन और सुरक्षा लागू करने के लिए JDK डायनामिक प्रॉक्सी या CGLIB से जनरेट किए गए सबक्लास का उपयोग करता है।
- Hibernate आलस्य से लोड होने वाले एसोसिएशन के लिए प्रॉक्सी लौटाता है, पहली पहुँच पर डेटाबेस से असली एंटिटी लोड करते हुए।
- gRPC और Java RMI (Remote Method Invocation) client stub जनरेट करते हैं जो सर्वर ऑब्जेक्ट के लिए रिमोट प्रॉक्सी हैं।
- .NET के लिए Moq और Java के लिए Mockito जैसी मॉकिंग लाइब्रेरी प्रॉक्सी ऑब्जेक्ट जनरेट करती हैं जो कॉल रिकॉर्ड और सत्यापित करते हैं।

## संबंधित पैटर्न

- [डेकोरेटर](../डेकोरेटर/): वही संरचना; डेकोरेटर क्लाइंट द्वारा चुनी गई, परत-दर-परत लगने वाली ज़िम्मेदारियाँ जोड़ते हैं, जबकि एक प्रॉक्सी पहुँच नियंत्रित करता है और अक्सर अपने सब्जेक्ट को प्रबंधित करता है।
- [अडैप्टर](../अडैप्टर/): अपने सब्जेक्ट को एक अलग इंटरफ़ेस देता है; एक प्रॉक्सी वही इंटरफ़ेस देता है।
- [फ़साड](../फ़साड/): कई ऑब्जेक्ट पर एक नया, सरल इंटरफ़ेस; एक प्रॉक्सी एक के स्थान पर खड़ा होता है।
- [लेज़ी लोड](../लेज़ी-लोड/): टाली गई लोडिंग के लिए एंटरप्राइज़ पैटर्न, जिसकी कार्यान्वयन शैलियों में से एक वर्चुअल प्रॉक्सी है।
- [लेज़ी इनिशियलाइज़ेशन](../लेज़ी-इनिशियलाइज़ेशन/): किसी ऑब्जेक्ट के भीतर निर्माण टालना; एक वर्चुअल प्रॉक्सी यह बाहर से, पारदर्शी रूप से करता है।
- [एम्बेसडर](../एम्बेसडर/): प्रोसेस के बाहर का एक प्रॉक्सी, जो किसी सर्विस के बगल में तैनात होता है और उसकी ओर से नेटवर्क सरोकार संभालता है।
- [स्मार्ट प्रॉक्सी](../स्मार्ट-प्रॉक्सी/): रिक्वेस्ट-रिप्लाई प्रवाह में संदेशों को ट्रैक करने के लिए एक एंटरप्राइज़ इंटीग्रेशन पैटर्न; मिलता-जुलता नाम, अलग समस्या।
- [रिमोट प्रोसीजर इनवोकेशन](../रिमोट-प्रोसीजर-इनवोकेशन/): वह इंटीग्रेशन शैली जिसे रिमोट प्रॉक्सी स्थानीय कॉल जैसा दिखाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Proxy की मूल कैटलॉग प्रविष्टि, रिमोट, वर्चुअल और प्रोटेक्शन प्रॉक्सी सहित।
- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad और Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996। प्रकारों के एक विस्तृत सेट के साथ Proxy शामिल करती है।
- Eric Freeman और Elisabeth Robson, *Head First Design Patterns*, दूसरा संस्करण, O'Reilly Media, 2020। अध्याय 11 रिमोट, वर्चुअल और प्रोटेक्शन प्रॉक्सी को कवर करता है।
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। डेटा एक्सेस में वर्चुअल प्रॉक्सी के लिए “Lazy Load” देखें। <https://martinfowler.com/eaaCatalog/lazyLoad.html>
- MDN Web Docs, “Proxy”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy>
- Microsoft, “Ambassador pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/ambassador>
- Refactoring.Guru, “Proxy”। <https://refactoring.guru/design-patterns/proxy>
- Wikipedia, “Proxy pattern”। <https://en.wikipedia.org/wiki/Proxy_pattern>
