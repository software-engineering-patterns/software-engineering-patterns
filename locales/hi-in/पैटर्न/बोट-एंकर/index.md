---
title: बोट एंकर
slug: बोट-एंकर
category: anti-patterns
kind: anti-pattern
summary: एक घटक, library, या hardware का टुकड़ा जो कोई उपयोगी उद्देश्य पूरा नहीं करता सिस्टम में रखा जाता है, आमतौर पर इसे प्राप्त करने या बनाने की लागत के कारण।
aliases:
  - नाव का लंगर
  - बोट एंकर
  - Boat Anchor
  - Boatanchor
tags:
  - dependencies
  - technical-debt
  - sunk-cost
  - maintainability
related:
  - लावा-फ़्लो
  - गोल्डन-हैमर
  - अनुमानित-सामान्यता
  - डेड-कोड
  - आपको-इसकी-ज़रूरत-नहीं-पड़ेगी
  - गोल्ड-प्लेटिंग
  - डिपेंडेंसी-हेल
  - डेड-कोड-हटाएँ
---
# बोट एंकर

## सारांश

नाव का लंगर आपके सिस्टम में कुछ ऐसा है जो कुछ भी उपयोगी नहीं करता और जिसे रखने में आपकी लागत लगती है: एक व्यावसायिक library जिसे कोई गंभीरता से call नहीं करता, एक framework जिसे अपनाया गया और फिर छोड़ दिया गया, उन आवश्यकताओं के लिए बना एक आंतरिक engine जो कभी नहीं आईं। यह इसलिए रहता है क्योंकि किसी ने इसके लिए भुगतान किया, पैसे में या महीनों में, और इसे हटाना एक ग़लती स्वीकार करने जैसा लगता है। इस बीच यह builds धीमा करता है, अपग्रेड जटिल करता है, और हर नए developer को भ्रमित करता है जो मानता है कि यह मायने रखता होगा।

## अन्य नाम

“Boatanchor”, एक शब्द। यह शब्द शौकिया radio और पुराने computing hardware से आता है: उपकरण इतना अप्रचलित और भारी कि इसका सबसे अच्छा शेष उपयोग एक रस्सी से बाँधकर एक लंगर के रूप में जहाज़ से बाहर फेंकना है। Wikipedia का [boat anchor](https://en.wikipedia.org/wiki/Boat_anchor_(metaphor)) लेख इस रूपक को 1950 के दशक तक खोजता है। Brown और अन्य ने *AntiPatterns* (1998) में Boat Anchor को software विकास anti-patterns में सूचीबद्ध किया, जहाँ ध्यान एक project के लिए ख़रीदे software या hardware पर है जो इसके लिए कोई उपयोग का नहीं निकलता।

## लक्षण

- **एक तुच्छ उपयोग वाली निर्भरता।** एक बड़ी library startup पर import और आरंभ की जाती है, और इसके API की खोज एक अकेली call पाती है जिसे कोड की कुछ पंक्तियाँ बदल सकती हैं।
- **एकीकरण कोड जो उपयोग से अधिक भारी है।** adapters, mappers, configuration files, health checks, और test fixtures एक ऐसे घटक के लिए मौजूद हैं जिसका वास्तविक काम छोटा है।
- **license नवीनीकरण जिन्हें कोई उचित नहीं ठहरा सकता।** finance पूछता है कि वार्षिक शुल्क क्या ख़रीदता है, और उत्तर जुटाने में एक बैठक लगती है।
- **मुख्य तर्क के रूप में “हमें इसकी ज़रूरत हो सकती है”।** इसे रखने का बचाव एक भविष्य परिदृश्य है, कभी वर्तमान नहीं।
- **अपग्रेड बाधक।** घटक एक पुराने runtime, framework, या सकर्मक निर्भरता को pin करता है, और हर प्रमुख अपग्रेड “पहले हमें engine से निपटना है” से शुरू होता है।
- **onboarding भ्रम।** नए developers एक उपप्रणाली सीखने में समय बिताते हैं, फिर पाते हैं कि कुछ भी महत्वपूर्ण इसका उपयोग नहीं करता।
- **इतिहास में एक नामित project।** इसके लिए एक तिमाही, एक टीम, या एक budget पंक्ति थी, जो ठीक यही कारण है कि कोई इसे विफलता नहीं कहना चाहता।

## कारण

- **ज़रूरत समझने से पहले ख़रीदना।** एक उपकरण एक demo, एक vendor pitch, या एक कार्यकारी निर्णय के आधार पर ख़रीदा या अपनाया जाता है, टीम द्वारा सत्यापित करने से पहले कि यह फ़िट होता है। Brown और अन्य इस पथ पर ज़ोर देते हैं: पर्याप्त मूल्यांकन के बिना प्राप्त तकनीक।
- **सट्टा इंजीनियरिंग।** कोई अपेक्षित लेकिन कभी न आने वाली आवश्यकताओं के लिए एक सामान्य plugin सिस्टम, कार्यप्रवाह engine, या नियम engine बनाता है। यह घटक पैमाने पर [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) है, और [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/) का विपरीत।
- **बदली आवश्यकताएँ।** घटक वास्तव में एक योजना के लिए आवश्यक था जो बाद में रद्द या सरल हो गई।
- **डूबी लागत तर्क।** जितना अधिक खर्च हुआ, इसे हटाना उतना कठिन है। [sunk cost](https://en.wikipedia.org/wiki/Sunk_cost) भ्रांति कहती है कि पिछला खर्च एक आगे-देखने वाले निर्णय को प्रभावित नहीं करना चाहिए, लेकिन करता है।
- **राजनीतिक स्वामित्व।** जिस व्यक्ति ने घटक का समर्थन किया वह अभी भी आसपास है, या पदोन्नत हुआ है, और इसे हटाना आलोचना के रूप में पढ़ा जाता है।
- **निर्भरताओं की कोई सूची नहीं।** नियमित समीक्षा के बिना, अप्रयुक्त घटक कभी चर्चा के लिए नहीं आते।

## परिणाम

- **प्रत्यक्ष लागत।** license शुल्क, hosting, support अनुबंध, और infrastructure जिसकी घटक को चलने के लिए ज़रूरत है।
- **रखरखाव खिंचाव।** सुरक्षा पैच, version बढ़ोतरी, और संगतता सुधार अभी भी उस चीज़ पर लागू करने होंगे जो कुछ नहीं देती। इसके द्वारा लाई हर सकर्मक निर्भरता आपकी हमले की सतह बढ़ाती है और [डिपेंडेंसी हेल](../डिपेंडेंसी-हेल/) में योगदान देती है।
- **धीमे builds और startup।** बड़े घटक load, आरंभ, और warm up होते हैं चाहे आपको उनकी ज़रूरत हो या नहीं।
- **भ्रामक architecture।** diagrams घटक को केंद्रीय दिखाते हैं; नए developers मानते हैं कि सिस्टम उससे अधिक जटिल है जितना यह है।
- **अवरुद्ध विकास।** platform अपग्रेड एक ऐसे घटक की प्रतीक्षा करते हैं जिसे कोई उपयोग नहीं करता।
- **अवसर लागत।** लंगर की देखभाल में बिताया समय उपयोगी काम पर नहीं बिताया समय है।

नाव का लंगर दो अन्य प्रविष्टियों के निकट बैठता है। [लावा फ़्लो](../लावा-फ़्लो/) के साथ, समस्या अनिश्चितता है: टीम नहीं जानती कि कोड उपयोग होता है या नहीं, इसलिए वे इसे डर से रखते हैं। नाव के लंगर के साथ, टीम आमतौर पर जानती है कि चीज़ अपना भार नहीं खींच रही और फिर भी इसे रखती है, इसकी लागत से लगाव के कारण। और जहाँ एक [गोल्डन हैमर](../गोल्डन-हैमर/) हर चीज़ के लिए उपयोग किया उपकरण है, नाव का लंगर किसी चीज़ के लिए उपयोग न किया उपकरण है। एक ही घटक एक से दूसरे में जा सकता है: कल का हथौड़ा, एक बार टीम इसमें विश्वास करना बंद कर दे, आज का लंगर बन जाता है।

## उदाहरण

एक e-commerce टीम ने तीन वर्ष पहले “गतिशील, marketing-स्वामित्व वाले promotions” का समर्थन करने के लिए एक व्यावसायिक business rules engine का license लिया। marketing ने कभी authoring उपकरण नहीं अपनाया। आज engine ठीक एक नियम का मूल्यांकन करता है: एक threshold से ऊपर मुफ़्त shipping। यहाँ वह है जो उस नियम को चलाए रखने में लगता है। vendor SDK केवल type घोषणाओं के रूप में दिखाया गया है।

```typescript
// Vendor SDK surface (abbreviated)
declare class RuleEngineClient {
  constructor(options: { licenseKey: string; endpoint: string; warmUp: boolean });
  connect(): Promise<void>;
  evaluate(ruleSet: string, facts: Record<string, unknown>): Promise<{ fired: string[]; outputs: Record<string, unknown> }>;
  ping(): Promise<boolean>;
}

declare const config: { rules: { licenseKey: string; endpoint: string } };

interface Cart { customerId: string; subtotalCents: number; destinationCountry: string }

// Maps carts into the engine's "fact" model and back.
class RuleFactMapper {
  toFacts(cart: Cart): Record<string, unknown> {
    return {
      "cart.subtotal": cart.subtotalCents / 100,
      "cart.country": cart.destinationCountry,
      "customer.id": cart.customerId,
    };
  }
  freeShipping(result: { fired: string[] }): boolean {
    return result.fired.includes("FREE_SHIPPING_OVER_THRESHOLD");
  }
}

export class PromotionGateway {
  private readonly client = new RuleEngineClient({ ...config.rules, warmUp: true });
  private readonly mapper = new RuleFactMapper();
  private connected = false;

  async qualifiesForFreeShipping(cart: Cart): Promise<boolean> {
    if (!this.connected) { await this.client.connect(); this.connected = true; }
    try {
      const result = await this.client.evaluate("promotions-v3", this.mapper.toFacts(cart));
      return this.mapper.freeShipping(result);
    } catch {
      return false; // engine down: customers silently lose free shipping
    }
  }

  async healthy(): Promise<boolean> {
    return this.client.ping(); // wired into the readiness probe, so an engine outage takes checkout down
  }
}

// The rule itself lives in the vendor's repository as XML:
//   IF cart.subtotal >= 50 AND cart.country IN ("US") THEN fire FREE_SHIPPING_OVER_THRESHOLD
```

लागतें गिनें। एक वार्षिक license। host और पैच करने के लिए एक अलग सर्विस। एक readiness probe जो checkout को engine की उपलब्धता पर निर्भर बनाता है। एक मौन विफलता मोड जो वास्तविक outages को ग्राहकों और निगरानी से छिपाता है। integration परीक्षण जिन्हें एक engine container चाहिए। और व्यावसायिक तर्क, एकमात्र चीज़ जो मायने रखती है, repository के बाहर एक vendor format में रहता है, इसलिए threshold को 50 से 60 dollars में बदलना उस एक व्यक्ति के लिए एक ticket है जिसे याद है कि rule sets कैसे deploy करें। सब कुछ एक तुलना गणना करने के लिए।

## रीफ़ैक्टर किया गया समाधान

नाव का लंगर हटाना अधिकतर एक निर्णय है, और केवल तब एक refactoring। निर्णय को संख्याओं के साथ स्पष्ट बनाएँ: घटक की प्रति वर्ष पैसे और engineering समय में लागत क्या है, यह वर्तमान में क्या करता है, और इसके बिना वह काम करने में क्या लगेगा। अगर उत्तर “कोड की कुछ पंक्तियाँ” है, तो मामला ख़ुद लिखता है।

```typescript
export interface FreeShippingPolicy {
  thresholdCents: number;
  countries: ReadonlySet<string>;
}

export const freeShipping: FreeShippingPolicy = {
  thresholdCents: 5_000,
  countries: new Set(["US"]),
};

export function qualifiesForFreeShipping(cart: Cart, policy: FreeShippingPolicy = freeShipping): boolean {
  return policy.countries.has(cart.destinationCountry) && cart.subtotalCents >= policy.thresholdCents;
}

// Usage
const cart: Cart = { customerId: "c-42", subtotalCents: 5_200, destinationCountry: "US" };
console.assert(qualifiesForFreeShipping(cart));
console.assert(!qualifiesForFreeShipping({ ...cart, destinationCountry: "CA" }));
console.assert(!qualifiesForFreeShipping({ ...cart, subtotalCents: 4_999 }));
```

नियम अब repository में है, किसी भी अन्य कोड की तरह समीक्षित, microseconds में परीक्षण योग्य, और चुपचाप विफल होना असंभव। checkout अब एक दूसरी सर्विस के चालू होने पर निर्भर नहीं। अगर marketing को वास्तव में बाद में self-service promotions की ज़रूरत है, तो आपके पास उपकरणों का मूल्यांकन करने के लिए ठोस आवश्यकताएँ होंगी, जो उस स्थिति से कहीं बेहतर है जिसने लंगर उत्पन्न किया।

एक सुरक्षित हटाने का क्रम:

1. **वास्तविक उपयोग की सूची बनाएँ।** हर call site, configuration संदर्भ, और infrastructure संसाधन खोजें। reflection या string lookups के ज़रिए अप्रत्यक्ष उपयोग जाँचें, और अगर कुछ अस्पष्ट है तो production में उपयोग गणक जोड़ें।
2. **वर्तमान व्यवहार के विरुद्ध परीक्षण लिखें** उन पथों के लिए जो इसका उपयोग करते हैं, ताकि प्रतिस्थापन सत्यापित हो सके।
3. **शेष उपयोगों को बदलें** सबसे सरल चीज़ से जो काम करे: सादा कोड, एक मानक library function, या एक छोटी निर्भरता।
4. **सब कुछ एक बार में हटाएँ।** निर्भरता, इसकी configuration, adapters, health checks, test fixtures, infrastructure, और दस्तावेज़ीकरण हटाएँ। एक आधा-हटाया लंगर अभी भी एक लंगर है।
5. **license रद्द करें और hosting बंद करें।** इस पर एक तारीख़ रखें; अन्यथा बिल चुपचाप जारी रहता है।
6. **निर्णय दर्ज करें** एक [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/) में, जिसमें यह शामिल हो कि घटक मूल रूप से किसके लिए था। यह एक कथित विफलता को प्रलेखित सीख में बदलता है।

अगले को रोकने के लिए, ठोस, वर्तमान आवश्यकताओं के विरुद्ध उपकरणों का मूल्यांकन करें, प्रतिबद्ध होने से पहले एक छोटे समय-सीमित परीक्षण को प्राथमिकता दें, और एक समय-सारणी पर अपनी निर्भरता सूची की समीक्षा करें। “हमें इसकी ज़रूरत हो सकती है” को परिदृश्य लिखने के कारण के रूप में मानें, भुगतान जारी रखने के कारण के रूप में नहीं।

## कब उपयोग करें

एक घटक जिसे आप वर्तमान में उपयोग नहीं करते रखना कुछ संकीर्ण मामलों में सही निर्णय हो सकता है:

- **हटाना रखने से अधिक महँगा है।** अगर लंगर अलग, मुफ़्त, सुरक्षित है, और कुछ भी नहीं रोकता, तो इस तिमाही इसे हटाना जोखिम के लायक नहीं हो सकता। उस निर्णय को लिखें और इस पर फिर से विचार करें।
- **एक प्रतिबद्ध, निर्धारित ज़रूरत।** अगर एक वित्त-पोषित परियोजना अगले महीने शुरू होती है और घटक का उपयोग करेगी, तो इसे रखना योजना है, जमाख़ोरी नहीं। “किसी दिन” नहीं गिना जाता।
- **अनुबंधात्मक या नियामक दायित्व।** कुछ सिस्टमों को एक क्षमता बनाए रखनी चाहिए, या ऐतिहासिक व्यवहार को पुनरुत्पादित करने की क्षमता, भले ही यह शायद ही कभी उपयोग हो। इसे लेबल करें और परीक्षित रखें।
- **एक नियंत्रित माइग्रेशन में हार्डवेयर।** एक कटओवर के दौरान समानांतर में चालू रखे पुराने सर्वर एक अस्थायी सुरक्षा जाल हैं, एक अंतिम तिथि के साथ।

## कब उपयोग न करें

- **जब इसमें वास्तविक पैसा लगता है।** अप्रयुक्त घटकों के लिए licenses और hosting सबसे आसान बचत हैं जो एक engineering संगठन पा सकता है।
- **जब यह अपग्रेड रोकता है या कमज़ोरियाँ वहन करता है।** एक सुरक्षा advisory वाली एक अप्रयुक्त निर्भरता शुद्ध जोखिम है।
- **जब यह एक महत्वपूर्ण पथ पर बैठता है।** अगर एक निष्क्रिय घटक health checks, startup, या अनुरोध प्रबंधन में जुड़ा है, तो यह कुछ भी दिए बिना outages पैदा कर सकता है।
- **जब एकमात्र औचित्य पिछला प्रयास है।** डूबी लागत एक कारण नहीं; आगे-देखने वाला कारण लिखें या इसे हटाएँ।
- **जब नवागंतुक इसके बारे में पूछते रहते हैं।** भ्रम एक आवर्ती लागत है और एक स्पष्ट संकेत कि घटक सिस्टम को ग़लत प्रस्तुत करता है।

## संबंधित पैटर्न

- [लावा फ़्लो](../लावा-फ़्लो/): डर से रखा अज्ञात उद्देश्य का कोड, जबकि नाव का लंगर बेकार जाना जाता है और इसकी लागत के लिए रखा जाता है।
- [गोल्डन हैमर](../गोल्डन-हैमर/): हर जगह अत्यधिक उपयोग किया एक उपकरण; नाव का लंगर मुश्किल से उपयोग किया एक उपकरण है।
- [अनुमानित सामान्यता](../अनुमानित-सामान्यता/): कल्पित भविष्य ज़रूरतों के लिए बनाने की code smell, जो अक्सर आंतरिक लंगर बनाती है।
- [डेड कोड](../डेड-कोड/): कोड-स्तरीय संबंधी; नाव का लंगर आमतौर पर एक पूरा घटक या निर्भरता है।
- [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/): वह सिद्धांत जो, अनुसरण किया जाए, अधिकांश नाव के लंगरों को बनने से रोकता है।
- [गोल्ड प्लेटिंग](../गोल्ड-प्लेटिंग/): बिना माँगी क्षमता जोड़ना, उन घटकों का एक और स्रोत जिनकी किसी को ज़रूरत नहीं थी।
- [डिपेंडेंसी हेल](../डिपेंडेंसी-हेल/): version संघर्ष जिन्हें अप्रयुक्त निर्भरताएँ बदतर बनाती हैं।
- [डेड कोड हटाएँ](../डेड-कोड-हटाएँ/): वह refactoring जो निर्णय होने के बाद काम पूरा करता है।

## संदर्भ और आगे पढ़ने के लिए

- William J. Brown, Raphael C. Malveau, Hays W. McCormick III, और Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998। Boat Anchor को software विकास anti-patterns में सूचीबद्ध करता है। <https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler, “Yagni”, martinfowler.com, 2015। features की ज़रूरत से पहले बनाने की लागत पर। <https://martinfowler.com/bliki/Yagni.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Speculative Generality smell और Remove Dead Code refactoring। <https://refactoring.com/>
- Hal R. Arkes और Catherine Blumer, “The Psychology of Sunk Cost”, *Organizational Behavior and Human Decision Processes*, 35(1), 1985। डूबी लागत प्रभाव का क्लासिक प्रायोगिक अध्ययन।
- Michael T. Nygard, “Documenting Architecture Decisions”, Cognitect blog, 2011। यह दर्ज करने का एक हल्का तरीका कि एक घटक क्यों जोड़ा और क्यों हटाया गया।
- Wikipedia, “Boat anchor (metaphor)”। <https://en.wikipedia.org/wiki/Boat_anchor_(metaphor)>
- Wikipedia, “Sunk cost”। <https://en.wikipedia.org/wiki/Sunk_cost>
