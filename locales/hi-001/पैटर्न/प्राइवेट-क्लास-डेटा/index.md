---
title: प्राइवेट क्लास डेटा
slug: प्राइवेट-क्लास-डेटा
category: object-oriented-design
kind: pattern
summary: किसी क्लास के एक-बार-सेट एट्रिब्यूट को एक अलग, बंद डेटा ऑब्जेक्ट में ले जाएँ ताकि निर्माण के बाद क्लास के अपने मेथड भी उन्हें न बदल सकें।
aliases:
  - प्राइवेट क्लास डेटा
  - Private Class Data
tags:
  - encapsulation
  - structural
  - information-hiding
  - immutability
related:
  - अपरिवर्तनीय-ऑब्जेक्ट
  - वैल्यू-ऑब्जेक्ट
  - सूचना-छिपाना
  - रिकॉर्ड-एनकैप्सुलेट-करें
  - सेटिंग-मेथड-हटाएँ
  - मेमेंटो
  - परिवर्तनशील-डेटा
---
# प्राइवेट क्लास डेटा

## सारांश

प्राइवेट क्लास डेटा एक क्लास को दो हिस्सों में बाँटता है: एक छोटा डेटा ऑब्जेक्ट जो उन एट्रिब्यूट को रखता है जिन्हें ऑब्जेक्ट बनने के बाद तय रहना चाहिए, और स्वयं क्लास, जो व्यवहार और वह स्टेट रखती है जो वैध रूप से बदलती है। डेटा ऑब्जेक्ट केवल पढ़ने की पहुँच उजागर करता है, इसलिए निर्माण के बाद कोई भी उन एट्रिब्यूट को ओवरराइट नहीं कर सकता, उनकी मालिक क्लास के मेथड सहित। यह [एनकैप्सुलेशन](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) का एक संकीर्ण, रक्षात्मक रूप है जिसका लक्ष्य भीतर से राइट पहुँच है।

## उद्देश्य

किसी क्लास के एट्रिब्यूट तक राइट पहुँच को नियंत्रित करना, डेटा को उसका उपयोग करने वाले मेथड से अलग करना, उस डेटा के इनिशियलाइज़ होने के तरीके को एनकैप्सुलेट करना, और उन भाषाओं या कोडबेस में “निर्माण के बाद final” की गारंटी देना जहाँ साधारण एक्सेस मॉडिफ़ायर यह नहीं देते।

## समस्या

एक ऑर्डर सर्विस में एक पेमेंट गेटवे क्लाइंट लें। यह स्टार्टअप पर एक बार एक मर्चेंट ID, एक API कुंजी, एक बेस URL, एक मुद्रा और एक प्रति-शुल्क सीमा के साथ बनाया जाता है। यह थोड़ी परिचालन स्टेट भी ट्रैक करता है, जैसे लगातार विफलताओं की संख्या, जिसका उपयोग यह स्वास्थ्य रिपोर्ट करने के लिए करता है।

शुरू में हर वैल्यू क्लास पर एक सादा फ़ील्ड है। फिर कोडबेस बढ़ता है:

- कोई एक इंटीग्रेशन टेस्ट के लिए एक `useSandbox()` मेथड जोड़ता है। यह `this.baseUrl` को फिर से असाइन करता है। टेस्ट पास होता है। एक महीने बाद एक सपोर्ट स्क्रिप्ट इसे प्रोडक्शन में साझा इंस्टेंस पर कॉल करती है, और उस प्रोसेस की हर रिक्वेस्ट सैंडबॉक्स पर जाने लगती है।
- एक लॉगिंग बदलाव क्लाइंट का वर्णन करने के लिए `logger.info(JSON.stringify(this))` करता है। API कुंजी एक फ़ील्ड है, इसलिए वह लॉग एग्रीगेटर तक पहुँच जाती है।
- एक रीफ़ैक्टरिंग दो मेथड को मिलाती है और `this.maxAmountCents` का एक असाइनमेंट वहाँ घुस जाता है जहाँ एक लोकल वेरिएबल का इरादा था। सीमा हर बाद वाले शुल्क के लिए चुपचाप बदल जाती है।

फ़ील्ड को `private` चिह्नित करने से इनमें से किसी में मदद नहीं मिली, क्योंकि तीनों राइट क्लास के भीतर होते हैं। private पहुँच एक क्लास को उसके क्लाइंट से बचाती है। यह एक क्लास को स्वयं से नहीं बचाती, और कई योगदानकर्ताओं वाली एक लंबे समय तक चलने वाली क्लास में, “स्वयं” बहुत सारा कोड है।

## संदर्भ और प्रभावी कारक

- **कुछ एट्रिब्यूट कॉन्फ़िगरेशन हैं, कुछ स्टेट।** पहचान, क्रेडेंशियल और सीमाएँ निर्माण के बाद कभी नहीं बदलनी चाहिए। काउंटर, कैश और कनेक्शन हैंडल हर समय बदलते हैं। दोनों को मिलाने वाली क्लास हर फ़ील्ड को समान रूप से लिखने योग्य दिखाती है।
- **भाषा में हर-फ़ील्ड “final” की कमी हो सकती है।** पुरानी JavaScript में private फ़ील्ड बिल्कुल नहीं थे, और TypeScript के `readonly` और `private` कीवर्ड केवल कंपाइल-समय के हैं। सादे JavaScript कॉलर और `as any` कास्ट सीधे उनके पार निकल जाते हैं।
- **इनिशियलाइज़ेशन नियम एक जगह होने चाहिए।** मर्चेंट ID फ़ॉर्मेट या सीमा की रेंज का सत्यापन एक बार चलना चाहिए, न कि वैल्यू को छू सकने वाले हर मेथड द्वारा फिर से लागू किया जाना।
- **रहस्यों को नियंत्रित उजागर करने की ज़रूरत है।** आप चाहते हैं कि API कुंजी का उपयोग हो, उसे कभी पढ़कर इधर-उधर न भेजा जाए, और निश्चित रूप से गलती से सीरियलाइज़ न किया जाए।
- **अतिरिक्त टाइप की कुछ लागत है।** हर अतिरिक्त क्लास पाठकों के लिए एक और अप्रत्यक्षता है। दो फ़ील्ड वाली दस-पंक्ति की क्लास को बाँटने से कुछ नहीं मिलता।

## समाधान

एक अलग डेटा क्लास बनाएँ जो उन एट्रिब्यूट को रखे जिन्हें निर्माण के बाद नहीं बदलना चाहिए। इसका कंस्ट्रक्टर हर वैल्यू लेता है, उसे सत्यापित करता है, और ऐसे फ़ील्ड में संग्रहीत करता है जिन्हें बाहर से लिखा नहीं जा सकता। उन वैल्यू के लिए गेटर उजागर करें जिन्हें कॉलर पढ़ सकते हैं, और उन वैल्यू के लिए इरादा प्रकट करने वाले मेथड (जैसे “ऑथराइज़ेशन हेडर बनाओ”) जिनका उन्हें केवल उपयोग करना चाहिए। सेटर न जोड़ें।

मुख्य क्लास डेटा क्लास का एक इंस्टेंस बनाती या प्राप्त करती है और उसे एक अकेले रीड-ओनली फ़ील्ड में रखती है। इसके मेथड उस इंस्टेंस के ज़रिए पढ़ते हैं। परिवर्तनशील परिचालन स्टेट मुख्य क्लास पर साधारण फ़ील्ड के रूप में रहती है, जहाँ उसकी परिवर्तनशीलता अब स्पष्ट है क्योंकि वही एकमात्र चीज़ है जो बदल सकती है।

प्रतिभागी:

- **डेटा क्लास** (उदाहरण के लिए, `GatewayData`): सुरक्षित एट्रिब्यूट की मालिक, निर्माण पर उन्हें सत्यापित करती है, और रीड-ओनली पहुँच देती है।
- **मुख्य क्लास** (उदाहरण के लिए, `PaymentGateway`): व्यवहार की मालिक। यह डेटा ऑब्जेक्ट का एक रेफ़रेंस और कोई भी वास्तव में परिवर्तनशील स्टेट रखती है।
- **क्लाइंट**: शुरुआती वैल्यू के साथ मुख्य क्लास बनाता है और उसके व्यवहार का उपयोग करता है। यह कभी सीधे डेटा ऑब्जेक्ट नहीं देखता।

यह पैटर्न [सूचना छिपाना](../सूचना-छिपाना/) को एक स्तर और भीतर लागू करता है: मुख्य क्लास डेटा ऑब्जेक्ट के इंटरफ़ेस पर निर्भर है, उन कच्चे फ़ील्ड पर नहीं जिन्हें वह ओवरराइट कर सकती थी।

## संरचना

```mermaid
classDiagram
    class PaymentGateway {
        -data: GatewayData
        -consecutiveFailures: number
        +charge(request) Promise~ChargeResult~
        +healthy boolean
        +describe() object
    }
    class GatewayData {
        -merchantId: string
        -apiKey: string
        -baseUrl: URL
        -maxAmountCents: number
        +constructor(settings)
        +merchantId string
        +maxAmountCents number
        +endpoint(path) URL
        +authorizationHeader() string
        +toJSON() object
    }
    class Client
    Client --> PaymentGateway : uses
    PaymentGateway *-- GatewayData : owns, reads only
```

क्लाइंट सेटिंग से एक `PaymentGateway` बनाता है। गेटवे उन सेटिंग को `GatewayData` को पास करता है, जो उन्हें सत्यापित और संग्रहीत करता है। उसके बाद गेटवे गेटर और हेल्पर मेथड के ज़रिए पढ़ता है। कंपोज़िशन तीर एक-तरफ़ा और रीड-ओनली है: `GatewayData` पर कोई मेथड नहीं जो कुछ बदले, इसलिए `PaymentGateway` में कोई कोड रास्ता, चाहे वह कैसे भी विकसित हो, मर्चेंट ID या कुंजी को नहीं बदल सकता।

## उदाहरण

TypeScript में अब रन-टाइम private `#fields` हैं, जो उस अंतर को बंद करते हैं जिसे `private` खुला छोड़ता है। डेटा क्लास उन्हें `readonly` और `Object.freeze` के साथ उपयोग करती है, ताकि गारंटी कंपाइल समय और रन टाइम दोनों पर बनी रहे।

```typescript
type Currency = "USD" | "EUR" | "GBP";

interface GatewaySettings {
  merchantId: string;
  apiKey: string;
  baseUrl: string;
  currency: Currency;
  maxAmountCents: number;
}

class GatewayData {
  readonly #merchantId: string;
  readonly #apiKey: string;
  readonly #baseUrl: URL;
  readonly #currency: Currency;
  readonly #maxAmountCents: number;

  constructor(settings: GatewaySettings) {
    if (!/^m_[a-z0-9]{8,}$/.test(settings.merchantId)) {
      throw new Error("merchantId must look like m_xxxxxxxx");
    }
    if (!Number.isInteger(settings.maxAmountCents) || settings.maxAmountCents <= 0) {
      throw new RangeError("maxAmountCents must be a positive integer");
    }
    this.#merchantId = settings.merchantId;
    this.#apiKey = settings.apiKey;
    this.#baseUrl = new URL(settings.baseUrl);
    this.#currency = settings.currency;
    this.#maxAmountCents = settings.maxAmountCents;
    Object.freeze(this);
  }

  get merchantId(): string { return this.#merchantId; }
  get currency(): Currency { return this.#currency; }
  get maxAmountCents(): number { return this.#maxAmountCents; }

  // Return a fresh URL so callers cannot mutate the stored one.
  endpoint(path: string): URL { return new URL(path, this.#baseUrl); }

  // The key is used, never handed out.
  authorizationHeader(): string { return `Bearer ${this.#apiKey}`; }

  toJSON() {
    return { merchantId: this.#merchantId, baseUrl: this.#baseUrl.href, currency: this.#currency };
  }
}
```

मुख्य क्लास डेटा ऑब्जेक्ट को एक रीड-ओनली फ़ील्ड में रखती है और अपनी परिवर्तनशील स्टेट को दृश्य रूप से अलग रखती है:

```typescript
interface ChargeRequest { orderId: string; amountCents: number; cardToken: string }
interface ChargeResult { chargeId: string; status: "succeeded" | "declined" }

class PaymentGateway {
  readonly #data: GatewayData;
  readonly #http: typeof fetch;
  #consecutiveFailures = 0; // operational state: allowed to change

  constructor(settings: GatewaySettings, http: typeof fetch = fetch) {
    this.#data = new GatewayData(settings);
    this.#http = http;
  }

  async charge(request: ChargeRequest): Promise<ChargeResult> {
    const limit = this.#data.maxAmountCents;
    if (request.amountCents > limit) {
      throw new RangeError(`amount ${request.amountCents} exceeds limit ${limit}`);
    }
    const response = await this.#http(this.#data.endpoint("/v1/charges"), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: this.#data.authorizationHeader(),
        "idempotency-key": request.orderId,
      },
      body: JSON.stringify({
        merchant: this.#data.merchantId,
        currency: this.#data.currency,
        amount: request.amountCents,
        source: request.cardToken,
      }),
    });
    if (!response.ok) {
      this.#consecutiveFailures += 1;
      throw new Error(`charge failed with HTTP ${response.status}`);
    }
    this.#consecutiveFailures = 0;
    const body = (await response.json()) as { id: string; outcome: "succeeded" | "declined" };
    return { chargeId: body.id, status: body.outcome };
  }

  get healthy(): boolean { return this.#consecutiveFailures < 3; }

  describe() { return { ...this.#data.toJSON(), healthy: this.healthy }; }
}
```

इसका उपयोग किसी भी दूसरे क्लाइंट जैसा दिखता है। अंतर तब दिखता है जब कोई गलत काम करने की कोशिश करता है:

```typescript
const gateway = new PaymentGateway({
  merchantId: "m_7f3a9c21",
  apiKey: "sk_live_loaded_from_secret_store",
  baseUrl: "https://api.payments.example",
  currency: "USD",
  maxAmountCents: 500_000,
});

const result = await gateway.charge({ orderId: "ord_1042", amountCents: 12_999, cardToken: "tok_visa_4242" });
console.log(result.status);

console.log(JSON.stringify(gateway.describe()));
// {"merchantId":"m_7f3a9c21","baseUrl":"https://api.payments.example/","currency":"USD","healthy":true}

// A later "useSandbox" method has nothing to assign to:
// this.#data.baseUrl = ...  -> compile error: no setter, and #baseUrl is private to GatewayData
// this.#data = new GatewayData(...) -> compile error: #data is readonly
```

API कुंजी कभी सीरियलाइज़ किए गए आउटपुट में नहीं दिखती, सीमा भटक नहीं सकती, और निर्माण के बाद बदलने वाला एकमात्र फ़ील्ड विफलता काउंटर है, जो ठीक वही है जिसके बदलने की एक पाठक अपेक्षा करता है।

## कब उपयोग करें

- एक लंबे समय तक चलने वाले ऑब्जेक्ट (एक क्लाइंट, एक सत्र, एक कॉन्फ़िगर की गई सर्विस) में ऐसे एट्रिब्यूट हैं जिन्हें उसके जीवनकाल तक तय रहना चाहिए, और कई लोग क्लास संपादित करते हैं।
- रहस्य या पहचानकर्ता क्लास द्वारा उपयोग योग्य होने चाहिए लेकिन कभी उजागर, फिर से असाइन या सीरियलाइज़ नहीं होने चाहिए।
- आप विश्वसनीय हर-फ़ील्ड अपरिवर्तनीयता के बिना किसी भाषा या कोडबेस में काम करते हैं (पुरानी JavaScript, स्क्रिप्टिंग भाषाएँ, बिना टाइप के कॉलर द्वारा उपयोग किया जाने वाला कोड) और आपको एक रन-टाइम गारंटी चाहिए।
- क्लास एक-बार-सेट कॉन्फ़िगरेशन को बार-बार बदलती स्टेट के साथ मिलाती है, और आप चाहते हैं कि अंतर कोड संरचना में दिखे।
- शुरुआती वैल्यू का सत्यापन मेथड में बिखरा है और आप चाहते हैं कि यह निर्माण पर एक बार चले।

## कब उपयोग न करें

- पूरा ऑब्जेक्ट अपरिवर्तनीय हो सकता है। इसे बाँटने के बजाय एक [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/) या एक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) बनाएँ।
- क्लास छोटी है और एक व्यक्ति की है। क्लास पर ही `readonly #field` दूसरे टाइप के बिना वही कंपाइल-समय और रन-टाइम सुरक्षा देता है।
- वैल्यू को बदलने के लिए बनाया गया है। उन्हें केवल बाद में सेटर जोड़ने के लिए गेटर के पीछे छिपाना बिना लाभ की औपचारिकता है।
- आपको केवल बाहरी कॉलर को एक रिकॉर्ड बदलने से रोकना है। [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/) और [सेटिंग मेथड हटाएँ](../सेटिंग-मेथड-हटाएँ/) इसे अधिक सीधे संबोधित करते हैं।
- प्रदर्शन-महत्वपूर्ण आंतरिक लूप जहाँ अतिरिक्त अप्रत्यक्षता और फ़्रीज़ किए गए ऑब्जेक्ट मापने योग्य रूप से मायने रखते हैं (दुर्लभ, लेकिन किसी भी तरफ़ मानने से पहले प्रोफ़ाइल करें)।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक-बार-सेट एट्रिब्यूट ओवरराइट नहीं किए जा सकते, क्लास के अपने मेथड द्वारा भी नहीं | नाम देने, पढ़ने और मुख्य क्लास के साथ तालमेल में रखने के लिए एक और क्लास |
| परिवर्तनशील स्टेट कॉन्फ़िगरेशन से दृश्य रूप से अलग है | गेटर बॉयलरप्लेट जोड़ते हैं, ख़ासकर कई फ़ील्ड के लिए |
| सत्यापन एक बार, एक कंस्ट्रक्टर में चलता है | मुख्य क्लास एक अतिरिक्त क़दम से पढ़ती है, जिसे कुछ लोग शोरगुल भरा पाते हैं |
| रहस्यों का उपयोग उजागर या सीरियलाइज़ किए बिना किया जा सकता है | सुरक्षा उथली है: एक संग्रहीत परिवर्तनशील ऑब्जेक्ट (array, Date, URL) कॉपी न किया जाए तो अब भी बदला जा सकता है |
| केवल एक टाइप-चेकर संकेत नहीं, एक रन-टाइम गारंटी के रूप में काम करता है | मज़बूत हर-फ़ील्ड final या readonly मॉडिफ़ायर वाली भाषाओं में काफ़ी हद तक अनावश्यक |

केंद्रीय तनाव एक संरचनात्मक गारंटी और सरलता के बीच है। आधुनिक TypeScript का `readonly #field` पहले से वह अधिकांश देता है जिसके लिए यह पैटर्न आविष्कृत हुआ था, इसलिए एक छोटी क्लास में यह पैटर्न अति है। यह तब अपना मूल्य कमाता है जब कोई क्लास बड़ी और साझा हो, जब एक-बार-सेट डेटा नाम देने योग्य एक सुसंगत समूह हो, या जब आप उस समूह के लिए सीरियलाइज़ेशन, सत्यापन और रहस्य संचालन एक जगह चाहते हों। इसका उपयोग एक सोची-समझी सीमा के रूप में करें, हर फ़ील्ड के चारों ओर एक डिफ़ॉल्ट रैपर के रूप में नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **परिवर्तनशील इनपुट और आउटपुट कॉपी करें।** किसी कॉलर का array या `Date` संग्रहीत करने का मतलब है कि कॉलर अब भी उसे बदल सकता है। आते समय कॉपी करें और जाते समय कॉपी (या रीड-ओनली दृश्य) लौटाएँ। Bloch इन्हें रक्षात्मक कॉपी कहते हैं।
- **डेटा ऑब्जेक्ट को फ़्रीज़ करें।** कंस्ट्रक्टर के अंत में `Object.freeze(this)` रन टाइम पर प्रॉपर्टी जोड़ना और फिर से असाइन करना रोकता है। यह उथला है, इसलिए नेस्टेड ऑब्जेक्ट को अपनी फ़्रीज़िंग या कॉपी चाहिए।
- **संवेदनशील वैल्यू के लिए गेटर के बजाय इरादा प्रकट करने वाले मेथड को प्राथमिकता दें।** `authorizationHeader()` `get apiKey()` से सुरक्षित है, क्योंकि यह सीमित करता है कि कॉलर रहस्य के साथ क्या कर सकते हैं।
- **सीरियलाइज़ेशन नियंत्रित करें।** डेटा ऑब्जेक्ट पर `toJSON` लागू करें, और केवल `JSON.stringify` द्वारा private फ़ील्ड छोड़ने पर निर्भर न रहें, क्योंकि बाद की कोई रीफ़ैक्टरिंग उन्हें public में बदल सकती है।
- **अपनी भाषा के उपकरण जानें।** TypeScript में, `private` और `readonly` रन टाइम पर ग़ायब हो जाते हैं; `#fields` नहीं। Java में, `final` फ़ील्ड एक अलग क्लास के बिना गारंटी का अधिकांश देते हैं। C# में, `readonly` फ़ील्ड और `init`-only प्रॉपर्टी यही करती हैं।
- **टेस्टिंग।** डेटा क्लास के सत्यापन को सीधे टेस्ट करें। मुख्य क्लास को एक नकली `fetch` के साथ टेस्ट करें और व्यवहार दोनों को असर्ट करें और यह भी कि `describe()` और लॉग में कभी रहस्य न हो।
- **इसे एक पैरामीटर ऑब्जेक्ट से भ्रमित न करें।** कंस्ट्रक्टर आर्गुमेंट को बंडल करने वाला एक सेटिंग इंटरफ़ेस सुविधा के बारे में है; प्राइवेट क्लास डेटा इस बारे में है कि बाद में कौन लिख सकता है।

## ज्ञात उपयोग

- यह पैटर्न SourceMaking कैटलॉग में इसी नाम से दस्तावेज़ित है, जो इसे “control write access to class attributes” इरादे के साथ संरचनात्मक पैटर्न में सूचीबद्ध करता है।
- private क्लास फ़ील्ड से पहले लिखा गया JavaScript कोड आमतौर पर एक-बार-सेट डेटा रखने के लिए क्लोज़र का उपयोग करता था, एक ऐसा ऑब्जेक्ट लौटाते हुए जिसके मेथड पकड़ी गई वैल्यू पढ़ सकते थे लेकिन फिर से असाइन नहीं कर सकते थे; [मॉड्यूल पैटर्न](https://en.wikipedia.org/wiki/Module_pattern) सबसे प्रसिद्ध रूप है।
- कई SDK क्लाइंट एक अपरिवर्तनीय कॉन्फ़िगरेशन ऑब्जेक्ट को उसका उपयोग करने वाले क्लाइंट से अलग करते हैं। उदाहरण के लिए, AWS SDK for Java 2.x बिल्डर के ज़रिए अपरिवर्तनीय सर्विस क्लाइंट बनाता है, इसलिए निर्माण के बाद किसी क्लाइंट का क्षेत्र और क्रेडेंशियल प्रोवाइडर फिर से असाइन नहीं किया जा सकता।

## संबंधित पैटर्न

- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): पूरे ऑब्जेक्ट को अपरिवर्तनीय बनाता है; प्राइवेट क्लास डेटा केवल उस उपसमूह को फ़्रीज़ करता है जिसे नहीं बदलना चाहिए और परिचालन स्टेट को परिवर्तनशील छोड़ता है।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): डेटा क्लास अक्सर नाम छोड़कर हर तरह से एक वैल्यू ऑब्जेक्ट होती है, सामग्री से तुलना की जाती है और पहचान से मुक्त होती है।
- [सूचना छिपाना](../सूचना-छिपाना/): वह सिद्धांत जिसे यह पैटर्न एक अकेली क्लास के भीतर लागू करता है।
- [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/): वह रीफ़ैक्टरिंग जो कच्चे डेटा को नियंत्रित पहुँच वाले एक ऑब्जेक्ट में लपेटती है, इस पैटर्न की ओर एक आम पहला क़दम।
- [सेटिंग मेथड हटाएँ](../सेटिंग-मेथड-हटाएँ/): वह रीफ़ैक्टरिंग जो उन फ़ील्ड के सेटर हटाती है जिन्हें निर्माण के बाद तय रहना चाहिए।
- [मेमेंटो](../मेमेंटो/): यह भी किसी ऑब्जेक्ट की स्टेट को एक अलग ऑब्जेक्ट में पैकेज करता है, लेकिन उसे पकड़ने और बहाल करने के लिए, राइट रोकने के लिए नहीं।
- [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/): वह कोड गंध जिससे यह पैटर्न फ़ील्ड के एक विशिष्ट समूह के लिए बचाता है।

## संदर्भ और आगे पढ़ने के लिए

- SourceMaking, “Private Class Data”। <https://sourcemaking.com/design_patterns/private_class_data>
- David L. Parnas, “On the Criteria To Be Used in Decomposing Systems into Modules”, *Communications of the ACM*, 15(12), 1972। सूचना छिपाने पर संस्थापक पेपर। <https://doi.org/10.1145/361598.361623>
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। “Minimize the accessibility of classes and members”, “Minimize mutability” और “Make defensive copies when needed” देखें।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। “Encapsulate Record”, “Encapsulate Variable” और “Remove Setting Method” देखें। <https://martinfowler.com/books/refactoring.html>
- MDN Web Docs, “Private elements”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_elements>
- TypeScript हैंडबुक, “Classes”, जो `readonly`, `private` और ECMAScript private फ़ील्ड को कवर करती है। <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, “Encapsulation (computer programming)”। <https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)>
