---
title: गोल्ड प्लेटिंग
slug: गोल्ड-प्लेटिंग
category: anti-patterns
kind: anti-pattern
summary: जो माँगा गया उससे आगे features, polish, या लचीलापन जोड़ना, टीम की अपनी पहल पर, उस बिंदु से आगे जहाँ यह मूल्य जोड़ता है।
aliases:
  - गोल्ड प्लेटिंग
  - सोने की परत चढ़ाना
  - डेवलपर गोल्ड-प्लेटिंग
  - आवश्यकता गोल्ड-प्लेटिंग
  - Gold Plating
  - Developer Gold-Plating
  - Requirements Gold-Plating
tags:
  - scope-management
  - project-management
  - simplicity
  - product-development
related:
  - आपको-इसकी-ज़रूरत-नहीं-पड़ेगी
  - समय-से-पहले-ऑप्टिमाइज़ेशन
  - बिग-डिज़ाइन-अप-फ़्रंट
  - अनुमानित-सामान्यता
  - डेफ़िनिशन-ऑफ़-डन
  - मिनिमम-वायबल-प्रोडक्ट
  - यूज़र-स्टोरी
  - सेकंड-सिस्टम-इफ़ेक्ट
---
# गोल्ड प्लेटिंग

## सारांश

gold plating एक feature पर तब भी काम जारी रखना है जब यह अपनी आवश्यकताएँ पूरी कर चुकी हो: अतिरिक्त विकल्प, formats, settings, या polish जोड़ना जिनकी किसी ने माँग नहीं की, क्योंकि developer या टीम मानती है कि ग्राहक इसे पसंद करेगा। हर जोड़ उदार दिखता है, लेकिन यह वह समय खाता है जिसे योजना में शामिल नहीं किया गया, ऐसा कोड जोड़ता है जिसका परीक्षण और रखरखाव करना होगा, और ऐसा जोखिम प्रस्तुत करता है जिस पर ग्राहक कभी सहमत नहीं हुआ। [Wikipedia लेख](https://en.wikipedia.org/wiki/Gold_plating_(project_management)) इसे घटते प्रतिफल के बिंदु से आगे एक project पर काम करने के रूप में वर्णित करता है, और PMBOK (A Guide to the Project Management Body of Knowledge) और PRINCE2 जैसे project management ज्ञान निकाय इसे ख़राब अभ्यास मानते हैं।

## अन्य नाम

Steve McConnell की *Rapid Development* दो संबंधित क्लासिक ग़लतियाँ सूचीबद्ध करती है: डेवलपर गोल्ड-प्लेटिंग (developer gold-plating), जहाँ engineers तकनीकी रूप से दिलचस्प features जोड़ते हैं, और आवश्यकता गोल्ड-प्लेटिंग (requirements gold-plating), जहाँ विनिर्देश स्वयं product की ज़रूरत से अधिक माँगता है। दोनों की एक जड़ साझा है: ऐसा काम जिसे प्राथमिकता देने के अधिकार वाले किसी ने वास्तव में नहीं चुना।

gold plating को [scope creep](https://en.wikipedia.org/wiki/Scope_creep) से भ्रमित करना आसान है। scope creep टीम के बाहर से आता है, ग्राहकों या हितधारकों से अनियंत्रित अनुरोधों की एक धारा के रूप में। gold plating अंदर से आता है, उस काम के रूप में जिसे टीम स्वेच्छा से करती है। दोनों बिना निर्णय के दायरा बढ़ाते हैं; उन्हें ठीक करने के लिए अलग बातचीत चाहिए।

## लक्षण

- **ticket से बड़े pull requests।** story ने कहा “orders को CSV के रूप में export करें”; बदलाव Excel, JSON, एक column picker, और निर्धारित exports जोड़ता है।
- **“जब मैं वहाँ था” काम।** किसी अनुरोध के बजाय सुविधा द्वारा उचित ठहराए अतिरिक्त।
- **विकल्प जिन्हें कोई configure नहीं करता।** toggles से भरी settings screens जिनके मान डिफ़ॉल्ट से कभी नहीं बदले।
- **असत्यापित features पर polish।** एक feature के लिए animations, theming, और किनारे-मामले handling जो अभी तक एक भी user को नहीं दिखाई गई।
- **समाप्त काम पर अनुमान जो खिसकते रहते हैं।** feature एक सप्ताह से अपने स्वीकृति मानदंड पूरे कर चुकी है, लेकिन “बिल्कुल तैयार नहीं” है।
- **demo में आश्चर्य।** हितधारक ऐसी क्षमताएँ देखते हैं जिनका उन्होंने अनुरोध नहीं किया और या तो नहीं चाहते, या अब मानते हैं कि यहाँ से मानक होंगी।

## कारण

- **प्रसन्न करने की इच्छा।** developers अपने काम की परवाह करते हैं और अपेक्षाओं से आगे जाना चाहते हैं। आवेग अच्छा है; बिना पूछे इस पर कार्य करना समस्या है।
- **समाप्त की कोई स्पष्ट परिभाषा नहीं।** स्पष्ट स्वीकृति मानदंड और एक साझा [डेफ़िनिशन ऑफ़ डन](../डेफ़िनिशन-ऑफ़-डन/) के बिना, “done” पसंद का मामला बन जाता है।
- **ग्राहक से दूरी।** जब developers आसानी से एक product owner या user से नहीं पूछ सकते, वे अंतरालों को अपने अनुमानों से भरते हैं कि क्या अच्छा होगा।
- **तकनीकी जिज्ञासा।** एक नई library, pattern, या तकनीक सादी आवश्यकता से लागू करने में अधिक दिलचस्प है।
- **फिर से पूछे जाने का डर।** “वे अगले महीने वैसे भी JSON चाहेंगे, इसलिए मैं इसे अभी जोड़ दूँगा।” यह उस तर्क का feature-स्तरीय संस्करण है जिसके विरुद्ध [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/) तर्क देता है।
- **छिपी ढील।** एक अनुमान उदार निकला, और अतिरिक्त समय योजना को लौटाने के बजाय जोड़ों पर खर्च होता है।
- **अतिभारित विनिर्देश।** आवश्यकताओं की तरफ़, हितधारक एक विनिर्देश में “अच्छा हो तो” items जोड़ते हैं क्योंकि एक दस्तावेज़ में जोड़ना मुफ़्त लगता है।

## परिणाम

- **समय-सारणी और लागत अतिक्रमण।** अतिरिक्त काम कभी योजना में नहीं था, इसलिए अन्य, अनुरोधित काम इसकी प्रतीक्षा करता है।
- **बनाए रखने के लिए अधिक कोड।** हर बिना माँगे format, विकल्प, और कोड पथ को परीक्षण, दस्तावेज़ीकरण, सुरक्षा समीक्षा, और समर्थन चाहिए, हमेशा या जब तक कोई इसे हटाने की हिम्मत न करे।
- **अधिक जोखिम।** नई features नए bugs लाती हैं। एक अतिरिक्त export format उन fields को लीक कर सकता है जिन्हें अनुरोधित वाले ने सावधानी से छोड़ा।
- **बढ़ी अपेक्षाएँ।** gold plating पर Wikipedia लेख सबसे अच्छा मामला नोट करता है: ग्राहक अतिरिक्त काम स्वीकार करता है, और फिर हर भविष्य के project पर उसी स्तर के अतिरिक्त की अपेक्षा करता है, उसी कीमत पर।
- **अस्वीकृत काम।** सबसे बुरा मामला यह है कि ग्राहक अतिरिक्त नहीं चाहता, या वे किसी ऐसी चीज़ से टकराते हैं जिसकी ग्राहक ने योजना बनाई, और प्रयास बर्बाद होता है।
- **reporting में छिपी लागतें।** velocity और अनुमान अविश्वसनीय हो जाते हैं क्योंकि समय ऐसे काम पर खर्च हो रहा है जिसे कोई backlog item प्रतिबिंबित नहीं करता।

## उदाहरण

ticket में लिखा है: “finance को reconciliation के लिए इस महीने के orders को एक CSV file के रूप में download करना है। columns: order ID, तिथि, ग्राहक ID, कुल।” जो implementation वापस आया:

```typescript
type ExportFormat = "csv" | "tsv" | "json" | "ndjson" | "xlsx";
interface Order { id: string; placedAt: Date; customerId: string; customerEmail: string; totalCents: number; notes: string }

interface ExportOptions {
  format: ExportFormat;
  columns?: (keyof Order)[]; // user-selectable, defaults to every field
  dateFormat?: "iso" | "us" | "eu";
  gzip?: boolean;
  schedule?: { cron: string; recipients: string[] }; // email the export on a schedule
  theme?: "light" | "dark"; // for the xlsx header row
}

export async function exportOrders(orders: Order[], options: ExportOptions): Promise<Uint8Array> {
  const columns = options.columns ?? (Object.keys(orders[0] ?? {}) as (keyof Order)[]);
  const rows = orders.map((o) => columns.map((c) => formatValue(o[c], options.dateFormat ?? "iso")));
  switch (options.format) {
    case "csv": return encode(toDelimited(columns, rows, ","), options.gzip);
    case "tsv": return encode(toDelimited(columns, rows, "\t"), options.gzip);
    case "json": return encode(JSON.stringify(rows), options.gzip);
    case "ndjson": return encode(rows.map((r) => JSON.stringify(r)).join("\n"), options.gzip);
    case "xlsx": return buildWorkbook(columns, rows, options.theme ?? "light");
  }
}

declare function formatValue(v: unknown, style: "iso" | "us" | "eu"): string;
declare function toDelimited(header: string[], rows: string[][], sep: string): string;
declare function encode(text: string, gzip?: boolean): Promise<Uint8Array>;
declare function buildWorkbook(header: string[], rows: string[][], theme: "light" | "dark"): Promise<Uint8Array>;
```

इसमें तीन दिनों के बजाय तीन सप्ताह लगे। इसने अपनी सुरक्षा advisories वाली एक spreadsheet library खींची, और एक scheduling feature जिसे एक email सर्विस और एक job runner चाहिए। सबसे बुरा, डिफ़ॉल्ट “हर column” export में अब `customerEmail` और free-text `notes` शामिल हैं, व्यक्तिगत data जिसे finance ने कभी नहीं माँगा और जिसके बारे में कंपनी की data-प्रतिधारण नीति कहती है कि order सिस्टम से बाहर नहीं जाना चाहिए। किसी user story, किसी समीक्षक, और किसी privacy समीक्षा ने इसमें से कुछ भी कवर नहीं किया, क्योंकि इसमें से कुछ भी मौजूद होना ही नहीं था।

## रीफ़ैक्टर किया गया समाधान

ठीक वही बनाएँ जो story माँगती है, इसे स्वीकृति मानदंडों के विरुद्ध सत्यापित करें, इसे ship करें, और हर अतिरिक्त विचार को एक प्रस्ताव में बदलें जिसे प्राथमिकताओं का स्वामी व्यक्ति स्वीकार या अस्वीकार कर सके। कोड को साफ़ और छोटा रखें ताकि अगला format जोड़ना, अगर कोई माँगे, आसान हो।

```typescript
interface Order { id: string; placedAt: Date; customerId: string; customerEmail: string; totalCents: number; notes: string }

const HEADER = ["order_id", "placed_on", "customer_id", "total"] as const;

function csvField(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

// The agreed columns, and only those, so personal data cannot leak by default.
export function ordersToCsv(orders: readonly Order[]): string {
  const lines = orders.map((o) =>
    [o.id, o.placedAt.toISOString().slice(0, 10), o.customerId, (o.totalCents / 100).toFixed(2)].map(csvField).join(","),
  );
  return [HEADER.join(","), ...lines].join("\r\n") + "\r\n";
}

// Usage, mirroring the acceptance criterion.
const csv = ordersToCsv([
  { id: "A-1001", placedAt: new Date("2026-11-03T10:15:00Z"), customerId: "C-77", customerEmail: "pat@example.com", totalCents: 4_250, notes: "leave at door" },
]);
console.assert(csv === "order_id,placed_on,customer_id,total\r\nA-1001,2026-11-03,C-77,42.50\r\n");
```

बीस पंक्तियाँ, एक परीक्षण, एक दिन में ship। developer के अन्य विचार अभी भी विचारों के रूप में मूल्यवान हैं, इसलिए वे backlog items बन जाते हैं: “finance एक निर्धारित मासिक export चाह सकता है” और “क्या JSON data टीम की मदद करेगा?” product owner finance से पूछता है, जो कहते हैं कि निर्धारित export उन्हें महीने में एक घंटा बचाएगा और किसी को JSON की ज़रूरत नहीं। एक feature जानबूझकर बनती है; चार बिल्कुल नहीं बनतीं।

आदतें जो gold plating को रोकती हैं:

1. **शुरू करने से पहले स्वीकृति मानदंड लिखें,** आदर्श रूप से उदाहरणों के रूप में, और जब वे पास हों तो रुकें। ठोस मानदंडों के साथ एक [यूज़र स्टोरी](../यूज़र-स्टोरी/) “done” को परीक्षण योग्य बनाती है।
2. **एक [डेफ़िनिशन ऑफ़ डन](../डेफ़िनिशन-ऑफ़-डन/) पर सहमत हों** जो गुणवत्ता (परीक्षण, समीक्षा, दस्तावेज़ीकरण) को कवर करे ताकि टीम समाप्त करने को जोड़ने से भ्रमित न करे।
3. **विचार पकड़ें, उन्हें न बनाएँ।** backlog में एक छोटा नोट एक मिनट लेता है और सप्ताह खर्च किए बिना विचार रखता है।
4. **छोटा ship करें और पूछें।** एक [मिनिमम वायबल प्रोडक्ट](../मिनिमम-वायबल-प्रोडक्ट/) या एक पतला पहला संस्करण वास्तविक प्रतिक्रिया पाता है, जो एक अनुमान से अगली feature के लिए कहीं बेहतर मार्गदर्शक है।
5. **ढील योजना को लौटाएँ।** अगर एक कार्य जल्दी समाप्त होता है, तो ऐसा कहें; अगली प्राथमिकता बिना माँगे polish से समय का बेहतर उपयोग है।
6. **शुद्धता के साथ-साथ दायरे के लिए समीक्षा करें।** [कोड रिव्यू](../कोड-रिव्यू/) में, “क्या यह story का हिस्सा है?” एक उचित प्रश्न है।

## कब उपयोग करें

न्यूनतम से अधिक करना कभी-कभी एक जानबूझकर, स्वस्थ चुनाव है, जब तक यह एक चुनाव है और एक आदत नहीं:

- **गुणवत्ता जिसे उपयोगकर्ता सीधे अनुभव करते हैं।** पहुँच योग्यता, स्पष्ट त्रुटि संदेश, और समझदार डिफ़ॉल्ट काम को अच्छी तरह करने का हिस्सा हैं, भले ही टिकट उनका उल्लेख करना भूल गया। उन्हें डेफ़िनिशन ऑफ़ डन में रखें ताकि वे अब अतिरिक्त न हों।
- **मौके पर सहमत सस्ते, कम-जोखिम सुधार।** अगर पाँच मिनट का जोड़ स्पष्ट रूप से मदद करता है, तो प्रोडक्ट ओनर से एक त्वरित बात गोल्ड प्लेटिंग को एक निर्णय में बदल देती है।
- **समयबद्ध और लेबल किया अन्वेषण।** हैक दिन और नवाचार समय स्पष्ट रूप से उन विचारों को निधि देते हैं जिनका किसी ने अनुरोध नहीं किया।
- **उत्पाद खोज।** कुछ अतिरिक्त प्रयोग हैं, जैसे एक परिकल्पना का परीक्षण करने के लिए एक छोटे समूह को एक फ़्लैग के पीछे भेजी गई फ़ीचर। वह एक बजट के साथ सीखना है, गोल्ड प्लेटिंग नहीं।
- **बिना ग्राहक बाधाओं के शिल्प काम।** व्यक्तिगत प्रोजेक्ट और सीखने के अभ्यास अपने लिए पॉलिश करने की एक अच्छी जगह हैं।

## कब उपयोग न करें

- **जब एक निश्चित दायरा, budget, या समय-सीमा है।** अनियोजित काम नियोजित काम से समय लेता है।
- **जब अतिरिक्त संवेदनशील data, सुरक्षा, या अनुपालन को छूता है।** असमीक्षित features असमीक्षित जोखिम हैं।
- **जब किसी ने users से नहीं पूछा।** आपका अनुमान कि क्या उन्हें प्रसन्न करता है एक परिकल्पना है; इसे बनाने से पहले इसका परीक्षण करें।
- **जब जोड़ दीर्घकालिक रखरखाव बनाता है।** नए formats, integrations, और settings प्रयास भूल जाने के बहुत बाद तक जीवित रहते हैं।
- **जब मूल आवश्यकता अभी ठोस नहीं।** एक ऐसी feature पर polish जो ठीक से काम नहीं करती बर्बाद है।

## संबंधित पैटर्न

- [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/): XP सिद्धांत जो कोड स्तर पर gold plating का सबसे सीधे प्रतिकार करता है।
- [समय से पहले ऑप्टिमाइज़ेशन](../समय-से-पहले-ऑप्टिमाइज़ेशन/): बिना माँगी गति; gold plating बिना माँगी features और polish है। दोनों ऐसे मूल्य पर प्रयास खर्च करते हैं जिसे किसी ने नहीं चुना।
- [बिग डिज़ाइन अप फ़्रंट](../बिग-डिज़ाइन-अप-फ़्रंट/): हर प्रत्याशित ज़रूरत के लिए डिज़ाइन करना डिज़ाइन चरण पर gold plating है।
- [अनुमानित सामान्यता](../अनुमानित-सामान्यता/): उस विस्तारशीलता द्वारा पीछे छोड़ा code smell जिसकी किसी को ज़रूरत नहीं थी।
- [डेफ़िनिशन ऑफ़ डन](../डेफ़िनिशन-ऑफ़-डन/): एक साझा मानक जो “समाप्त” को स्पष्ट बनाता है।
- [मिनिमम वायबल प्रोडक्ट](../मिनिमम-वायबल-प्रोडक्ट/): जानबूझकर विपरीत, सबसे कम बनाना जो एक विचार का परीक्षण करे।
- [यूज़र स्टोरी](../यूज़र-स्टोरी/): एक आवश्यकता format जिसके स्वीकृति मानदंड चिह्नित करते हैं कि कहाँ रुकना है।
- [सेकंड-सिस्टम इफ़ेक्ट](../सेकंड-सिस्टम-इफ़ेक्ट/): Brooks का अवलोकन कि एक दूसरा सिस्टम हर टाले विचार से अतिभारित होने की प्रवृत्ति रखता है, एक पूरे product के पैमाने पर gold plating।

## संदर्भ और आगे पढ़ने के लिए

- Steve McConnell, *Rapid Development: Taming Wild Software Schedules*, Microsoft Press, 1996। क्लासिक ग़लतियों में developer gold-plating और requirements gold-plating सूचीबद्ध करता है।
- Project Management Institute, *A Guide to the Project Management Body of Knowledge (PMBOK Guide)*, Project Management Institute। दायरा प्रबंधन के लिए मानक संदर्भ, जिसके विरुद्ध gold plating को आँका जाता है।
- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999। “you aren't gonna need it” अनुशासन का स्रोत।
- Martin Fowler, “Yagni”, martinfowler.com, 2015। अनावश्यक features बनाने, देरी, और ढोने की लागतों में अंतर करता है। <https://martinfowler.com/bliki/Yagni.html>
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, वर्षगाँठ संस्करण, Addison-Wesley, 1995।
- Eric Ries, *The Lean Startup*, Crown Business, 2011। यह सीखने के लिए आवश्यक न्यूनतम बनाना कि ग्राहक क्या चाहते हैं।
- Wikipedia, “Gold plating (project management)”। <https://en.wikipedia.org/wiki/Gold_plating_(project_management)>
- Wikipedia, “Scope creep”। <https://en.wikipedia.org/wiki/Scope_creep>
- Wikipedia, “Feature creep”। <https://en.wikipedia.org/wiki/Feature_creep>
