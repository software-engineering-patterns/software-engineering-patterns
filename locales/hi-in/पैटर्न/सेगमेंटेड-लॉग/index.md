---
title: सेगमेंटेड लॉग
slug: सेगमेंटेड-लॉग
category: distributed-systems
kind: pattern
summary: एक हमेशा बढ़ते log को सीमित segment फ़ाइलों के एक क्रम में विभाजित करें, ताकि पुराना डेटा एक बार में एक फ़ाइल हटाया जा सके और startup केवल सबसे नया segment scan करे।
aliases:
  - सेगमेंटेड लॉग
  - खंडित लॉग
  - Segmented Log
  - Log Segments
  - Rolling Log
tags:
  - storage
  - log-management
  - recovery
  - distributed-systems
related:
  - राइट-अहेड-लॉग
  - लो-वॉटर-मार्क
  - हाई-वॉटर-मार्क
  - रेप्लिकेटेड-लॉग
  - स्नैपशॉट
  - इवेंट-सोर्सिंग
  - फ़िक्स्ड-पार्टिशन
---
# सेगमेंटेड लॉग

## सारांश

एक segmented log एक तार्किक log को भौतिक फ़ाइलों की एक श्रृंखला के रूप में संग्रहीत करता है, हर एक प्रविष्टियों की एक सतत श्रेणी रखती है। नई प्रविष्टियाँ सबसे नए, सक्रिय segment में जाती हैं; जब वह एक आकार या आयु सीमा तक पहुँचता है, तो उसे बंद किया जाता है और एक नया शुरू होता है। क्योंकि पुराना डेटा बंद, अपरिवर्तनीय फ़ाइलों में रहता है, सफ़ाई का मतलब पूरी फ़ाइलें हटाना है, और पुनर्प्राप्ति को केवल सक्रिय को scan करना होता है।

## अन्य नाम

log खंड (Log Segments), घूमता log (Rolling Log)। Apache Kafka एक नया segment शुरू करने की क्रिया को log “roll” करना कहता है।

## उद्देश्य

एक [राइट-अहेड लॉग](../राइट-अहेड-लॉग/) को बढ़ते हुए प्रबंधनीय रखें: सफ़ाई सस्ती बनाएँ, पुनर्प्राप्ति तेज़ रखें, और अलग फ़ाइलों को कॉपी, checksum, और समझने लायक़ छोटा रखें।

## समस्या

मान लीजिए एक भुगतान ledger सर्विस हर स्थानांतरण को एक अकेली write-ahead log फ़ाइल में जोड़ती है। एक महीने बाद फ़ाइल 400 GB है। अब तीन चीज़ें चोट पहुँचाती हैं।

पहला, सफ़ाई। एक रात्रिकालीन snapshot ledger के शेष पकड़ता है, इसलिए उस snapshot से पहले log में सब कुछ अनावश्यक है। लेकिन आप एक फ़ाइल के पहले 390 GB सस्ते में नहीं हटा सकते। ऑपरेटिंग सिस्टम एक फ़ाइल का अंत काटना सपोर्ट करते हैं, शुरुआत नहीं, इसलिए आपको अंतिम 10 GB को एक नई फ़ाइल में कॉपी करके उसे बदलना होगा, जबकि writes आते रहते हैं।

दूसरा, startup। सर्वर को log का अंत और अंतिम मान्य प्रविष्टि ढूँढनी होगी। एक विशाल फ़ाइल के साथ, यह ढूँढना कि एक दिया index कहाँ रहता है, का मतलब शुरू से scan करना या एक अलग index बनाए रखना है जिसे सही रखना स्वयं महँगा है।

तीसरा, संचालन। backup लेना, एक नए follower पर प्रतिकृति बनाना, या एक विशाल फ़ाइल पर checksums सत्यापित करना धीमा और सब-या-कुछ-नहीं है। एक अकेला भ्रष्ट block पूरी चीज़ को दूषित करता है।

## संदर्भ और प्रभावी कारक

- **logs केवल अंत में बढ़ते हैं।** जोड़ क्रमिक हैं; हटाना शुरुआत में होता है। एक अकेली फ़ाइल पहले को अच्छी तरह और दूसरे को बुरी तरह सपोर्ट करती है।
- **एक फ़ाइल हटाना सस्ता और atomic है।** एक बड़ी फ़ाइल की शुरुआत फिर से लिखना दोनों में से कुछ नहीं।
- **पाठकों को index से यादृच्छिक पहुँच चाहिए।** बराबरी करते followers और एक offset से replay करते उपभोक्ताओं को “प्रविष्टि 1,250,000” जल्दी ढूँढनी होगी।
- **कई छोटी फ़ाइलों की भी लागत है।** हर खुली फ़ाइल एक descriptor और कुछ memory उपयोग करती है; बहुत अधिक segments directory listing और lookups धीमे करते हैं।
- **पुनर्प्राप्ति को फिर भी सही होना चाहिए।** केवल सक्रिय segment का एक फटा अंत हो सकता है; बंद segments बनावट से पूर्ण हैं।

## समाधान

log को segments में विभाजित करें। हर segment एक फ़ाइल है जिसका नाम उसकी पहली प्रविष्टि के index (उसका आधार index) पर है, शून्य-भरा ताकि शब्दकोश क्रम संख्यात्मक क्रम के बराबर हो। ठीक एक segment, अंतिम, सक्रिय है और जोड़ स्वीकार करता है। जब सक्रिय segment एक कॉन्फ़िगर किए आकार (या आयु) से अधिक होता है, तो लेखक उसे बंद करता है और एक नया segment खोलता है जिसका आधार index लिखा जाने वाला अगला index है।

प्रतिभागी हैं:

- **Segment**: एक (बंद होने के बाद) अपरिवर्तनीय फ़ाइल जो अपने आधार index से अगले segment के आधार index से पहले की प्रविष्टि तक प्रविष्टियाँ रखती है।
- **सक्रिय segment**: लिखने के लिए खुला एकमात्र segment।
- **Segment directory**: segments की क्रमित सूची, startup पर केवल फ़ाइल नामों से फिर से बनाई जाती है।
- **Lookup**: आधार indexes पर binary search द्वारा एक log index को उसे रखने वाले segment से मैप करता है।
- **सफ़ाईकर्ता**: पूरे segments हटाता है जिनका अंतिम index एक [लो-वॉटर मार्क](../लो-वॉटर-मार्क/) से नीचे है।

startup सस्ता हो जाता है: directory सूचीबद्ध करें, नामों से आधार indexes parse करें, और अंतिम प्रविष्टि ढूँढने और किसी भी फटे अंत को काटने के लिए केवल सक्रिय segment scan करें। हर बंद segment का अंतिम index बस अगले segment का आधार index घटा एक है।

## संरचना

```mermaid
flowchart LR
    W[Log writer] -->|append| A
    subgraph Log directory
      S1["00000000000000000001.log<br/>entries 1 to 48,211"]
      S2["00000000000000048212.log<br/>entries 48,212 to 97,530"]
      A["00000000000000097531.log<br/>active segment"]
    end
    R[Reader at index 60,000] -->|binary search on base index| S2
    C[Cleaner] -->|delete when below low-water mark| S1
```

लेखक केवल सक्रिय segment को छूता है। index 60,000 माँगने वाला एक पाठक अंतिम segment ढूँढता है जिसका आधार index अधिकतम 60,000 है (दूसरी फ़ाइल) और वहाँ से आगे पढ़ता है, ज़रूरत के अनुसार बाद के segments में पार करते हुए। सफ़ाईकर्ता हर बंद segment के अंतिम index की low-water mark से तुलना करता है और उन फ़ाइलों को हटाता है जो पूरी तरह उसके नीचे आती हैं। चिह्न को पार करने वाले segments रहते हैं, इसलिए सफ़ाई थोड़ी रूढ़िवादी है लेकिन कभी एक फ़ाइल फिर से लिखने की ज़रूरत नहीं।

## उदाहरण

उदाहरण ध्यान segmentation पर रखने के लिए ledger प्रविष्टियों को newline-सीमांकित JSON के रूप में संग्रहीत करता है। production में आप प्रविष्टियों को लंबाई और checksums से फ़्रेम करेंगे और उन्हें ठीक वैसे flush करेंगे जैसा [राइट-अहेड लॉग](../राइट-अहेड-लॉग/) प्रविष्टि दिखाती है।

```typescript
import { appendFile, mkdir, readdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface Entry<T> {
  index: number;
  data: T;
}

interface Segment {
  baseIndex: number;
  lastIndex: number; // baseIndex - 1 when empty
  sizeBytes: number;
  path: string;
}

const SUFFIX = ".log";
const segmentName = (baseIndex: number): string => String(baseIndex).padStart(20, "0") + SUFFIX;

async function readSegment<T>(path: string): Promise<{ entries: Entry<T>[]; validBytes: number }> {
  const text = await readFile(path, "utf8");
  const entries: Entry<T>[] = [];
  let validBytes = 0;
  for (const line of text.split("\n")) {
    if (line === "") break;
    try {
      entries.push(JSON.parse(line) as Entry<T>);
      validBytes += Buffer.byteLength(line, "utf8") + 1;
    } catch {
      break; // torn tail from a crash mid-append
    }
  }
  return { entries, validBytes };
}

export class SegmentedLog<T> {
  private segments: Segment[] = [];

  private constructor(private readonly dir: string, private readonly maxSegmentBytes: number) {}

  static async open<T>(dir: string, maxSegmentBytes = 64 * 1024 * 1024): Promise<SegmentedLog<T>> {
    await mkdir(dir, { recursive: true });
    const log = new SegmentedLog<T>(dir, maxSegmentBytes);
    const bases = (await readdir(dir))
      .filter((name) => name.endsWith(SUFFIX))
      .map((name) => Number(name.slice(0, -SUFFIX.length)))
      .sort((a, b) => a - b);

    for (const [i, baseIndex] of bases.entries()) {
      const path = join(dir, segmentName(baseIndex));
      const next = bases[i + 1];
      if (next !== undefined) {
        // Closed segment: its range follows from the file names alone.
        const { size } = await stat(path);
        log.segments.push({ baseIndex, lastIndex: next - 1, sizeBytes: size, path });
      } else {
        // Active segment: the only one that needs a scan.
        const { entries, validBytes } = await readSegment<T>(path);
        const { size } = await stat(path);
        if (validBytes < size) {
          const valid = (await readFile(path)).subarray(0, validBytes);
          await writeFile(path, valid);
        }
        log.segments.push({ baseIndex, lastIndex: entries.at(-1)?.index ?? baseIndex - 1, sizeBytes: validBytes, path });
      }
    }
    return log;
  }

  get firstIndex(): number {
    return this.segments[0]?.baseIndex ?? 1;
  }

  get lastIndex(): number {
    return this.segments.at(-1)?.lastIndex ?? 0;
  }

  async append(data: T): Promise<Entry<T>> {
    let active = this.segments.at(-1);
    if (!active || active.sizeBytes >= this.maxSegmentBytes) active = this.roll();
    const entry: Entry<T> = { index: this.lastIndex + 1, data };
    const line = JSON.stringify(entry) + "\n";
    await appendFile(active.path, line, "utf8"); // flush omitted; see Write-Ahead Log
    active.lastIndex = entry.index;
    active.sizeBytes += Buffer.byteLength(line, "utf8");
    return entry;
  }

  /** Reads up to maxEntries starting at fromIndex, crossing segment boundaries. */
  async read(fromIndex: number, maxEntries: number): Promise<Entry<T>[]> {
    const result: Entry<T>[] = [];
    for (let i = this.findSegment(fromIndex); i >= 0 && i < this.segments.length; i++) {
      const { entries } = await readSegment<T>(this.segments[i]!.path);
      for (const entry of entries) {
        if (entry.index < fromIndex) continue;
        result.push(entry);
        if (result.length === maxEntries) return result;
      }
    }
    return result;
  }

  /** Deletes closed segments whose entries are all below lowWaterMark. */
  async removeSegmentsBelow(lowWaterMark: number): Promise<number> {
    let removed = 0;
    while (this.segments.length > 1 && this.segments[0]!.lastIndex < lowWaterMark) {
      const [oldest] = this.segments.splice(0, 1);
      await unlink(oldest!.path);
      removed++;
    }
    return removed;
  }

  private roll(): Segment {
    const segment: Segment = {
      baseIndex: this.lastIndex + 1,
      lastIndex: this.lastIndex,
      sizeBytes: 0,
      path: join(this.dir, segmentName(this.lastIndex + 1)),
    };
    this.segments.push(segment);
    return segment;
  }

  private findSegment(index: number): number {
    let lo = 0;
    let hi = this.segments.length - 1;
    let found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (this.segments[mid]!.baseIndex <= index) {
        found = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return found === -1 && this.segments.length > 0 ? 0 : found;
  }
}
```

यहाँ ledger स्थानांतरण जोड़ता है, किसी बिंदु पर एक snapshot लिया जाता है, और सफ़ाईकर्ता फिर हर वह segment हटाता है जिसे snapshot ने अनावश्यक बना दिया।

```typescript
interface Transfer {
  transferId: string;
  fromAccount: string;
  toAccount: string;
  amountCents: number;
}

declare function saveBalancesSnapshot(upToIndex: number): Promise<void>;

const ledgerLog = await SegmentedLog.open<Transfer>("/var/lib/ledger/log", 16 * 1024 * 1024);

await ledgerLog.append({ transferId: "t-1001", fromAccount: "acc-17", toAccount: "acc-42", amountCents: 12_500 });
await ledgerLog.append({ transferId: "t-1002", fromAccount: "acc-42", toAccount: "acc-08", amountCents: 3_000 });

// A follower that is behind asks for entries from its last known index.
const batch = await ledgerLog.read(1, 500);
console.log("sending " + batch.length + " entries to follower");

// After a snapshot covers everything up to lastIndex, older segments are redundant.
const snapshotIndex = ledgerLog.lastIndex;
await saveBalancesSnapshot(snapshotIndex);
const removed = await ledgerLog.removeSegmentsBelow(snapshotIndex + 1);
console.log("removed " + removed + " segments; log now starts at " + ledgerLog.firstIndex);
```

ध्यान दें कि `removeSegmentsBelow` कभी सक्रिय segment को नहीं छूता, और कभी ऐसा segment नहीं हटाता जिसमें अभी भी चिह्न पर या ऊपर एक प्रविष्टि हो। अगर snapshot ने index 97,600 कवर किया और सक्रिय segment 97,531 पर शुरू हुआ, तो प्रविष्टियाँ 97,531 से 97,600 डिस्क पर तब तक रहती हैं जब तक वह segment बंद न हो और एक बाद की सफ़ाई उसे न हटाए।

## कब उपयोग करें

- आप एक [राइट-अहेड लॉग](../राइट-अहेड-लॉग/) या [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/) चलाते हैं जो एक checkpoint अंतराल से अधिक समय तक रहता है।
- आपको नियमित रूप से पुराना log डेटा फेंकना है, snapshot, retention समय, या आकार सीमा से।
- पाठकों (followers, उपभोक्ता, पुनर्प्राप्ति) को मनमाने indexes पर कुशलता से seek करना होगा।
- आप log डेटा को स्वतंत्र, सीमित टुकड़ों में भेजना, संग्रहीत करना, या सत्यापित करना चाहते हैं, उदाहरण के लिए बंद segments को object भंडारण पर upload करना।
- startup समय मायने रखता है, और आप चाहते हैं कि पुनर्प्राप्ति केवल सबसे नई फ़ाइल का निरीक्षण करे।

## कब उपयोग न करें

- log अल्पकालिक और हमेशा छोटा है, जैसे एक log जो हर batch job के बाद पूरी तरह फिर से चलाया और हटाया जाता है। एक फ़ाइल सरल है।
- आप डेटा को key से विभाजित करना चाहते हैं ताकि अलग लेखक और पाठक स्वतंत्र रूप से काम करें। वह partitioning है, जैसे [फ़िक्स्ड पार्टिशन](../फ़िक्स्ड-पार्टिशन/) या [की-रेंज पार्टिशन](../की-रेंज-पार्टिशन/) में; हर partition का तब अपना segmented log होता है।
- आपको log के बीच से अलग प्रविष्टियाँ हटानी हैं, उदाहरण के लिए एक ग्राहक का डेटा भूलना। segmentation सामने से श्रेणियाँ हटाता है; रिकॉर्ड-स्तर हटाने को log compaction (अप्रचलित keys के बिना segments फिर से लिखना) या हटाने योग्य keys के साथ encryption चाहिए।
- आपको application निदान के लिए केवल घूमती text log फ़ाइलें चाहिए। मानक [log rotation](https://en.wikipedia.org/wiki/Log_rotation) उपकरण indexing मशीनरी के बिना वह हल करते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| पुराना डेटा फ़ाइलें हटाकर हटाया जाता है, जो सस्ता और atomic है | खोलने, सूचीबद्ध करने, और प्रबंधित करने के लिए अधिक फ़ाइलें |
| पुनर्प्राप्ति केवल सक्रिय segment scan करती है | सफ़ाई की सूक्ष्मता एक पूरा segment है, इसलिए कुछ अनावश्यक डेटा रुका रहता है |
| index lookup एक छोटी सूची पर एक binary search है | segments तक फैले reads को फ़ाइल सीमाएँ पार करनी होंगी |
| बंद segments अपरिवर्तनीय हैं, कॉपी, cache, और संग्रहीत करने में आसान | segment आकार tune करने के लिए एक और पैरामीटर है |
| भ्रष्टता एक segment तक सीमित है | rolling write पथ में एक छोटा विराम और एक directory अपडेट जोड़ता है |

केंद्रीय तनाव segment आकार है। छोटे segments सफ़ाई को सटीक और पुनर्प्राप्ति को तेज़ बनाते हैं, लेकिन फ़ाइल handles और lookups गुणा करते हैं। बड़े segments फ़ाइल गिनती कम रखते हैं लेकिन अनावश्यक डेटा अधिक देर रखते हैं और startup पर सक्रिय segment को scan करने में धीमा बनाते हैं। एक आम आरंभिक बिंदु दसियों मेगाबाइट और एक गीगाबाइट के बीच कहीं है, ऐसे चुना कि एक दिन की सफ़ाई मुट्ठी भर फ़ाइलें हटाए, हज़ारों नहीं। एक आयु सीमा भी जोड़ें, ताकि एक शांत log फिर भी roll हो और उसका पुराना डेटा अंततः जा सके।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **segments का नाम आधार index से रखें।** शून्य-भरे आधार indexes directory listing को log का एक पूर्ण, क्रमित map बनाते हैं, सुसंगत रखने के लिए किसी अलग metadata फ़ाइल के बिना।
- **प्रति segment एक offset index रखें।** Kafka हर segment के बगल में एक विरल index फ़ाइल संग्रहीत करता है जो कुछ प्रविष्टि offsets को byte स्थितियों से मैप करती है, ताकि एक पाठक उसे scan करने के बजाय एक segment के बीच में कूद सके।
- **rolling करते समय directory flush करें।** एक नई segment फ़ाइल बनाना directory बदलता है; Linux पर, directory पर `fsync` कॉल करें ताकि नई फ़ाइल एक crash से बचे।
- **अगर हो सके तो पहले से आवंटित करें।** कुछ सिस्टम segment फ़ाइलें शुरू में ही पूरे आकार पर बनाते हैं (PostgreSQL WAL फ़ाइलें एक निश्चित आकार हैं), जो हर जोड़ पर फ़ाइल-सिस्टम metadata अपडेट से बचाता है।
- **सफ़ाईकर्ता को कभी पाठक से होड़ न करने दें।** एक follower एक segment पढ़ रहा हो सकता है ठीक जब सफ़ाईकर्ता उसे हटाता है। POSIX सिस्टम पर एक खुली फ़ाइल unlink होने के बाद पठनीय रहती है, लेकिन हटाने के बाद नाम से खोलने वाला पाठक विफल होगा। [लो-वॉटर मार्क](../लो-वॉटर-मार्क/) के ज़रिए समन्वय करें: उसके नीचे के पाठकों को एक snapshot पर switch करना होगा।
- **सीमाओं को टेस्ट करें।** ठीक एक आधार index पर, एक segment की अंतिम प्रविष्टि पर, और कई segments के पार शुरू होने वाले reads का अभ्यास करें; एक roll के तुरंत बाद crash करें।

## ज्ञात उपयोग

- अपाचे काफ़्का हर partition को आधार offset से नामित segment फ़ाइलों के रूप में संग्रहीत करता है, `log.segment.bytes` और `log.roll.ms` जैसी सेटिंग्स से नियंत्रित, और retention नीति के अनुसार पूरे segments हटाता या compact करता है।
- पोस्टग्रेएसक्यूएल अपने WAL को निश्चित-आकार segment फ़ाइलों में विभाजित करता है, डिफ़ॉल्ट रूप से 16 MB, और checkpoints के बाद उन्हें फिर से उपयोग या हटाता है।
- अपाचे कैसेंड्रा का commit log segments से बना है जो उनमें मौजूद सारा डेटा SSTables में flush होने के बाद फेंके जाते हैं।
- ईटीसीडी का write-ahead log फ़ाइलों का एक क्रम है, और पुरानी फ़ाइलें एक snapshot द्वारा कवर होने के बाद छोड़ी जाती हैं।

## संबंधित पैटर्न

- [राइट-अहेड लॉग](../राइट-अहेड-लॉग/): वह log जिसे segmentation प्रबंधनीय बनाता है।
- [लो-वॉटर मार्क](../लो-वॉटर-मार्क/): तय करता है कि कौन से segments हटाना सुरक्षित है।
- [हाई-वॉटर मार्क](../हाई-वॉटर-मार्क/): सीमित करता है कि पाठक क्या देख सकते हैं, आमतौर पर सक्रिय segment के अंदर।
- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/): followers segmented logs से लाते हैं और अपने रखते हैं।
- [स्नैपशॉट](../स्नैपशॉट/): वह checkpoint जो पुराने segments को अनावश्यक बनाता है।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): event stores अक्सर नीचे segmented भंडारण उपयोग करते हैं।
- [फ़िक्स्ड पार्टिशन](../फ़िक्स्ड-पार्टिशन/): डेटा को key से logs में विभाजित करता है, जो एक log को स्थिति से विभाजित करने से अलग अक्ष है।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। अध्याय “Segmented Log”। <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, “Segmented Log”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/segmented-log.html>
- Apache Kafka दस्तावेज़ीकरण, विशेष रूप से log कॉन्फ़िगरेशन और log कार्यान्वयन के अनुभाग। <https://kafka.apache.org/documentation/>
- Jay Kreps, *I Heart Logs: Event Data, Stream Processing, and Data Integration*, O'Reilly, 2014।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 3 (log segments और compaction)। <https://dataintensive.net/>
- PostgreSQL दस्तावेज़ीकरण, “WAL Configuration”। <https://www.postgresql.org/docs/current/wal-configuration.html>
- Apache Cassandra दस्तावेज़ीकरण, “Storage Engine”। <https://cassandra.apache.org/doc/latest/cassandra/architecture/storage-engine.html>
- etcd source code, `wal` package। <https://github.com/etcd-io/etcd/tree/main/server/storage/wal>
