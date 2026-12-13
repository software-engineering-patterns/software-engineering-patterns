---
title: अनुमानित सामान्यता
slug: अनुमानित-सामान्यता
category: code-smells
kind: code-smell
summary: किसी दिन उत्पन्न हो सकने वाली ज़रूरतों के लिए जोड़े गए hooks, अमूर्तन, parameters, और extension points, जो आज के कोड को पढ़ने और बदलने में कठिन बनाते हैं।
aliases:
  - अटकल आधारित सामान्यता
  - काल्पनिक सामान्यीकरण
  - Speculative Generality
tags:
  - refactoring
  - simplicity
  - yagni
  - dispensables
related:
  - आपको-इसकी-ज़रूरत-नहीं-पड़ेगी
  - आलसी-एलिमेंट
  - डेड-कोड
  - पदानुक्रम-को-समेटें
  - फ़ंक्शन-इनलाइन-करें
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - इनर-प्लेटफ़ॉर्म-इफ़ेक्ट
  - तीन-का-नियम
---
# अनुमानित सामान्यता

## सारांश

Speculative Generality एक ऐसे भविष्य के लिए बनाया गया लचीलापन है जो आया नहीं है: एक implementation वाली एक abstract class, एक plugin वाली एक plugin registry, एक options object जिसके options कोई पास नहीं करता, एक type parameter जो हमेशा एक ही type है। Martin Fowler और Kent Beck ने *Refactoring* (1999) में इस smell को नाम दिया, इसे वाक्यांश “ओह, मुझे लगता है हमें किसी दिन इस तरह का काम करने की क्षमता चाहिए होगी” से पहचानते हुए। सामान्यता की आज एक वास्तविक लागत है और केवल एक काल्पनिक लाभ, इसलिए सामान्य इलाज इसे हटाना और बाद में लचीलापन जोड़ना है, जब एक ठोस ज़रूरत आपको बताए कि इसे क्या आकार लेना चाहिए।

## लक्षण

- ठीक एक implementation वाला एक interface या abstract class, और नज़र में कोई test double या दूसरा implementation नहीं।
- factories, registries, और strategy lookups जो हमेशा एक ही object पर resolve होते हैं।
- parameters, options, या configuration keys जिन्हें हर caller एक ही मान के साथ पास करता है, या कभी पास नहीं करता।
- type parameters (`Exporter<TRecord, TOutput>`) जो types के ठीक एक set के साथ instantiate होते हैं।
- “hook” methods (`beforeSave`, `afterExport`) जिनका default implementation कुछ नहीं करता और जिन्हें कोई subclass override नहीं करता।
- functions या branches जिन्हें केवल unit परीक्षण call करते हैं। Fowler इसे अलग से इंगित करते हैं: जब कोड के एक टुकड़े के एकमात्र उपयोगकर्ता इसके परीक्षण मामले हैं, तो परीक्षणों और कोड को एक साथ हटाएँ।
- `GenericHandler`, `BaseManager`, `AbstractProcessorFactory` जैसे नाम उन चीज़ों के लिए जो एक ठोस चीज़ को संभालती, प्रबंधित, या संसाधित करती हैं।

## यह नुकसानदेह क्यों है

**यह सरल मामले को देखना कठिन बनाता है।** पाठकों को यह खोजने के लिए अमूर्तन की परतों से काम करना पड़ता है कि, व्यवहार में, एक path है। वास्तविक व्यवहार उस मशीनरी के पीछे छिपता है जो उस व्यवहार का समर्थन करने के लिए थी जो मौजूद नहीं है।

**आप हर बदलाव पर इसके लिए भुगतान करते हैं।** हर अप्रयुक्त विकल्प सही रखने के लिए एक branch है। हर extension point स्थिर रखने के लिए एक interface है। जब आवश्यकताएँ उस दिशा में बदलती हैं जिसकी किसी ने भविष्यवाणी नहीं की, जो अधिकांश समय होता है, तो वास्तविक बदलाव किए जाने से पहले अटकल वाली संरचना के आसपास काम करना या इसे गिराना पड़ता है।

**यह भविष्य का अनुमान लगाता है, और आमतौर पर ग़लत अनुमान लगाता है।** जिस बदलाव के अक्ष के लिए आपने तैयारी की (मान लीजिए, नए export formats) शायद ही कभी वह होता है जो आता है (एक नियामक एक अलग तिथि format और उचित escaping चाहता है)। Extreme Programming से [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/) सिद्धांत ठीक इसी की प्रतिक्रिया है: [YAGNI](https://en.wikipedia.org/wiki/You_aren%27t_gonna_need_it) पर Fowler का निबंध feature बनाने की लागत, अभी मायने रखने वाले features में देरी की लागत, और कोड ले जाने की लागत सूचीबद्ध करता है, और इंगित करता है कि एक सही अनुमान भी अक्सर बाद में बनाना सस्ता होता है।

**यह domain के बारे में गुमराह करता है।** एक exporter registry नए लोगों को बताती है कि सिस्टम कई formats का समर्थन करता है। कोई अंततः इस पर विश्वास करेगा और एक ऐसे path पर निर्माण करेगा जिसका किसी ने उपयोग नहीं किया।

**यह एक platform में बढ़ सकता है।** पर्याप्त आगे ले जाने पर, अटकल वाली configurability [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/) में बदल जाती है: उस भाषा या framework की एक घरेलू, बदतर प्रति जो आपके पास पहले से है।

## कारण

- **अच्छे इरादे और design प्रशिक्षण।** “interfaces पर program करें” या “विस्तार के लिए design करें” सिखाए गए developers इन नियमों को दूसरे मामले के मौजूद होने से पहले लागू करते हैं।
- **बदलाव का डर।** अगर कोड बदलना महँगा है (कोई परीक्षण नहीं, धीमी deployments, एक समीक्षा प्रक्रिया जो churn को दंडित करती है), लोग हर भविष्य के बदलाव को पहले से बनाने का प्रयास करते हैं। अच्छे परीक्षण और तेज़ delivery प्रलोभन कम करते हैं।
- **धुँधली आवश्यकताएँ।** एक योजना बैठक में “हम अन्य formats का समर्थन कर सकते हैं” एक अमूर्तन बन जाता है, भले ही कोई कभी दूसरा format schedule न करे।
- **framework ईर्ष्या।** application कोड उन libraries की विस्तारशीलता की नकल करता है जिनका यह उपयोग करता है, भले ही एक application के callers का एक ज्ञात set है।
- **छोड़ी गई योजनाएँ।** दूसरा implementation वास्तव में नियोजित था, फिर रद्द हुआ; ढाँचा रह गया।

## उदाहरण

एक payments platform finance टीम के लिए दैनिक settlements को एक CSV file के रूप में export करता है। मूल लेखक ने अधिक formats और अधिक record types की अपेक्षा की, इसलिए उन्होंने एक छोटा framework बनाया।

```typescript
interface Settlement {
  id: string;
  merchantId: string;
  amountCents: number;
  currency: string;
  settledAt: Date;
}

interface ExportOptions {
  delimiter?: string;
  encoding?: "utf-8" | "utf-16le"; // never read
  compression?: "none" | "gzip";   // never read
  includeHeader?: boolean;
  dateFormatter?: (date: Date) => string;
}

interface Exporter<TRecord, TOutput> {
  readonly format: string;
  export(records: readonly TRecord[], options: ExportOptions): TOutput;
}

abstract class AbstractExporter<TRecord, TOutput> implements Exporter<TRecord, TOutput> {
  abstract readonly format: string;

  protected beforeExport(records: readonly TRecord[]): readonly TRecord[] {
    return records;
  }

  protected afterExport(output: TOutput): TOutput {
    return output;
  }

  export(records: readonly TRecord[], options: ExportOptions): TOutput {
    return this.afterExport(this.doExport(this.beforeExport(records), options));
  }

  protected abstract doExport(records: readonly TRecord[], options: ExportOptions): TOutput;
}

class SettlementCsvExporter extends AbstractExporter<Settlement, string> {
  readonly format = "csv";

  protected doExport(records: readonly Settlement[], options: ExportOptions): string {
    const delimiter = options.delimiter ?? ",";
    const formatDate = options.dateFormatter ?? ((date: Date) => date.toISOString());
    const header = ["id", "merchant_id", "amount", "currency", "settled_at"].join(delimiter);
    const rows = records.map((s) =>
      [s.id, s.merchantId, (s.amountCents / 100).toFixed(2), s.currency, formatDate(s.settledAt)].join(delimiter),
    );
    return ((options.includeHeader ?? true) ? [header, ...rows] : rows).join("\n");
  }
}

class ExporterRegistry {
  private readonly exporters = new Map<string, Exporter<unknown, unknown>>();

  register(exporter: Exporter<unknown, unknown>): void {
    this.exporters.set(exporter.format, exporter);
  }

  get<TRecord, TOutput>(format: string): Exporter<TRecord, TOutput> {
    const exporter = this.exporters.get(format);
    if (!exporter) throw new Error(`No exporter for format "${format}"`);
    return exporter as Exporter<TRecord, TOutput>;
  }
}

// The only call site in the codebase:
const registry = new ExporterRegistry();
registry.register(new SettlementCsvExporter());
declare const settlements: Settlement[];
const csv = registry.get<Settlement, string>("csv").export(settlements, { encoding: "utf-8", compression: "none" });
```

दो साल बाद, अभी भी एक format और एक record type है। hooks कभी override नहीं होते, `encoding` और `compression` पास होते हैं लेकिन अनदेखे, और registry को काम करने के लिए एक unchecked cast चाहिए। इस बीच वह एक feature जिसकी finance टीम को वास्तव में ज़रूरत थी, commas वाले fields को quote करना, लापता है, क्योंकि कोई भी सरल path को इतनी स्पष्टता से नहीं देख सका कि ध्यान दे।

[पदानुक्रम को समेटें](../पदानुक्रम-को-समेटें/), [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/), और [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) के साथ अटकल हटाना एक function छोड़ता है जो ठीक काम करता है, साथ में [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180) से escaping नियम:

```typescript
const CSV_HEADER = ["id", "merchant_id", "amount", "currency", "settled_at"];

const escapeCsvField = (value: string): string =>
  /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

export function settlementsToCsv(settlements: readonly Settlement[]): string {
  const rows = settlements.map((s) => [
    s.id,
    s.merchantId,
    (s.amountCents / 100).toFixed(2),
    s.currency,
    s.settledAt.toISOString(),
  ]);
  return [CSV_HEADER, ...rows]
    .map((fields) => fields.map(escapeCsvField).join(","))
    .join("\r\n");
}
```

caller अब कहता है कि यह क्या करता है:

```typescript
interface SettlementStore {
  listSettledOn(day: string): Promise<Settlement[]>;
}

interface ReportBucket {
  put(key: string, body: string): Promise<void>;
}

export async function publishDailySettlementReport(
  store: SettlementStore,
  bucket: ReportBucket,
  day: string,
): Promise<void> {
  const settlements = await store.listSettledOn(day);
  await bucket.put(`settlements/${day}.csv`, settlementsToCsv(settlements));
}
```

अगर अगली तिमाही में एक JSON export का अनुरोध होता है, तो आप इसके बगल में `settlementsToJson` लिखेंगे। अगर एक तीसरा format आता है, तो [तीन का नियम](../तीन-का-नियम/) सुझाव देता है कि वह एक साझा अमूर्तन खोजने का क्षण है, और तब तक आप जानेंगे कि वास्तव में क्या भिन्न होता है।

## मददगार रीफ़ैक्टरिंग

- [पदानुक्रम को समेटें](../पदानुक्रम-को-समेटें/): एक abstract class को उसके एकमात्र subclass में मिलाएँ।
- [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) और [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/): प्रत्यायोजन, wrappers, और registries हटाएँ जो हमेशा एक लक्ष्य पर resolve होते हैं।
- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): अप्रयुक्त parameters और options हटाएँ, और type parameters छोड़ें जो कभी भिन्न नहीं होते।
- [डेड कोड हटाएँ](../डेड-कोड-हटाएँ/): उन hooks को हटाएँ जिन्हें कोई override नहीं करता और उन functions को जिन्हें केवल परीक्षण call करते हैं, उन परीक्षणों के साथ।
- [स्पेशल केस लाएँ](../स्पेशल-केस-लाएँ/) यहाँ सुधार *नहीं* है, हालाँकि इसे कभी-कभी एक समझ लिया जाता है; यह एक वास्तविक, आवर्ती भिन्नता को संभालता है, जो एक अटकल वाली का उलटा है।

## कब उपयोग करें

कुछ सामान्यता सहना एक उचित विकल्प है जब:

- आप एक लाइब्रेरी, फ़्रेमवर्क, या सार्वजनिक एपीआई बना रहे हैं जिसके कॉलर्स को आप देख या बदल नहीं सकते। वहाँ एक्सटेंशन पॉइंट वास्तविक, अज्ञात उपयोगकर्ताओं की सेवा करते हैं, और उन्हें बाद में हटाना एक ब्रेकिंग बदलाव है।
- एक दूसरा कार्यान्वयन निर्धारित और वित्तपोषित है, केवल कल्पित नहीं, उदाहरण के लिए एक भुगतान प्रदाता से दूसरे में एक माइग्रेशन जो पहले से चल रहा है।
- अमूर्तन एक परीक्षण सीम है जिसका आप आज उपयोग करते हैं, जैसे एक घड़ी या एक बाहरी सेवा के लिए एक इंटरफ़ेस ताकि परीक्षण एक नकली प्रदान कर सकें।
- सामान्यता मुफ़्त है: एक मानक-लाइब्रेरी टाइप या एक भाषा फ़ीचर जिसे पढ़ने में कुछ नहीं लगता, हाथ से बने फ़्रेमवर्क के विपरीत।
- कोड को बाद में बदलना वास्तव में महँगा और आपके नियंत्रण से बाहर है, जैसे उपकरणों पर भेजा गया फ़र्मवेयर या कई संगठनों द्वारा साझा एक डेटाबेस स्कीमा।

## कब उपयोग न करें

सामान्यता को सहने के बजाय हटाएँ जब:

- यह callers के एक ज्ञात set वाला application कोड है, जिनमें से सभी को आप बदल सकते हैं।
- एक अमूर्तन, parameter, या branch के एकमात्र उपयोगकर्ता इसके अपने परीक्षण हैं।
- यह एक बदलाव में बाधा डालता है जो आपको अभी करना है, या एक लापता feature छिपाता है (जैसे ऊपर CSV escaping के साथ)।
- पाठक बार-बार पूछते हैं “और क्या इसका उपयोग करता है?” और उत्तर कुछ नहीं है।
- विस्तारशीलता को type-check करने के लिए casts, `unknown`, या `any` चाहिए, एक संकेत कि यह उस भिन्नता को model करती है जो मौजूद नहीं है।

## संबंधित पैटर्न

- [आपको इसकी ज़रूरत नहीं पड़ेगी](../आपको-इसकी-ज़रूरत-नहीं-पड़ेगी/): वह सिद्धांत जिसका यह smell उल्लंघन करता है; इस पर पृष्ठ features को टालने के अर्थशास्त्र को कवर करता है।
- [आलसी एलिमेंट](../आलसी-एलिमेंट/): बहुत कम करने वाले तत्वों की व्यापक smell। Speculative Generality एक विशिष्ट कारण, एक कल्पित भविष्य की ज़रूरत, के साथ आलस्य है।
- [डेड कोड](../डेड-कोड/): अटकल वाला कोड जो कभी निष्पादित नहीं होता dead code में पार कर गया है।
- [तीन का नियम](../तीन-का-नियम/): कब सामान्यीकरण करना है इसके लिए एक व्यावहारिक ट्रिगर: तीसरे ठोस मामले की प्रतीक्षा करें।
- [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/): अटकल वाली configurability अपने चरम तक ले जाई गई।
- [गोल्ड प्लेटिंग](../गोल्ड-प्लेटिंग/): project-स्तरीय चचेरा भाई, ऐसे features जोड़ना जो किसी ने नहीं माँगे बजाय उस लचीलेपन के जिसका कोई उपयोग नहीं करता।
- [इसे सरल रखें](../इसे-सरल-रखें/): अनावश्यक संरचना हटाने के पीछे का सामान्य सिद्धांत।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ)। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Yagni”, martinfowler.com, 2015। <https://martinfowler.com/bliki/Yagni.html>
- Kent Beck, Cynthia Andres के साथ, *Extreme Programming Explained: Embrace Change*, दूसरा संस्करण, Addison-Wesley, 2004।
- Sandi Metz, “The Wrong Abstraction”, 2016। <https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Martin Fowler, “Collapse Hierarchy”, Refactoring catalog। <https://refactoring.com/catalog/collapseHierarchy.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। ज़रूरतें दिखने पर patterns की ओर विकसित होने का तर्क देता है बजाय उन्हें पहले से बनाने के।
- Mika Mäntylä, Jari Vanhanen, और Casper Lassenius, “A Taxonomy and an Initial Empirical Study of Bad Smells in Code”, Proceedings of the International Conference on Software Maintenance (ICSM), IEEE, 2003।
- Wikipedia, “You aren't gonna need it”। <https://en.wikipedia.org/wiki/You_aren%27t_gonna_need_it>
- Wikipedia, “Rule of three (computer programming)”। <https://en.wikipedia.org/wiki/Rule_of_three_(computer_programming)>
