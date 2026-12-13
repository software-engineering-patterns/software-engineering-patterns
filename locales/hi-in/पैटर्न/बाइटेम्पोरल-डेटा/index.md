---
title: बाइटेम्पोरल डेटा
slug: बाइटेम्पोरल-डेटा
category: data
kind: pattern
summary: हर तथ्य के लिए दो स्वतंत्र समयरेखाएँ दर्ज करें, वह दुनिया में कब सत्य था और सिस्टम ने उसे कब जाना, ताकि आप पहले के विश्वास को खोए बिना अतीत को सुधार सकें।
aliases:
  - बाइटेम्पोरल डेटा
  - द्वि-कालिक डेटा
  - बाइटेम्पोरल इतिहास
  - बाइटेम्पोरल मॉडलिंग
  - Bitemporal Data
  - Bitemporal History
  - Bitemporal Modeling
  - Valid Time and Transaction Time
tags:
  - databases
  - history
  - auditing
  - finance
related:
  - टेम्पोरल-टेबल
  - स्लोली-चेंजिंग-डाइमेंशन
  - इवेंट-सोर्सिंग
  - ऑडिट-ट्रेल
  - सॉफ़्ट-डिलीट
  - अपरिवर्तनीय-ऑब्जेक्ट
  - वर्ज़न्ड-वैल्यू
---
# बाइटेम्पोरल डेटा

## सारांश

bitemporal डेटा हर तथ्य को दो समय अवधियों के साथ संग्रहीत करता है। valid time बताता है कि तथ्य व्यावसायिक दुनिया में कब सत्य था। transaction time (जिसे record time या system time भी कहते हैं) बताता है कि डेटाबेस ने वह विश्वास कब रखा। सुधार और पूर्वव्यापी बदलाव कभी कुछ अधिलेखित नहीं करते: वे पुराने विश्वास को transaction time में बंद करते हैं और एक नया जोड़ते हैं। यह आपको “1 मार्च को क्या सत्य था?” और “15 मार्च को हमने क्या सोचा कि 1 मार्च को क्या सत्य था?” दोनों का उत्तर देने देता है, जो ठीक वह प्रश्न है जो auditors, नियामक, और payroll सिस्टम पूछते हैं।

## अन्य नाम

बाइटेम्पोरल इतिहास (bitemporal history), बाइटेम्पोरल मॉडलिंग (bitemporal modeling), वैध समय और लेनदेन समय (valid time and transaction time)। SQL:2011 दो अक्षों को application time और system time कहता है।

## उद्देश्य

एक सिस्टम को देर से आई, पूर्वव्यापी, और सुधारात्मक जानकारी स्वीकार करने दें जबकि उसके ज्ञान की हर पिछली स्थिति संरक्षित रहे, ताकि किसी भी पिछले निर्णय को उस डेटा से समझाया जा सके जो उसके लिए जाने के समय उपलब्ध था।

## समस्या

एक payroll सिस्टम हर कर्मचारी का मासिक वेतन संग्रहीत करता है। Dana 1 जनवरी से $5,000 कमाती है। 28 फ़रवरी को, payroll चलता है और उसे फ़रवरी के लिए $5,000 देता है। 20 मार्च को, उसके manager की स्वीकृति अंततः मानव संसाधन (HR) तक पहुँचती है: Dana की $5,500 तक की वृद्धि 1 फ़रवरी से प्रभावी थी। HR इसे दर्ज करता है।

अब देखें कि अलग-अलग लोगों को क्या चाहिए। मार्च payroll को $5,500 देना होगा, साथ में फ़रवरी के लिए $500 का बकाया वेतन। उस बकाया वेतन की गणना करने के लिए, सिस्टम को जानना होगा कि Dana का फ़रवरी वेतन वास्तव में क्या था ($5,500, जैसा अब हम जानते हैं) और फ़रवरी का भुगतान करते समय क्या उपयोग हुआ ($5,000, जैसा हम तब जानते थे)। जून में, Dana अपनी फ़रवरी payslip पर विवाद करती है। support को payslip को ठीक वैसे ही पुनः उत्पन्न करना होगा जैसे वह उत्पन्न हुई थी, 28 फ़रवरी को डेटा जैसा था उससे। और अगले वर्ष एक audit में, कोई पूछेगा कि फ़रवरी की ledger प्रविष्टि बाद में क्यों समायोजित की गई।

एक एकल-समयरेखा डिज़ाइन के साथ, आप किसी भी रास्ते जाएँ कुछ खोते हैं। अगर HR की प्रविष्टि फ़रवरी को अधिलेखित करती है, तो फ़रवरी payslip अब पुनः उत्पन्न नहीं की जा सकती और बकाया वेतन गणना के पास तुलना के लिए कोई “पहले” नहीं। अगर HR की प्रविष्टि एक [टेम्पोरल टेबल](../टेम्पोरल-टेबल/) में 20 मार्च दिनांकित है, तो इतिहास दिखाता है कि record 20 मार्च को बदला, लेकिन वेतन मार्च में शुरू होता दिखता है, और पूर्वव्यापी फ़रवरी खो जाती है। अगर प्रविष्टि बस 1 फ़रवरी दिनांकित है और पुरानी पंक्ति अधिलेखित, तो आप सत्य जानते हैं लेकिन यह नहीं कि आप पहले कुछ और मानते थे।

## संदर्भ और प्रभावी कारक

- **दुनिया और डेटाबेस समय में असहमत हैं।** बदलाव अक्सर देर से (एक पिछली तारीख़ का अनुबंध), जल्दी (अगले महीने के लिए निर्धारित एक मूल्य बदलाव), या ग़लत तरीक़े से और फिर सुधारे हुए दर्ज होते हैं।
- **निर्णय पुनः उत्पन्न करने योग्य होने चाहिए।** invoices, payslips, जोखिम रिपोर्टें, और नियामक filings केवल उस समय उपलब्ध डेटा का उपयोग करके समझाने योग्य होनी चाहिए।
- **सुधारों को प्रमाण नष्ट नहीं करना चाहिए।** एक त्रुटि ठीक करना इस तथ्य को नहीं मिटाना चाहिए कि त्रुटि मौजूद थी और उस पर कार्रवाई हुई।
- **queries कठिन होती हैं।** प्रति पंक्ति दो अवधियों का मतलब है कि हर read को दोनों अक्षों पर एक बिंदु (या सीमा) चुनना होगा।
- **writes कठिन होते हैं।** एक अकेला सुधार मौजूदा पंक्तियों को कई टुकड़ों में विभाजित कर सकता है।
- **अधिकांश लोग एक समयरेखा में सोचते हैं।** डेवलपरों और उपयोगकर्ताओं को स्पष्ट शब्दावली चाहिए वरना मॉडल bugs का एक स्रोत बनता है।

## समाधान

हर पंक्ति को चार timestamps दें, जो दो अर्ध-खुले अंतराल बनाते हैं:

- **Valid time** `[validFrom, validTo)`: वह अवधि जिसके दौरान तथ्य वास्तविक दुनिया में लागू होता है। व्यावसायिक उपयोगकर्ता इसे चुनते हैं।
- **Transaction time** `[recordedFrom, recordedTo)`: वह अवधि जिसके दौरान डेटाबेस ने इस पंक्ति का दावा किया। सिस्टम इसे अपनी घड़ी से सेट करता है, और एक खुला अंत मतलब “अभी भी माना जाता है”।

पंक्तियाँ कभी जगह पर अपडेट नहीं होतीं सिवाय उनके transaction time को बंद करने के। किसी valid-time सीमा के लिए एक बदलाव दर्ज करने के लिए, सिस्टम:

1. वर्तमान में मानी जाने वाली पंक्तियाँ (खुला transaction time) ढूँढता है जिनका valid time नई सीमा के साथ ओवरलैप करता है।
2. उनके transaction time को “अभी” पर बंद करता है।
3. अभी से शुरू होने वाले transaction time के साथ, उनके valid time के वे हिस्से फिर से डालता है जिन्हें नया तथ्य कवर नहीं करता, उनके पुराने मानों के साथ।
4. नए तथ्य को उसकी valid-time सीमा के लिए डालता है, अभी से शुरू होने वाले transaction time के साथ।

reads दोनों निर्देशांक निर्दिष्ट करते हैं। “valid time V पर, transaction time K पर जैसा ज्ञात था” वह पंक्ति चुनता है जिसके valid अंतराल में V है और जिसके transaction अंतराल में K है। सामान्य शॉर्टकट हैं “वर्तमान ज्ञान” (K = अभी) और “जैसा रिपोर्ट किया गया था” (K = वह समय जब एक रिपोर्ट चली)।

प्रतिभागी हैं:

- **Bitemporal record**: तथ्य साथ में उसके दो अंतराल।
- **लेखक**: विभाजित-और-बंद करें एल्गोरिद्म के ज़रिए बदलाव और सुधार लागू करता है, कभी अधिलेखित करके नहीं।
- **घड़ी**: transaction time का स्रोत, सिस्टम के स्वामित्व में, कभी कॉलरों के नहीं।
- **Query परत**: valid time और known-at time द्वारा parameterized reads उजागर करती है।

इसकी तुलना इसके पड़ोसियों से करें। एक [टेम्पोरल टेबल](../टेम्पोरल-टेबल/) आपको केवल transaction time देती है, डेटाबेस द्वारा बनाए रखा। एक Type 2 [स्लोली चेंजिंग डाइमेंशन](../स्लोली-चेंजिंग-डाइमेंशन/) आमतौर पर एक warehouse में आपको केवल valid time (प्रभावी तारीख़ें) देता है, और सुधारों को सुधारों के रूप में दर्ज किए बिना अधिलेखित या जोड़ता है। [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) transaction time स्वाभाविक रूप से दर्ज करता है (इवेंट का append समय) और इवेंट payload में एक “प्रभावी तारीख़” के रूप में valid time ले जा सकता है, जो इसे bitemporal projections के लिए एक अच्छी नींव बनाता है।

## संरचना

```mermaid
flowchart TB
    subgraph K1["Known Jan 1 to Mar 20 (closed)"]
        A["Salary 5,000<br/>valid Jan 1 to forever"]
    end
    subgraph K2["Known from Mar 20 (current)"]
        B["Salary 5,000<br/>valid Jan 1 to Feb 1"]
        C["Salary 5,500<br/>valid Feb 1 to forever"]
    end
    Q1["Query: valid Feb 15, known Feb 28"] --> A
    Q2["Query: valid Feb 15, known now"] --> C
```

20 मार्च से पहले सिस्टम एक विश्वास रखता है, पंक्ति A। 20 मार्च को पूर्वव्यापी वृद्धि A को transaction time में बंद करती है और उसे दो पंक्तियों से बदलती है: B, A की वैधता का वह हिस्सा रखती है जिसे वृद्धि नहीं छूती, और C, 1 फ़रवरी से वृद्धि दर्ज करती है। 28 फ़रवरी को जैसा ज्ञात था उस फ़रवरी के बारे में एक query अभी भी A पाती है और $5,000 लौटाती है। वर्तमान ज्ञान के साथ पूछा गया वही प्रश्न C पाता है और $5,500 लौटाता है। उन दो उत्तरों के बीच का अंतर बकाया वेतन है।

## उदाहरण

यह in-memory भंडार एल्गोरिद्म स्पष्ट रूप से दिखाता है। एक production सिस्टम वही तर्क चार columns वाली एक table के विरुद्ध SQL में रखेगा, या मूल bitemporal समर्थन वाला एक डेटाबेस उपयोग करेगा। valid time कैलेंडर तारीख़ों को `YYYY-MM-DD` strings के रूप में उपयोग करता है, जो strings के रूप में सही तुलना करती हैं। transaction time epoch से milliseconds उपयोग करता है।

```typescript
type BusinessDate = string; // "YYYY-MM-DD"
const END_OF_TIME: BusinessDate = "9999-12-31";

interface BitemporalRow<T> {
  key: string;
  value: T;
  validFrom: BusinessDate;
  validTo: BusinessDate;   // exclusive
  recordedFrom: number;
  recordedTo: number;      // exclusive; Infinity while still believed
}

export class BitemporalStore<T> {
  private rows: BitemporalRow<T>[] = [];

  constructor(private readonly clock: () => number = Date.now) {}

  /** Assert that `value` holds for `key` during [validFrom, validTo). */
  assert(key: string, value: T, validFrom: BusinessDate, validTo: BusinessDate = END_OF_TIME): void {
    if (validFrom >= validTo) throw new Error("validFrom must be before validTo");
    const now = this.clock();
    const overlapping = this.rows.filter(
      (r) => r.key === key && r.recordedTo === Infinity && r.validFrom < validTo && validFrom < r.validTo,
    );

    const additions: BitemporalRow<T>[] = [];
    for (const old of overlapping) {
      old.recordedTo = now; // we no longer believe this row as a whole
      if (old.validFrom < validFrom) {
        additions.push({ ...old, validTo: validFrom, recordedFrom: now, recordedTo: Infinity });
      }
      if (validTo < old.validTo) {
        additions.push({ ...old, validFrom: validTo, recordedFrom: now, recordedTo: Infinity });
      }
    }
    additions.push({ key, value, validFrom, validTo, recordedFrom: now, recordedTo: Infinity });
    this.rows.push(...additions);
  }

  /** What was true at `validAt`, according to what we knew at `knownAt`. */
  get(key: string, validAt: BusinessDate, knownAt: number = this.clock()): T | undefined {
    return this.rows.find(
      (r) =>
        r.key === key &&
        r.validFrom <= validAt && validAt < r.validTo &&
        r.recordedFrom <= knownAt && knownAt < r.recordedTo,
    )?.value;
  }

  /** Full audit history for a key, oldest belief first. */
  history(key: string): readonly BitemporalRow<T>[] {
    return this.rows
      .filter((r) => r.key === key)
      .sort((a, b) => a.recordedFrom - b.recordedFrom || a.validFrom.localeCompare(b.validFrom));
  }
}
```

अब payroll परिदृश्य। एक नियंत्रणीय घड़ी वास्तविक समय के बीतने का स्थान लेती है।

```typescript
interface Salary { monthlyCents: number; currency: "USD" }

let now = Date.parse("2026-01-01T09:00:00Z");
const salaries = new BitemporalStore<Salary>(() => now);

salaries.assert("emp-1042", { monthlyCents: 500_000, currency: "USD" }, "2026-01-01");

// February payroll runs; remember exactly when.
now = Date.parse("2026-02-28T18:00:00Z");
const februaryRunAt = now;
const paidForFebruary = salaries.get("emp-1042", "2026-02-15", februaryRunAt)!; // 5,000.00

// March 20: HR records a raise effective February 1.
now = Date.parse("2026-03-20T11:30:00Z");
salaries.assert("emp-1042", { monthlyCents: 550_000, currency: "USD" }, "2026-02-01");

function backPayCents(employeeId: string, month: BusinessDate, paidAt: number): number {
  const paid = salaries.get(employeeId, month, paidAt);
  const owed = salaries.get(employeeId, month); // current knowledge
  return (owed?.monthlyCents ?? 0) - (paid?.monthlyCents ?? 0);
}

console.log(paidForFebruary.monthlyCents);                          // 500000
console.log(salaries.get("emp-1042", "2026-02-15")?.monthlyCents);  // 550000
console.log(backPayCents("emp-1042", "2026-02-15", februaryRunAt)); // 50000
console.log(salaries.get("emp-1042", "2026-01-15")?.monthlyCents);  // 500000, January untouched
```

समस्या कथन के हर प्रश्न का एक सीधा उत्तर है। फ़रवरी payslip `knownAt` को run समय पर सेट करके query करके पुनः उत्पन्न की जा सकती है। बकाया वेतन दो queries के बीच का अंतर है जो केवल `knownAt` में भिन्न हैं। और `history` auditor को दिखाता है कि सिस्टम 20 मार्च तक एक बात मानता था और उसके बाद कुछ और।

## कब उपयोग करें

- पूर्वव्यापी बदलाव नियमित हैं: पिछली तारीख़ के अनुबंध, देर से आने वाले trades, सुधारे meter readings, बीमा policy endorsements।
- आपको पिछले outputs (statements, payslips, नियामक रिपोर्टें) को ठीक वैसे ही पुनः उत्पन्न करना होगा जैसे वे उत्पन्न हुए थे, अंतर्निहित डेटा सुधारे जाने के बाद भी।
- आपको समायोजनों की गणना करनी होगी, जैसे बकाया वेतन, premium वापसी, या पुनः कथित आँकड़े, “तब” और “अब” के ज्ञान के बीच के अंतर के रूप में।
- भविष्य-दिनांकित बदलाव पहले से दर्ज होते हैं, जैसे एक मूल्य जो अगले महीने प्रभावी होता है।
- नियामक या auditors चाहते हैं कि सुधार सुधारों के रूप में दिखें, मौन अधिलेखन के रूप में नहीं।

## कब उपयोग न करें

- बदलाव हमेशा दर्ज होने पर प्रभावी होते हैं। अकेला transaction time पर्याप्त है; एक [टेम्पोरल टेबल](../टेम्पोरल-टेबल/) उपयोग करें।
- आपको केवल विश्लेषण के लिए प्रभावी dating चाहिए, और सुधार दुर्लभ हैं और बस अधिलेखित कर सकते हैं। एक Type 2 [स्लोली चेंजिंग डाइमेंशन](../स्लोली-चेंजिंग-डाइमेंशन/) सरल है।
- आपको केवल जानना है कि किसने क्या और कब बदला। एक [ऑडिट ट्रेल](../ऑडिट-ट्रेल/) बनाने और query करने में सस्ता है।
- टीम अनुशासन में निवेश नहीं कर सकती: हर query को दोनों समय चुनने होंगे, और एक डिफ़ॉल्ट ग़लत करना विश्वसनीय लेकिन ग़लत उत्तर देता है।
- डेटा मात्रा अधिक है और updates बार-बार, और कोई वास्तव में “जैसा ज्ञात था” प्रश्न नहीं पूछता।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सुधार और पूर्वव्यापी बदलाव कभी जानकारी नष्ट नहीं करते | हर पंक्ति पर दो अंतराल queries और indexes को अधिक जटिल बनाते हैं |
| पिछले outputs ठीक-ठीक पुनः उत्पन्न करने योग्य हैं | writes को पंक्तियाँ सही ढंग से विभाजित और बंद करनी होंगी, जिसे सूक्ष्म रूप से ग़लत करना आसान है |
| समायोजन दो queries के अंतर के रूप में निकलते हैं | भंडारण हर सुधार के साथ बढ़ता है, केवल हर बदलाव के साथ नहीं |
| भविष्य-दिनांकित बदलाव प्रथम-श्रेणी हैं | डेवलपरों को दो प्रकार के समय के लिए प्रशिक्षण और साझा शब्दावली चाहिए |
| मज़बूत audit कहानी: सिस्टम के विश्वास स्वयं इतिहास हैं | मूल डेटाबेस समर्थन सीमित है; बहुत कुछ हाथ से बनाया जाता है |

केंद्रीय तनाव अभिव्यंजकता और रोज़मर्रा की सरलता के बीच है। bitemporal डेटा अतीत के बारे में किसी भी प्रश्न का उत्तर दे सकता है, सिस्टम की अपनी ग़लतियों के बारे में प्रश्नों सहित, लेकिन यह हर सरल प्रश्न (“Dana का वेतन क्या है?”) को दो निहित parameters ले जाने पर मजबूर करता है। सफल टीमें उस जटिलता को समझदार डिफ़ॉल्ट (वर्तमान valid time, वर्तमान ज्ञान) वाली एक छोटी, अच्छी तरह परखी query परत के पीछे छिपाती हैं और “जैसा ज्ञात था” parameter को केवल उन जगहों पर स्पष्ट करती हैं जिन्हें इसकी ज़रूरत है, जैसे रिपोर्ट पुनरुत्पादन और समायोजन गणनाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **अर्ध-खुले अंतराल उपयोग करें।** `[from, to)` आसन्न अवधियों को बिना ओवरलैप या अंतराल के मिलाता है, और “contains” को तुलनाओं की एक सरल जोड़ी बनाता है। अंतराल संबंधों के पूरे समूह के लिए [Allen's interval algebra](https://en.wikipedia.org/wiki/Allen%27s_interval_algebra) देखें।
- **transaction घड़ी के स्वामी बनें।** कॉलरों को कभी transaction time देने न दें। डेटाबेस का transaction timestamp उपयोग करें ताकि साथ लिखी सभी पंक्तियाँ एक क्षण साझा करें।
- **ओवरलैप के विरुद्ध बाधा लगाएँ।** वर्तमान ज्ञान के भीतर, एक key की ओवरलैप होते valid time वाली दो पंक्तियाँ नहीं होनी चाहिए। range types के साथ PostgreSQL exclusion बाधाएँ, या PostgreSQL 18 में जोड़ी गई `WITHOUT OVERLAPS` primary keys, एक अक्ष के लिए इसे लागू कर सकती हैं।
- **सामान्य query के लिए index करें।** अधिकांश reads वर्तमान ज्ञान उपयोग करते हैं, इसलिए खुले transaction अंत वाली पंक्तियों पर एक आंशिक index उन्हें तेज़ रखता है।
- **outputs के साथ ज्ञान समय संग्रहीत करें।** जब आप एक payslip या रिपोर्ट उत्पन्न करते हैं, तो उपयोग किया `knownAt` क्षण संग्रहीत करें। बाद में इसे पुनः उत्पन्न करना तब एक अकेली query है।
- **परिदृश्यों की tables से टेस्ट करें।** tests को grids के रूप में लिखें: इन समयों पर ये दावे दिए गए हों, तो (valid, known) पर query यह मान लौटाती है। बीच में पंक्तियों को विभाजित करने वाले सुधार वहाँ हैं जहाँ bugs रहते हैं।
- **स्रोत के रूप में event sourcing पर विचार करें।** एक प्रभावी तारीख़ वाले इवेंट्स पहले से दोनों समय ले जाते हैं, और bitemporal tables उनसे projections के रूप में फिर से बनाई जा सकती हैं।

## ज्ञात उपयोग

- आईबीएम Db2 SQL:2011 का अनुसरण करते हुए, एक system-time अवधि और एक business-time अवधि को जोड़ने वाली bitemporal tables का समर्थन करता है।
- एक्सटीडीबी bitemporal queries के इर्द-गिर्द डिज़ाइन किया एक डेटाबेस है, हर document पर valid time और system time के साथ।
- टेराडेटा Database valid time और transaction time दोनों वाली temporal tables का समर्थन करता है।
- बीमा policy प्रशासन, payroll, और trading सिस्टम आमतौर पर endorsements, पूर्वव्यापी वेतन बदलावों, और देर से trade bookings संभालने के लिए bitemporal मॉडल उपयोग करते हैं।

## संबंधित पैटर्न

- [टेम्पोरल टेबल](../टेम्पोरल-टेबल/): केवल transaction time, डेटाबेस द्वारा बनाए रखा; एक bitemporal मॉडल का आधा।
- [स्लोली चेंजिंग डाइमेंशन](../स्लोली-चेंजिंग-डाइमेंशन/): एक warehouse में प्रभावी तारीख़ों के साथ versioned dimension पंक्तियाँ, आमतौर पर एक समयरेखा।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): एक append-only log जो स्वाभाविक रूप से transaction time दर्ज करता है और इवेंट्स में valid time ले जा सकता है।
- [ऑडिट ट्रेल](../ऑडिट-ट्रेल/): दर्ज करता है कि किसने क्या किया, एक हल्का उत्तर जब “जैसा ज्ञात था” queries की ज़रूरत नहीं।
- [सॉफ़्ट डिलीट](../सॉफ़्ट-डिलीट/): केवल विलोपन चिह्नित करता है; एक bitemporal मॉडल में, एक विलोपन बस एक तथ्य है जो एक valid-time अवधि समाप्त करता है।
- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): bitemporal पंक्तियाँ अपनी transaction अवधि बंद करने के अलावा प्रभावी रूप से अपरिवर्तनीय हैं।
- [वर्ज़न्ड वैल्यू](../वर्ज़न्ड-वैल्यू/): वितरित भंडारों में तार्किक समय द्वारा versioning, एक एकल-अक्ष संबंधी।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, “Bitemporal History”, martinfowler.com, 2021। उदाहरणों के साथ एक स्पष्ट परिचय। <https://martinfowler.com/articles/bitemporal-history.html>
- Richard T. Snodgrass, *Developing Time-Oriented Database Applications in SQL*, Morgan Kaufmann, 2000। लेखक से मुफ़्त PDF। <https://www2.cs.arizona.edu/~rts/tdbbook.pdf>
- Tom Johnston और Randall Weis, *Managing Time in Relational Databases: How to Design, Update and Query Temporal Data*, Morgan Kaufmann, 2010।
- Tom Johnston, *Bitemporal Data: Theory and Practice*, Morgan Kaufmann, 2014।
- Krishna Kulkarni और Jan-Eike Michels, “Temporal features in SQL:2011”, *ACM SIGMOD Record*, खंड 41, अंक 3, 2012। <https://doi.org/10.1145/2380776.2380786>
- Martin Fowler, “Temporal Patterns”, martinfowler.com। <https://martinfowler.com/eaaDev/timeNarrative.html>
- XTDB दस्तावेज़ीकरण। <https://docs.xtdb.com/>
- Wikipedia, “Bitemporal modeling”। <https://en.wikipedia.org/wiki/Bitemporal_modeling>
- Wikipedia, “Valid time”। <https://en.wikipedia.org/wiki/Valid_time>
