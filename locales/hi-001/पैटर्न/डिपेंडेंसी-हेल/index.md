---
title: डिपेंडेंसी हेल
slug: डिपेंडेंसी-हेल
category: anti-patterns
kind: anti-pattern
summary: एक project की third-party निर्भरताएँ एक दूसरे के ऐसे versions माँगती हैं जो सभी एक साथ संतुष्ट नहीं हो सकते, इसलिए upgrades, installs, और builds धीमे, नाज़ुक, और डरावने हो जाते हैं।
aliases:
  - डिपेंडेंसी हेल
  - निर्भरता नरक
  - डीएलएल हेल
  - जार हेल
  - डायमंड निर्भरता समस्या
  - संस्करण टकराव
  - Dependency Hell
  - DLL Hell
  - JAR Hell
  - Diamond dependency problem
  - Version conflict
tags:
  - dependency-management
  - versioning
  - build
  - supply-chain
  - maintainability
related:
  - सिमेंटिक-वर्ज़निंग
  - सर्कुलर-डिपेंडेंसी
  - अचक्रीय-निर्भरता-सिद्धांत
  - स्थिर-निर्भरता-सिद्धांत
  - एंटी-करप्शन-लेयर
  - वेंडर-लॉक-इन
  - नॉट-इन्वेंटेड-हियर
  - लीकी-एब्स्ट्रैक्शन
---
# डिपेंडेंसी हेल

## सारांश

dependency hell वह स्थिति है जिस तक एक project तब पहुँचता है जब इसके third-party packages, और उन packages को जिन packages की ज़रूरत है, एक दूसरे पर ऐसी आवश्यकताएँ रखते हैं जो सभी पूरी नहीं हो सकतीं। library A को एक साझा घटक का version 1 चाहिए, library B को version 2 चाहिए, और केवल एक load हो सकता है; या दोनों load होते हैं और चुपचाप असहमत होते हैं। दृश्य परिणाम एक टीम है जो कुछ भी upgrade करने से डरती है, builds जो एक laptop पर काम करते हैं और CI (continuous integration) में विफल होते हैं, और सुरक्षा patches जो महीनों तक लागू नहीं होते क्योंकि उन्हें लागू करने से कुछ असंबंधित टूटता है।

## अन्य नाम

नाम व्यापक उद्योग से आता है और Wikipedia पर [dependency hell](https://en.wikipedia.org/wiki/Dependency_hell) के अंतर्गत प्रलेखित है। platform-विशिष्ट रूपों के अपने नाम हैं: Windows पर [DLL Hell](https://en.wikipedia.org/wiki/DLL_Hell), जहाँ applications ने system directory में साझा dynamic-link libraries को overwrite किया; Java Virtual Machine पर JAR Hell, जहाँ एक class के दो versions एक ही classpath पर पहुँच जाते हैं; और “diamond dependency” समस्या, जहाँ आपकी दो निर्भरताएँ असंगत versions पर एक तीसरी निर्भरता साझा करती हैं। JavaScript दुनिया में आप “npm hell” या “node_modules hell” भी सुनेंगे।

## लक्षण

- **upgrades घटनाएँ हैं।** एक library को bump करने के लिए एक ticket, हफ़्तों तक रहने वाली एक branch, और अन्य libraries की एक सूची चाहिए जिन्हें एक ही समय पर हिलना होगा।
- **resolver एक समाधान नहीं खोज पाता।** package manager परस्पर विरोधी peer आवश्यकताओं की रिपोर्ट करता है, या टीम त्रुटियों से आगे निकलने के लिए `--force` या `--legacy-peer-deps` जैसे flags पास करने की स्थायी आदत रखती है।
- **tree में डुप्लिकेट प्रतियाँ।** `npm ls` जैसे उपकरण एक ही date या decimal library के तीन versions दिखाते हैं। bundles बढ़ते हैं, और एक प्रति द्वारा बनाए objects दूसरी में `instanceof` जाँचों में विफल होते हैं।
- **“मेरी मशीन पर काम करता है।”** builds install समय पर जो भी versions resolve हुए उन पर निर्भर करते हैं, इसलिए एक ही commit वाले दो developers अलग trees पाते हैं।
- **“upgrade न करें” जैसी टिप्पणियों के साथ pinned versions।** किसी को याद नहीं क्यों, और कोई पता लगाने की हिम्मत नहीं करता।
- **ज्ञात कमज़ोरियाँ जो खुली रहती हैं।** सुधार upstream मौजूद है, लेकिन यह केवल एक major version में ship होता है जो एक अन्य निर्भरता से टकराता है।
- **छोटे features के लिए लंबे, गहरे trees।** एक अकेला सुविधा package दर्जनों transitive packages खींचता है जिन्हें आपने कभी नहीं चुना और कभी समीक्षा नहीं की।

## कारण

- **transitive निर्भरताएँ जिन्हें आप नियंत्रित नहीं करते।** आप अपनी सीधी निर्भरताएँ चुनते हैं; वे अपनी चुनती हैं। टकराव आमतौर पर दो या तीन स्तर नीचे उठते हैं, जहाँ आपकी टीम में कोई नहीं देख रहा।
- **ईमानदार versioning के बिना breaking बदलाव।** [सिमेंटिक वर्ज़निंग](../सिमेंटिक-वर्ज़निंग/) केवल तभी काम करता है जब maintainers इसका पालन करें। एक patch release जो व्यवहार बदलती है, या एक library जो कभी 0.x नहीं छोड़ती, version ranges को अर्थहीन बनाती है।
- **साझा वैश्विक installation।** DLL Hell कई applications के एक system directory साझा करने से आया। वैश्विक Python site-packages या एक अकेला साझा classpath वही समस्या फिर से बनाते हैं।
- **प्रति process एक version।** कई runtimes एक module या class नाम की केवल एक प्रति load कर सकते हैं। जब दो उपभोक्ताओं को अलग major versions चाहिए, कोई सही उत्तर नहीं।
- **अपने API के ज़रिए एक निर्भरता के types लीक करना।** जब library B अपने सार्वजनिक interface में library C से types उजागर करती है, B का हर उपभोक्ता अब C के version से coupled है, जो package स्तर पर एक [लीकी एब्स्ट्रैक्शन](../लीकी-एब्स्ट्रैक्शन/) है।
- **टाले upgrades।** एक साल के लिए upgrades छोड़ना कई छोटे, आसान चरणों को एक साथ कई major versions में एक बड़ी, जोखिम भरी छलांग में बदल देता है।
- **जोड़ने की कम लागत, हटाने की उच्च लागत।** एक package जोड़ना एक command है। इसे बाद में हटाने का मतलब हर call site खोजना है, इसलिए निर्भरताएँ जमा होती हैं।

## परिणाम

- **सुरक्षा जोखिम।** बिना patch के transitive packages कमज़ोरियों का एक सामान्य मार्ग हैं, और dependency hell मुख्य कारण है कि टीमें patches पर पीछे पड़ती हैं।
- **खोई उत्पादकता।** engineers features बनाने के बजाय changelogs और resolver आउटपुट पढ़ने में दिन बिताते हैं। Russ Cox का निबंध “Our Software Dependency Problem” तर्क देता है कि एक निर्भरता की लागत ज़्यादातर बाद में, ठीक इसी तरह चुकाई जाती है।
- **नाज़ुक builds।** एक lockfile के बिना, एक ऐसे package की नई release जिसके बारे में आपने कभी नहीं सुना रातोंरात production deploys तोड़ सकती है। npm registry से छोटे left-pad package के 2016 के हटाए जाने ने एक दोपहर में पूरे JavaScript पारिस्थितिकी तंत्र में builds तोड़ दिए।
- **सूक्ष्म runtime bugs।** एक library की दो प्रतियों का मतलब दो registries, दो singletons, class पहचानों के दो सेट है। कोड जो type जाँच पास करता है वह runtime पर फिर भी विफल हो सकता है।
- **ठहराव।** टीम language runtime और framework को upgrade करना बंद कर देती है क्योंकि निर्भरता tree पीछे नहीं चल सकता, और अंतराल तब तक बढ़ता है जब तक एक rewrite पकड़ने से सस्ता न दिखे।

## उदाहरण

एक checkout सर्विस एक payments SDK का उपयोग करती है। SDK एक decimal अंकगणित library के version 1 पर निर्भर है और जाँचता है कि इसे पास की गई राशियाँ उस library की `Decimal` class के instances हैं। इस बीच checkout टीम ने बेहतर rounding API के लिए अपने कोड को उसी decimal library के version 2 पर upgrade किया।

```json
{
  "name": "checkout-service",
  "dependencies": {
    "acme-payments-sdk": "^3.4.0",
    "precise-decimal": "^2.1.0"
  }
}
```

package manager top level पर `precise-decimal@2` install करता है और SDK के अंदर `precise-decimal@1` nest करता है। दोनों को `Decimal` कहा जाता है, और TypeScript में उनके आकार इतने क़रीब हैं कि call compile हो जाती है।

```typescript
import { Decimal } from "precise-decimal"; // resolves to version 2
import { PaymentsClient } from "acme-payments-sdk"; // internally uses version 1

interface CartLine { sku: string; quantity: number; unitPrice: string }

const payments = new PaymentsClient({ apiKey: process.env.PAYMENTS_API_KEY ?? "" });

export async function chargeCart(cartId: string, lines: CartLine[], cardToken: string) {
  const total = lines.reduce(
    (sum, line) => sum.plus(new Decimal(line.unitPrice).times(line.quantity)),
    new Decimal(0),
  );

  // Compiles, then fails at runtime inside the SDK:
  // "amount must be an instance of Decimal" because the SDK checks against its own copy.
  return payments.charge({ amount: total, currency: "USD", source: cardToken, reference: cartId });
}
```

टीम के पास अब तीन बुरे विकल्प हैं। अपने कोड को version 1 पर downgrade करें और rounding सुधार खो दें। एक override के साथ एक अकेला version लागू करें और उम्मीद करें कि SDK अभी भी version 2 के साथ काम करता है। या SDK vendor के upgrade करने की प्रतीक्षा करें। इस बीच decimal library के version 1 के लिए एक सुरक्षा advisory आती है, और SDK की अगली major release, जो इसे ठीक करती है, charge API भी बदलती है। हर पथ एक साथ सिस्टम के कई असंबंधित भागों को छूता है। यह लघु रूप में dependency hell है।

## रीफ़ैक्टर किया गया समाधान

कोई अकेला सुधार नहीं है, क्योंकि समस्या आंशिक रूप से तकनीकी और आंशिक रूप से आदत का मामला है। लक्ष्य एक निर्भरता graph है जो छोटा, स्पष्ट, पुनरुत्पादनीय, और आपके domain कोड से अलग हो।

**third-party types को अपनी सीमा के पीछे अलग करें।** runtime विफलता की जड़ यह है कि एक third-party type ने एक ऐसी सीमा पार की जिसका वह स्वामी नहीं था। अपने कोड और SDK के बीच एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) रखें, और इसके पार केवल अपने types या सादे मान (यहाँ, पूर्णांक minor units) पास करें। केवल adapter SDK import करता है, इसलिए एक SDK upgrade एक file को छूता है।

```typescript
// money.ts: your own type, no third-party dependency.
export type Currency = "USD" | "EUR" | "GBP";
export interface Money { readonly minorUnits: bigint; readonly currency: Currency }

export function sumLines(lines: readonly { quantity: number; unitPriceMinor: bigint }[], currency: Currency): Money {
  const minorUnits = lines.reduce((sum, l) => sum + l.unitPriceMinor * BigInt(l.quantity), 0n);
  return { minorUnits, currency };
}

// payment-gateway.ts: the port your domain depends on.
export interface PaymentGateway {
  charge(amount: Money, cardToken: string, reference: string): Promise<{ chargeId: string }>;
}

// acme-payment-gateway.ts: the only file that imports the SDK.
import { PaymentsClient, Decimal as SdkDecimal } from "acme-payments-sdk";

export class AcmePaymentGateway implements PaymentGateway {
  constructor(private readonly client: PaymentsClient) {}

  async charge(amount: Money, cardToken: string, reference: string) {
    // Build the SDK's own Decimal from a string, so its version never leaks out.
    const major = new SdkDecimal(amount.minorUnits.toString()).dividedBy(100);
    const result = await this.client.charge({ amount: major, currency: amount.currency, source: cardToken, reference });
    return { chargeId: result.id };
  }
}

// Usage in checkout: no decimal library and no SDK types in sight.
export async function chargeCart(gateway: PaymentGateway, cartId: string, lines: { quantity: number; unitPriceMinor: bigint }[], cardToken: string) {
  const total = sumLines(lines, "USD");
  return gateway.charge(total, cardToken, cartId);
}
```

यह मानता है कि SDK अपना `Decimal` re-export करता है; अगर नहीं, तो vendor से strings या numbers स्वीकार करने को कहें, जो वैसे भी बेहतर API है।

**graph को पुनरुत्पादनीय बनाएँ।** lockfile (`package-lock.json`, `pnpm-lock.yaml`, `poetry.lock`, `go.sum`) commit करें और उस command से install करें जो इसका ठीक सम्मान करती है (`npm ci`)। एक ही commit को हर मशीन पर एक ही tree उत्पन्न करना चाहिए।

**साझा types के लिए peer निर्भरताएँ पसंद करें।** अगर आप एक library प्रकाशित करते हैं जिसका API दूसरी library के types उजागर करता है, तो उस library को एक peer निर्भरता के रूप में घोषित करें ताकि application सबके लिए एक version चुने, हर library के अपनी nested प्रति ship करने के बजाय।

**tree को छोटा रखें।** एक package जोड़ने से पहले, पूछें कि इसका स्वामी होने की क्या लागत है: इसका आकार, इसकी transitive गिनती, इसकी रखरखाव गतिविधि, और क्या आपके अपने कोड की दस पंक्तियाँ काम करेंगी। यह एक निर्णय का मामला है, और यह दोनों तरफ़ काटता है ([नॉट इन्वेंटेड हियर](../नॉट-इन्वेंटेड-हियर/) देखें)।

**लगातार upgrade करें।** स्वचालित update bots जो साप्ताहिक छोटे pull requests खोलते हैं प्रति वर्ष एक भयानक upgrade को पचास उबाऊ वालों में बदलते हैं। उबाऊ लक्ष्य है।

**overrides का उपयोग एक नश्तर के रूप में करें, एक आदत के रूप में नहीं।** package managers आपको एक transitive version लागू करने देते हैं (npm में `overrides`, Yarn में `resolutions`, `pnpm.overrides`)। हर override एक वादा है कि आपने संयोजन का परीक्षण किया, इसलिए दर्ज करें कि यह क्यों मौजूद है और इसे कब हटाना है।

**CI में डुप्लिकेट पता लगाएँ।** build विफल करें जब tree में उन packages का एक से अधिक major version हो जिनके बारे में आप जानते हैं कि उन्हें singletons होना चाहिए (frameworks, decimal या date libraries, dependency injection containers)।

Go का module सिस्टम minimal version selection के साथ एक अलग कोण लेता है, जो हर आवश्यकता को संतुष्ट करने वाला सबसे पुराना version चुनता है और एक अलग solver के बिना builds को पुनरुत्पादनीय बनाता है। Google का monorepo third-party कोड के लिए एक “one version” नियम लागू करता है। दोनों दिखाते हैं कि dependency hell का बहुत कुछ एक नीति चुनाव है।

## कब उपयोग करें

कोई dependency hell नहीं चुनता, लेकिन इसके कुछ घटक जानबूझकर स्वीकार्य हैं:

- **फेंकने योग्य प्रोटोटाइप और स्पाइक।** एक विचार का जल्दी परीक्षण करने के लिए भारी, ओवरलैपिंग पैकेज खींचना ठीक है अगर कोड हटा दिया जाएगा।
- **एक माइग्रेशन के दौरान अस्थायी रूप से डुप्लिकेट वर्शन सहना।** एक लाइब्रेरी के दो मेजर वर्शन साथ-साथ चलाना जबकि आप कॉल साइट्स को एक-एक करके ले जाते हैं एक उचित, सीमित लागत है।
- **जानबूझकर एक पुराना वर्शन पिन करना।** जब एक अपग्रेड में एक ज्ञात रिग्रेशन है, तो पिन करना और कारण प्रलेखित करना आँख मूँदकर अपग्रेड करने से बेहतर है।
- **एक कठिन समस्या के लिए एक बड़ी निर्भरता स्वीकार करना।** क्रिप्टोग्राफ़ी, समय क्षेत्र, और पार्सर एक गहरे ट्री के लायक हैं; अपना लिखना अधिक जोखिम भरा है।

## कब उपयोग न करें

- **जब निर्भरता के types आपके domain model में लीक होते हैं।** तब हर upgrade business तर्क में फैलेगा।
- **जब सुरक्षा patches दिनों के भीतर लागू नहीं हो सकते।** यह सबसे स्पष्ट संकेत है कि graph अप्रबंधनीय हो गया है।
- **जब builds पुनरुत्पादनीय नहीं हैं।** एक committed lockfile के बिना आप हमेशा एक टूटे deploy से एक upstream release दूर हैं।
- **जब एक library लंबे समय तक रहने वाली और कई सर्विसों में साझा है।** version टकराव हर उपभोक्ता के साथ गुणा होते हैं, इसलिए एक संकीर्ण, स्थिर interface में निवेश करें।
- **जब आप तर्क की कुछ पंक्तियों के लिए एक package जोड़ रहे हैं।** निर्भरता के स्वामित्व की निरंतर लागत आमतौर पर इसे लिखने की लागत से अधिक है।

## संबंधित पैटर्न

- [सिमेंटिक वर्ज़निंग](../सिमेंटिक-वर्ज़निंग/): वह परिपाटी जो version ranges को भरोसेमंद बनाती है; dependency hell वह है जो तब होता है जब इसे अनदेखा किया जाता है या असंभव है।
- [सर्कुलर डिपेंडेंसी](../सर्कुलर-डिपेंडेंसी/): आपके अपने कोड के अंदर एक संरचनात्मक चचेरा भाई, जहाँ modules एक दूसरे पर निर्भर हैं; dependency hell packages में version टकरावों के बारे में है।
- [अचक्रीय निर्भरता सिद्धांत](../अचक्रीय-निर्भरता-सिद्धांत/) और [स्थिर निर्भरता सिद्धांत](../स्थिर-निर्भरता-सिद्धांत/): एक package graph को स्वस्थ रखने के लिए Robert C. Martin के नियम।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): वह सीमा जो third-party types को फैलने से रोकती है।
- [वेंडर लॉक-इन](../वेंडर-लॉक-इन/): एक संबंधित जाल जहाँ एक निर्भरता upgrade करने में बहुत महँगी होने के बजाय छोड़ने में बहुत महँगी हो जाती है।
- [नॉट इन्वेंटेड हियर](../नॉट-इन्वेंटेड-हियर/): विपरीत विफलता, निर्भरताओं से पूरी तरह बचने के लिए सब कुछ फिर से लिखना।
- [लीकी एब्स्ट्रैक्शन](../लीकी-एब्स्ट्रैक्शन/): libraries जो अपनी निर्भरताओं के types उजागर करती हैं कई diamond टकराव पैदा करती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Dependency hell”। <https://en.wikipedia.org/wiki/Dependency_hell>
- Wikipedia, “DLL Hell”। <https://en.wikipedia.org/wiki/DLL_Hell>
- Tom Preston-Werner, “Semantic Versioning 2.0.0”। <https://semver.org/>
- Russ Cox, “Our Software Dependency Problem”, research!rsc, 2019। <https://research.swtch.com/deps>
- Russ Cox, “Minimal Version Selection (Go & Versioning, Part 4)”, research!rsc, 2018। <https://research.swtch.com/vgo-mvs>
- Titus Winters, Tom Manshreck, और Hyrum Wright (संपादक), *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly, 2020। निर्भरता प्रबंधन पर अध्याय one-version नियम पर चर्चा करता है और निर्भरता प्रबंधन version control से कठिन क्यों है।
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002। Acyclic Dependencies और Stable Dependencies सिद्धांत प्रस्तुत करता है।
- npm दस्तावेज़ीकरण, “package-lock.json”। <https://docs.npmjs.com/cli/v10/configuring-npm/package-lock-json>
- Go दस्तावेज़ीकरण, “Go Modules Reference”। <https://go.dev/ref/mod>
