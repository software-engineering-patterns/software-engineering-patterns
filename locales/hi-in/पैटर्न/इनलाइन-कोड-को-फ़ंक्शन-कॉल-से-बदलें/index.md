---
title: इनलाइन कोड को फ़ंक्शन कॉल से बदलें
slug: इनलाइन-कोड-को-फ़ंक्शन-कॉल-से-बदलें
category: refactorings
kind: refactoring
summary: inline कोड के एक टुकड़े को एक मौजूदा function की call से बदलें जो पहले से वही काम करता है, ताकि इरादे का नाम हो और तर्क एक स्थान पर रहे।
aliases:
  - इनलाइन कोड को फ़ंक्शन कॉल से बदलें
  - Replace Inline Code with Function Call
tags:
  - refactoring
  - duplication
  - readability
  - libraries
related:
  - फ़ंक्शन-इनलाइन-करें
  - फ़ंक्शन-निकालें
  - एल्गोरिद्म-बदलें
  - डुप्लिकेट-कोड
  - पहिये-का-पुनराविष्कार
  - खुद-को-न-दोहराएँ
  - कॉपी-पेस्ट-प्रोग्रामिंग
  - लूप-को-पाइपलाइन-से-बदलें
---
# इनलाइन कोड को फ़ंक्शन कॉल से बदलें

## सारांश

Replace Inline Code with Function Call कोड के एक टुकड़े को एक ऐसे function की call से बदलता है जो पहले से मौजूद है और वही काम करता है। function आपके अपने codebase में हो सकता है (एक domain helper जो किसी ने पिछले साल लिखा) या भाषा की [standard library](https://en.wikipedia.org/wiki/Standard_library) में (हाथ से लिखे loop के बजाय `Array.prototype.includes`)। टुकड़ा ग़ायब हो जाता है, call नाम देती है कि कोड किसलिए था, और तर्क का अब एक अकेला घर है। Martin Fowler ने इसे *Refactoring* के दूसरे संस्करण में जोड़ा; यह [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) का शांत भाई-बहन है, उस मामले के लिए जहाँ आपको जिस function की ज़रूरत है वह पहले से लिखा जा चुका है।

## प्रेरणा

functions व्यवहार को पैकेज करते हैं, और एक अच्छा function नाम पाठक को बताता है कि कोड किसलिए है न कि यह कैसे काम करता है। जब आप inline कोड पाते हैं जो ठीक वही करता है जो एक मौजूदा function करता है, तो inline संस्करण हर उस तरह से बदतर है जो मायने रखता है। यह लंबा है। यह पाठक को इसके उद्देश्य का पता लगाने का काम करवाता है। और यह तर्क की एक दूसरी प्रति है, इसलिए नियम में अगला बदलाव (एक नई छुट्टी, एक नया सेवा क्षेत्र, एक नई rounding नीति) दो स्थानों पर करना होगा, और उनमें से एक छूट जाएगा।

Fowler का तर्क यह है कि एक function call उस inline कोड से बेहतर है जो वही काम करता है, क्योंकि नाम उद्देश्य समझाता है, और क्योंकि जब इसके व्यवहार को बदलने की ज़रूरत हो तो आपको केवल function बदलना पड़ता है, हर प्रति नहीं। यह सबसे छोटे पैमाने पर लागू [खुद को न दोहराएँ](../खुद-को-न-दोहराएँ/) सिद्धांत है।

इस प्रकार के दोहराव को उत्पन्न करने वाली स्थितियाँ परिचित हैं:

- **किसी को नहीं पता था कि helper मौजूद है।** एक बड़े codebase में, एक developer यह महसूस किए बिना एक business-दिन loop लिखता है कि calendar module पहले से एक export करता है। code review और खोज सामान्य तरीके हैं जिनसे आप यह खोजते हैं।
- **helper बाद में आया।** inline कोड पहले लिखा गया था; बाद में, किसी ने वही तर्क कहीं और निकाला और हर प्रति को update करने के लिए वापस नहीं गया।
- **भाषा बढ़ी।** सदस्यता, खोज, समूहन, flattening, और padding के लिए हाथ से लिखे loops `includes`, `find`, `Object.groupBy`, `flat`, और `padStart` से पहले के हैं। पुराने targets के लिए लिखा गया कोड कभी update नहीं हुआ। यह [पहिये का पुनराविष्कार](../पहिये-का-पुनराविष्कार/) का छोटे पैमाने का रूप है।
- **कॉपी और paste।** एक टुकड़ा उसे call करने के बजाय function से कॉपी किया गया, शायद एक import या एक निर्भरता से बचने के लिए। यह [कॉपी-पेस्ट प्रोग्रामिंग](../कॉपी-पेस्ट-प्रोग्रामिंग/) है, और यह refactoring इसकी सफ़ाई है।

यह अपने पड़ोसियों से कैसे भिन्न है? [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) एक टुकड़े से एक नया function बनाता है; यहाँ function पहले से मौजूद है। [एल्गोरिद्म बदलें](../एल्गोरिद्म-बदलें/) एक function की body को एक अलग algorithm से बदलता है; यहाँ आप किसी अन्य function के अंदर एक टुकड़े को एक call से बदलते हैं। और [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) उलटी दिशा में जाता है, एक call को function की body से बदलता है।

हर प्रतिस्थापन से पहले एक प्रश्न पर वास्तविक विचार की ज़रूरत है: क्या मौजूदा function *ठीक* वही करता है? एक refactoring का बिंदु यह है कि व्यवहार नहीं बदलता। सही नाम वाला एक helper फिर भी एक किनारे के मामले में भिन्न हो सकता है: ख़ाली input, time zones, rounding, case sensitivity का एक अलग उपचार। इस refactoring के लिए Fowler का एकमात्र अपवाद संयोगिक समानता है, और इसका परीक्षण यह है कि क्या inline कोड और function एक साथ बदलेंगे। अगर function के नियम में एक बदलाव को inline कोड को भी बदलना चाहिए, तो वे एक ही अवधारणा हैं, और call सही है। अगर inline कोड आज संयोग से मेल खाता है लेकिन एक अलग नियम का प्रतिनिधित्व करता है, तो इसे बदलना दो चीज़ों को जोड़ता है जिन्हें स्वतंत्र रहना चाहिए।

## प्रक्रिया

1. **मौजूदा function खोजें और पुष्टि करें कि यह क्या करता है।** इसकी body और इसके परीक्षण पढ़ें। हर उस तरीके को नोट करें जिससे इसका व्यवहार inline कोड से भिन्न हो सकता है: किनारे के मामले, error handling, side effects, प्रदर्शन विशेषताएँ, और argument क्रम।
2. **जाँचें कि दोनों एक ही अवधारणा का प्रतिनिधित्व करते हैं।** पूछें कि क्या एक में भविष्य का बदलाव दूसरे को बदलना चाहिए। अगर नहीं, तो रुकें: समानता एक संयोग है।
3. **inline कोड को function की एक call से बदलें।** arguments को अनुकूलित करें ताकि वे function के parameters से मेल खाएँ, और इसके return मान का उपयोग करें जहाँ inline कोड ने अपना परिणाम उत्पन्न किया।
4. **परीक्षण करें।** अगर प्रतिस्थापन एक किनारे के मामले में व्यवहार बदलता है, तो या तो call site को उस मामले को स्पष्ट रूप से संभालने दें, या अंतर को एक अलग commit में एक जानबूझकर बदलाव के रूप में मानें।
5. **अन्य प्रतियाँ खोजें।** वही टुकड़ा अक्सर कई स्थानों पर दिखता है। उन्हें एक-एक करके बदलें, हर एक के बाद परीक्षण करते हुए।

कदम छोटे हैं क्योंकि refactoring सरल है। कौशल चरण 1 में है: यह जानना कि पहले से क्या उपलब्ध है, और पुष्टि करना कि यह वास्तव में मेल खाता है।

## उदाहरण

एक home services कंपनी technician appointments book करती है। quoting module कंपनी के जीवन में जल्दी लिखा गया था; साझा `calendar` और `service-area` modules बाद में आए, एक अन्य टीम द्वारा बनाए और परीक्षित।

```typescript
// calendar.ts (existing, shared, well tested)
export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function isBusinessDay(date: Date, holidays: ReadonlySet<string>): boolean {
  const weekday = date.getUTCDay();
  return weekday !== 0 && weekday !== 6 && !holidays.has(isoDay(date));
}

/** Returns a copy of `from` if it is a business day, otherwise the next business day. */
export function nextBusinessDay(from: Date, holidays: ReadonlySet<string>): Date {
  const date = new Date(from);
  while (!isBusinessDay(date, holidays)) date.setUTCDate(date.getUTCDate() + 1);
  return date;
}
```

```typescript
// service-area.ts (existing)
const SERVICE_AREA_ZIPS: ReadonlySet<string> = new Set(["78701", "78702", "78703", "78704", "78705"]);

export function isInServiceArea(zip: string): boolean {
  return SERVICE_AREA_ZIPS.has(zip.trim().slice(0, 5));
}
```

यहाँ refactoring से पहले quoting function है:

```typescript
import { companyHolidays } from "./holidays.js";

const COVERED_ZIPS = ["78701", "78702", "78703", "78704", "78705"];

export interface AppointmentRequest {
  customerId: string;
  zip: string;
  requestedDate: Date;
  services: string[];
}

export interface Quote {
  earliestDate: string;
  services: string[];
}

export function quoteAppointment(request: AppointmentRequest): Quote {
  let covered = false;
  for (const zip of COVERED_ZIPS) {
    if (zip === request.zip) {
      covered = true;
      break;
    }
  }
  if (!covered) throw new Error(`ZIP ${request.zip} is outside our service area`);

  const date = new Date(request.requestedDate);
  while (
    date.getUTCDay() === 0 ||
    date.getUTCDay() === 6 ||
    companyHolidays.has(date.toISOString().slice(0, 10))
  ) {
    date.setUTCDate(date.getUTCDate() + 1);
  }

  const unique: string[] = [];
  for (const service of request.services) {
    if (unique.indexOf(service) === -1) unique.push(service);
  }

  return { earliestDate: date.toISOString().slice(0, 10), services: unique };
}
```

यहाँ चार टुकड़े हैं जिन्हें मौजूदा functions पहले से संभालते हैं। उन्हें एक-एक करके लें और हर एक के बाद परीक्षण करें।

**business-दिन loop।** यह सप्ताहांत और छुट्टियाँ छोड़ता है, जो ठीक `nextBusinessDay` है। विवरण जाँचें: दोनों UTC का उपयोग करते हैं, दोनों वही `YYYY-MM-DD` key उपयोग करते हैं, दोनों आरंभ तिथि return करते हैं जब यह पहले से एक business दिन है, और दोनों वही holiday set पढ़ते हैं। वे एक ही अवधारणा हैं: अगर कंपनी एक नियम जोड़ती है कि technicians Thanksgiving के अगले दिन काम नहीं करते, तो दोनों को बदलना चाहिए। इसे बदलें।

**तिथि formatting।** `date.toISOString().slice(0, 10)` `isoDay` है। वही अवधारणा, वही व्यवहार। इसे बदलें।

**deduplication loop।** यह हर सेवा की पहली घटना को क्रम में रखता है। एक `Set` प्रविष्टि क्रम को संरक्षित करता है, इसलिए `[...new Set(request.services)]` वही array उत्पन्न करता है। इसे बदलें।

**सेवा क्षेत्र loop।** यह दिलचस्प वाला है। `isInServiceArea` स्पष्ट रूप से वही अवधारणा है, लेकिन यह वही व्यवहार नहीं है। यह whitespace trim करता है और पहले पाँच अक्षर लेकर `"78704-1234"` जैसे ZIP+4 codes स्वीकार करता है, जबकि inline loop को एक सटीक मेल की आवश्यकता है। इसे call करना उन अनुरोधों को स्वीकार करेगा जिन्हें quote function वर्तमान में अस्वीकार करता है। quoting module की सूची सेवा क्षेत्र module की सूची को भी दोहराती है, और दोनों पहली बार कंपनी के विस्तार पर अलग बह जाएँगी।

सही चाल दो commits करना है। पहला, refactoring: उन तीन टुकड़ों को बदलें जो ठीक मेल खाते हैं। फिर, जानबूझकर, `isInServiceArea` पर स्विच करें और एक परीक्षण जोड़ें जो दिखाता है कि ZIP+4 input अब स्वीकार होता है। दूसरा commit एक व्यवहार बदलाव है, एक के रूप में labeled, और एक के रूप में समीक्षित।

```typescript
import { companyHolidays } from "./holidays.js";
import { isoDay, nextBusinessDay } from "./calendar.js";
import { isInServiceArea } from "./service-area.js";

export function quoteAppointment(request: AppointmentRequest): Quote {
  if (!isInServiceArea(request.zip)) {
    throw new Error(`ZIP ${request.zip} is outside our service area`);
  }
  return {
    earliestDate: isoDay(nextBusinessDay(request.requestedDate, companyHolidays)),
    services: [...new Set(request.services)],
  };
}
```

उपयोग नहीं बदलता:

```typescript
const quote = quoteAppointment({
  customerId: "cus_5521",
  zip: "78704-1234",
  requestedDate: new Date("2026-12-26T09:00:00Z"), // a Saturday
  services: ["hvac-inspection", "filter-replacement", "hvac-inspection"],
});
console.log(quote); // { earliestDate: "2026-12-28", services: ["hvac-inspection", "filter-replacement"] }
```

function लगभग पच्चीस पंक्तियों से छह तक सिकुड़ गया, और हर पंक्ति अब वह कहती है जो उसका मतलब है। `COVERED_ZIPS` सूची चली गई, इसलिए सेवा क्षेत्र के पास सत्य का एक स्रोत है। और जब calendar टीम Thanksgiving के अगले दिन का नियम जोड़ती है, तो quotes इसका सम्मान करेंगे बिना किसी को याद किए कि यह module मौजूद है।

deduplication के बारे में एक छोटी बात: `Array.prototype.includes`, `indexOf`, और `Set` मानों की तुलना ठीक एक ही तरह से नहीं करते। `indexOf` सख़्त समानता का उपयोग करता है, जबकि `includes` और `Set` SameValueZero का उपयोग करते हैं, जो `NaN` को ख़ुद के बराबर मानता है। strings के एक array के लिए इससे कोई फ़र्क़ नहीं पड़ता, लेकिन संख्याओं के लिए पड़ सकता है। इस प्रकार के विवरण की जाँच करना वह है जिसके लिए प्रक्रिया का चरण 1 है।

## कब उपयोग करें

- **जब इनलाइन कोड आपके कोडबेस में एक मौजूदा फ़ंक्शन को दोहराता है।** फ़ंक्शन को कॉल करें, ताकि नियम एक स्थान पर रहे।
- **जब हाथ से लिखा कोड एक मानक लाइब्रेरी फ़ंक्शन को दोहराता है।** सदस्यता जाँच, खोज, समूहन, पैडिंग, और तिथि फ़ॉर्मेटिंग सामान्य उम्मीदवार हैं।
- **जब आप कई स्थानों पर वही टुकड़ा पाते हैं और उनमें से एक पहले से एक फ़ंक्शन है।** सभी प्रतियों को उसकी ओर इंगित करें।
- **जब एक टुकड़े को समझाने के लिए एक टिप्पणी की ज़रूरत है और एक मौजूदा फ़ंक्शन का नाम वही बात कहता है।** कॉल ही टिप्पणी है।
- **जब आप एक नियम बदलने वाले हैं जिसकी इनलाइन प्रतियाँ हैं।** पहले प्रतियों को बदलें, ताकि बदलाव एक बार हो।

## कब उपयोग न करें

- **जब मौजूदा function कुछ सूक्ष्म रूप से अलग करता है।** किनारे के मामलों में एक अंतर का मतलब है कि प्रतिस्थापन एक व्यवहार बदलाव है। इसे जानबूझकर करें, अपने commit में, एक परीक्षण के साथ, या inline कोड छोड़ दें।
- **जब समानता एक संयोग है।** कोड के दो टुकड़े जो आज एक ही मान की गणना करते हैं लेकिन अलग business नियमों का प्रतिनिधित्व करते हैं उन्हें अलग रहना चाहिए, ताकि एक को बदलना चुपचाप दूसरे को न बदले।
- **जब call एक अवांछित निर्भरता जोड़ेगी।** तीन पंक्तियाँ बचाने के लिए एक बड़े module, या किसी अन्य परत या bounded context से एक module, import करने की लागत दोहराव से अधिक हो सकती है। एक छोटी, स्थानीय प्रति कभी-कभी कम बुराई है।
- **जब function एक मापे गए hot path पर है और call वास्तविक overhead जोड़ती है।** दुर्लभ, लेकिन अगर एक profiler दिखाता है कि एक सामान्य helper allocate या कॉपी करता है जहाँ inline loop ने नहीं किया, तो inline कोड रखें और प्रलेखित करें क्यों।
- **जब कोई उपयुक्त function मौजूद नहीं है।** तब आप [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) चाहते हैं, जो पहले function बनाता है।

## उलटी रीफ़ैक्टरिंग

[फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) उलटा है: यह एक call को function की body से बदलता है। इसका उपयोग करें जब function का नाम अब इसकी body से अधिक कुछ नहीं जोड़ता, या कोड को पुनर्गठित करने से पहले एक अस्थायी कदम के रूप में। एक caller को अनुकूलित करने के लिए एक साझा function को inline न करें; इसके बजाय उस caller को अपना function दें।

## संबंधित पैटर्न

- [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/): उलटा, एक call को उस कोड से बदलना जिसे यह चलाती है।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): inline कोड से एक नया function बनाता है, जब कोई मौजूदा function फ़िट नहीं होता।
- [एल्गोरिद्म बदलें](../एल्गोरिद्म-बदलें/): एक function की पूरी body को एक बेहतर algorithm से बदलता है, एक टुकड़े को एक call से नहीं।
- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/): वह smell जिसे यह refactoring हटाती है जब प्रतियों में से एक पहले से एक function है।
- [पहिये का पुनराविष्कार](../पहिये-का-पुनराविष्कार/): library functions के हाथ से लिखे संस्करणों के पीछे का anti-pattern।
- [खुद को न दोहराएँ](../खुद-को-न-दोहराएँ/): वह सिद्धांत कि ज्ञान के हर टुकड़े का एक आधिकारिक प्रतिनिधित्व होना चाहिए।
- [कॉपी-पेस्ट प्रोग्रामिंग](../कॉपी-पेस्ट-प्रोग्रामिंग/): मौजूदा functions की inline प्रतियों का एक सामान्य स्रोत।
- [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/): अक्सर साथ उपयोग किया जाता है, `filter` और `map` जैसे collection functions के साथ loops को फिर से लिखते हुए।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Replace Inline Code with Function Call features ले जाने पर अध्याय में दिखता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Inline Code with Function Call”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replaceInlineCodeWithFunctionCall.html>
- Martin Fowler, “Changes for the 2nd Edition of Refactoring”, martinfowler.com। दूसरे संस्करण में नई refactorings सूचीबद्ध करता है। <https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Andrew Hunt और David Thomas, *The Pragmatic Programmer: Your Journey to Mastery*, 20वीं वर्षगाँठ संस्करण, Addison-Wesley, 2019। DRY सिद्धांत और text के बजाय ज्ञान पर इसका ध्यान।
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। item “Know and use the libraries” हाथ से लिखे कोड पर मानक library functions के पक्ष में तर्क देता है।
- MDN Web Docs, “Array.prototype.includes()”। ऊपर उल्लेखित SameValueZero तुलना को प्रलेखित करता है। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/includes>
- MDN Web Docs, “Set”। sets के लिए प्रविष्टि-क्रम iteration और मान समानता को प्रलेखित करता है। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set>
- Wikipedia, “Don't repeat yourself”। <https://en.wikipedia.org/wiki/Don%27t_repeat_yourself>
