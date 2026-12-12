---
title: की-रेंज पार्टिशन
slug: की-रेंज-पार्टिशन
category: distributed-systems
kind: pattern
summary: डेटा को keys की सन्निहित, क्रमबद्ध श्रेणियों से विभाजित करें ताकि range scans कुशल रहें, और श्रेणियों के बढ़ने, सिकुड़ने, या गर्म होने पर उन्हें विभाजित या विलय करें।
aliases:
  - की-रेंज पार्टिशन
  - कुंजी-श्रेणी विभाजन
  - Key-Range Partitions
  - Range Partitioning
  - Range Sharding
tags:
  - partitioning
  - sharding
  - range-queries
  - distributed-systems
related:
  - फ़िक्स्ड-पार्टिशन
  - कंसिस्टेंट-हैशिंग
  - लीडर-और-फ़ॉलोअर
  - रेप्लिकेटेड-लॉग
  - हार्टबीट
  - लीज़
---
# की-रेंज पार्टिशन

## सारांश

Key-Range Partitions हर partition को क्रमबद्ध key space का एक सन्निहित टुकड़ा सौंपता है, जैसे “`customer#4000` से लेकर, लेकिन `customer#7000` शामिल नहीं, तक हर key”। क्योंकि पड़ोसी keys साथ रहती हैं, एक range scan केवल उन कुछ partitions को छूता है जो श्रेणी से अतिव्याप्त हों। partitions बहुत बड़े या बहुत व्यस्त होने पर विभाजित होते हैं, इसलिए layout पहले से निश्चित होने के बजाय डेटा के अनुसार ढलता है।

## अन्य नाम

श्रेणी विभाजन (range partitioning), श्रेणी sharding (range sharding)। Bigtable partitions को tablets कहता है; HBase उन्हें regions कहता है; CockroachDB उन्हें ranges कहता है।

## उद्देश्य

keys को cluster में क्रमबद्ध रखें ताकि range queries सस्ती हों, जबकि फिर भी चुने विभाजन बिंदुओं पर key space को बाँटकर और डेटा बदलने पर उन बिंदुओं को समायोजित करके डेटा और भार को कई nodes पर फैलाएँ।

## समस्या

एक ऑर्डर-इतिहास सर्विस की कल्पना करें। इसकी मुख्य query है “इस ग्राहक के पिछले 90 दिनों के ऑर्डर दिखाओ”, और स्वाभाविक key `customerId#orderDate#orderId` है। अगर आप उसे रखने के लिए hash करते हैं, जैसे [फ़िक्स्ड पार्टिशन](../फ़िक्स्ड-पार्टिशन/) में, तो ग्राहक का हर ऑर्डर एक मनमाने partition पर पड़ता है। इतिहास का एक पेज परोसने का मतलब cluster के हर partition से पूछना और उत्तरों को विलय करना है। 200 partitions पर यह एक ग्राहक screen के लिए 200 requests है, और उनमें से सबसे धीमा आपकी latency तय करता है।

आप जो चाहते हैं वह है कि एक ग्राहक के सभी ऑर्डर एक-दूसरे के बगल में, तारीख़ से क्रमबद्ध, एक partition पर बैठें, ताकि query एक seek और एक क्रमिक read बन जाए। इसके लिए डेटा को hash से नहीं, key क्रम से रखना आवश्यक है। key क्रम से डेटा रखना अपने प्रश्न उठाता है। सीमाएँ कहाँ जाएँ जब आपको अभी कोई अंदाज़ा नहीं कि keys कैसे वितरित होंगी? क्या होता है जब एक ग्राहक, या एक दिन, बाक़ी से कहीं अधिक ट्रैफ़िक पाता है?

## संदर्भ और प्रभावी कारक

- **range queries मायने रखती हैं।** उपसर्ग scans, समय windows, और पृष्ठांकित सूचियाँ कई आसन्न keys पढ़ती हैं। hash स्थान उनमें से हर एक को cluster के पार एक scatter-gather में बदलता है।
- **key वितरण अज्ञात है और बदलता है।** launch पर चुनी एक सीमा (“A से M, N से Z”) शायद ही कभी एक साल बाद के वास्तविक डेटा से मेल खाती है।
- **hot spots वास्तविक हैं।** क्रमबद्ध स्थान समान keys को साथ रखता है, जो समान भार को भी साथ रखता है। एकदिश बढ़ती keys, जैसे timestamps, हर write को अंतिम श्रेणी पर भेजती हैं।
- **partitions को हिलाने योग्य रहना होगा।** असीमित बढ़ने वाला एक partition अंततः कॉपी, पुनर्प्राप्त, या rebalance करने के लिए बहुत बड़ा हो जाता है।
- **routing सस्ती रहनी चाहिए।** clients को हर request पर एक केंद्रीय सर्विस से परामर्श किए बिना एक key को उसके partition पर map करना है।
- **विभाजन निर्णयों को सहमति चाहिए।** एक ही श्रेणी को अलग ढंग से विभाजित करने वाले दो nodes routing metadata को भ्रष्ट करेंगे।

## समाधान

key space को एक total order से क्रमबद्ध करें, आमतौर पर byte-वार [lexicographic order](https://en.wikipedia.org/wiki/Lexicographic_order), और इसे अर्ध-खुली श्रेणियों `[start, end)` में बाँटें जो मिलकर बिना अंतराल या अतिव्यापन के हर संभव key को कवर करें। पहली श्रेणी ख़ाली key पर शुरू होती है और अंतिम ऊपर असीमित है। हर श्रेणी एक partition है, एक node के स्वामित्व में (और आमतौर पर प्रतिकृत)।

एक **range तालिका** (कभी-कभी स्वयं डेटाबेस में संग्रहीत एक meta-range) श्रेणियों को क्रम में सूचीबद्ध करती है। एक key का partition ढूँढने के लिए, तालिका में उस अंतिम श्रेणी के लिए binary-search करें जिसका start key से कम या बराबर है। एक [range query](https://en.wikipedia.org/wiki/Range_query_(database)) परोसने के लिए, माँगे अंतराल से अतिव्याप्त हर श्रेणी ढूँढें और हर एक से क्रम में पढ़ें।

श्रेणियाँ स्थिर नहीं हैं। जब एक श्रेणी एक आकार या भार सीमा पार करती है, तो उसका मालिक एक विभाजन key चुनता है (अक्सर माध्यिका key, या आकार से बीच के पास एक key) और समन्वयक एक श्रेणी को दो से बदलता है। विभाजन सस्ता है क्योंकि दोनों आधे शुरू में उसी node पर रहते हैं; केवल metadata बदलता है। बाद में समन्वयक एक आधे को एक कम व्यस्त node पर हिला सकता है। छोटी पड़ोसी श्रेणियाँ विलय की जा सकती हैं।

प्रतिभागी हैं:

- **Range तालिका**: उनके मालिकों और एक वर्ज़न संख्या के साथ श्रेणियों की क्रमबद्ध सूची।
- **समन्वयक**: विभाजन, विलय, और गतिविधियाँ तय करता है, और range तालिका के नए वर्ज़न प्रकाशित करता है। आमतौर पर एक मज़बूती से सुसंगत भंडार या एक छोटे cluster का leader।
- **Range मालिक**: भंडारण nodes जो अपनी श्रेणियों के reads और writes परोसते हैं, श्रेणी आकार और भार ट्रैक करते हैं, और अपनी श्रेणियों के बाहर की keys अस्वीकार करते हैं।
- **Clients या routers**: range तालिका cache करते हैं, एकल-key requests और range scans route करते हैं, और बताए जाने पर कि उनकी तालिका बासी है ताज़ा करते हैं।

## संरचना

```mermaid
flowchart TB
    Client["Client"] -->|"scan customer#4512 orders"| Router["Router with cached range table"]
    Router -->|"customer#4000 to customer#7000"| R2["Range 2 on node B"]
    Coordinator["Coordinator"] -->|"split range 2 at customer#5500"| R2
    Coordinator -->|"publish table v8"| Router
    subgraph Ranges["Sorted key space"]
        R1["Range 1: empty to customer#4000"]
        R2
        R3["Range 3: customer#7000 to end"]
    end
```

router अपनी cached तालिका में binary-search करता है और ग्राहक का scan उस एक श्रेणी को भेजता है जिसमें उस ग्राहक का key उपसर्ग है। इस बीच, श्रेणी 2 का मालिक रिपोर्ट करता है कि श्रेणी अपनी आकार सीमा पार कर गई है। समन्वयक एक विभाजन key चुनता है, जहाँ एक थी वहाँ दो श्रेणियाँ रिकॉर्ड करता है, और एक नया तालिका वर्ज़न प्रकाशित करता है। अभी भी पुराना वर्ज़न रखने वाले routers को अपने अगले request पर एक “श्रेणी हिली या विभाजित हुई” उत्तर मिलता है और वे ताज़ा करते हैं।

## उदाहरण

नीचे की range तालिका श्रेणियों को start key से क्रमबद्ध रखती है, binary search से बिंदु lookups और scans route करती है, और एक श्रेणी को अपनी जगह विभाजित करती है। JavaScript strings की तुलना UTF-16 code unit से करता है, जो इन जैसी ASCII keys के लिए byte क्रम से मेल खाता है; binary keys के लिए कार्यान्वयन टिप्पणियाँ देखें।

```typescript
export type NodeId = string;

export interface KeyRange {
  readonly id: string;
  readonly start: string;        // inclusive; "" is the smallest key
  readonly end: string | null;   // exclusive; null means unbounded
  readonly owner: NodeId;
  readonly approxBytes: number;
}

export class RangeTable {
  private ranges: KeyRange[];
  private nextId = 1;

  constructor(initialOwner: NodeId, public version = 1) {
    this.ranges = [{ id: "r0", start: "", end: null, owner: initialOwner, approxBytes: 0 }];
  }

  all(): readonly KeyRange[] {
    return this.ranges;
  }

  /** Index of the last range whose start is <= key. */
  private indexFor(key: string): number {
    let lo = 0;
    let hi = this.ranges.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.ranges[mid].start <= key) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  rangeFor(key: string): KeyRange {
    return this.ranges[this.indexFor(key)];
  }

  /** Every range that overlaps [from, to). */
  rangesFor(from: string, to: string): KeyRange[] {
    const result: KeyRange[] = [];
    for (let i = this.indexFor(from); i < this.ranges.length; i++) {
      const range = this.ranges[i];
      if (range.start >= to) break;
      result.push(range);
    }
    return result;
  }

  split(rangeId: string, splitKey: string, newOwner?: NodeId): [KeyRange, KeyRange] {
    const i = this.ranges.findIndex((r) => r.id === rangeId);
    if (i < 0) throw new Error(`unknown range ${rangeId}`);
    const range = this.ranges[i];
    const insideRange = splitKey > range.start && (range.end === null || splitKey < range.end);
    if (!insideRange) throw new Error(`split key ${splitKey} is not inside range ${rangeId}`);

    const half = Math.floor(range.approxBytes / 2);
    const left: KeyRange = { ...range, end: splitKey, approxBytes: half };
    const right: KeyRange = {
      id: `r${this.nextId++}`,
      start: splitKey,
      end: range.end,
      owner: newOwner ?? range.owner,
      approxBytes: range.approxBytes - half,
    };
    this.ranges.splice(i, 1, left, right);
    this.version++;
    return [left, right];
  }

  recordWrite(key: string, bytes: number): KeyRange {
    const i = this.indexFor(key);
    const range = this.ranges[i];
    this.ranges[i] = { ...range, approxBytes: range.approxBytes + bytes };
    return this.ranges[i];
  }
}
```

एक छोटी विभाजन नीति श्रेणी आकारों पर नज़र रखती है और मालिक से एक विभाजन key माँगती है। यहाँ मालिक अपनी keys के एक नमूने की माध्यिका से उत्तर देता है।

```typescript
const MAX_RANGE_BYTES = 64 * 1024 * 1024;

interface RangeOwnerClient {
  sampleMedianKey(rangeId: string): Promise<string | undefined>;
}

export async function splitIfTooLarge(
  table: RangeTable,
  range: KeyRange,
  owners: RangeOwnerClient,
): Promise<boolean> {
  if (range.approxBytes < MAX_RANGE_BYTES) return false;
  const splitKey = await owners.sampleMedianKey(range.id);
  if (splitKey === undefined || splitKey === range.start) return false; // one huge key: cannot split
  table.split(range.id, splitKey);
  return true;
}

function orderKey(customerId: string, isoDate: string, orderId: string): string {
  return `customer#${customerId.padStart(8, "0")}#${isoDate}#${orderId}`;
}

// Usage: an order-history store.
const table = new RangeTable("history-a");
table.split("r0", orderKey("00004000", "", ""), "history-b");
table.split("r1", orderKey("00007000", "", ""), "history-c");

const key = orderKey("4512", "2026-11-28", "ord-99121");
console.log(table.rangeFor(key).owner); // "history-b"

const from = orderKey("4512", "2026-09-01", "");
const to = orderKey("4512", "2026-12-01", "");
console.log(table.rangesFor(from, to).map((r) => r.owner)); // ["history-b"]: one partition serves the scan

const fakeOwners: RangeOwnerClient = {
  sampleMedianKey: async () => orderKey("00005500", "", ""),
};
const hot = table.recordWrite(key, 70 * 1024 * 1024);
console.log(await splitIfTooLarge(table, hot, fakeOwners), table.all().length, table.version); // true 4 4
```

ध्यान दें कि key कैसे डिज़ाइन की गई: ग्राहक ID को शून्य से भरना lexicographic क्रम को संख्यात्मक क्रम से मिलाता है, और ग्राहक को पहले रखना हर ग्राहक के इतिहास को सन्निहित रखता है। key डिज़ाइन इस पैटर्न का आधा है।

## कब उपयोग करें

- आपकी प्रमुख queries सन्निहित keys पढ़ती हैं: प्रति-ग्राहक इतिहास, एक entity के भीतर समय windows, उपसर्ग lookups, पृष्ठांकित क्रमबद्ध सूचियाँ।
- आप पहले से key वितरण का अनुमान नहीं लगा सकते और चाहते हैं कि layout विभाजनों के ज़रिए स्वचालित रूप से ढले।
- डेटा मात्रा बिना ज्ञात छत के बढ़ती है, इसलिए partitions को विभाजित करके हिलाने योग्य छोटा रहना होगा।
- आप संबंधित records को key उपसर्ग से साथ रखना चाहते हैं ताकि उन पर बहु-row ऑपरेशन एक partition छुएँ।
- आप range metadata के लिए एक विश्वसनीय समन्वयक वाला सिस्टम चलाते हैं (या ख़रीदते हैं), जैसे एक डेटाबेस जो अपनी range तालिका अपने प्रतिकृत meta-ranges में संग्रहीत करता है।

## कब उपयोग न करें

- पहुँच लगभग पूरी तरह सटीक key से है और आप कभी scan नहीं करते। [फ़िक्स्ड पार्टिशन](../फ़िक्स्ड-पार्टिशन/) या [कंसिस्टेंट हैशिंग](../कंसिस्टेंट-हैशिंग/) के साथ hash स्थान कम तंत्र के साथ भार अधिक समान रूप से फैलाता है।
- आपकी keys एकदिश बढ़ती हैं (timestamps, अनुक्रम संख्याएँ) और आप उन्हें फिर से डिज़ाइन नहीं कर सकते। हर write अंतिम श्रेणी पर जाता है, और विभाजन केवल hot spot को एक नई अंतिम श्रेणी पर ले जाता है।
- आपके पास range तालिका के लिए कोई मज़बूती से सुसंगत भंडार नहीं। समवर्ती, असमन्वित विभाजन routing भ्रष्ट करते हैं।
- डेटासेट आराम से एक primary पर फ़िट होता है। एक क्रमबद्ध index वाला एक अकेला node आपको बिल्कुल partitioning के बिना range scans देता है।
- आपको एक append-भारी इवेंट stream के लिए समान write वितरण चाहिए और पूरी stream के पार क्रम मायने नहीं रखता।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| range scans केवल query से अतिव्याप्त श्रेणियों को छूते हैं | क्रमबद्ध स्थान भार केंद्रित करता है: क्रमिक keys hot spots बनाती हैं |
| layout विभाजनों और विलयों से डेटा के अनुसार ढलता है | विभाजन, विलय, और गतिविधियों को एक समन्वयक और सावधान metadata अपडेट चाहिए |
| partitions जल्दी हिलाने और पुनर्प्राप्त करने लायक़ छोटे रहते हैं | routing को एक क्रमबद्ध तालिका और binary search चाहिए, और clients को बासी तालिकाएँ संभालनी होंगी |
| संबंधित records key उपसर्ग से साथ रहते हैं | अच्छा प्रदर्शन key डिज़ाइन पर भारी रूप से निर्भर है |
| ज्ञात सीमाओं पर पूर्व-विभाजन करके किसी डेटा के मौजूद होने से पहले विभाजन शुरू हो सकता है | एक ख़ाली तालिका पर प्रारंभिक भार एक अकेली श्रेणी पर पड़ता है जब तक आप पूर्व-विभाजन न करें |

केंद्रीय तनाव स्थानीयता और संतुलन के बीच है। पड़ोसी keys को साथ रखना वह है जो scans को तेज़ बनाता है, और यही एक व्यस्त पड़ोस को एक node पर अधिभार डालने देता है। hash partitioning की उलटी प्रोफ़ाइल है। आप तनाव को अधिकतर key डिज़ाइन से (एक उच्च-cardinality, समान रूप से पहुँचे घटक को पहले, और क्रमबद्ध करने योग्य घटक को दूसरा रखें) और भार-आधारित विभाजन से हल करते हैं, और आप स्वीकार करते हैं कि एक अकेली, वास्तव में गर्म key को बिल्कुल विभाजित नहीं किया जा सकता।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **bytes की तुलना करें, locale strings की नहीं।** वास्तविक सिस्टम keys को unsigned byte arrays के रूप में क्रमबद्ध करते हैं। TypeScript में, अगर keys में non-ASCII या binary डेटा हो सकता है तो keys को `Uint8Array` के रूप में संग्रहीत करें और byte दर byte तुलना करें; routing के लिए कभी `localeCompare` उपयोग न करें।
- **थोक loads के लिए पूर्व-विभाजन करें।** अगर आप सीमाएँ जानते हैं (ग्राहक ID buckets, tenant IDs), तो loading से पहले श्रेणियाँ बनाएँ ताकि पहले घंटे एक अकेले node पर हथौड़ा न चलाएँ।
- **आकार के साथ भार से भी विभाजित करें।** एक छोटी श्रेणी फिर भी सबसे व्यस्त हो सकती है। प्रति श्रेणी प्रति सेकंड queries ट्रैक करें और गर्म श्रेणियों को एक ऐसी key पर विभाजित करें जो bytes नहीं, भार संतुलित करे।
- **एकदिश अग्रणी keys से बचें।** समय-क्रमित keys के आगे एक bucket या entity ID लगाएँ, या पूँछ के लिए एक समर्पित write पथ स्वीकार करें। Bigtable और HBase दोनों के दस्तावेज़ timestamp-पहले row keys के बारे में चेतावनी देते हैं।
- **विभाजनों को केवल-metadata रखें।** पहले जगह पर विभाजित करें, फिर एक आधे को अलग से हिलाएँ। यह महँगे हिस्से (डेटा कॉपी करना) को routing बदलाव से अलग रखता है।
- **routing पर वर्ज़न जाँच उपयोग करें।** मालिकों को अपनी वर्तमान श्रेणियों के बाहर की keys अस्वीकार करनी होंगी और नया तालिका वर्ज़न लौटाना होगा ताकि clients ताज़ा करें।
- **स्वामित्व को leases से सुरक्षित करें।** सिस्टम आमतौर पर हर श्रेणी को एक leaseholder देते हैं ताकि एक समय में केवल एक replica उसके लिए सुसंगत reads परोसे; [लीज़](../लीज़/) देखें।
- **सीमाओं को टेस्ट करें।** अधिकांश बग श्रेणी किनारों पर रहते हैं: सटीक विभाजन key, ख़ाली start key, और असीमित end।

## ज्ञात उपयोग

- गूगल Bigtable हर तालिका को row-key श्रेणी से tablets में विभाजित करता है और tablets के बढ़ने पर उन्हें विभाजित करता है।
- अपाचे एचबेस, Bigtable पर आधारित, तालिकाओं को start और end row keys वाले regions के रूप में संग्रहीत करता है, regions को स्वचालित रूप से विभाजित करता है, और पूर्व-विभाजन का समर्थन करता है।
- कॉकरोचडीबी अपने क्रमबद्ध key space को ranges में बाँटता है, उन्हें आकार और भार से विभाजित करता है, और उन्हें meta ranges से ढूँढता है।
- गूगल स्पैनर डेटा को key-range splits में shard करता है जिन्हें वह load balancing के लिए सर्वरों के बीच हिलाता है।
- मोंगोडीबी hashed sharding के साथ, ranged sharding का समर्थन करता है, जहाँ chunks shard key की सन्निहित श्रेणियाँ कवर करते हैं।
- युगाबाइटडीबी और टीआईडीबी (TiKV regions) भी key श्रेणी से विभाजित करते हैं।

## संबंधित पैटर्न

- [फ़िक्स्ड पार्टिशन](../फ़िक्स्ड-पार्टिशन/): एक निश्चित partition गिनती के साथ hash-आधारित विकल्प; बेहतर फैलाव, कोई कुशल range scans नहीं।
- [कंसिस्टेंट हैशिंग](../कंसिस्टेंट-हैशिंग/): एक और hash-आधारित स्थान योजना, एक range तालिका के बजाय सदस्यता से गणना की गई।
- [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/): हर श्रेणी आमतौर पर एक leader वाला एक प्रतिकृत समूह है।
- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/): श्रेणी replicas और range metadata कैसे सुसंगत रहते हैं।
- [लीज़](../लीज़/): श्रेणी leaseholders सहमति के एक दौर के बिना reads परोसते हैं।
- [हार्टबीट](../हार्टबीट/): समन्वयक को विफल मालिकों को नोटिस करने और उनकी श्रेणियाँ फिर से सौंपने देता है।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi, “Key-Range Partitions”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/key-range-partitions.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 6, “Partitioning”। <https://dataintensive.net/>
- Fay Chang और सहयोगी, “Bigtable: A Distributed Storage System for Structured Data”, OSDI 2006। <https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/>
- James C. Corbett और सहयोगी, “Spanner: Google's Globally-Distributed Database”, OSDI 2012। <https://www.usenix.org/conference/osdi12/technical-sessions/presentation/corbett>
- Cockroach Labs, “Distribution Layer”, CockroachDB दस्तावेज़ीकरण। <https://www.cockroachlabs.com/docs/stable/architecture/distribution-layer>
- Wikipedia, “Partition (database)”। <https://en.wikipedia.org/wiki/Partition_(database)>
