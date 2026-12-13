---
title: गोल्डन हैमर
slug: गोल्डन-हैमर
category: anti-patterns
kind: anti-pattern
summary: एक परिचित उपकरण या तकनीक हर समस्या पर लागू की जाती है, चाहे वह फ़िट हो या नहीं, क्योंकि टीम इसे अच्छी तरह जानती है और पहले इसके साथ सफल रही है।
aliases:
  - सुनहरा हथौड़ा
  - उपकरण का नियम
  - मास्लो का हथौड़ा
  - Golden Hammer
  - Law of the instrument
  - Maslow's hammer
tags:
  - technology-choice
  - cognitive-bias
  - architecture
  - team-practices
related:
  - नॉट-इन्वेंटेड-हियर
  - कार्गो-कल्ट-प्रोग्रामिंग
  - वेंडर-लॉक-इन
  - पहिये-का-पुनराविष्कार
  - इनर-प्लेटफ़ॉर्म-इफ़ेक्ट
  - बोट-एंकर
  - स्पाइक
  - आर्किटेक्चर-डिसीज़न-रिकॉर्ड
---
# गोल्डन हैमर

## सारांश

सुनहरा हथौड़ा वह उपकरण है जिसकी ओर एक टीम हाथ बढ़ाती है चाहे काम कुछ भी हो। इसने एक बार शानदार काम किया, हर कोई इसे जानता है, और इसलिए यह हर नई समस्या का उत्तर बन जाता है: relational database जो एक queue, एक cache, और एक search engine के रूप में भी काम करता है; एक static page के लिए उपयोग किया framework; एक file format को parse करने के लिए उपयोग किया regular expression। उपकरण आमतौर पर अच्छा है। anti-pattern उस प्रतिवर्त में है, जो यह प्रश्न छोड़ देता है “इस समस्या को क्या चाहिए?”

## अन्य नाम

यह विचार software से पहले का है। Abraham Kaplan ने इसे *The Conduct of Inquiry* (1964) में “उपकरण का नियम” (the law of the instrument) कहा, और Abraham Maslow ने इसे *The Psychology of Science* (1966) में इसका सबसे उद्धृत रूप दिया: “यह लुभावना है, अगर आपके पास एकमात्र उपकरण एक हथौड़ा है, हर चीज़ को ऐसे मानना जैसे वह एक कील हो।” यही कारण है कि आप “मास्लो का हथौड़ा” (Maslow's hammer) भी सुनते हैं। Brown और अन्य ने *AntiPatterns* (1998) में Golden Hammer नाम को software anti-pattern शब्दावली में लाया। अंतर्निहित [cognitive bias](https://en.wikipedia.org/wiki/Cognitive_bias) Wikipedia पर [law of the instrument](https://en.wikipedia.org/wiki/Law_of_the_instrument) के तहत वर्णित है।

## लक्षण

- **अलग प्रश्नों का एक ही उत्तर।** हर डिज़ाइन चर्चा एक ही तकनीक पर समाप्त होती है, और विकल्प लिखे भी नहीं जाते, मूल्यांकन तो दूर।
- **उपकरण में फ़िट होने के लिए मोड़ी गई आवश्यकताएँ।** “हम उस query का समर्थन नहीं कर सकते, database इसे अच्छी तरह नहीं करता” जब आवश्यकता वैध है और अन्य उपकरण इसे आसानी से संभालते हैं।
- **वीरतापूर्ण workarounds।** उपकरण से कुछ ऐसा कराने के लिए बड़ी मात्रा में कोड मौजूद है जिसके लिए यह डिज़ाइन नहीं किया गया: एक relational table के ऊपर एक हाथ से बना job scheduler, `LIKE` queries से बना एक search engine, build-tool configuration में encoded एक state machine।
- **गहरी और संकीर्ण विशेषज्ञता।** टीम एक product को बेहद अच्छी तरह जानती है और किसी और चीज़ से कम परिचित है। भर्ती उस product के नाम से screen करती है।
- **vendor या framework पहचान।** टीम ख़ुद को अपने उपकरण से वर्णित करती है (“हम एक Kafka दुकान हैं”) इसके बजाय कि यह कौन सी समस्याएँ हल करती है।
- **किनारों पर प्रदर्शन और सटीकता समस्याएँ।** उपकरण सामान्य मामले के लिए काम करता है और उन मामलों के लिए बुरी तरह विफल होता है जिन्हें संभालने के लिए यह कभी नहीं बना था।

## कारण

- **पिछली सफलता।** एक उपकरण जिसने एक कठिन समस्या हल की भरोसा अर्जित करता है, और भरोसा आदत में बदल जाता है। Brown और अन्य ठीक इसी की ओर इशारा करते हैं: एक टीम जिसने एक तकनीक में भारी निवेश किया और इसमें निपुण हो गई इसे हर जगह लागू करती है।
- **डूबा निवेश।** licenses, प्रशिक्षण, और आंतरिक tooling परिचित उपकरण को मुफ़्त और कुछ और को महँगा महसूस कराते हैं। यह [sunk cost](https://en.wikipedia.org/wiki/Sunk_cost) भ्रांति से ओवरलैप करता है।
- **आराम और पहचान।** एक नया उपकरण सीखने का मतलब है फिर से शुरुआती होना, सहकर्मियों के सामने।
- **संगठनात्मक प्रोत्साहन।** अपने platform के अपनाने पर मापी गई एक platform टीम इसे हर उपयोग मामले के लिए धकेलेगी।
- **परिचय की कमी।** अगर आपने कभी एक column store, एक message broker, या एक parser generator नहीं देखा, तो आप उस समस्या को नहीं पहचान सकते जिसे यह हल करता है।
- **विपणन और प्रचार।** एक उपकरण जो फ़ैशनेबल है किसी के इसके फ़िट की जाँच करने से पहले default बन जाता है, जो [कार्गो कल्ट प्रोग्रामिंग](../कार्गो-कल्ट-प्रोग्रामिंग/) में बदल जाता है।

## परिणाम

- **आकस्मिक जटिलता।** एक उपकरण से वह कराने वाला कोड जिसके लिए यह नहीं बना सही उपकरण उपयोग करने वाले कोड से बड़ा, धीमा, और अधिक नाज़ुक है।
- **छिपे सटीकता bugs।** उपकरण उन मामलों को संभालता है जिनकी इसके डिज़ाइनरों ने कल्पना की। आपके किनारे के मामले उनके बाहर आते हैं, अक्सर चुपचाप।
- **Lock-in।** आप एक product से जितनी अधिक समस्याएँ हल करते हैं, इसे बदलना उतना ही कठिन होता है, जो [वेंडर लॉक-इन](../वेंडर-लॉक-इन/) की ओर ले जाता है।
- **स्थिर कौशल।** टीम का ज्ञान संकीर्ण होता है, जो अगली समस्या को भी एक कील जैसा दिखाता है।
- **चूके सरल समाधान।** कभी-कभी सही उपकरण कोई उपकरण नहीं होता: एक सादा function, एक file, एक cron job।

सुनहरे हथौड़े को दो पड़ोसियों से भ्रमित करना आसान है। [नॉट इन्वेंटेड हियर](../नॉट-इन्वेंटेड-हियर/) अपना बनाने के पक्ष में बाहरी उपकरणों को अस्वीकार करता है; सुनहरा हथौड़ा उसके पक्ष में बाहरी उपकरणों को अस्वीकार करता है जो आपके पास पहले से है। वे अक्सर सह-अस्तित्व में होते हैं, क्योंकि आंतरिक उपकरण हथौड़ा बन जाता है। [पहिये का पुनराविष्कार](../पहिये-का-पुनराविष्कार/) कुछ ऐसा बनाता है जो पहले से मौजूद है; एक सुनहरा हथौड़ा अक्सर आपको ग़लत उपकरण के ऊपर पहिए फिर से आविष्कार करने को मजबूर करता है, जैसा उदाहरण दिखाता है।

## उदाहरण

एक टीम की regular expressions के लिए प्रतिष्ठा है। वे उनसे input सत्यापित करते हैं, उनसे अनुरोध route करते हैं, और उनसे logs से data निकालते हैं, अधिकतर सफलतापूर्वक। इसलिए जब finance एक CSV export से एक थोक order import माँगता है, तो regular expressions स्पष्ट चुनाव हैं।

```typescript
export interface ImportedOrder {
  customer: string;
  sku: string;
  quantity: number;
  unitPriceCents: number;
  orderDate: string;
}

const HEADER = "customer,sku,quantity,unit_price,order_date";
const LINE = /^([^,]*),([A-Z0-9-]+),(\d+),(\d+)\.(\d{2}),(\d{4}-\d{2}-\d{2})$/;

export function importOrders(csv: string): ImportedOrder[] {
  const [header, ...lines] = csv.split("\n");
  if (header.trim() !== HEADER) throw new Error("Unexpected header");

  return lines.filter((line) => line.trim() !== "").map((line, i) => {
    const m = LINE.exec(line);
    if (!m) throw new Error(`Line ${i + 2} is malformed: ${line}`);
    return {
      customer: m[1],
      sku: m[2],
      quantity: Number(m[3]),
      unitPriceCents: Number(m[4]) * 100 + Number(m[5]),
      orderDate: m[6],
    };
  });
}
```

यह टीम द्वारा लिखा हर परीक्षण पास करता है। फिर वास्तविक exports आते हैं:

- **`"Smith, Jane",MUG-01,2,15.00,2026-03-01`**: एक अल्पविराम वाला एक quoted field, जिसकी CSV format अनुमति देता है। पंक्ति अस्वीकृत होती है।
- **Windows पंक्ति अंत।** हर पंक्ति `\r` में समाप्त होती है, इसलिए अंतिम तारीख़ समूह कभी मेल नहीं खाता।
- **`"Acme ""Wholesale"" Ltd"`**: एक quoted field के अंदर एक escaped quote। यह मेल खाता है, और ग्राहक नाम quote अक्षरों के साथ संग्रहीत होता है।
- **दो पंक्तियों में फैला एक quoted मान**, जो भी वैध CSV है। import एक record को दो टूटी पंक्तियों में बाँटता है।
- **`2026-02-30`**: तारीख़ pattern से पूरी तरह मेल खाता है और एक तारीख़ नहीं है।

हर विफलता को एक पैच मिलता है, और pattern escapes की एक अपठनीय पंक्ति में बढ़ता है जो अभी भी मामले चूकती है। वास्तविक समस्या यह है कि quoting वाले CSV का एक व्याकरण है, [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180) में प्रलेखित, और quoted, बहु-पंक्ति fields वाला एक व्याकरण एक parser चाहता है, एक पंक्ति-दर-पंक्ति pattern नहीं। regular expressions के साथ टीम का वास्तविक कौशल ही कारण है कि उन्होंने ध्यान नहीं दिया।

## रीफ़ैक्टर किया गया समाधान

इलाज हथौड़े पर प्रतिबंध लगाना नहीं है। यह समस्या और उपकरण के बीच एक छोटा, ईमानदार चरण रखना है: समस्या का वर्णन करें, दो या तीन उम्मीदवार दृष्टिकोण सूचीबद्ध करें, और चुनें। एक विनिर्देश वाले file format के लिए, उम्मीदवार एक अच्छी तरह परीक्षित CSV library या एक छोटा parser है जो विनिर्देश का अनुसरण करता है। कोई भी एक regular expression से बेहतर है। यहाँ एक संक्षिप्त parser है, ताकि उदाहरण आत्मनिर्भर रहे, domain सत्यापन को parsing से अलग रखते हुए।

```typescript
// RFC 4180 style: quoted fields, escaped quotes, CRLF or LF, embedded newlines.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === "") {
      quoted = true;
    } else if (ch === ",") {
      row.push(field); field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) { row.push(field); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && r[0] === ""));
}

function parseCents(value: string): number {
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value.trim()); // a regex is the right tool here
  if (!m) throw new Error(`Invalid price: ${value}`);
  return Number(m[1]) * 100 + Number((m[2] ?? "0").padEnd(2, "0"));
}

function parseIsoDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error(`Invalid date: ${value}`);
  }
  return value;
}

export function importOrders(csv: string): ImportedOrder[] {
  const [header, ...records] = parseCsv(csv);
  if (header?.join(",") !== HEADER) throw new Error("Unexpected header");

  return records.map(([customer, sku, quantity, price, date], i) => {
    if (date === undefined) throw new Error(`Record ${i + 1} has too few fields`);
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty <= 0) throw new Error(`Record ${i + 1}: bad quantity`);
    return { customer, sku, quantity: qty, unitPriceCents: parseCents(price), orderDate: parseIsoDate(date) };
  });
}

// Usage
const sample = 'customer,sku,quantity,unit_price,order_date\r\n"Smith, Jane",MUG-01,2,15.00,2026-03-01\r\n';
console.assert(importOrders(sample)[0].customer === "Smith, Jane");
```

ध्यान दें कि एक regular expression बचता है, `parseCents` के अंदर, जहाँ input वास्तव में एक सरल नियमित pattern है। सुनहरे हथौड़े से बचने का मतलब एक अच्छे उपकरण को छोड़ना नहीं है; इसका मतलब इसे वहाँ उपयोग करना है जहाँ यह फ़िट होता है। तारीख़ सत्यापन date API में चला गया, जो जानता है कि फ़रवरी में 30वाँ दिन नहीं है। हर उपकरण वह करता है जिसमें यह अच्छा है।

architecture स्तर पर, वही अनुशासन ऐसा दिखता है:

1. **समाधान से पहले समस्या लिखें।** पहुँच patterns, संगति ज़रूरतें, मात्राएँ, विफलता मोड क्या हैं?
2. **कम से कम दो विकल्पों का नाम दें,** “जो हमारे पास है उसका उपयोग करें” और “कुछ भी उपयोग न करें” सहित। चुनाव और अस्वीकृत विकल्पों को एक [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/) में दर्ज करें।
3. **एक समय-सीमित [स्पाइक](../स्पाइक/) चलाएँ** जब अपरिचित विकल्प आशाजनक दिखे, ताकि निर्णय आराम के बजाय साक्ष्य पर टिके।
4. **टीम के परिचय को व्यापक करें।** reading groups, टीमों के बीच rotation, और छोटे आंतरिक प्रयोग अगली अपरिचित समस्या को पहचानने योग्य बनाते हैं।
5. **थोड़ी विविधता स्वीकार करें, अराजकता नहीं।** [पॉलीग्लॉट पर्सिस्टेंस](../पॉलीग्लॉट-पर्सिस्टेंस/) “अलग ज़रूरतों के लिए अलग stores” का जानबूझकर संस्करण है। विपरीत विफलता, हर समस्या के लिए एक नया उपकरण, अपनी परिचालन लागत वहन करती है।

## कब उपयोग करें

एक परिचित उपकरण पर मानकीकरण अक्सर सही निर्णय है, जब तक यह एक निर्णय है:

- **सीमित परिचालन क्षमता वाली छोटी टीमें।** एक डेटाबेस को अच्छी तरह चलाना चार को बुरी तरह चलाने से बेहतर है। एक उबाऊ, अच्छी तरह समझा स्टैक एक वास्तविक लाभ है।
- **जब फ़िट काफ़ी अच्छा है और अंतर छोटा है।** अगर परिचित उपकरण 95 प्रतिशत ज़रूरत को साफ़-सुथरे ढंग से संभालता है और शेष 5 प्रतिशत संभालना सस्ता है, तो बदलना शायद ही कभी लायक है।
- **प्रोटोटाइप और स्पाइक।** जल्दी सीखने के लिए जो आप जानते हैं उसका उपयोग करें; अगर प्रोटोटाइप बचता है तो चुनाव पर फिर से विचार करें।
- **जानबूझकर प्लेटफ़ॉर्म मानकीकरण।** एक संगठन परिचालन बोझ घटाने के लिए समर्थित तकनीकों की एक छोटी सूची चुन सकता है, एक स्पष्ट अपवाद प्रक्रिया के साथ।

## कब उपयोग न करें

- **जब आप उपकरण को फ़िट करने के लिए workaround कोड लिख रहे हैं।** वह कोड हथौड़े की लागत है, और यह बढ़ता है।
- **जब समस्या का एक प्रसिद्ध विशिष्ट समाधान है।** parsing, search, scheduling, समय क्षेत्र, cryptography, और पैसे का अंकगणित सभी ऐसे क्षेत्र हैं जहाँ सही उपकरण मौजूद है और ग़लत वाला सूक्ष्म रूप से विफल होता है।
- **जब किनारों पर सटीकता विफलताएँ दिखती हैं।** एक क्षेत्र में दोहराते किनारे-मामले bugs का आमतौर पर मतलब है कि उपकरण समस्या को model नहीं करता।
- **जब उपकरण की सीमाएँ product को आकार देती हैं।** अगर आप उपकरण के कारण उचित आवश्यकताओं को ना कह रहे हैं, तो उपकरण product निर्णय ले रहा है।
- **जब चुनाव पर कभी चर्चा नहीं हुई।** अगर कोई नहीं समझा सकता कि यह उपकरण इस समस्या में क्यों फ़िट होता है, तो यह एक प्रतिवर्त है, एक निर्णय नहीं।

## संबंधित पैटर्न

- [नॉट इन्वेंटेड हियर](../नॉट-इन्वेंटेड-हियर/): अपना बनाने के पक्ष में बाहरी समाधानों को अस्वीकार करना; अक्सर एक सुनहरे हथौड़े को खिलाता है।
- [कार्गो कल्ट प्रोग्रामिंग](../कार्गो-कल्ट-प्रोग्रामिंग/): यह समझे बिना उपकरण और अनुष्ठान अपनाना कि वे क्यों काम करते हैं।
- [वेंडर लॉक-इन](../वेंडर-लॉक-इन/): वह निर्भरता जो एक product के हर चीज़ के लिए उपयोग होने पर गहरी होती है।
- [पहिये का पुनराविष्कार](../पहिये-का-पुनराविष्कार/): वह workaround कोड जो एक सुनहरा हथौड़ा आपको लिखने को मजबूर करता है।
- [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/): परिचित उपकरण के अंदर एक platform की एक ख़राब प्रति बनाना।
- [बोट एंकर](../बोट-एंकर/): बेकार होने के बावजूद अपनाया और रखा एक उपकरण; एक सुनहरा हथौड़ा बहुत अधिक उपयोग होता है, एक boat anchor बिल्कुल नहीं।
- [स्पाइक](../स्पाइक/): निर्णय लेने से पहले एक अपरिचित विकल्प का मूल्यांकन करने का एक सस्ता तरीका।
- [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/): विचार किए विकल्पों को दर्ज करता है, जो निर्णयों को ईमानदार रखता है।

## संदर्भ और आगे पढ़ने के लिए

- William J. Brown, Raphael C. Malveau, Hays W. McCormick III, और Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998। Golden Hammer का software anti-pattern वर्णन। <https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Abraham H. Maslow, *The Psychology of Science: A Reconnaissance*, Harper & Row, 1966। हथौड़ा और कील पंक्ति का स्रोत।
- Abraham Kaplan, *The Conduct of Inquiry: Methodology for Behavioral Science*, Chandler, 1964। पहले का “उपकरण का नियम”।
- Y. Shafranovich, “Common Format and MIME Type for Comma-Separated Values (CSV) Files”, RFC 4180, 2005। <https://www.rfc-editor.org/rfc/rfc4180>
- Michael T. Nygard, “Documenting Architecture Decisions”, Cognitect blog, 2011। architecture decision records के लिए मूल प्रस्ताव।
- Neal Ford, Mark Richards, Pramod Sadalage, और Zhamak Dehghani, *Software Architecture: The Hard Parts*, O'Reilly, 2021। मूल architectural कौशल के रूप में trade-off विश्लेषण।
- Martin Fowler, “Polyglot Persistence”, martinfowler.com, 2011। <https://martinfowler.com/bliki/PolyglotPersistence.html>
- Wikipedia, “Law of the instrument”। <https://en.wikipedia.org/wiki/Law_of_the_instrument>
