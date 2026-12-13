---
title: पहिये का पुनराविष्कार
slug: पहिये-का-पुनराविष्कार
category: anti-patterns
kind: anti-pattern
summary: एक टीम किसी ऐसी चीज़ का अपना संस्करण बनाती है जो पहले से एक परिपक्व, अच्छी तरह परीक्षित रूप में मौजूद है, और आमतौर पर एक बदतर संस्करण के साथ समाप्त होती है जिसे इसे हमेशा बनाए रखना होता है।
aliases:
  - पहिये का पुनराविष्कार
  - पहिया फिर से बनाना
  - चौकोर पहिया
  - Reinventing the Wheel
  - Reinvent the Wheel
  - Square Wheel
tags:
  - reuse
  - build-versus-buy
  - maintainability
  - dependencies
  - productivity
related:
  - नॉट-इन्वेंटेड-हियर
  - इनर-प्लेटफ़ॉर्म-इफ़ेक्ट
  - गोल्डन-हैमर
  - बोट-एंकर
  - डिपेंडेंसी-हेल
  - जेनेरिक-सबडोमेन
  - स्पाइक
  - एंटी-करप्शन-लेयर
---
# पहिये का पुनराविष्कार

## सारांश

पहिये का पुनराविष्कार करने का मतलब एक हल की गई समस्या का अपना implementation लिखना है जब एक विश्वसनीय समाधान पहले से उपलब्ध है: भाषा की standard library, platform, एक परिपक्व open-source package, या एक व्यावसायिक product में। घर का बना संस्करण लिखने में समय लेता है, उन किनारे के मामलों को चूक जाता है जिन्हें स्थापित वाले ने वर्षों पहले संभाला, और ऐसा कोड बन जाता है जिसे आपकी टीम को हमेशा बनाए रखना, प्रलेखित करना, और सुरक्षित करना होता है। अक्सर पुनराविष्कृत पहिया एक चौकोर भी होता है: यह लुढ़कता है, कुछ हद तक, उन मामलों पर जिनका लेखक ने परीक्षण किया।

## अन्य नाम

Brown, Malveau, McCormick, और Mowbray *AntiPatterns* (1998) में “Reinvent the Wheel” को एक architecture-स्तरीय समस्या के रूप में वर्णित करते हैं, जहाँ सिस्टम मौजूदा पर निर्माण करने के बजाय अलगाव में शुरू से डिज़ाइन किए जाते हैं। “चौकोर पहिया” (square wheel) एक ऐसे पुनराविष्कार का अनौपचारिक नाम है जो मूल से बदतर है। मुहावरा स्वयं, [reinventing the wheel](https://en.wikipedia.org/wiki/Reinventing_the_wheel), software से बहुत पहले का है।

## लक्षण

- **हल की गई समस्याओं से भरे utility modules।** `utils/` में एक date parser, एक deep-clone function, एक query-string builder, एक CSV splitter, एक UUID generator, और एक email regex है, सभी आंतरिक रूप से लिखे।
- **infrastructure में bugs, features में नहीं।** issue tracker में ऐसे कोड में time zones, Unicode, rounding, या quoting नियमों के बारे में tickets हैं जो product का हिस्सा नहीं।
- **कोड जो एक library को प्रतिबिंबित करता है जिसका आप नाम ले सकते हैं।** आप module पढ़ते हैं और सोचते हैं “यह एक प्रसिद्ध library का बदतर संस्करण है” या “platform में यह built in है”।
- **लापता किनारे के मामले।** घर का बना CSV parser quotes के अंदर commas पर टूटता है; घर के बने retry में कोई jitter नहीं; घर का बना cache कभी evict नहीं करता।
- **लंबे समय तक चलने वाला “framework” काम।** एक टीम एक आंतरिक logging, configuration, या HTTP परत पर sprints खर्च करती है जबकि feature काम प्रतीक्षा करता है।
- **किसी ने पहले जाँच नहीं की।** जब पूछा जाता है “क्या आपने एक मौजूदा समाधान खोजा?”, उत्तर है “इसे लिखना तेज़ लगा”।

## कारण

- **यह न जानना कि क्या मौजूद है।** एक भाषा या platform में नए developers standard library नहीं जानते, इसलिए वे वह लिखते हैं जो पहले से है। यह सबसे सामान्य और सबसे क्षम्य कारण है।
- **यह आसान दिखता है।** CSV parse करना, पैसा format करना, या तिथियों की तुलना करना कुछ पंक्तियों जैसा दिखता है। कठिनाई मामलों की लंबी पूँछ में है, जो तब तक अदृश्य हैं जब तक production उन्हें न खोजे।
- **दूसरों के कोड पर अविश्वास।** गुणवत्ता, licenses, सुरक्षा, या परित्याग के बारे में चिंता वैध हो सकती है, लेकिन जब यह प्रतिवर्ती बन जाती है तो यह [नॉट इन्वेंटेड हियर](../नॉट-इन्वेंटेड-हियर/) है, वह संगठनात्मक पूर्वाग्रह जो अधिकांश पुनराविष्कार चलाता है।
- **सीखना और मज़ा।** अपना ख़ुद का बनाना शैक्षिक और संतोषजनक है। यह एक साइड project के लिए एक अच्छा कारण है और production कोड के लिए एक ख़राब कारण।
- **निर्भरताएँ अपनाने में घर्षण।** अगर एक package जोड़ने के लिए हफ़्तों की स्वीकृति चाहिए, तो developers प्रक्रिया से बचने के लिए अपना लिखते हैं।
- **मौजूदा उपकरणों से बेमेल।** एक मौजूदा समाधान जो चाहिए उसका 90 प्रतिशत करता है, और इसे अनुकूलित करने या लपेटने के बजाय, टीम पूरा 100 प्रतिशत फिर से बनाती है।

## परिणाम

- **धीमी delivery।** सामान्य plumbing पर खर्च किया समय उस पर खर्च नहीं किया समय है जो product को अलग बनाता है। domain-driven design इस प्रकार की समस्या को एक [जेनेरिक सबडोमेन](../जेनेरिक-सबडोमेन/) कहता है: आवश्यक, लेकिन वहाँ नहीं जहाँ आपका लाभ है।
- **अधिक दोष।** परिपक्व libraries हज़ारों users से वर्षों की bug reports को समाहित करती हैं। एक नया implementation उस सीखने की वक्र को शून्य से शुरू करता है।
- **सुरक्षा जोखिम।** घर की बनी cryptography, authentication, इनपुट sanitization, और parsing कमज़ोरियों के क्लासिक स्रोत हैं।
- **निरंतर रखरखाव।** हर पुनराविष्कृत घटक को परीक्षण, दस्तावेज़ीकरण, अपग्रेड, और कोई जो इसे समझता हो चाहिए। जब वह व्यक्ति चला जाता है, यह एक [बोट एंकर](../बोट-एंकर/) या एक रहस्य बन जाता है।
- **onboarding लागत।** नए कर्मचारी पहले से standard उपकरण जानते हैं; उन्हें आपका custom वाला सीखना होता है।
- **platform के अंदर platform।** काफ़ी दूर ले जाने पर, पुनराविष्कार application के अंदर host platform को फिर से बनाता है: एक आंतरिक query भाषा, type सिस्टम, या workflow engine। वह [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/) है।

## उदाहरण

यहाँ एक order-management सर्विस से एक `utils.ts` का एक टुकड़ा है। हर function इसलिए लिखा गया क्योंकि “यह केवल कुछ पंक्तियाँ हैं”।

```typescript
// Deep copy an order before editing a draft.
export function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)); // Dates become strings, Maps become {}
}

// Build the query string for the carrier tracking API.
export function toQuery(params: Record<string, string>): string {
  return Object.entries(params).map(([k, v]) => k + "=" + v).join("&"); // no encoding
}

// Format money for invoices.
export function formatUsd(cents: number): string {
  const dollars = Math.floor(cents / 100);
  const rest = String(cents % 100).padStart(2, "0");
  return "$" + dollars.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "." + rest; // wrong for negatives
}

// Generate order reference ids.
export function newId(): string {
  return Math.random().toString(36).slice(2, 10); // not unique enough, not random enough
}

// Parse a supplier price list upload.
export function parseCsv(text: string): string[][] {
  return text.split("\n").map((line) => line.split(",")); // breaks on quoted commas and CRLF
}

// Usage
const tracking = "https://carrier.example/track?" + toQuery({ ref: "A&B 42", zip: "97201" });
console.log(tracking); // ...ref=A&B 42&zip=97201 (the ampersand splits the parameter)
console.log(formatUsd(-1_050)); // "$-11.-50"
```

पाँच functions, पाँच गुप्त bugs। `&` वाला एक ग्राहक संदर्भ tracking URL को दूषित करता है। $10.50 का एक refund `$-11.-50` के रूप में print होता है। `Math.random` से आठ base-36 वर्ण पर्याप्त मात्रा में टकराएँगे, और मान इतने अनुमान योग्य हैं कि किसी को उनके अनुमान लगाने में कठिन होने पर भरोसा नहीं करना चाहिए। `"Acme, Inc."` जैसा एक आपूर्तिकर्ता नाम price सूची में हर column को खिसकाता है। हर एक लिखना आसान था; किसी को सही करना आसान नहीं था।

## रीफ़ैक्टर किया गया समाधान

सामान्य कोड लिखने से पहले, इसे इस क्रम में खोजें: भाषा और platform, standard library, अच्छी तरह बनाए रखी libraries, और फिर व्यावसायिक सर्विसें। जो आप अपनाते हैं उसे अपने एक छोटे interface के पीछे लपेटें जब आप इसे बाद में बदलने का विकल्प रखना चाहते हैं, बहुत कुछ एक छोटे पैमाने पर एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) की तरह।

```typescript
import { parse } from "csv-parse/sync"; // a mature, widely used CSV parser

// Platform: structured cloning preserves Dates, Maps, Sets, and cycles.
export const cloneDraft = <T>(value: T): T => structuredClone(value);

// Platform: URL and URLSearchParams handle encoding.
export function trackingUrl(ref: string, zip: string): string {
  const url = new URL("https://carrier.example/track");
  url.search = new URLSearchParams({ ref, zip }).toString();
  return url.toString();
}

// Platform: Intl handles signs, grouping, and locales.
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const formatUsd = (cents: number): string => usd.format(cents / 100);

// Platform: a version 4 UUID from a cryptographically secure source.
export const newOrderId = (): string => crypto.randomUUID();

// Library: handles quoting, escaped quotes, CRLF, and headers.
export interface PriceRow { sku: string; supplier: string; priceCents: string }
export function parsePriceList(text: string): PriceRow[] {
  return parse(text, { columns: true, skip_empty_lines: true, trim: true }) as PriceRow[];
}

// Usage
console.log(trackingUrl("A&B 42", "97201")); // https://carrier.example/track?ref=A%26B+42&zip=97201
console.log(formatUsd(-1_050)); // "-$10.50"
console.log(parsePriceList('sku,supplier,priceCents\nKETTLE-2L,"Acme, Inc.",2499'));
```

module छोटा और अधिक सही हुआ, और शेष कोड strings के बजाय व्यवसाय (एक order id, एक price पंक्ति) के बारे में है। निर्णय के लिए स्वयं, कुछ प्रश्न मदद करते हैं:

1. **क्या यह हमारा विभेदक है?** अगर ग्राहक इसके कारण आपको चुनते हैं, तो इसे बनाना उचित हो सकता है। अगर नहीं, तो ख़रीदें या उधार लें।
2. **स्वामित्व की कुल लागत क्या है?** अपना लिखने और बनाए रखने की तुलना एक निर्भरता को अपनाने, अपग्रेड करने, और audit करने से करें। सुरक्षा patches गिनें, केवल features नहीं।
3. **उम्मीदवार कितना स्वस्थ है?** रखरखाव गतिविधि, license, release इतिहास, और यह कितना व्यापक रूप से उपयोग किया जाता है जाँचें।
4. **क्या आप इसे लपेट सकते हैं?** एक पतला adapter निर्भरता को किनारे पर रखता है, इसलिए इसे बाद में बदलना एक file को छूता है।
5. **क्या आप इसे जल्दी आज़मा सकते हैं?** दो libraries की तुलना करने वाला एक timeboxed [स्पाइक](../स्पाइक/) आमतौर पर अपना लिखने के पहले सप्ताह से कम खर्च करता है।

विपरीत विफलता भी वास्तविक है। हर तीन-पंक्ति function के लिए एक package जोड़ना [डिपेंडेंसी हेल](../डिपेंडेंसी-हेल/), बड़ी attack surfaces, और supply-chain जोखिम की ओर ले जाता है। लक्ष्य विवेक है, एक नियम नहीं कि आप कभी ऐसा कोड नहीं लिख सकते जो कहीं और मौजूद है।

## कब उपयोग करें

अपना ख़ुद का बनाना कुछ स्थितियों में एक उचित, जानबूझकर चुनाव है:

- **यह आपका मूल डोमेन है।** अपना मैचिंग इंजन लिखने वाली एक ट्रेडिंग फ़र्म या अपना स्टोरेज इंजन लिखने वाली एक डेटाबेस कंपनी उत्पाद बना रही है, एक पहिये का पुनराविष्कार नहीं।
- **मौजूदा विकल्प वास्तव में फ़िट नहीं होते।** प्रदर्शन, आकार, लाइसेंसिंग, या नियामक बाधाएँ जो उपलब्ध है उसे बाहर करती हैं, और आपने मानने के बजाय जाँचा है।
- **निर्भरता कोड से अधिक खर्च करेगी।** एक छोटा, स्थिर फ़ंक्शन अपनी सकर्मक निर्भरताओं, रिलीज़ ताल, और सुरक्षा जोखिम वाले एक पैकेज को उचित नहीं ठहरा सकता।
- **सीखने के लिए।** अपना एचटीटीपी सर्वर, पार्सर, या डेटाबेस लिखना एक को समझने का एक उत्कृष्ट तरीका है। इसे प्रोडक्शन से बाहर रखें जब तक यह अपनी जगह न कमाए।
- **जब पहिया अप्रचलित है।** कभी-कभी मौजूदा समाधान पुराना, परित्यक्त, या उन बाधाओं के लिए बना है जो अब लागू नहीं होतीं, और एक नया डिज़ाइन सही निर्णय है। इसके बारे में ईमानदार रहें कि क्या यह सच है।

## कब उपयोग न करें

- **किसी भी सुरक्षा-संवेदनशील चीज़ के लिए।** cryptography, authentication, password hashing, और sanitization अच्छी तरह समीक्षित implementations से आने चाहिए।
- **कई किनारे के मामलों वाले मानकों के लिए।** तिथियाँ और time zones, Unicode, CSV, URLs, email पते, और पैसा formatting सभी सरल दिखते हैं और नहीं हैं।
- **जब platform में पहले से यह है।** आधुनिक runtimes cloning, UUIDs, URL handling, अंतर्राष्ट्रीयकरण, और fetch के साथ आते हैं। पहले standard library सीखें।
- **जब टीम छोटी है या समय-सीमा निकट।** हर पुनराविष्कृत घटक उन्हीं लोगों के लिए product काम से प्रतिस्पर्धा करता है।
- **जब प्रेरणा साक्ष्य के बजाय अविश्वास है।** अगर किसी ने मौजूदा विकल्प का मूल्यांकन नहीं किया, तो आप [नॉट इन्वेंटेड हियर](../नॉट-इन्वेंटेड-हियर/) देख रहे हैं, एक build-बनाम-buy निर्णय नहीं।

## संबंधित पैटर्न

- [नॉट इन्वेंटेड हियर](../नॉट-इन्वेंटेड-हियर/): सांस्कृतिक पूर्वाग्रह जो अक्सर पुनराविष्कार का कारण बनता है; NIH दृष्टिकोण है, पहिये का पुनराविष्कार परिणामी कार्य है।
- [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/): चरम तक ले जाया पुनराविष्कार, application के अंदर host platform को फिर से बनाना।
- [गोल्डन हैमर](../गोल्डन-हैमर/): दर्पण छवि, सही वाला बनाने या चुनने के बजाय एक परिचित उपकरण को हर समस्या पर थोपना।
- [बोट एंकर](../बोट-एंकर/): एक पुनराविष्कृत घटक जिसका अब उपयोग नहीं होता लेकिन हटाना बहुत महँगा है।
- [डिपेंडेंसी हेल](../डिपेंडेंसी-हेल/): दूसरी तरफ़ का जोखिम, जब पुन: उपयोग बहुत दूर ले जाया जाता है।
- [जेनेरिक सबडोमेन](../जेनेरिक-सबडोमेन/): उन समस्याओं के लिए domain-driven design शब्द जो तैयार समाधानों से सबसे अच्छी हल होती हैं।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): एक बाहरी समाधान अपनाने का तरीका इसके model को आपके में लीक होने दिए बिना।
- [स्पाइक](../स्पाइक/): बनाने का निर्णय लेने से पहले मौजूदा विकल्पों का मूल्यांकन करने के लिए एक सस्ता प्रयोग।

## संदर्भ और आगे पढ़ने के लिए

- William J. Brown, Raphael C. Malveau, Hays W. “Skip” McCormick III, और Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998। architecture anti-patterns में Reinvent the Wheel का वर्णन करता है।
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। core domain को generic subdomains से अलग करता है जिन्हें ख़रीदना या उधार लेना बेहतर है।
- Andrew Hunt और David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999; 20वाँ वर्षगाँठ संस्करण, 2019। अपने उपकरणों को जानने और दोहराए ज्ञान से बचने पर।
- Joel Spolsky, “In Defense of Not-Invented-Here Syndrome”, *Joel on Software*, 2001। जो आपके व्यवसाय का मूल है उसे बनाने के पक्ष में तर्क देता है। <https://www.joelonsoftware.com/2001/10/14/in-defense-of-not-invented-here-syndrome/>
- MDN Web Docs, “structuredClone() global function”। <https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone>
- MDN Web Docs, “Intl.NumberFormat”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat>
- Y. Shafranovich, “Common Format and MIME Type for Comma-Separated Values (CSV) Files”, RFC 4180, IETF, 2005। एक अनुस्मारक कि एक “सरल” format के कितने नियम हैं। <https://www.rfc-editor.org/rfc/rfc4180>
- Wikipedia, “Reinventing the wheel”। <https://en.wikipedia.org/wiki/Reinventing_the_wheel>
